"""Add today's standing on each framework to a CSV file.

    python compliance_snapshot.py compliance.csv

Needs GUARDARA_API_TOKEN, with the compliance:read scope.
"""

import csv
import sys
from datetime import UTC, datetime
from pathlib import Path

from guardara import Guardara

COLUMNS = [
    "date",
    "framework",
    "name",
    "posture",
    "controls_ready",
    "controls_total",
]


def main(file: Path) -> None:
    today = datetime.now(UTC).date().isoformat()
    rows = [
        [
            today,
            standing["framework"],
            standing["name"],
            standing["posture"],
            standing["controls"]["ready"],
            standing["controls"]["total"],
        ]
        for standing in Guardara().compliance()
    ]
    first_time = not file.exists()
    with file.open("a", newline="") as out:
        csv.writer(out).writerows([COLUMNS, *rows] if first_time else rows)


if __name__ == "__main__":
    main(Path(sys.argv[1]))
