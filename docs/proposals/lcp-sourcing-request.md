# LCP 소싱 요청 — 말로 주문하는 도서 소스 확보 (설계 보완안)

> **구현 완료 — 정본은 [LIBRARY_PIPELINE §LCP 도서 소싱](../LIBRARY_PIPELINE.md#lcp-도서-소싱-정본).** 이 문서는 설계 근거로만 남는다(지시 원문은 `archive/`).

> 상태: **P1 구현·실증 완료 · P2 측정·SQL 초안(미적용)** (2026-12-04). 구현 세션이 §2 를 코드·DB 로 다시 확인해 §2.1 에 보정을 적었다.
> P1 결과 [runs/20261204-fantasy-teen/report.md](../../scripts/lcp/sourcing/runs/20261204-fantasy-teen/report.md) · P2 [영향 측정](./lcp-sourcing-p2-impact.md) · [SQL 초안](./lcp-sourcing-p2-rights-gate.sql).
> 정본 파이프라인 문서는 [LIBRARY_PIPELINE](../LIBRARY_PIPELINE.md) — 이 안이 구현되면 그 문서의 LCP 절에 합친다.
> 기준 저장소는 `D:\workspace\Vocaflow-main-serving`(main)이다. 「현재 상태」는 2026-12-04 이 저장소의 파일을 읽은 결과다(수집기 8종·`fetch-seed-batch`·`seed-enqueue.ts`·권리 게이트 마이그레이션 확인). DB 수치와 라우트 `curation-jobs`·`story`·`illustration-style`, `book-cover-drain.mjs` 의 내용은 읽지 않았다 — 구현 전에 확인한다.

> **공정 개정(2026-12-04 사용자 결정)**: 주문 때마다 소스를 뒤지지 않는다. **A 목록 확보(비정기 — 목록·가치 정보·권리 판정만 카탈로그에)** 와 **B 주문 처리(카탈로그에서 대상 확정 → 확정분만 소스 get → LCP)** 의 2단으로 바꾼다. 상세 [archive/lcp-sourcing-request.next2.md](./archive/lcp-sourcing-request.next2.md). 아래 §4·§7 의 실시간 탐색(S1)은 `--live` 예외 경로로만 남는다.

## 1. 목적

관리자가 Claude Code 나 Codex 세션에 **말로** 주문하면 소스 확보부터 큐레이션 대기열까지 간다.

> 예: 「학생들이 좋아하는 판타지 도서 인기순위로 3개 소스 get, 큐레이션해줘.」

에이전트는 이 문장을 **요청 명세**로 바꾸고 → 여러 소스를 뒤져 → 권리를 판정하고 → 인기·적합도로 줄 세워 → 근거와 함께 고른 뒤 → 기존 LCP 공정(`admin_enqueue_book` → ingest … `auto_curate_book`)에 넣는다.
새 공정을 만드는 것이 아니라 **LCP 앞단에 「주문 → 후보 → 선정」 단계를 붙이는 것**이다.

하지 않을 것: LCP 뒤쪽 공정(분절·분석·발행 게이트) 변경 · LCP Story(각색) 변경 · 학습자 화면 변경 · 새 LLM API 호출(판단은 에이전트 드레인).

## 2. 현재 상태와 빈틈

| 있는 것 | 위치 |
|---|---|
| 시드 수집기 7종 (gutenberg·standard_ebooks·wikibooks·librivox·simple_wikipedia·storyweaver·pressbooks — Lit2Go 는 2026-12-04 제거), 공통 `FetchBatchParams`(sort·genre·search·authorYear…) | `apps/web/src/lib/library/seed-fetchers/` |
| 수집 → `library_seed_catalog` upsert | `POST /api/admin/library/fetch-seed-batch` (관리자 브라우저 세션 필요) |
| 고정 목록 enqueue | `scripts/lcp/seed-enqueue.ts` (`curated-seed.json` 만) |
| 드레인 런북 | `scripts/lcp/drain.mjs` |
| 발행 권리 게이트 | 트리거 `lb_compute_kr_safe` → `copyright_safe_in_kr` |

| 빈틈 | 내용 |
|---|---|
| G1 에이전트 진입점 없음 | 수집은 관리자 화면 버튼에서만 돈다. CLI 는 고정 JSON 만 넣는다. |
| G2 주문 → 조건 변환 없음 | 「판타지·학생·인기 3권」을 소스별 파라미터로 옮기는 층이 없다. |
| G3 소스 간 인기도 없음 | `popularity_rank` 는 소스 안 순위다. 소스를 가로질러 비교할 값도, 「학생이 좋아하는」 신호도 없다. |
| G4 권리 게이트가 좁다 | `copyright_safe_in_kr` 는 이름과 달리 **license 문자열(미국 기준)** 만 본다(`20260605120000`). ① 한국 기준(저자 사망연도) 미반영 ② `ILIKE 'CC%'` 가 **CC BY-NC·ND 도 통과** ③ 번역자·삽화가 권리 미확인. |
| G5 작품 단위 중복 | 같은 작품이 PG·SE·Wikisource·LibriVox 에 따로 있다. `UNIQUE(source, source_id)` 만으로는 못 막는다. |
| G6 미도입 소스 | 아래 §6. |

### 2.1 구현 전 재확인으로 바로잡은 것 (2026-12-04 코드·DB)

- `admin_enqueue_book` 은 `is_admin_or_curator()`(=`auth.uid()` 기반)이라 **service-role 로 부르면 Forbidden** 이다 — 기존 `seed-enqueue.ts` 도 이 때문에 실제로 적재하지 못한다. 이미 있는 `/api/lcp/dev-enqueue-book` 이 같은 문제를 service-role 멱등 INSERT 로 풀고 있어 CLI 도 그 방식(개발 DB 한정)을 쓴다.
- dev 처리 엔진은 `/api/lcp/dev-process`(X-LCP-Token 또는 관리자 쿠키)와 CLI `reprocess-book.mjs` 두 진입점이며 둘 다 `ready` 에서 멈춘다. 자동 발행(`auto_curate_book`)은 운영 경로만 한다 — §9-6 은 dev 에서 `ready` 로 판정한다.
- 번역 권리 판정 순수 모듈 `packages/library-pipeline/src/rights/translation-rights.ts`(SE 기여자 조각·Gutendex 번역자·비영어 원작 저자)가 이미 있다 — 소싱은 새로 만들지 않고 이것을 쓴다.
- fetcher 별 장르 실제: StoryWeaver 의 `genre` 는 **레벨**, LibriVox 에 판타지 장르 없음, Standard Ebooks fetcher 는 `collection` 만 받았다 → `/subjects/<slug>?sort=popularity` 를 받도록 넓혔다(SE 인기 순위 신호). Gutendex 는 번역자를 버리고 있었다 → `translators` 를 행에 싣고 upsert 헬퍼가 테이블 열만 남긴다.
- `popularity_rank` 의미가 소스마다 다르다: Gutendex 는 다운로드 수(클수록 인기), StoryWeaver·SE 는 순위(1=최고). 백분위 전에 뒤집는다(`plan.ts` `POPULARITY_IS_RANK`).
- 발행 도서는 312 가 아니라 **255**권(2026-12-04). SE 행 373 중 371 이 `author_death_year` 비어 있다 — P2 측정의 핵심 변수.
- 겹침 확인: `curation-jobs`·`story`·`illustration-style` 라우트와 `book-cover-drain.mjs` 는 적재 뒤 공정(드레인 잡·각색·삽화·표지)이라 소싱 단계와 겹치지 않는다.
- CLI 는 `.mjs` 지만 TS fetcher 를 그대로 import 하려고 `tsx` 로 돈다(`reprocess-book.mjs` 와 같음). 작업 폴더는 `scripts/lcp/sourcing/runs/<YYYYMMDD>-<slug>/`.

## 3. 요청 명세 (`SourcingRequest`)

에이전트가 사용자 말을 이 모양으로 옮긴다. 비운 칸은 기본값. **옮긴 결과는 실행 전에 그대로 출력**한다(해석이 틀렸는지 사용자가 한눈에 본다 — 묻고 기다리지는 않는다).

```jsonc
{
  "utterance": "학생들이 좋아하는 판타지 도서 인기순위로 3개 소스get,큐레이션해줘",
  "kind": "book",                  // book | picture_book | short_story | nonfiction | audiobook
  "genres": ["fantasy"],           // 닫힌 목록(§5.1) — 소스별 키로 매핑
  "audience": "teen",              // child | teen | adult | any  (「학생」→ teen 기본)
  "level": { "vLevelMin": null, "vLevelMax": null },   // 말에 수준이 있으면 채움
  "length": { "minWords": null, "maxWords": null },
  "rank": "popularity",            // popularity | fit | recent | balanced
  "count": 3,
  "sources": "auto",               // auto | ["standard_ebooks","gutenberg",…]
  "rights": { "market": ["KR","US"], "commercial": true, "derivatives": true },
  "exclude": { "alreadyInLibrary": true, "authors": [], "titles": [] },
  "after": "enqueue"               // candidates_only | seed | enqueue
}
```

`rights` 기본값이 가장 엄격하다: 한국·미국 양쪽에서 자유 이용, 상업 이용 가능, 변경(수준 조절·발췌·번역) 가능. 느슨하게 하려면 요청에서 명시한다.

## 4. 공정

```
S0 해석      말 → SourcingRequest (에이전트)                       → 출력
S1 탐색      카탈로그 질의 (library_seed_catalog SELECT, 외부 호출 0) → candidates.json
             (--live: 소스별 fetcher 팬아웃 — 「없으면 찾아와」 주문만)
S2 권리 판정  rights-verdict (순수 함수, §5.2)                       → 탈락 사유 기록
S3 묶기      작품 키로 판본 묶기 + 기존 보유 제외 (§5.3)
S4 점수      인기 + 적합 (§5.4)
S5 선정      상위 N×3 을 에이전트가 읽고 N 권 확정 + 한 줄 근거 (§5.5) → selection.json
S6 적재      library_seed_catalog upsert → admin_enqueue_book        (after 에 따라 멈춤)
S7 LCP       기존 공정 그대로
S8 보고      고른 책·근거·권리 표지·탈락 상위 사유·다음에 할 일
```

**2단 공정(2026-12-04 개정, next2 §B)**: 목록 확보(`catalog.mjs harvest → enrich → rights → dedupe`, 비정기)가 S2 권리·S3 묶기·인기 신호를 미리 `curation_meta.value/rights/work` 에 채우고, 주문의 S1–S4 는 그것을 읽어 거르기·점수만 한다(`catalog-plan.ts`). 권리 `reject` 는 후보에 없고, `hold`·미판정은 보류로 표시돼 S5 에서 확인 후 풀 수 있다. 일치가 `count×3` 미만이면 harvest 권장을 보고한다(자동 수확 없음). `after` 를 비우면 주문 말로 정한다 — 「큐레이션해줘/가져와」 `enqueue` · 「추천해줘/뭐가 있어/골라줘」 `candidates_only`(목록만, 받기·적재 없음). S6 은 확정된 책만 적재한다.

**SE 우선(사용자 규칙 2026-12-04)**: 같은 작품에 Standard Ebooks 판본이 있으면 대표 판본은 항상 SE, Project Gutenberg 는 `work.alternates` 로만 붙고 후보에 따로 나오지 않는다(긴 원제·다른 표제도 `work-key.ts` 의 접두·별칭 규칙으로 묶는다). PG 다운로드 수는 SE 대표 행의 인기 신호로 넘겨 쓴다. 발행본(`published`)은 PG→SE 로 바꾸지 않는다(삽화·단어장·퀴즈 연결 보존).

S1–S4 는 스크립트(결정적), S0·S5 는 에이전트 판단, S6 은 스크립트. AGENTS.md 의 3단 드레인(export → 에이전트 → import)과 같은 꼴이다.

작업 폴더: `scripts/lcp/sourcing/<YYYYMMDD-HHmm>-<slug>/` 에 `request.json` · `candidates.json` · `selection.json` · `report.md`. 재실행하면 같은 폴더를 읽어 이미 끝난 단계를 건너뛴다.

## 5. 규칙

### 5.1 장르·대상 매핑

닫힌 장르 목록 하나(`fantasy` `adventure` `mystery` `sci_fi` `horror` `romance` `humor` `fairy_tale` `myth_folklore` `school_family` `animal` `historical` `biography` `science` `history` `philosophy`)를 두고 소스별 키로 옮긴다 — Gutendex `topic`/bookshelf, SE subject slug, LibriVox `genre_id`, StoryWeaver category. 표는 코드 한 곳(`sourcing/genre-map.ts`)에 두고 fetcher 가 읽는다. 매핑이 없는 소스는 그 요청에서 건너뛰고 보고에 적는다.

`audience` 신호: PG bookshelf/subject 의 `Children`·`Juvenile`, StoryWeaver 레벨, `est_v_level`, 길이. **성인 전용 주제 표지가 있으면 teen·child 요청에서 탈락**(기존 `lit2goInferMaturity` 재사용 검토).

### 5.2 권리 판정 `rightsVerdict(candidate, request.rights)`

출력: `{ us: 'free'|'restricted'|'unknown', kr: …, commercial: bool|null, derivatives: bool|null, attribution: string|null, verdict: 'pass'|'hold'|'reject', reasons: string[] }`

| 경우 | 판정 |
|---|---|
| 공유저작물(PG·SE·Wikisource·LibriVox) + 저자 사망 ≤ 1962 | KR free · US free → pass |
| 공유저작물 + 저자 사망 1963 이후 | KR restricted(사후 70년 미경과) → reject (market 에 KR 포함 시) |
| 공유저작물 + 사망연도 모름 | hold — 에이전트가 S5 에서 확인(Wikidata/Open Library 저자 레코드), 못 찾으면 탈락 |
| 번역서(원작 비영어) | **번역자** 사망연도도 같은 규칙. 번역자 불명 → hold |
| 삽화가 따로 있는 판본 | 본문만 쓰면 무관, 삽화를 쓰면 삽화가도 확인 |
| CC BY / CC0 | pass, `attribution` 필수 기재 |
| CC BY-SA | commercial·derivatives 가능하나 **동일조건 전파** → 기본 hold(요청에서 허용 시 pass) |
| CC BY-NC* | `commercial:true` 면 reject |
| CC *-ND | `derivatives:true` 면 reject |
| 라이선스 표기 없음 | reject |

근거: 한국은 2013-07-01 보호기간 70년 연장이 소급하지 않아 **1962-12-31 이전 사망 저작자**는 만료 유지, 1963 이후 사망자는 사후 70년. 미국은 **1930년 이전 발표작**(2026 기준, 매년 1월 1일 한 해씩 전진)이 공유저작물이고, 1950–60년대 「갱신 누락」 PD 는 한국에 그런 제도가 없으므로 사망연도로만 본다. 연도 경계는 상수가 아니라 `now` 를 주입해 계산한다.

Project Gutenberg 본문은 PG 상표·라이선스 머리말/꼬리말을 떼고 쓴다(기존 ingester 가 떼는지 **확인하고 회귀 테스트를 둔다**).

이 함수는 S2 에서 후보를 거르는 용도다. 발행 차단은 여전히 DB 게이트가 맡으므로, **G4 는 DB 쪽도 보강**해야 닫힌다(§8 P2).

### 5.3 작품 묶기·중복

작품 키 = 정규화한 `제목 + 저자 성`(부제·관사·판 표기 제거). 같은 키의 판본 중 **SE > Gutenberg > Wikisource** 순으로 본문 판본을 고르고, LibriVox 는 오디오 짝으로 붙인다(기존 `librivox-automap`). 기존 `library_books`(archived 포함)·`library_seed_catalog` 의 enqueue 된 행과 키가 겹치면 제외하고 「이미 보유」로 보고한다. 인기 신호는 판본 간 **합치지 않고 최댓값**을 쓴다.

### 5.4 점수

`score = w_pop·pop + w_fit·fit` (rank=popularity → 0.7/0.3, fit → 0.3/0.7, balanced → 0.5/0.5).

- `pop`: 소스 안 백분위(0–1)로 바꿔 비교한다. 신호 — Gutendex `download_count`, LibriVox 조회, StoryWeaver reads/likes, **Open Library 의 ratings·want-to-read 수**(메타데이터 조회만, 본문은 가져오지 않음), 플랫폼 내 읽기 세션(수요가 작으므로 가중 0.1 이하, 표본 미달이면 0).
- `fit`: 장르 일치 강도 · audience 신호 · 수준/길이 범위 일치.
- 동점은 본문 판본 품질(SE 우선) → 오디오 짝 유무 순.

가중·백분위 정의는 `sourcing/score.ts` 한 곳, 주입 가능한 순수 함수 + 고정 픽스처 테스트.

### 5.5 선정 (에이전트)

상위 `count×3` 의 메타데이터·첫 장 일부를 읽고 `count` 권을 고른다. 책마다 남길 것: 왜 이 대상이 좋아할 책인지 한 줄 · 권리 근거(저자·사망연도·라이선스·출처 URL) · 주의할 점(시대적 표현 등) · 탈락시킨 차점작과 사유. 「재미」는 점수가 아니라 여기서 판단하되, **점수 순위를 뒤집었으면 그 사실을 보고에 적는다.**

## 6. 소스 확장 (조사 결과 반영)

| 소스 | 처리 | 비고 |
|---|---|---|
| Global Digital Library | **fetcher 추가(1순위)** | 무인증 공개 API, 책마다 라이선스 필드 |
| Book Dash | fetcher 추가 | 전 권 CC BY 4.0, GitHub 에 HTML/epub |
| Bloom Library | fetcher 추가 | 책마다 라이선스 다름 → CC BY·CC0 만 통과 |
| African Storybook | fetcher 추가(낮음) | CC BY / BY-NC 혼재, `global-asp/asp-source` 마크다운 |
| Let's Read | 보류 | 컬렉션별 NC 혼재, 공개 API 확인 필요 |
| Unglue.it | 발굴 전용 | 현대 작가 CC 책 색인 — 책마다 원 배포처·라이선스 확인 후 `manual` |
| Open Library | **인기 신호·저자 사망연도 조회 전용** | 대출 도서는 본문 사용 금지 |
| HathiTrust | 메타데이터(CC0) 보강 전용 | 대량 본문은 비상업 연구 한정 |
| Faded Page · PG Australia | 제외 | 캐나다/호주 기준이라 책마다 KR·US 재판정 필요 |
| Global Grey | 발굴 전용 | 목록만 참고, 본문은 PG/Wikisource 에서 |

새 소스는 `SeedSource` 유니온·`library_seed_catalog`/`library_books` 의 source CHECK 제약·ingester 가 함께 바뀐다 → 마이그레이션 동반(P2).

## 7. 진입점

- CLI `scripts/lcp/sourcing/request.mjs`
  - `plan --request <json|-> [--out <dir>] [--live]` : S1–S4, 기본 카탈로그 질의(DB 읽기만 · 외부 호출 0), `--live` 는 옛 실시간 수집. `candidates.json` 출력 (재실행 안전)
  - `commit --dir <dir>` : `selection.json` 을 읽어 S6. `--dry-run` 기본, `--commit` 을 줘야 쓴다. 같은 선정 재실행은 변경 0.
  - `status --dir <dir>` : 넣은 책의 LCP 상태
  - fetcher 는 `apps/web/src/lib/library/seed-fetchers` 를 그대로 import 한다(로직 복제 금지). API 라우트 `fetch-seed-batch` 도 같은 upsert 헬퍼를 쓰도록 뽑아낸다.
- 목록 갱신 CLI `scripts/lcp/sourcing/catalog.mjs harvest|enrich|rights|dedupe|report` — Claude Code `/book-catalog <말>`(`.claude/commands/book-catalog.md`) · Codex `.agents/skills/book-catalog/SKILL.md`, 절차는 RUNBOOK 「카탈로그 갱신」.
- Claude Code: `.claude/commands/book-source.md` (`/book-source <말>`) — S0 → plan → S5 → commit → 보고까지의 런북.
- Codex: `.agents/skills/book-source/SKILL.md` — 같은 런북. 두 파일의 공통 본문은 `scripts/lcp/sourcing/RUNBOOK.md` 하나를 가리킨다(규칙을 두 번 쓰지 않는다).
- 도움말: `apps/web/src/lib/admin/help/curation.ts` 의 `drain` 에 절차·재실행 안전 여부 추가.

## 8. 단계

**P1 — 말로 주문해 기존 8개 소스에서 가져오기 (마이그레이션 없음)**
`SourcingRequest` 타입·검증 · `genre-map` · `rightsVerdict` · 작품 키 · `score` · CLI plan/commit/status · RUNBOOK + 슬래시 명령 + Codex 스킬 · 단위 테스트 · 예시 주문 실증.

**P2 — 권리 게이트와 소스 넓히기 (마이그레이션 → SQL 제시 후 적용)**
`lb_compute_kr_safe` 보강(NC/ND 구분, KR 축) 또는 권리 열 추가 — 기존 발행 312권에 미치는 영향부터 **전량 dry-run 으로 잰다**(몇 권이 뒤집히는지 모르고 바꾸지 않는다) · GDL·Book Dash·Bloom fetcher+ingester · Open Library 신호.

**P3 — 관리자 화면**
`/admin/curation` 에 「소싱 요청」 탭: 요청 이력·후보·판정 근거·권리 표지·LCP 상태. 요청 기록 테이블(`library_sourcing_requests`)은 이때 만든다. P1–P2 동안은 작업 폴더의 파일이 기록이다. 화면은 3B 관리자 스킨·도움말 규칙을 따른다.

## 9. 수용 기준 (P1)

1. 예시 주문 「학생들이 좋아하는 판타지 도서 인기순위로 3개」를 `/book-source` 로 넣으면 사용자 추가 입력 없이 S8 보고까지 간다.
2. 고른 3권 모두: 저자 사망 ≤ 1962(근거 URL) · 미국 PD 또는 CC BY/CC0 · 기존 보유와 작품 키 불일치.
3. `plan` 은 DB·외부에 쓰지 않는다. `commit --commit` 재실행 시 신규 0.
4. 권리 판정표(§5.2)의 각 행에 테스트가 있고, 연도 경계는 주입한 `now` 로 검증한다.
5. 소스 하나가 죽어도(타임아웃) 나머지로 진행하고 보고에 적는다.
6. 넣은 3권이 LCP 에서 `published` 또는 `ready` 에 이르는지 `status` 로 확인해 보고한다(실패면 사유).
7. `pnpm turbo run lint typecheck test` 통과 · LIBRARY_PIPELINE·ADMIN_CONSOLE(해당 시)·CHANGELOG·도움말 갱신.

## 10. 구현 세션 지시

1. `AGENTS.md` → `docs/LIBRARY_PIPELINE.md` LCP 절 → 이 문서 순으로 읽는다. §2 의 「현재 상태」를 코드·DB 로 다시 확인하고, 틀린 곳은 이 문서를 먼저 고친다.
2. 작업 위치는 이 저장소(`D:\workspace\Vocaflow-main-serving`, main)다. 같은 창의 Codex 세션이 도서 표지 작업 중이므로 쓰기 전에 `lock.mjs acquire`, 커밋은 `git commit --only <자기 파일>` 로 로컬 main 에만 한다(push·남의 변경 스테이징 금지). 충돌이 잦으면 이 저장소 main 기준 워크트리(`pnpm wt new lcp-sourcing`)로 옮긴다. `.agent-goal.md` 가 이미 다른 작업 것이면 덮지 말고 `.agent-goal.lcp-sourcing.md` 로 둔다.
3. P1 계획을 `.agent-plan.md` 로 쓰고 `node agents/scripts/review.mjs --plan .agent-plan.md` 결과를 붙인 뒤 구현한다.
4. P1 을 끝까지 구현하고 §9 를 전부 실증한다. 예시 주문의 enqueue 는 개발 DB 에 실제로 한다(개발 단계 — 사용자에게 되묻지 않는다).
5. P2 는 **영향 측정과 SQL 초안까지** 진행하고 멈춘다(마이그레이션 적용은 저장소 규칙대로 사용자 확인). P3 는 P1 보고 뒤.
6. 끝나면: 고른 3권과 근거 · §9 항목별 결과 · P2 영향 측정 수치 · 남은 일을 보고한다.
