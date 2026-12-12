# Other CC BY-SA creative wikis (#56), 2026-12-06

**Eligible sources 0; catalog candidates 0.** Two official leads were researched and kept only as evidence. The source must contain actual original creative work with verified licensing, attribution/derivative scope, provenance and a permitted access route. An open footer license alone does not satisfy those requirements. This is a bounded investigation, not an exhaustive claim that no qualifying wiki exists.

## Sxlaris — excluded from eligible sources

The creator's [World Anvil project page](https://www.worldanvil.com/w/sxlaris-sxlar-wasteland) describes a fictional sandbox, identifies the creator, announces a Wikidot move and claims CC BY-SA with exceptions. Its current wiki license version and individual attribution are not established. The creator's [Kybrary description](https://publish.obsidian.md/kyphxr/Sxlaris/Sxlaris) explicitly calls it an SCP canon and links `sxlaris.wikidot.com`. It therefore does not meet the original-only condition. Upstream SCP provenance cannot be replaced by citing the Sxlaris creator alone. These are official creator-published search-index descriptions; no fictional article was directly fetched or copied into candidates.

## Wayward Society — research lead only

The official [FAQ](https://wayward.wikidot.com/about:frequently-asked-questions) identifies an independent community/universe and CC BY-SA4.0. Its reuse instructions require work title, author, original link and license, and extend ShareAlike to derived work; translations are allowed. Its coverage claim includes format, lore, characters, insignia and contributions. This supports its declared policy, not an assertion that every article and embedded asset has verified original provenance. No item revisions/authors, exceptions, image licenses or acquisition route were verified. It is held outside the catalog.

## Rights and access are separate

Two bounded robots-only requests returned 200 text/plain. Both site robots files restrict certain nested pagination patterns and the `voltron` agent; neither is treated as an unrestricted collection authorization. `robots.json` preserves the actual text.

Official [Wikidot terms](https://www.wikidot.com/legal:terms-of-service), Other prohibited usage §6, disallow automated service/content use outside officially provided functions and separately except RSS. Neither a documented metadata export nor applicable permission was established. We did not test feeds, lists, APIs, sitemap discovery, revision endpoints or fictional pages. RSS was not used to fetch content. CC licensing does not grant a platform acquisition route.

For Wayward's stated [CC BY-SA4.0](https://creativecommons.org/licenses/by-sa/4.0/), preserve creator/source credit and license, mark changes, license adaptations under the same terms and impose no additional restrictions. Collection and adaptation are not interchangeable; no conclusion that the whole application must be ShareAlike is made. Embedded third-party assets and upstream works require separate provenance. No body, image, API, catalog or DB operations occurred.

RPC Authority and Liminal Archives appeared in exploratory searches, but verified official licensing/provenance policies were not established; they were not promoted as eligible. Previously covered SCP/Backrooms/Wanderer's Library were not duplicated.

## Files and validation

- `probe.mjs`, `robots.json`: bounded policy checks only, no harvest implementation.
- `evidence.json`: official source links, observed findings, missing conditions, exact zero-access scope.
- `validate.mjs`, `result.json`: offline rights/provenance/access validation; `creative-wikis.jsonl` intentionally empty.
- `validate.test.mjs`: rejects an SCP-derived lead, prevents policy-only promotion without access/provenance, detects out-of-scope collection counts.

Run `node scripts/lcp/sourcing/runs/20261206-creative-wikis/validate.mjs` and `node --test scripts/lcp/sourcing/runs/20261206-creative-wikis/validate.test.mjs`. Validation is offline/deterministic. Three tests and syntax checks passed. DB/browser/auth/body verification was not run because this assignment is policy research only. No existing product source or DB was modified, and no Git operation was performed.
