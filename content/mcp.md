---
title: MCP server
description: Let Claude, Cursor and other AI assistants answer questions from your Guardara AI data.
---
# MCP server

Ask an AI assistant about your own cloud security, and it looks up the answer in Guardara AI. The server speaks the [Model Context Protocol](https://modelcontextprotocol.io), which Claude, Cursor and many other assistants support.

- "What should we fix first this week, and why?"
- "Which critical issues are overdue?"
- "Which of our images ship lodash, and in which versions?"
- "How far are we from passing CIS AWS?"

It is read-only: the assistant can't change anything in Guardara AI.

## Set it up

1. Create a token under **Settings → API**, with the scopes you want the assistant to read. See [Authentication](/authentication/).
2. Install [uv](https://docs.astral.sh/uv/getting-started/installation/), which downloads and runs the server, and [Git](https://git-scm.com/downloads), which uv needs for the download.
3. Add the server to your assistant.

For Claude Code, with the token in `GUARDARA_API_TOKEN`:

```sh
claude mcp add guardara -e GUARDARA_API_TOKEN="$GUARDARA_API_TOKEN" -- \
  uvx --from git+https://github.com/guardara/guardara-mcp@v0.1.0 guardara-mcp
```

For Claude Desktop, Cursor and others that have an `mcpServers` setting:

```json
{
  "mcpServers": {
    "guardara": {
      "command": "uvx",
      "args": [
        "--from",
        "git+https://github.com/guardara/guardara-mcp@v0.1.0",
        "guardara-mcp"
      ],
      "env": { "GUARDARA_API_TOKEN": "gapi_..." }
    }
  }
}
```

Then ask it to check your Guardara token. The answer names the scopes it can read.

## Tools

| Tool | What it reads | Scope |
| --- | --- | --- |
| `list_fixes` | The changes that break the most attack paths | `attack-paths:read` |
| `list_attack_paths` | Chains of findings from an entry point to something worth protecting | `attack-paths:read` |
| `list_issues` | Findings grouped by the thing to fix, with due dates | `findings:read` |
| `list_findings` | What Guardara Sensor found | `findings:read` |
| `list_cloud_checks` | Check results on connected cloud accounts | `findings:read` |
| `list_sboms`, `get_sbom` | SBOMs from your pipelines, and their packages | `sboms:read` |
| `get_compliance` | Standing on each framework | `compliance:read` |
| `check_token` | The token's organization and scopes | any |

## Before you connect it

- **Your data goes to the assistant.** What a tool returns, such as resource names and findings, is sent to the company that runs the assistant's model. Check that your organization allows that.
- **Findings quote the systems that were scanned.** An attacker can choose a name there and try to give the assistant orders with it. The server tells the assistant to treat such text as data, which lowers the risk but doesn't remove it. Take care with an assistant that can also run commands or change systems.
- **The token sits in a settings file.** Anyone who can read the file can use the token. Revoke it under **Settings → API** when you no longer need it.

The source is in [guardara-mcp](https://github.com/guardara/guardara-mcp).
