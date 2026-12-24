---
title: Track compliance over time
description: Record your standing on each framework every day, for a chart or a report.
---
# Track compliance over time

The API returns where you stand on each framework now. This program adds that to a CSV file once a day, so that you can chart it, or show an auditor how it changed.

## Run it

[Install the Python SDK](/sdks/#install) first. You need a token with the `compliance:read` scope.

```sh
python compliance_snapshot.py compliance.csv
```

Run it once a day. The file gets one row for each framework:

```text compliance.csv
date,framework,name,posture,controls_ready,controls_total
2026-12-20,cis:aws,CIS AWS Foundations,87,41,62
```

## The program

```python file=examples/compliance_snapshot.py
```

## What the columns mean

- `posture` is the percentage of check results that pass. It is empty until there are results.
- `controls_ready` counts the controls that pass their checks or are covered by approved evidence, out of `controls_total`.

[Compliance](https://api.guardara.ai/compliance/) has the rest: controls that failed, that have no results yet, or that need evidence from a person.
