# Universe Today (31) — metadata investigation, 2026-12-06

Outcome: **harvest eligible 0; staged metadata 50, all hold**. Source rights are documented, but this repository has no supported `universe_today` source or body ingestion path. No article page, feed, image or body was requested. No DB write or product code change occurred. This is a bounded homepage sample, not a completed 800-item / three-year catalog.

## Rights, attribution and audience

- Official [Contact Us](https://www.universetoday.com/contact-us) explicitly places all Universe Today articles under CC BY and links [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It asks credit for Universe Today and especially the original writer; a canonical original URL is requested where possible. Retain author, original URL, license and any change indication. Individual text exceptions and extraction have not been checked, so every row remains `item_license_verified:false`.
- The publisher says it does not own the rights to the pictures; **images and their captions are outside this candidate permission**. No image URLs or bytes enter the JSONL.
- The official [2025 publisher announcement](https://www.universetoday.com/articles/welcome-to-the-new-ad-free-universe-today-brought-to-you-by-3000-space-fans) describes an ad-free/classroom-friendly site. This is evidence of intended setting, not a reading-age measurement. No age range, grade, CEFR or Lexile is assigned. General-public space/astronomy journalism is the supported description. The announcement was discovered through official publisher search evidence; this run did not fetch its article body.

## Access and support

1. `probe.mjs` checked robots and Contact Us before discovery. Both returned 200 without challenge. Robots permits `/` except `/index-*.html`. Public `/articles/` and `/page/2` are permitted by these rules; permission to access does not mean an implemented importer exists.
2. `discover.mjs` fetched only official sitemap, news-sitemap and public homepage. Sitemap contains 24,791 URLs, including 24,649 `/articles/` URLs. Sitemap `lastmod` remains modification metadata and is never used as a publication date. News-sitemap supplies three title/date/language records. RSS/Atom are advertised but not requested because they may carry full article content. No documented metadata API was established.
3. Homepage has 50 article cards and advertises 493 listing pages; actual next link `/page/2` is recorded but not requested after the support gate failed. Each card gives an exact title, journalist, minute-precision UTC publication time and category. Dates in JSONL have `:00` seconds because listing precision is one minute. Six rows have publisher-displayed reads; values like `14K reads` are retained as approximate display strings. Unknown popularity stays null. No independent popularity ranking is claimed.
4. Live read-only `pg_constraint` query confirmed source absent from seed, book and article CHECKs. Code search found no Universe Today fetcher. `committable.ts` excludes it from seed and body sources. `source-support.json` records the actual query result and code search. This metadata cannot be loaded through the current contract. All rows use `body_source:null`; a candidate HTTP `/articles/<slug>` URL is not a supported harvest route.

## Files and rerun

- `probe.mjs`, `preflight.json`, `legal.html`: initial robots and official permission evidence.
- `discover.mjs`, `sitemap.xml`, `news-sitemap.xml`, `home.html`: permitted discovery/listing cache. HTML is a public listing containing publisher teasers, not an article-body harvest; teasers are not copied into JSONL.
- `harvest.mjs`: offline metadata-only parser, no network or DB access; preflight gate and duplicate validation.
- `universe-today.jsonl`, `audit.json`: 50 held metadata rows and measured totals/reasons.
- `source-support.json`: live CHECK and code support evidence.
- `harvest.test.mjs`: real listing parser, author/date extraction, entity punctuation, approximate popularity, sitemap modification separation, invalid-card exclusion.

Run `node scripts/lcp/sourcing/runs/20261206-universe-today/harvest.mjs` and `node --test scripts/lcp/sourcing/runs/20261206-universe-today/harvest.test.mjs`. Offline reruns are deterministic and make zero external calls. Initial access scripts are evidence probes, not an ongoing collector; do not rerun or expand to bodies without resolving source support, attribution retention and text-only extraction.
