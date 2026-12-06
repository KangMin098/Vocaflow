# Comic Book Plus (#57) — skip, 2026-12-06

**Candidates 0; eligible 0.** The first actual site request, [robots.txt](https://comicbookplus.com/robots.txt), returned **HTTP 403, HTML access challenge**. Robots directives and listing permission could not be verified. Per the assignment, the catalog step was skipped. No catalog rows were reconstructed from search snippets.

`preflight.json` records the status, content type and challenge detection. After this result there were no direct legal, list, item, body, image, feed, authentication or download requests. No challenge workaround, account creation, DB write or product-code change occurred.

## What can be established

Official pages already indexed by search show public issue-level metadata: title/series, date/issue number, language, pages/file format, uploader/scan contributor, rating, views and download counts. The official [contributor page](https://comicbookplus.com/?cbplus=contributor_pmackscans_s_s_0) says downloading and forum participation require a free account or login. Public online reading and downloadable reuse are separate; neither permits an automated harvest here. Search evidence was crawled about five months ago and was not imported as current candidates.

The official indexed [issue metadata page](https://comicbookplus.com/?dlid=66485) describes a public-domain hosting aim and infringement-contact process. A site-wide PD assertion does not prove each issue's rights in the target jurisdiction. Some additional catalog data is credited to Grand Comics Database under a Creative Commons Attribution license; that does not license comic scans or every field on the site. A specific CC version/API/export contract was not established. Robots/terms/API permission remains unverified.

The repository's existing `scripts/comic/pd/sources/browser-assist.mjs` documents a 2026-08-09 observation of bot and listing/bulk restrictions and deliberately supplies only human-driven assistance. This historical evidence supports keeping automation disabled but is not presented as a fresh robots result. That adapter was not executed. No supported automatic metadata/body route was established.

## Files and validation

- `probe.mjs`: one robots-only request using an identified metadata-research agent; `preflight.json`: actual response metadata. This is not a collector. Do not rerun to circumvent the refusal.
- `evidence.json`: distinguishes actual response, official indexed metadata/account notices and historical repository support.
- `eligibility.mjs`: offline gate; `result.json`: skip reason and zero-access counts; `comic-book-plus.jsonl`: intentionally empty candidates.
- `eligibility.test.mjs`: observed refusal, error/empty/challenge handling, and readable robots alone not granting unverified terms/path permission.

Validation: `node --test scripts/lcp/sourcing/runs/20261206-comic-book-plus/eligibility.test.mjs` (3 tests); `node --check` on both modules; offline rerun deterministic with zero external calls. Browser, login, DB and body tests were not run because this investigation stops at the access gate.
