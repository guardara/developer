---
title: Authentication
description: Create API tokens, choose their scopes, and keep them safe.
---
# Authentication

Every request carries an API token, which decides whose data you see and which parts of it.

```text
Authorization: Bearer gapi_...
```

## Create a token

Owners and admins create tokens in Guardara AI under **Settings → API**. You choose:

- **Its scopes.** Give it only the ones its job needs.
- **When it expires.** After 30, 90 or 365 days, or never until you revoke it.

The token is shown once. Guardara AI keeps only a hash of it, so a lost token can't be looked up: revoke it and create another. An organization can have 25 tokens in use.

## Scopes

| Scope | What it reads |
| --- | --- |
| `findings:read` | [Findings](https://api.guardara.ai/findings/), [cloud checks](https://api.guardara.ai/cloud-checks/) and [issues](https://api.guardara.ai/issues/) |
| `attack-paths:read` | [Attack paths](https://api.guardara.ai/attack-paths/), and what to fix first |
| `sboms:read` | [SBOMs](https://api.guardara.ai/sboms/) and their packages |
| `compliance:read` | [Standing](https://api.guardara.ai/compliance/) on each framework |

All of them are read-only. A token without the right scope gets a `403` that names the scope it needs.

## Check a token

A request to the API's root works with any token and says what it can do:

```sh tab
curl https://www.guardara.ai/api/v1 \
  -H "Authorization: Bearer $GUARDARA_API_TOKEN"
```

```python tab
from guardara import Guardara

print(Guardara().token())
```

```js tab
import { Guardara } from "guardara";

console.log(await new Guardara().token());
```

```go tab
client, err := guardara.New()
if err != nil {
	log.Fatal(err)
}
token, err := client.Token(ctx)
if err != nil {
	log.Fatal(err)
}
fmt.Println(token.OrganizationID, token.Scopes)
```

## Keep tokens safe

A token can read a list of everything that is wrong with your cloud, so treat it like a password.

- Keep it in a secret manager or an environment variable, never in code or a repository.
- Use one token for each integration. You can then revoke one without breaking the others.
- Call the API from a server or a script. A web page can't: browsers block it, and a token in a page is a token anyone can read.
- To replace a token, create the new one, switch your integration over, then revoke the old one.

If a token leaks, revoke it under **Settings → API**. It stops working at once. **Compliance → Change tracker** shows who created and revoked each token.

## More than one organization

A token reads the one organization it was created in. If you look after several, create a token in each and run your integration once for each token.

If your code passes each token to an SDK, leave `GUARDARA_API_TOKEN` unset. A client that gets no token uses that one, and would read the wrong organization.
