"""Write what changed since the last run, one JSON record a line.

    python export_findings.py last_run.txt >> guardara.jsonl

Needs GUARDARA_API_TOKEN, with the findings:read scope.
"""

import json
import sys
from collections.abc import Iterator, Mapping
from datetime import UTC, datetime, timedelta
from pathlib import Path

from guardara import Guardara

# Each run reads the last few minutes again: a clock can be a little off, and a
# change can still be on its way into the database when a run starts.
OVERLAP = timedelta(minutes=5)


def changes(
    since: datetime | None,
) -> Iterator[tuple[str, Mapping[str, object]]]:
    guardara = Guardara()
    for finding in guardara.findings(updated_since=since):
        yield "finding", finding
    for check in guardara.cloud_checks(status="fail", updated_since=since):
        yield "cloud_check", check
    # The API lists open issues unless you ask for the resolved ones.
    for issue in guardara.issues(status="open", updated_since=since):
        yield "issue", issue
    for issue in guardara.issues(status="resolved", updated_since=since):
        yield "issue", issue


def main(last_run: Path) -> None:
    started = datetime.now(UTC)
    since = (
        datetime.fromisoformat(last_run.read_text())
        if last_run.exists()
        else None
    )
    for record_type, record in changes(since):
        print(json.dumps({"record_type": record_type, **record}))
    # Saved last, so that a run that stops halfway is done again in full.
    sys.stdout.flush()
    last_run.write_text((started - OVERLAP).isoformat())


if __name__ == "__main__":
    main(Path(sys.argv[1]))
