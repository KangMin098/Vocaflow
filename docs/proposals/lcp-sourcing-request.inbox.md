# LCP 소싱 — 지시함 (검수 세션이 쓰고 `/lcp-next` 로 전달)

위에서부터 순서대로, **끝난 항목은 건너뛰고** 남은 것을 끝까지 진행한다. 사용자에게 되묻지 않는다. 항목을 끝낼 때마다 맨 아래 「진행 기록」에 한 줄(날짜·커밋·결과)을 덧붙인다.

## 최종 목표 (여기 닿을 때까지 멈추지 않는다)

1. **목록**: 카탈로그에 소스별 목록 + 가치 정보(인기·매력·대상 적합·주의) + 권리 판정 + 작품 묶기가 채워져 있고, `/book-catalog <말>` 로 비정기 갱신할 수 있다.
2. **주문**: `/book-source <말>`(Codex `book-source`)이 카탈로그만으로 후보를 내고, 확정된 책만 소스 get → LCP → **발행**까지 간다. 「추천해줘」류는 목록만 보여 주고 끝난다.
3. **권리**: 새 책은 카탈로그·주문 단계 권리 판정으로 막고, 기존 발행본은 내리지 않고 표지만 단다(② 참조).
4. **화면**: 관리자 `/admin/curation` 에서 카탈로그와 소싱 요청 기록을 볼 수 있다.
5. lint·typecheck·test 통과, 문서·도움말 갱신, 로컬 main 커밋. 마지막에 최종 보고.

막히면 멈추지 말고 우회한다(죽은 소스는 건너뛰고 기록, Codex 리뷰가 안 되면 자기 검토로 대체하고 기록). 진짜로 사람만 할 수 있는 일(운영 배포, main push)만 보고에 남긴다.

## 지시

### ① 3차 지시 — 2단 공정 전환
`docs/proposals/lcp-sourcing-request.next2.md` 전부.

### ② 권리 처리 — 분리해서 진행 (2026-12-04 12:34 사용자 결정)
기존 발행본과 새로 들이는 책을 **따로** 다룬다. 어떤 책도 `archived` 로 내리지 않고, 발행 상태·`copyright_safe_in_kr` 값을 바꾸지 않는다.

1. **기존 발행본(한국 보호기간 내 30권)** — 전부 그대로 둔다. 다만 권리자가 적극적인 저자의 책(Agatha Christie 4 · P. G. Wodehouse 6 · Philip K. Dick 1 · T. S. Eliot 1, 약 12권)에만 `curation_metadata.rights_review = { "kr_protected": true, "action": "hide_before_public_launch", "free_from": "<연도>", "evidence": "<URL>" }` 표지를 단다(jsonb 키 하나 추가 — 통째로 덮지 않는다). 나머지 18권에는 `"action": "keep_takedown_on_request"` 로 같은 키를 단다. **지금은 표지만 달고 화면 노출은 바꾸지 않는다.** 관리자 화면에서 이 표지로 거를 수 있게 한다.
2. **수동 확인 19권**(필명 4 · 사망연도 없음 11 · 번역자 미확인 4) — 조사해서 사망연도·근거 URL 만 채운다. 상태는 바꾸지 않는다. 보호기간 내로 확인되면 1번의 `keep_takedown_on_request` 표지를 단다.
3. **새로 들이는 책** — 카탈로그·주문 단계의 권리 판정(`rightsVerdict`)으로 막는다(지금 구조 그대로). 한국 보호기간 내·NC·ND 는 후보에 나오지 않는다.
4. **권리 게이트 마이그레이션**(`lcp-sourcing-p2-rights-gate.sql`) — **적용하지 않는다.** 기존 발행본의 노출을 바꾸기 때문이다. 초안은 「새 책에만 적용(기존 발행본은 건드리지 않음)」 형태로 고쳐 문서로만 남긴다.
5. **신규 소스 마이그레이션**(`lcp-sourcing-p2-new-sources.sql`) — 파이프라인 완성에 필요하므로 개발 DB 에 적용한다(source CHECK 제약에 gdl·book_dash·bloom 추가 — 기존 행에 영향 없음을 적용 전에 확인, `/db-checkpoint` 앞뒤). `supabase/migrations/` 에 겹치지 않는 번호로 넣고 DB_SCHEMA·CHANGELOG 갱신. 이어서 세 소스의 ingester 를 만들어 그림책 주문 한 건이 발행까지 가는지 실증한다.
6. 삭제 요청이 왔을 때 바로 내릴 수 있게 `request.mjs takedown --book <id> --reason <말>`(관리자 내림 경로 호출, 기본 dry-run)과 RUNBOOK 절차를 만들어 둔다. **만들기만 하고 실행하지 않는다.**

### ③ 마무리
- 세 주문(판타지 teen 3 · 그림책 child 5 · 추리 단편 teen 3)을 최종 구조로 다시 돌려 발행까지 확인하고, 「추천해줘」 주문 하나가 아무것도 적재하지 않는지 확인한다.
- 최종 보고: 최종 목표 1–5 항목별 결과(실측 수치) · 카탈로그 현황표 · 권리 표지를 단 책 수 · 사람만 할 수 있어 남긴 일.

### ④ 남은 것 조치 + SE 우선 규칙 (2026-12-04 14:51 사용자 지시)
①–③은 끝났다(진행 기록 참조). 아래를 순서대로 끝까지 진행하고 커밋·진행 기록을 남긴다. 책을 내리거나 발행 상태를 바꾸는 일은 여전히 하지 않는다.

1. **Project Gutenberg 와 Standard Ebooks 가 겹치면 소스는 SE 로 한다(사용자 규칙).**
   - 카탈로그: 작품 묶기(`curation_meta.work`)에서 같은 작품에 SE·PG 판본이 함께 있으면 대표 판본(`primary`)은 항상 SE, PG 는 `alternates`. 지금 그렇게 돼 있는지 전량 확인하고(겹치는 작품 수·SE 가 대표가 아닌 건수 실측), 아닌 것은 고친다. 주문(`plan`·`commit`)이 PG 판본을 고르더라도 SE 판본이 있으면 SE 로 바꿔 받는지 테스트로 고정한다(제목 표기가 달라 키가 어긋나는 경우 — 부제·관사·「The Works of…」 — 를 표본으로 눈으로 확인하고 정규화를 보강).
   - PG 수확 시 SE 에 같은 작품이 있으면 PG 행은 `alternates` 로만 붙고 후보에 따로 나오지 않게 한다. PG 다운로드 수는 SE 대표 행의 인기 신호로 넘겨 쓴다(인기 채움률을 올리는 길이기도 하다).
   - 기존 `library_books`: source 가 gutenberg 인데 SE 판본이 있는 책을 실측해 목록으로 낸다. **발행 전(queued·ready·curating·failed)인 것만** 기존 SE 전환 경로(`/api/admin/library/convert-to-se` 와 같은 로직)로 SE 로 바꾼다. **published 인 것은 바꾸지 않는다** — 본문·챕터가 바뀌면 딸린 삽화·단어장·퀴즈 연결이 깨질 수 있다(같은 창에서 Codex 가 챕터별 삽화를 연결하는 중이다). 발행본은 목록과 전환 시 영향(딸린 데이터 수)만 보고에 남긴다.
   - RUNBOOK·설계안·LIBRARY_PIPELINE·도움말에 이 규칙을 한 줄로 적는다.
2. **Project Gutenberg 목록 재수확** — gutenberg.org·Gutendex 가 살아났는지 확인하고 `catalog harvest --source gutenberg`(장르 서가별 인기 상위, 합계 2,000권 안팎)를 돌린다. 아직 503 이면 간격을 두고 몇 번 더 시도한 뒤(짧은 대기, 무한 재시도 금지) 그래도 안 되면 다른 공식 경로(Gutenberg 의 주간 카탈로그 CSV/RDF 피드 `pg_catalog.csv` — 본문이 아니라 목록 파일)로 목록과 메타데이터를 받아 수확기에 연결한다. 다운로드 수가 그 경로에 없으면 인기 신호는 비워 두고 사유를 남긴다. Lit2Go 도 같은 식으로 재시도한다.
3. **인기 채움률 올리기** — 지금 36.1%. PG 다운로드 수(위 1·2), Open Library ratings·want-to-read(메타데이터 조회만), LibriVox·GDL·Book Dash 가 주는 신호를 붙여 소스별 채움률을 실측 보고한다. 신호가 없는 소스는 없다고 적는다(지어내지 않는다).
4. **보류 499행 줄이기** — 사망연도·번역자 미확인 행을 백필 드레인으로 한 번 더 돌린다(Wikidata → Open Library → 판본 페이지 순). 확인된 만큼 pass/reject 로 바꾸고, 끝내 못 찾은 것은 사유별로 집계한다.
5. **막혔던 그림책 소스** — Bloom 은 `BLOOM_API_KEY` 가 없어 못 받는다: 키 없이 되는 공식 경로가 있는지만 확인하고, 없으면 건너뛴다(키 발급은 사용자 몫으로 보고). GDL 은 후보 단계에서 라이선스가 비어 빠졌다 → 목록 API·책 상세에서 라이선스를 채워 CC BY·CC0 인 행이 주문 후보에 나오게 한다. StoryWeaver 책 페이지 401 은 원인(인증 필요 여부·경로 변경)을 확인해 고치거나 사유를 남긴다.
6. 새로 들어온 행에 enrich·rights·dedupe 를 돌리고 재실행 변경 0 을 확인한 뒤, 주문 하나(「고등학생이 좋아할 모험 소설 인기순 3권 큐레이션해줘」)로 SE 우선 규칙이 실제로 적용되는지 발행까지 실증한다.
7. lint·typecheck·test, 문서 갱신, 로컬 main 커밋(push 금지), 진행 기록 한 줄, 최종 보고(카탈로그 현황표 · SE/PG 겹침 수치 · 전환한 책·전환하지 않은 발행본 목록 · 인기·보류 전후 수치).

### ⑤ Lit2Go 완전 제거 (2026-12-04 17:16 사용자 지시)
Lit2Go 를 도서 파이프라인에서 완전히 뺀다. 실측(검수 세션, 개발 DB): `library_books` source=lit2go 0권 · `library_articles` 0행 · `library_seed_catalog` 1행(미적재). 시작 전에 다시 확인하고, 책이 한 권이라도 있으면 그 책은 건드리지 말고 보고한다.

1. **코드**: `seed-fetchers/lit2go.ts` · `packages/library-pipeline/src/ingest/lit2go.ts` 삭제, `SeedSource`·`FETCHERS`·`SOURCE_LABELS`·`FetchBatchParams`(lit2goGradeBand·lit2goAudioOnly)·`AdvancedFieldKey`·`detail-fetchers`·`source-urls`·`admin-queries`·`process`/`dev-process` 분기·`backfill-covers`·`enrich-seed-batch`·관리자 화면(AdvancedFetchPanel·BulkFetchTab·MyLibraryTab)·소싱/카탈로그 모듈(genre-map·plan·rights·work-key·committable·browse·dedupe·harvest-filter·harvest.mjs)·`reprocess-book/many.mjs`·`death-year/export.mjs`·패키지 타입(`types.ts`·`types-article.ts`·`story/schema.ts`·`index.ts`)에서 lit2go 를 모두 걷어낸다. `lit2goGradeToEstVLevel`·`lit2goInferMaturity` 를 다른 소스가 쓰고 있으면 이름을 바꿔 공용 모듈로 옮기고(동작 유지), 아니면 지운다. 테스트도 같이 고친다. 끝나면 `grep -ri lit2go apps packages scripts/lcp/*.mjs scripts/lcp/sourcing/*.mjs scripts/lcp/sourcing/catalog` 가 0건이어야 한다(과거 마이그레이션 파일·과거 runs 기록·CHANGELOG 과거 항목은 그대로 둔다).
2. **DB(개발)**: `/db-checkpoint` 뒤 `library_seed_catalog` 의 lit2go 행 삭제(1행 — 삭제 전 내용을 진행 기록에 남긴다) → `library_books`·`library_seed_catalog` 의 source CHECK 제약에서 lit2go 를 빼는 마이그레이션을 `supabase/migrations/` 에 겹치지 않는 번호로 만들어 적용한다(적용 전 해당 값 0행 확인). `library_source_catalogs` 등 소스 등록 테이블에 lit2go 행이 있으면 같이 뺀다. DB_SCHEMA 갱신.
3. **문서·도움말**: LIBRARY_PIPELINE 소스 표·AGENTS.md 의 소스 개수·ADMIN_CONSOLE·`help/curation.ts`·RUNBOOK·설계안에서 Lit2Go 를 빼고, CHANGELOG 에 「Lit2Go 소스 제거(사이트 500 지속, 사용자 결정)」 한 줄.
4. lint·typecheck·test 통과 확인, `catalog report` 로 소스 목록에서 빠졌는지 확인, 로컬 main 커밋(push 금지), 진행 기록 한 줄.

### ⑥ ⑤ 마무리 커밋 (2026-12-04 21:04 — 사용자가 D 드라이브를 비움)
1. `df`/`git status` 로 공간과 작업 트리를 확인하고, ⑤(Lit2Go 제거)의 미커밋 변경을 자기 파일만 골라 로컬 main 에 커밋한다(마이그레이션 `20261204180000_lcp_remove_lit2go_source`, 삭제한 lit2go 파일 2개 포함. push 금지). 실패했던 git 잠금 파일이 남아 있으면 정리한다.
2. `docs/LIBRARY_PIPELINE.md` 와 `AGENTS.md` 에 lit2go 언급이 한 줄씩 남아 있다 — 현재 소스 목록·개수 설명이면 고치고, 과거 변경 기록이면 그대로 둔다. 도움말·ADMIN_CONSOLE·DB_SCHEMA·CHANGELOG 갱신 여부도 확인해 같은 커밋에 넣는다.
3. lint·typecheck·관련 테스트를 한 번 돌려 통과를 확인하고, 진행 기록에 커밋 해시와 함께 한 줄 남긴다.

### ⑦ 잔여 정리 — 마지막 지시 (2026-12-04 21:13 사용자 지시)
①–⑥은 끝났다. 남은 것을 순서대로 끝까지 처리한다. 외부 사정으로 안 되는 것은 붙들고 있지 말고 사유를 적고 넘어간다. 책을 내리거나 발행 상태를 바꾸지 않는다. push 금지.

1. **Project Gutenberg 목록** — 지금 gutenberg.org·Gutendex·`pg_catalog.csv` 가 살아 있는지 확인한다. 살아 있으면 장르 서가별 인기 상위 합계 2,000권 안팎을 수확하고(SE 겹침은 SE 대표·PG 는 대체 판본, 다운로드 수는 SE 대표 인기로 이전) enrich·rights·dedupe 까지 돌린다. 여전히 죽어 있으면 한 번만 시도하고 「복구 후 `/book-catalog 구텐베르크 인기 목록 갱신해줘`」 를 남은 일로 적는다.
2. **Global Digital Library 라이선스** — 지금 1,313행이 소스 기본값이다. 책 상세 API 로 책별 라이선스를 받아 채우고(CC BY·CC0 만 pass, NC·ND·불명은 reject/hold) 권리 판정을 다시 돌린다. 책별 라이선스를 받을 수 없으면 GDL 행을 전부 `hold`(사유: 책별 라이선스 미확인)로 바꿔 주문 후보에 나오지 않게 한다 — 기본값으로 통과시키지 않는다.
3. **StoryWeaver** — 본문 `/read` 가 401 이다. 카탈로그의 StoryWeaver 288행이 주문 후보에 나와 적재 단계에서 실패하지 않도록, 본문을 받을 수 없는 동안은 후보에서 빼거나(`hold`, 사유: 본문 접근 인증 필요) 공개 경로(공식 다운로드·epub 등 인증 없이 열리는 경로)가 있으면 그쪽으로 고친다. 인증 우회는 하지 않는다. Bloom 도 같은 원칙(키 없으면 후보에서 제외).
4. **에이전트 설정 검사** — `node agents/scripts/check.mjs` 실패 2건 중 `catalog-appeal-filler` 서브에이전트의 Codex 짝이 없는 것은 이번 작업이 만든 것이니 `agents/` 출처 규칙대로 짝을 만들고 `sync.mjs` 로 생성한다. 11월 마이그레이션 번호 겹침은 이번 범위 밖 — 건드리지 말고 보고에만 적는다.
5. **타입 오류** — `tsc web 8(기존, 타 파일)` 이 이번 작업 파일과 무관한지 파일 목록으로 확인해 진행 기록에 적는다. 이번 작업이 만든 것이 하나라도 있으면 고친다.
6. **문서 정리** — 설계·지시 파일이 흩어져 있다. `docs/LIBRARY_PIPELINE.md` 의 LCP 절에 최종 구조(목록 확보 → 주문 → 확정분만 소스 get → 발행, SE 우선, 권리 분리 처리, 소스별 현재 상태표: 사용 가능/보류/제거)를 정본으로 정리하고, `docs/proposals/lcp-sourcing-request.md` 는 상단에 「구현 완료 — 정본은 LIBRARY_PIPELINE」 한 줄을 단다. `kickoff.md`·`next.md`·`next2.md` 는 `docs/proposals/archive/` 로 옮긴다(삭제 아님). `inbox.md` 와 `.claude/commands/lcp-next.md` 는 남긴다. 관리자 도움말(`help/curation.ts`)이 최종 화면·명령과 맞는지 한 번 대조한다.
7. **최종 실증** — 주문 두 개를 처음부터 끝까지 한 번씩: 「추천해줘」류 하나(받기·적재 0 확인)와 「큐레이션해줘」류 하나(그림책이 아닌 장르, 발행까지). 관리자 `/admin/curation` 의 카탈로그·소싱 요청 화면이 뜨는지 e2e 스모크 또는 로컬 서버로 확인한다.
8. lint·typecheck·test, 로컬 main 커밋, 진행 기록 한 줄, **최종 보고**: 최종 목표 1–5 항목별 상태 · 소스별 상태표(행 수·pass/hold/reject·주문 가능 여부) · 사람만 할 수 있어 남은 일(Bloom 키 · StoryWeaver 접근 · push/운영 배포 · 공개 전 숨김 12권 · 권리 게이트 적용 · 11월 마이그레이션 번호 겹침).

## 진행 기록

- 2026-12-04 ① 2단 공정: `catalog.mjs harvest|enrich|rights|dedupe|report` + 카탈로그 질의 `plan`(외부 호출 0 실측). 카탈로그 4,515행(SE 1,560 · GDL 1,313 · LibriVox 1,066 · StoryWeaver 288 · Book Dash 214 · PG 60 · 기타 14). 권리 pass 3,367 · hold 499 · reject 649 · 미판정 0. 매력 98.9% · 인기 36.1%. 작품 묶음 3,929(보유 538행). harvest·enrich(popularity·import)·rights·dedupe 재실행 변경 0. Lit2Go 500·Gutendex 503 은 죽은 소스로 기록.
- 2026-12-04 ② 권리: 발행본 34권에 `rights_review` 표지(hide_before_public_launch 12 · keep_takedown_on_request 22), 상태·`copyright_safe_in_kr` 불변. 수동 19권 조사(보호 4 · 만료 14 · 미해결 1). 권리 게이트 SQL 은 새 책 전용 초안 문서로만(미적용). 신규 소스 CHECK 마이그레이션 적용(`20261204130000`, 체크포인트 앞뒤). GDL·Book Dash·Bloom ingester. `takedown` 명령·RUNBOOK(실행 안 함).
- 2026-12-04 ③ 주문: 판타지 teen 3(Gods of Mars · Princess and Curdie · MacDonald 단편) · 그림책 child 5(Book Dash: Fifi and Teddy · Hugs in the City · Sleepy Mr Sloth · Let's have an inside day! · Walking Together) · 추리 단편 teen 3(Adventures/Memoirs of Sherlock Holmes · Poe 단편) 전부 카탈로그 → 적재 → LCP → 발행(11권 visible · 세트 전부 발행). 「추천해줘」 주문은 candidates_only 로 받기·적재 0(외부 호출 0). Book Dash 폴더명 변형(`/ebook`·`en-`) 보정. 소싱 적재본 14권 `cefr_level` 공란 → `cefr_band` 로 채우고 reprocess 가 빈 값을 채우게 고침.
- 2026-12-04 ④ SE 우선: SE/PG 겹침 34작품(PG 대표 0) + 접두 원제·별칭(걸리버·피터 팬·몬테크리스토) 병합, PG 다운로드를 SE 대표 인기로 이전. `library_books` gutenberg 3권 전환 0(발행 1 · 장면 작업 중 ready 1 · archived 1 — SE 판 발행 중). PG 재수확 +21(Gutendex 대부분 503/시간초과 · pg_catalog.csv 503×3 · Lit2Go 500×2). Open Library 312/696 매칭 → 인기 36.1→40.8%. 보류 499→468(법인 번역자·사망연도 정밀도). Bloom 키 필요·StoryWeaver /read 401(인증 세션 요구)·GDL 라이선스 소스 기본값. enrich·rights·dedupe 재실행 0. 모험 teen 3(80일간의 세계 일주 · 지구 속 여행 · 납치 — 전부 SE) 발행.
- 2026-12-04 ⑤ Lit2Go 제거: 시작 전 실측 books 0 · articles 0 · source_catalogs 0 · seed 1행 삭제(`c4d6643c-94e8-4ac3-baf7-fa6992180c0e` · `lit2go:21` · The Adventures of Huckleberry Finn · 저자 없음 · 미적재). 마이그레이션 `20261204180000_lcp_remove_lit2go_source`(sha256 4fa0570a…41df4a, 체크포인트 앞뒤 — diff 는 회전 표본뿐) 적용 후 CHECK 에 lit2go 0. 코드·패키지·스크립트 grep 0건(빌드 캐시 제외), 헬퍼 2개는 다른 소스 사용처 없어 삭제.
- 2026-12-04 ⑥ ⑤ 커밋 `0d34cd2e2`(42파일 · 마이그레이션·lit2go 파일 2개 삭제 포함, push 안 함). 남은 git 잠금 없음. AGENTS·LIBRARY_PIPELINE 의 lit2go 한 줄은 「2026-12-04 제거」 이력 표기라 유지. 관련 테스트 121 통과 · lint 0 · tsc web 8(기존, 타 파일)·library-pipeline 0.
- 2026-12-04 ⑦ 잔여 정리: PG Gutendex 일부 응답·gutenberg.org 503 → 1회 수확 +29(81→110, 판타지·SF 서가만) · 매력 드레인·rights·dedupe 재실행 0 — 남은 일 「복구 후 `/book-catalog 구텐베르크 인기 목록 갱신해줘`」. GDL 은 이미 책별 라이선스(목록 API `license`)로 판정 중(917/27/369) — 변경 없음. StoryWeaver 288행·Bloom 은 `SOURCE_ACCESS_HOLD` 로 hold(본문 접근 인증·키). `catalog-appeal-filler` Codex 짝(D9 통과, D10 11월 번호 겹침은 범위 밖). tsc web 10건 전부 타 파일(story-view · public-route.test · csat goal v2 ×2 · genre-shortfall.test · completed-cut-books.test ×3 · illustration-storage.test ×2 — 마지막 2건은 이번 세션 중 타 작업으로 새로 생김). 정본 LIBRARY_PIPELINE §LCP 도서 소싱(소스 상태표), 지시 3파일 archive. 주문 실증: 「추천해줘」 미스터리 5권 → candidates_only 적재 0 · 「큐레이션해줘」 역사 소설 teen 2권(A Tale of Two Cities · The Prince and the Pauper, SE) 발행·visible. 관리자 스모크 `lcp-catalog-admin.live` 통과(카탈로그 4,491건 목록 · GDL 필터 추가 · 소싱 요청 라인).
