---
title: Find a package in everything you build
description: Answer "do we use it?" across every image and repository, from the SBOMs your pipelines send.
---
# Find a package in everything you build

When a new vulnerability is in the news, the first question is where you use the package. If your pipelines [send SBOMs](/ci/#send-an-sbom) to Guardara AI, this program answers it in one command.

## Run it

[Install the Python SDK](/sdks/#install) first. You need a token with the `sboms:read` scope.

```sh
python find_package.py openssl
```

It prints a line for each match, with the image or repository and the package's URL, which has its type, name and version:

```text
registry.example.com/app:1.4 pkg:deb/debian/openssl@3.0.11-1~deb12u2?distro=debian-12
```

## The program

```python file=examples/find_package.py
```

## What to know

- **No match doesn't always mean that you don't use it.** An image's SBOM lists Debian, Ubuntu and RPM packages, and npm, Python and Go packages. A repository's lists what these files name: `package-lock.json`, `npm-shrinkwrap.json`, `yarn.lock`, `requirements.txt` (only versions pinned with `==`), `Pipfile.lock`, `poetry.lock`, `go.mod`, `Cargo.lock`, `Gemfile.lock` and `composer.lock`. Other lock files, such as those of pnpm, Bun and uv, are not read. Java, .NET and Alpine packages are not listed.
- A distribution can split software into several packages, with names of its own. On Debian 12, programs that use OpenSSL load it from `libssl3`, and `openssl` is only the command-line tool. Look for each name.
- It reads the newest SBOM of each name. Two tags of an image are two names, so old tags show up as well.
- Guardara AI keeps SBOMs for at least 90 days. An image that was built longer ago may not be in the list.
- It sends one request for each SBOM. With more than 120 of them it meets the [rate limit](/errors/#rate-limit), and the SDK waits and carries on.
- An SBOM says what is there, not whether it is vulnerable or in use. Vulnerable packages in the images of your connected accounts are [cloud checks](https://api.guardara.ai/cloud-checks/) with the `check_id` `cwpp/vulnerable-package`. Those on the machines that run Guardara Sensor are [findings](https://api.guardara.ai/findings/) with the same `check_id`, and their `reachability` says whether the package was used.
