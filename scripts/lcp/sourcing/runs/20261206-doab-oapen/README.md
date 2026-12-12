# #50 DOAB / OAPEN — source review (2026-12-06)

**New catalog rows: 0 · eligible receiving candidates: 0.** Public metadata is explicitly offered for library/aggregator reuse under CC0, but this is not a license for book contents. DOAB books are peer-reviewed academic titles, and each title has an individual license; OAPEN also hosts titles that are only free to read. No title-level records were fetched in this review, and no title can be admitted without the project's source CHECK and a supported full-text path.

## Evidence

- [DOAB FAQ](https://doabooks.org/en/researchers/faq) offers metadata feeds and OAI-PMH for library catalogues. It states that metadata is CC0 1.0, while book reuse depends on each book's recorded license. DOAB indexes peer-reviewed academic books and links to content hosted elsewhere.
- [OAPEN metadata page](https://oapen.org/article/metadata) offers metadata exports and OAI-PMH; its metadata feeds are CC0 1.0. OAPEN distinguishes metadata from hosted book files. The metadata export's full-text download links are deliberately not followed.
- [DOAB publisher requirements](https://doabooks.org/en/publishers/join-doab) require each book's license and copyright terms in its metadata and state that third-party material may have different terms.
- `robots.txt` for both services could not be read through the available web source tool. No direct request, metadata harvest, book/page request, or alternate route was attempted. Thus robots permission remains unverified; this review makes no claim that access was cleared.

## Fit and receiving path

DOAB's scholarly monograph scope is not equivalent to teen-readable educational fiction. No item-level audience/reading-level or individual license screening was performed. The live `library_seed_catalog_source_check`, `library_books_source_check`, and `library_articles_source_check` omit `doab` and `oapen`; repository searches also found no source fetcher or supported book/article body receiver. Do not alias these sources to `manual` or another key.

No candidates were created, no title metadata or book contents were downloaded, and no database writes or schema changes were made. Revisit only after a supported receiving path exists and a robots-compliant, metadata-only selection process can screen exact title license, language, audience, and body route.

## Validation

Read-only review of source code plus one live read-only `pg_constraint` query. No implementation or tests were needed for this source disposition.
