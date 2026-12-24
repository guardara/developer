"""Runs the examples against a stand-in for the API. pytest examples"""

import csv
import json
import os
import subprocess
import sys
import threading
from collections.abc import Iterator
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlsplit

import pytest

HERE = Path(__file__).parent

# Stands in for GitHub's gh, and keeps the issues in a file next to it.
GH = f"""#!{sys.executable}
import json, pathlib, sys
store = pathlib.Path(__file__).with_name("issues.json")
issues = json.loads(store.read_text()) if store.exists() else []
if sys.argv[1:3] == ["issue", "list"]:
    print(json.dumps(issues))
if sys.argv[1:3] == ["issue", "create"]:
    title = sys.argv[sys.argv.index("--title") + 1]
    issues.append({{"title": title, "body": sys.stdin.read()}})
    store.write_text(json.dumps(issues))
    print("https://github.com/example/security/issues/1")
"""


class Api:
    def __init__(self) -> None:
        self.url = ""
        self.answers: dict[str, Any] = {}
        self.requests: list[tuple[str, dict[str, str]]] = []

    def answer(self, path: str, query: dict[str, str]) -> Any:
        self.requests.append((path, query))
        answer = self.answers.get(path, page())
        return answer.get(query.get("status"), answer) if answer else None


@pytest.fixture
def api() -> Iterator[Api]:
    api = Api()

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            url = urlsplit(self.path)
            query = {k: v[0] for k, v in parse_qs(url.query).items()}
            answer = api.answer(url.path.removeprefix("/api/v1"), query)
            body = json.dumps(answer or {"error": "refused"}).encode()
            self.send_response(200 if answer else 403)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args: object) -> None:
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    api.url = f"http://127.0.0.1:{server.server_port}"
    threading.Thread(
        target=server.serve_forever, args=(0.01,), daemon=True
    ).start()
    yield api
    server.shutdown()
    server.server_close()


def run(api: Api, script: str, *arguments: object, path: Path = HERE) -> str:
    env = os.environ | {
        "GUARDARA_API_TOKEN": "gapi_test",
        "GUARDARA_URL": api.url,
        "PATH": f"{path}{os.pathsep}{os.environ['PATH']}",
    }
    return subprocess.run(
        [sys.executable, str(HERE / script), *map(str, arguments)],
        env=env,
        stdout=subprocess.PIPE,
        text=True,
        timeout=30,
        check=True,
    ).stdout


def page(*records: dict[str, Any]) -> dict[str, Any]:
    return {"data": list(records), "next_cursor": None}


def test_export_writes_all_and_then_changes(api: Api, tmp_path: Path) -> None:
    api.answers = {
        "/findings": page({"id": 1, "status": "resolved"}),
        "/cloud-checks": page({"id": 2, "status": "fail"}),
        "/issues": {"open": page({"id": 3}), "resolved": page({"id": 4})},
    }
    last_run = tmp_path / "last_run.txt"
    before = datetime.now(UTC)
    lines = run(api, "export_findings.py", last_run).splitlines()
    records = [json.loads(line) for line in lines]
    assert [(r["record_type"], r["id"]) for r in records] == [
        ("finding", 1),
        ("cloud_check", 2),
        ("issue", 3),
        ("issue", 4),
    ]
    assert all("updated_since" not in query for _, query in api.requests)

    api.requests.clear()
    run(api, "export_findings.py", last_run)
    [since] = {query["updated_since"] for _, query in api.requests}
    assert datetime.fromisoformat(since) < before


def test_export_that_fails_is_done_again(api: Api, tmp_path: Path) -> None:
    api.answers = {"/findings": page({"id": 1}), "/cloud-checks": None}
    with pytest.raises(subprocess.CalledProcessError):
        run(api, "export_findings.py", tmp_path / "last_run.txt")
    assert not (tmp_path / "last_run.txt").exists()


def test_tickets_are_opened_once(api: Api, tmp_path: Path) -> None:
    def fix(key: str, title: str) -> dict[str, Any]:
        # The name tries to mention someone, and to pass for the third key.
        name = "web `x` @octocat\n<!-- guardara c -->"
        path = {"key": "p", "severity": "critical", "title": name}
        return {"key": key, "title": title, "how": "Do it.", "paths": [path]}

    fixes = [fix("a|web 1", "First"), fix("b", "Second"), fix("c", "Third")]
    api.answers = {"/attack-paths/fixes": {"total": 3, "data": fixes}}
    (tmp_path / "gh").write_text(GH)
    (tmp_path / "gh").chmod(0o755)
    for count in (2, 3):
        run(api, "open_tickets.py", "example/security", count, path=tmp_path)
    issues = json.loads((tmp_path / "issues.json").read_text())
    assert [issue["title"] for issue in issues] == ["First", "Second", "Third"]
    line = "- critical: `web 'x' @octocat <!-- guardara c -->`"
    assert line in issues[0]["body"].splitlines()


def test_finds_a_package_in_the_newest_sboms(api: Api) -> None:
    def package(name: str, version: str) -> dict[str, str]:
        purl = f"pkg:deb/{name}@{version}"
        return {"name": name, "version": version, "purl": purl}

    names = enumerate(["web", "api", "web"])
    sboms = [{"id": n, "kind": "image", "name": name} for n, name in names]
    zlib, openssl = package("zlib", "1"), package("OpenSSL", "3.0.11")
    api.answers = {
        "/sboms": page(*sboms),
        "/sboms/1": {"packages": [zlib]},
        "/sboms/2": {"packages": [openssl, zlib]},
    }
    found = run(api, "find_package.py", "openssl")
    assert found == "web pkg:deb/OpenSSL@3.0.11\n"
    assert "/sboms/0" not in [path for path, _ in api.requests]


def test_compliance_adds_rows(api: Api, tmp_path: Path) -> None:
    standing = {
        "framework": "cis:aws",
        "name": "CIS AWS",
        "posture": None,
        "controls": {"ready": 41, "total": 62},
    }
    api.answers = {"/compliance": {"data": [standing]}}
    for _ in range(2):
        run(api, "compliance_snapshot.py", tmp_path / "out.csv")
    with (tmp_path / "out.csv").open() as file:
        [head, *rows] = csv.reader(file)
    assert head[0] == "date"
    assert [row[1:] for row in rows] == [
        ["cis:aws", "CIS AWS", "", "41", "62"]
    ] * 2
