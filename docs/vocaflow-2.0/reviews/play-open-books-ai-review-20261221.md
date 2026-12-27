# 독립 검토 — Play 방법 정렬(A) · 열리는 책(B) · 2026-12-21

- 기록 종류: **ai_review**(사람 검수 아님) · 검토자 `claude-opus-5-5`(독립 Claude 세션, 대상 커밋 제작에 참여하지 않음)
- 대상: `feat/play-method-admin` `af44456be..2ba1a12cf`(8커밋), merge-base `917173280`. 비교는 `git diff main...HEAD`(세 점). 두 점(`main..HEAD`)은 main 의 뒤 커밋(FlowNextBand 등)을 지운 것처럼 보이므로 쓰지 않았다.
- 방법: 코드 읽기, DB SELECT 만(MCP `execute_sql` · 읽기 전용 스크립트), 원 페이지 공개 조회. 코드·DB·커밋 변경 없음. `.env` 는 열지 않음(`node --env-file` 로만 넘김).
- 정본: `CLAUDE_CODE_PLAY_METHOD_ADMIN_INSTRUCTION.md` 독립 검토 1~5, `CLAUDE_CODE_PLAY_OPEN_BOOKS_INSTRUCTION.md` 독립 검토 1~5, `PLAY_METHOD_ALIGNMENT_DESIGN.md` 끝 「보완 (2026-12-21 재고 실측)」.
- 검토용 임시 스크립트: `C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/indep-review/`(a1.mjs · a1b.mjs · a3.mts · a3b.mjs · b2.mjs · b5.mts)

## 판정 표

| 항목 | 판정 | 근거 | 결함·메모 |
| --- | --- | --- | --- |
| **A1** `word_count`가 본문과 맞는가(무작위 20권) | **PASS** | DB 꾸러미 597/597 에 `word_count` 있음. 고정 시드로 20권을 뽑아 `library_books.illustrations[].alt` 에서 `word_count_basis.excluded` 를 뺀 뒤 별도 셈(공백 나눔 + 글자/숫자 포함 조각)으로 다시 셈(`a1.mjs`): **19권 정확히 일치**, 1권(It's a Ghost! 160 vs 158) 차이. 차이는 말 더듬 `W..wh..who` 를 규칙 pages@1 이 3낱말로 세기 때문이며 규칙대로다. 눈으로 센 책: Fire 21 · Let's Count Legs 36 · It's a Ghost! 160(규칙 기준) 모두 맞음. | 결함 없음. 표본 20권 모두 `excluded` 가 비어 있어 제목·판권 쪽을 빼는 규칙은 이 표본으로 확인되지 않았다. |
| **A2** 열리는 책 조건 넷이 대시보드 숫자에 그대로 쓰였는가 | **PASS** | `band-stock.ts unmet()`: 권리(kids+CC BY) · `narrationComplete`(또렷한 벌 `clearDone === sentences`, 0문장은 불가) · 쓰임(운영 `usageHasUse`, 개발 `usageHasDevUse`) · 관문(운영 = approved+prod, 개발 = approved 또는 dev 발행). `/admin/play` `BandStock.tsx` 는 같은 `loadStockBooks`+`bandStock` 을 쓴다. 스냅샷 `band-stock.latest.json`(597권): **일부만 통과한 책이 열림으로 셈 0** · 낭독 없음인데 셈 0 · 또렷한 벌 전부 23 · 일부 57 · 개발 열림 15. 또렷한 벌 전부인데 안 열린 8권은 모두 usage/gate 로 막힘. DB 에서 `narration_v2` 가 있는 80권 모두 연출표 문장(direction.sentences)이 있어 「모든 문장」 기준이 연출표로 잡힘. | 아래 결함 D1(`narration_sets` 칸)은 대시보드 숫자에는 영향 없음. |
| **A3** 들머리 확인에 가르친 낱말이 섞였는가 · 정답이 화면 값에 실리는가 | **PASS** | `island23-precheck.json`: 58유닛 · `dev_unit_ids` 31 = 두 AI(gpt-6.3-astra 32 · claude-opus-5-5 33) 승인의 **교집합과 정확히 같음**. 31유닛 155문항을 독립 계산(`a3.mts`): 그 유닛까지 누적 newWords·sightWords·practiceWords 와 겹침 **0**, 모양(5문항·보기 3·정답 하나·정답=word) 문제 0. 꾸러미 전체 문자열 토큰까지 넓혀 본 6건(trip·day·shape·check·case·out)은 모두 id·kind·소리 경로 조각이라 가르친 낱말이 아님(`a3b.mjs`). `precheckForScreen` 은 `answer` 를 싣지 않고, listen_pick 은 `word` 도 싣지 않으며, 주소에 보기 낱말이 드러나면 null. 계약 테스트 `contract-v8.test.ts` 가 이를 검사. | 앱 라우트·클라이언트에서 이 JSON 을 쓰는 곳은 아직 없다(검색 0). 실제 화면 경로는 앱 세션 구현 뒤 다시 봐야 한다. |
| **A4** 새 원천 후보의 라이선스 표기가 원문과 일치하는가 | **PASS**(표본 8) | `a5-storyweaver-hold-20261221.json` alternatives 62(ASB 38 · Let's Read 24). 원 페이지를 직접 조회: ASB 10249 · 13623 · 12169 · 20367 → 「Creative Commons: Attribution 4.0」, Let's Read 4권(Flying High · My Best Friend · Neema's Birthday · The Healer) 미리보기 API → `"license":"CC-BY-4.0"`. 저장값 `CC BY 4.0` 과 모두 일치. 파일 머리에 `review: ai_review` · `human_review: false`. | 62권 중 8권만 확인(나머지는 미확인). 130권 가름은 78 hold + 52 해결로 파일에서 재현됨. |
| **A5** 발행된 섬 1~2 코스와 옛 녹음 해시가 그대로인가 | **PASS** | B5 와 같은 근거(아래). | — |
| **B1** 열리는 책마다 또렷한 벌이 모든 문장에 있는가(무작위 10권) | **PASS** | 개발 열림 15권 중 무작위 10권(161650de · 18836498 · 1b061424 · 28385485 · 43af7784 · 6f90c3f1 · b74c2d65 · c677ec7c · d8ddc18e · e4886200). DB 최신 꾸러미(edition_id null)에서 SQL 로 직접 셈: 연출표 문장 수 = 자기 clear 클립(url · 64자리 sha256 · seconds>0) 수, **빠진 문장 0**, refrain_of 로 메운 문장 0(43af7784 는 되풀이 2문장이 자기 클립 보유). `storage.objects`(play-book-audio)에 clear 클립 파일 **10권 모두 전부 있음**, 경로의 sha256 = 기록 sha256. | 결함 **D1**: 계약 판 9 §25 는 「`narration_sets` 칸 없음 = 아직 열리지 않은 낭독」이라 적었는데 DB 최신 꾸러미 597권 중 이 칸이 있는 것은 **0**(열린 15권 포함). 열린 15권은 모두 approved 라 `publish.mjs`(EDITABLE = draft·in_review)가 칸을 쓰지 않는다. 앱이 계약대로 꾸러미 칸을 읽으면 15권 모두 닫힌 것으로 본다. `loadDevOpenBooks()` 는 narration_v2 에서 다시 계산하므로 그 경로로는 문제가 없다. 계약 문구를 「칸이 없으면 narration_v2 로 계산」으로 고치거나 칸을 채우는 경로가 필요하다. |
| **B2** 쓰임 확정이 서로 다른 AI 둘의 기록인가 · 사람 기록이 아닌가 | **PASS** | DB `library_seed_catalog` 에 `ai_agreement` 84행: 모두 `kind=ai_review`, 판정자 `claude-opus-5-5` · `gpt-6.3-astra`(계열 둘), `play_usage.confirmed_by` 0 · 사람 표시 0. 칸 status 는 draft/rejected 그대로(운영 확정 아님). 열린 15권은 모두 `ai_agreement.drafted_at` = 현재 `drafted_at`. 원 답 파일(scratchpad `usage/`, `usage2/`)로 15권 일치 칸을 다시 계산(`b2.mjs`) → plan·DB 와 **15/15 같음**. Codex 실행 로그 머리에 `model: gpt-6.3-astra`(codex-cli 0.169.0) 확인. | 메모: 두 AI 원 답·Codex 로그는 세션 scratchpad 에만 있고 저장소에 없다(`scripts/play/usage/.gitignore`). 출처 증거가 세션과 함께 사라질 수 있다. `family()` 는 `chatgpt` 처럼 `gpt` 앞에 글자가 붙은 이름을 openai 로 묶지 못한다(지금 자료에는 영향 없음). `ai_agreement.drafted_at` 이 없으면 낡은 판정 검사를 건너뛴다. |
| **B3** 섬 1 새 책의 권리 표기가 원문과 맞는가 | **N/A** | 섬 1(level 1) 꾸러미 책 수 DB = **16**(지시 당시 초안 16과 같음). 재고 스냅샷 가 구간 dev 0 · draft 16. 이 가지에서 새 섬 1 책은 들어오지 않았다. | 구간 가 30권 목표는 미달(0 열림). |
| **B4** 운영 관문이 느슨해지지 않았는가 | **PASS** | `git diff main...HEAD`: `guide-pack.ts`(guidePublishGate) · `release-marker.ts` · `book-shelf-server.ts` 변경 0줄. `storyweaver-usage.ts` 는 함수 더하기만 하며 `usageHasUse` 는 그대로다. `usageHasDevUse` 를 부르는 곳은 `band-stock.ts`(env='dev' 분기)와 `dev-release-server.ts` 뿐이다. `devReleaseGate` 는 사유를 **더하기만** 한다(`dev.narration.clear_all` · `dev.usage.unjudged`). 테스트는 guidePublishGate 가 새 입력을 무시함을 확인한다. 재고의 운영 줄은 approved+release prod+사용자 확정 쓰임을 요구한다. | 메모 **D2**: 해시 제외 칸(`word_count` · `word_count_basis` · `series` · `narration_sets`)이 세 곳에 따로 적혀 있다(`book-bundle.ts`, `publish.mjs` 각 4개 · `word-count/apply.mjs` 3개로 `narration_sets` 빠짐). 지금은 apply.mjs 가 해시 불일치 시 건너뛰므로 안전 쪽으로 실패하지만 어긋날 위험이 있다. 이 칸들은 승인 뒤 다시 검수 없이 바뀔 수 있다(설계상 의도, 내용 칸 아님). |
| **B5** 발행된 섬 1~2 코스·옛 녹음 해시가 그대로인가 | **PASS** | (1) `git diff main...HEAD -- scripts/kids/letter-island apps/web/src/lib/play-content apps/web/public/kids`: 변경은 `storyweaver-usage.ts`(코드) 하나뿐이다. 코스 꾸러미·`voice-g1.json`·미디어는 0. (2) approved 꾸러미 **19개**를 `bundleSha256`(BUNDLE_HASH_EXCLUDED_KEYS 적용)으로 다시 계산(`b5.mts`) → 저장된 `elements_sha256` 과 **19/19 일치**. review_note 의 해시가 있는 18개는 모두 그 해시로 시작하고, b0cfe86a 는 노트에 해시가 없다. 옛 계산법(제외 없음)으로는 19개 모두 불일치한다. 승인 뒤 `word_count`·`series` 가 elements 에 더해졌고, 해시 결속은 제외 규칙으로 유지된다. (3) B1 의 10권 clear 클립은 경로 sha256 = 기록 sha256. | 메모: worktree 에 커밋 안 된 새 파일 `apps/web/public/kids/media/narr/b1/page-0{1,2}-clear.wav` 2개가 있다(기존 파일을 덮지 않음). 범위 밖이지만 알린다: `Vocaflow-main-serving` 작업 트리에 이 가지와 무관한 미커밋 변경이 있다(`voice-g1.json` +1372줄, `letter-island-release.bundle.json` · `review-request.json` 각 1줄). 이 검토의 판정 대상은 아니며, 주인 확인이 필요하다. |

## 결함·후속 요약

1. **D1(중간)**: 계약 판 9 §25 의 `narration_sets` 칸이 DB 꾸러미에 하나도 없다(0/597). 열린 15권도 없다. approved 꾸러미는 낭독 게시 경로가 고치지 않으므로 칸이 생기지 않는다. 앱이 계약 문구대로 칸을 읽으면 열린 책이 0으로 보인다. 계약 문구를 고치거나(칸 없으면 narration_v2 계산·`loadDevOpenBooks` 를 정본으로) 칸을 채울 경로가 필요하다.
2. **D2(낮음)**: 해시 제외 칸 목록이 세 곳에 중복되어 있고, `word-count/apply.mjs` 에는 `narration_sets` 가 빠졌다.
3. **D3(낮음)**: `publish.mjs` 의 `narration_sets` 계산은 클립의 sha256 만 보지만, `narrationStateOf` 는 url·64자리 sha256·seconds>0 을 모두 본다. 기준이 다르다.
4. **D4(낮음)**: 쓰임 두 AI 판정의 원 답·Codex 로그가 저장소 밖(세션 scratchpad)에만 있다.
5. 메모: 가지가 main 뒤 커밋을 품지 않아 두 점 diff 가 main 의 새 기능을 지우는 것처럼 보인다. 통합 때 3-way 병합이 되는지 확인해야 한다.

## 확인하지 않은 것

- A1: 표본이 제목·판권 쪽 제외 규칙을 거치지 않았다(표본 20권 모두 제외 쪽 0).
- A4: 대체 후보 62권 중 54권, 「공개 판으로 받을 수 있음」 6권의 GDL·Let's Read 미러 문구.
- A3: 소리 규칙(IPA) 맞음과 보기 헷갈림의 질은 판정하지 않았다(지시의 검토 항목이 아님).
- 실제 앱 화면·브라우저 경로(들머리 확인 화면, 개발 열림 목록 소비)는 아직 없다.
