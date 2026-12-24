---
title: Open tickets for what to fix first
description: Turn the changes that break the most attack paths into tickets, without opening one twice.
---
# Open tickets for what to fix first

An attack path is a chain of findings that leads from an entry point, such as the internet, to something worth protecting. Many paths share a step, so one change can break several of them. [List what to fix first](https://api.guardara.ai/attack-paths/#list-what-to-fix-first) ranks those changes for you.

This program opens a GitHub issue for the best ones.

> [!NOTE]
> For Jira and ServiceNow, Guardara AI can do this itself, on the Starter plan or a higher one. An owner or admin adds the channel under **Settings → Notifications**, and then finds **Send to…** next to each fix in **Attack paths to fix first**, on the page **Misconfigurations & attack paths**.

## Run it

[Install the Python SDK](/sdks/#install) first. You need a token with the `attack-paths:read` scope, and GitHub's [`gh`](https://cli.github.com) tool, signed in. This opens issues in `example/security` for the best five changes:

```sh
python open_tickets.py example/security 5
```

Use a private repository. The issues say how your cloud can be attacked.

## The program

```python file=examples/open_tickets.py
```

## How it works

- Each issue carries the change's `key` in a hidden comment, which is how the next run knows that it is there.
- A change is skipped when its issue is closed, too. That lets you accept a risk by closing its issue, but it also means that a problem that comes back doesn't get a new one. Reopen the old issue then.
- Names of resources come from the systems that were scanned, and an attacker may have chosen them. The program writes them as code, so that they can't mention people or add links.
- To use another tracker, replace the two calls to `gh issue`, and remove the one to `gh label`. Keep the `key` in a field you can search.
