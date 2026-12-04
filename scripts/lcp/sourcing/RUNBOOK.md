# LCP 소싱 요청 런북 — 말로 주문해 도서 소스 확보 → 큐레이션 대기열

Claude Code `/book-source` 와 Codex `book-source` 스킬이 이 파일 하나를 따른다(규칙을 두 번 쓰지 않는다).
설계·근거: [docs/proposals/lcp-sourcing-request.md](../../../docs/proposals/lcp-sourcing-request.md). 코드: `apps/web/src/lib/library/sourcing/`.

사용자에게 되묻지 않는다. 해석 결과를 출력하고 권고안으로 진행한다.

## S0 해석 — 말 → 요청 명세

주문을 `SourcingRequest`(설계 §3)로 옮겨 작업 폴더 밖 임시 파일에 쓰고 **그대로 출력**한다.
- 장르는 닫힌 목록에서만: fantasy adventure mystery sci_fi horror romance humor fairy_tale myth_folklore school_family animal historical biography science history philosophy
- 「학생」→ `audience: "teen"` · 「인기순위」→ `rank: "popularity"` · 「N개」→ `count: N` · 「큐레이션해줘」→ `after: "enqueue"` · 「후보만」→ `candidates_only`
- 권리 기본값은 가장 엄격(KR·US 자유, 상업·변경 가능). 느슨하게는 주문에 명시가 있을 때만.

## S1–S4 plan (재실행 안전)

```
pnpm dlx tsx scripts/lcp/sourcing/request.mjs plan --request <req.json> [--out scripts/lcp/sourcing/runs/<YYYYMMDD>-<slug>]
```
- 외부 GET·DB SELECT 만. `candidates.json` 이 있으면 건너뛴다(`--refresh` 로 재수집).
- 소스가 죽거나(타임아웃·5xx) 장르 매핑이 없으면 그 소스만 빠지고 출력 「S1 소스」에 사유가 남는다 — 보고에 옮겨 적는다.
- 출력: 통과 상위 `count×3`, 보류(사망연도·번역자 미확인) 상위, 이미 보유, 권리 탈락 사유 집계.

## S5 선정 (에이전트 판단)

상위 `count×3`(통과가 모자라면 보류 포함)의 메타데이터와 원문 페이지(분량·읽기 쉬움·첫 장)를 읽고 `count` 권을 고른다.
- 보류 후보는 저자 사망연도를 Wikidata(`Special:EntityData/<Q>.json` 의 P570) 또는 Open Library 저자 레코드로 확인한 뒤에만 고른다. 번역서는 번역자도.
- 시리즈는 1권부터. 청소년 대상이면 무거운 성인 주제는 차점으로.
- `selection.json` 을 작업 폴더에 쓴다 — 모양은 `apps/web/src/lib/library/sourcing/selection.ts`(picks: key·why·rights_basis{author, author_death_year, death_year_source_url, license, source_url, translator}·cautions / runners_up / overrode_rank·override_reason).
- 점수 상위와 다르게 골랐으면 `overrode_rank: true` + 사유. 검증기가 빠뜨리면 commit 을 거부한다.

## S6 적재

```
pnpm dlx tsx scripts/lcp/sourcing/request.mjs commit --dir <dir>            # dry-run
pnpm dlx tsx scripts/lcp/sourcing/request.mjs commit --dir <dir> --commit   # 쓰기
```
- 개발 DB(`jajenrevcbmrpaliomxv`)에서만 쓴다. `admin_enqueue_book` 은 `auth.uid()` 기반이라 service-role 로 거부되므로 `/api/lcp/dev-enqueue-book` 과 같은 멱등 INSERT(`source,source_id` dedup, status `queued`)를 쓴다.
- `library_seed_catalog` upsert → `library_books` queued → seed 행 `imported_book_id` 연결. 같은 선정 재실행은 신규 0.

## S7 LCP 처리

```
pnpm dlx tsx scripts/lcp/sourcing/request.mjs process --dir <dir>   # LCP_INTERNAL_TOKEN + 로컬 3000 서버가 있을 때
pnpm dlx tsx scripts/lcp/reprocess-book.mjs <book_id> --commit      # 없으면 같은 엔진을 CLI 로
```
dev 경로는 `ready`(관리자 검수 대기)에서 멈춘다. 발행은 운영 `auto_curate_book` 또는 관리자 검수. `fetch failed` 는 네트워크 일시 오류 — 같은 명령을 다시 돌린다(교체 적재라 재실행 안전).

## S8 보고

```
pnpm dlx tsx scripts/lcp/sourcing/request.mjs status --dir <dir>
```
작업 폴더 `report.md` 에 쓰고 사용자에게도 요약한다: 고른 책·한 줄 근거·권리 표지(저자·사망연도·근거 URL·라이선스) · 점수 순위를 뒤집었는지 · 차점작과 사유 · 죽은 소스 · 탈락 상위 사유 · LCP 상태 · 다음에 할 일.
