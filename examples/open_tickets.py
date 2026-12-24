"""Open a GitHub issue for each change that breaks the most attack paths.

    python open_tickets.py example/security 5

Run it as often as you like: a change that has an issue already, open or
closed, is skipped.

Needs GUARDARA_API_TOKEN, with the attack-paths:read scope, and GitHub's gh
tool, signed in to an account that can write issues in the repository.
"""

import json
import re
import subprocess
import sys
from urllib.parse import quote

from guardara import Guardara
from guardara.models import Fix

LABEL = "guardara"


def gh(*arguments: str, body: str | None = None) -> str:
    command = ["gh", *arguments]
    return subprocess.run(
        command, input=body, stdout=subprocess.PIPE, text=True, check=True
    ).stdout


def keys_with_a_ticket(repository: str) -> set[str]:
    issues = gh(
        *("issue", "list", "--repo", repository, "--label", LABEL),
        *("--state", "all", "--limit", "1000", "--json", "body"),
    )
    bodies = "\n".join(issue["body"] for issue in json.loads(issues))
    # On a line of its own: a name in the text could look like a key too.
    key = re.compile(r"^<!-- guardara (\S+) -->\s*$", re.MULTILINE)
    return set(key.findall(bodies))


def as_code(text: str) -> str:
    """Shows a scanned system's text as it is: no mentions, links or markup."""
    return "`" + " ".join(text.replace("`", "'").split()) + "`"


def ticket(fix: Fix, key: str) -> str:
    lines = [fix["how"], "", "This breaks these attack paths:", ""]
    for path in fix["paths"]:
        lines.append(f"- {path['severity']}: {as_code(path['title'])}")
    return "\n".join([*lines, "", f"<!-- guardara {key} -->"])


def main(repository: str, count: int) -> None:
    fixes = Guardara().fixes()["data"][:count]
    label = ("--color", "2859d6", "--force")
    gh("label", "create", LABEL, "--repo", repository, *label)
    done = keys_with_a_ticket(repository)
    for fix in fixes:
        key = quote(fix["key"], safe="")
        if key in done:
            continue
        opened = gh(
            *("issue", "create", "--repo", repository, "--label", LABEL),
            *("--title", fix["title"][:200], "--body-file", "-"),
            body=ticket(fix, key),
        )
        print(opened.strip())


if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]))
