---
title: Send findings to your SIEM
description: Export findings, failed cloud checks and issues as JSON lines, and only what changed since the last run.
---
# Send findings to your SIEM

This program writes one JSON record a line, which every SIEM and log shipper can read. The first run writes everything, and each later run only what changed.

> [!NOTE]
> If you use Splunk or Datadog and want only new high-risk findings, Guardara AI can send those itself. Set that up under **Settings → Notifications**. It needs the Starter plan or a higher one.

## Run it

[Install the Python SDK](/sdks/#install) first. You need a token with the `findings:read` scope.

```sh
python export_findings.py last_run.txt >> guardara.jsonl
```

`last_run.txt` remembers where the program got to. Point your log shipper at `guardara.jsonl`, and run the program on a schedule.

For cron, install the SDK in a virtual environment next to the program, because cron doesn't use the one of your shell:

```sh
python3 -m venv /opt/guardara/venv
/opt/guardara/venv/bin/pip install git+https://github.com/guardara/guardara-python@v0.1.0
```

Then put the command in a small script:

```sh export.sh
#!/bin/sh
cd /opt/guardara || exit 1
. ./token.env   # export GUARDARA_API_TOKEN="gapi_..."
venv/bin/python export_findings.py last_run.txt >> guardara.jsonl
```

```text crontab
*/15 * * * * sh /opt/guardara/export.sh
```

Let only the account that runs the job read `token.env`. `guardara.jsonl` lists what is wrong with your cloud, so let only that account and your log shipper read it.

## The program

```python file=examples/export_findings.py
```

## What to know about the records

- `record_type` is `finding`, `cloud_check` or `issue`. The other fields are the ones in the [API reference](https://api.guardara.ai/).
- A record can come twice, because each run reads the last few minutes again. Drop lines with a `record_type`, `id` and `updated_at` that you already have.
- A finding or cloud check comes again each time a scan reports it, so filter on `status`, `severity` or `risk_score` if you alert on changes.
- A fixed issue comes with a `resolved_at`. That is the record to watch for what was fixed: a finding stays `open` until someone resolves it in Guardara Sensor's console, and a failed cloud check goes away or turns to `pass` or `info`, which this program doesn't read. [Notice what was fixed](/paging/#notice-what-was-fixed) has the details.

To alert on what matters most, start with `risk_score` of 80 or more. That is critical in Guardara AI too.
