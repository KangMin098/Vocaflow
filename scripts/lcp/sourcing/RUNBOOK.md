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
dev 경로는 `ready`(관리자 검수 대기)에서 멈춘다. `fetch failed` 는 네트워크 일시 오류 — 같은 명령을 다시 돌린다(교체 적재라 재실행 안전).

### S7b dev 에서 발행까지

```
pnpm dlx tsx scripts/lcp/sourcing/request.mjs publish --dir <dir>            # dry-run — 게이트·표지만 확인
pnpm dlx tsx scripts/lcp/sourcing/request.mjs publish --dir <dir> --commit   # ready → published
```
관리자 force-publish 와 같은 게이트(`copyright_safe_in_kr` · 번역 권리 · `content_gate_publishable`)를 다시 확인하고 `status='ready'` 행만 올린다. 챕터 단어장은 `trg_lb_publish_word_sets` 트리거가 발행한다. SE 표지는 결정 규칙 URL 을 HEAD 로 확인한 뒤 빈 칸만 채운다. 결과(단어장 발행 수·학습자 노출 = `publish-gate.ts` 도서 조건)는 `publish.json` 에 남는다. 재실행 안전 — 이미 발행된 책은 검증만 한다. 운영은 `/admin/curation` 검수 화면.
- `source_fetched_at … 없음` 오류 — 계보 트리거 차단. `reprocess-book.mjs <id> --commit` 로 다시 처리하면 채워진다(2026-12-04 이전 이 스크립트는 값을 안 썼다).
- `statement timeout` — 챕터가 많은 책은 트리거가 REST 시간 한도(약 8초)를 넘는다. 게이트가 통과한 책만 SQL 로 올린다: `set statement_timeout='300s'; update library_books set status='published', published_at=now() where id='<id>' and status='ready' and copyright_safe_in_kr and content_gate_publishable('book',id);` 그다음 `publish --commit` 을 다시 돌려 검증 결과를 남긴다.

## S8 보고

```
pnpm dlx tsx scripts/lcp/sourcing/request.mjs status --dir <dir>
```
작업 폴더 `report.md` 에 쓰고 사용자에게도 요약한다: 고른 책·한 줄 근거·권리 표지(저자·사망연도·근거 URL·라이선스) · 점수 순위를 뒤집었는지 · 차점작과 사유 · 죽은 소스 · 탈락 상위 사유 · LCP 상태 · 다음에 할 일.
