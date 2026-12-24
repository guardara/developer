---
title: SDKs
description: Read the Guardara AI API from Python, JavaScript, TypeScript or Go.
---
# SDKs

The SDKs turn the API into ordinary functions. They fetch pages as you need them, retry when it makes sense, and know the type of every field.

| Language | Needs | Source |
| --- | --- | --- |
| Python | Python 3.11 or newer | [guardara-python](https://github.com/guardara/guardara-python) |
| JavaScript and TypeScript | Node.js 22 or newer | [guardara-js](https://github.com/guardara/guardara-js) |
| Go | Go 1.24 or newer | [guardara-go](https://github.com/guardara/guardara-go) |

They are open source, under the MIT license, and need no other packages.

## Install

```python tab bash
pip install git+https://github.com/guardara/guardara-python@v0.1.0
```

```js tab bash
npm install --allow-git=root github:guardara/guardara-js#v0.1.0
```

```go tab bash
go get github.com/guardara/guardara-go@v0.1.0
```

> [!WARNING]
> Install them from GitHub, as above. They are not on PyPI or npm yet, so a package called `guardara` there is not ours.

With npm 12 or newer, a project that uses the JavaScript SDK also needs the line `allow-git=root` in its `.npmrc`. Without it, npm refuses to install anything from GitHub the next time you or your CI set up the project.

## Create a client

A client takes its token from the `GUARDARA_API_TOKEN` environment variable. If you keep it in a secret manager, pass it in instead:

```python tab
from guardara import Guardara

guardara = Guardara()  # or Guardara(token)
```

```js tab
import { Guardara } from "guardara";

const guardara = new Guardara(); // or new Guardara({ token })
```

```go tab
client, err := guardara.New() // or guardara.New(guardara.WithToken(token))
if err != nil {
	log.Fatal(err)
}
```

## Read a list

Loop over a list to read all of it, or take only as many records as you need:

```python tab
for issue in guardara.issues(overdue=True):
    print(issue["title"], issue["due_at"])

ten = guardara.issues(overdue=True).take(10)
```

```js tab
for await (const issue of guardara.issues({ overdue: true })) {
  console.log(issue.title, issue.due_at);
}

const ten = await guardara.issues({ overdue: true }).take(10);
```

```go tab
overdue := guardara.IssuesFilter{Overdue: guardara.Ptr(true)}
for issue, err := range client.Issues(overdue).All(ctx) {
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(issue.Title, issue.DueAt)
}

ten, err := client.Issues(overdue).Take(ctx, 10)
```

The [API reference](https://api.guardara.ai/) has a sample in each language for every endpoint.

## What they do for you

- **Paging.** They ask for the next page when you get to it.
- **Retries.** A `429`, a server error or a lost connection is tried again up to four times, after the wait the API asks for. [Errors and rate limits](/errors/) shows how to handle what is left.
- **Types.** Every record and filter has a type, generated from the same description as the API reference.
- **Token safety.** The token goes to Guardara AI over HTTPS and nowhere else: they refuse redirects, and never print it.

## Another language

Every endpoint is in one [OpenAPI 3.1 file](https://api.guardara.ai/openapi.yaml), which you can give to a code generator.
