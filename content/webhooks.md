---
title: Webhooks
description: Get new high-risk findings as signed JSON, sent to your own service.
---
# Webhooks

Guardara AI can send new high-risk findings to your own service, so that you don't have to ask the API for them. Each one comes as JSON in a signed `POST` request. Webhooks are on every plan.

## Set it up

You need to be an owner or admin. Your service needs an `https://` address that can be reached from the internet, with a certificate from a public authority.

1. In Guardara AI, go to **Settings → Notifications**, choose **Add channel**, and pick **Webhook** as the type.
2. Enter a name, the address, and the risk score from which findings are sent. The default is 80, which is critical.
3. Choose **Add channel**, and copy the signing secret that Guardara AI makes for you. It is shown only once.
4. Choose **Send test**. Your service gets a message with `test` as the `key`.

Findings that already have that risk score when you add the channel, change its risk score or turn it on again are not sent, even if they came while it was off. One that reaches the score later is sent, however old it is.

## What it sends

```json
{
  "event": "finding.high_risk",
  "sentAt": "2026-12-20T06:05:12.000Z",
  "finding": {
    "key": "node:90371",
    "title": "EC2 instance i-0abc12de34f567890 allows IMDSv1 (token not required)",
    "riskScore": 80,
    "severity": "high",
    "resource": "i-0abc12de34f567890",
    "where": "111122223333 · us-east-1",
    "reasons": [
      "Reachable from the internet: The asset has a public IP address or public access",
      "Starts an attack path to sensitive data: Internet-reachable instance i-0abc12de34f567890 (a public IP) can read S3 bucket example-payroll through role payroll-app"
    ],
    "link": "https://www.guardara.ai/findings"
  }
}
```

`event` says why you got it. New ones can be added, so ignore an event you don't know.

| Event | When it is sent |
| --- | --- |
| `finding.high_risk` | A finding or a failed cloud check reached the risk score you chose, or someone sent you a finding from Guardara AI |
| `finding.code` | A [code scan](/ci/) of a branch found something as severe as you chose for code findings. That is off unless you turn it on |
| `attack_path.fix` | Someone sent you a change from **Attack paths to fix first** |
| `coverage.dropped` | Something is no longer scanned as well as before, such as an account whose scans fail |

Every event has a `finding` with all the fields above. The last two events have one more object next to it:

- `"fix": {"paths": 7, "riskPoints": 45}` is the number of attack paths that the change breaks, and the risk points it takes off open findings.
- `"coverage": {"state": "failing", "previous": "ok"}` is how well it is scanned now, and how well before: `ok`, `on_demand`, `never`, `partial`, `gap`, `stale`, `failing` or `silent`. Both can be the same when a Guardara Sensor no longer covers one of its accounts, and `reasons` says which.

`key` says what the message is about:

| Key | What it stands for |
| --- | --- |
| `node:90371` | The [finding](https://api.guardara.ai/findings/) with this `id` in the API |
| `cloud:51220` | The [cloud check](https://api.guardara.ai/cloud-checks/) with this `id` in the API |
| `ci:...` | A code finding on one branch. It isn't in the API, and a secret gets a new key when it moves to another line |
| `fix:...` | The change with the `key` that follows, in [what to fix first](https://api.guardara.ai/attack-paths/#list-what-to-fix-first) |
| `coverage:...` | What is no longer scanned as well, such as an account's disks in one region. Its next drop has the same key |

- `riskScore` is `null` for every event except `finding.high_risk`. `resource`, `where` and `reasons` can be empty.
- `title`, `resource`, `where` and `reasons` are texts to show to people. Names in them, and in a `fix:` key, come from what was scanned, and an attacker may have chosen them, so escape them before you show them in a page.

## Check the signature

Anyone who learns the address can send to it. Check the `X-Guardara-Signature` header before you trust a message:

```text
X-Guardara-Signature: t=1797746712,v1=0b0569ab601064b65ac18b94acf0f39561f979713aa3b1a43bec1e7dc094236a
```

`t` is the time it was sent, in seconds since 1970. `v1` is the HMAC-SHA256 of `t`, a dot and the body, in hex, with your signing secret as the key. Use the body exactly as it arrived, before you parse it.

```python tab
import hashlib
import hmac
import time


def is_from_guardara(signature: str | None, body: bytes, secret: str) -> bool:
    """`signature` is the header, and `body` the request's body before you parse it."""
    parts = dict(part.partition("=")[::2] for part in (signature or "").split(","))
    sent, given = parts.get("t", ""), parts.get("v1", "")
    if not sent.isdecimal() or not given.isascii():
        return False
    signed = f"{sent}.".encode() + body
    expected = hmac.new(secret.encode(), signed, hashlib.sha256).hexdigest()
    return hmac.compare_digest(given, expected) and abs(time.time() - int(sent)) < 300
```

```js tab
import { createHmac, timingSafeEqual } from "node:crypto";

// signature is the header, and body the request's body before you parse it.
export function isFromGuardara(signature, body, secret) {
  const parts = (signature ?? "").split(",").map(part => part.split("="));
  const { t = "", v1 = "" } = Object.fromEntries(parts);
  const mac = createHmac("sha256", secret).update(`${t}.`).update(body);
  const expected = Buffer.from(mac.digest("hex"));
  const given = Buffer.from(v1);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  return Math.abs(Date.now() / 1000 - Number(t)) < 300;
}
```

```go tab
// isFromGuardara takes the header, and the request's body before you parse it.
func isFromGuardara(signature string, body []byte, secret string) bool {
	parts := map[string]string{}
	for _, part := range strings.Split(signature, ",") {
		name, value, _ := strings.Cut(part, "=")
		parts[name] = value
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(parts["t"] + "."))
	mac.Write(body)
	expected := hex.EncodeToString(mac.Sum(nil))
	if !hmac.Equal([]byte(parts["v1"]), []byte(expected)) {
		return false
	}
	sent, err := strconv.ParseInt(parts["t"], 10, 64)
	return err == nil && time.Since(time.Unix(sent, 0)).Abs() < 5*time.Minute
}
```

The check also refuses messages that are more than five minutes old, so that nobody can send you a copy of an old one.

> [!WARNING]
> Don't let your service start without the secret. With an empty one, anyone can sign a message.

## Answer it

- Answer with a `2xx` status within 15 seconds, also to messages that you ignore, and do slow work afterwards. A redirect counts as a failure.
- If your service doesn't accept a finding, Guardara AI tries again after a later scan, three times in all, and the findings behind it wait. **Settings → Notifications** shows the last error.
- The three tries can be over within minutes. After an outage, look for what you missed in the API's [findings](https://api.guardara.ai/findings/) and [cloud checks](https://api.guardara.ai/cloud-checks/).
- `coverage.dropped`, and what someone sends you by hand, get only one try. **Settings → Notifications** doesn't show when that one fails.
- A message can come twice when your answer gets lost. Before you open a ticket for a finding, check whether you have one for the same `key`. Don't do that for `coverage.dropped`, or you miss the next drop.
- After a scan, a channel gets at most 10 findings. The others follow after the next scans.
- You are not told when something was fixed, and not always when it comes back. The API shows that: see [notice what was fixed](/paging/#notice-what-was-fixed).
