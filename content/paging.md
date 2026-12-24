---
title: Paging and syncing
description: Read long lists page by page, and keep a copy up to date by fetching only what changed.
---
# Paging and syncing

Read a long list in pages, and keep a copy of it up to date without reading it all again.

## Pages

[Findings](https://api.guardara.ai/findings/), [cloud checks](https://api.guardara.ai/cloud-checks/), [issues](https://api.guardara.ai/issues/) and [SBOMs](https://api.guardara.ai/sboms/) come in pages, in order of `id`:

```json
{ "data": [ ... ], "next_cursor": "90412" }
```

Send `next_cursor` back as `after` for the next page. On the last page it is `null`. `limit` is the page size: 100 by default, 500 at most.

The SDKs do this for you. Loop over the list, and they fetch each page when you get to it:

```sh tab
after=0
while [ "$after" != null ]; do
  page=$(curl -sSf -G https://www.guardara.ai/api/v1/findings \
    -H "Authorization: Bearer $GUARDARA_API_TOKEN" \
    -d limit=500 -d after="$after") || exit 1
  printf '%s' "$page" | jq -c '.data[]'
  after=$(printf '%s' "$page" | jq -r .next_cursor)
done
```

```python tab
from guardara import Guardara

for finding in Guardara().findings():
    print(finding["title"])
```

```js tab
import { Guardara } from "guardara";

for await (const finding of new Guardara().findings()) {
  console.log(finding.title);
}
```

```go tab
for finding, err := range client.Findings(guardara.FindingsFilter{}).All(ctx) {
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(finding.Title)
}
```

Attack paths, fixes and compliance are not paged. One request returns the answer, with at most 200 attack paths or 25 fixes.

## Fetch only what changed

Findings, cloud checks and issues take `updated_since`, which returns the records that changed at or after a time. Use it like this:

1. Note the time **before** you start.
2. Read every page, with `updated_since` set to the time you saved on the last run. Leave it out on the first run.
3. Once everything is stored, save the time from step 1, less a few minutes.

> [!NOTE]
> Don't save the newest `updated_at` you saw instead. Pages come in order of `id`, so a record can change after you have read past it, and the next run would skip it.

The overlap means that you sometimes get a record you already have. Replace your copy when the `id` is the same, or skip it when `updated_at` is too.

A finding also changes each time a scan sees it again, because its `last_seen` moves, and a cloud check each time a scan reports it. If you only care about news, compare `status`, `severity` and `risk_score` with your copy.

[Send findings to your SIEM](/guides/export-to-siem/) is a complete program that works this way.

## Notice what was fixed

Each list shows it in its own way:

- **Findings.** When a scan no longer finds the problem, `last_seen` stops moving. The `status` stays `open` until someone resolves the finding in Guardara Sensor's console, and goes back to `open` if a scan finds it again. Don't filter by status in a sync, or you won't see that change.
- **Cloud checks.** The failed result goes away, or keeps its `id` and turns to `pass`, or to `info` when the check no longer applies.
- **Issues.** When none of its findings are left, `resolved_at` is set. Ask for `status=resolved` too, because the list holds only open issues by default.
- **Attack paths.** The path leaves the list of open ones. Compare the `key` of each path with the ones you had. A path also leaves when someone suppresses it, or when more than 200 are open and it isn't among the most severe. One that Guardara Sensor reported stays until someone resolves it there.

If you keep a copy of cloud checks, read the whole list again from time to time, such as once a day, and drop what is no longer there. Results of an account you removed stay in the list. Leave them out by their `integration_id`.

An issue's `overdue` depends on the clock, so it can turn true without a change to the record. In your copy, work it out from `due_at`.
