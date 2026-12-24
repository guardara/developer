---
title: Guides
description: Complete programs for common jobs, ready to run and to change.
---
# Guides

Each guide has a complete program in Python that you can run as it is. The programs are in [guardara/developer](https://github.com/guardara/developer/tree/main/examples), with their tests, under the MIT license.

<!-- guides -->

To run one, install the SDK and set your token:

```sh
pip install git+https://github.com/guardara/guardara-python@v0.1.0
export GUARDARA_API_TOKEN="gapi_..."
```

## Check what is built in first

Guardara AI sends new high-risk findings to Slack, Jira, ServiceNow, Splunk, Datadog or your own [webhook](/webhooks/) by itself. Set that up under **Settings → Notifications**. Slack and webhooks are on every plan, and the others need the Starter plan or a higher one.

Use the API when you want more than that: every record, another tool, or your own rules.
