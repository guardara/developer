# Guardara Developers

The site at [developer.guardara.ai](https://developer.guardara.ai): how to read your cloud security
and compliance data from Guardara AI, with guides, SDKs and tools.

Looking for something else?

- [API reference](https://api.guardara.ai), from [guardara/api](https://github.com/guardara/api)
- SDKs for [Python](https://github.com/guardara/guardara-python), [JavaScript and TypeScript](https://github.com/guardara/guardara-js) and [Go](https://github.com/guardara/guardara-go)
- [MCP server](https://github.com/guardara/guardara-mcp) for AI assistants
- [GitHub Action](https://github.com/guardara/scan-action) that scans pull requests

## Examples

[`examples/`](examples) holds the programs from the guides. They need Python 3.11 or newer, the SDK
and an [API token](https://developer.guardara.ai/authentication/).

| Program | What it does |
| --- | --- |
| [`export_findings.py`](examples/export_findings.py) | [Sends findings to your SIEM](https://developer.guardara.ai/guides/export-to-siem/), and only what changed |
| [`open_tickets.py`](examples/open_tickets.py) | [Opens tickets for what to fix first](https://developer.guardara.ai/guides/fix-first-tickets/) |
| [`find_package.py`](examples/find_package.py) | [Finds a package](https://developer.guardara.ai/guides/find-a-package/) in every image and repository |
| [`compliance_snapshot.py`](examples/compliance_snapshot.py) | [Tracks compliance over time](https://developer.guardara.ai/guides/track-compliance/) |

To check a change to them:

```sh
pip install -r examples/requirements.txt
ruff check examples && mypy && pytest examples
```

## Work on the site

You need Node.js 22 or newer.

```sh
npm install
npm run dev    # http://localhost:8080
```

| File | What it holds |
| --- | --- |
| `content/` | The pages, in Markdown. A code block with `file=examples/...` shows that file |
| `build.mjs` | The front page, the menu, and how pages are put together |
| `site.mjs`, `theme/` | The page shell and its styles. [guardara/api](https://github.com/guardara/api) has the same copy: change both |

A push to `main` publishes the site.

## License

[MIT](LICENSE)
