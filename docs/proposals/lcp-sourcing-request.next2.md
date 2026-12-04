# LCP 소싱 요청 — 3차 지시: 공정을 2단으로 바꾼다 (2026-12-04 사용자 결정)

**주문이 올 때마다 소스 사이트를 뒤지는 방식은 그만둔다.** 공정을 둘로 나눈다.

- **A. 목록 확보(비정기)** — 소스 사이트에서 도서·콘텐츠 **목록과 가치 정보만** 모아 카탈로그에 쌓는다. 본문은 받지 않는다.
- **B. 주문 처리(요청 시)** — Claude Code·Codex 로 주문이 오면 **카탈로그 안에서** 대상을 확정하고, 확정된 것만 소스 get → 이후 LCP 공정.

지금 하던 항목의 커밋까지 끝낸 뒤 이 지시로 넘어온다. 2차 지시(`next.md`)의 5번 중 「신규 소스 fetcher」는 아래 A 의 수확기로, 「관리자 탭」은 아래 4번으로 흡수한다. 되묻지 말고 끝까지 진행한다.

## 왜

P1 실증에서 주문 시점 실시간 탐색의 약점이 그대로 나왔다: PG·Lit2Go 가 당일 죽어 SE 60건만으로 골랐고, SE 는 사망연도를 안 줘 39작품이 전부 보류였으며, 인기 신호는 소스마다 뜻이 달랐다. 목록을 미리 쌓아 두면 주문은 DB 질의로 끝나고, 권리·인기·매력은 한 번만 확인하면 된다.

## 현재 카탈로그 (2026-12-04 DB 실측 — 다시 확인할 것)

`library_seed_catalog` 1,870행: standard_ebooks 1,450 · librivox 350 · gutenberg 34 · storyweaver 22 · wikibooks 8 · pressbooks 4 · lit2go 1 · simple_wikipedia 1. 마지막 수집 5–7월.
`curation_meta` 에 `themes`·`age_band`·`genre_norm`·`synopsis_ko`·`est_cefr`·`est_basis`·`learning_value` 가 1,866행 채워져 있다(이미 있는 자산 — 다시 만들지 않는다).
비어 있는 것: 인기(`popularity_rank` SE 3행뿐) · 사망연도(SE 0행) · 매력·선호 정보 · 권리 판정 · PG 본체(34행뿐) · 신규 소스 전부.

## A. 목록 확보 — `scripts/lcp/sourcing/catalog.mjs`

비정기 작업이다(크론 없음). 사람이나 에이전트가 「목록 갱신해줘」 할 때만 돈다.

1. **harvest `--source <s> [--scope …]`** — 소스별 목록 수집 → `library_seed_catalog` upsert(공용 헬퍼). 본문·EPUB 을 받지 않는다. 소스가 죽으면 그 소스만 건너뛰고 기록한다. 재실행 안전(메타 갱신만).
   - 범위는 「적합한 것」으로 미리 좁힌다: 영어 · 권리상 쓸 수 있을 가능성이 있는 것(PD/CC BY/CC0 — NC·ND 는 목록에 넣되 판정으로 막는다) · 도서/이야기/그림책/단편(사전·색인·악보·정기간행물·비본문 제외).
   - 대상: Gutenberg(인기 상위부터 장르·서가별로 수천 권 단위 — 전량 아님, 상한을 인자로) · Standard Ebooks(전량 갱신 + 주제별 인기 순위) · StoryWeaver · Lit2Go · LibriVox(오디오 짝) · **신규** Global Digital Library → Book Dash → Bloom(CC BY·CC0). 신규 소스가 source CHECK 제약에 걸리면 SQL 초안(`lcp-sourcing-p2-new-sources.sql`)을 고쳐 두고, 적용 전까지는 그 소스 수확을 dry-run 파일(`runs/catalog/<source>.jsonl`)로만 남긴다.
2. **enrich** — 목록 행에 **가치 정보**를 붙인다. 행마다 `curation_meta.value` 키 하나(기존 키는 보존):
   - `popularity`: 소스 안 백분위(0–1) + 원값·기준일. 신호: PG 다운로드 수, SE 주제별 인기 순위, StoryWeaver reads/likes, Open Library ratings·want-to-read(메타데이터만).
   - `appeal`: 한두 줄 — 왜 읽고 싶어지는가(훅). `audience_fit`: child/teen/adult 별 0–1. `known_for`: 영화·드라마화·수상·교과서 수록 등 인지도 단서(있을 때만, 근거 URL).
   - `cautions`: 시대적 표현·무거운 주제 표지.
   - 인기 수치는 스크립트, `appeal`·`audience_fit`·`cautions` 는 **에이전트 드레인**(export 청크 → 채움 → import. 빈 값·너무 짧은 값은 넣지 않고 건너뛴 수 출력). 기존 `synopsis_ko`·`themes`·`age_band` 를 입력으로 쓴다.
3. **rights** — 목록 행마다 `rightsVerdict` 를 미리 돌려 `curation_meta.rights`(us/kr/commercial/derivatives/verdict/reasons/근거 URL)에 적는다. 저자·번역자 사망연도는 방금 만든 백필 드레인을 **카탈로그에도** 적용한다(`library_books` 뿐 아니라 `library_seed_catalog.author_death_year`). `hold` 는 사유와 함께 남긴다.
4. **dedupe** — 작품 키로 판본을 묶어 대표 판본을 표시하고(`curation_meta.work`: key·primary·alternates), 이미 보유(`imported_book_id` 또는 `library_books` 작품 키 일치)를 표시한다.
5. **report** — 소스별 행 수·가치 정보 채움률·권리 판정 분포·보유율을 출력하고 `runs/catalog/<날짜>-report.md` 로 남긴다.

마이그레이션 없이 `curation_meta` jsonb 로 간다. 질의가 느려지면 그때 열·인덱스를 제안한다(측정 먼저).

## B. 주문 처리 — `/book-source` 를 카탈로그 기반으로

`request.mjs plan` 의 S1 을 **실시간 수집에서 카탈로그 질의로** 바꾼다.

- S0 해석(그대로) → S1 카탈로그 질의(장르·대상·수준·길이·권리 `pass` · 미보유 · 대표 판본) → S4 점수(`value.popularity` + 적합) → S5 선정(에이전트, `appeal`·`cautions` 를 읽고) → **여기서 대상 확정** → S6 확정된 것만 소스 get·적재 → S7 LCP → S8 보고.
- 카탈로그에 조건에 맞는 것이 `count×3` 미만이면: 있는 만큼으로 진행하고, 보고에 「목록이 얕다 — `catalog harvest --source … --scope …` 권장」을 적는다. **주문 중에 자동으로 수확하지 않는다**(사용자가 주문에 「없으면 찾아와」라고 했을 때만 `--live` 로 기존 실시간 경로를 쓴다 — 코드는 남긴다).
- `after` 기본값을 둘로 나눈다: 주문에 「큐레이션해줘/가져와」가 있으면 `enqueue`, 「추천해줘/뭐가 있어/골라줘」면 `candidates_only`(확정 전 목록만 보여 주고 끝). 확정은 사용자 말(「1, 3번으로 진행」) 또는 `enqueue` 주문일 때 에이전트 선정.
- 권리가 `hold` 인 행은 선정 시점에 확인해 풀 수 있다(지금과 같음). `reject` 는 후보에 나오지 않는다.
- RUNBOOK·슬래시 명령·Codex 스킬·도움말·LIBRARY_PIPELINE·설계안(§4 공정, §7 진입점)을 이 2단 구조로 고친다. 「목록 갱신」용 진입점 `/book-catalog <말>`(Codex `book-catalog`)을 추가한다 — 예: 「구텐베르크 판타지·모험 인기 500권 목록 갱신해줘」.

## 실행 순서와 수용 기준

1. A 구현 → 실제 수확: SE 전량 갱신 + SE 주제별 인기 · Gutenberg 인기 상위(장르 서가별, 합계 2,000권 안팎) · StoryWeaver 레벨별 · 신규 소스는 가능한 만큼. PG 가 여전히 죽어 있으면 나머지부터 하고 PG 는 보고에 남긴다.
2. enrich·rights·dedupe 를 수확분 + 기존 1,870행에 돌린다. 드레인은 team agent 병렬.
3. B 전환 후 같은 주문 세 개(판타지 teen 3 · 그림책 child 5 · 추리 단편 teen 3)를 다시 돌려 **외부 요청 0회로 후보가 나오는지**, 죽은 소스와 무관한지, 선정이 `appeal` 근거를 쓰는지 확인한다. 이미 적재한 책은 「이미 보유」로 빠져야 한다.
4. 관리자 `/admin/curation` 에 「카탈로그」 보기: 소스·장르·대상·권리 판정·인기·보유 여부로 거르고 `appeal` 을 읽을 수 있게(기존 SeedTab/SourceCatalogTab 을 넓히는 쪽 — 새 화면을 만들기 전에 기존 화면부터 확인). 3B 관리자 스킨·도움말 동반.
5. 수용 기준: ① `plan` 이 기본 경로에서 외부 호출 0 ② 카탈로그 행 수·가치 정보 채움률·권리 `pass/hold/reject` 분포를 실측 보고 ③ harvest·enrich·rights·dedupe 각각 재실행 시 변경 0 ④ `candidates_only` 주문이 아무것도 받지도 적재하지도 않음 ⑤ lint·typecheck·test 통과, 문서·도움말 갱신, 로컬 main 커밋.

## 보고

카탈로그 현황표(소스별) · 세 주문의 새 결과와 이전 결과 차이 · 남은 사용자 결정(마이그레이션, KR 보호기간 내 발행본 처리)만 따로.
