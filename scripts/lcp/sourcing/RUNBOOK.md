# LCP 소싱 요청 런북 — 말로 주문해 도서 소스 확보 → 큐레이션 대기열

**2단 공정(2026-12-04, next2 §B)**: ① 목록 확보(비정기 · `/book-catalog` · [카탈로그 갱신](#카탈로그-갱신)) — 소스 목록·인기·매력·권리·판본 묶음을 `library_seed_catalog` 에 미리 쌓는다. ② 주문 처리(`/book-source`) — 그 카탈로그만 질의해 후보를 내고, **확정된 책만** 본문을 받아 적재한다. 주문 중에는 외부 소스를 부르지 않는다.

Claude Code `/book-source`·`/book-catalog` 와 Codex `book-source`·`book-catalog` 스킬이 이 파일 하나를 따른다(규칙을 두 번 쓰지 않는다).
정본: [LIBRARY_PIPELINE §LCP 도서 소싱](../../../docs/LIBRARY_PIPELINE.md#lcp-도서-소싱-정본) · 설계·근거: [docs/proposals/lcp-sourcing-request.md](../../../docs/proposals/lcp-sourcing-request.md). 코드: `apps/web/src/lib/library/sourcing/`.

사용자에게 되묻지 않는다. 해석 결과를 출력하고 권고안으로 진행한다.

## S0 해석 — 말 → 요청 명세

주문을 `SourcingRequest`(설계 §3)로 옮겨 작업 폴더 밖 임시 파일에 쓰고 **그대로 출력**한다.
- 장르는 닫힌 목록에서만: fiction fantasy adventure mystery sci_fi horror romance humor fairy_tale myth_folklore school_family animal historical biography science history philosophy current_affairs self_help. 세부 장르 없는 「소설」은 fiction이다.
- 형태(`kind`): book · picture_book · short_story · nonfiction · audiobook · **article**(기사·짧은 글 — ⑧) · **comic**(만화 — ⑫, 후보 제시까지만: 리더에 만화 표시 형식 없음).
- 새 소스로 잇는 말(⑧ 2026-12-05):
  - 「현대」「요즘」「20세기」 → 고전 SE 외에 Faded Page(20세기 중반, 대부분 `territory=kr_only`)·PG 갱신 누락분이 후보에 들도록 장르만 정하고 `sources: "auto"`.
  - 「SF 단편」「현대 SF 단편」 → `kind: "short_story"`, `genres: ["sci_fi"]` — PG 갱신 누락 단편(1931–63 미국 잡지)과 SCP 위키 글이 함께 나온다.
  - 「괴담」「무서운 이야기」 → `kind: "short_story"`, `genres: ["horror"]`(SCP 포함).
  - ⑫(2026-12-05 20:19): 「백룸」「괴담」 → `kind: "short_story"`, `genres: ["horror"]`(SCP·Backrooms 위키 — teen·adult 만, 성인·잔혹 태그 제외) · 「과학 글」「과학 기사」 → `kind: "article"`, `genres: ["science"]`(Frontiers for Young Minds·Futurity·OWID 등) · 「연구 뉴스」 → `kind: "article"`, `genres: ["science"]`, `sources: ["futurity","scidev"]` · 「자기계발」「습관」 → `kind: "article"`, `genres: ["self_help"]`(Zen Habits — 저자 저작권 포기 선언, 법률 확인 표지) · 「1950년대 소설」「20세기 미국 소설」 → `kind: "book"` + 장르, `sources: "auto"`(HathiTrust 갱신 누락·PG 갱신 누락·Faded Page; HathiTrust 행은 본문 경로가 없으면 「본문 경로 없음」 표지) · 「만화」 → `kind: "comic"`.
  - ⑭(2026-12-06): 「괴담」「무서운 이야기」 → `kind: "short_story"`, `genres: ["horror"]`(SCP·SCP-INT·Backrooms·Creepypasta; 권리·연령·본문 경로 확인 전 hold) · 「한국 SCP」 → `kind: "short_story"`, `genres: ["horror"]`, `originBranch: "ko"`(영어 번역만) · 「옛날 만화」 → `kind: "comic"`(권리 개별 확인 전 hold).
  - 「시사」「뉴스」 → `kind: "article"`, `genres: ["current_affairs"]`(Wikinews·Global Voices).
  - 「과학 기사」「과학 글」 → `kind: "article"`, `genres: ["science"]`(Our World in Data·Simple Wikipedia·Wikinews 과학).
  - `kind: "article"` 은 commit 이 `library_articles` 에 적재(출처 `attribution`) → `scripts/acp/process-queue.mjs --articles … --commit --keep-vocab` → publish. `--keep-vocab` 이 빠지면 「추출 0단어」 게이트에 막힌다.
- 확인 단계 경고: 후보에 `rights.territory=kr_only`(미국 보호 중 — 한국 전용) · `needs_legal_check`(본국 만료 규칙만으로 통과) · `share_alike`(개작본도 같은 라이선스 표시) · `takedown_on_request`(PG 갱신 누락)가 있으면 후보 목록에 한 줄 경고를 붙인다.
- 「학생」→ `audience: "teen"` · 「인기순위」→ `rank: "popularity"` · 「N개」→ `count: N`
- `after` 를 비우면 주문 말로 정해진다(`defaultAfter`): 「큐레이션해줘/가져와/넣어줘」→ `enqueue` · 「추천해줘/뭐가 있어/골라줘」→ `candidates_only`(목록만 보여 주고 끝 — 받기·적재 없음). 확정은 사용자 말(「1, 3번으로 진행」 → `after: "enqueue"` 로 다시 plan) 또는 `enqueue` 주문일 때 에이전트 선정.
- 「없으면 찾아와」가 있을 때만 plan 에 `--live`(옛 실시간 수집)를 붙인다.
- 권리 기본값: KR·US 시장, 상업·변경 가능. ⑧부터 한국 PD·미국 보호는 `kr_only` 로 통과(`allowKrOnly` 기본 true), CC BY-SA 는 조건부 통과(`allowShareAlike` 기본 true). 막으려면 주문에 명시(「미국에서도 쓸 수 있는 것만」 → `allowKrOnly:false`).

## S1–S4 plan (재실행 안전)

```
pnpm dlx tsx scripts/lcp/sourcing/request.mjs plan --request <req.json> [--out scripts/lcp/sourcing/runs/<YYYYMMDD>-<slug>]
```
- 기본 = **카탈로그 질의**: `library_seed_catalog` SELECT 만, 외부 호출 0(`apps/web/src/lib/library/sourcing/catalog-plan.ts`). 죽은 소스와 무관하다.
  - 거르기: 소스·형태(그림책 ↔ 그림책 소스) → 장르(`genre`·`subjects`·`curation_meta.genre_norm`) → 대상(`value.audience_fit` ≥ 0.4, 없으면 `age_band`) → 수준·길이 → 제외 목록 → 권리(`rights.verdict=reject` 제외 · `pass` 우선 · `hold`/미판정은 보류로 표시) → 대표 판본(`work.primary=false` 제외, 묶이지 않은 행은 대표로 봄) → 보유(`work.owned_book_id` · `imported_to_books` · `library_books` 작품 키).
  - 점수: `value.popularity.pct`(없으면 인기 성분 0) + 적합(`score.ts`, `audience_fit` 20% 반영).
  - 후보마다 `appeal`·`cautions`·`known_for` 가 붙는다 — S5 가 읽는다.
  - 조건 일치가 `count×3` 미만이면 있는 만큼으로 진행하고 출력의 「목록이 얕다 — `catalog harvest --source … --scope …` 권장」을 **보고에 옮긴다**. 주문 중 자동 수확하지 않는다.
- `--live`: 옛 실시간 경로(소스 GET + Open Library). 소스가 죽으면 그 소스만 빠지고 「S1 소스」에 사유가 남는다.
- `candidates.json` 이 있으면 건너뛴다(`--refresh`). 출력: 통과 상위 `count×3`, 보류 상위, 이미 보유, 권리 탈락 사유 집계.
- `after=candidates_only` 면 여기서 끝 — 목록을 사용자에게 보여 주고 받기·적재를 하지 않는다(commit 도 DB 연결 전에 멈춘다).

## S5 선정 (에이전트 판단)

상위 `count×3`(통과가 모자라면 보류 포함)의 `appeal`·`cautions`·메타데이터와 원문 페이지(분량·읽기 쉬움·첫 장)를 읽고 `count` 권을 고른다. `why` 는 `appeal` 근거로 쓴다(없으면 원문을 읽고).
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

## 카탈로그 갱신

`/book-catalog <말>`(Codex `book-catalog`) — 예: 「구텐베르크 판타지·모험 인기 500권 목록 갱신해줘」. 주문 처리와 따로 돈다(비정기). 본문은 받지 않는다.
키 계약: `apps/web/src/lib/library/catalog/contract.ts`(`curation_meta.value` · `rights` · `work` — 단계마다 자기 키만 쓴다).

```
pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs harvest --source <s|all> [--scope a,b] [--limit N] [--commit]   # 목록 + 인기 신호
pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs enrich  [popularity|export|import] [--commit]                # value: 백분위(스크립트) + 매력·대상·주의(드레인)
pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs rights  [--commit]                                           # rights: pass/hold/reject 사전 판정
pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs dedupe  [--commit]                                           # work: 작품 키·대표 판본·보유
pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs report                                                       # 소스별 행 수·채움률·권리 분포
```
- 순서: harvest → enrich popularity → enrich export/드레인/import → rights → dedupe → report. 소스별 범위는 `scripts/lcp/sourcing/catalog/harvest.mjs` 머리 주석.
- DB 쓰기 단계는 하나씩 직렬 실행한다. rights·value·work를 쓰기 직전에 다시 읽어도 여러 단계가 같은 행을 동시에 쓰면 형제 키의 이전 값이 돌아갈 수 있다. 마지막 재실행 변경 0으로 확인한다.

- **SE 우선(사용자 규칙 2026-12-04)**: 같은 작품에 Standard Ebooks 판본이 있으면 대표 판본은 항상 SE, Project Gutenberg 는 `work.alternates` 로만 붙고 후보에 따로 나오지 않는다(긴 원제·다른 표제도 `work-key.ts` 의 접두·별칭 규칙으로 묶는다). PG 다운로드 수는 SE 대표 행의 인기 신호로 넘겨 쓴다. 발행본(`published`)은 PG→SE 로 바꾸지 않는다(삽화·단어장·퀴즈 연결 보존). Open Library 신호: `enrich openlibrary --commit`(인기 신호 없는 글 도서만 · 메타데이터 조회만) 뒤 `enrich popularity --commit`.
- 기본 dry-run, `--commit` 일 때만 쓴다(개발 DB). 모든 단계 재실행 안전 — 같은 입력이면 변경 0.
- 말 → 인자: 소스 이름(구텐베르크 `gutenberg` · SE `standard_ebooks` · StoryWeaver `storyweaver` …) · 장르 → `--scope` · 「N권」→ `--limit N`. 끝나면 `report` 결과를 보고한다.

## 목록 소스 이용 조건

### HathiTrust 목록 이용 조건(⑫ · 2026-12-06 확인)

1. [Hathifiles](https://www.hathitrust.org/member-libraries/resources-for-librarians/data-resources/hathifiles/)는 월간 전체·일간 변경 서지/권리 목록이다. 본문이 아니며 기여기관의 제3자 계약 조건은 별도로 따른다.
2. [Bibliographic API](https://www.hathitrust.org/member-libraries/resources-for-librarians/data-resources/bibliographic-api/)는 소량 조회용이다. 대량은 Hathifiles/OAI를 쓰고 비회원의 OCLC 레코드 대량 조회는 제공기관 허락 확인이 필요하다. 수확기는 20건 초과 잔여 API 요청을 중단한다.
3. [권리 코드](https://www.hathitrust.org/the-collection/preservation/rights-database/) `pd/pdus`와 `ren`(갱신 조사)·`ncn`(저작권 표시 없음)을 함께 기록한다. `cdpp`는 서지에 없는 저작권 날짜/장소 정보이며 갱신 누락과 같지 않다.
4. [접근·이용 정책](https://www.hathitrust.org/the-collection/search-access/access-use-policy/)상 Google 스캔본의 대량 내려받기를 추정 허용하지 않는다. 본문은 받지 않고 적법한 별도 경로를 확인하기 전 `body_source=null`·`body_lookup=unchecked`로 둔다.
5. 미국 판의 발행지·연도는 저자 국적·최초 발행국의 증거가 아니다. ⑫ 재개분은 기존 캐시에서 641건만 확보해 확인 전 보류/불가로 판정했다. 추가 대량 API 조회는 하지 않았다. 이후 재실행도 같은 입력이면 변경 0이다.

「1950년대 미국 청소년 소설」은 `publication:{minYear:1950,maxYear:1959,country:"US"}`로 판의 발행연도·발행국을 거른다(카탈로그 plan 전용, `--live`와 함께 사용 불가). 저자 국적·최초 발표 시기를 확정하는 필터가 아니며 본국 확인 보류는 유지한다. 「본문 경로 없음」은 후보 출력의 경고에도 표시된다.

⑫ 권리 확인: Futurity·PG Australia·Roy Glashan의 사이트/표본 수준 근거는 개별 항목 통과 근거로 쓰지 않는다. Wikidot의 [약관](https://www.wikidot.com/legal:terms-of-service)(Other prohibited usage 6)은 공식 기능 밖 자동 Content reading을 금지하고 RSS만 예외로 두므로, Backrooms·Wanderer’s Library 개별 페이지 순회는 하지 않았다. `node scripts/lcp/sourcing/tools/verify-wikidot-licenses.mjs --record-hold`는 두 목록에 미검증·약관 보류 근거만 붙이며 재실행 변경 0이다. 공식 경로·허락 전에는 pass로 올리지 않는다.

미국 PD 판정은 발행연도 미상이면 `unknown`이며 한국만 통과하면 `kr_only` 경고를 남긴다(SE는 확인된 1930년 발행 상한 사용). `BOOK_BODY_SOURCES` 밖 도서는 CHECK 허용과 별개로 commit 전에 거부한다. 현재 새 소스는 목록·후보 제시 범위이며 본문 수집기 추가는 별도 작업이다. enrich 출력에서 판단 불가·검증 실패로 빠진 행은 다음 export에 다시 나온다(빈 값은 적재하지 않는다).

## S8 보고

```
pnpm dlx tsx scripts/lcp/sourcing/request.mjs status --dir <dir>
```
작업 폴더 `report.md` 에 쓰고 사용자에게도 요약한다: 고른 책·한 줄 근거·권리 표지(저자·사망연도·근거 URL·라이선스) · 점수 순위를 뒤집었는지 · 차점작과 사유 · 목록이 얕았으면 harvest 권장 문구 · (`--live` 였으면) 죽은 소스 · 탈락 상위 사유 · LCP 상태 · 다음에 할 일.

## 삭제 요청 (권리자·저자 측 요청이 왔을 때)

평소에는 쓰지 않는다. 기존 발행본은 내리지 않고 `curation_metadata.rights_review` 표지만 단다(2026-12-04 사용자 결정) — 이 절차는 **실제 삭제 요청이 왔을 때만**.

```
pnpm dlx tsx scripts/lcp/sourcing/request.mjs takedown --book <book_id> --reason "<요청자·날짜·사유>"            # dry-run — 단어장 수·끊길 구독 수
pnpm dlx tsx scripts/lcp/sourcing/request.mjs takedown --book <book_id> --reason "<요청자·날짜·사유>" --commit   # 내림
```
- 효과는 관리자 「발행 취소」(`admin_revert_published_book`)와 같다: 챕터 단어장 삭제 → `status='ready'`, `published_at=NULL`. 사유는 `curation_metadata.takedown` 키에 남는다.
- **되돌릴 수 없는 부분**: 삭제된 단어장과 학습자 구독은 복구되지 않는다(다시 발행하면 단어장은 새로 만들어진다). dry-run 의 구독 수를 먼저 본다.
- 개발 DB 전용. 운영은 `/admin/curation` 검수 화면의 「발행 취소」.
- 재실행 안전 — 이미 내려간 책은 「내릴 것이 없다」로 끝난다.
