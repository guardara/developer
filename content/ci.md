---
title: Scanning in CI
description: Scan Dockerfiles, Kubernetes manifests, CloudFormation and Terraform on every pull request.
---
# Scanning in CI

Find problems before they are deployed. Guardara Sensor scans your repository on every pull request, shows what to fix there, and fails the check when something serious turns up.

It reads Dockerfiles, Kubernetes manifests, CloudFormation templates and Terraform plans saved as JSON. If your plan has secret scanning, it also looks for secrets.

> [!NOTE]
> CI uses its own kind of token, which can only download the scanner and your license, and send results. Create it in Guardara AI under **Integrations → API keys → CI tokens**, not under **Settings → API**.

## GitHub Actions

The quickest way is **Integrations → GitHub** in Guardara AI: it stores the token and opens a pull request with the workflow for each repository you choose.

To set it up yourself, create a CI token, add it to the repository as an Actions secret called `GUARDARA_CI_TOKEN`, and save this as `.github/workflows/guardara-scan.yml`:

```yaml
name: Guardara scan

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read
  security-events: write # to show findings on the pull request
  actions: read # the same, in a private repository

jobs:
  scan:
    runs-on: ubuntu-latest
    # A pull request from a fork gets no secrets, so there is no token to scan it with.
    if: github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository
    steps:
      - uses: actions/checkout@v7
      - uses: guardara/scan-action@v1
        with:
          token: ${{ secrets.GUARDARA_CI_TOKEN }}
```

[scan-action](https://github.com/guardara/scan-action) lists the inputs, what the scan skips, and what to do in private repositories and for Dependabot.

## Other CI systems

Any Linux runner on x64 or arm64 with `bash`, `curl`, `tar` and GNU's `sha256sum` can run the scan. On Alpine, install them with `apk add bash curl tar coreutils`. Set `GUARDARA_CI_TOKEN` from your CI system's secrets, and describe the commit in the variables that GitHub Actions would set:

```sh
# Where the installer writes its settings
export GITHUB_PATH=/tmp/guardara.path GITHUB_ENV=/tmp/guardara.env

# What is being scanned. These are GitLab's names for it
export GITHUB_SERVER_URL="$CI_SERVER_URL" GITHUB_REPOSITORY="$CI_PROJECT_PATH"
export GITHUB_SHA="$CI_COMMIT_SHA" GITHUB_REF="refs/heads/$CI_COMMIT_REF_NAME"
if [ -n "${CI_MERGE_REQUEST_IID:-}" ]; then
  export GITHUB_REF="refs/pull/$CI_MERGE_REQUEST_IID/merge"
  export GITHUB_BASE_REF="$CI_MERGE_REQUEST_TARGET_BRANCH_NAME"
fi

# Its output includes the token, so keep it out of the log
curl -fsSL https://www.guardara.ai/install/ci.sh | bash > /dev/null
. /tmp/guardara.env && export GUARDARA_LICENSE_FILE
/tmp/guardara/guardara-node scan-repo . --upload --fail-on high
```

The last command exits with status 2 when it finds a problem that is high or critical, which fails the job.

Use `--upload` for merge requests and your default branch only. Guardara AI takes the last scan of any branch as the state of the repository.

> [!WARNING]
> Keep the `> /dev/null`. The installer's output is meant for GitHub Actions, which hides the token in it. Another system would show your CI token in the job's log. Errors still show.

## Options

| Option | What it does |
| --- | --- |
| `--fail-on` | Fail on a finding this severe or worse: `critical`, `high`, `medium`, `low` or `none` |
| `--upload` | Send the results to **Code scans** in Guardara AI |
| `--sarif FILE` | Write the results as SARIF, for a code host that can show them |
| `--format json` | Print the results as JSON |

An upload carries the findings and the commit they came from, not your files. A finding on a Dockerfile quotes the line it is about, so a secret in that line goes with it: an `ENV` or `ARG` value, a password in an `ADD` address, or a token in a `curl` command that is piped to a shell.

In the API, a repository whose last branch scan found something is one [issue](https://api.guardara.ai/issues/), with the number of findings and the worst one. The findings themselves are on **Code scans** in Guardara AI. For your own tools, use `--format json` or `--sarif`.

## Send an SBOM

An SBOM lists the packages in an image, so that you can later [find where one is used](/guides/find-a-package/). Add this step to the GitHub Actions job that builds the image, with the image's name in `IMAGE`:

```yaml
- name: Send the SBOM to Guardara AI
  env:
    GUARDARA_CI_TOKEN: ${{ secrets.GUARDARA_CI_TOKEN }}
    IMAGE: registry.example.com/app:1.4
  run: |
    curl -fsSL https://www.guardara.ai/install/ci.sh | bash
    docker save "$IMAGE" -o image.tar
    "$RUNNER_TEMP/guardara/guardara-node" sbom image.tar \
      --name "$IMAGE" --output sbom.json --upload
```

For a repository's own lock files, add this step after the scan. It runs on pushes only, so that a pull request's packages don't replace those of your main branch:

```yaml
- name: Send the repository's SBOM to Guardara AI
  if: ${{ !cancelled() && github.event_name == 'push' }}
  env:
    GUARDARA_CI_TOKEN: ${{ secrets.GUARDARA_CI_TOKEN }}
  run: guardara-node sbom . --output "$RUNNER_TEMP/sbom.json" --upload
```

On another CI system, add `--sbom sbom.json` to the `scan-repo` command above, but only when it scans your default branch.
