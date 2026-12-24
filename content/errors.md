---
title: Errors and rate limits
description: What each error means, which ones to retry, and how to stay under the rate limit.
---
# Errors and rate limits

An error has an HTTP status and a JSON body that says what went wrong:

```json
{ "error": "this token does not have the findings:read scope" }
```

## What to do about each one

| Status | What happened | What to do |
| --- | --- | --- |
| `400` | A parameter has a wrong name or value. The message names it | Correct the request |
| `401` | The token is missing, mistyped, expired or revoked | Check it, or create a new one |
| `403` | The token doesn't have the scope this endpoint needs | Create a token with that scope |
| `404` | Your organization has nothing with that id, or the address is wrong | Check the id and the address |
| `405` | The request was not a `GET` | Use `GET`: the API is read-only |
| `429` | The token made too many requests | Wait as long as `Retry-After` says, then try again |
| `500`, `503` | Something went wrong on our side | Try again after a short wait |

Unknown parameters are refused rather than ignored. A mistyped filter gives you an error, never a list that looks right and isn't:

```json
{ "error": "unknown parameter sevrity" }
```

## Rate limit

Each token can make 120 requests a minute. After that the API answers `429`, with a `Retry-After` header that says how many seconds to wait.

To stay under it, ask for pages of 500, use `updated_since` so that you read only [what changed](/paging/#fetch-only-what-changed), and give each integration its own token.

## In the SDKs

The SDKs retry a `429`, a server error or a lost connection up to four times. They wait as long as `Retry-After` says, and a little longer each time when there is no such header. If it still fails, you get an error with the status and the API's message:

```sh tab
curl --fail-with-body --retry 4 \
  https://www.guardara.ai/api/v1/findings \
  -H "Authorization: Bearer $GUARDARA_API_TOKEN"
```

```python tab
from guardara import APIError, Guardara, GuardaraError

try:
    findings = Guardara().findings(status="open").take(10)
except APIError as error:
    print("the API said:", error.status, error.message)
except GuardaraError as error:
    print("the API could not be reached:", error)
```

```js tab
import { APIError, Guardara } from "guardara";

try {
  const findings = await new Guardara().findings({ status: "open" }).take(10);
} catch (error) {
  if (!(error instanceof APIError)) throw error;
  console.error("the API said:", error.status, error.reason);
}
```

```go tab
open := guardara.FindingsFilter{Status: guardara.FindingStatusOpen}
findings, err := client.Findings(open).Take(ctx, 10)
var refused *guardara.APIError
if errors.As(err, &refused) {
	log.Fatal("the API said: ", refused.Status, " ", refused.Message)
} else if err != nil {
	log.Fatal("the API could not be reached: ", err)
}
fmt.Println("read", len(findings), "findings")
```
