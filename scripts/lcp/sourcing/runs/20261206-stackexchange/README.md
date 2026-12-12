# Stack Exchange public data (#49), 2026-12-06

**Candidates 0; eligible 0.** A metadata-only API design is documented, but application-use/access clearance and per-revision attribution are unverified. Local seed/article/Q&A/body receivers and source CHECK support are absent. No question/answer data call, SEDE query, body, image, dump or DB write occurred.

## Content license and attribution

The official [licensing Help](https://stackapps.com/help/licensing) distinguishes contributions before **2011-04-08 UTC: CC BY-SA2.5**; from then until **2018-05-02 UTC:3.0**; and from that date onward **4.0**. The applicable question/answer revision license is in its post timeline. A current footer or initial question date cannot establish every revision's license. No item/revision rights were passed here.

Retain supplied author/pseudonym and attribution parties, specific post/source URL, title when supplied, correct license/version/link and notices; indicate changes according to that license and preserve ShareAlike for adaptations. Credit question and answer authors separately. The [API terms](https://stackoverflow.com/legal/api-terms-of-use) additionally require visible Stack Exchange Network source identification; text URLs can substitute when browsing is unavailable. No branding assets were copied.

The [Public Network Terms](https://stackoverflow.com/legal/terms-of-service/public) were marked updated 2025-11-13 when checked. Their 13/general and16/EU access ages are service conditions, not reading-age evidence. Their referenced [Acceptable Use Policy](https://stackoverflow.com/legal/acceptable-use-policy) restricts certain automated collection purposes and harmful volumes. Open copyright licensing is separate from authorized platform acquisition. This task does not assume that a learning service or AI-assisted workflow has use clearance.

## API, robots and Data Explorer

Official [filter docs](https://api.stackexchange.com/docs/filters) and [creation docs](https://api.stackexchange.com/docs/create-filter) support a custom filter based on `none`, including selected id/title/link/license/author/date/tag/score/view metadata and quota/backoff fields. The [question schema](https://api.stackexchange.com/docs/types/question) identifies `content_license`, owner and link. Such a design must exclude all bodies, markdown, excerpts, nested answers/comments and profile images. “Safe filter” concerns HTML safety; it does not mean body-free. No filter or question endpoint was invoked. [Throttles](https://api.stackexchange.com/docs/throttle) require backoff and discourage identical calls more than once per minute; rate allowance is not reuse permission.

Actual robots-only probes: `stackexchange.com`418, `stackoverflow.com`418, API host400, Data Explorer403 with HTML challenge. No readable robots directives were obtained. These are unavailable permission evidence, **not a claim that all API use is forbidden**. There was no retry, user-agent switch, login, proxy or bypass, and no data request followed these probes.

[Data Explorer help](https://data.stackexchange.com/help) was inaccessible through the web tool. SEDE offers SQL exploration of public network data, but metadata selection versus post bodies depends on query projection; no query/CSV export was run. The [official-org former code repository](https://github.com/StackExchange/StackExchange.DataExplorer) does not establish current service permission, data freshness or export availability. No exact refresh schedule is asserted and no public dump was downloaded. Metadata-only designs are described without claiming a validated runtime path.

## Receiver and Q&A fit

Live read-only CHECK queries found none of `stackexchange`, `stack_exchange` or `stackoverflow` allowed in `library_seed_catalog`, `library_books` or `library_articles`. Code searches found no receiver in ACP/LCP/library pipeline. `committable.ts`, `article-commit.ts`, catalog contract and request routing provide no dedicated Stack Exchange Q&A/body ingestion. `body_source` remains null; this investigation does not add a CHECK or source adapter.

Q&A needs the question-to-answer relation, separate author/revision licenses, technical markup/code context and quality review. Flattening a discussion into one article loses that context. Acceptance/votes measure community signals, not correctness or reading suitability. No child/teen suitability, CEFR or reading age is assigned. Those are design assessments, without inspection of question/answer bodies.

## Files and validation

- `probe.mjs`, `robots.json`: four bounded robots-only responses.
- `evidence.json`: official policies, metadata design, live CHECK result, format/support assessment and zero-operation counts.
- `validate.mjs`, `result.json`: offline checks; `stackexchange.jsonl`: intentionally empty.
- `validate.test.mjs`: UTC license boundaries, metadata field allowlist, absent receiver/access evidence and body/dump rejection.

Run `node scripts/lcp/sourcing/runs/20261206-stackexchange/validate.mjs` and `node --test scripts/lcp/sourcing/runs/20261206-stackexchange/validate.test.mjs`. Three tests and two syntax checks passed. Offline reexecution uses no network. API/body/DB/auth/browser/dump tests were not run because data acquisition is outside this policy investigation. Only the owned investigation folder was written; no existing source, DB or Git operation was changed.
