---
title: Quickstart
description: Create a token, check that it works, and list your critical issues.
---
# Quickstart

Three steps from nothing to a list of your critical issues.

## Create a token

In [Guardara AI](https://www.guardara.ai/login), open **Settings → API** and create a token with the `findings:read` scope. You need to be an owner or an admin. Copy the token now, because it is shown only once.

Keep it in an environment variable, so that it stays out of your code:

```sh
export GUARDARA_API_TOKEN="gapi_..."
```

## Check that it works

```sh
curl https://www.guardara.ai/api/v1 \
  -H "Authorization: Bearer $GUARDARA_API_TOKEN"
```

The answer says which organization the token reads, and what it may read:

```json
{ "organization_id": 4182, "token_id": 37, "scopes": ["findings:read"] }
```

## List your critical issues

Install the SDK for your language, or use cURL and skip this step. The SDKs need Python 3.11, Node.js 22 or Go 1.24, or newer.

```python tab bash
pip install git+https://github.com/guardara/guardara-python@v0.1.0
```

```js tab bash
npm install --allow-git=root github:guardara/guardara-js#v0.1.0
```

```go tab bash
go mod init example.com/issues
go get github.com/guardara/guardara-go@v0.1.0
```

This lists the critical issues that are open. An issue groups the findings on one resource, and `top_finding` is the worst of them:

```sh tab
curl -G https://www.guardara.ai/api/v1/issues \
  -H "Authorization: Bearer $GUARDARA_API_TOKEN" \
  -d severity=critical
```

```python tab
from guardara import Guardara

guardara = Guardara()
for issue in guardara.issues(severity="critical"):
    print(issue["title"], issue["top_finding"])
```

```js tab
import { Guardara } from "guardara";

const guardara = new Guardara();
for await (const issue of guardara.issues({ severity: "critical" })) {
  console.log(issue.title, issue.top_finding);
}
```

```go tab
package main

import (
	"context"
	"fmt"
	"log"

	"github.com/guardara/guardara-go"
)

func main() {
	client, err := guardara.New()
	if err != nil {
		log.Fatal(err)
	}
	critical := guardara.IssuesFilter{Severity: guardara.SeverityCritical}
	for issue, err := range client.Issues(critical).All(context.Background()) {
		if err != nil {
			log.Fatal(err)
		}
		fmt.Println(issue.Title, issue.TopFinding)
	}
}
```

An empty list means that nothing critical is open.

The SDKs read the token from `GUARDARA_API_TOKEN`, fetch each page as you need it, and wait when they meet the rate limit.

## Where next

- [Authentication](/authentication/): scopes, expiry and keeping tokens safe
- [Paging and syncing](/paging/): read long lists, and only what changed
- [Guides](/guides/): complete programs for common jobs
- [API reference](https://api.guardara.ai/): every list, filter and field
