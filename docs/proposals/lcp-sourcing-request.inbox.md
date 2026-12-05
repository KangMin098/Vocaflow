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

### ⑧ 고전 외 도서 확보 — 소스·권리 규칙 확장 (2026-12-05 09:00 사용자 지시)
①–⑦은 끝났다. 지금 카탈로그는 고전(SE·LibriVox·PG)과 유아 그림책(GDL·Book Dash)뿐이고 청소년·성인용 현대 읽을거리가 0이다. 아래를 순서대로 끝까지 진행한다. **자체 창작(오리지널 집필·자체 번역·동반 콘텐츠 제작)은 이번 범위가 아니다.**

**공통 원칙**
- 2단 공정 유지: 이번 작업은 **목록 확보(카탈로그)와 판정 규칙**이다. 본문 소스 get 은 주문이 확정된 것만(마지막 실증 주문 제외하고 받지 않는다).
- 기존 발행본은 내리지 않고 발행 상태·`copyright_safe_in_kr` 값을 바꾸지 않는다. 표지(`rights_review`)만 갱신할 수 있다. push 금지, 로컬 main 커밋.
- 새 규칙은 **새로 들어오는 책에만** 적용한다. DB 변경(마이그레이션)은 체크포인트 앞뒤로 적용하고 진행 기록에 sha 를 남긴다.
- 라이선스는 소스 기본값으로 통과시키지 않는다. 항목별 라이선스를 받아 저장하고, 못 받으면 `hold`(사유 기록).
- 판정 근거가 불확실한 항목은 통과시키지 말고 `hold` + 사유. 인증 우회·스크래핑 차단 우회 금지, robots·이용약관·요청 간격 준수.
- 되묻지 않는다. 외부 사정으로 안 되는 것은 사유를 적고 다음 항목으로 넘어간다.

**1. 권리 판정을 「한국 기준 + 본국 기준」 2축으로 (새 책 전용)**
- 카탈로그 `curation_meta.rights` 에 `kr_status`(pd | protected | licensed | unknown), `us_status`(같은 값), `basis`(판정 근거 문자열), `territory`(`global` | `kr_only`)를 둔다. 기존 pass/hold/reject 는 유지하되 이 값에서 유도한다.
- 한국 퍼블릭 도메인: 저자(번역본이면 번역자도) 사망 ≤1962 → `kr_status=pd`. 미국에서 아직 보호 중이면 `territory=kr_only` 로 통과시킨다(지금은 미국 기준 문자열 때문에 막힘).
- 본국 만료 규칙(저작권법 제3조 제4항 — 본국에서 보호기간이 끝난 외국 저작물은 한국에서도 보호기간 불인정): **미국이 본국인 저작물**이 미국 PD(1931년 이전 발행, 또는 Project Gutenberg 가 갱신 누락으로 통과시킨 것)이면 저자 사망연도와 무관하게 `kr_status=pd`, `basis=origin_expired_us`. 본국이 미국인지 불확실하면(영국 등 타국 저자, 최초 발행지 불명) 이 규칙을 쓰지 말고 사망연도 규칙으로만 판정한다.
- 조문 근거는 사용자가 전문가 확인 전이다. `basis=origin_expired_us` 로만 통과한 행에는 `needs_legal_check=true` 표지를 달고, 카탈로그 report 에 건수를 따로 낸다.
- `docs/proposals/lcp-sourcing-p2-rights-gate.sql` 초안을 이 2축에 맞게 고쳐 **새 책 전용**으로 적용한다(기존 행의 값은 백필하지 않는다). `kr_only` 책이 적재·발행 게이트를 통과하도록 하고, 발행 메타에 `territory` 를 남긴다.
- `kr_only` 노출 제한: 지금 서비스에 지역 구분이 없으면 구현하지 말고, `library_books.curation_metadata.territory` 값만 저장한 뒤 「해외 공개 전 지역 제한 필요」를 사람 할 일로 보고한다.
- 기존 표지 34권(`hide_before_public_launch` 12 · `keep_takedown_on_request` 22)을 새 규칙으로 **재판정만** 한다. 미국 본국 + 미국 PD 로 풀리는 책은 `rights_review` 에 재판정 결과·근거를 덧붙인다. 상태·노출은 바꾸지 않는다. 결과표를 `docs/proposals/lcp-sourcing-p2-kr-restricted.md` 에 추가한다.

**2. 새 소스: Faded Page (20세기 중반 인기작)**
- fadedpage.com 카탈로그를 수확한다(전체 약 8,800권). 캐나다 기준 사이트라 **사이트에 있다고 통과가 아니다** — 항목마다 1의 한국 기준으로 판정한다(저자 사망 ≤1962 만 pass, `territory=kr_only` 가 대부분).
- 우선 확보 대상(인기·학생 선호): George Orwell · Ernest Hemingway · Laura Ingalls Wilder · A. A. Milne · Raymond Chandler · Dashiell Hammett · L. M. Montgomery 등. 저자 사망 ≥1963(C. S. Lewis · Enid Blyton · Agatha Christie · Tolkien 등)은 reject.
- 삽화는 삽화가 사망연도를 따로 본다(불명·≥1963 이면 본문만, `illustrations_excluded=true`).
- SE·PG 와 겹치면 기존 규칙대로 SE 대표. Faded Page 는 SE·PG 에 없는 작품의 대표가 된다.
- 소스 CHECK 에 값 추가가 필요하면 마이그레이션으로 넣는다. ingester 는 주문 실증에 필요한 만큼만.

**3. Project Gutenberg 갱신 누락분 (1930–60년대 SF·추리·모험)**
- PG 는 여전히 불안정할 수 있다. 살아 있으면 SF·추리·모험·서부 서가에서 **1931–1963 발행 미국 작품**(PG 가 "copyright not renewed" 로 통과시킨 것)을 인기순으로 수확한다. 죽어 있으면 한 번만 시도하고 남은 일로 적는다.
- 판정은 1의 본국 만료 규칙. 미국인이 아닌 저자는 제외(`hold`).
- PG 가 통과시킨 것만 받는다. 자체적으로 갱신 누락을 조사해 통과시키지 않는다. 전 행에 `keep_takedown_on_request` 성격의 표지(`takedown_on_request=true`)를 단다.
- 단편은 잡지 수록 단편 단위(`content_type=short_story`)로 카탈로그에 넣을 수 있게 한다.

**4. 동일조건(SA) 라이선스: `hold` → 조건부 pass**
- CC BY-SA 는 `pass` + `share_alike=true` 로 바꾼다(NC·ND 는 계속 reject). 기존 hold 행 중 사유가 SA 뿐인 것은 재판정한다.
- `share_alike=true` 인 콘텐츠의 의무를 파이프라인에 넣는다: (a) 원문 URL·저자(기여자)·라이선스 명칭·라이선스 링크·「변경함」 표시를 저장하고 독자 화면 본문 하단에 출력, (b) 수준별 개작·요약 등 **본문을 고친 결과물도 같은 라이선스로 표시**(`derived_license` 저장), (c) 퀴즈·단어장·해설은 본문과 **별도 레코드**로 두고 본문에 섞지 않는다(지금 구조가 이미 분리돼 있으면 확인만).
- 새 소스: **SCP Foundation 위키**(scp-wiki, CC BY-SA 3.0 — 글별 저자·URL 귀속 필수, 위키 이미지는 받지 않는다, 평점 상위·연령 적합 필터, 청소년 부적합 태그 제외) · **Simple English Wikipedia**(CC BY-SA 4.0 — 주제 선별 목록: 과학·역사·인물·문화, 조회수 상위).
- `content_type=article` 로 넣고 기존 도서 화면에 억지로 끼우지 않는다. 기사형 콘텐츠를 담을 자리가 스키마·화면에 없으면 카탈로그까지만 하고, 필요한 스키마·화면 변경을 `docs/proposals/lcp-sourcing-p3-articles.md` 에 제안으로 적는다.

**5. 출처 표시(CC BY) 논픽션 소스 추가**
- **Global Voices**(CC BY — 본문만, 사진·외부 인용물 제외) · **Open Textbook Library / OpenStax**(책별 라이선스, NC·ND 제외, 챕터 단위 `content_type=chapter`) · **Our World in Data**(글 CC BY — 제3자 데이터·차트 제외, 본문만) · **English Wikinews**(CC BY) · **EU 집행위 간행물**(CC BY 4.0, 별도 표시가 있는 것 제외 — 청소년용으로 읽을 만한 것만, 양이 적으면 생략 가능).
- **The Conversation** 은 CC BY-ND 다. 수준별 개작·번역을 하는 현 파이프라인과 맞지 않으므로 수확하지 않고 `reject`(사유: ND — 원문 그대로만 가능, 조회수 카운터 의무) 소스로 상태표에만 적는다.
- **미국 정부 저작물**(NASA·VOA Learning English)은 해외 보호 여부가 불확실하므로 카탈로그에 넣되 전부 `hold`(사유: 한국 내 지위 미확정)로 둔다.
- 각 소스 300–500건 안팎을 인기·최신·주제 다양성 기준으로 수확하고, 매력(appeal)·대상 연령·난이도 추정을 기존 enrich 로 채운다. 귀속 문구(`attribution_text`)를 행마다 저장한다.
- **Room to Read**: StoryWeaver 가 여전히 인증 필요면 hold 유지. 인증 없이 열리는 공식 경로가 있으면 CC BY 표시본만.

**6. 주문 해석·관리자 화면·문서**
- 주문 문장에서 「현대」「요즘」「SF」「괴담」「시사」「과학 기사」「20세기」 같은 말을 새 소스·유형으로 연결한다(`genre-map`·`request` 보완). 예: 「학생들이 좋아하는 현대 SF 단편 인기순 5개」 → PG 갱신 누락분·SCP, 「중학생용 과학 기사 5개」 → OWID·Simple Wikipedia·Wikinews.
- 계획(plan) 출력과 `/admin/curation` 카탈로그에 `territory`·`share_alike`·`needs_legal_check`·`content_type` 을 보이고 필터를 단다. `kr_only`·`needs_legal_check` 후보는 주문 확인 단계에서 한 줄 경고를 붙인다.
- `docs/LIBRARY_PIPELINE.md` §LCP 도서 소싱의 권리 규칙·소스 상태표, RUNBOOK, `/book-catalog`·`/book-source` 명령·Codex 스킬, 관리자 도움말을 갱신한다.

**7. 범위 밖 — 구현하지 않고 제안서만**
- `docs/proposals/lcp-sourcing-p3-beyond.md` 한 파일에 짧게: (a) 사용자가 자기 책을 비공개로 가져오는 기능(계정 비공개·공유 불가·DRM 해제 안내 금지, 서버 보관의 법적 확인 필요), (b) 유통사·인디 작가 직접 계약, (c) 자체 창작·자체 번역. 필요한 스키마·화면·사람 결정 사항만 적는다.
- 법정허락은 외국인 저작물이 대상에서 빠지므로 방안에서 제외한다고 한 줄 적는다.

**8. 실증·마무리**
- 실증 주문 3개를 처음부터 끝까지: ① Faded Page `kr_only` 1–2권(예: Animal Farm 또는 The Old Man and the Sea — 판정 통과 시)을 발행까지, ② PG 갱신 누락 SF 단편 3편 「큐레이션해줘」(PG 가 죽어 있으면 생략·사유 기록), ③ 「추천해줘」류 기사 5건(받기·적재 0 확인). 기사형을 발행할 자리가 없으면 ③은 후보 제시까지만.
- lint·typecheck·test, 로컬 main 커밋, 진행 기록 한 줄.
- **최종 보고**: 소스별 상태표(행 수 · pass/hold/reject · `kr_only` · `share_alike` · `needs_legal_check` · 주문 가능 여부) · 고전/현대 비율 전후 비교 · 기존 34권 재판정 결과 · 사람만 할 수 있는 일(제3조 제4항·`kr_only` 전문가 확인, 해외 공개 전 지역 제한, push/운영 배포, Bloom 키·StoryWeaver 접근, 기사형 화면 결정).

### ⑨ ⑧ 마무리 + 판정 보정 + 기사형 적재 (2026-12-05 10:35 사용자 지시)
⑧의 목록 확보·권리 판정은 DB 에 들어간 것을 확인했다(카탈로그 9,241행 · 발행 274 · 보관 83 불변 · 고전 소스 통과 행 중 사망 1963+ 0건). 아래를 순서대로 끝까지 진행한다. 공통 원칙은 ⑧과 같다(기존 발행본 상태 불변 · push 금지 · 새 책에만 새 규칙 · 되묻지 않음 · 막히면 사유 적고 다음으로).

**1. ⑧ 남은 것부터 닫는다**
- Project Gutenberg 갱신 누락분: 수집이 끝났으면 발행연도 없는 행은 빼고 넣은 뒤 rights(본국 만료 규칙, `needs_legal_check`·`takedown_on_request`)·dedupe. 지금 PG 는 112행·`origin_expired_us` 통과 2건뿐이고 110행은 `content_type` 이 비어 있다 — 기존 행은 `book` 으로 채운다. 그다음 실증 ②(현대 SF 단편 3편 발행까지).
- 실증 ①(Faded Page `kr_only` 1권): 본문 다운로드는 도구 승인 창에서 사용자가 정한다. 허용되면 발행까지, 거부·무응답이면 건너뛰고 「사용자 승인 필요」로 남긴다. 우회하지 않는다.
- 중복 정리·카탈로그 report·`LIBRARY_PIPELINE.md`·CHANGELOG·로컬 main 커밋·진행 기록 ⑧ 한 줄(아직 커밋·기록 없음).

**2. Faded Page 판정 보정 — 사망연도 미상 362행**
- 보류 사유가 대부분 「저자 사망연도 모름」인데 유명 작가다: L. M. Montgomery 111 · John Buchan 48 · Edgar Rice Burroughs 15 · Romain Rolland 14 · Aldous Huxley 8 · Hugh Lofting 6 · Dashiell Hammett 5 · A. A. Milne 5 · Virginia Woolf 5 · H. G. Wells 5 · William Faulkner 3 · F. Scott Fitzgerald 3 · Conan Doyle · Jack London 등. 이름 표기(괄호 본명 `L. M. (Lucy Maud) Montgomery`, `Sir`, 성·이름 순서)가 사망연도 조회를 막은 것으로 보인다.
- 고친다: (a) Faded Page 저자 페이지의 생몰년을 1차 출처로 쓴다, (b) 이름 정규화(괄호 본명·경칭 제거, 이니셜 변형)를 거쳐 기존 사망연도 표·Open Library·Wikidata 순으로 조회, (c) 다른 소스(SE·PG·LibriVox)의 같은 원인 보류 행도 같은 보정으로 다시 판정한다.
- 채운 뒤 규칙대로: ≤1962 pass(미국 보호 중이면 `kr_only`), ≥1963 reject(Huxley 1963 등). 공동 필명·출판사 필명(Carolyn Keene · Laura Lee Hope · Anonymous · various)은 hold 유지.
- 번역서(Romain Rolland · Pierre Benoit · Klaus Mann · Franz Hessel 등)는 번역자 사망연도까지 확인 — 불명이면 hold.

**3. Faded Page 거절 789행 검증**
- 거절 사유 첫 줄이 「미국: 19xx 발표 > 1930 경계」다. 한국 기준이 `pd` 인데 미국 기준 때문에 거절된 행이 한 건도 없어야 한다(그 경우는 `pass` + `kr_only`). `kr_status` 별로 세어 확인하고, 잘못 거절된 행은 고친다. 거절이 맞는 행은 사유 첫 줄을 한국 기준 사유(사망연도)로 바꿔 report 에서 읽히게 한다.
- **확인된 오판(2026-12-05 10:57 DB 조회)**: Laura Ingalls Wilder(1957 사망) Little House 8권 전부 `reject`, Raymond Chandler(1959 사망) The Big Sleep `reject` — 한국 기준 통과(`pass`+`kr_only`)여야 한다. 거절 행 중 `kr_status=pd` 는 0건이므로, 사망연도를 못 찾은 채 미국 기준만으로 거절한 것으로 보인다. **사망연도 미상이면 미국 기준으로 거절하지 말고 hold** 로 두고, 2의 보정 뒤 다시 판정한다. Montgomery 는 같은 저자인데 권마다 hold/reject 가 갈린다 — 같은 원인. Animal Farm · 1984 · The Old Man and the Sea 는 `pass kr_only` 로 정상.
- 우선 대상 확인: Animal Farm · Nineteen Eighty-Four · Laura Ingalls Wilder 8권 · Winnie-the-Pooh 계열 · Chandler · Hammett 가 카탈로그에 있고 판정이 맞는지 표로 낸다. 수확 상한(1,500) 때문에 빠졌으면 저자 지정으로 추가 수확한다.

**4. OpenStax 라이선스 재확인 — 362/403 이 NC 거절**
- OpenStax 교재는 대부분 CC BY 로 알려져 있다. 장 단위 행이 책의 라이선스를 잘못 물려받았는지 확인한다: 책별 공식 라이선스(책 상세·API 의 license 필드, 책 서문의 라이선스 문구)를 다시 읽어 책 단위 표를 만들고, 실제 CC BY 인 책의 장은 pass 로 고친다. 실제 NC(-SA) 인 책만 reject. Open Textbook Library 28건 거절도 같은 방식으로 표본 5건 대조.
- 결과(책 이름 · 라이선스 · 근거 URL · 장 수)를 진행 기록에 요약한다.

**5. 기사형 콘텐츠 적재 — `lcp-sourcing-p3-articles.md` 제안을 권고안대로 구현**
- 결정(개발 단계 권고안으로 진행): 기사·장 단위는 도서 표가 아니라 `library_articles` 로 적재한다. 별도 탭은 만들지 않고 기존 짧은 글 리더를 쓴다.
- `source` CHECK 에 새 기사 소스 추가(마이그레이션 · 체크포인트 앞뒤 · sha 기록). 출처 표시 키 `attribution`(원문 URL · 저자/기여자 · 라이선스 명칭 · 라이선스 URL · 「변경함」) · `share_alike` · `derived_license` 를 저장한다.
- 리더 하단에 출처 표시 블록을 출력한다. SA 글의 개작본에는 「CC BY-SA — 개작본도 같은 라이선스」를 함께 표시한다. 퀴즈·단어장·해설이 본문과 다른 레코드인지 확인한다.
- 참고: `library_articles` 에는 이미 같은 이름의 소스 행이 있다(wikinews 19,925 · simple_wikipedia 158 · global_voices 100 · openstax 20 · owid 13). `source` CHECK 에 이미 있는 값은 마이그레이션에서 빼고, 카탈로그 행과 URL 로 중복을 걸러 같은 글을 두 번 넣지 않는다. 기존 행에 출처 표시 키가 없으면 새로 넣는 행에만 채운다.
- `request.mjs commit` 의 `kind=article` 분기를 `library_articles` 로 연결한다. 기존 ACP 수집 95,600행과 섞여도 출처·라이선스로 구분되게 한다(기존 행 값은 건드리지 않는다).
- SCP 위키 연령 기준: gore·adult·sexual 제외에 더해 대상 `teen` 이상만, 주문 확인 단계에 「공포 소재」 한 줄 경고. 어린이(`child`) 주문에는 후보로 내지 않는다.
- Global Voices 보류 93행(제휴 매체 전재)은 그대로 hold.
- 실증 ③을 발행까지로 올린다: 「중학생용 과학 기사 5개 큐레이션해줘」(OWID·Simple Wikipedia·Wikinews)와 「고등학생이 좋아할 괴담 3편」(SCP) — 리더에서 출처 블록이 보이는지 확인한다.

**6. 매력 채우기 운영 보완**
- 서브에이전트마다 임시 폴더를 따로 쓴다(`<run>/<agent-id>/`). 보조 스크립트는 공유 폴더에 쓰지 않고 읽기 전용 원본을 참조한다. 이번에 청크 106~111 에서 소개 자리에 숫자가 들어갔던 사고가 재발하지 않게, 반영 단계 검사에 「소개가 숫자·빈 값·비한국어」 거부를 전 범위에 건다(이미 있으면 확인만).
- 작품이 아닌 행(공지·명단·빈 설명 12행)은 카탈로그에 `not_a_work=true` 로 표시해 다음 내보내기·주문 후보에서 빠지게 한다(삭제하지 않는다).
- 반영에서 빠진 3행(비한국어 소개 · 잘못된 적합도 값 · 없는 id)은 다시 채우거나 사유를 남긴다.

**7. 마무리**
- lint·typecheck·test, 로컬 main 커밋(자기 파일만), 진행 기록 ⑨ 한 줄.
- 진행 기록에 ⑧ 줄이 아직 없다(커밋 `589dbbe41` 은 확인) — ⑧·⑨ 각각 한 줄을 남긴다.
- **최종 보고**: 소스별 상태표(행 수 · pass/hold/reject · `kr_only` · `share_alike` · `needs_legal_check` · 주문 가능) · 2·3·4 보정 전후 수치 · 실증 주문별 결과(발행 책·글 제목) · 고전/현대 비율(카탈로그 통과 기준, 발행 기준) · 사람만 할 수 있는 일.

### ⑩ 실증 발행·기사 적재·기록으로 닫기 (2026-12-05 11:41 사용자 지시)
확인한 것(11:42 DB·저장소): ⑨ 커밋 `d61369f9c` · Faded Page 통과 349→912(`kr_only` 451) · 사망연도 미상 보류 361→55 · 와일더·챈들러·몽고메리·밀른·해밋 판정 정상 · Gutenberg 241행(`needs_legal_check` 101) · 통과 행 중 사망 1963+ 0건 · 발행 274 · 보관 83 불변. 아래 남은 것만 순서대로 끝낸다. 원칙은 ⑧과 같다.

1. **진행 기록**: `## 진행 기록` 에 ⑧·⑨ 줄이 아직 없다. 각각 한 줄(커밋 해시·전후 수치) 남긴다.
2. **기사형 적재**: 마이그레이션 `20261205150000_lcp_article_sources_attribution.sql` 파일은 있다. 개발 DB 에 적용됐는지 확인하고, 안 됐으면 체크포인트 앞뒤로 적용한다(승인 창은 사용자가 처리 — 거부·무응답이면 사유 적고 3으로). 적용 뒤 `kind=article` 주문이 `library_articles` 로 들어가게 하고 리더 하단 출처 표시 블록을 확인한다. 지난 4시간 새로 들어간 기사 행은 0건이다.
3. **실증 주문 — 지금 새로 발행된 책·글이 0건이다. 네 개를 발행까지**:
   - ① `kr_only` 도서 1권: Animal Farm(Faded Page). 본문 다운로드가 도구 승인에서 막히면 사용자 승인 필요로 남기고 다음으로.
   - ② 「학생들이 좋아하는 현대 SF 단편 인기순 3편 큐레이션해줘」 — Gutenberg 갱신 누락분(`origin_expired_us`). 발행 메타에 `needs_legal_check`·`takedown_on_request` 가 남는지 확인.
   - ③ 「중학생용 과학 기사 5개 큐레이션해줘」 — OWID·Simple Wikipedia·Wikinews. 출처 블록 확인.
   - ④ 「고등학생이 좋아할 괴담 3편 큐레이션해줘」 — SCP. 동일조건 표시·공포 소재 경고 확인.
4. **작품 아님 표시**: 커밋 메시지에는 있으나 `curation_meta.not_a_work=true` 행이 0건으로 조회된다. 다른 키·위치에 저장했으면 그 키를 진행 기록에 적고, 주문 후보·다음 내보내기에서 실제로 빠지는지 확인한다.
5. **남은 보류 점검**: Faded Page 사망연도 미상 55행은 필명·공동 저자·무명 작가면 hold 유지(사유를 「필명/공동/확인 불가」로 구분). LibriVox 257 · SE 157 보류에 같은 이름 정규화 보정을 돌렸는지 확인하고, 안 돌렸으면 돌린다.
6. **마무리**: lint·typecheck·test · 로컬 main 커밋(자기 파일만, push 금지) · 진행 기록 ⑩ 한 줄.
7. **최종 보고**(한국어, 짧게): 소스별 상태표 · 고전/현대 비율(카탈로그 통과 기준, 발행 기준) 전후 · 실증 ①–④ 결과(제목·상태·못 한 이유) · 사람만 할 수 있는 일(제3조 제4항·`kr_only` 전문가 확인 · 해외 공개 전 지역 제한 · push/운영 배포 · Bloom 키·StoryWeaver 접근 · 승인 대기 건).

### ⑪ 사용자 승인 기록 + 최종 목표까지 (2026-12-05 16:35 사용자 지시 「승인. 최종 목표 달성되도록」)
**사용자 승인(검수 세션 채팅에서 사용자가 직접 승인, 2026-12-05 16:35 KST)** — 아래 세 건은 승인됐다. 다시 묻지 않고 진행한다.
- **마이그레이션 `20261205150000_lcp_article_sources_attribution`(sha256 393a85d2…8052bf0d) 적용 승인.** 체크포인트 앞뒤로 적용하고 sha 를 진행 기록에 남긴다. 파일 내용이 이 sha 와 다르면 적용하지 말고 사유를 적는다.
- **Faded Page 본문 다운로드 허용** — 주문으로 확정된 책만, 요청 간격 준수. 판정이 `pass` 인 책만 받는다.
- **로그인 사용자 화면(`/text/[id]`)에도 출처 표시 블록을 넣는다.**
도구 승인 창이 그래도 뜨면 그 항목만 「승인 대기」로 적고 나머지를 계속한다(우회 금지).

원칙은 ⑧과 같다: 기존 발행본 상태·노출 불변 · push 금지 · 로컬 main 커밋 · 되묻지 않음.

1. **마이그레이션 적용 → 기사형 실증 발행**: ③ 「중학생용 과학 기사 5개 큐레이션해줘」(OWID·Simple Wikipedia·Wikinews) · ④ 「고등학생이 좋아할 괴담 3편 큐레이션해줘」(SCP). 리더와 `/text/[id]` 양쪽에서 출처 블록(원문 URL · 저자/기여자 · 라이선스 · 변경 표시, SA 는 「개작본도 같은 라이선스」)이 보이는지 e2e 또는 로컬 서버로 확인한다.
2. **Faded Page 언어 값 교정**: 1,500행 전부 `language=en` 이다. 프랑스어·독일어 원문(Rolland · Hessel · Musil 등)의 언어를 소스 메타·본문 표본으로 판별해 고치고, 영어가 아닌 행은 주문 후보에서 빠지게 한다(`hold`, 사유: 영어 원문 아님). 다른 새 소스에도 같은 점검을 한 번 돌린다.
3. **실증 ① 발행**: Animal Farm(Faded Page, `kr_only`) — 다운로드 → 적재 → LCP → 발행. 발행 메타에 `territory=kr_only` 가 남는지 확인한다.
4. **고전 외 첫 묶음 — 실증을 넘어 실제로 서가를 바꾼다.** 지금 발행 277권 중 현대는 36권뿐이다. 아래 주문을 처음부터 발행까지 진행한다(인기·매력 상위, 시리즈는 1권부터, 대상 teen 기준, 무거운 성인 주제는 차점):
   - 「학생들이 좋아하는 20세기 소설 인기순 8권 큐레이션해줘」 — Faded Page `kr_only` 중심(Nineteen Eighty-Four · The Old Man and the Sea · Little House in the Big Woods · The Big Sleep 등 후보, 선정은 규칙대로).
   - 「현대 SF·추리 단편 인기순 7편 큐레이션해줘」 — PG 갱신 누락분.
   - 「중·고등학생용 시사·과학 기사 인기순 20개 큐레이션해줘」 — OWID · Wikinews · Global Voices · Simple Wikipedia 고르게.
   - 「고등학생이 좋아할 SCP 이야기 7편 큐레이션해줘」.
   삽화·음성 등 비용이 큰 단계는 기존 기본값을 따른다. 한 주문이 막히면 사유를 적고 다음 주문으로 간다.
5. **관리자 화면 확인**: `/admin/curation` 카탈로그·소싱 요청에서 새 소스·표지 필터·기사형 주문이 보이는지 스모크로 확인하고, 도움말·RUNBOOK·`LIBRARY_PIPELINE.md` 소스 상태표·CHANGELOG 를 최종 상태로 맞춘다(기사형 「후보 제시까지만」 문구 제거).
6. **마무리**: lint·typecheck·test · 로컬 main 커밋 · 진행 기록 ⑪ 한 줄.
7. **최종 보고**(한국어, 짧게): 최종 목표 달성 여부를 항목별로 — 말로 주문 → 목록에서 후보 → 확정분만 받기 → 발행 · 고전 외 확보(소스별 통과 수) · 발행 기준 고전/현대 전후(277권 중 36 → ?) · 이번에 발행한 책·글 제목 목록 · 못 한 것과 이유 · 사람만 할 수 있는 일.

## 진행 기록

- 2026-12-04 ① 2단 공정: `catalog.mjs harvest|enrich|rights|dedupe|report` + 카탈로그 질의 `plan`(외부 호출 0 실측). 카탈로그 4,515행(SE 1,560 · GDL 1,313 · LibriVox 1,066 · StoryWeaver 288 · Book Dash 214 · PG 60 · 기타 14). 권리 pass 3,367 · hold 499 · reject 649 · 미판정 0. 매력 98.9% · 인기 36.1%. 작품 묶음 3,929(보유 538행). harvest·enrich(popularity·import)·rights·dedupe 재실행 변경 0. Lit2Go 500·Gutendex 503 은 죽은 소스로 기록.
- 2026-12-04 ② 권리: 발행본 34권에 `rights_review` 표지(hide_before_public_launch 12 · keep_takedown_on_request 22), 상태·`copyright_safe_in_kr` 불변. 수동 19권 조사(보호 4 · 만료 14 · 미해결 1). 권리 게이트 SQL 은 새 책 전용 초안 문서로만(미적용). 신규 소스 CHECK 마이그레이션 적용(`20261204130000`, 체크포인트 앞뒤). GDL·Book Dash·Bloom ingester. `takedown` 명령·RUNBOOK(실행 안 함).
- 2026-12-04 ③ 주문: 판타지 teen 3(Gods of Mars · Princess and Curdie · MacDonald 단편) · 그림책 child 5(Book Dash: Fifi and Teddy · Hugs in the City · Sleepy Mr Sloth · Let's have an inside day! · Walking Together) · 추리 단편 teen 3(Adventures/Memoirs of Sherlock Holmes · Poe 단편) 전부 카탈로그 → 적재 → LCP → 발행(11권 visible · 세트 전부 발행). 「추천해줘」 주문은 candidates_only 로 받기·적재 0(외부 호출 0). Book Dash 폴더명 변형(`/ebook`·`en-`) 보정. 소싱 적재본 14권 `cefr_level` 공란 → `cefr_band` 로 채우고 reprocess 가 빈 값을 채우게 고침.
- 2026-12-04 ④ SE 우선: SE/PG 겹침 34작품(PG 대표 0) + 접두 원제·별칭(걸리버·피터 팬·몬테크리스토) 병합, PG 다운로드를 SE 대표 인기로 이전. `library_books` gutenberg 3권 전환 0(발행 1 · 장면 작업 중 ready 1 · archived 1 — SE 판 발행 중). PG 재수확 +21(Gutendex 대부분 503/시간초과 · pg_catalog.csv 503×3 · Lit2Go 500×2). Open Library 312/696 매칭 → 인기 36.1→40.8%. 보류 499→468(법인 번역자·사망연도 정밀도). Bloom 키 필요·StoryWeaver /read 401(인증 세션 요구)·GDL 라이선스 소스 기본값. enrich·rights·dedupe 재실행 0. 모험 teen 3(80일간의 세계 일주 · 지구 속 여행 · 납치 — 전부 SE) 발행.
- 2026-12-04 ⑤ Lit2Go 제거: 시작 전 실측 books 0 · articles 0 · source_catalogs 0 · seed 1행 삭제(`c4d6643c-94e8-4ac3-baf7-fa6992180c0e` · `lit2go:21` · The Adventures of Huckleberry Finn · 저자 없음 · 미적재). 마이그레이션 `20261204180000_lcp_remove_lit2go_source`(sha256 4fa0570a…41df4a, 체크포인트 앞뒤 — diff 는 회전 표본뿐) 적용 후 CHECK 에 lit2go 0. 코드·패키지·스크립트 grep 0건(빌드 캐시 제외), 헬퍼 2개는 다른 소스 사용처 없어 삭제.
- 2026-12-04 ⑥ ⑤ 커밋 `0d34cd2e2`(42파일 · 마이그레이션·lit2go 파일 2개 삭제 포함, push 안 함). 남은 git 잠금 없음. AGENTS·LIBRARY_PIPELINE 의 lit2go 한 줄은 「2026-12-04 제거」 이력 표기라 유지. 관련 테스트 121 통과 · lint 0 · tsc web 8(기존, 타 파일)·library-pipeline 0.
- 2026-12-04 ⑦ 잔여 정리: PG Gutendex 일부 응답·gutenberg.org 503 → 1회 수확 +29(81→110, 판타지·SF 서가만) · 매력 드레인·rights·dedupe 재실행 0 — 남은 일 「복구 후 `/book-catalog 구텐베르크 인기 목록 갱신해줘`」. GDL 은 이미 책별 라이선스(목록 API `license`)로 판정 중(917/27/369) — 변경 없음. StoryWeaver 288행·Bloom 은 `SOURCE_ACCESS_HOLD` 로 hold(본문 접근 인증·키). `catalog-appeal-filler` Codex 짝(D9 통과, D10 11월 번호 겹침은 범위 밖). tsc web 10건 전부 타 파일(story-view · public-route.test · csat goal v2 ×2 · genre-shortfall.test · completed-cut-books.test ×3 · illustration-storage.test ×2 — 마지막 2건은 이번 세션 중 타 작업으로 새로 생김). 정본 LIBRARY_PIPELINE §LCP 도서 소싱(소스 상태표), 지시 3파일 archive. 주문 실증: 「추천해줘」 미스터리 5권 → candidates_only 적재 0 · 「큐레이션해줘」 역사 소설 teen 2권(A Tale of Two Cities · The Prince and the Pauper, SE) 발행·visible. 관리자 스모크 `lcp-catalog-admin.live` 통과(카탈로그 4,491건 목록 · GDL 필터 추가 · 소싱 요청 라인).
- 2026-12-05 ⑧ 2축 권리·새 소스: 커밋 `589dbbe41`. 권리 판정에 kr/us_status·basis·territory·법률 확인·동일조건·요청 시 내림 표지. 새 소스 11종 목록 적재(Faded Page 1,500 · SCP 480 · OWID 450 · Wikinews 450 · Simple Wikipedia 413 · OpenStax 403 · Global Voices 400 · VOA 200 · Room to Read 192 · NASA 157 · OTL 30). 마이그레이션 `20261205120000`(소스 CHECK + 새 발행 권리 게이트, 체크포인트 앞뒤) 적용 · 발행 274 불변. 기존 표지 34권 재판정 기록(미국 원작 20 → origin_expired_us, 상태 불변). 매력 드레인 80–157 4,664행. 관리자 카탈로그 권리 표지·형태 필터.
- 2026-12-05 ⑨ 판정 보정·기사형: 커밋 `d61369f9c` · `ad8ca76f3` · `9fd4ab51a`. Faded Page 통과 349→912(kr_only 451) · 보류 362→56 · 거절 789→532(전부 한국 보호 중, 사유 첫 줄 한국 기준) — 원인은 사망연도 드레인 미경유·생몰년 날짜형 파싱 실패, 이름 정규화(author-name.ts) 추가. 우선 대상(동물농장·1984·와일더 8·푸 3·챈들러 10·해밋 14) 전부 있고 판정 정상. OpenStax 라이선스 오판 0(26권 대조 — CC BY 는 Physics·Statistics·IP 3권), 장 누락 수정 403→518(41/0/477) · OTL 표본 5 일치. PG 갱신 누락 129행 신규(연도 없는 37 제외, origin_expired_us 101 · 법률 확인). 작품 아님 표시는 `curation_meta.value.not_a_work`(5행, plan·export 제외). 기사형 코드(article-commit · 출처 블록) 커밋, 마이그레이션 `20261205150000` 은 승인 대기.
- 2026-12-05 ⑩ 실증: ② 현대 SF 단편 3편(2 B R 0 2 B · Second Variety · The Game of Rat and Dragon) 발행·visible, 발행 메타에 needs_legal_check·takedown_on_request 확인 — 발행 277. ① Faded Page Animal Farm 본문 다운로드는 자동 모드 분류기 거부 → 사용자 승인 필요. ③④ 기사형은 마이그레이션 승인 대기. 카탈로그 통과 기준 고전(1931 이전)/현대 1,758/2,444(책·단편), 발행 기준 CC·본국 만료 36/277.
- 2026-12-05 ⑩-5 보류 사유 구분: 「사망연도 모름」 보류에 「필명·공동 저자 / 단체 저자 / 확인 불가」를 붙임(rights.ts, 판정 수 불변). Faded Page 48 = 필명·공동 23 · 단체 1 · 확인 불가 24(나머지 8은 번역자 미상) · LibriVox 171 = 103/0/68 · SE 77 = 21/0/56 · PG 8 = 1/0/7. 이름 정규화 재조회는 ⑨에서 SE·PG·LibriVox 까지 이미 돌림(`--retry-unresolved`).
- ~~승인 대기: 마이그레이션 `20261205150000`~~ → 2026-12-05 사용자 승인·적용(체크포인트 전후).
- ~~승인 대기: Faded Page 본문 다운로드~~ → 2026-12-05 사용자 승인.
- 2026-12-05 ⑩ 실증 ③④: 마이그레이션 `20261205150000` 적용 뒤 ③ 과학 기사 5편(Wikinews 토성 일식·제임스 웹 첫 사진 · OWID 가장 위험한 동물·야생 포유류 10종 · Simple Wikipedia Volcano) · ④ SCP 괴담 3편(173 · 087 · 3008, CC BY-SA 3.0) 발행 — 8편 전부 visible·attribution 있음, `/library/scripts/<id>` 출처 블록(「개작본도 같은 라이선스」) 표시 확인. 발견·수정: process-queue 기본 동작이 어휘 행을 걷어 발행이 「추출 0단어」 게이트에 막힘 → 안내 명령에 `--keep-vocab` 추가(③은 reprocess --keep-vocab 로 복구).
- 2026-12-05 ⑩ 실증 ①: Faded Page 본문 ingester 신설(`packages/library-pipeline/src/ingest/faded-page.ts` — 머리 블록·앞붙이·꼬리 제거, 생몰년·번역자 파싱) · process/dev-process 라우트·reprocess-book 에 연결. Animal Farm(201410E7) 적재→분석(10장 · 29,924어 · V7 · B1)→발행, 챕터 단어장 10/10 · visible · `territory=kr_only` · `basis=kr_death_rule` 유지. 발행 278. 주의: FP 전사본 머리말의 「상업적 이용·수정 시 FP 관리자 확인」 요청이 license 문자열에 남아 있음(검수자 확인 대상) · 해외 공개 전 지역 제한 필요. 실증 ①–④ 전부 완료.

- 2026-12-05 ⑪ 완료: 데모·/text 출처 블록 · 언어 교정 27행 · Animal Farm · 주문 4건 전량 발행(도서 15 · 기사 27) · Admin 스모크 통과 · 문서 정리. 발행 도서 277→293.
