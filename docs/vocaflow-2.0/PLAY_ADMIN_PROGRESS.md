# everyEn Play — 어드민 세션 진행 기록

**2026-12-24 오늘 열린 책 27권 더함(개발 · 누계 읽어 줄 책 56) — 섬 1 유닛 1~5 다섯 편 모두 열림(처음 코스 1→2 · 2→6 · 3→11 · 4→16 · 5→21) · 낭독 요청 92 → publish 꾸러미 27 · 관문 통과 27/79(유닛 맞춤 15 · 구간 가 2 · 섬 2 유닛 맞춤 10) · 개발 발행 27 · 클립 점검 92/92 · course-baseline 같음 · 섬 2·3 남은 47편은 12-25~12-31 어림** (12-23: 29권 · 10차)

### 25차(2026-12-25 저녁)

- **25차-2 17:25 결과**(하루 예약이 실수로 지워져 17:25에 손으로 돌림 · 로그 `reviews/r25/voice-run-20261225.log`): 요청 **92(생산 70 · 고침 20 · 시험 2)** · 받아 적기 268 · 만든 942초 · **통과 조각 204 · 실패 조각 42** · 남은 요청 501.
  - **publish**(`cli.mjs publish --set clear --books reviews/r25/publish-books-25.txt` · 오늘 통과 조각이 있는 책 18): dry-run 올릴 쪽 113 · 빠진 쪽 41(page_sentence_mismatch 40 · Can We Count Our Cats? p05s2 clip_failed 1) → `VOICE_PUBLISH_APPROVED=1 … --commit` 첫 번째는 7권 쓰고 52a30c16 쪽 1 올리기에서 `fetch failed`(망 끊김) → 같은 명령 다시(재실행 안전 · 앞 7권 변화 없음) 11권 → **꾸러미 18 씀**. `--index`(voice-g1.json)는 돌리지 않음(다른 세션의 미커밋 파일). 로그 `publish-dryrun-25.log` · `publish-commit-25.log` · `publish-commit-25b.log`.
  - **전수 판정**(`narration-audit.mts --books publish-books-25.txt` · AUDIT_MODEL `gemini-3.5-flash` · 응답 **`gemini-3.6-flash`** 18/18 · 러너 아님): 81호출 · 통과 17 · 막힘 1(How Many? p01s1/story `download_fail` — 받아 적기 빈 값, 들은 어긋남 아님) → `--bundle b0290d59… --force` 다시 들어 24/24 통과(23호출) → **18/18 통과 · 뜻 어긋남 0 · 429 0** · requeue 없음. 로그 `audit-25.log` · `audit-25-recheck-howmany.log` · 기록 `audit-records/` 18개.
  - **관문 개발 발행**(`read-aloud-release-r6.mts --only publish-books-25.txt`): 첫 계획은 카탈로그 읽기 실패(망)로 멈춤 → 다시 · 후보 16(How Many? · Can We Count Our Cats? 는 이미 dev 라 후보 아님 · 새 sha 판정 통과) · 통과 13 · 걸림 narration.clear_all 3(My Aunt and Her Album · The Queen and the Fox · The Man and the Map) · **계획 sha `47a2095ba4bd7471b20dd9135fd274004097636551c0da993e3d4ba6727d10c2`** → `--commit --confirm-sha` → **개발 발행 13**(모두 섬 2·3 유닛 맞춤 자체 이야기 · DB 다시 읽어 13/13 release dev): The Elephant and Me(다시 엶) · Sell, Sell, Sell! · The Lion and the Letter · Come and Kick! · Can I Choose My Lunch? · Show Me a Ship! · Morning! Can You Sing? · The Girl and the Gold · Is It My Hobby? · Uncle and the Puppy · Jump at the Zoo · The Robot and the Soup · The Kid Can Win. 계획 `release-plan-25.json` · 로그 `release-plan-25.log` · `release-commit-25.log`.
  - **내린 네 권은 그대로 닫힘**: 오늘 run 에서 네 권 요청은 하나도 보내지 않음. 뜻 고침 7요청(priority 0)이 책 끝내기 차례(book-order.json · 차례 sha `99a69c22fb2e`)에서 맨 뒤 쪽이라 남은 501 가운데 Gappu p08s1 **#406** · p08s2 #407 · p10s2 #408 · Cube Cat p14s5(clear) **#431** · p04s1(story) #476 · Ammachi p03s4(story) **#481** · Angry Akku p13s6(story) **#486**. priority 0 은 같은 차례 안에서만 앞선다 — 하루 90 이면 약 5~6일 뒤. 앞당기려면 book-order 차례를 바꾸는 결정이 필요(이번에 바꾸지 않음).

- **25차-3 섬 2·3 낭독 진행표 다시 냄**(`scripts/play/open-books/reviews/r25/narration-progress-isl23.md` · 숫자 `.json` · 도구 `.mts` · 읽기만): 사진 = 12-25 17:00 run **전**(queue·ledger 15:03 판 사본 · `days` 에 12-25 없음). 관문(`devGateFor` + R14 기록) 통과·개발 열림 **섬 2 18/30 · 섬 3 2/27**(이야기 없음 3유닛 따로). 남은 37편은 모두 대화형 대기(배치 길·blocked·대기열 밖 0) · 섬 2 요청은 차례 #17~#53(앞 16요청). **섬 2 30편 모두 통과 어림: 실측(생산 0.853 · 고침 0.545 · 12-22~24 verdicts) 중앙 12-27 · 90% 12-29 / 가장 좋음 12-25 / 나쁨 중앙 12-29 · 90% 12-31**(섬 3: 실측 12-30~12-31). 같은 날 저녁 publish → 판정 → 발행이 된다고 본 날 · 새로 앞 차례에 넣는 요청·run 거르는 날은 넣지 않음.

## 23차 들머리(2026-12-25 저녁) — 지난 승인 셋 상태 확인

| 승인 · 결정 | 상태 | 근거 |
|---|---|---|
| 뜻이 바뀐 세 권 내리기(묶음 sha `f5cef8ef…`) | **적용됨** | 책별 sha 확인 뒤 `dev-unrelease.mts --commit`: Angry Akku → `ebeebe58…` · Gappu Can't Dance → `cfd0dd4a…` · Cube Cat, Cone Cat → `02cc9b69…`(셋 다 status draft · 개발 키 뺌). 걸린 6문장을 고침 길 맨 앞에 다시 넣고 다시 읽어 확인함(Gappu p11s7은 p08s1과 같은 글이라 같은 클립을 씀). 다시 올리기는 17시 낭독 뒤 새 관문으로 |
| 뜻 관문(GATE_PROPOSAL_meaning) 적용 | **적용됨(코드)** | 계약 판 16(PLAY_CONTRACT_HANDOFF §40~42) · `narration-audit.ts` · 도구 `narration-audit.mts` · `devGateFor` 연결 · 시험 66/66(커밋 `feaf1e805`). 판정 기본 모델은 `gemini-pro-latest`. `gemini-3.7-flash` 요청은 실제로 러너 `gemini-3.8-flash`가 응답해, 관문이 응답 모델(`served_models`)까지 본다. 21차 전수 듣기 85권 중 72권이 그 경우라 독립 판정이 아니었다 → 82권을 `gemini-3.5-flash`(응답 `gemini-3.6-flash`)로 다시 듣는 중(`reviews/r22/audit/run-35.log`) |
| 배치 길 정리를 줄인 범위로 적용(sha `028aae20…`) | **적용됨** | 대화형 판정 127권. 다시 넣은 것은 개발 열린 책 11권의 120문장(약 14요청)뿐이고, 나머지 115권 클립 1,357은 옆칸에 두고 다시 넣지 않음(`book_lanes.scope = aside_only_22`). 섬 2·3 유닛 맞춤 이야기는 처음부터 대화형이라 해당 없음. 대화형 대기는 505요청 ÷ 하루 90 → 전부 끝은 약 12-31(개발 열린 책 84요청이 먼저 돌지는 순서에 달림) · `reviews/r22/lanes/` |

- 남은 위험: 이 세션의 임시 폴더가 14:03에 통째로 지워졌다(r18·r20·r21). 주요 산출물은 admin에 옮겨 두어 남아 있다. names 쓰기는 `premeet.names` 키를 빼면 되돌아가고(원래 없음 · `reviews/r20/premeet-names-plan.json`), 개발 발행은 내리기로 되돌아간다. 앞으로 산출물은 admin `reviews/`에 바로 쓴다.

### 23차 진행(2026-12-25 저녁)

- **개발 열린 82권 다시 듣기(새 관문 도구 `narration-audit.mts`)**: `AUDIT_MODEL=gemini-3.5-flash`(응답 `gemini-3.6-flash` · 러너 아님) · 284호출 · 판정 기록 82개(`audit-records/`) · **통과 81 · 막힘 1**. 오늘 pro는 429로 못 씀.
  - How Do You Eat? p05s1: 첫 판정에서 받아 적기가 비어 막힘 → 다시 들으니 「How do you eat, Earthworm?」 → `--force`로 다시 판정해 통과(`reviews/r23/audit/recheck-2.log`).
  - **Ammachi's Amazing Machines** story p03s4 「said Ammachi.」(0.97초) → 두 번 모두 「Seramachi」(뜻 가르기상 다른 문장 · 이름만 어긋남일 수도 있음) → 문장을 고침 길 맨 앞에 다시 넣음(`493189367b99f59f` · 다시 읽어 확인). **내리기 계획(쓰기 멈춤)**: `dev-unrelease.mts --bundle 97ed006c-bc06-4f10-bb5a-eb5a2c562be4 --commit --confirm-sha 4ac13dd60221f30256af3dd3f3e9a12ed3aa09c44804399308424e53cde6ad35`.
- **23차-2 낭독 표**(`reviews/r23/narration-progress-isl23.md`): 안 열린 섬 2 12편 · 섬 3 25편(이야기 없음 3유닛 따로). 12-24 배치 길로 묶여 고침이 건너뛰어지던 24편을 22차 결정 범위로 대화형으로 옮김(sha `4140b618…` · 배치 클립 301 옆칸 · 301문장 다시 넣음). 옮긴 뒤 어림으로는 12-25~12-27 run 안에 끝(그 뒤 판정·관문·발행이 따로).
- **23차-3 섬 3 사전**(`reviews/r23/isl3dict/` · 쓰기 멈춤): Gemini 못 본 50낱말 판정(`gemini-3.5-flash` → 응답 `gemini-3.6-flash`) 50/50 OK → 두 AI 모두 OK **235낱말**. 마이그레이션 sha `188ff54b21e9069058243e46b89b04a6f1bc824f176779af57750e70bbbf72ba`(층 2→0 193 · 새 행 42 · kid_safe NULL→true 101) · 되돌리기 sha `d18256795ad0d03e914a442ef216994a50e0567cc5bf68360ca53cea08fd811f`(새 행 42 DELETE → 따로 명시 승인). 다시 볼 것: knife · hate · hunt · kind(앱 뜻 「친절한」 ↔ 사전 첫 뜻 「종류」).
- **23차-4 구간 가 권리 표기**(`reviews/r23/band-ga-rights-fix.md`): Dog's Day → GDL EPUB로 지은이·그린이 Sunando C 확인 → 고침안. I Like → 원 출처 값 자체가 `/#` → 「originally published at」 구절만 빼는 고침안. Day with my doll(33035) · We Play to Learn(9765) → 원 출처(africanstorybook.org)에 닿지 못해 **후보에서 뺌**. DB 고침(`curation_metadata.publication_attribution`·`attribution`)은 SQL·sha·승인 뒤.

### 23차 승인 적용(2026-12-25 저녁 · 사용자 「승인」)

- **Ammachi's Amazing Machines 내림**: `dev-unrelease.mts --bundle 97ed006c-… --commit --confirm-sha 4ac13dd6…` → done · 꾸러미 draft · release dev 표시 빠짐(`prod` = dev 아님, 운영 열림 아님) · 새 sha `6944a7da…`. 고친 문장(p03s4)이 오면 새 관문으로 다시 연다.
- **섬 3 사전 235낱말 적용**: MCP `apply_migration`(`play_phonics_island_words`, SQL sha256 `188ff54b21e9069058243e46b89b04a6f1bc824f176779af57750e70bbbf72ba`) 성공 · 뒤 검증 층2→0 **193** · kid_core 넣기 **42** · 표본 6낱말 관문 통과 6. 파일 `supabase/migrations/20261225150000_*`(되돌리기는 42행 DELETE 포함 — 별도 승인).
- **구간 가 권리 표기**: #13 Day with my doll(33035) · #17 We Play to Learn(9765) 후보에서 뺌(확정 문서 15권). Dog's Day · I Like DB 고침 SQL `reviews/r23/rights-sql/20261225160000_*.sql` sha256 `183e5a9a3b2322367bffedab2a7862d4f55bf949f4a7ce4e2a3ee1964be32089` · 되돌리기 `064f3244…`(삭제 없음) — **적용 승인 대기(SQL 처음 냄)**.

## 열리는 책 22차(2026-12-25 저녁) — 섬 3 보류 3편 마지막 고침 · 두 AI 판정 · 설계 예외

- **사용자 결정 22차-2**: 21차 Codex 가 짚은 문장만 한 번 더 고친다 · 판정은 글쓴이(Claude)와 다른 두 모델(Codex · Gemini)만 · 둘 다 통과해야 들어감 · 하나라도 fail 이면 그 유닛은 이야기 없이 두고 설계 예외로 적는다. DB·꾸러미 쓰기 없음.
- **고친 문장**(단정 → 생각·바람 말, `reviews/r22/isl3/stories-isl3-r22.json` sha `53bd5770…93f7`): 3-3 1쪽 'The weather is hot.' → 'I think the weather is hot.' · 3-21 1쪽 'My old soccer ball!' → 'I think my soccer ball is old.' · 7쪽 'Kick the ball low!' → 'I want to kick the ball low!' · 3-23 2쪽 'My house is in the town.' → 'I think my house is in the town.'. 검사기 3/3 OK(파닉스 65.7 · 89.5 · 52.6% · 혼자 읽기★ 3-3·3-21 · premeet 0·0·2) — `check-isl3-r22.txt`.
- **판정**(같은 기준 `judge-prompt-r22.md` · 그림 17장 첨부 · 글쓴이 근거 뺌): Codex `gpt-6.3-astra`(codex-cli 0.169.0) **0/3** · Gemini `gemini-3.7-flash` 요청(REST 응답 modelVersion `gemini-3.8-flash`) **3/3**. 두 모델 동시 통과 0 → 셋 모두 보류.

### 설계 예외 — 이야기 없는 섬 3 유닛(22차 확정)

R5(유닛마다 한 편 · 두 AI 통과)의 예외. 아래 세 유닛은 유닛 맞춤 이야기 **없이** 둔다(선택표·DB 넣지 않음). 다시 쓰려면 새 사용자 결정이 먼저다(22차가 마지막 고침 회차).

| 유닛 | 편 | Codex(gpt-6.3-astra) | Gemini(gemini-3.7-flash) | 예외 까닭 |
|---|---|---|---|---|
| 섬3-3 th `i3-l11-u3` | Think, Think! The Weather Can Change | fail — 1쪽 'I think the weather is hot.' 해 그림만으로 더운 날씨인지 확인 불가 · 5쪽 'The weather is cold.' 도 기온을 직접 보이지 않음 | pass | 유닛 낱말 weather 의 성질(덥다·춥다)을 섬 1~2 카드(해·눈)로는 보일 수 없음 — 섬 3 그림이 생기기 전엔 그림 맞춤이 어렵다 |
| 섬3-21 긴 o `i3-l14-u3` | Go, Go to the Park | fail — 1쪽 'I think my soccer ball is old.' 공이 낡았다는 것·화자 소유를 그림으로 확인 불가 (7쪽 고친 문장은 지적 없음) | pass | 유닛 낱말 old 를 보일 낡은 사물 카드가 없음 |
| 섬3-23 ou·ow `i3-l14-u5` | A Flower in the Town | fail — 2쪽 'I think my house is in the town.' 집 한 채뿐이라 화자의 집인지·동네 안인지 확인 불가 | pass | 유닛 낱말 town 을 보일 동네 카드가 없음 |

- 공통: Codex 는 생각 말(I think)로 감싸도 속 내용(성질·위치)이 그림에 보여야 한다고 판정했다. 섬 3 낱말 그림이 들어오면(그림 칸 추가) 그때 다시 쓸 후보다 — 자동으로 다시 열지 않는다.
- 기록: `scripts/play/open-books/reviews/r22/isl3/` — `stories-isl3-r22.json` · `check-isl3-r22.txt` · `judge-prompt-r22.md` · `review-codex-r22.json` · `review-gemini-r22.json`(ai_review · 모델·actor·sha·판정·까닭) · `codex-r22-run.log`.

## 열리는 책 21차(2026-12-25 오후) — Elephant 내림 · 전수 듣기 · 이름 5권 · 섬 3 다시 쓰기 · 섬 3 사전 계획 · 배치 다 거둠

- **적용(승인)**: The Elephant and Me 개발 발행 내림(계획 sha `f85615df…`) → 새 sha `02eb55e4…`(status draft 그대로 · 운영에 안 열림). p07s1 한 문장은 고침 길 맨 앞(`c68e8be296c96351` · 승인)으로 넣었다. 앞선 넣기가 대기열·장부에서 사라져 13:3x에 다시 넣고 다시 읽어 확인했다(원인 아래).
- **premeet.names 5권 적용(승인 · sha `08b391f5…` · 백업 5행)**: 앞뒤 다리 판정은 5/5 같음. 고르기는 영향 없음(`readAloudChoice`는 premeet.words만 씀). 아는 낱말 비율 +1~5점 → 되돌릴 것 없음. 이름 없는 76권 중 71권은 정말 이름이 없고, 5권은 규칙이 놓쳤다(사전에 있는 낱말이 이름으로 쓰임: Mr Sloth · Pula · Pip ×3, Pip Snack은 제목에만 있어 못 더함) — `reviews/r21/names/`.
- **전수 듣기(쓰기 0 · `reviews/r21/audit/`)**: 개발 열린 책 중 문장 낭독이 있는 85권 전부(표본 아님). clear 958클립 + story 82클립을 러너와 다른 모델로 받아 적음(앞 13권 gemini-pro-latest, 나머지 gemini-3.7-flash — pro 두 이름 모두 오늘 한도 429).
  - 읽어 줄 책 73권: **732/732 일치**.
  - 뜻이 바뀐 어긋남: 부정어 0 · 수 1 · 다른 문장 7 → **3권**. Gappu Can't Dance(clear 4: 이웃 문장으로 밀림) · Cube Cat, Cone Cat(clear 「PYRAMID 5.」→「Cube」, story 「RHOMBUS kite」→「square board」) · Angry Akku(story p13s6 다른 문장).
  - 이름만 어긋남 1(Hugs in the City story p02s1 「Ben」 빠짐) → 기록만.
  - **내리기 계획(쓰기 멈춤)** `unrelease-plan-21.json` 묶음 sha `f5cef8efe3d2fec004754e6c98a4807bc3f29cc36ed3f3ab4319bbbd16a79aa0`. 책별 sha: Angry Akku `92a9710d…` · Gappu `63abe238…` · Cube Cat `728e270a…` → `dev-unrelease.mts --bundle <id> --commit --confirm-sha <책별 sha>`.
  - no_clip(clear 195 · story 326)은 읽어 줄 책이 아닌 12권의 낭독 범위 빈칸이다. 제품이 `narrationMissing`/`clearMissing`으로 표시하고 섬 1~2 듣기에서 뺀다(계약 §12) → 내리기 사유에서 뺌.
  - **관문 제안** `GATE_PROPOSAL_meaning.md`: 다른 모델 · 전수 · 같은 clips sha · 뜻 바뀐 어긋남 0인 판정 기록을 관문 입력으로(적용 안 함).
- **배치**: 새 제출 없음. 거두기 61회로 **남은 요청 0**. 책 길 판정 `batch-lanes` 계획만 → 대화형으로 옮길 책 다수(섞임 책 포함) · 옆으로 옮길 클립 1,357 · 다시 넣을 문장 1,357, 계획 sha `082faeb3…` (`lanes-plan-21.json`). 적용하면 대화형 몫으로 며칠 분량이라 쓰기 전 결정이 필요하다. 묶음 상한 9문장(메인 `65cda4446`) · 받아 적은 토막으로 자르기(`e0a9f75fd`).
- **대기열 덮어쓰기 원인과 고침(메인)**: `readJsonFile`이 어떤 오류에든 fallback을 돌려줬고, 장부 fallback은 잠금 전에 읽은 옛 장부였다. Windows에서 막 rename된 큰 파일을 읽다 실패하면 옛 값으로 덮을 수 있었다. 이제 파일이 없을 때만 fallback을 쓰고, 그 밖에는 다시 읽다 멈춘다. requeue는 쓴 뒤 다시 읽어 확인한다. 시험 164/164. 정확히 어느 run이 덮었는지는 잠금 순서로는 확정하지 못함.
- **섬 3 보류 3편 다시 쓰기**(3-3 · 3-21 · 3-23, 3-23은 premeet birthday·for 사용): 검사 스크립트는 3/3 통과. Codex(실제 실행) 판정 0/3 — 각각 그림에 없는 내용을 단정하는 한 문장('The weather is hot.' · 'old'/'Kick the ball low!' · 'My house is in the town.'). Claude 판정은 쓴 쪽과 같은 에이전트라 독립이 아님. 계속 보류 — `reviews/r21/isl3-rewrite/`.
- **섬 3 사전(계획만 · 쓰기 멈춤)**: 두 AI 모두 OK 185낱말(level 2→0 154 · 새로 넣음 31 · kid_safe NULL→true 84) — `20261225150000_play_phonics_island_words.sql` sha `38c8b2e1…`. 되돌리기 sha `3e2b40bd…`는 새로 넣은 31행을 DELETE하므로 따로 명시 승인이 필요하다. 자주 쓰는 낱말 `…150100` 44낱말 sha `397c072b…`(18낱말은 shared_dictionary 행 없음). Gemini 2청크(02·05)는 429로 판정이 없어 50낱말이 빠짐 → 17시 이후 다시. 소리 범위: 자주 쓰는 100 포함 667클립 · 재사용 뒤 30요청(9문장 상한) — `reviews/r21/isl3dict/`.

## 열리는 책 20차(2026-12-25 낮) — 낭독 12권 적용 · 개발 발행 11 · 배치 원인 · R3 · 섬 3 준비 · 이야기 없는 유닛

- **적용(승인 · 계획 sha `4c0b5f9d…`)**: `cli.mjs publish --set clear --books <12> --commit` → 꾸러미 씀 12(앞 백업 12행). 관문 개발 발행은 유닛 맞춤·구간 가·나만 — 12권 중 Alidu's family visits the zoo(r17 `band:'da'`)는 뺌 → `read-aloud-release-r6.mts --only`(새 거름 · 커밋 `7c4a4590e`) 후보 11 · 통과 11 · 계획 sha `0cb11cfc…` → **개발 발행 11**(섬 2 유닛 맞춤 8 · 섬 3 유닛 맞춤 2 · 자체 The Elephant and Me 1 · 앞 백업 11행) · `reviews/r20/release-plan-20.json`.
- **문장 클립 점검** 표본 8권 132문장(sha256(`r20-audit:`+bookId) 차례): 바이트 sha 132/132 · flash·pro 받아 적기 글 일치 **131/132**. 걸린 것 = The Elephant and Me p07s1 「He can sleep.」 → 두 모델 모두 「He can't sleep.」(뜻 뒤집힘). 자동 고른 pro 이름이 404 라 `AUDIT_MODEL=gemini-pro-latest`. **내리기 계획(쓰기 멈춤)** `reviews/r20/unrelease-elephant-plan.json` 계획 sha `f85615df…` — setDevRelease unrelease(elements_sha256 조건) → p07s1 한 문장 고침 → publish → 관문 → 다시 발행.
- **course-baseline --check**(`course-baseline-20261225.json`): 녹음 1,208 견줌 · 더함 0 · **같음**.
- **배치 길(새 제출 없음)**: 34작업 중 24 끝 · 아직 걷지 않은 요청 183(걷기 루프 12개씩 진행 중 · 받아 적기 때문에 약 4시간) — 책 길 판정은 다 걷은 뒤 `batch-lanes` 다시. 걷은 첫 통과 **2,454/3,711 = 66.1%**(대화형 기준 91.5%).
  - 원인(`reviews/r20/cause-30.json` · 30 표본 sha256(`r20-cause:`+조각) / 전체 1,257): **이웃 문장 붙음 16 / 605(48%)** · 받아 적은 글 다름 7 / 375 · 빠르기·높낮이 흔들림 7 / 277. 붙음 591/605 가 9~15문장 요청.
  - 고칠 수 있는 것(문장마다 한 요청 · 쉼 표시): 붙음(자르기 경계) 전부 · 같은 요청 안 견줌인 drift_*(한 문장 요청이면 없어짐). 상한 어림: 붙음 없앰 82% · drift 까지 약 85% → 여전히 90% 관문 아래.
  - 못 고치는 것(생성 쪽으로): 이름·숫자 표기 140(Ratshipi→Rachipi · 10 o'clock→10:00 = 검증 names·say_as 몫) · 문턱 근처 빠르기(0.24~0.25s/낱말) · 말 빠짐/더함 235 중 일부.
  - **대화형 날 다시 어림**: book-order `share_lanes:true` 라 생산·고침 한 줄 90/일(status 의 「예상 끝 01-08」은 고침 20/일로 따로 세어 늦게 나옴). 대기 353(생산 62 · 고침 291) + 걷을 배치에서 올 고침 약 86, 날마다 새 고침 비율 실측 0.27~0.44(평균 0.37) → **약 8일 · 12-30~01-02**.
- **R3**(`reviews/r20/premeet-names-plan.json` · `premeet-pages-check.json`): 쪽 글(`page_words`)을 넘기면 실패 **49/712** — 모두 page_words 없는 꾸러미(개발 열림 0). 개발 열림 읽어 줄 책은 63 이 아니라 **90** · names 빈 86 → 계획 **5행**(Ammachi's Amazing Machines · How Do You Eat? · Can We Count Our Cats? · Angry Akku · Hugs in the City) · 뺌 81(이름 못 찾음 76 · premeet 없음 5) · **계획 sha `08b391f5…`**(쓰기 멈춤). 기존 `names: []` 를 바꾸는 것 · 되돌리기 = `[]` 로(새 sha 조건). 위험: 넣을 이름 5권 모두 premeet.met 에도 있어 bridge 셈이 줄 수 있음(다시 계산 안 함).
- **섬 3 준비(대기열 넣지 않음)** `reviews/r20/isl3-audio-scope.json` · `isl3-dict-criteria.json` · `REVIEW_REQUEST_isl3_readiness.md`: `phonicsIslandAudioManifest` 클립 567(낱말 251 · 퀴즈 150 · 책 쪽 133 · 문장 29 · 한국어 안내 4) → 요청 29(재사용 빼면 21) · 범위 sha 클립 `d03dcf90…` / 조각 `7676cc4b…`(목소리 대응은 가정). 한국어 안내 4는 대기열이 막음(섬 2 는 로컬 SAPI). 자주 쓰는 낱말 100 을 넣으면 sha 가 바뀜 → 음성 전에 순서 결정. 사전: 섬 2 관문(kid_v_level 0 · kid_safe true)으로 **통과 2/251**(층 2 125 · 층 2+kid_safe NULL 74 · kid_core 없음+NULL 36 · kid_core 없음 14). 제안(확정 아님): 섬 1·2 와 같은 관문 · `20261213150000` 방식 층 2→0 199 · 새로 50 · kid_safe NULL→true 110(두 AI 판정분만 · DB 승인 필요) · 품사 x 118 따로 표시. 독립 검수 요청서는 보내지 않음.
- **이야기 없는 유닛 7**: 섬 2 U7 The King and the Camp · U8 The Elephant and Me(둘 다 개발 열림) · U16 The Lion and the Letter · U29 Sell, Sell, Sell!(책·꾸러미 있음 · 낭독 대기) — 다시 쓴 판이 들어갔다(`reviews/r12/unit-fit2-held-rewrite-*`). 섬 3 3-3 Think, Think! A Thing!(Claude fail snow coat) · 3-21 Go, Go to the Park(Codex fail) · 3-23 I Like the Town(Claude fail 나열) — `reviews/r13/unit-fit3-held-r13.json` 「13차가 마지막」 규칙으로 보류 · 낱말 12·9·6개로 적고 추상적. 한 줄 고쳐 다시 판정하려면 그 규칙을 바꿀 사용자 결정이 먼저.

## 열리는 책 19차(2026-12-25) — 설계 점검 · 낭독 배치 길 · 그림 받기 Claude + Gemini

### 설계 점검(PLAY_METHOD_ALIGNMENT_DESIGN 보완 10.6 · 어드민 몫 · 근거 못 대면 어긋남)

- **R3**(이름 = 아는 낱말 · 미리 만나기) — 자리: `read-aloud-words.ts` listenReadChoice(names) · `band-stock-server.ts:35` · 규칙 `scripts/play/open-books/names-listen.mts:438-466` · 목록 `data/names-v14.json` · 근거: `listen-read-v14/v15.test.ts` · 계약 §33~35 · DB listen_read 59 중 premeet.names 41 · 어긋남: ① 개발 열림 읽어 줄 책 63 중 premeet.names 3 ② §33 규칙이 스크립트에만(lib·시험 없음) ③ lib `capitalizedNameWords`(premeet-split.ts:84)가 §33 과 다름(… 뒤·모두 대문자·대시) ④ checkPremeetSplit 에 「이름이 쪽 글에 있음」 검사 없음 · 처리: ②③④ 이번 · ① 넘김(DB 쓰기·개발 발행 다시 = 승인).
- **R5**(유닛 맞춤 이야기 · 유닛마다 한 편 · 두 AI · 처음 코스 = 그 유닛) — 자리: `scripts/play/own-stories/unit-fit-check*.mts` checkStory · `decide-unit-fit.mts` · 근거: 고정본 unit-fit-passed-20261223(섬 1 31/31) · unit-fit2(섬 2 26) · unit-fit3(+r13, 섬 3 27) · 판정 기록 reviews/r8 · 어긋남: ① 섬 2 4유닛(U7·U8·U16·U29)·섬 3 3유닛(3-3·3-21·3-23) 이야기 없음 ② 낱말 더하지 않는 유닛은 앞 유닛 처음 코스 허용(`unit-fit-check.mts:64`) — 문서에 예외 없음 ③ 두 AI 통과 규칙 자동 시험 없음 ④ 다른 worktree import · scratchpad 기본 경로 · 처리: ②(기록·설계 문구는 제안)·③ 이번 · ①④ 넘김.
- **R6**(관문 셋) — 자리: `open-book-gate.ts:136` readAloudGate(일곱 조건) · `:170` walkGate · `dev-release-server.ts:42`(이끎은 read_aloud + guide) · 근거: `open-book-gate.test.ts`(일곱 조건 각각 막음 · 다른 모델 계열 둘) · `dev-release.test.ts` · DB dev_gates read_aloud 63 · picture_walk 12 · 어긋남: 없음.
- **R7**(낭독: 또렷한 벌 모든 문장 · 검증 통과만 · 배치면 한 책 한 길 · 10%p) — 자리: `open-book-gate.ts:148-150` · `band-stock.ts:206` narrationStateOf · main `verify.mjs` judgeSegment·neighbourBleed · `publish.mjs:81,164` · main `batch.mjs` bookLane·laneDecisions(margin 0.1) · 근거: main `neighbour-bleed`·`publish-v2`·`batch.test.mjs` · `reviews/r15/clip-audit-out.json` · 어긋남: 관문은 클립 유무·sha·글만 보고 판정 통과(verdict)는 publish 가 걸렀다고 믿음 · 처리: 넘김(main 장부를 관문 입력으로 = 두 저장소).
- **R8**(자주 쓰는 낱말 300 → 섬 3~5 가르치는 유닛 75 × 넷 · 섬 1~2 불변) — 자리: `frequent-300-final.mts` → `reviews/r16/frequent-300-final.json` · 계약 §36 · 근거: sha 1f5238b4… 계약과 같음 · 섬마다 100 · 75×4 고르게 · 어긋남: 300낱말이 아직 어느 코스에도 안 들어감(섬 3 생성기 phonics-island.ts · 앱 known 시점 미정) · 처리: 넘김(커리큘럼 판 변경 · 앱 몫 겹침 · 섬 3 꾸러미 만들 때 함께 — 보완 10.1).
- **R13**(발행된 섬 1~2 코스·버전·옛 녹음 해시 불변) — 자리: `course-baseline.mjs` · 기준 `reviews/course-baseline-20261222.json` · 근거: 이 기록의 「--check 같음」(마지막 12-24) · push 없음 · 어긋남: ① 18차 쓰기 뒤 --check 기록 없음 ② 기준에 옛 녹음 wav 바이트 해시 없음 ③ main 작업 트리에 다른 세션 미커밋 `voice-g1.json` 변경(섬 1 옛 녹음 경로 바꿈) · 처리: ①② 이번 · ③ 넘김(다른 세션 작업 — 손대지 않음). → **①② 고침**: `course-baseline.mjs` 에 녹음 칸(main 에 커밋된 `apps/web/public/kids/media` 소리 1,208개 바이트 sha256) 더함 · 18차 뒤 `--check`(12-22 기준) **같음**(운영 채널·승인 꾸러미 23·파일 6 · voice-g1.json 바이트도 기준과 같음 — ③ 은 「다름」을 내지 않았다) · 새 기준 `scripts/play/open-books/reviews/course-baseline-20261225.json`(녹음 1,208 · 빈 칸 0) → 다시 견줌 같음.
- **R5 ② 예외 기록**: 낱말을 더하지 않는 유닛(섬 1 의 12·17·18·22~31 등)은 그 이야기가 앞 유닛 코스에서 처음 나와도 된다(`unit-fit-check.mts:64`) — 설계 문구 「처음 코스 = 그 유닛」에 이 예외를 적자는 것은 **제안**(설계서는 고치지 않음).

### 낭독 배치 길(보완 10.2)

- **시범 순서를 못 지킴(사실대로)**: 19차 지시 전에 18차 「비용 효율을 고려하여 배치로」에 따라 승인 대기 요청 중 목소리 하나 **663요청**(5,234문장 · 26,952초)을 한 번에 배치로 보냄(34작업 · 예상 $3.03 = 대화형 $6.06 의 절반 · 상한 $15 안). 19차 지시 때 서버에서 이미 모두 성공 → 취소할 수 없어 받아 적기 값만 들여 거두는 중.
- **통과율**: 배치 첫 시도 1,067/1,543(**69.2%** · 283/663 요청 거둠 · 08:19) vs 대화형 기준 290/317(**91.5%** · 12-23 87.5% · 12-24 95.5%) → **90% 미만 → 새 책·책 아닌 항목은 배치로 보내지 않음**(대화형). 섬 2·3 자체 이야기만 보면 557/636(87.6%). 걸림 까닭: 받아 적은 글 다름 · 이웃 문장 붙음 · 빠르기 흔들림 순.
- **만든 것(main)**: `batch.mjs`(문장마다 part + speechMetadata.style + `<long pause>` · 제출·거두기 · 검증은 run.mjs finishItem 그대로) · cli `batch-submit [--pilot --max] · batch-collect [--max-items] · batch-status · batch-lanes [--plan --commit --confirm-sha]` · 한 책 한 길(배치 책 항목은 대화형 run 에서 뺌) · 90% 관문 · 시험 125 통과.
- **책 길 판정(로컬 대기열·장부 파일만 · DB 아님)** 계획 `reviews/r19/lanes-plan-1.json` sha `529fb8c75bc2eed7007b5aab3dff8a34f83f14fe7dde51249b1b29275bc869ba` · 문턱 81.5%(대화형 − 10%p) · 다 거둔 책 78 → **배치 유지 44 · 대화형으로 34**(그 책 배치 클립 385·쪽 116 은 장부 옆칸 `aside_batch`·`aside_pages` 로 옮김 · 지우지 않음 · 문장 385 대화형 생산으로 다시 넣음 approved). 앞 모습 scratchpad `r18/queue-before-lanes.json`·`ledger-before-lanes.json`. 섬 2·3 자체 이야기 판정 46 = 배치 34 · 대화형 12.
- **올리기 계획(DB 쓰기 · 멈춤)** `reviews/r19/publish-plan-19.json`: 대기 없는 또렷한 벌 책 121 dry-run → 꾸러미 바뀜 **12권**(섬 2·3 자체 이야기 10 · 나머지 2 · 배치 길 11 · 대화형 1 · 모두 한 길) · 변화 없음 80 · 건너뜀 27(no_editable_bundle 26 · stored_sha_mismatch 1) · **계획 sha `4c0b5f9d37ab7ace317abdc5f4da20158805f127eb317d6b8cc008c080f94c12`** · 책 id sha `18b421fb…`. 승인 뒤 `VOICE_PUBLISH_APPROVED=1 cli.mjs publish --set clear --books <12> --commit` → 관문(유닛 맞춤·가·나만 바로) → 문장 클립 점검.
- **4번**: 구간 다·라 책은 판정·질문·낭독 준비까지만 — 그 섬 코스가 개발에 서기 전 개발 발행 안 함(관문 적용은 유닛 맞춤·가·나만).

### 그림 받기(PLAY_GAME_ART_DESIGN 보완 3)

- Codex 주간 초기화 **2026-12-27 07:33 KST**(codex weekly.jsonl resetsAt)까지 Claude + Gemini: `intake.mjs merge --gemini` — 둘 다 pass 받음 · Gemini 만 fail = codex_wait · Claude fail 보류 · 시험 7 통과 · 계약 문서 맨 위에 판정기 자리·사용법.
- **R3·R5 이번 고침(admin 커밋)**: `name-words.ts`(§33 규칙 lib) · `checkPremeetSplit(elements, pages?)` 이름 쪽 글 검사 · `unit-fit-judges.mjs`(두 AI · 다른 계열) — vitest 47 · node 9 통과 · names-v14 다시 셈 1,298꼴 같음 · decide-unit-fit 출력 바이트 같음. 남음: book-bundle 이 아직 쪽 글을 넘기지 않음(넘기면 기존 꾸러미가 걸릴 수 있어 따로) · names-listen.mts 는 play-method 작업 공간 코드가 바뀌어 「12차 원래 셈」 확인에서 멈춤.

### 코스 현황표(보완 10.1 · 읽기만 · DB SELECT)

| 섬 | 코스 자리 | 유닛 | 책·꾸러미 | 개발 열림 | 남은 일 |
| --- | --- | --- | --- | --- | --- |
| 1 소리 | `island-one.ts` · DB `colors-race-01-release@1`(default) | 31(코스 155) | 코스 발행 · 오늘의 책 devOpenForIsland(1) | 운영 열림 | Trace → 선 긋기(사용자 결정 대기 10.5) |
| 2 글자 | `letter-island.ts` buildLetterIsland · 꾸러미 파일 `scripts/kids/letter-island/letter-island-release.bundle.json` | 30(코스 150) | 꾸러미 DB 없음 · 매체 292 · 책 고름 10(57편 열리면 57) | 안 열림 | 아래 |
| 3 파닉스 | `phonics-island.ts` buildPhonicsIsland(생성 코드뿐) | 30 | 꾸러미·DB 없음 · 자체 이야기 27 draft(page_words·narration_v2 0) | 안 열림 | 아래 |
| 4 낱말 · 5 문장 · 6 이야기 | `curriculum-plan.ts` RAW_UNITS i4/i5/i6(계획 목록뿐) | 각 30 | 없음 | 안 열림 | 생성기·그림·소리·꾸러미 전부 · 섬 6 다시 말하기·쓰기(10.3) 설계뿐 |

- 아이 화면은 섬별이 아니다(`/kids` · `/kids/course` 공통 · 내용은 꾸러미). `bundle-server.ts:18` 은 `channel='default'` 한 줄만 읽고, DB 채널 제약은 `CHECK (channel = 'default')` — 'dev' 를 넣을 수 없다.
- **섬 2 개발 열기 남은 일**: ① DDL 채널 제약에 'dev'(`scripts/play/bundle/dev-channel/ddl.sql` sha fd4857d5… · **승인 필요**) ② 꾸러미 stable sha 가 main(ad1d5f4f2) `147cac07…` · admin 옛 판 `3e69e9e6…` 로 다름(admin 에 그 커밋 없음 — 위 기록의 「다른 세션 미커밋」은 지금 사실과 다름) ③ main 미추적 `scripts/kids/letter-island/review.json`(codex · 147cac07 · 다섯 항목 true) 확정해야 release.sql.template 고정(승인) — 같은 자리 미추적 `publish.sql` 은 **default(운영) 채널을 바꾸므로 쓰지 않는다** ④ 앱 읽기 dev 먼저 → default(계약 :300) · 개발 서버 `PLAY_BUNDLES_ENABLED=1`(확인 못함 · .env 안 읽음) ⑤ 들머리 두 AI 승인 31유닛만(나머지 27 은 막지 않음).
- **섬 3 꾸러미 남은 일**: ① 자주 쓰는 낱말 100(섬 3 몫 · 첫 낱말 me·them·him·don't @i3-l11-u1)을 가르치는 유닛 25 에 넷씩 — 지금 i3 sightWords 0 · 형식·SPEC_CAP 20 영향 확인 못함 ② 낱말 그림 251 중 앱 매체 0(받은 35 는 papercut · 보류 5) ③ 소리(phonicsIslandAudioManifest) 없음 ④ 사전 251 중 kid_core 201 · v0 2 — 섬 2 publish 검사(v0+kid_safe)를 쓰면 걸림 → 섬 3 기준 필요 ⑤ 섬 1+2 꾸러미 뒤에 잇는 길·발행 스크립트·검수 요청 없음 → 독립 검수·DB(승인) ⑥ 자체 이야기 27 낭독·개발 발행.
- **자주 쓰는 낱말 넣을 단계 = 섬 3~5 가르치는 유닛 75**(보완 8-4 `PLAY_METHOD_ALIGNMENT_DESIGN.md:266` · 10.1-2 :293 섬 3 꾸러미 만들 때 함께 · `PLAY_FREQUENT_WORDS_PLAN.md:7,9,124` 되짚기 15유닛 빼고 빈도 순 · 기준서 :32~34 유아 낱말 암기 금지·초1~2 파닉스·초3~4 95% 책). 지금 코드: 300낱말은 어느 코스에도 없음 · 기존 사이트 워드는 섬 4 25유닛·섬 5 14유닛 · `sight-words.json` 비어 있음. 어긋남(사용자 결정 거리): 섬 1 자체 이야기가 a·the·see·my·is 를 아는 낱말로 치는데 코스는 섬 4 에서 가르친다.


## 열리는 책 18차 덧(2026-12-25 아침) — 승인분 · Google TTS 호출 점검 · Batch API 시험

- **승인분(사용자 「승인」)**: 눌러 들을 낱말 클립 **20요청 대기열에 넣고 approved**(59권 요청 id sha `8980827f…` 다시 계산해 같음 · 잠금 안 · 앞 모습 scratchpad `r18/queue-before-press.json`) · 판 15 값 **59권 634낱말 꾸러미에 씀**(`press-write-r18.mts` 계획 sha `7eae3569d827400501b6a3d534cc7512fffd45e505cfb9f2f0a019b88fe4dd21` 두 번 같음 · 새 revision draft · listen_read 는 해시 제외라 elements_sha256 그대로 확인 · 원형 잘못 뗀 두 곳만 쪽 글 꼴로: Different Houses til→tiled · My first pair of shoes stock→stocking — 이 둘 낱말 클립(tiled·stocking)은 아직 요청 안 함).
- **지금 TTS 호출(대기열 run)**: Interactions API · 하루 100요청(생산 70·고침 20·시험 10) · 17시 KST 리셋 · 7초 간격 · 429 면 그날 멈춤 · 요청 하나에 문장 14·낱말 25 까지 묶고 무음으로 잘라 받아 적기로 검증 · 낱말 요청 하루 6. 12-24: 요청 92 · 받아 적기 260 · 대기 676(승인) → 예상 끝 2027-01-03. 또렷한 벌 통과율 12-23 92% · 12-24 96%.
- **Batch API 시험(`reviews/r18/tts-batch/`)**: 이 열쇠로 gemini-3.8-flash-tts batchGenerateContent **됨**(2~3분에 끝 · 값 절반 · 대화형 하루 한도와 따로). 다만 generateContent 길이라 ① 말투 지시를 글에 넣으면 **소리로 읽고** ② systemInstruction 은 거절(invalid argument) ③ 짧은 꼬리표 `[…]` 는 문장에선 안 읽고 낱말에선 읽음 ④ `<long pause>` 를 지키지 않아 여러 문장 한 요청은 이웃 문장이 붙음.
  - 실제 대기 요청으로 같은 검증: 여러 문장 묶음 4요청 **6/55(11%)** · 문장마다 한 요청 **21/27(78%)**(걸린 6 중 4는 이름 Thato 받아 적기) vs 대화형 92~96%.
  - 판단: 지금 그대로 대기열에 붙이지 않는다 — 말투가 정본(cast 말투 전문)이 아니라 꼬리표로만 들어가 한 책 안에서 대화형 클립과 소리가 섞일 수 있고, 통과율도 낮다. 쓸 길은 「문장마다 한 요청 · 또렷한 벌(한 말투) · 같은 검증 통과분만」 — 들어 보고 정할 표본 wav: scratchpad `r18/batch/ab1/`.
  - **바로잡음(가이드 검토 · 사용자 「시험 결과가 이상」)**: 위 ①~④는 내 요청 모양이 틀린 탓이었다. 3.8 TTS 는 글을 「그대로 읽을 대본」으로만 다루고 말투는 **부분(part)마다 `speechMetadata.style`**(generateContent 에도 있음)로 준다 · 꼬리표는 `<…>`. 문서대로(문장마다 part 하나 + style + `<long pause>`) 같은 4요청 다시 돌림 `reviews/r18/tts-batch/ab2.mjs` → **41/55(75%)** — Animals of Uganda 13/14 · Thato 13/14 · Puchku 12/13 · The Storybook Princess 3/14(따옴표·줄바꿈 많은 책, 이웃 문장 붙음 8). 그 한 권 빼면 **38/41(93%)** = 대화형 92~96% 와 같은 급. 앞 11%·78% 결론과 「꼬리표로만 말투」 판단은 버린다. 말투 정본(cast 전문)을 그대로 넣을 수 있으므로 섞임 걱정도 없음. 남은 것: 배치 길(제출·거두기, run.mjs 검증 그대로)과 따옴표 많은 책 처리.

## 열리는 책 18차(2026-12-25 새벽) — 17차 쓰기 · 섬 3 쓰임 · Gemini 판정기 · 계약 판 15

- **17차 쓰기(사용자 승인 · 전체 sha 8b4f13a4… · 구간 다 몫 f55d5bfd…)** `apply-r17.mts`: 계획 파일을 다시 정규화해 같은 sha 확인 → **59권 씀**(꾸러미 새 revision draft 59 · 카탈로그 play_usage 59, 다 26 먼저 → 라 섬6 33) · 같은 책 둘 중 gdl 판 Sister Where Does the Sun Go at Night?(71dac5c6)은 `--skip`(lets_read 판 24538828 만 넣음) · 앞 모습 백업 scratchpad `r18-apply17-backup.json` · DB 확인: 59권 최신 행 read_aloud 59 · draft 59 · ai_agreement 59.
- **낭독 요청 빼기**: Let's Play Cricket 3요청 · 뺀 Sister 1요청 → blocked(지우지 않음 · history 에 까닭 · 대기열 잠금 안) · 앞 모습 scratchpad `r18/queue-before-hold.json`.
- **① 섬 3 이야기 27편 쓰임(사용자 결정 · 바로 적용)** `isl3-usage-r18.mts`: course-fit-isl23 `--stories`(쪽 글 = 책 행 illustrations, 꾸러미 page_words 없음)로 27편 모두 자기 유닛 코스에서 혼자 읽기 98% 도달 → aloud 1-2 → **1-2+3-4** · read **alone 3-4** 27 · 판정자·drafted_at 그대로, flags `r18-user-isl3`(구간 규칙은 사용자 결정, AI 판정 아님) · **계획 sha `591849301bc6ec99b4e2b5c89363ca92237702b478a7d9680d7d46edf1ad47a2`**(두 번 같음) → 27편 씀 · 백업 scratchpad `r18/isl3-usage-backup.json`. 다시 셈(`reviews/r18/na-stock18.*`): 열린 뒤 섬 3 아이 고름 **0 → 27** · 나 재고 57 그대로 · 0권 유닛 3(3-3 th · 3-21 긴 o · 3-23 ou·ow) 그대로.
- **② Gemini 그림 판정기** main `scripts/play/gemini-judge/`(main 커밋 · 테스트 16 통과 · 열쇠는 헤더만·로그 없음) · 모델 gemini-3.8-flash · Claude·Codex 둘 다 본 섬 3 낱말 그림 20장(`isl3-words-40` 장부 sha 차례 앞 20)을 다시 판정 → `reviews/r18/gemini/agreement.md`. 최종 pass/fail: Claude–Codex 16/20(80%) · **Claude–Gemini 15/20(75%)** · Codex–Gemini 11/20 · 셋 다 11/20. **90% 미만 → 그림 판정은 지금 그대로(Claude + Codex), Gemini 로 바꾸지 않음.** 어긋난 5장 모두 Gemini 가 더 엄함(north·sound·score·bring 낱말 떠오름 · lunch 음영). 그림 투명 칸 안 숨은 색(분홍) 때문에 첫 실행 10/20 → 흰 바탕 눕혀 보냄. 사용법은 계약 문서 「그래픽 세션용 — Gemini 그림 판정기」.
- **③ 계약 판 15** `elements.listen_read = {version 1, press_words, basis}`(book-bundle 형식·검사 · 해시 제외 키 · listenReadChoice pressWords · 개발 열림 재료) · vitest 81 통과 · 값은 아직 안 넣음. 낱말 클립 범위 `press-clips-r18.mts` → `reviews/r18/press-clips.*`: 661(59권 634)낱말 → 중복 없음 522 · 있음 13 · 대기 중 20 · **없음 489 → 요청 20(1,125초) · 요청 id sha `8980827f…` · 낱말 범위 sha `a2b18fe4…`**(60·59권 같음) — 대기열에 넣지 않고 멈춤. 원형 잘못 뗀 낱말(til ← tiled · stock?)은 값 넣기 전에 고쳐야 함.
- **④ 17:07 예약** 6a639184 로 다시 걸음(섬 2·3 이야기 먼저 올리고 관문 개발 발행 · 섬 3 쓰임 반영 다시 셈 · 빠진 4요청 되살리지 않음).

## 열리는 책 17차(2026-12-24 밤) — 낭독 80권 대기열 · 남은 관문 두 AI 판정 · 쓰기 계획 · 구간 나 다시 셈

- **사용자 결정 둘**: 섬 3 낱말 그림 = 섬 1~2 카드와 같은 납작한 그림체(종이 공예 질감은 이야기 쪽 그림만) · 경로 정본 `/kids/media/phonics-island/` → 계약 요청 표 「결정 대기」 닫음. 보류 5장(take·make·alone·home·use)은 Claude 판정 까닭 그대로 요청 표에 적음(17-3).
- **낭독 80권 대기열(사용자 승인)** `enqueue-r17.mts`: 책 목록 sha b2956cc1… · 범위 sha d5826681… 다시 계산해 같음 → **266요청 넣고 approved**(request id sha ffd44a57…) · 차례 `book-order.json` 섬 2·3 자체 이야기 57편(최대 2630) 바로 뒤 — 구간 다 35 = 2701~2735 → 라 섬6 45 = 2801~2845(책 없는 조각 3000 앞) · 본문 sha 25af4bdd → **99a69c22…**(파일 a88eadc8…) · 백업 scratchpad `r17/enqueue-backup/`. 임시 연출표 main `scripts/kids/voice/narration80-directions.json` 을 올리기 연출표 목록에 더함(main 커밋). 17:07 예약은 새 차례 sha 로 다시 걸었다.
- **남은 관문 판정(17-1)** — 자료 `export-r17.mts`(80권 · 1,060쪽) → **Claude 8청크 병렬**(청크마다 하위 에이전트 · 쪽 그림 모두 열어 봄) → **Codex 한 책에 한 번**(`codex-r17.mjs` · Claude 가 이미 fail/부적합으로 본 13권은 부르지 않음 · 67권 · 주간 사용량을 부르기 전마다 `codex app-server` 로 읽어 80% 에서 멈춤 — 시작 78% → 끝 79% · 7일 창).
  - 판정 기록 `reviews/r17/judge/`(Claude `chunk-NN.claude.json` · Codex `codex/<bookId>.json` · `runs.jsonl` · `weekly.jsonl`). Codex 본 쪽 수 = 그림 수(67권 모두).
- **쓰기 계획(17-2 · 계획만 · 쓰기 0)** `build-r17.mts` → `reviews/r17/build-plan.{json,md}` — **통과 60권(다 26 · 라 섬6 34)** · 남은 관문 = 낭독(또렷한 벌)뿐.
  - **구간 다 계획 sha `f55d5bfd…`**(꾸러미 26 · 쓰임 26) · 전체 sha `8b4f13a4…`(60 · 60) · 다시 돌려 같음.
  - 꾸러미 = 지금 draft 행 위에 read_aloud 층(질문 하나·두 AI 기록·point_only) · premeet 는 두 AI 가 가리킬 쪽에 일치한 263낱말만(198 뺌 — 낱말 클립 없어 가리키기만) · premeet.names = Claude 최종(Codex agree) · 뺀 쪽. 쓰임 = 카탈로그 play_usage 에 ai_agreement(read · 섬 4→3-4, 섬 5·6→5-6, 바다면 open) 만 더함.
  - 못 넘은 20: Claude 글그림 fail 10·부적합 2(Three Gifts · Adun) — Codex 안 씀 · Codex 글그림 fail 3(Snail Speeds Up! · Waiting for baby · The Soil) · 질문 reject 2(Let's Play Cricket · The Storybook Princess) · 쓰임 reject 1(Why Hippos Have No Hair) · 이미 개발 발행 행 1(Visiting grandmother).
  - 눌러 들을 낱말: 꾸러미에 넣지 않고 칸 제안만(`elements.listen_read.press_words` · 계약 판 15 후보) — 60권 661낱말(중앙 9 · 최대 38).
- **구간 나 다시 셈(17-4)** `na-stock-r17.mts` → `reviews/r17/na-stock.{json,md}`: 16차 「8」은 15차 「가진 책」 셈(개발 열림 아님). 개발 열림 지금 **10**(오늘 섬 2 10편) → 57편 모두 열리면 **57(≥40)**. 다만 섬 3 유닛 이야기 27편 쓰임이 `1-2` 뿐이라 **섬 3 아이 선반은 열린 뒤에도 0** · 0권 유닛 3(3-3 th · 3-21 긴 o · 3-23 ou·ow).
- 알림: 80권 안에 같은 책 둘(Sister! Sister! … 출처만 다름 · 둘 다 통과) · Let's Play Cricket 쪽 글 「F ive」 깨짐(낭독 요청에도 들어감) · 이름 판정에서 지명·사전 낱말 이름 해석이 청크마다 조금 다름(Codex agree 일 때만 씀).

## 열리는 책 16차(2026-12-24 밤) — 그림 받기 규칙 · 계약 판 14 · 낭독 80권 계획 · 자주 쓰는 낱말 300 확정안

- **그림 받기 규칙(사용자 결정)** `scripts/play/art-intake/intake.mjs`(+ 테스트 6): 커밋 안 바이트만(`git show`) · 판정 JSON sha256 = 그림 바이트 · `must_show` 없으면 거절 · 그래픽 세션 판정을 Codex 판정으로 받아 `judge-ledger.json` 에 sha 마다 한 번(덮지 않음) · Claude 만 더 돌려 둘 다 pass 만 받음. 계약 [「그림 받기 규칙」](./PLAY_CONTRACT_HANDOFF.md).
  - 첫 적용: 섬 3 급한 낱말 그림 40(papercut `ada624976` · 패킷 sha a47b8fd0…) → 거절 0 · Codex pass 40 · Claude(claude-opus-5-5) pass 35 → **받음 35 · 보류 5**(take · make · alone · home · use — 다시 그림 요청). 남은 결정: 40장이 납작한 벡터(섬 1~2 펠트·오림 질감과 다름) · 경로 `/kids/papercut/…` vs 앱 `/kids/media/…` — 요청 표 「결정 대기」.
- **계약 판 14**: §33 이름 판정 규칙·목록 `scripts/play/open-books/data/names-v14.json`(1,298꼴 · 15차 575권) · §34 책마다 `premeet.names` 채우기 · §35 `DevOpenBook.nameWords` + `listenReadChoice`(섬 4부터 · 98% 혼자 · 95% + 또렷한 벌 = 들으며 읽기 · 이름은 아는 낱말로 셈, 분모에 남김 — 15차 셈과 같게) · §36 300 확정안. 앞 판 칸 그대로(테스트 `listen-read-v14` 5 등 31 통과).
- **자주 쓰는 낱말 300 확정안** `reviews/r16/frequent-300-final.json`(sha 1f5238b4…): ✱20 중 18 바꿈(이름 닮은 꼴·지역 말·소리 흉내·단위 약어 → 15차 순위 301위부터 8권 이상 보통 낱말) · princess·fabric 남김. 들으며 읽기 95% 재고(다·라 섬6·바다) 지금 낭독 46·38·70 → 47·41·74 · 낭독 전부 가정 125·75·153 → 125·80·157 — 어느 칸도 줄지 않음. 상세 [PLAY_FREQUENT_WORDS_PLAN](./PLAY_FREQUENT_WORDS_PLAN.md) 16차.
- **낭독 더 만들 80권(계획만 · 쓰기 0)** `reviews/r16/narration-80.{json,md}` · 책 목록 `narration-80-books.txt`(sha b2956cc1…) · **범위 sha d5826681…** · 도구 `narration-80.mts --base-ids`(이름·300·빈도는 15차 575권 고정, 섬 2 새 10권은 평가만).
  - 고름: 다 35 · 라 섬6 45(바다는 함께 듦) · 눌러 들을 낱말 적은 책 먼저 · 다 98/80 · 라 75/60 · 바다 153/150(대기열이 끝나면 갖춰질 82권을 시작 재고에 넣은 셈).
  - 요청 **266**(80권 함께 담기 · 또렷한 벌만) · 어림 **$4.31**(12월 값). 날짜(하루 90 · 12-25 시작): 섬 2·3 이야기 뒤 놓으면 12-27~12-30 · 12-31까지 **80권**(고침 비율 0.882 를 넣으면 52권 · $12.33) / 대기열 뒤 놓으면 71권(고침 넣으면 0권 · 모두 1월 두 배 값 $16.22).
  - 막힘: 80권 모두 낭독 말고도 쓰임 판정·내용 질문·글그림 대조(77권은 미리 만나기도)가 남아 낭독만으로는 개발에 열리지 않는다.
- 17:07 예약 다시 걸어 둠(이 세션 안에서만 살아 있음).

## 열리는 책 15차(2026-12-24 저녁) — 낭독 한 번 돌림 · 27권 개발 열림 · 유닛 1~5 열림 · 이름·들으며 읽기 계산 · 57편 끝나는 날

- **낭독(17:07 예약이 안 돌아 직접)**: main 에서 `VOICE_GEN_APPROVED=1 node scripts/kids/voice/queue/cli.mjs run` 17:53~ · 요청 92(생산 70 · 고침 20 · 시험 2) · 받아 적기 260 · 통과 조각 177 · 실패 53 · 남은 요청 394 · 차례 `book-order.json` 본문 25af4bdd…(파일 ebfd1a85…).
- **원인 고침(main `165bcff98`)**: 섬 2·3 자체 이야기 57권의 연출표가 publish 연출표 목록(`PUBLISH_DIRECTION_FILES`)에 없어 narration_v2 를 못 쓸 뻔했다(10차 (A)와 같은 꼴). 11·13차 계획의 연출표 4파일을 `scripts/kids/voice/own-isl23-directions.json`(57권 · 겹침 0)으로 모아 목록 끝에 더함 · 시험 `r10-book-order.test.mjs` 갱신 · `node --test queue/__tests__/*.test.mjs` 116/116.
- **publish**: 통과 책 = 후보 79(10차 남은 22 + 섬 2·3 57) 가운데 또렷한 벌 모든 문장이 장부에 있는 **27권**(10차 남은 17 · 섬 2 10) → dry-run 문장 클립 책 27 · 빠진 클립 0(옛 쪽 26 은 page_sentence_mismatch 로 올림에서만 빠짐) → 꾸러미 앞 모습 백업(scratchpad `r15/backup-r15-bundles-before.json`) → `VOICE_PUBLISH_APPROVED=1 … --commit` 꾸러미 27 씀.
- **관문 개발 발행**: course-fit(155코스·31유닛) → `read-aloud-release-r6.mts` 계획 통과 27/79 · 걸림 narration.clear_all 52 뿐 · **계획 sha `c36ad802a742801c310a1b658b943fc24d6a7e0447e862488834289e79420351`** → 통과 27 = 유닛 맞춤 15 · 구간 가 2 · 섬 2 유닛 맞춤(구간 나) 10 뿐이라 지시대로 바로 적용(앞 모습 `r15/backup-r15-release-before.json`) → 27권 `release: dev`(다시 읽어 27/27 확인). 표는 계약 문서 「열린 책 기록 2026-12-24」.
- **문장 클립 점검**: 적용 뒤 표본 8권 92문장(10차 남은 책 4 · 섬 2 4 · sha256(`r15-audit:`+bookId) 차례): 내려받은 바이트 sha 92/92 일치 · 러너(gemini-3.8-flash)와 다른 모델(gemini-pro-latest) 받아 적기 글과 일치 92/92 — My Yellow Shoe · One, Two, Three · My Ear · Sun, Rain, and Me / My Pencil and My Page · Mail Is Here! · The King and the Camp · A Nose Inside the Box(`reviews/r15/clip-audit-out.json`).
- **course-baseline --check**(기준 `course-baseline-20261222.json`): 같음 — 섬 1~2 코스 불변.
- **이름·들으며 읽기·활동 형식(읽기만 · 하위 에이전트 · 스크립트 `scripts/play/open-books/names-listen.mts`)** — 시작 때 12차 셈(48·1·6·2·0·0 · 518) · 앱 셈 575권 · 14차 300 셋 다 재현 확인.
  - 가) 이름 판정 `reviews/r15/names.md`: 문장 처음 아닌 자리에서 늘 대문자 + 사전(`shared_dictionary` 보관 안 된 50,762꼴 + 코스 낱말·기능어 · -s/-es/-ies/-ves 떼어 봄) 아님 → **이름 1,298꼴 · 토큰 6,135(3.6%)**(가운데 대문자 근거 1,140 · 문장 처음에만 나오는데 소문자·사전 없음 158). 걸러 낱말로 둠: I'm·I'll·Mr·Dr 등 · 요일·달 · 감탄·소리 흉내(Ouch·Shhh). 나라·지명·언어·행성은 사전에 있어도 이름. 오분류 표본 30 중 2(6.7% · lihiya 옷 이름 · Spectacled 형용사) · 빈도 위 60 중 0. 반대 한계: gogo·amma·james 처럼 사전 철자와 같은 이름은 모르는 낱말로 남음. 이름 제외로 다시 고른 300 = 14차 300 과 같음.
  - 나) 들으며 읽기 문턱 `reviews/r15/listen-threshold.md`(이름 앎 + 300 + 기본형 묶기 · 섬 4부터):

    | 낭독 있는 책 | 문턱 | 안 나옴 | 나(40) | 다(80) | 라 섬6(60) | 열린 바다(150) | 눌러 들을 낱말 중앙값·p90·최대 |
    |---|---|---:|---:|---:|---:|---:|---|
    | 기준(들으며 읽기 없음) | 98% | 442 | 8 | 37 | 40 | 66 | – |
    | 지금 69권 | 95% | 435 | 8 | 46 | 38 | 70 | 3·4·5 |
    | 지금 69권 | 92% | 429 | 8 | 49 | 41 | 75 | 4·7·17 |
    | 지금 69권 | 90% | 423 | 8 | 56 | 40 | 80 | 4·11·19 |
    | 575권 모두 낭독(가정) | 95% | 319 | 8 | **125** | **75** | **153** | 6·20·38 |
    | 575권 모두 낭독(가정) | 92% | 171 | 8 | 236 | 112 | 263 | 12·39·124 |
    | 575권 모두 낭독(가정) | 90% | 109 | 8 | 328 | 82 | 315 | 15·49·149 |

    - 권고 **95%**: 모두 낭독 가정에서 다·라·바다를 함께 채우는 가장 높은 문턱(96% 는 바다 121) · 92% 아래는 긴 책 한 권에 100낱말 넘게 눌러 들음 · 문턱을 내리면 책이 섬 4~5로 당겨져 라 섬6 은 오히려 준다. 바다 여유 3 — 빠듯.
    - 지금 낭독 69권(또렷한 벌 모든 문장)만으로는 어느 문턱도 다·라·바다를 못 채운다 — 채우려면 낭독 약 80권 더(95% · 탐욕 근사 · 92% 75 · 90% 70). 나(섬 2~3)는 어느 경우도 8 — 들으며 읽기는 섬 4부터라 무관, 짧은 책·자체 이야기로 채운다. 이름 결정 하나만으로 14차 대비 다 +11 · 라 +19 · 바다 +25.
  - 다) 활동 형식 [PLAY_FREQUENT_WORDS_PLAN 「15차」](./PLAY_FREQUENT_WORDS_PLAN.md): 300낱말 = 그림 카드 고르기 134 · 문장 속 듣고 고르기 78(said·them·through) · 따라 말하기+줄임꼴 짝 25 · 동작 고르기·따라 하기 20 · 두 장면 비교 17 · 부름말 이름표 15 · 소리 흉내 잇기 11. 유닛마다 넷의 형식·묶음 · 키보드 · 채점은 정해 둔 정답만(말하기 채점 없음). ✱ 20개(doof·hatchu·kg·maya 등 한두 책에만 나오는 꼴)는 바꿀 후보와 함께 검토 표시.
- **섬 2·3 이야기 57편 낭독 끝나는 날(새 차례 · 어림 · 실측 아님)** `reviews/r15/finish-est2.mjs`(결과 `finish-est2.json`): 오늘 run 뒤 대기열(남은 393 · 고침 비율 실측 0.88) · 하루 90요청(생산 70 + 고침 20 한 줄) · 12-25부터. 책마다 또렷한 벌 문장 열쇠가 다 갖춰지는 날(다른 책 요청에 든 같은 문장 포함).

  | | 오늘 끝남 | 12-25 | 12-26 | 12-27 | 12-28 | 12-29 | 12-31 |
  |---|---:|---:|---:|---:|---:|---:|---:|
  | 섬 2(30) 실패 없음 | 10 | 19 | | | 1 | | |
  | 섬 2(30) 실측 고침 비율 | 10 | 6 | 13 | | | | 1 |
  | 섬 3(27) 실패 없음 | | | 22 | 5 | | | |
  | 섬 3(27) 실측 고침 비율 | | | 1 | 12 | 12 | 2 | |

  - **12-31 까지 못 끝내는 57편 요청 0** · 늦은 한 권 e04c1db0(섬 2 유닛 2)은 빠진 문장이 차례 뒤 요청에 묶여 있음. 대기열 전체는 12-31 넘는 요청 59(마지막 01-02 · 57편 조각 없음).
  - 57편은 또렷한 벌만 요청했다(이야기 벌 요청 없음 — 관문은 clear_all 만 본다).

## 열리는 책 14차(2026-12-24 낮) — 13차 31권 적용 · 권리 남은 결정 · 자주 쓰는 낱말 계산

- **13차 24권 적용(사용자 승인 · 계획 sha 1cd99e66…)**: ② 쪽 그림 196객체 올림(실패 0 · 다시 대조 올릴 것 0) → ① 미리 조회(섬 3 0행 · 섬 2 26 · 겹침 0) → `insert.sql`(sha 8b02b78c… 확인 · Management API) 24행 ready · 205쪽 → ③ `--local-books` 없이 다시 계획 **꾸러미 9533fd52… · 쓰임 f98f0fed… 계획과 같음** → 꾸러미 24 draft(level 2 4 · 3 20 · 제작자 cc8cf2ed… · 카탈로그 넣기 뺌) · 쓰임 24 → ④ 대기열 백업 뒤 낭독 요청 섬 2 17 · 섬 3 81 approved(범위 sha 계획과 같음) → 차례 `book-order.json` 본문 71cdd605… · 파일 21291096…(계획과 같음).
- **섬 3 7편 이어 적용**(같은 방식 · 계획 `reviews/r13/plan-7/README.md` **계획 sha d87a4efd…**): 쪽 그림 58객체 · 책 행 7(round `play-open-books-r13b` · insert fcf8490f…) · 다시 계획 꾸러미 7a501cca… · 쓰임 a8f7ccaa… 같음 → 꾸러미 7 draft · 쓰임 7 · 낭독 요청 27 approved(scope c1d5d43f…) · 차례 본문 **25af4bdd…** · 파일 ebfd1a85…(2604·2608·2613·2615·2618·2619·2622).
  - 합계: 13차 책 31권(섬 2 4 · 섬 3 27) 모두 꾸러미 draft · 남은 관문 낭독뿐. 낭독 요청 125(섬 2 17 · 섬 3 108). 백업 scratchpad `r13/apply/` · `r13/apply7/`(대기열·차례·꾸러미·쓰임 앞 모습). 되돌리기 각 계획의 `rollback*.sql`(삭제라 따로 승인).
  - **17:07 예약**: 차례 sha 가 바뀌어 두 번 다시 만듦(c4c4ffaf → 8f313dd7 → **db2ffa45**) — 사슬은 그대로, 차례 sha 줄만 바꿈 · 31권은 이번 publish·관문 대상 아님.
- **권리 문서 남은 결정 5 = 권고대로**(사용자 결정): 2(AI 도움 표기)·4(그림 출처 보충)는 운영 발행 계획에 넣는 조건(지금 쓰기 0) · 3·5·6 은 바꾸지 않음. [PLAY_OWN_STORY_LICENSE_PROPOSAL ⑧](./PLAY_OWN_STORY_LICENSE_PROPOSAL.md).
- **자주 쓰는 낱말 갈래 계산(읽기만)** `scripts/play/open-books/frequent-words.mts` → `reviews/r14/frequent-words.md` · 배치안 [PLAY_FREQUENT_WORDS_PLAN](./PLAY_FREQUENT_WORDS_PLAN.md). 셈: 굽은 따옴표 정규화 · 기본형 묶기(규칙 -s/-es/-ed/-ing · 불규칙 표) · 고유명사 추정 꼴은 빈도표에서 뺌. 넣는 자리 섬 3~5 가르치는 유닛 75개(되짚기 15 뺌) × 넷 = 300 · 유닛 끝 코스 · 섬 1~2 코스 그대로. 12차 셈 재현(48·1·6·2·0·0 · 518) 일치.

  | 묶음 | 섬1 | 섬2 | 섬3 | 섬4 | 섬5 | 섬6 | 안 나옴 | 나(40) | 다(80) | 라 섬6(60) | 열린 바다(150) |
  |---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
  | 12차 원래 셈 | 48 | 1 | 6 | 2 | 0 | 0 | 518 | 7 | 2 | 0 | 3 |
  | 묶기만 | 48 | 1 | 6 | 2 | 1 | 0 | 517 | 7 | 3 | 0 | 4 |
  | +50 | 48 | 1 | 6 | 3 | 4 | 2 | 511 | 7 | 7 | 2 | 11 |
  | +100 | 48 | 1 | 6 | 4 | 5 | 4 | 507 | 7 | 9 | 4 | 15 |
  | +150 | 48 | 1 | 6 | 6 | 7 | 7 | 500 | 7 | 13 | 7 | 22 |
  | +200 | 48 | 1 | 6 | 6 | 8 | 10 | 496 | 7 | 14 | 10 | 23 |
  | +300 | 48 | 1 | 6 | 6 | 20 | 21 | 473 | 7 | 26 | 21 | 41 |

  - **어느 묶음도 재고 최소를 채우지 못한다**(가만 채움 · 나·다·라·바다 0/4). 묶기만으로 풀리는 몫 = 다 1 · 바다 1 뿐, 나머지(나 33 · 다 77 · 라 60 · 바다 146)는 낱말을 더해야 풀리는 몫. 300 넘게 훑으면 라 섬6 N=1,206 · 다 N=2,416 에서야 채움(유닛당 17~32 — 비현실). 나는 끝까지 최대 8권.
  - 권고: **+300(자리 300 꽉 채움)을 갈래 상한으로** 두되 이것만으로는 부족 — 남는 벽은 ① 고유명사(섬 6 끝 안 나옴 473권 커버리지 중앙값 89% · 위쪽 모르는 낱말 대부분 이름 — 이름을 안다고 놓으면 +300 에서 다 46 · 라 46 · 바다 78) ② 긴 꼬리(모르는 토큰 18,689 가 5,541 낱말에 흩어짐) ③ 나(섬 2~3)는 낱말로 안 풀림(섬 3 끝 안 나온 책의 뜻 낱말 비율 중앙값 43.9%) — 짧은 책·자체 이야기로 채운다 ④ 라 섬6 은 섬 6 유닛 낱말·섬 6 수준 책으로. 다음 설계 후보: 이름 미리 만나기(책마다 이름 낱말을 premeet 로 소개)의 영향 재기.
  - 참고: 본문 없는 꾸러미가 13차 106 → 지금 130(계산 중 넣은 13차 꾸러미 24권 몫으로 보이나 확인 안 함 · 쪽 글 있는 575권 집합은 그대로).

## 열리는 책 13차(2026-12-24 낮) — 24권 쓰기 계획 · 권리 판정 적용 · 책 사다리 · 섬 3 보류 다시 쓰기 · 그림 40 요청

DB·Storage·대기열·차례 파일 쓰기 없음. 낭독은 17:07 예약(`c4c4ffaf`) 그대로.

- **① 24권 쓰기 계획(쓰기 0 · 승인 대기)** `scripts/play/open-books/reviews/r13/plan/README.md` — **계획 sha `1cd99e666a97f5033aa5ec24e443f85c41276ac2fd277de3f2fedebae3c9bea6`**(32파일 `MANIFEST.sha256` 의 sha · 두 번 돌려 같음).
  - 대상: 섬 3 통과 20편(`unit-fit3-passed-20261224.json` c1ba3386…) + 섬 2 다시 쓴 4편(U7·U8·U16·U29).
  - ① library_books 24행 `insert.sql` 8b02b78c… · `rollback.sql` e69db05e…(`round='play-open-books-r13'` 만 지움 — 11차 26행 안 건드림) · 미리 조회 겹침 0(`own-unitfit3-%` 0행).
  - ② 쪽 그림 205쪽 · 객체 196(새로 196 · 이미 있음 0 · 1.50MB) `uploads.json` 5a8104a4….
  - ③ 꾸러미 24(build-r5 dry-run 실패 0 · 남은 관문 `narration.clear_all` 하나) 9533fd52… · 쓰임 24(책 행 play_usage) f98f0fed… · decisions read_aloud 24. 아직 없는 책 행을 읽기 전용으로 덧씌우는 `--local-books` 로 낸 계획이라 ① 적용 뒤 옵션 없이 다시 계획해 같은 sha 인지 확인하고 쓴다. 카탈로그 넣기는 11차처럼 제약에 걸릴 것이라 `--except catalog_insert`.
  - ④ 낭독: 섬 2 요청 17 · 조각 62 · 4.5분(scope 47934695…) · 섬 3 요청 81 · 조각 294 · 21.2분(scope 69c12498…) · 클립 356 · 약 25.7분. 새 차례안 `book-order-r13.json`(본문 sha 71cdd605…): 섬 2 = 2507·2508·2516·2529, **섬 3 = 2601~2630**(3000+ 는 책 없는 조각 차례 3000 뒤로 밀려 11차 규칙과 어긋나서 섬 2 뒤·책 없는 조각 앞인 2600대). 하루 몫 어림 섬 2 12-25~26 · 섬 3 12-26~27(실측 아님).
  - 알림: 통과본의 `passed_round` 가 U9·U11·U12·U14·U16 에서 r2 로 적혔으나 실제 r1 통과(글 r1 과 바이트 같음) — 계획은 r1 판정자를 썼다. sha 를 지키려고 파일은 고치지 않았다.
- **② 권리 판정 변경안 1안 적용**(사용자 결정 · 데이터 쓰기 0): `band-stock-server.ts` `licenseOk = openBookRightsOk(source, license)` · 시험 `__tests__/band-stock-server-rights.test.ts`(manual 자체 저작 true · 다른 원천 같은 문자열 false · manual CC BY-SA false · CC BY true). 재고 다시 재기(`band-stock.mts --out` scratchpad · latest 안 덮음): 가·나 `kids_rights` 막힘 0(이전 79권). 남은 결정 5개 권고안은 [PLAY_OWN_STORY_LICENSE_PROPOSAL ⑧](./PLAY_OWN_STORY_LICENSE_PROPOSAL.md) 한 표 — 「권고대로」 한 마디로 답할 수 있게.
- **③ 책 사다리(읽기만)** `scripts/play/open-books/book-ladder.mts` → `reviews/r13/book-ladder.md`: 아는 낱말 = 코스 낱말 + 읽은 책 낱말, 섬 4 첫 코스부터(섬 1~3 에서 열리는 55권은 출발 전 읽은 것으로).

  | | (가) 98% · 3회 이상만 | (나) 98% · 전부 | (다) 95% · 전부 |
  |---|---:|---:|---:|
  | 사다리로 열린 책 | 2 | 2 | 10 |
  | 섬 4 / 5 / 6 | 2 / 0 / 0 | 2 / 0 / 0 | 3 / 4 / 3 |
  | 끝내 안 열림 | 518 | 518 | 510 |
  | 안 열린 책 마지막 커버리지 중앙값 | 74.2% | 74.3% | 75.0% |
  | 까닭: 고유명사 / 드문 낱말 / 둘 다 / 흔한 낱말 다수 | 26/16/69/407 | 26/16/69/407 | 26/20/74/390 |

  - 결론: 책 낱말을 더해도 사다리는 거의 오르지 않는다 — 벽은 계획 1,597 낱말 밖의 **흔한 낱말**(과거형 said·had·went 7.4% · 대명사 me·them·him·us 3.7%). 셈 문제 하나: 앱 `bookTokens` 가 굽은 따옴표(’)에서 낱말을 갈라 조각(s·t·don) 4.5% — 따옴표·-ed/-ing·기능어를 고친 참고 셈도 3/3/24권뿐. 근사(섬 4~6 유닛당 5코스 · 잊음 없음 · 한 코스에서 열리는 책 모두 읽음)는 보고서에.
- **④ 섬 3 보류 10편 다시 쓰기**(FIX3 규칙 · 마지막): 두 AI 모두 pass **7편** U4 · U8 · U13 · U15 · U18 · U19 · U22 — 검사기 OK · 유닛 안 · ★ 7/7 · 파닉스 모두 올라감. 통과본 `scripts/play/own-stories/unit-fit3-passed-r13-20261224.json` **sha256 bcd863a0…e75c** (위 24권 계획 밖 — 넣으려면 따로 계획). **계속 보류 3편**: U3(`snow coat` 어색 — Claude) · U21(`I need the sock to go` 어색 — Codex) · U23(`Look, a …!` 나열 흐름 — Claude). 섬 3 누계 **27/30**. 기록 `reviews/r13/unit-fit3-r4-held-*.json` · `unit-fit3-held-r13.json`.
  - 그림 40 요청: 계약 문서 요청 표 「섬 3 급한 낱말 그림 40 — 13차 요청」(근거 `reviews/r13/isl3-urgent-art-40.json` · 점수 ① 유닛 규칙 대표 ② 보류 까닭 ③ 그릴 수 있음 ④ 앞 유닛 ⑤ 바람·물음 횟수 · 25유닛 1위씩 + 점수 순 15). 시트 `/kids/media/phonics-island/words-NN.webp`(NN = floor(i/16)+1 · 칸 x=i%4, y=floor((i%16)/4)) 와 `pics/<낱말>.webp`.

## 열리는 책 12차(2026-12-24 오전) — 섬 3 유닛 맞춤 · 섬 2 보류 4편 · 구간 다·라 재고 · 구간 가 17권 확정 자료 · 권리 변경안 · 쓰기 0

DB·Storage·대기열 쓰기 없음. 낭독은 17:07 예약(`c4c4ffaf`) 그대로.

- **① 섬 3 유닛 맞춤 30편**(글쓴이 Claude 5 · 두 AI 판정 3회 · 보정 2회): **두 AI 모두 pass 20편** — U1 · U2 · U5 · U6 · U7 · U9 · U10 · U11 · U12 · U14 · U16 · U17 · U20 · U24 · U25 · U26 · U27 · U28 · U29 · U30. 20편 모두 검사기 OK · 읽어 주기(95%) 첫 코스가 그 유닛 안(되짚기 유닛은 바로 앞 유닛) · **혼자 읽기(98%) ★ 20/20**. 통과본 `scripts/play/own-stories/unit-fit3-passed-20261224.json` **sha256 c1ba3386…be20b2**.
  - 회차: r1 둘 다 pass 5 → r2 10(누적) → r3 20. Codex 가 엄격(카드 한 장으로 참·거짓을 가릴 수 없는 서술 = 불일치: 때·장소·소유·「나」의 능력·`I think` 뒤 성질·소리 사건·`We can …`).
  - **보류 10편**(2차가 마지막 보정 — 3회차 한쪽이라도 fail): U3(흐름: 북·남 쪽) · U4(식사 쪽 흐름) · U8(`We can play in the room` · `Rain is wet` · 구름 낀 창의 `clear`) · U13(`We can bake`) · U15(쪽지·돌 흐름 · `the home`) · U18(`skate shoe` → skates · 공 쪽) · U19(`It rains and rains`) · U21(쪽 흐름 · 개+공 `goal!` 사건) · U22(`good fruit` · 과일 나열) · U23(`I like the sound` 소리 전제). 까닭 원문 `reviews/r12/unit-fit3-held.json`.
  - 섬 3 낱말 그림 0장(251 새 낱말) — 쪽 그림은 섬 1~2 카드 228장뿐이라 섬 3 낱말은 바람·물음·부르는 말로만 감쌌다. 파닉스 % 최저 51~56%(U3·U13 — 둘 다 보류). 그래픽 세션 요청은 계약 문서.
  - 기록: `reviews/r12/unit-fit3-r{1,2,3}-stories.json` · `-r{1,2,3}-*` 판정(ai_review).
- **② 섬 2 보류 4편 다시 쓰기**: U7 · U8 · U16 · U29 **모두 두 AI pass**(U7 1회 · U16 · U29 2회 · U8 3회) · 검사기 4/4 OK · 각 유닛 안에서 열림(186 · 191 · 231 · 296). `reviews/r12/unit-fit2-held-rewrite-stories.json` sha b849a146…5b1e8. 섬 2 247 낱말 중 **그림 없는 19 낱말**(색 9 · 수 10)은 계약 문서 요청 표에.
- **③ 구간 다·라 재고**(섬 4~6 코스 근사 · `course-fit-isl456.mts` · `reviews/r12/stock-cd.md`): 575권 첫 등장 섬 1 48 · 섬 2 1 · 섬 3 6 · 섬 4 2 · 섬 5~6 **0** · 섬 6 끝까지 안 나옴 518(들여온 497 · 안내 21). 빈 코스 416–530 · 536–580 · 586–905(섬 5~6 전부). 코스 기준 부족 나 33 · 다 78 · 라(섬) 60 · 열린 바다 usage open 404 중 개발 열림 0. 앱 band-stock 부족(dev) 나 40 · 다 80 · 라 60 · 바다 150.
- **④ 구간 가 17권 확정 자료**: `docs/vocaflow-2.0/PLAY_BAND_GA_PROD_CONFIRM.md`(17행 한 표 · 확정·운영 발행 아님). 두 AI 쓰임 17/17 일치. 권리 표기 결함 4(#3 그린이 없음 · #7 URL `#` · #13 지은이 붙어 씀 · #17 그린이 N/A) · #2·#13 쪽 그림 8 중 7 같음 → 사용자가 둘 다 넣을지 결정.
- **⑤ 자체 이야기 권리 판정 변경안**(코드 안 바꿈): `docs/vocaflow-2.0/PLAY_OWN_STORY_LICENSE_PROPOSAL.md` — band-stock-server 의 `licenseOk` 를 `playLicenseOk` → `openBookRightsOk` 로 바꾸면 79권 false→true(가 53 · 나 26) · 데이터 쓰기 0 · 운영 열림은 0 그대로(쓰임 확정·꾸러미 승인 없음) · 되돌리기 = 한 줄 되돌림. 사용자 결정 6가지.
- **다음(승인 필요)**: 섬 3 통과 20편 · 섬 2 다시 쓴 4편의 library_books 넣기·쪽 그림 올리기·차례는 따로 계획 + sha 를 세워 승인받는다.

## 열리는 책 11차 쪽 그림 바꾸기 적용(2026-12-24 낮)

- **승인**(대화): 계획 sha a2d91f00… · 올리기 목록 sha 9a3cf5c5… · 열려 있던 다섯 권은 저장 뒤 관문을 다시 돌려 연다.
- **적용 전 다시 계획 → sha 다름(ec2d1a2a…)**: 그래픽 세션이 papercut 작업 트리에서 다시 그리는 중(미커밋 — dress-up p1 · hands-help p2 · feet-go p2 png/webp · manifest.json 바뀜). 작업 트리로는 승인 sha 를 못 만들어 쓰기 멈춤. 대조에 쓴 그림이 커밋 `d45ddeed9` 본과 같음을 확인하려고 그 커밋을 `git archive`(읽기만)로 scratchpad `r11/art/papercut-d45dd` 에 풀어 계획 → **승인 sha a2d91f00… 와 바이트 같음** · 올리기 목록 sha 9a3cf5c5… 같음 → 그 고정본으로 적용(작업 트리의 새 그림은 쓰지 않음).
- **적용**: `upload-pages.mjs --commit` 올림 45 · 실패 0(다시 대조: 이미 있음 45) → `swap-pages-r9.mts --art <d45dd 고정본> … --commit --confirm-sha a2d91f00…`(제작자 `cc8cf2ed…` · 앞 모습 scratchpad `r11/art/backup-r11-swap-before.json`) — 7권 책 행 쪽 그림 + 꾸러미 r2(draft) · 다섯 권(This Is My Head · A Horse and a Mouse · My Hat and My Shoe · This Is My Arm · My Leg and Me) `setDevRelease` 관문 다시 → 모두 dev.
- **확인**: 7권 DB 쪽 주소 = 계획 7/7 · 쪽 그림 주소 45/45 HTTP 200 image/webp · 개발 열린 책 수 적용 전 64 → 뒤 64(꾸러미 dev 행 64 그대로) · Pip Is Pink · We Are a Family 는 r2 draft(낭독 기다림, 열림 아님 그대로).
- **그대로 둔 4권 탈락 까닭**은 계약 문서 요청 표에 그래픽 세션 앞으로 쪽 번호와 함께(breakfast p6·p7 · move-together p3 · warm-cold p2/p4 모자 · feelings p3 비구름) + 미커밋 다시 그림 3쪽은 적용본과 다르다는 알림.

## 열리는 책 11차 이어서(2026-12-24 낮) — 섬 2 꾸러미·쓰임 적용 · 유닛 맞춤 쪽 그림 11권 대조

- **꾸러미·쓰임 적용(사용자 승인 sha c9c327fa…)**: 카탈로그 쓰임이 첫 행에서 `library_seed_catalog_source_check` 로 거절(쓰인 것 0) → 승인 문장대로 같은 sha 의 부분집합 `--except catalog_insert` 로 꾸러미 26 저장(draft r1 · level 2 · 발행 표시 0 · 제작자 `cc8cf2ed…` · 앞 모습 scratchpad `r11/backup-r11-bundles-before2.json` = 0행). 쓰임은 책 행 방식 `own-usage-r5.mts` 계획 두 번 같은 **sha `b31ea041d86bd6e212b892f08728d34bc2ce035b43ba1ded77c05dd525cbfa3e`** → 적용 26(`curation_metadata.play_usage` aloud 1-2 draft · 앞 모습 `r11/backup-r11-usage-before.json`). DB 확인: 꾸러미 26권 모두 draft/r1/level 2 · 쓰임 26.
- **쪽 그림 대조 대상**: 그래픽 가지 papercut `d45ddeed9` manifest(읽기만) 완성 15권(모든 쪽 pass·파일 있음) 중 9차에 바꾼 4권 뺀 카드 그림 11권(colors · body-friends · my-family · breakfast · move-together · big-small · dress-up · warm-cold · feelings · hands-help · feet-go = 70쪽). DB 쪽 수·글 모두 같음. 지시 `_PAGE_ART_REVIEW_PROMPT.md` 를 회차 공용으로(질문 `questions[]`). 두 AI 는 꾸러미 사본 폴더를 따로 써서 서로 답을 못 봄: Claude 서브에이전트(claude-sonnet-5-5) 69/70 · Codex CLI(gpt-6.3-astra) 68/70. 결과 `reviews/r11/page-art-{claude,codex}.json`.
- **권 전체 통과(두 AI 모두 전 쪽 pass · question_ok · consistent) 7권**: Pip Is Pink · This Is My Head · We Are a Family · A Horse and a Mouse · My Hat and My Shoe · This Is My Arm · My Leg and Me. **그대로 4권**: breakfast(Codex p6 케이크가 뒤에 작아 my 단서 약함 · p7 our 단서 없음) · move-together(Claude p3 Down 이 1쪽 Up 과 구도 비슷) · warm-cold(Codex consistent 아님 — 모자 2쪽 파랑·4쪽 초록) · feelings(Codex question_ok 아님 — 질문은 「비구름」인데 정답 3쪽에 빗방울만).
- **도구**: `swap-pages-r9.mts` 에 `--stories/--round/--tag`(기본값 9차 그대로) · consistent 도 통과 조건 · **개발에 열린 책은 release 표시를 새 revision 에 옮기지 않고 저장 뒤 `setDevRelease` 로 관문을 다시 돌려 연다**(표시 복사 = 관문 우회라서). 열린 책은 바꾼 그림으로 관문 걸림 0 이어야 계획에 든다.
- **쪽 그림 바꾸기 계획(쓰기 0 · 승인 대기)** `reviews/r11/page-art-plan/`: 7권 45쪽. **계획 sha `a2d91f0057414ae5d21251a280df6078c314c787b28e0c96368d80bf0c24595d`**(두 번 같음) · 올리기 목록 sha `9a3cf5c56e4dd534197bad7a57028782e805e548926dd066a7161740ba46d3ec`(45객체 · 6.2MB · 대조: 올릴 것 45 · 이미 있음 0) · 되돌리기 `rollback.sql` sha `4e9690186eb877975f69eb5ddc9ec6ec4526a2ea9648e7690338f12ba4dc25f4`. 바꾼 그림으로 관문: 개발 열린 5권(Head · Horse · Hat · Arm · Leg) 걸림 0 → 저장 뒤 다시 열기 · Pip Is Pink · We Are a Family 는 narration.clear_all 만(책 끝내기 차례 22권 안). 쓰기 = `upload-pages.mjs <uploads.json> --commit` → `swap-pages-r9.mts --art … --reviews … --stories <11> --round '열리는 책 11차' --tag r11 --out … --commit --confirm-sha a2d91f00… --actor <개발 제작자 uid> --backup <파일>`. 17시 낭독 올리기가 Pip Is Pink · We Are a Family 꾸러미를 바꾸면 쓰기는 「계획 뒤 꾸러미가 바뀜」으로 멈춘다 → 그때는 계획을 다시 낸다.

## 열리는 책 11차 적용(2026-12-24 낮) — 섬 2 유닛 맞춤 26편 ①②③ · 꾸러미 계획 · 읽은 기록 판정 합의

- **승인**(대화 12-24): ① library_books 26행(insert sha 228520b5…) ② 쪽 그림 231장(uploads 목록 sha e8775269… — `[object, sha256]` 목록의 sha, 파일 바이트 sha 1793ff1d… 와 다름) ③ 낭독 98요청(scope ca8fa21f…). 차례 = 섬 1 후보 22권 다 끝낸 뒤 섬 2 유닛 번호 순, 책 끝내기 차례에 섞지 않음.
- **② 적용**: `upload-pages.mjs … --commit` 올림 222 · 이미 있음 9 · 실패 0 → 다시 확인 올릴 것 0/231.
- **① 적용**: 미리 `own-unitfit2-%` 0행 · 고정 id 겹침 0 → insert.sql(sha 확인 뒤 Management API) → 26행 ready · 쪽 231 · 되돌리기 `rollback` sha 3acdc056…(`--store-glob 'unit-fit2-*'`).
- **③ 적용**: 차례 파일 `order-r11.mjs`(대기열 잠금 안 · 계획 뒤 바뀜 검사 · 백업) 7731c4cc… → **b6862502…**(rule `finish-books-r10+isl2-r11` · 섬 2 = 2500+유닛 번호 2501~2530 · 섬 1 후보 최대 2024 · 책 없는 조각 3000). 넣기 98(별칭 1). 정렬 확인: 대기 320 중 섬 2 98이 25~122번째에 붙어 있고 그 사이 다른 요청 0 · 유닛 1→30 단조. 섬 2 가 책 없는 조각 39·다른 책 111 앞에 온다(지시 문자 그대로).
- **17시 예약**: 차례 sha 가 바뀌어 예약 다시 만듦(`c4c4ffaf`, 12-24 17:07 한 번 · 10차 사슬 그대로 · 섬 2 26권은 이번 publish/관문 대상 아님).
- **꾸러미·쓰임 계획(쓰기 0 · 승인 대기)**: `bundle-drain export --ids <26>` → 청크 4 두 서브에이전트 채움(이름 0) → `decisions.json`(read_aloud 26) → `build-r5.mts --decisions … --own …/bundle-own --plan-out …/bundles-plan.json` 두 번 같은 sha **c9c327faa96ee920ce1874cd8895b1f150b1b6067537a79bb3f6831eedca975a** — 꾸러미 26(level 2 → 구간 나 · 시리즈 `theme:island-2-units` order = 유닛 번호) · 카탈로그 넣기 26 · 개발 열기 0 · 실패 0 · 26권 검사 통과, 관문에 남은 것 `narration.clear_all` 하나. 쓰기 명령(승인 뒤): 같은 명령 + `--commit --confirm-sha c9c327fa… --actor <개발 제작 uid> --backup <파일>`.
- **읽은 기록 층 질문 판정**(앱 15차 결함 2): `play_record_book_read` 가 `motto_questions` 로만 판정해 층 질문 책이 「Invalid responses」. 합의는 계약 문서 「합의 — 읽은 기록의 층 질문 판정」 — **작성 세션 = 앱 세션**(`scripts/db/play-method-round16/a-book-read-layer-questions.{up,down}.sql`), 어드민은 중복 SQL 을 쓰지 않는다. 어드민 확인: down 본문 = 지금 DB prosrc(md5 2d75601e…) · 개발 열린 꾸러미 64 중 층 v1 36 모양 이상 0.

## 열리는 책 11차(2026-12-24 새벽) — 구간 나(섬 2~3) 준비 · 쓰기 0

쓰기 없음(DB·Storage·대기열 0). 아래 DB 쓰기 계획·낭독 범위는 사용자 승인 대기.

### ① 섬 2·3 코스 · 유닛별 배운 낱말

- 출처: 섬 1 = DB 운영 manifest `colors-race-01-release`(31유닛 · 코스 1~155) · 섬 2 = 앱 `buildLetterIsland()`(글자 섬 30유닛 · 156~305) · 섬 3 = `buildPhonicsIsland()`(파닉스 섬 30유닛 · 306~455). 배운 낱말 = 앱 `learnedWordsOf`(끝낸 코스 activityWords 합집합, 섬을 넘어 누적) — 섬 1 끝 74 · 섬 2 끝 247 · 섬 3 끝 498.
- 표: `scripts/play/own-stories/unit-fit-steps-isl23.json`(455 코스 · 60유닛 · `course-fit-isl23.mts --steps-out`).
- 섬 2 유닛: 1 s · 2 a · 3 t · 4 p · 5 i·n · 6 되짚기 · 7 c·k · 8 e · 9 h · 10 r·m · 11 d · 12 되짚기 · 13 g · 14 o · 15 u · 16 l·f · 17 b · 18 되짚기 · 19 j·z · 20 w·v · 21 y·x·qu · 22 글자 이름 A~M · 23 N~Z · 24 되짚기 · 25~29 짧은 a/i/o/u/e 이어 읽기 · 30 CVC 되짚기.

### ② 가진 책 전부 → 섬 1~3 처음 코스(앱 판정 그대로)

책 575권(쪽 글 있음: 자체 53 · 들여온 500 · 이끎 22) · 쪽 글 없는 80권(들여온 79 · 이끎 1)은 잴 수 없음. 읽어 주기 = `readAloudChoice(...).eligible`(95%) · 혼자 읽기 = `bookCoverage >= 0.98`.

| 처음 코스 | 읽어 주기 95% | 혼자 읽기 98% |
|---|---|---|
| 섬 1 | 47 | 9 |
| 섬 2 | 1 | 1 |
| 섬 3 | 6 | 13 |
| 섬 3 끝까지 안 열림 | 521 | 552 |

새 읽어 줄 책이 한 권도 없는 코스 구간(빈 구간):

| 구간 | 유닛 수 | 코스 |
|---|---|---|
| 섬2-1 ~ 섬2-28 | 28 | 156~295 |
| 섬2-30 ~ 섬3-13 | 14 | 301~370 |
| 섬3-15 | 1 | 376~380 |
| 섬3-17 ~ 섬3-20 | 4 | 386~405 |
| 섬3-23 ~ 섬3-30 | 8 | 416~455 |

들어오는 책: 섬2-29 My Aunt Sells Fish · 섬3-14 Snack Party★ · My Family★ · 섬3-16 Water · 섬3-21 Feet Go★ · 섬3-22 Island Review★ · Garden Trip★(★ = 자체 이야기). 혼자 읽기만 섬3-20(I Can Run 등 5)·섬3-21(4).
주의: 앱 `devOpenForIsland` 는 구간으로 거르므로 구간 가 책은 섬 2~3 에 대어도 보이지 않는다(위 표는 낱말 기준 가능성). 결과 `reviews/r11/course-fit-isl23.json`.

### ③ 섬 2 유닛 맞춤 이야기 30편 → 두 AI 통과 26편

- 규칙: 섬 1 과 같음(낱말 그림 칸 1~2 · 두 장 쪽은 「둘 다 보인다」만 · 배운 낱말+기능어 39+미리 셋까지) — 섬 2 는 6~10쪽 · 쪽마다 한두 문장 · 문장당 8낱말 이하. 검사 `unit-fit-check-isl2.mts`(앱 readAloudChoice) · 그림 꾸러미 `picture-packet-isl2.mts`(섬 1 PLAY_WORDS + 섬 2 letterIslandWordArt · 247낱말 중 그림 228).
- 글쓴이 하위 에이전트 6 병렬(claude-opus-5-5) → 판정 두 AI 따로(Claude 서브에이전트 claude-opus-5-5 · Codex CLI GPT-6) · `ai_review`(사람 확인 아님) · 보정 2회.

| 회차 | 대상 | Claude pass | Codex pass | 둘 다 pass |
|---|---|---|---|---|
| 1 | 30 | 24 | 13 | 13 |
| 2(1차 고침) | 17 | 15 | 9 | 8 |
| 3(2차 고침) | 9 | 7 | 7 | 5 |

- 통과 26편 = `scripts/play/own-stories/unit-fit2-passed-20261224.json`(sha256 44b8857a…69fa9) — 모두 검사 OK · 처음 코스가 자기 유닛(되짚기 6·12·18·24·30 은 바로 앞 유닛) · 미리 낱말 0(U14 만 ball 1).
- **보류 4편**(보정 2회 뒤 한쪽 fail — 고치지 않고 둔다): U7 c·k(왕과 떨어진 물건 카드의 소유 his) · U8 e(코끼리·깃발 두 장의 「끝에 있다」 위치 관계) · U16 l·f(얼굴 하나에 We are happy) · U29 짧은 e(big neck → long neck). 까닭 `reviews/r11/unit-fit2-held.json`.
- 보정 중 줄어든 것: U9 husband · U20 wife · U27 job · U29 tell 낱말이 글에서 빠짐(카드에 관계·대상이 보이지 않아서) — 처음 코스는 그대로 그 유닛. 검사가 소유격('s)을 모르는 낱말로 잡아 「my mom's husband」 류는 못 씀(앱 판정과 같음 · 바꾸지 않음).
- 넣으면 새 읽어 줄 책이 열리는 섬 2 유닛 22개(1~5 · 9~11 · 13~15 · 17 · 19~23 · 25~29) — 되짚기 6·12·18·24·30 의 책은 구조상 앞 유닛에서 열림. 새 책이 없는 섬 2 유닛: 되짚기 다섯(설계대로) + 보류 7 · 8 · 16.
- 판정 기록: `reviews/r11/unit-fit2-r{1,2,3}-{stories,claude,codex}.json`.

### ④ 구간 가 운영 후보 묶음 계획(운영 발행 안 함)

개발에 열린 구간 가 48권(읽어 줄 책 36 · 그림 산책 12) · 운영 조건(`band-stock` `unmet(b,'prod')`/`walkUnmet`) 관문 앞까지 충족 0권. 모든 꾸러미 draft/dev.

| 묶음 | 권 | 못 채운 조건 |
|---|---|---|
| 그림 산책 | 12 | 쓰임 사용자 확정 · 운영 관문 |
| 들여온 읽어 줄 책 | 5 (Day with my doll · I like · I Lost My Puppy · My school uniform · We Play to Learn) | 쓰임 사용자 확정 · 운영 관문 |
| 자체 이야기(유닛 맞춤 포함) | 31 | 아이용·권리(운영 `licenseOk` 가 자체 저작 라이선스를 받지 않음) · 쓰임 사용자 확정 · 운영 관문 |

- 17권(산책 12 + 들여온 5)은 **사용자 쓰임 확정 + 꾸러미 승인(approved · release prod)** 만 남음 — 두 AI 쓰임 일치는 개발 전용.
- 자체 이야기 31권은 운영 권리 판정(`licenseOk`)에 자체 저작을 넣을지가 사용자·계약 결정(코드 변경 안 함).
- 낭독: 48권 모두 운영 낭독 조건 충족(narration 미충족 0). 결과 `reviews/r11/prod-candidates-ga.json` · 도구 `prod-candidates-r11.mts`.

### DB 쓰기 계획(승인 대기 · 개발 DB jajenrevcbmrpaliomxv)

- 넣기 `reviews/r11/plan/insert.sql` sha256 **228520b518b3a81b966dfcb1242cf48be90e651edc6eb6138fa687f9c1ba2a18** — library_books 26행(source manual · source_id `own-unitfit2-<unit>` · status ready · 발행 아님 · id 고정 · ON CONFLICT DO NOTHING).
- 되돌리기 `reviews/r11/plan/rollback.sql` sha256 **3acdc056d79ba8db50f0e2ca77365749ab527456025bc98adf14467ce1b6d6b6** — 위 26행만 삭제 + Storage `own-stories/unit-fit2-*/` 231객체(삭제라 실행 전 따로 승인).
- 쪽 그림 올리기 `uploads.json` sha256 e877526965c3081930d675b3578a2b999b6f6c67c411f4ed6b246b4ecc7565f8 — 231쪽 · 1.53MB(book-reader-assets).
- 만든 도구: `build-unit-fit.mts --round play-open-books-r11 --island 2 --prefix own-unitfit2- --tag 11차 --store-glob 'unit-fit2-*'`(기본값 실행은 8차 출력과 바이트 같음 확인: insert 2a24bd0a… · rollback 6bd0b973…).

### 낭독 범위(승인 대기 · 대기열에 넣지 않음)

- clear 한 벌 · 요청당 문장 4 이하 · **요청 98 · 조각 355**(장부 재사용 54) · 약 25.7분 · 어림 $0.35 · scope_sha **ca8fa21fecc0db0b31afe8802fb05b98d6dc28493a69ff55ad658ea7e7f3235c** · 목록 `reviews/r11/plan/narration-requests.json`.
- 넣는 명령(승인 뒤): 같은 build 명령 + `--enqueue --confirm-sha ca8fa21f…`. 오늘 몫(12-24 17시~) 차례 파일 뒤에 붙는다 — 책 끝내기 차례에 섞을지는 승인 때 정한다.

## 열리는 책 10차(2026-12-23 밤) — 책을 끝내는 순서·같은 날 다시·올리기 연출표 모음

- **열린 책 0 의 실제 까닭(퍼짐보다 큼)**:
  - (A) publish 가 낭독 문장을 꾸러미 `narration_v2` 에 쓰는 것은 연출표가 `narration-directions.json`·`stem-ten-directions.json` 에 있는 책뿐이었다. 후보 51권은 어디에도 없었다(own-story 17 · asb-r5 3 · r8 유닛 맞춤 31) → 꾸러미 32개에 narration_v2 자체가 없었다.
  - (B) dedupe 가 다른 책 ledger 에 같은 열쇠(글+목소리+말투+모델)가 있는 문장을 건너뛰면서 별칭을 남기지 않았다 → 그 책에는 영영 클립이 생기지 않았다(예: U1 "I see the sun.").
  - (C) 고침 요청 id = 해시(묶음+열쇠)라, 같은 문장이 고침에서 두 번째 실패하면 enqueue 가 「이미 있음」으로 버렸다 → 대기열에서 사라졌다.
  - 모든 연출표 + 열쇠 재사용으로 다시 재면 후보 51 중 **29권은 이미 낭독 clear 가 다 있다**(10권은 열쇠 재사용으로만). 나머지 22권은 31문장이 모자란다(대기 27 · 대기열에 없음 4).
- **main 커밋 `4b7216722`**(잠금 잡고 풂 · 음성 대기열 테스트 116/116):
  - publish: 연출표 4파일 모음(`PUBLISH_DIRECTION_FILES` · 같은 책은 앞 것) · 별칭이 없으면 열쇠로 ledger 클립을 찾음 · 꾸러미의 기존 연출표와 문장이 다르면 `direction_mismatch` 로 건너뜀. 유닛 맞춤 연출표 사본 `scripts/kids/voice/unit-fit-directions.json`(어드민 r8 과 sha 같음).
  - 러너: 대기열 폴더에 `book-order.json` 이 있으면 책 차례로 고름(`book-order.mjs`) · 생산·고침 몫을 한 줄로 나눠 씀(시험 길은 따로) · 같은 날 다시(`retry_same_day` 2): 실패해 새로 생긴 고침·나눔 요청을 바로 뒤에 넣는다. 문장 열쇠당 하루 두 번까지, 날 멈춤·듣기 멈춤이면 안 함.
  - 고침 id 충돌은 `-t2`·`-t3` 를 붙여 고침.
  - 차례 파일이 없으면 예전 그대로(재고·priority) — **내일 몫은 차례 파일을 쓰기 전까지 바뀌지 않는다.**
- **publish dry-run(새 코드 · 쓰기 0)**: 후보 51 → 문장 클립 책 51 · 빠진 클립 0 · direction_mismatch 0. 옛 쪽 21개는 page_sentence_mismatch 라 올림에서만 빠진다.
- **차례 규칙**(`open-books/order-r10.mjs`):
  1. 유닛 1~5 다섯 편(유닛 순)
  2. 구간 가 책을 남은 문장이 적은 순서로(유닛 맞춤 책 제외)
  3. 유닛 6 이후 이야기(유닛 순)
  4. 낱말 등 책 없는 요청
  5. 그 밖의 책(남은 문장 순)

  이야기 벌은 같은 책 clear 뒤에 둔다. 요청의 차례는 그 안 조각 중 가장 앞선 책의 차례다(다른 책 요청에 든 문장이 앞 책 열쇠면 그 책의 차례로 앞당긴다). 고침 몫도 같은 차례를 따른다.
  - 책 103 · 열쇠 524 · 몫 한 줄 켬 · 같은 날 다시 2.
- **다시 넣기**: 좋은 클립이 없는데 대기열에도 없는 조각을 assemble 로 다시 만든다(묶음 play-open-books-r10 · approved): 88조각 · 22요청 — 낭독 clear 80 · 이야기 2 · check7 3 · 안내 3.
- **대기열 다시 매기기 계획(쓰기 0 · 승인 대기)**:
  - **plan sha `4684d2532f60a1c0614d6e28ef51048c8a44717ffcaeed66e5cb6ae2b500c0c6`**(두 번 돌려 같음) · 차례 파일 sha `7731c4ccb67a8434a02bf9a308a5077527f246a5ece0461f90e838ea19e5dacf`.
  - 앞 모습: queue.json sha256 `5b5d6f54…19cdd` · 대기 204. 계획 사본은 `reviews/r10/plan/{book-order,requeue,forecast,plan}.json`.
  - 쓰기: `order-r10.mjs … --commit --confirm-sha <plan sha> --backup <파일>`. 대기열 잠금을 잡고, queue.json sha 가 계획과 다르면 멈춘다. 그다음 앞 모습을 --backup 에 복사하고, 22요청을 덧붙이고, 대기열 폴더에 book-order.json 을 쓴다. 되돌리기는 queue.json 을 백업으로 되돌리고 book-order.json 을 지우는 것이다(지우면 예전 차례로).
- **어림 표**(12-22·12-23 통과율로 300회 모의 · 하루 90요청 · 중앙값). 「열림」은 낭독 clear 가 다 갖춰진 후보 책 누적이다. 실제로 열리려면 publish 쓰기와 관문 개발 발행 승인이 따로 필요하다.

  | 날 | 누적 열림(후보 51) | 그날 끝나는 책 |
  |---|---|---|
  | 12-24 | 40 | 올리기만 29 + 12권(Here Is My Box · Big and Small · My Yellow Shoe 등) |
  | 12-25 | 47 | The Sun, the Moon, and My Egg · Is It a Bird? · One, Two, Three · Here Is My Bread 등 9 |
  | 12-26 | 49 | Warm Cold |
  | 12-27 | 51 | — |
  | 12-28~12-31 | 51 | — |

  - 통과율: clear 생산 339/415 · clear 고침 77/232 · 이야기 27/50 · 낱말 210/281 · 안내 12/20 · 수 고침 2/19.
  - 12-31까지 못 끝내는 후보: 0.
  - 대기열 모든 책(103권) 중 못 끝내는 책 7권 · 남은 요청 25(중앙값): Angry Akku 15 · Ammachi's Amazing Machines 4 · The Red Raincoat 2 · Cube Cat, Cone Cat 1 · Esuuk Builds a Bridge 1 · Annoying mosquito 1 · One fruit, two fruits 1(전부 후보 밖 「그 밖의 책」). 12-31 남은 대기 요청 중앙값 63.
- **오늘 실패 66조각**(어제와 같은 틀 · `r7-classify-284.mjs` · `reviews/r10/fail-66.json`):

  | 사유 · 판정 | 조각 | 비고 |
  |---|---|---|
  | misaligned_cut · clip_bad | 17 | 이웃 문장 섞임 11 · 자르기 어긋남 6 |
  | word_end_rise · clip_bad | 14 | 전부 낱말 |
  | drift · unclear | 13 | 빠르기 10 · 높이 3 |
  | pace | 9 | unclear 7(clear 벌 느린 낭독 0.9~1.2초/낱말) · clip_bad 2 |
  | transcript_mismatch · clip_bad | 8 | |
  | single_relisten · unclear | 4 | |
  | single_transcript_missing | 1 | |

  - 어제 기준이면 통과였을 것 4.
  - 종류·길별: clear 생산 20 · clear 고침 14 · 이야기 생산 14 · 낱말 생산 18.
- **승인 대기**:
  - (a) 대기열 다시 매기기 `--commit`(위 sha)
  - (b) 새 코드로 후보 51권 publish `--commit`(꾸러미 쓰기)
  - (c) 그 뒤 관문 개발 발행 계획 · 적용

  셋 다 하지 않고 멈춤.
- **사용자 「승인」 — (a)(b) 적용, (c) 계획만**:
  - (a) `order-r10.mjs --commit --confirm-sha 4684d253…0c6`:
    - queue.json sha 를 계획과 같은 것으로 확인했다(`5b5d6f54…`).
    - 앞 모습은 scratchpad `r10/queue-before-r10.json`.
    - 22요청을 덧붙여 항목 805 · 대기 226(고침 212 · 생산 13 · 시험 1).
    - 대기열 폴더의 `book-order.json` 내용이 계획 사본과 같다(sha 7731c4cc…).
    - 12-24 몫 미리 보기(쓰기 0): 91요청(고침 83 · 생산 7 · 시험 1)이 책 차례로 고른다. 몫 한 줄이 켜져 있고 같은 날 다시는 2회다.
  - (b) publish(새 코드 · 후보 51 · `--books`):
    - 쓰기 전 꾸러미 앞 모습은 scratchpad `r10/backup-r10-bundles-before.json`(51행).
    - dry-run: 올릴 쪽 217 · 빠진 쪽 21(page_sentence_mismatch) · 문장 클립 책 51 · 빠진 클립 0.
    - 첫 `--commit` 은 첫 책 파일 올리기에서 `fetch failed` 로 멈췄다. 꾸러미는 0개 썼고, 파일 주소가 내용 해시라 다시 돌려도 안전하다.
    - 다시 돌린 결과: **꾸러미 46 씀 · 변화 없음 5 · 건너뜀 0**. 어제 `no_editable_bundle` 이던 두 권도 이번에는 걸리지 않았다.
  - (c) 관문 개발 발행 계획(쓰기 0 · `reviews/r10-release-plan.json`):
    - **후보 51 · 통과 29** · 실패는 narration.clear_all 22.
    - **plan sha `08eff4b94a9134160f79765827f8dd7f3e02f34354bad1d92522fa70e0464785`**(두 번 같음).
    - 통과 29 중 처음 코스가 있는 책: Pip and the Yellow Bag 21(유닛 5) · This Is My Head 31 · Breakfast 41 · I Run and I Sit 46 · The Sun and the Moon / A Horse and a Mouse 51 · Look Listen / My Hat and My Shoe / I See a Mouse and My Shoe 61 · A Hot Cup 71 · This Is My Arm 91 · Together Review 96 등. 섬 1 에 안 나오는 책도 있다(Island Review · My school uniform · I Lost My Puppy · We Play to Learn 등).
    - course-fit: 155코스 · 31유닛 · 58책 · 나옴 47.
  - course-baseline --check: 같음(섬 1~2 코스 불변).
  - **승인 대기**: (c) 개발 발행 적용 `read-aloud-release-r6.mts --commit --confirm-sha 08eff4b9…4785`.
- **사용자 「승인 세 가지」(조건부 (c))**:
  - (a)(b)는 앞 「승인」 때 이미 적용돼 다시 쓰지 않았다. queue.json 은 적용 뒤 모습(`4aab2337…`) 그대로이고, 꾸러미는 publish 뒤 그대로다.
  - (c) 계획을 다시 냈다: 통과 29 · sha `08eff4b9…4785` 그대로. 통과 책은 유닛 맞춤 15 · 구간 가 14 · **다른 구간 0** 이라 바로 적용했다.
    - 앞 모습은 scratchpad `r10/backup-r10-release-before.json`(29행).
    - `--commit --confirm-sha` → **개발 발행 29/29**(release 'dev' · dev_gates read_aloud).
  - **적용 뒤 확인**:
    - 문장 클립 점검(쓰기 0 · scratchpad `r10/clip-audit-out.json`). 표본 8권은 열쇠 재사용 10권에서 4권, 나머지 19권에서 4권을 sha256(`r10-audit:`+bookId) 차례로 골랐다: This Is My Arm · This Is My Head · My school uniform · Bread and Milk / I See a Mouse and My Shoe · Animal Homes · Big Small · Rain or Sun, I Am Happy.
    - 결과: 모든 문장 59개를 쪽·문장 차례로 내려받아 sha 59/59 일치. 러너(gemini-3.8-flash)와 다른 모델(gemini-pro-latest)로 하나씩 받아 적어 글과 일치 **59/59**.
    - course-baseline --check: 같음.
    - 처음 코스 표와 열린 책 목록은 계약 문서 `PLAY_CONTRACT_HANDOFF.md` 「열린 책 기록 2026-12-23」에 두었다(앱 세션용 · 칸 변경 없음).

## 열리는 책 9차(2026-12-23 오후) — 대기열 차례·④ 계획 다시 내기·17시 뒤 단계

- **사용자 「승인」(두 번째)**: ①②③ 은 첫 「승인」 때 이미 적용돼 있어 다시 쓰지 않음 — DB 다시 확인: own-unitfit 책 31 · ready 31 · 쪽 208 · 꾸러미 0 · 카탈로그 0. 낭독 50요청 approved 그대로.
- **대기열 차례**(지시: 유닛 1~5 이야기 → 어제 고침 19 → 나머지 유닛): 러너 차례 = priority → added → id(재고 파일 없음)라 priority 만 바꿈 — `open-books/order-r8.mjs`(대기열 잠금 · 앞 모습 scratchpad `unit-fit/queue-before-order-r8.json` · 항목 역사에 priority 기록): 유닛 1~5 r8 9요청 → -2 · r7 19 → -1 · 나머지 r8 41 → 0(그대로). 바뀐 항목 28 · 항목 수 754 그대로 · 승인된 대기 차례 앞 40 = r8(-2)×9 → r7(-1)×19 → r8(0)×12. 길 몫은 그대로(생산 70 = r8 50 + 옛 생산 20 · 고침 20 = r7 19 + 1) — 차례는 429 로 멈추는 날 무엇이 먼저 나가는지를 정한다. TTS·요청 추가 0.
- **④ 다시 냄(①② 적용 뒤)**: 꾸러미 31 · 카탈로그 새 행 31 · 검사 31/31 · **계획 sha `f5cc5023e246ad5d826c7ea96da60ccee4bd6e41eb6ca1a7c4058ec50e00af11`**(앞 계획과 같음) — 승인 대기.
- **④ 적용(사용자 「승인」 sha f5cc5023…af11)**: 꾸러미 31 저장(draft r1 · 제작자 = 5차와 같은 개발 계정 `cc8cf2ed…` · read_aloud 질문 하나 31 · 묶음 theme:island-1-units 31 · 발행 표시 0 · 앞 모습 scratchpad `unit-fit/backup-r8-bundles-before.json` = 꾸러미 0·카탈로그 0). **카탈로그 쓰임 31 은 못 씀** — 첫 행에서 `library_seed_catalog_source_check`(source 에 manual 없음) 거절, 카탈로그를 꾸러미보다 먼저 쓰므로 쓰인 것 0 → 같은 sha 의 부분집합 `--except catalog_insert` 로 꾸러미만 씀(5차와 같은 길). 자체 이야기 쓰임 자리는 책 행 `curation_metadata.play_usage`(관문 `usageMetaOf`, 5차 결정) → `own-usage-r5.mts`(round 문구를 선택표에서) 계획 **sha `c3adda637e05934e06e34433dad423513eebab104201a1ee8030d0c8a94b59d4`**(31권 · play_usage 키 하나 · 덮지 않음) — 쓰는 곳이 승인한 계획(카탈로그)과 달라 **승인 대기**. 관문 계획(쓰기 0) 지금: 후보 51 · 통과 0 · 유닛 맞춤 31 은 usage·낭독 걸림.
- **발행 계획에 처음 코스**: `read-aloud-release-r6.mts --course-fit <course-fit.mts --out>` — 통과 책마다 「처음 코스 N(유닛 u·d일)」·out 에 first_course(sha 밖 표시용). course-fit 은 쪽 글 = 꾸러미 page_words(앱과 같음)라 낭독 올린 뒤 재야 새 31권이 잰다(지금은 page_words 없어 0%).
- **쓰임 31 적용(사용자 「승인」 sha c3adda63…59d4)**: `own-usage-r5.mts --decisions reviews/r8/plan/decisions.json --commit --confirm-sha …` → own-unitfit 31권 모두 `curation_metadata.play_usage`(aloud 1-2 · draft · ai_review 판정자 2) · 앞 모습 scratchpad `unit-fit/backup-r8-usage-before.json`. 관문 계획(쓰기 0) 다시: 후보 51 · 통과 0 · 걸림은 narration.clear_all 51 뿐(usage 걸림 0). 17:47·18:18·18:48 확인 — 오늘 낭독 러너 아직 안 돎(보낸 기록 0 · .run.lock 없음) → 30분마다 다시 봄.
- **유닛 1~5 새 쪽 그림(그래픽 가지 papercut `db535cdb0` · 읽기만)**: manifest 34쪽 = DB 쪽 수·글 모두 같음(다름 0) · png/webp sha 일치. 두 AI 글그림 대조 따로(`own-stories/_PAGE_ART_REVIEW_PROMPT.md` · 쪽마다 match·extra·kid_ok · 편마다 question_ok·consistent · 결과 `reviews/r9/page-art-{claude,codex}.json`): Claude 서브에이전트(claude-sonnet-5-5) 33/34 — colors p5 fail(초록 모자 갈색 띠) · Codex CLI(GPT-6) 31/34 — colors p1~3 fail(물감 통이 화면을 채워 색을 통 이름으로 오해). 나머지 네 편은 두 AI 모두 전 쪽 pass·question_ok. 규칙(한 책 일부 쪽만 통과면 그 책 그대로)대로 **colors 는 바꾸지 않음**. Claude 결과 파일이 CP949 로 저장돼 UTF-8 로 바꿈(시각 그대로).
- **쪽 그림 바꾸기 계획(쓰기 0 · 승인 대기)** — `own-stories/swap-pages-r9.mts`, 사본 `reviews/r9/page-art-plan/`: 네 권(The Sun, the Moon, and My Egg 8 · One, Two, Three 6 · Is It a Bird? 7 · Here Is My Box 6 = 27쪽). ① Storage 27객체 `own-stories/<이야기>/<webp sha>.webp`(3.25MB · `upload-pages.mjs` 대조: 올릴 것 27 · 이미 있음 0 · 덮지 않음) ② 책 행 illustrations — url·sha256 만 새 것, 옛 카드 배치 설명 focus 뺌, art 출처 더함(alt·idx·words 그대로) ③ 꾸러미 새 revision(draft r1→r2) — read_aloud.text_picture_judges 를 새 쪽 sha 의 두 AI 판정으로(쪽 sha = 글+url 이라 ② 만 하면 관문 text_picture 가 걸림). 바꾼 그림으로 관문: 네 권 모두 남은 걸림 narration.clear_all 뿐 · 꾸러미 검사 통과. **계획 sha `cf28f9ea5c9942d08055b3bdefea2912eb449a8cfe21c93f019649a3ca0e1268`**(두 번 같음) · 되돌리기 `rollback.sql` sha `b19ea4c5c25474961375f83ec648b157242a62b501f92b1dde2dbf2ba63f1e47`(책 행 앞 모습 · 꾸러미는 앞 elements 를 새 revision 으로 · Storage 새 객체는 옛 것을 덮지 않아 남겨도 무해, 지우기는 따로 승인). 쓰기 = `upload-pages.mjs <uploads.json> --commit` → `swap-pages-r9.mts … --commit --confirm-sha <sha> --actor <개발 제작자 uid> --backup <파일>`(계획 뒤 책 행·꾸러미가 바뀌었으면 멈춤 — 낭독 올리기가 꾸러미를 바꾸면 계획을 다시 낸다).
- **쪽 그림 바꾸기 적용(사용자 「승인」 sha cf28f9ea…1268)**: 계획 다시 돌려 sha 같음 확인 → `upload-pages.mjs --commit` 올림 27 · 실패 0(다시 대조: 이미 있음 27) → `swap-pages-r9.mts --commit`(제작자 `cc8cf2ed…` · 앞 모습 scratchpad `art-r9/backup-r9-swap-before.json`) 네 권 책 행 쪽 그림 + 꾸러미 r2(draft). 확인: 네 권 새 그림 27/27(colors 0/7 그대로) · 새 객체 공개 주소 200 image/webp · 관문 계획(쓰기 0) 후보 51 · 걸림 narration.clear_all 51 뿐(text_picture 0).
- **20:09 사용자 「오늘 몫 돌렸다」** — 20:18 까지 main 대기열 queue.json 13:59 · ledger 12-22 18:28 그대로 · 오늘 보낸 기록 0 · .run.lock 없음 · 다른 작업 공간 대기열도 오늘 바뀐 것 없음 → 올리기·관문 계획·코스 대조 못 함.
- **20:48 마지막 확인(21시 한도 · 예약 더 안 함)**: main 대기열 그대로(queue.json 13:59 · ledger 12-22 18:28 · 오늘 보낸 기록 0 · .run.lock 없음) → 12-23 몫 올리기·관문 개발 발행 계획 sha·course-baseline --check 미실행. 대기열 파일에 오늘 실행 흔적 없음 — 다른 경로에서 돌렸는지 확인 필요.
- **17시 뒤**(예약): 오늘 결과 → 통과 책 목록 파일로 publish → 읽어 줄 책 관문 개발 발행 **계획 sha 만**(쓰기 0) → course-baseline --check(섬 1~2 코스 불변) → 이 절에 한 줄씩 덧붙임.
- **21:04 음성 대기열 1회**(사용자 승인 · main 에서 `VOICE_GEN_APPROVED=1 … cli.mjs run` · 열쇠 기록 없음): 요청 83(생산 63·고침 20) · 받아 적기 395 · 통과 조각 310 · 실패 66 · 남은 요청 204(예상 끝 2027-01-01) · 잠금 풀림 · exit 0. 차례별: r8 유닛 1~5(-2) 완료 4·고침 4·나눔 1·대기 2 · r7 고침(-1) 완료 14·고침 5 · r8 나머지(0) 완료 35·고침 6. 낭독 두 벌 완성 책 0(미완 22).
- **publish**(통과 책 목록 51권 · `--books` 파일 · dry-run 260쪽 빠진 쪽 0 → `--commit`): 꾸러미 49 씀 · 건너뜀 2(5c146c63·6e8b3442 `no_editable_bundle`). 유닛 1~5 낭독 쪽: 해·달 3/8 · Pip 4/7 · 수 1/6 · 새 5/7 · 상자 2/6(바꾼 책은 r2 꾸러미에 씀).
- **관문 개발 발행 계획**(`reviews/r9-release-plan.json` · 쓰기 0): 후보 51 · 통과 **0** · 실패 사유 narration.clear_all ×51 · plan sha `4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945`(전과 같음). 처음 코스 번호를 줄 통과 책이 없다 — 유닛 1~5 포함 개발 발행 없음. course-fit 155코스·31유닛·58책.
- **course-baseline --check**(기준 `course-baseline-20261222.json`): 같음 — 섬 1~2 코스 불변.

## 열리는 책 8차(2026-12-23) — 유닛 맞춤 이야기 31편·코스 표·검사 고칠 안

- **까닭(앱 9차)**: 12-22 연 읽어 줄 책 7권이 섬 1 아이에게 나오지 않는다. 새 규칙 — 구간 가 읽어 줄 책은 섬 1 유닛 낱말 순서에 맞춰 쓴다.
- **§1 27권 처음 나오는 코스**(`scripts/play/open-books/course-fit.mts` · 판정 = 앱 `readAloudChoice` 를 그대로 import · 배운 낱말 = 운영 채널 묶음 manifest 의 코스 차례 155·유닛 31 + 앱 `activityWords` · 전량 `reviews/r8/course-fit-27.json`): **15권이 섬 1 안에서 나오고 가장 이른 것이 41번째 코스** → 1~40 코스에 읽어 줄 책 0.

  | 처음 코스 | 책 |
  | --- | --- |
  | 41 (유닛 9) | Breakfast |
  | 46 (10) | Move Together(미리 1) |
  | 51 (11) | Animal Sounds(미리 1) · Big Small · Everyday Review |
  | 61 (13) | Animal Homes · Color Room · Look Listen |
  | 71 (15) | Opposite Play ★(미리 1) · Warm Cold |
  | 76 (16) | Family Trip ★ · Pip Snack ★(미리 1) · Feelings |
  | 91 (19) · 96 (20) | Hands Help · Together Review |
  | 안 나옴 12 | Count Picnic(have) · Feet Go(go) · Garden Trip·Island Review(look) · My Family ★·Snack Party ★(like) · Body Friends(쪽 글 없음) · I like ★ · Day with my doll ★ · I Lost My Puppy · My school uniform · We Play to Learn(섬 1 밖 낱말) |

  (★ = 12-22 개발 연 책. 7권 중 섬 1 안에서 나오는 것 3권, 모두 71~76번째)
- **§2 유닛 맞춤 이야기 31편**(유닛마다 한 편 · 4~8쪽 · 쪽마다 한 문장 · 그 유닛까지 배운 낱말+기능어 39 · 새 낱말 셋까지 · 질문 하나): 글쓴이 하위 에이전트 4(claude-opus-5-5, 병렬) · 지시 `own-stories/_UNIT_FIT_WRITE_PROMPT.md` · 검사기 `own-stories/unit-fit-check.mts`(앱 판정 그대로, 쪽·문장·낱말·그림·질문 모양·처음 코스) · 쪽 그림 = 기존 자체 이야기와 같은 방식(섬 낱말 그림 칸 1~2 나란히 또는 장면 그림 · 새 그림 생성 0). 새 낱말은 Pip 하나(유닛 2·6, 미리 만나기).
- **§3 두 AI 판정**(ai_review · 아이용·글그림 대조·질문 · `_UNIT_FIT_REVIEW_PROMPT.md`): Claude 서브에이전트(claude-sonnet-5-5) + Codex CLI(GPT-6) 따로.
  - 1회차 31: Claude 23 통과 · Codex 7 통과 → **둘 다 통과 7**. 탈락 까닭 대부분 「따로 놓인 두 카드 사이 관계(in/on)·그림에 없는 동작(말이 달린다)·개수(다리 하나에 legs)」 → 쓰기 지시에 「두 카드는 둘 다 보인다만」 규칙 추가, 24편 고쳐 씀(하위 에이전트 3).
  - 2회차 24: 둘 다 통과 20 · 탈락 4(「small red car」 크기 단서 없음 2 · 「Here is my leg and my foot」 → are · 「leg in a blue shoe」) → 문장 넷만 고침. 3회차 4: 둘 다 통과.
  - **최종 31/31 두 AI 통과** · 고정본 `own-stories/unit-fit-passed-20261223.json` · 판정 원문 `reviews/r8/unit-fit-r{1,2,3}-{claude,codex}.json`.
  - **처음 나오는 코스 다시 계산**: 낱말을 더하는 유닛 15개(1·2·3·4·5·7·8·9·10·11·13·15·16·19·20)는 **15/15 그 유닛 1일째**(코스 2·6·11·16·21·31·36·41·46·51·61·71·76·91·96 — 유닛 1은 2번째 코스, 「첫 유닛 끝 5번째 코스 안」 충족). 낱말을 더하지 않는 유닛 16개(6·12·14·17·18·21~31)는 **구조상 그 유닛 번호와 맞출 수 없다** — 앱 판정이 배운 낱말만 보므로 새 낱말이 없는 유닛의 이야기는 마지막으로 낱말이 늘어난 유닛에서 열린다. 가장 늦게(바로 앞 새 낱말 유닛) 열리게 썼다: 6→21(유닛 5) · 12→51 · 14→61 · 17·18·23→76 · 21·22·24~31→96. 1~40 코스 빈 곳은 메워짐(코스 2부터 유닛마다).
- **§4 쓰기 계획(쓰기 0 · 승인 대기)** — `own-stories/build-unit-fit.mts`, 사본 `reviews/r8/plan/`:
  - ① `library_books` 31행(source manual · source_id `own-unitfit-<unit>` · status ready · 발행 아님 · id 는 이야기 id 에서 정한 고정 uuid — 낭독 조각 id 를 넣기 전에 고정하려고) · `insert.sql` sha256 **`2a24bd0a6723f6e84065381477cb0e2b6d474ea40ed439a73def2dc46042e974`** · 되돌리기 `rollback.sql` `6bd0b973…5b00`(삭제 — 따로 승인) · DB 확인: own-unitfit 행 0 · 고정 id 충돌 0.
  - ② 쪽 그림 208장 3.37MB → Storage `book-reader-assets/own-stories/unit-fit-*/<sha>.webp` · `uploads.json` 목록 sha `a54a35cd…f9ce8`.
  - ③ 또렷한 벌 낭독(요청당 문장 4 이하): **50요청 · 149문장 · 12분 · 약 $0.16** · 장부 재사용 59문장(같은 글 클립) · 글 검사 걸림 0 · 범위 sha **`6d72bd315e9940f837483e808baf431711570e3fc04fe43328ff8fa2564fd8e5`**(요청 목록 `plan/narration-requests.json`). 하루 생산 70 몫 안.
  - ④ ①·② 적용 뒤(책 행이 있어야 검사가 돈다): 꾸러미 31(판 1 · level 1 · read_aloud 층 = 질문 하나 + 두 AI 기록 · 미리 만나기 Pip 은 낱말 클립 없어 `point_only`) + 카탈로그 쓰임 31 — build-r5 와 같은 길로 계획·sha 를 다시 내고 승인 받음. 개발 발행은 낭독 통과 뒤 관문(read-aloud-release-r6 길)으로.
- **§4 ①②③ 적용(12-23 사용자 「승인」)**: ② 쪽 그림 dry-run → 올림 199 · 같은 그림 재사용으로 이미 있음 9 → 다시 확인 208/208 · ① `insert.sql` sha `2a24bd0a…e974` 대조 후 관리 API 로 적용 → DB 31행·쪽 208·ready 31·고정 id 그대로 · ③ 범위 sha `6d72bd31…d8e5` 대조 후 `build-unit-fit.mts --enqueue --confirm-sha … --by user-chat-20261223`(대기열 잠금) → 요청 50 넣음·approved 50 · 다른 대기 항목과 열쇠가 같은 3조각은 그 항목 aliases 로(TTS 요청 추가 없음) → 대기 조각 146(요청당 4 이하, 생산 길) · 전체 승인 대기 생산 항목 70 · 앞 모습 scratchpad `unit-fit/queue-before-r8.json`. 되돌리기(rollback.sql)는 따로 승인.
- **§4 ④ 꾸러미·쓰임 계획(쓰기 0 · 승인 대기)**: 초안 = 하위 에이전트 4(claude-opus-5-5 · `bundle/_PROMPT.md` + 쪽 그림 목록 · 질문은 그려진 것만 · taught = 이야기 premeet · names 없음) → 하위 에이전트가 「글에만 있다」 의심한 쪽 셋(leg 칸 「My shoe is blue」 · eat 칸 빵 · 색 카드 red cup/car·brown dog)은 그림 파일을 직접 열어 맞음 확인. 선택표 `own-stories/decide-unit-fit.mts`(질문 = 이야기 질문 · 판정자 = 통과 회차의 Claude·Codex · 지어 쓴 판정 시각은 파일 시각) · `build-r5.mts` 에 own-unitfit 갈래(미리 만나기 = 이야기 premeet · 묶음 `theme:island-1-units` 차례 = 유닛 번호). 계획: **꾸러미 31(판 1 · 검사 31/31 통과 · 관문 남은 것 낭독뿐) · 카탈로그 새 행 31(play_usage 1-2 · ai_review) · 개발 발행 0** · Pip 2권 premeet pip(낱말 클립 없어 가리키기만) · **계획 sha `f5cc5023e246ad5d826c7ea96da60ccee4bd6e41eb6ca1a7c4058ec50e00af11`**(두 번 돌려 같음) · 사본 `reviews/r8/plan/{decisions,bundles-plan}.json`·`bundle-own/`. 쓰기 = `build-r5.mts … --commit --confirm-sha <sha> --actor <개발 제작자 uid> --backup <파일>`(삭제 없음 · 이미 꾸러미 있으면 건너뜀). 같은 제목 여럿(The Sun and the Moon 3 · My Yellow Shoe 2 · One, Two, Three 2 — 다른 유닛) — 책 행 제목은 승인된 그대로, 서가 구분은 묶음 차례로.
- **§5 검사 고칠 안**(main):
  - ①②③ `6b0ec9f56` — 숫자에 붙인 `+ =`(「1 +1 =6」「1+1=2」)도 plus·equals · 속도 낱말 수 = 말한 낱말(`spokenWordCount`, + = 한 낱말) · 낱말 클립 다시 듣기에서 소리 같은 말 짝 표(wear/where·high/hi·hear/here 등 29짝)만 같은 말로(문장 클립·묶음 받아 적기는 그대로).
  - ④ 흔들림 103(12-22 흔들림만 걸린 조각) 표본 20(낱말 6·또렷한 벌 11·이야기 1·이끎 2)을 원본 소리에서 운영과 같게 다시 자르고 **다른 모델 gemini-3.5-transcribe** 로 받아 적고(운영 받아 적기 gemini-3.8-flash · 2.5-pro 는 404) 높이 곡선(10칸·같은 요청 통과 조각 기준 반음)을 잼 — `reviews/r8/drift-sample-20.json`.
    - 다른 모델도 같은 말 14 · 소리 같은 말 1(whole→hole) · **다른 말 2(「7.」→six, 7.8반음 · 이끎 「Which birds are different?」→「Are the birds the same?」 -7.3반음 — 실제 문제)** · 429 2 · 다시 자르기 기준 없음 1.
    - 낱말 클립 높이 ±5~15반음은 한 낱말 억양(곡선 폭이 기준 폭 안) · 느낌·물음 문장 3.4~4.7반음은 곡선 모양 정상 · 크기 3.1~3.8dB 는 모두 받아 적기 일치.
    - **잣대(`6d5085c90`)**: 낱말 클립은 크기만 6dB · 문장 크기 3→4.5dB · 높이 3→5반음(중앙·아래 4분위 둘 다) · 말한 낱말 4 미만은 빠르기 안 봄. 12-22 사유로 다시 세면 흔들림 103 → 35(실제 문제 표본 둘은 여전히 걸림). 테스트 136/136.
- **17시 뒤**: 통과 책 올리기는 `--books` 목록을 준다(7차 결정) · 읽어 줄 책 관문 → 개발 열기. (결과는 아래 한 줄로 덧붙인다)
- **남은 것**: ④ 꾸러미·쓰임 쓰기 승인(sha f5cc5023…af11) · Body Friends 쪽 글 · 낱말을 더하지 않는 유닛 16개는 유닛 번호와 맞출 수 없음(코스 쪽에서 새 낱말을 더하거나, 그 유닛 활동 낱말을 판정에 넣는 앱 결정이 필요 — 이 세션 범위 밖).

## 열리는 책 7차(2026-12-22 밤) — 실패 원인·내일 몫·계약·코스 기준

- **결정(사용자)**: 6차 범위 밖 올리기 38권은 되돌리지 않는다. **publish 는 책 목록 없으면 거절** — main `917a9ca9b`(`publish()` bookIds 비면 예외 · cli `--book a,b` · `--books <파일>` · 시험 97/97). 목록 없이 `cli.mjs publish` → exit 1 「올리기 거절」 확인.
- **§1 12-22 실패 284 사유**(`reviews/r7-fail-284.json` · 분류 `reviews/r7-classify-284.mjs`, 대기열 판정 기록의 받아 적기 글로 다시 셈 · 소리는 다시 듣지 않음):

  | 사유 | 조각 | 판단 | 내용 |
  | --- | ---: | --- | --- |
  | 자르기 어긋남·이웃 문장 섞임 | 107 | 클립 나쁨 | 고침 길 또렷한 벌 79(Angry Akku·Akku 연작·도형/기계 목록) · 수 세기 `count/1-n` 17 · 이야기 벌 7 · 다시 듣기 섞임 3 · 낱말 1. 들은 말이 한 칸 앞/뒤 문장. 판정 사유에 이웃 섞임이 찍힌 것 38 |
  | 받아 적기 불일치(제 문장) | 26 | 나쁨 19 · 엄격 4 · 모호 3 | 나쁨: 낱말 더함(「A spider…」「Hmm, are…」)·말소리 없음 3·흉내말 다르게(「Taka dimi tai」). 엄격: 붙여 쓴 셈 기호 `1 +1 … =6` 1 · 한 낱말 다시 듣기의 소리 같은 말(wear/where · high/hi · hear/here) 3 |
  | 길이(pace) | 31 | 엄격 7 · 모호 17 · 나쁨 7 | 엄격: 셈 기호(+ =)를 낱말로 안 세서 느리게 잼(「1 + 2 = 3 snails」 → 말한 낱말로 0.65~0.79s) · 모호: 또렷한 벌 두세 낱말 문장 0.9~1.2s(「2 orange.」「0 Zero cats.」) |
  | 흔들림(높이·빠르기·크기) | 103 | 모호(소리 확인 필요) | 낱말 목록 31(한 낱말 높이 ±5~15반음) · 또렷한 벌 68 · 물음 억양(「How many fish?」) |
  | 낱말 끝 올림 | 17 | 클립 나쁨 | 목록 읽기 억양(lot·stop 8~12반음) |

  - **어제(12-21) 기준으로 다시 판정**: 오늘 새로 들어간 「통과 조각 하나씩 다시 듣기」(confirmSingles)에서만 걸린 9개가 통과 → 366/641(57%). 이웃 섞임 사유는 받아 적기 불일치와 함께만 붙으므로 통과/실패를 바꾸지 않는다.
  - **통과율이 떨어진 까닭 = 몫의 구성**: 생산 또렷한 벌 203/259(78%, 어제 300/394 76%)는 그대로다. 오늘은 고침 길이 206조각(또렷한 벌 46/187 = 25% · 수 세기 2/19)이고 낱말 클립 131(78 통과)이 처음 섞였다. 검사가 갑자기 엄격해진 것은 아니다(엄격 판정 확실분 11 + 어제 기준 9).
  - **고칠 안 — 검사**(제안 · 아직 안 고침): ① `normalizeWords` N5 셈 기호를 숫자에 붙은 것(`+1`·`=6`)까지 ② 속도 낱말 수를 말한 낱말(셈 기호 포함)로 ③ 낱말 클립 다시 듣기에 소리 같은 말 짝 허용(대본 낱말과 짝일 때만) ④ 흔들림 103은 표본 듣기 뒤 결정(낱말 목록은 한 낱말 높이 잣대가 맞는지).
  - **고칠 안 — 연출표·요청 묶음**: ① 고침 요청은 문장 6 이하(오늘 고침 요청 최대 19문장 · 자르기 어긋남 79/187) ② 목록 번호(「1.」「SQUARE 3.」)는 다음 항목 앞에 붙여 한 문장으로(번호 홀로 문장 금지) ③ 흉내말만 있는 문장(「CRAANKK!」「SHOOO!」)은 say_text 를 읽을 철자로 주고 앞 문장에 붙임 ④ 수 세기 `count/1-n` 은 요청당 5 이하 ⑤ 같은 조각이 두 번 자르기 어긋나면 한 조각 요청으로.
- **§2 내일(12-23) 17시 고침 몫 계획**(`scripts/play/open-books/fix-plan-r7.mts` · `reviews/r7-fix-plan.json`): 구간 가 읽어 줄 책 중 걸림이 또렷한 벌뿐인 **19권**(20번째 Body Friends 는 연출표 없음) · 남은 1문장 7권 → 2문장 6 → 3문장 3 → 4문장 3 · **19요청 · 40문장 · 요청당 최대 4문장** · 우선순위 0(재고 파일 없음 → 옛 차례 = 우선순위 먼저) · 옛 대기 고침 항목 18개는 막고(superseded) · 다른 책과 열쇠가 같은 6조각은 그 옛 항목에서만 뺌. **대기열 넣기 계획 sha `5ab7b954f0bfe4aa466799e8d622e541603e85d8a7521a8d736890a7d380046b`** — 넣지 않고 멈춤(넣기 = `--enqueue --confirm-sha <sha> --by <누가>`, 대기열 잠금 · 17시 전에).
- **§2 넣음(12-23 사용자 「승인」)**: 다시 돌려 sha 같음 확인 → `--enqueue --confirm-sha 5ab7b954… --by user-chat-20261223` → 새 요청 19(우선순위 0 · approved) · 옛 항목 막음 18 · 조각 뺌 3항목 6조각 · 바뀐 옛 항목 21(=18+3) · 앞 모습 scratchpad `r6/queue-before-r7.json`. 내일 차례 대조: 고침 길 대기 앞 20 중 r7 19. 보정: 계획 안 두 책 문장이 다른 계획 책과 열쇠가 같아 enqueue 가 뺐는데 책 사이 aliases 가 없어 → `fix-plan-r7-alias.mts` 로 그 조각에 aliases 2 더함(TTS·요청 추가 없음) → r7 조각+별칭 40/40.
- **§3 「가리킬 것 없음」**: 계약 §31 에 관문 쪽 규칙만 있었다. 계약 §30 에 앱 규칙 한 줄 + **판 13**(그 쪽은 그림만 보여 주고 넘기기 · 가리키기 물음·소리·기록 없음 · 칸 변경 없음). 확인: 앱 `picture-walk.ts`@f6316fb1d 는 `walk` 층을 읽지 않고 `wordless.scenes` 낱말로 가리킨다 — 지금 앱은 「가리킬 것 없음」 쪽에도 가리키기를 내고, 관문이 판정한 `walk.points` 와 다른 낱말을 가리킬 수 있다(앱 세션 몫).
- **§4 섬 1~2 코스 기준(읽기만)**: `scripts/play/open-books/course-baseline.mjs` → `reviews/course-baseline-20261222.json` — 운영 채널 발행 묶음 `colors-race-01-release@1`(묶음 sha `2d2784836db0…` · 섬 1 · 단원 31 · 코스 155 · 퀴즈 31 각각 정규 JSON sha256) · 운영 승인 책 꾸러미 23 `elements_sha256` · main 파일 5(island-one · guide-words · voice-g1 · narration-directions · today-book-shelf; picture-walk 는 main 에 없음 = null). 대조 `--check <기준>`(다르면 exit 1) — 자기 대조 「같음」.
- **남은 것**: 내일 고침 몫 넣기 승인(sha 위) · 검사/연출표 고칠 안 결정 · 흔들림 표본 듣기 · Body Friends 연출표 · 운영 후보 묶음(가 읽어 줄 책 10권 되면).
- **모름**: 흔들림 103이 실제 소리 문제인지(듣지 않음) · 앱이 `walk` 층을 언제 읽게 되는지.

## 열리는 책 6차(2026-12-22 저녁) — 낭독을 받아 섬 1을 연다

- **실행자 돌았다**: 사용자가 이 세션에 명령을 직접 보내(`VOICE_GEN_APPROVED=1 … cli.mjs run`, 17:11 시작 · 이번 한 번 이 세션이 실행) 12-22 몫 90요청(생산 70·고침 20) · 통과 조각 357 · 실패 284 · 남은 요청 207 · 실행자 어림 끝 2027-01-01. 판정은 오늘 main 에 들어간 이웃 문장 검사(`verify.mjs neighbourBleed`) 포함.
- **올리기**(사용자 지시 「통과한 책을 읽어 줄 책 관문에 올린다」): 연출표 99권(narration-directions 12 · stem 10 · own-story 30 · asb-r5 5 · na-partial 54)으로 `publish.mjs` → 꾸러미 **64 씀**(모두 draft · 그중 8은 옛 이끎 개발 발행본) · 빠진 쪽 35(page_sentence_mismatch). 앞 모습 scratchpad `r6/publish-backup-before.json`. 운영(approved 23) 꾸러미 교집합 0.
- **읽어 줄 책 관문 → 개발 발행 7**(`scripts/play/open-books/read-aloud-release-r6.mts`, 계획 sha `5be9744b…`, `devGateFor` 파일 sha 대조 포함): Family Trip · Snack Party · My Family · Opposite Play · Day with my doll · I like · Pip Snack. 남은 후보 20권은 `narration.clear_all`(또렷한 벌 문장 모자람)만.
- **그림 산책 3회차**(승인 sha `5b4a2b34…`): I know colours(1쪽 girl) · Lost Toy(6쪽 bus) 새로 열림 · The Little Red String(3쪽 tree · 5쪽 「가리킬 것 없음」) · I Am a Girl(0쪽 girl) 다시 발행. 앞 모습 `r6/walk-r3-backup.json`.
- **구간 가 재고**(대시보드 `devOpenCountByGroup`): 개발 열림 읽어 줄 책 7 · 그림 산책 12 / 초안 읽어 줄 책 20(낭독만 남음) / 운영: approved 꾸러미 23(구간별로 나눠 세지 않음 — 오늘 건드린 것 0).
- **운영 후보 묶음**: 구간 가 읽어 줄 책 개발 7 < 10 → 아직 요청 안 함. 그림 산책 12는 따로 한 묶음 후보.
- **12-31 어림**: 남은 20권은 또렷한 벌 문장만 남음 · 내일(12-23) 고침 몫 20(`scripts/kids/voice/fix-list-20261223.json`, 한두 문장 남은 책 먼저) + 생산 몫 → 실측 통과율(오늘 357/641 ≈ 56%, 어제 ≈76%) 기준 12-24~12-26 에 구간 가 읽어 줄 책 10권 넘김 어림. 실행이 하루 밀리면 하루씩.
- **다음 음성 범위(준비만)**: sha `c8acf2b0…` 15요청(이끎 영어 · 영어 한마디 26 · 구간 나 일부 찬 책 45문장) — 섬 1 낭독이 끝난 날 다시 세어 승인 요청.
- **독립 검토**(Codex gpt-6.3-astra ai_review + Claude 직접 측정):
  1. 7권 문장 클립 53/53 내려받아 sha256 일치 · 무작위 20조각을 실행자(gemini-3.8-flash)와 다른 `gemini-transcribe-1` 로 받아 적어 20/20 일치 · 이웃 문장 섞임 0. Codex: 발행 표시·page_words·질문 해시·두 AI 동의·미리 만나기 PASS, 권리·쓰임·원본 삽화는 elements 밖이라 **UNKNOWN**(관문 `devGateFor` 는 DB 원본으로 통과). 표본에 Day with my doll 없음.
  2. main 통합 e41ceb5a5 = `scripts/kids/voice/**` 14파일뿐 **PASS**.
  3. 쓰기 범위 — 산책 4 · 발행 7 **PASS** · 올리기 64 **FAIL(범위 넘음)**: 후보 27 밖 38권(옛 이끎·구간 나 일부 찬 책 등)도 누적 장부 통과 클립으로 갱신됨(올리기 스크립트에 책 제한을 두지 않음). 영향 확인: 모두 draft 이거나 옛 이끎 개발 발행 8권 — 그 8권은 올리기 전후 관문 결과가 같거나 나아짐(How Do You Sleep? 낭독 다 참) · 운영 0. 되돌리기는 DB 쓰기라 하지 않음 — 사용자 판단 대기.
  4. 운영 꾸러미 23 교집합 0 · 옛 녹음 색인(voice-g1.json) 바뀐 해시 0(더함만) · 기존 문장 녹음 해시 449 유지 · **쪽 녹음 1개 참조 바뀜**: Where is my bat? 6쪽 clear(꾸러미 10a12e6a, draft, 새 통과 클립으로 교체 · 옛 파일 지우지 않음). 섬 1~2 코스 전후 대조 자료 없음 → UNKNOWN.
- **남은 것**: 구간 가 20권 또렷한 벌 · 고침 몫 실패 기록 다시 넣기(enqueueFixes) · 운영 후보 묶음(10권 되면) · 다음부터 올리기는 책 목록으로 제한.
- **모름**: 앱이 「가리킬 것 없음」 쪽을 그림만으로 다루는지 · 섬 1~2 코스 불변(전후 자료 없음) · 오늘 통과율이 어제보다 낮은 까닭(실패 284 사유 분석 전).

**실행자(12-22 08:00 KST)**: 오늘 몫(17:00 시작) 아직 안 돎 · 마지막 실행 12-21 몫 90요청(통과 409쪽/실패 126 ≈76%) · 대기 승인 항목 r4 53(자체 이야기 또렷한 벌) · 이 세션 `run` 0 · 17:30 에 다시 봄(안 돌았으면 「오늘 몫이 쓰이지 않았다」+ 아래 명령).

## 열리는 책 5차(2026-12-22 아침) — 관문 나눔 · 두 AI 판정 · 쓰기 계획

- **승인 뒤 적용(08:10)**: 쓰기 sha `1fb36977…` — 꾸러미 37 저장(읽어 줄 책 27 r1 · 그림 산책 10 r1→r2, 앞 모습 scratchpad `backup-r5-before.json`) · 새 본문 5 `play_usage` · **그림 산책 10권 개발 발행**(`dev_gates ['picture_walk']`). 카탈로그 새 행 22는 `library_seed_catalog_source_check` 에 manual 이 없어 첫 행에서 거절(쓰인 것 0) → 같은 sha 의 부분집합으로 그 22행만 빼고 적용(`--except catalog_insert`). 음성 sha `b9916ea7…` 9요청 대기열·승인 표시(실행 0).
- **자체 이야기 쓰임 자리**: 스키마를 바꾸지 않고 책 행 `curation_metadata.play_usage` 에서 읽게 함(`usageMetaOf`, 40c1e1c84). 쓰기 `own-usage-r5.mts` 계획 sha `4f22825f…`(22편, 키 하나) — **승인 대기**.
- **독립 검토 (1)(4)(Codex GPT-6, ai_review)**: (4) PASS — 계획 sha 재계산 일치, 쓰기 = 꾸러미 37·쓰임 5·개발 발행 10, 카탈로그 새 행 0, 승인 밖 쓰기 증거 없음. (1) 기계 조건(아이용·권리·쪽 그림·쓰임 두 AI·쪽마다 하나·walkPointsSha 결속) 10권 모두 PASS, 표본 4권 그림 실물에서 2권 지적 — The Little Red String 3·5쪽 balloon(나무보다 작음) · I Am a Girl 0쪽 ball(팔에 일부 가림). 제작 쪽(Claude)이 그림을 다시 열어 봄: 풍선은 흰 바탕에 빨간 줄로 또렷하고 이야기 주제 물건, 공도 흑백 무늬로 알아볼 수 있어 가리키기는 가능하다고 봄 — 다만 「가장 크게」 기준엔 못 미침. 발행은 그대로 두고 두 권 세 쪽을 3회차(갈린 2권과 함께)에 다시 맞춘다. 발행 해제는 DB 쓰기라 하지 않음.
- 낭독 올리기: 연출표 `asb-r5-directions.json`·`own-story-directions.json` 은 이 가지에 있다 — 실행자 몫이 끝나면 `publish` 에 이 연출표를 넘겨야 한다(main-serving 에는 없음).

- **관문 나눔**(144b20b4a · 계약 판 11): 읽어 줄 책 관문 일곱 · 그림 산책 관문 · 이끎은 읽어 줄 책 통과 위에만(`dev_gates`). 재고·대시보드·`loadDevOpenBooks`(guide-server `guideReadable`)·개발 발행이 같은 판정을 쓴다. 권리는 `openBookRightsOk`(CC BY 또는 manual 자체 저작물 정확한 표기, c105bb300) — 이끎 권리는 그대로.
- **두 AI 판정**(ai_review, Claude claude-opus-5-5 · Codex GPT-6): 1회차 따로(아이용·쓰임 aloud 1-2·글그림 대조·질문 둘·가리킬 것) → 2회차 교차(Codex 가 Claude 질문을 정답 모른 채 풀기 54문항 · 서로의 가리킬 것 71쪽 확인).
  - 자체 이야기 30 → **22 통과**. 탈락 8: Animals·Colors·Things(쪽마다 같은 그림 → Claude 쓰임 disagree) · Numbers(컵 수 어긋남, 둘 다 reject) · Dress Up·First Picnic·My Room·Outside Review(Codex 글그림 reject — 이유 글이 깨져 다시 판정 필요).
  - 새 본문 16 → **5 통과**(I like · My school uniform · Day with my doll · We Play to Learn · I Lost My Puppy). 11권은 두 AI 모두 글그림 reject(그중 5권 쓰임 disagree) → 낭독 몫 안 씀.
  - 그림 산책 12(My parents 제외) → **10 통과**. 한 쪽씩 갈린 2권: I know colours(1쪽 hand/arm) · Lost Toy(6쪽 watermelon/market) — 3회차 감.
- **쓰기 계획**(`scripts/play/open-books/build-r5.mts` dry-run, 실제 `checkBundleAgainstBook`·`evalOpenBook`): 꾸러미 37(읽어 줄 책 27 새 꾸러미 + 산책 10 새 revision) 모두 검사 통과 · 읽어 줄 책 남은 조건 = 낭독(또렷한 벌)뿐 · 산책 10 관문 통과 · 카탈로그 새 행 22(자체 이야기 쓰임) + play_usage 5(새 본문) · 산책 개발 발행 10. 계획 sha `1fb36977…` — **승인 대기, 쓰기 0**. 산책 10권은 저장 RPC 가 r1 행을 UPDATE(새 행 아님) — 앞 모습을 파일로 남긴 뒤 고친다.
- **독립 검토(Codex GPT-6, ai_review)**: (2) 운영 관문·이끎 권리 PASS, 이끎 관문 표시 FAIL 3건 · (3) 무작위 10권 질문 근거 PASS · (5) 섬 1~2 코스·옛 녹음 해시 PASS · 쓰기 경로 FAIL 2건(산책 행 덮어쓰기 보호·발행 결속) → 46928836e 에서 모두 고침(테스트 113 통과). (1)(4)는 쓰기 뒤.
  - 미리 만나기: 자체 이야기 9편(go·look·like·have·drink·moo)은 클립이 없어 `point_only`(가리키기만)로 연다. 다음 음성 범위에 `word/{drink,go,have,like,look,moo}` 포함.
  - 낱말 수: 두 셈 일치 26권, We Play to Learn 만 13/11 로 갈려 `word_count` 비움.
- **새 음성 범위**(`voice-scope-r5.mts --only` 5권): 9요청(낭독 6 · 이끎 영어 2 = 7권 21클립 · 낱말 1 = 6클립) · 약 5.2분 · 약 $0.07 · sha `b9916ea7…` — **승인 대기, 대기열 넣기 0**.
- **12-31 어림**(하루 생산 70요청 기준, 실측 통과율 76~80%): r4 53 + r5 9 = 63요청이 하루 몫 안 → 실행자가 12-22 17시 몫을 쓰면 12-23 고침 몫까지 자체 이야기 22·새 본문 5의 또렷한 벌 대부분, 12-24 안팎 개발 발행 가능. 12-31 까지 남는 몫 ≈ 6일 × 70. 실행이 하루 밀릴 때마다 하루씩 밀린다.
- **main 겹침**: 이 가지가 고친 `scripts/kids/voice/queue/**` 10파일·`gemini-tts.mjs`(+테스트)·`own-story-directions.json` — main 은 merge-base 91717328 이후 `scripts/kids/voice` 를 고치지 않음 → 작은 가지로 깨끗이 합칠 수 있음(`loadOrder` 는 main 에 `scripts/play/stock` 이 없으면 null). 합치지 않음.
- **구간 가**: 읽어 줄 책 개발 열림 0(낭독 대기) · 그림 산책은 승인 뒤 10.
- 실행자 예약 명령(사용자가 돌림, main-serving): `VOICE_GEN_APPROVED=1 node scripts/kids/voice/queue/cli.mjs run` (한국 17시 뒤).


**2026-12-22 아침 · 4차(답 받음): 마 적용(자체 이야기 30권 DB·쪽 그림 165객체) · 다 대기열 53항목 승인(sha 0ef2a0b0, 사용자 실행자가 보냄) · 라 16권 들여옴 · 나 막힘(그림 산책 이끎 꾸러미·소리 없음) · 바 보류 · 개발 열림 가 읽어 줄 책 0**
**하루 낭독 완성 책 수(두 벌·모든 문장): 0** (12-22 이 세션 TTS 0) · 또렷한 벌만 끝난 책 7권(12-17 2 · 12-18 3 · 12-19 2).

## 열리는 책 4차 — 답 받은 뒤(2026-12-22 아침)

### 받은 답과 한 일

| # | 답 | 한 일 |
| --- | --- | --- |
| 가 | 실행자 pid 22812·144항목은 사용자가 건 것 · 그 하나만, 이 세션은 돌리지 않음 | 이 세션 `run` 0. 대기열은 main-serving `scripts/kids/voice/queue/queue.json`(사용자 실행자 자리). 12-22 확인 때 pid 22812 는 떠 있지 않음 · `.run.lock` 없음 |
| 나 | 승인 · 개발 제작자·검수 계정을 개발 DB 에만 | **막힘 — 쓰지 않음.** 그림 산책 13권 모두 개발 발행 관문 사유 `guide`(이끎 꾸러미 없음). 이끎을 넣어도 관문의 「소리 완비」(이끎 영어 클립)가 새 음성 생성이라 승인 다 범위 밖 · 서로 다른 검수 행위자 셋 필요. 계정 설정은 키 이름만 확인(값·비밀번호 읽지 않음, 로그인 0). 자체 이야기 30편 꾸러미도 같은 관문 재료(이끎·미리 만나기 premeet)가 먼저라 넣지 않음 |
| 다 | 승인 · 섬 1 세 권 남은 문장 + 자체 이야기 30편 또렷한 벌 · plan sha 한 번 보여 주고 진행 | `narration-scope.mts` 로 범위 고정 **sha `0ef2a0b07141b4ae9407ecaa42bf9b8d7c086c7b01e2f983e8390508094c6c35`** = 54요청 · 225문장 · 15분 · $0.20(세 권 24요청·39문장 — Cats 는 요청당 1문장 / 자체 이야기 30요청·186문장 · 장부 재사용 56). 사용자 실행자 대기열에 priority 0 으로 **53 넣음(1 은 이미 대기 중) · 그 53 만 approved** · `q.approvals` 한 줄(by user-chat-20261222-approval-da). 넣기 전 대기열 사본은 스크래치. 자체 이야기 연출표 `scripts/kids/voice/own-story-directions.json` |
| 라 | 승인 · 5권 먼저, 이어서 14권 | `import-r4-asb.mts`(뒷표지 라이선스 asbLicense → 카탈로그·library_books queued → `reprocess-book --commit`). **5권: ASB 4권 ready**(I Lost My Puppy 14쪽 · Can you see them? 11 · What Is Green 4 · What Colors Do You Like? 12 — 모두 CC BY 4.0 「Creative Commons: Attribution 4.0」, 그림 모두 book-reader-assets 보관) · **Let's Count Birds(Bloom) 못 함 — `BLOOM_API_KEY` 없음**. **14권: 12 ready**, 2권(My Picture Reading Book 9761 · Domestic Birds 9733)은 뒷표지에 글 작가가 없어 처리기가 출처를 만들지 못함 → `failed` 표시. Friends(49583)는 3차 중복 판정대로 넣지 않음. 결과 `scripts/play/sourcing/import-r4-asb.result.json`. 두 AI 아이용·쓰임 판정·이끎 10권은 아직(꾸러미 초안부터 필요) |
| 마 | 승인 · insert.sql(a447162a…) + 쪽 그림 190장 | sha 일치 확인 → 쪽 그림 190장(내용 주소 165객체, 같은 그림 재사용 25) 해시 대조 뒤 `own-stories/` 에 올림(`upload-pages.mjs`, 재확인 190/190 있음) → insert.sql 그대로 적용(관리 API). DB: own-island1 30행 · 190쪽 · status ready |
| 바 | 보류 | 하지 않음. 섬 2 꾸러미 세션이 끝나면 다시 묻는다 |

### 보완 (2026-12-22 아침) 반영
1. 미리 만나기 낱말 `scripts/play/own-stories/premeet-teach-words.json` — **고침: 4차 앞 기록의 「19편 통과 · 11편 밑」은 잘못 셌다. 실제 18편 통과 · 12편 밑**(핍 간식 88.9% 를 빠뜨림). 12편 모두 모르는 뜻 낱말 원형이 하나(have·like·go·look·drink·moo) → 편당 한 낱말 미리 만나기 · `readAloudRatio(…, premeet≤3)` 로 30편 모두 100%. 고쳐 쓸 편 0.
2·3. 빈칸 규칙·DB 쓰기 사전 승인 — 이 차례의 DB·Storage 쓰기는 모두 위 답(라·마)의 범위다.

### 구간 가 읽어 줄 책 수(운영 · 개발 · 초안)
- 운영 0 · 개발 0 · 초안: 자체 이야기 30(DB ready · 또렷한 벌 대기열 승인) + 섬 1 글 있는 책 3(남은 문장 대기열 승인) + 새 본문 16(들여옴 · 판정 전).
- 10권 미만이라 「검수 한 장」 운영 후보 묶음 없음.

### main
- 앞서 잡혀 있던 잠금(pid 15392)이 풀린 것을 확인하고 잠금을 잡아 ① 문서 43개만 한 커밋 **`e21628871`**(모두 `docs/vocaflow-2.0/*.md`, 내용 변경 없음) → 잠금 해제.
- ② 다른 세션 추적 변경 33개가 그대로라 **통합하지 않음**(목록은 아래 앞 기록과 같음). push 없음.

### 남은 것
- 나: 그림 산책 13권 이끎 꾸러미(찾기·세기) → 두 AI 쪽 주석 확정·역할 검수 → 이끎 영어 소리(새 음성 승인 필요) → 개발 발행. 자체 이야기 30편 꾸러미(미리 만나기 포함).
- 라: 16권 꾸러미 초안 → 쓰임 초안 → 두 AI 아이용·쓰임 판정 → 이끎 10권. Let's Count Birds 는 Bloom 열쇠가 있어야 한다.
- 다: 사용자 실행자가 다음 몫(한국 17시 뒤)에 보내면 publish(또렷한 벌) — main-serving 의 대기열 코드에는 이 브랜치의 이웃 문장 검사·한 조각 다시 받아 적기가 아직 없다(통합 전).
- main: ② 정리 뒤 이 브랜치 통합.

### 모름
- pid 15392(앞서 main 잠금) 주인 · ② 파일 대부분의 소유 세션 · 사용자 실행자가 언제 다시 도는지.

## 열리는 책 4차 — 답 빈칸 때(2026-12-22 새벽 · CLAUDE_CODE_PLAY_OPEN_BOOKS_ROUND4_INSTRUCTION)

### 받은 답과 한 일

사용자 메시지 「승인 답: 가 __ / 나 __ / 다 __ / 라 __ / 마 __ / 바 __」 — **여섯 모두 빈칸이라 답이 없는 것으로 보았다.** 지시문 0 「이 지시문 자체는 승인이 아니다」대로 가~바 아무것도 하지 않았다(마 SQL·Storage 190장·바 DDL·큐 실행·들여오기·개발 발행 0). 준비물은 3차 표 그대로(sha 변경 없음).

DB 확인(읽기만 · 12-22): `own-island1-%` 행 0 · `play_bundle_releases` check `channel = 'default'` · 발행 행 1 · `play_book_bundles` 마지막 갱신 2026-12-20 08:53 UTC — 이 차례 DB 쓰기 0.

### 정한 것 반영(보완 2026-12-22)

1. **읽어 주기 기능어 목록** `scripts/play/own-stories/read-aloud-function-words.json` — 39개(대명사·한정사·지시어·be/조동사·전치사·접속사 + 정본이 보기로 든 `see`). like·look·have·go·up·down 같은 뜻 낱말은 넣지 않았다. `known-ratio.mjs` 에 `readAloudRatio`(기능어 뺀 뜻 낱말 비율) 추가 · `--file` 출력에 함께 표시. 혼자 읽기 `knownRatio`(모든 낱말)는 그대로. 회귀 `__tests__/read-aloud-ratio.test.mjs` 3/3.
   - 자체 이야기 30편 읽어 주기 적합도: **95% 이상 19편** · 밑 11편 — 뜻 낱말 have(첫 소풍 65.0% · 세는 소풍 73.7%) · like(가족 61.5% · 간식 파티 64.3%) · go(함께 움직이기 81.8% · 발 68.8% · 가족 나들이 86.7% · 반대말 놀이 90.5%) · look(정원 77.8% · 섬 복습 75.0%) · drink(핍 간식 88.9%) · moo(동물 소리 90.9%). 이 동사들은 섬 1 에서 가르치지 않는 뜻 낱말이라 목록에 넣지 않았다. 11편은 그 낱말을 빼고 고쳐 써 두 AI 재검수하거나, 섬 1 뒤 구간으로 둘지 정해야 한다(미정).
2. 탈락 2편(핍 소풍 · 밤낮)은 버렸다(통과 파일에 없음 · 되살리지 않음).
3. 앞 단계 DB 쓰기(낱말 수 597 · 묶음 223 · 그림 산책 13행)는 그대로 둔다. **「삭제 외 쓰기 자동 승인」 메모의 자리**: Claude Code 자동 메모리 `C:\Users\kille\.claude\projects\d--workspace-Vocaflow-main-serving\memory\auto-approve-recommended.md`(2026-12-08 다른 Claude 세션 `905db383…` 이 사용자 지시를 받아 적음 — 「같은 날 후속 지시: DB 작업도 삭제 외에는 자동 승인」). 저장소 문서가 아니라 이 PC 의 Claude 메모리다. 12-22 이 메모를 고쳐 「DB 쓰기는 종류 무관 쓰기 전 승인」으로 바꿨다(인덱스 MEMORY.md 한 줄도).

### 구간 가 읽어 줄 책 수

| 출처 | 운영 | 개발 | 초안 |
| --- | --- | --- | --- |
| 섬 1 자체 이야기 | 0 | 0 | 30(DB 밖 · 읽어 주기 적합 19 · 낭독 0) |
| 기존 섬 1 글 있는 책 | 0 | 0 | 3(낭독 미완) |
| 그림 산책(글 없음 · 읽어 줄 책 아님) | 0 | 0 | 13 |
| 새 본문(라) | 0 | 0 | 0(들여오지 않음) |

10권이 안 돼 운영 후보 묶음·「검수 한 장」 맨 위 올림은 하지 않았다.

### main 통합 — 못 함

- `Vocaflow-main-serving` 잠금: `claude` pid 15392(살아 있음 · 2026-12-22 02:56 KST 시작 · 이 세션 프로세스 아님) → 남의 잠금이라 읽기 전용. **① 문서 커밋도 하지 않았다.**
- ① 조율 세션 문서 43개(대기): 수정 `PLAY_EXPANSION_DESIGN.md` · `PLAY_GROWTH_DESIGN.md` + 미추적 `CLAUDE_CODE_PLAY_*_INSTRUCTION.md` 26 · `PLAY_*_DESIGN.md` 14 · `PLAY_GAME_ART_PROMPTS.md`.
- ② 그 밖(건드리지 않음): 추적 수정 33 — `apps/web/src/app/(main)/library/books/page.tsx`·`lib/library/{genres,catalog/rights-apply,__tests__/recommend-books.test}`(도서관 · 소유 모름) · `lib/textbook/range/*` 4 + `scripts/textbook/full-review.py`(교재 범위 · 모름) · `scripts/lcp/sourcing/**` 4(LCP 소싱 세션) · `scripts/kids/letter-island/{letter-island-release.bundle.json,review-request.json}`(섬 2 꾸러미 고치는 세션 · 모름) · `apps/web/src/lib/play-content/voice-g1.json` · `apps/web/tsconfig.json` · `docs/proposals/segment-design.inbox.md`(구간 설계 세션) · `docs/reports/vcb-compose-*.md` 2 · `docs/vocaflow-2.0/{PLAY_CONTRACT_HANDOFF,PLAY_VISUAL_STYLE,PLAY_VOICE}.md` · `output/claude-team/**` 8 · `scripts/audit/*.result.json` 2. 미추적 약 29,300개(`.local/` · `output/codex/**` · `.vfc-runs/**` 등).
- `PLAY_CONTRACT_HANDOFF.md` 겹침: main 미커밋 13줄(판 4 `elements.next_app` · 12-16 요청 두 행 · 판 기록 4행)은 **이 브랜치에 이미 커밋된 내용의 일부 사본**이다(판 4 를 넣은 커밋 `af44456be` · 이 브랜치 판에 판 4·next_app·두 요청 행 모두 있음, 그 뒤 판 6~7·§28 까지 더 있음). **맞는 판 = 이 브랜치(feat/play-method-admin)**. main 미커밋 사본은 병합 때 같은 줄 충돌을 낼 수 있어 그 주인이 버리거나 커밋해야 한다. push 없음.

### 독립 검토 4차(Codex GPT-6 · ai_review · 커밋 e02355de9)

1 PASS(기능어 39개 · see 는 정본 보기 · 뜻 낱말 없음 · knownRatio 본문 변경 0) · 2 PASS(대상 없음 — 읽어 줄 책 운영·개발 0) · 3 PASS(diff 에 DB·계정·내려받기·음성 없음 · DB 읽기 확인과 일치) · 4 PASS(letter-island·play-content·public/kids/media 변경 0) · 5 해당 없음(main-serving 문서 커밋 안 함 · 그 사이 main 에 다른 세션 커밋 9e20f5f14·566dafdaa).

### 남은 것
- 승인 여섯의 실제 답(가~바). 마 → 다 → 라 → 나 → 가 → 바 차례(지시 2).
- 읽어 주기 95% 밑 자체 이야기 11편 처리 결정.
- main 잠금(pid 15392) 풀림 + ② 정리 뒤 ① 문서 커밋·통합.

### 모름
- pid 15392(main 잠금)·pid 22812(대기열 실행자)·승인 sha `e016f72a…` 를 누가 걸었는지.
- ② 파일 대부분의 소유 세션.


## 열리는 책 3차(2026-12-21 밤 · CLAUDE_CODE_PLAY_OPEN_BOOKS_ROUND3_INSTRUCTION)

### 승인 여섯 — 답과 한 일

같은 메시지로 여섯을 물었다(23:2x KST). **답 아직 없음 → 여섯 모두 아무것도 하지 않았다**(DB·Storage·계정·열쇠·음성·내려받기 0).

| # | 무엇 | 답 | 한 일 · 준비물 |
| --- | --- | --- | --- |
| 가 | 실행자 pid 22812 · 승인 sha `e016f72a…` 144항목이 사용자가 건 것인지 | 모름(대기) | 항목 144(12-19·12-21 추가) · 보냄 70+70 · 상태 고침 77 · 끝 61 · 갈림 2 · 대기 4 · 68권. 대기열 `approved` 기록은 sha `1ff1d8cd…`(18요청 · 12-16) 하나뿐 — e016f72a 의 승인 기록은 저장소에서 못 찾음 |
| 나 | 개발 제작자·검수 계정으로 꾸러미 쓰기 | 대기 | 계정 설정 파일은 읽지 않았다 |
| 다 | 새 음성 범위(섬 1 세 권 남은 문장 · 자체 이야기 30편) | 대기 | 추정 약 71요청(자체 이야기 245문장 ≈32 · 세 권 39문장 문장당 1) · 지금 값 약 $0.64(12-31 뒤 두 배). 자체 이야기는 DB 밖이라 `cli.mjs plan` sha 는 마 적용 뒤 고정 |
| 라 | 새 본문 들여오기(5권 → 14권) | 대기 | 5권 = I Lost My Puppy · Can you see them? · What Is Green · What Colors Do You Like?(ASB, 「You are free to download, copy, translate or adapt…」 CC BY 4.0) · Let's Count Birds(Bloom, 「Copyright © 2022, SIL LEAD, Inc. CC BY 4.0」). 파일 크기 모름(내려받지 않음) |
| 마 | 자체 이야기를 꾸러미로(DB 쓰기) | 대기 | `scripts/play/own-stories/approval-ma/insert.sql` sha256 `a447162a…2fd62b`(30행 · status ready) · 되돌리기 `rollback.sql` `c01f0b84…04bd00` · 올릴 쪽 그림 190장 4.9MB `uploads.json` |
| 바 | 개발 전용 꾸러미에 섬 2 | 대기 | `scripts/play/bundle/dev-channel/ddl.sql` `fd4857d5…c20ae6`(채널 check 에 'dev') · 넣기 틀 · 되돌리기 `3a6e2192…f1b235`. 섬 2 꾸러미(61유닛 = 섬 1 31 + 섬 2 30)는 **다른 세션이 main 에서 고치는 중**(manifest sha 3e69e9e6… → 147cac07…, 미커밋)이고 검수자 ≠ claude 검수 기록이 없다 — 그 둘이 끝나야 SQL 의 sha 를 고정한다 |

### 1. 섬 1 자체 이야기 — 두 AI 통과 30편

- 33편 중 32편 글을 썼다(해와 달은 그림 한 장 — 쓰지 않음). 쪽마다 그림 칸을 열어 보고 1~2문장 · 4~8쪽 · 되풀이 문형.
- 검수: Claude(claude-opus-5-5) · Codex(GPT-6) 따로, 그림을 열어서. 1차 일치 17편 → 걸린 15편을 한 번 고쳐 다시 검수 → 13편 더 통과. **통과 30편**, 탈락 2편(핍 소풍 — 그림에 덥고 추운 기색 없음 · 밤낮 — 해·달과 화살표가 따로인 카드). 두 번째 고침 뒤 멈춤(같은 원인 두 사이클 규칙).
- 가장 많이 걸린 까닭: 따로 놓인 두 카드 사이 관계(in · on · 손에 듦)를 글로 말함 — 고친 판은 카드마다 보이는 것만 말한다.
- 아는 낱말 비율(그 유닛을 마친 섬 1 아이 · 선언한 사이트 워드 포함): 28편 100% · 핍 간식 95.7% · 동물 소리 96.6%. **사이트 워드를 빼면 26~63%** — 섬 1 은 사이트 워드를 가르치지 않는다(`sight-words.json` 비어 있음). 편마다 넷까지 선언한 사이트 워드(i · see · a · the · my · is · here …)를 섬 1 에서 언제 가르칠지는 사용자 결정 거리.
- 파일: `scripts/play/own-stories/stories-passed-20261221.json` · 검수 답 `answers/r1|r2/` · 비율 `known-ratio.mjs` · 쪽 그림·SQL `build-books.mts`.
- 옛 SAPI 녹음·발행 코스 이야기 활동은 건드리지 않았다. 아직 DB 밖·낭독 없음이라 **읽어 줄 책으로 세지 않는다**.

### 구간 가 읽어 줄 책 수(원천별)

| 원천 | 운영 | 개발 | 초안(낭독 남음) |
| --- | --- | --- | --- |
| 이미 들여온 그림책(섬 1 쓰임) | 0 | 0 | 3 |
| 새 본문 후보(라) | 0 | 0 | 0(들여오기 대기) |
| 자체 이야기(마·다) | 0 | 0 | 0(30편 글 통과 · DB 밖) |
| 합계 | **0** | **0** | 3 |

### 재고 표(23:1x KST 재측정 · `band-stock.mts`)

| 구간 | 최소 | 읽어 줄 책 운영 · 개발 · 초안 | 그림 산책 운영 · 개발 · 전체 | 막힘(낭독 · 쓰임 · 관문) |
| --- | --- | --- | --- | --- |
| 가 섬 1 | 30 | 0 · 0 · 3 | 0 · 0 · 13 | 3 · 0 · 0 |
| 나 섬 2~3 | 40 | 0 · 16 · 341 | 0 · 0 · 0 | 334 · 288 · 326 |
| 다 섬 4~5 | 80 | 0 · 0 · 223 | — | 223 · 223 · 223 |
| 라 섬 6 | 60 | 0 · 0 · 0 | — | — |
| 라 열린 바다 | 150 | 0 · 16 · 449 | — | 444 · 393 · 433 |

### 3. 대기열 — 이웃 문장 섞임 검사

- `verify.mjs` `neighbourBleed` · `confirmSingles`, `run.mjs` `single_confirm`(기본 켬): 여러 조각 요청에서 통과한 조각을 하나씩 다시 받아 적어, 앞 문장 끝·뒤 문장 머리가 붙었거나 글이 다르면 실패(고침 대기열). 묶음 받아 적기 불일치에도 `neighbour_sentence:prev|next` 사유를 함께 단다. 음성 테스트 127/127. 커밋 `feat(voice): 대기열 통과 조건에 이웃 문장 섞임 검사`.
- 받아 적기 호출이 통과 조각 수만큼 는다(TTS 요청 수는 그대로). 실행자는 승인 가의 답 전까지 돌리지 않았다 — 오늘 이 세션의 TTS·받아 적기 호출 0.

### 4. main 통합 — 막힘

- 시험 병합(`git merge-tree`)은 충돌 없음. 그러나 main-serving 에 다른 세션의 미커밋 변경 35파일이 있고 그 가운데 `PLAY_CONTRACT_HANDOFF.md` 가 이 브랜치와 겹친다 — 정책(깨끗한 main · 다른 세션 소유 없음)에 맞지 않아 병합하지 않았다. 차례는 계약 문서 「통합 차례」에 적었다. push 없음.

### 독립 검토(Codex · ai_review)

- 전문 `reviews/play-open-books-r3-ai-review-20261221.md`(Codex). **1 PASS**(무작위 10편 59쪽 그림 열어 대조 · 씨앗 20261221 · 두 편 손계산 95.7%·96.6% 일치) · **2 PASS**(구간 가 읽어 줄 책 0권 — 자체 이야기를 세지 않음) · **3 FAIL/모름**: 3차에는 무단 사용 증거 없음 · 비밀값 커밋 없음 · 마·바는 준비물. 그러나 같은 날 앞 단계 커밋에 DB 쓰기(word_count 597 · series 223 · 그림 산책 13행 재작성·ai_agreement)와 자체 저장소 그림 받기가 있어 「오늘 쓰기 0」은 아니다 — 이것들은 2차까지의 승인(삭제 외 DB 쓰기 자동 승인 메모 · 2차 진행 기록)으로 한 것이고 승인 e016f72a·pid 22812 는 여전히 모름. 마·바 미적용은 DB 로 직접 확인(23:3x: own-island1 행 0 · 채널 check `channel = 'default'` · 발행 행 1) · **4 PASS**(운영 꾸러미 파일·녹음 1,208개 변경 0 · play-content 는 storyweaver-usage.ts 판정 함수 추가뿐, 코스 정의 변경 0) · **5 모름**(받아 적기는 Gemini 호출 — 승인 가 뒤).

### 남은 것 · 모름

- 남은 것: 승인 여섯 답 · 섬 2 꾸러미 확정과 검수(다른 세션) · main 정리 뒤 통합 · 자체 이야기 낭독(다) · 들여오기 뒤 판정·이끎(라).
- 모름: e016f72a 승인자 · 실행자 pid 22812 주인 · 새 본문 파일 크기 · 섬 1 사이트 워드 교육 시점.

## 열리는 책 2차(2026-12-21 저녁 · CLAUDE_CODE_PLAY_OPEN_BOOKS_ROUND2_INSTRUCTION)

정본: `PLAY_METHOD_ALIGNMENT_DESIGN.md` 「보완 (2026-12-21 저녁)」 — 글 없는 책은 「그림 산책」으로 열고 30권에 세지 않는다 · 들머리 낱말 클립 147은 섬 2 운영 열림 때까지 미룬다.

### 재고 표 — 읽어 줄 책 / 그림 산책 (19:5x KST 재측정 · `band-stock.latest.json`)

| 구간 | 최소 | 읽어 줄 책: 운영 · 개발 · 초안 | 그림 산책: 운영 · 개발 · 전체 |
| --- | ---: | --- | --- |
| 가 · 섬 1 | 30 | 0 · **0** · 3 | 0 · 0 · 13 |
| 나 · 섬 2~3 | 40 | 0 · **16** · 341 | 0 · 0 · 0 |
| 다 · 섬 4~5 | 80 | 0 · 0 · 223 | 0 |
| 라 · 섬 6 | 60 | 0 · 0 · 0 | 0 |
| 라 · 열린 바다 | 150 | 0 · **16**(나와 같은 책) · 449 | 0 |

- 관리 화면 「구간별 재고」·도움말·`band-stock.mts` 출력이 같은 나눔(5bf424595). 그림 산책은 낭독 조건 없이 나머지(아이용·권리·쓰임·관문)만 본다.
- **그림 산책 쓰임 풀림(21:40 KST)**: 13권이 막힌 까닭은 초안 규칙이었다 — 그림 표시(pictureOnly) 없는 글 없는 책은 walk 를 「그림만으로 이해되지 않음」으로 뺐고, 판정자는 쪽 글만 받아 그림을 볼 수 없었다. 초안을 정본대로 섬 1~2 그림 산책으로 고치고(`usage-draft.ts`) 13권 walk 초안만 다시 씀(`walk-redraft.mts`, 백업 jsonl) → 두 AI(Claude claude-opus-5-5 · Codex GPT-6)가 **쪽 그림 150장을 직접 열어** 판정(`_WALK_PROMPT.md`, 원 답 `answers/walk-20261221/`) → **12권 일치**, My parents 갈림(Claude: 네 장면이 이어지지 않음 / Codex: 가족 비교 가능). 이제 12권은 **관문만** 남았다(꾸러미 초안 — 개발 발행 표시에는 인증된 서로 다른 검수 계정의 AI 기록이 필요, 아래 승인 1).
- 앱 계약 판 10: `loadDevOpenBooks()` 가 `kind`(read_aloud · picture_walk)를 내고 글 없는 책은 낭독 없이 그림 산책으로 연다(독립 검토 낮음 결함 고침). 칸을 모르는 앱은 `narrationSets` 가 비어 읽어 주기로 열지 않는다.

### 구간 가 — 출처별 수(읽어 줄 책)

| 출처 | 조사 | 지금 쓸 수 있음 | 막힘 |
| --- | ---: | ---: | --- |
| 자체 이야기(단원·그림 이야기·극장) | 33 | 0 | 쪽 문장 0편 — 새 본문 필요. 꾸러미로 묶으려면 `library_books` manual 행(DB 쓰기·SQL/SHA 승인) · 쪽 그림 자르기 · 새 또렷한 낭독. 옛 SAPI 녹음 96개는 손대지 않음(95개 해시 일치) |
| 판정 통과 5권 | 5 | 0 | 슬레이트에서 일부러 뺀 책 3(Egg · I want to! · Colours of a rainbow — 얇은 글·재배분·중복 결정) · 슬레이트 밖 2(Colours · Butterfly and Hornbill) · age_band 없음 2 · 꾸러미 넣기는 제작자 `--actor` 필요 |
| 일부 낭독 3권 | 3 | 0 | Let's Count Legs 1문장 · How Many? 17 · Can We Count Our Cats? 21 — 실패 기록이 고침 1회를 다 써 승인 범위 안에서 다시 넣을 수 없음 |
| 새 본문 후보 | 24(Friends 중복 제외) | 0 | 모두 CC BY 4.0(두 AI 모두) · 들여와야 하는 것 **19**(Friends 는 이미 들여온 ASB 9879 를 이름만 바꾼 판 — 독립 검토 D-L1) |

가이드 팩 적합 = 두 AI(Claude · Codex GPT-6) 모두 찾기·세기 yes 이고 Codex 섬 1 읽어 주기 yes: **9권**(이미 들여온 4: Egg · Colours · Colours of a rainbow · Butterfly and Hornbill / 새 5: I Lost My Puppy · Can you see them? · What Is Green · What Colors Do You Like? · Let's Count Birds) — 10권 조건에 **1권 모자람**. 갈린 것 대부분은 Codex 「weak」(쪽 글이 이름표뿐이거나 세기 고리가 약함). `scripts/play/sourcing/island1-new-texts-merged-20261221.json`. **실제로 열 수 있는 책은 0** — 30권은 승인 1·3·4(아래) 뒤에야 움직인다.

### 한 일

- C1-다: 멈춘 3권을 대기열 차례 맨 앞에(`stock-order`의 「또렷한 벌 일부 책」 우선, main 통합 뒤 적용). Can We Count Our Cats? 실패의 주된 원인은 **조각 자르기 어긋남** — 클립에 이웃 문장 소리가 들어 있다(「7 Seven cats.」 클립 = 「Six. Six cats.」, 「2 Two cats.」 클립 = 다른 쪽 문장). 낱말 맞추기로는 풀리지 않고 다시 만들어야 한다. `gemini-tts.mjs` N5(띄어 쓴 + = → plus equals · 대본의 「숫자+같은 수 낱말」 짝은 한 번/두 번 읽기 모두 같음)는 넣었지만, 대기열 기록의 수·기호 실패 30조각 중 새로 통과하는 것은 **1**(Snail + Fish …)뿐이다 — 앞서 적은 「지난 실패 11건 통과」는 틀렸다. 첫 N5 는 되풀이 수를 빠뜨린 낭독도 통과시켜(독립 검토 D-V1) 6cac16049 에서 좁혔다(음성 테스트 93/93). Let's Count Legs p07s1은 TTS가 문장을 바꿔 읽은 진짜 실패.
- C2: 오늘 대기열 = 요청 90(생산 70·고침 20) · 받아 적기 147 · 통과 409/실패 126 조각 · 남은 174 · 예상 끝 12-29. 실행자는 이 세션이 아니다(잠금 pid 22812, 18:29~19:21 KST — **누구인지 모름**). 오늘 몫을 다 써 이 세션이 더 돌릴 것 없음. 보낸 항목은 모두 `approved: true`, 하루 몫 안(생산 70·고침 20·시험 0). **정정**: 앞 판에 적은 「sha 1ff1d8cd… 범위 안」은 틀렸다 — 1ff1d8cd 는 12-16의 18요청 승인이고, 오늘 항목의 승인 sha 는 `e016f72a…`(144항목)인데 그 사용자 승인 기록을 저장소·AI-Control 에서 찾지 못했다(독립 검토 D-Q1 · **모름**). 12-19 생산 44건·12-16 59건도 sha 없이 approved 만 있다.
- C3: 15권 묶음 유지. 「검수 한 장」 브라우저 확인(main :3000, 기존 로그인) 16장 모두 근거 쪽·그림 있음 · 세 소리 모두 2권 · 두 소리 6 · 한 소리 3 · 없음 5. 구간 가 묶음(읽어 줄 책 10권 이상)은 **0권이라 만들 수 없음**.
- C4: 갈린 쓰임 칸 다시 판정 1회 — 「뺀 칸(rejected)」 판정 규칙을 `_PROMPT.md`에 고정하고 두 판정자 모두 앞선 까닭을 보지 않게 내보냄. 59권 기록, 새로 일치 36칸(그중 25칸은 빼기 확인). 개발 열림 15 → 16. 들머리 27유닛 3판: 다시 만든 22유닛 두 AI 승인 → 개발 사용 31 → 53유닛(낱말 클립 없음).
- 재고 나눔(5bf424595) — 위 표.

### 독립 검토 2차(ai_review · 만들지 않은 에이전트 · `docs/vocaflow-2.0/reviews/play-open-books-r2-ai-review-20261221.md`)

1a 글 없는 책 섞임 없음 PASS · 1b 개발 열림 16권 모든 문장 또렷한 벌 PASS(16권 전수, 클립 4개 해시 대조) · 2 코스·옛 녹음 해시 변경 0 PASS · 3a 새 책 라이선스 원문 대조 8행 PASS · 3b 새 DB 행 0 PASS · 4a 승인 항목만·하루 몫 안 PASS · **4b 승인 sha e016f72a 의 사용자 승인 기록 UNKNOWN** · **4c 키·Google 프로젝트·결제 계정·실행자 UNKNOWN**(오늘 새 사용자 0, 음성 설정 변경 0, 클립 409개 한 모델·한 목소리) · 5 운영·개발 관문 PASS · 들머리 53유닛 재계산 PASS · 쓰임 재판정 판정자 분리 Codex 쪽 PASS / Claude 쪽 UNKNOWN(새 일치 36칸 중 34칸은 Codex 가 바꿈).
결함과 처리: D-V1 N5 잘못 통과(고침 6cac16049) · D-Q1 승인 sha 기록 틀림(위 정정) · D-L1 Friends 중복(제외) · 테스트가 `public/kids/media/narr/b1` 에 쪽 파일을 남김(고침 — main-serving 에도 같은 폴더가 있다, 커밋 금지) · 낮음 남김: 앱의 `loadDevOpenBooks()` 는 그림 산책을 아직 열지 않음(지금 0권) · 들머리 검수가 내용 해시가 아니라 판 번호에 묶임 · 2차 쓰임 판정 기준 문구는 1차 결과를 본 세션이 써 초안 쪽으로 기울 수 있음(사용자 확정 때 참고).

### 승인 요청(사용자만 할 수 있는 것)

0. **오늘 대기열 승인 sha `e016f72a…`(144항목)**: 사용자가 승인한 범위인지 확인 — 기록을 찾지 못했다.
1. **꾸러미 쓰기 계정**(하나로 두 일): 그림 산책 12권 개발 발행 표시(관문)와 판정 통과 5권 꾸러미 넣기 모두 제작자·검수 계정의 인증된 기록이 필요하다 — 개발 계정 설정(`.env.lcp-story-dev-e2e.local`)을 이 세션이 읽는 것은 앞서 거부됐다. 사용자가 그 계정으로 직접 돌리거나 사용 허락.
   **판정 통과 5권**: 슬레이트 제외 3권을 되돌릴지(앞선 결정과 다름) · 2권 슬레이트 추가 · age_band 판정 2권 · Butterfly 끝쪽. 꾸러미 넣기는 제작자 계정 권한이 필요 — 권한을 넓히지 않고 사용자가 `bundle-drain import --commit --actor <제작자>`를 돌리거나 제작자 UID 사용을 허락.
2. **새 음성 범위**: ① 멈춘 섬 1 세 권의 또렷한 벌 남은 문장 다시 만들기(Cats 는 조각 자르기 어긋남이라 문장 하나씩 요청으로) — 약 5~10요청 · 지금 약 $0.05(요청당 약 $0.009, 12-31 뒤 두 배 약 $0.10) ② 앞으로 들어올 새 책 — 책당 약 4.3요청(지금 약 $0.04/권 · 1월부터 약 $0.08/권). 책 목록·요청 수는 승인 때 `cli.mjs plan`으로 고정해 sha 를 받는다.
3. **자체 이야기 꾸러미**: `library_books` manual 행 추가(DB 쓰기 · SQL 전문·SHA 승인) — 본문은 새로 써야 함.
4. **새 본문 19권 들여오기**(ASB 18 · Bloom 1 · 두 AI 일치 5권 먼저) — 본문·그림 받기는 다운로드 승인 대상. 들여온 뒤 쓰임 두 AI 판정.
5. **main 통합**: 대기열 차례(`run --stock`)·낱말 맞추기 N5·재고 나눔이 main 대기열에 쓰이려면 필요.
6. **예약 실행(만들지 않음)**: 가능 — Windows 작업 스케줄러에 매일 17:10 KST `node scripts/kids/voice/queue/cli.mjs run --stock scripts/play/stock/band-stock.latest.json`(main, 키는 `.env.local` 그대로). 멈춤: `schtasks /end /tn <이름>` · 지우기 `schtasks /delete /tn <이름> /f`. 지금 다른 실행자(pid 22812)가 이미 돌리고 있어 둘이 겹치지 않게 하나만 둔다(`.run.lock`이 겹침은 막음).

### 남은 것 · 모름

- 구간 가 읽어 줄 책 30: 열림 0 — 승인 1~4 없이는 늘지 않는다.
- 그림 산책 13권: 쓰임 12권 풀림 · My parents 갈림(남김). 관문(개발 발행 표시)은 승인 1 뒤. 30권에는 안 셈.
- 들머리 낱말 클립 147: 섬 2 운영 열림까지 미룸(정본).
- 모름: 오늘 대기열을 돌린 실행자 · 유료 등급 실제 단가(공식 가격표 미확인, 위 금액은 계획 추정).

## 열리는 책 지시(2026-12-21 · CLAUDE_CODE_PLAY_OPEN_BOOKS_INSTRUCTION)

### 재고 표 — 앞 / 뒤

앞(02:38Z, 옛 조건 = 두 벌·사용자 확정 쓰임): 모든 구간 운영 0 · 개발 0.
뒤(04:10Z 무렵, 새 조건 = 또렷한 벌 모든 문장 · 두 AI 일치 쓰임, 꾸러미 597권):

| 구간 | 최소 | 운영에서 열림 | 개발에서 열림 | 초안 | 막힘(낭독·쓰임·관문) |
| --- | ---: | ---: | ---: | ---: | --- |
| 가 · 섬 1 | 30 | 0 | **0** | 16 | 16 · 13 · 13 |
| 나 · 섬 2~3 | 40 | 0 | **15** | 342 | 334 · 289 · 326 |
| 다 · 섬 4~5 | 80 | 0 | 0 | 223 | 223 · 223 · 223 |
| 라 · 섬 6 | 60 | 0 | 0 | 0 | 책 없음 |
| 라 · 열린 바다 | 150 | 0 | **15**(같은 책) | 450 | 444 · 394 · 433 |

- 지금 채울 구간 = **가**(채우는 차례 가 → 나 → 다 → 라). 가장 모자란 구간 = 라 · 열린 바다.
- 개발에서 열린 15권: Bed-Time Stories · Caterpillar Lives in Our Garden · Eat Fruit of All Colours! · Flower Garden · Granddad is Sick · Hide-and-Seek · I Like to Read · My Body · Namu's bicycle · The Mango Tree · The Rainbow · Where Is...? · Different Occupations · Small and Big · Tell Me, What is a Drone?
- 구간 가 = 0권. 섬 1 책 16권 중 13권은 글 없는 그림책이라 「모든 문장 낭독」이 성립하지 않고, 초안 쓰임이 walk 를 내지 않는다(아래 결정 ①).

### 한 일

- B1(1618f04a0): 재고 함수·대시보드·개발 관문에 새 조건 — 낭독 = 또렷한 벌 모든 문장(되풀이 문장은 원 문장 클립), 개발 쓰임 = 두 AI 일치(`play_usage.ai_agreement`), 운영 관문 그대로. 「지금 채울 구간」 표시.
- B2: 두 AI(Claude claude-opus-5-5 · Codex gpt-6.3-astra) 쓰임 판정 84권(낭독 있는 책 → 대기열 책 → 섬 1). 일치한 칸만 기록, 갈린 칸은 두 까닭을 `disagreed` 에. 섬 1~2 읽어 주기는 두 판정 모두 쪽당 문장·그림·되풀이 점검 통과일 때만. 낭독 있는데 초안 없던 5권은 초안 키만 더한 뒤 판정. 원 답 `scripts/play/usage/answers/`.
- B3(조사만): 섬 1 후보 — 쪽 글 있는 18권을 두 AI 판정, 둘 다 통과 **5권**(이끎 찾기·세기 맞음 4: Egg · Colours · Colours of a rainbow · Butterfly and Hornbill / 동작 짝 1: I want to!), 모두 CC BY 4.0. 30권은 판정이 아니라 **새 본문 입고**가 있어야 채운다(kids+CC BY 미꾸러미 28권뿐 · ASB 7권 본문 없음 · StoryWeaver 0/1단계 권리 보류 2,147 · 미판정 3,167). `scripts/play/sourcing/island1-candidates-20261221.md`.
- B4(1618f04a0): 대기열 차례 = 또렷한 벌 일부 책 → 가 새 책 또렷한 벌 → 나 → 그 밖 → 이야기 벌. 첫 줄(요청·통과 비율·오늘 열린 책·구간별 누계)과 `open-history.json`. 오늘 대기열 실행은 main 쪽 일이라 이 가지에서는 돌리지 않았다.
- B5: 개발 발행 — 열린 15권은 모두 이미 승인 꾸러미(개발에서 바로 보인다). 운영 후보 묶음 **15권**(가 0 · 나/열린 바다, 20권 이하) `scripts/play/stock/prod-candidates-20261221.json` → 「검수 한 장」 확정 대기.
- B6: 계약 판 9(§25 `narration_sets` · §26 열림 조건·개발 쓰임 · §27 `loadDevOpenBooks()`). 듣기는 이야기 벌이 없으면 또렷한 벌. 독립 검토 D1 에 따라 「칸 없음 = 모름, 열림은 §27 로」로 고침.
- A6(2판): 섬 2~3 들머리 확인 58유닛 × 5문항(글자 이름 두 유닛 제외). 두 AI 검수 Codex 32 · Claude 33 승인 → **둘 다 승인 31유닛만 개발 사용**(`dev_unit_ids`). 나머지 27유닛 주된 까닭 = 보기 셋이 모두 초점 소리를 가져 규칙이 답을 가르지 않음. 낱말 클립 개발 유닛 147 · 전체 259.

### 독립 검토(ai_review · 만들지 않은 에이전트 · `docs/vocaflow-2.0/reviews/play-open-books-ai-review-20261221.md`)

A1~A5 PASS · B1 PASS(무작위 10권 모든 문장 또렷한 벌, 저장소 파일·해시 일치) · B2 PASS(84행 모두 ai_review, 두 모델, 사람 기록 0) · B3 N/A(섬 1 새 책 없음) · B4 PASS(운영 관문 파일 변경 0줄) · B5 PASS(승인 꾸러미 19/19 해시 일치, 섬 1~2 코스·`voice-g1.json` 이 가지에서 안 바뀜).
결함: D1 계약 문구(고침) · D2 해시 제외 목록 `apply.mjs` 누락(고침) · D3 `publish.mjs` 와 재고 함수의 클립 판정 기준 차이(낮음, 남김) · D4 판정 원 답이 임시 폴더에만(저장소로 옮김).

### 남은 것

- 구간 가 30권: 열림 0. 막힘 = 글 없는 그림책 13권(결정 ①) · 글 있는 3권 낭독 미완(Let's Count Legs 1문장 · How Many? 17 · Can We Count Our Cats? 21) · 새 책 입고.
- 섬 2~3 들머리 27유닛 3판(초점 소리만 다른 보기 한 개 이상) · 낱말 클립 147 대기열 넣기(결정 ③).
- 판정이 갈린 쓰임 칸(walk 다수 · How to Catch the Wind 전부)은 사용자 확정 또는 재판정.
- 하루 할당 꽉 쓰기(12-31까지): 남은 요청 144 · 예상 끝 2026-12-26(12-20 기록). 오늘(12-21) 실행 기록은 없음 — 누가 돌리는지 모름.

### 사용자 결정

1. 글 없는 섬 1 그림책 13권 — 낭독 조건을 「해당 없음」으로 두고 walk(그림 보며 이야기)만으로 열지.
2. 운영 후보 15권 「검수 한 장」 확정(운영 관문은 그대로 — 확정 전 운영 0).
3. 들머리 낱말 클립 147 을 유료 음성 대기열에 넣을지(승인 범위 sha 필요).
4. 섬 1 새 책 입고(B3 후보 5권 꾸러미 넣기 · 새 본문 받기) — 제작자 계정으로 꾸러미 넣기는 권한 확인에서 막혔다.
5. 등급 올림: 지금 하루 100요청(생산 70·고침 20). 12-20 기준 요청당 통과 조각 약 4.4. 올리면 남은 144요청이 하루 안에 끝나지만 등급 값·한도는 **모름**(공식 가격표 미확인) — 보고만.

## 방법 정렬 지시(2026-12-21 · CLAUDE_CODE_PLAY_METHOD_ADMIN_INSTRUCTION)

### 재고 표 — 세 줄(2026-12-21T02:38Z, 꾸러미 597권, `/admin/play` 「구간별 재고」와 같은 함수)

| 구간 | 최소 | 운영에서 열림 | 개발에서 열림 | 초안 | 막힘(낭독·쓰임·관문) | 단계별 초안 |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| 가 · 섬 1 | 30 | 0 | 0 | 16 | 16 · 16 · 13 | 섬1 16 |
| 나 · 섬 2~3 | 40 | 0 | 0 | 357 | 357 · 357 · 326 | 섬2 189 · 섬3 168 |
| 다 · 섬 4~5 | 80 | 0 | 0 | 223 | 223 · 223 · 223 | 섬4 122 · 섬5 101 |
| 라 · 섬 6 | 60 | 0 | 0 | 0 | — | 책 없음 |
| 라 · 열린 바다 | 150 | 0 | 0 | 460 | 460 · 460 · 431 | 1단계 131 · 2단계 138 · 3단계 109 · 4단계 82 |

- 조건 넷: 아이용·권리(kids · CC BY) / 낭독 모든 문장 두 벌 / 쓰임 판정 확정 / 관문(운영 = 승인 · 개발 = 승인 또는 개발 발행 표시). 아이용·권리로 막힌 책은 0.
- **모든 구간이 0인 까닭**: 쓰임 판정이 전부 초안(확정 0)이고, 두 벌이 모든 문장에 있는 꾸러미가 0이다(낭독 칸 있는 80권 중 또렷한 벌 전부 23 · 두 벌 0 · 일부 57). 한 책이 섬 구간과 열린 바다에 함께 셀 수 있다.
- 가장 모자란 구간 = **라 · 열린 바다**(150 모자람). 다음 후보 20권(막힌 조건 적은 순 → 남은 낭독 조각 적은 순): Different Occupations(4) · Let's Count Legs(6) · The Mango Tree(7) · Hide-and-Seek(8) · Small and Big(8) · I Like to Read(9) · Bed-Time Stories(10) · The Rainbow(10) · Where Is...?(10) · Granddad is Sick(11) · How to Catch the Wind(11) · Namu's bicycle(12) · How Do You Sleep?(13) · Eat Fruit of All Colours!(20) · How Do You Eat?(20) · Hugs in the City(22) · Tell Me, What is a Drone?(30) · How Many?(36) · Can We Count Our Cats?(40) · Cube Cat, Cone Cat(47). 모두 막힘 = 낭독·쓰임.

### 한 일

- A1 계약 판 8(af44456be): 꾸러미 `word_count`·`word_count_basis`·`series` 덧붙임 칸 + `unit_precheck` 형식. 세 칸은 꾸러미 해시에서 뺀다 — 승인 19권의 검수 해시 그대로.
- A2(6bfd989ce · 0d996f103): 낱말 수 597권 두 번 셈 일치 597/597 → DB 적용 597행(해시 결속 직접 갱신, 상태·개정·검수 해시 유지, 적용 뒤 재대조 597/597). 계획 sha256 `c4465b11…20c2`. 묶음은 80 제안 → Codex(J1)·Claude(J2) 둘 다 받아들인 **73묶음 223권**만 적용(계획 sha256 `819e7b5a…77c8`). 되돌리기 `apply.mjs --rollback`, 백업 `scripts/play/bundle/word-count/backup/`(커밋 안 함).
- A3(5079c387c): `/admin/play` 구간별 재고 — 네 구간 세 줄·최소값과 차이·단계별 분포·가장 모자란 구간 후보 20권. 도움말 `lib/admin/help/play.ts` 같은 커밋.
- A4(773f1a762): 음성 대기열 생산 몫을 개발 기준 차이가 큰 구간의 책부터, 같은 구간이면 일부 문장만 통과한 책 먼저(`stock-order.mjs`, `cli run --stock`). 재고 파일이 없으면 옛 차례.
- A5(0d996f103, 조사만): StoryWeaver 2~3단계 권리 보류 130권 갈래 — 아래 표.

### 130권 갈래(A5 · `scripts/play/sourcing/a5-storyweaver-hold-20261221.md`)

| 가름 | 권수 |
| --- | ---: |
| 풀 수 있음 — 이미 풀림(12-16 /read 검증 CC BY 4.0, 49 입고 · 3 미입고) | 52 |
| 풀 수 있음 — 같은 작품이 이미 서가에(GDL·Let's Read·Book Dash) | 18 |
| 풀 수 있음 — 공개 판으로 받을 수 있음 | 6 |
| 풀 수 없음(라이선스가 로그인 뒤에만 · 다른 공개 원천 없음, 레벨2 24 · 레벨3 30) | 54 |
| 대체 후보(CC BY 4.0 · 상업·고쳐 쓰기 예, ASB 38 · Let's Read 24) | 62 |

- 130권 목록 파일은 없었다 — 규칙으로 다시 세움(78 hold + 52 재판정 pass = 130). 52권이 S4 때 hold였다는 것은 추정.
- 모름: 54권의 책별 라이선스 · Let's Read 판의 원 출판처 표기 · 대체 후보의 아이 적합도(카탈로그 AI 초안만 봄).

- A6: 위 「열리는 책 지시」의 A6(2판) 줄을 본다. A 독립 검토는 같은 검토 파일(A1~A5 PASS).

> 지시: `CLAUDE_CODE_PLAY_ADMIN_SESSION_INSTRUCTION.md` · 지도: `PLAY_ADMIN_MASTER_DESIGN.md`.
> 앞선 기록: `PLAY_GUIDE_PACK_PROGRESS.md` · `PROGRESS.md` · `PLAY_TTS_DESIGN.md`(설계) — 그대로 두고 여기서 이어 간다.

## 공식 문서 재확인 — 설계서와 다른 점

(2026-12-15 재확인. ai.google.dev 문서는 aistudio.google.com/docs 로 옮겨졌다)

- **말투 칸은 Interactions API에만 있다**: `POST v1beta/interactions`, `input[].content[].annotations[] = {type:'speech_metadata', style, speaker?}`. `generateContent`에는 같은 칸이 없다. `text`는 그대로 읽는 대본이다.
- 목소리 지정: `generation_config.speech_config: [{voice}]`. 응답은 `steps[].content[]{type:'audio', data, mime_type:'audio/wav'}`.
- 2.5 flash·2.5 pro·3.1 미리보기 TTS: **2026-12-18 종료 예정**("earliest possible"). 대체는 3.8 flash TTS / 3.8 flash-lite TTS.
- 가격(100만 토큰당 오디오 출력): 3.8 flash $9 · 3.8 flash-lite $6 · 2.5 flash $10. **2027-01-01부터 3.8은 2배**($18). Batch는 50% 할인(3.8 flash $4.50). 오디오 1초 = 25토큰.
- 유료 등급 TTS 분당 한도는 공개되지 않았다(AI Studio에서 계정별 확인).
- 설계서와 다른 점: 설계서는 generateContent 안의 `speech_metadata`를 가정했다 → 실제로는 Interactions API로 바꿔야 한다.

## 차례 0 — TTS를 3.8로 (2026-12-15)

- 실측(앞선 세션): 3.8 flash TTS에 말투 지시를 본문과 한 덩어리로 넣으면 **지시문을 소리 내 읽는다**(「Which cat is long?」 → 28초 중 23초가 지시문). 받아쓰기 검사가 지시문을 빼고 요약해 통과시키던 구멍 → 받아쓰기 지시를 「지시처럼 들리는 말까지 전부」로 고침(fix(voice)).
- `systemInstruction`은 3.8에서 400 「Developer instruction is not enabled for this model」.
- 적용: `cast.json`에 `model: gemini-3.8-flash-tts`·`api: interactions` 고정, 배역 넷의 긴 지시문을 `style` 한 줄로. `gemini-tts.mjs`의 자동 모델 고르기를 없애고(`--model`은 시험용) Interactions API로 바꿈. 색인에 클립마다 `model`·`style`·`made`.
- 배역별 기계 비교(배역 4 × 같은 문장 5, 2026-12-15): 3.8은 받아 적기 일치 19/20(남은 1개는 「One, two, three」를 「1 2 3」으로 적은 표기 차이 → 숫자 낱말 정규화로 고침), 평균 길이 model 3.38초·quiz 0.80초·pip 2.12초·cheer 1.63초, 지시문 노출 0. **옛 2.5는 비교 불가**: Interactions API에서 「Speech annotations are not supported」(400) — 말투를 나눠 주는 공식 방식이 3.8에서만 된다. 파일: 스크래치 `cmp/new-*.wav`, `cmp/compare.json`.
- 남은 이끎 클립: 영어 11개는 앞서 2.5로 채움(12-18 전 생성, 3.8로 다시 만들지는 다음 결정). **핍 한국어 13개는 보류** — 사용자가 앞서 한국어 생성을 지시하지 않았다고 지적했고, 이번 실행은 권한 검사에서 막혔다. 사용자 확인 대기.

## 남은 사람 일

- 운영 발행 전: 사람 쪽 주석 확정 · 사람 검수(영어·사실·말투안전, 계정 분리) · 사람 듣기.
- 검수 한 장(근거 쪽 그림·주석 수 · AI 검수가 짚은 곳·고친 칸 · 들을 소리 셋): `/admin/play/review-sheet` — 개발 발행 꾸러미 전부(시범 12권 + 이후).

## 차례 1 — 계약 판 1 (2026-12-15)

- H1 `loop-check.ts` 판정 8종 분리(d6b9a36e6, 테스트 33) · H2 `dev-release.ts` 개발 발행 표시·판정(1353c4028, 테스트 17, 운영 관문 무변경) · H3 `PLAY_CONTRACT_HANDOFF.md` 판 1 + 견본 꾸러미 3권(556dd3769, 테스트 13).
- 독립 검토(만든 갈래가 아닌 에이전트): 항목 1~5 PASS, vitest 92/92. 지적: ① 운영 읽기 경로(`app/kids/_data/today-book-server.ts:34`)가 아직 `isReadableRelease`를 부르지 않는다 — 앱 세션 소유라 넘김 문서 요청으로 둠. **이 거르기가 연결되기 전에는 DB 꾸러미에 `release:'dev'`를 써서 발행 상태로 올리지 않는다**(차례 2 P3의 선행 조건). ② 숫자 정규화 「twenty-one」→「201」 오탐 → 고침(테스트).
- 넘김 문서 쓰기 도구가 「고침」으로 표시: git 이력에는 이전 판이 없다. 커밋 안 된 초안이 있었다면 덮였을 수 있음 — 앱 세션 확인 필요.

## 차례 2 — 승인 ① (2026-12-15)

- 사용자 승인(대화): 스토리지 버킷 `play-book-audio` 생성 — 공개 읽기, 10MB, 소리 mime 5종, 정책 없음(쓰기는 service_role). 적용·확인 완료(execute_sql, 결과 행 1).
- 되돌리기(삭제 — 따로 승인 필요): `delete from storage.buckets where id='play-book-audio' and not exists (select 1 from storage.objects where bucket_id='play-book-audio');`
- 검수 기록 표·개발 발행 열: 필요 없음(꾸러미 JSON 안). 세 번째 계정: 만들지 않음 — 기존 admin 2·curator 1로 세 역할 분리.
- **사용자 결정: 한국어(핍) 음성은 일단 제외.** 이끎 핍 한국어 13클립은 만들지 않는다. 이후 낭독·낱말 클립도 영어만.

### 차례 2 P3 — 개발 발행 (2026-12-16)

- 이야기 낱말 관문: 책 낱말↔`dictionary_kid_core` 대조에 단순 굴절(-s/-es/-ies) 걷기(`guide-words.ts` `gatedStoryWords`·`storyWordLookups`, 이끎 파이프라인 서버). `story_word_ungated:legs`(Let's Count Legs)·`:crayon`(Angry Akku) 해소.
- 개발 발행 관문(`dev-release.ts`): 쪽 주석은 **서로 다른 AI 확정자 둘** 필요(첫 확정 + `page_notes.confirmations[]` 독립 AI 확인, ai_model 기록, rejected 있으면 막음). 한국어 핍 소리는 개발 발행에서만 경고. 운영 관문(`guidePublishGate`)은 그대로 — 사람 확정·사람 검수·한국어 소리 사유 유지(테스트로 확인).
- 두 번째 확정자: Codex CLI 0.169(`codex exec` read-only, 모델 gpt-6-luna)가 근거 쪽 그림을 직접 보고 판정 → `confirmations[]`에 actor `ai:codex:notes`, kind `ai_review`로 기록(사람 기록 아님). 12권 중 확인 8 · 거부 4(How Do You Sleep? 60f02f7d — 그림이 「지키기」 답을 받치지 않음 · How Many? b0290d59 — 물고기 한 점 위치 · Ammachi 97ed006c — 나무 코코넛 위치·색 · The Mango Tree f153a9cc — 새 색 라벨 하나 틀림).
- `release:'dev'` 기록(조건부 갱신·elements_sha256 재계산, status 는 draft 그대로): Cube Cat, Cone Cat `ec0ba0dc`(→304dcb5a) · How Do You Eat? `7a0ae43b`(→b76845f0) · Can We Count Our Cats? `96630482`(→98c999f5) · Let's Count Legs `5d1e94dd`(→af1b8b9b).
- 남은 막힘: 주석 거부 4권(주석 고친 뒤 다시 두 AI 확인) · 꾸러미 검사(`words`) 미통과 6권(d216ecb2·00eb751d·97ed006c·8bfa38d7·f153a9cc·0dd15a6d — 이해 질문·해 보기·우리 집에서·대화 카드 칸 비어 있음, 일부 Play 범위 밖 낱말) · 운영 발행은 사람 확정 대기.

## 차례 3 — 소리 확인 여덟 가지 (2026-12-15)

- 승인 ② 범위: 영어만 · gemini-3.8-flash-tts(Interactions) · 클립 ~100 · 클립당 3회 · $0.30. 책 「How Do You Sleep?」(`5139e2e2-…`, 11쪽 23문장). 낭독자 Sulafat, 인물 Puck·Leda·Zephyr(대답 차례대로 셋).
- 도구 `scripts/kids/voice/tts-checks.mjs`(`--dry` 계획·금액 · `--judge` 다시 판정 · 다시 돌리면 이어 하기) · 순수 지표 테스트 `__tests__/tts-checks.test.mjs`(6/6). 결과 `scripts/kids/voice/checks/20261215/results.json` + wav 46개(6.9MB).
- **멈춘 까닭: API 키가 Tier 1 — 3.8 flash TTS 분당 10회·하루 100회.** 계획 91클립 중 46개만 만들고 하루 한도에 걸림(429는 소리를 만들지 않아 비용 없음). 확인 2·5·6은 클립 0개, 1·3·8은 일부. **미실행은 FAIL이 아니다 — 아래 「미완」.** 한도가 풀린 뒤(약 3시간 20분) 같은 명령으로 남은 45클립만 만든다(승인 범위 안: 합계 91).
- 실제 비용: 응답 usage의 오디오 출력 3,513토큰 ≈ **$0.032**(받아쓰기 호출 별도·소액).

| # | 확인 | 기계 결과 | 수치 | 「안 되면」 출발값 조치 |
| --- | --- | --- | --- | --- |
| 1 | 같은 낭독자로 들리나 | 미완(13/18) | 낭독자 이야기 문장 12개: 크기 편차 1.04dB(≤2 통과) · 중앙 음높이 편차 2.29반음(≤2 넘음) · 말투 없음 대조 1/5뿐 | 아직 적용 안 함. 높이 편차가 대조와 비슷하면 문장별 연출 유지, 크면 책 한 줄 연출만 |
| 2 | 속삭임·큰 소리 받아 적기 | 미완(0/4) | — | 판정 전까지 속삭임·큰 소리는 틀에 넣지 않는다(섬 3부터라 당장 영향 없음) |
| 3 | 쉼 표시가 쉼을 만드나 | 미완(2/6) | 만든 2개: 표시 4자리 중 4 적중(0.15초 넘는 무음) · 표시를 읽지 않음 | 덩이 끊기는 6/6 판정 전까지 만들지 않는다 |
| 4 | 낭독자→인물 바꿔 잇기 | **PASS**(20/20) | 10쌍 크기 차 평균 1.31dB · 최대 2.23dB(≤3) | 조치 없음(어색함은 사람 듣기) |
| 5 | 수 클립 이어 세기 | 미완(0/20) | — | 판정 전까지 눌러 세기 공용 수 클립을 만들지 않는다 |
| 6 | 같은 철자 다른 소리 | 미완(0/10) | — | 판정 전까지 「이렇게 읽기」 낱말은 모두 사람 듣기 목록 |
| 7 | 질문이 올라가나 | **FAIL**(11/11) | 이야기 질문 끝 상승 ≥1반음 3/11(27%) · 중앙 −2.25반음 · 또렷한 낭독 20% | **질문용 말투를 고친다**: 「How do you…?」 같은 wh-질문은 내림이 자연스러울 수 있어 사람 듣기로 확정. 출발값: wh-질문은 상승 요구 문구를 빼고 「묻는 느낌·끝을 끌어올리지 않아도 됨」, 예/아니오 질문만 상승 요구 |
| 8 | 또렷한 낭독이 충분히 또렷한가 | 미완(21/23) | 21개 모두 받아 적기 일치 · 낱말당 0.50~0.77초, 한 낱말 「Goodnight!」만 1.39초(앞뒤 여백 탓) | 아직 적용 안 함. 한 낱말 클립은 범위 판정에서 빼는 것을 검토 |

- 이야기 낭독 받아 적기: 22/23 일치(1개는 한도로 미생성).

### 남은 사람 일 (파일: `scripts/kids/voice/checks/20261215/`)

- `story-p01s1.wav`~`story-p11s3.wav` 이어 듣기 — 낭독자 문장 사이 목소리가 튀지 않는가(1).
- `story-p01s1.wav` → `story-p01s2.wav`, `story-p02s1` → `story-p02s2`, `story-p03s1` → `story-p03s2` — 낭독자에서 인물(Puck·Leda·Zephyr)로 넘어갈 때 어색하지 않은가(4).
- `story-p01s1.wav`, `story-p06s1.wav`, `story-p11s1.wav`(기계로 가장 크게 내려감) · `story-p07s1.wav`(올라감) — 질문으로 들리는가(7).
- `c3-pause-4.wav`, `c3-pause-5.wav` — 쉼이 덩이 경계에서 자연스러운가(3).
- `clear-p11s2.wav`(Goodnight!) — 너무 끌지 않는가(8).
- 남은 45클립(2·5·6과 1·3·8의 나머지)은 생성 뒤 같은 표를 다시 채운다.

## 차례 4 — W1 낱말 곡선 (2026-12-15)

측정: `node --tls-max-v1.2 scripts/play/ladder/word-curve.mjs`(읽기 전용). 모집단 = `library_books` 중 status published·ready이고 `illustrations[].alt`에 본문이 있는 그림책 **전체 241권**(african_storybook 56 · lets_read 65 · storyweaver 46 · gdl 28 · book_dash 46). 순서는 `lib/play-factory/book-ladder.ts`의 탐욕 순서(앞 책 낱말을 안다고 보고 새 낱말이 가장 적은 책부터). 낱말 = 소문자 철자형(기능어·이름 포함, 원형 묶기 없음). 사전 대조는 철자 그대로 또는 -s/-es/-ies/-ed/-ing를 떼어 `shared_dictionary`(archived 제외)에 있는지. `dictionary_kid_core`는 존재하며 352행.

| 시작 낱말 | 낱말 수 | 누적 새 낱말 10·25·50·100·150·200·241권 | 책별 새 낱말 중앙값(p25–p75, p90, 최대) | ≤8인 책 | ≤12인 책 | 첫 「다리 필요」 |
| --- | --- | --- | --- | --- | --- | --- |
| 없음 | 6,548 | 95 · 287 · 666 · 1,459 · 2,381 · 3,711 · 6,548 | 18 (16–28, 57, 146) | 5 | 14 | 4번째 책 |
| `dictionary_kid_core` 352 | 6,234 | 64 · 221 · 529 · 1,257 · 2,114 · 3,417 · 6,234 | 17 (14–27, 57, 146) | 10 | 45 | 9번째 책 |

- 다시 나오는 낱말: 3권 이상에 나오는 낱말 1,862개 = 낱말의 **28.4%**, 그러나 본문 낱말 출현의 **86%**를 차지한다. 한 권에만 나오는 낱말 3,749개(57%).
- 사전·아이 적합: 전체 6,548 중 사전 2,801(43%) · `kid_safe` 599(9%) · kid_core 439. 3권 이상 1,862 중 사전 836(45%) · `kid_safe` 416(22%) · kid_core 297.
- 출처별 새 낱말 중앙값: book_dash 31 · african_storybook 25 · lets_read 36 · gdl 61 · storyweaver 82. 출처 하나 안에서 세우면 ≤8인 책은 0~2권.

판정(출발값):
- **8개(책당 미리 만나기)**: 맞지 않는다. 앞 책을 다 읽었다고 쳐도 241권 중 8 이하는 5권(kid_core를 알 때 10권). 8은 그대로 두되, 그 수가 「다리 책」 표시가 아니라 「미리 만나기에 줄거리 핵심 8개만 고르고 나머지는 문장·그림으로 만난다」로 쓰여야 한다. 표시 기준으로 쓰면 95% 이상이 「다리 필요」가 된다.
- **12개(하루 상한)**: 책 하나만으로도 넘는 날이 대부분이다(≤12인 책 14권, kid_core 기준 45권). 미리 만나기를 8로 자르면 코스 새 낱말에 4개만 남는다 — 섬 3 이후 코스와 겹치는 날은 책이 코스를 밀어낸다. 상한은 「가르치는 낱말」에만 걸고 문맥 노출 낱말은 세지 않아야 현실적이다.
- **3권(복습 기준)**: 맞다. 3권 이상 낱말이 낱말 수로는 28%지만 본문 출현의 86%라 복습 가치가 몰려 있다. 다만 그 가운데 `kid_safe`는 22%뿐이라 관문 통과(아이 적합 판정)가 가장 큰 병목이다 — 이야기 낱말 첫 묶음은 3권 이상·사전 있음·kid_safe 아님(약 420개)이다.
- 한계: 원형으로 묶지 않아 새 낱말 수가 부풀었다(run/runs/ran 각각). 원형 묶기 뒤 다시 잰다. 1·2단계 구분 필드가 없어 레벨별이 아니라 전체·출처별로 쟀다.

## 차례 4 — W4·W5 (2026-12-15)

- W4 쓰임 판정: 계약 `lib/play-content/storyweaver-usage.ts`(쓰임 넷·상태·섬 구간·출발값·`curation_meta.play_usage` 읽기/합치기·이야기 낱말 관문 판정), 순수 초안 `lib/play-factory/usage-draft.ts`(§3.2 표 + 길이 규칙 + 새 낱말 8 상한 → 초안, 확정, 덮음 판, 승인용 SQL). 화면 `/admin/play/curation?tab=usage`(초안 → 확정 · 덮음 판: 단계별 판정·쓰임·발행 · 섬별 · 낱말 덮음). **드라이런** — 저장은 승인 ④ SQL(`jsonb_set … '{play_usage}'`) 뒤.
- W5: 섬 1~3 초안 영어 검사의 임시 규칙(책 쪽 글 낱말 = 경고 `story_word_unverified`)을 관문 기준으로 교체 — 관문 통과(dictionary_kid_core) 책 낱말만 허용, 책에 있지만 관문 전이면 막음 `story_word_ungated:<w>`. 이끎 파이프라인이 그 책의 관문 통과 낱말을 읽어 넘긴다.
- 남음: StoryWeaver 카탈로그 `word_count` 전부 비어 있음(초안에 `word_count_unknown` 표시) · 새 낱말 수는 W1 곡선/책 사다리 연결 전 수동 입력 · 꾸러미 편집기(GuideEditor)는 관문 낱말을 아직 받지 않아 책 낱말이 관문 전으로 막힘(더 엄격한 쪽).

## 차례 5 — 아이용 판정 늘리기 (2026-12-15)

**까닭(읽기 전용 SQL·코드 실측)**
- 판정 칸: `library_books.age_band`(kids·teen·all·adult·NULL=미판정, 기준 `docs/curriculum/AGE_BAND_CRITERIA.md`). 꾸러미 발행 관문 `guidePublishGate`(`book-shelf-server.ts`)가 권리=kids+CC BY, 쓰임=kids+섬 1~6을 요구 — kids가 아니면 재고가 되지 못한다.
- 쓰는 길은 둘뿐이었다. ① `app/api/lcp/dev-process` — **StoryWeaver만** 판정 없이 kids로 둔다. ② `scripts/curriculum/age-band-drain.mjs` — 2026-12-05 한 번 돌았고 기본 `--status published`라 그날 발행된 책만 판정(550행, kids 53 = SW 20·Book Dash 5·Standard Ebooks 28). 그 뒤 들어온 African Storybook·Let's Read·Book Dash·GDL 그림책과 `ready` 상태 책은 한 번도 판정되지 않았다. ③ 어드민 `/admin/curriculum/age-band`는 **조회 전용**(쓰기 화면 없음).
- 결과(그림책 원천 5곳 · published/ready · 쪽 그림 있음): kids+CC BY **56권**(발행 30 — 꾸러미 있음 13·없음 17, ready SW 26). **미판정 CC BY 157권**(발행 48 · ready 109)이 막혀 있다. GDL 28권은 CC BY가 아니라 판정해도 권리 관문 밖. 「23권」은 발행·kids·CC BY·쪽 그림·꾸러미 없음 조건의 당시 값(지금 17 + ready SW는 발행 전).

**만든 것** — `/admin/play/kid-judge`(새 경로, 큐레이션 탭 무변경)
- 미판정 그림책 대기열: 권리 통과 → 섬 2(모으기·잇기) → 다른 고리 → 판정 보류 순. 쪽 글 펼침, 걸림 낱말(폭력·죽음·술·공포·연애·질병)과 그 쪽 굵게 표시.
- 기계 제안은 `ai_review`(규칙 `rule:kid-judge@1`)로만 보이고 저장되지 않는다. 「제안 채우기」는 고르기만 채움. 저장은 사람이 고른 판정만(한 번 50권, `age_band IS NULL`인 행만 — 덮지 않음), `curation_metadata.kid_judge`에 `review:'human_review'`·`decided_by`·제안·일치 여부를 남긴다.
- 화면 위에 레벨 × 고리 유형 재고 표(kids·CC BY). 도움말 `lib/admin/help/play-kid-judge.ts`.
- 일괄 SQL은 만들지 않았다 — 판정은 사람이 화면에서 하는 것이라 대신 쓸 값이 없다.

**재고(kids · CC BY, 2026-12-15, 고리 = `curation_metadata.play_loop` 초안 포함)**

| 레벨 | 찾기·세기(섬1) | 모으기·잇기(섬2) | 견주기·차례(섬3) | 판정 보류 | 계 |
| --- | --- | --- | --- | --- | --- |
| SW 1 | 2 | 0 | 3 | 3 | 8 |
| SW 2 | 3 | 0 | 1 | 3 | 7 |
| SW 3 | 1 | 0 | 2 | 0 | 3 |
| SW 4 | 7 | 0 | 16 | 4 | 27 |
| V1~V6(SW 레벨 없음) | 2 | 1 | 1 | 7 | 11 |
| 계 | 15 | **1** | 23 | 17 | 56 |

- 섬 2 모으기·잇기는 kids 재고 **1권**(V6, 꾸러미 있음). 미판정 CC BY 중 모으기·잇기 초안 **8권**(발행 1 · ready 7) — 대기열 맨 앞에 둔다. 판정이 모두 kids가 되어도 섬 2는 9권뿐이라 원천 확보(새 책 소싱)가 따로 필요하다.
- SW 4가 27권으로 쏠려 있고 SW 1~3은 18권(V 레벨만 있는 11권 별도). 섬 1~2용 낮은 레벨이 모자란다.
- 까닭(why) 초안은 미판정에 2권, kids 0.

**남은 사람 일**: 미판정 CC BY 157권을 화면에서 판정(관리자 계정). 판정 뒤 재고 표를 다시 적는다. ready 상태 kids 26권은 발행 단계가 남았다.

## 차례 4 — W2·W3·이름 규칙·승인 ③ 준비·계약 판 3 (2026-12-15)

- **W2 이야기 낱말 작업대 + W3 책 사다리**: 새 화면 `/admin/play/words`(읽기 전용, 화면도움말 `play-story-words`). 위 = 이끎 꾸러미 책을 `book-ladder.ts` 탐욕 순서로 세운 사다리(아는 낱말 = 섬 1~3 낱말 + dictionary_kid_core, `guide.names` 이름 뺌 · 8 넘으면 「다리 필요」 · 한 권에만 나오는 낱말 밑줄). 아래 = 고른 책의 새 낱말마다 처음 쪽(장면 자르기 자리)·이 책 횟수·다른 책 권수(published·ready 쪽 글 모집단)·사전·kid_safe·소리 클립 2(`word/<w>`·`word/<w>@<bookId>`)·관문(통과 / 승인 ③ 대기 / 아이 적합 표시 필요 / 안 맞음 / 사전 없음)·「이렇게 읽기 필요」(같은 철자 다른 소리 목록). 순수 함수 `lib/play-factory/story-words.ts`, 읽기 `story-words-server.ts`.
- **소리 클립: TTS 하루 한도로 호출하지 않음** — 화면은 모두 「없음」. 장면 자르기도 저장소가 없어 모두 「없음」(자리 = 처음 나오는 쪽).
- **인물 이름 규칙**: `PlayGuidePack.names?: string[]` + 이끎 편집기 「인물 이름」 칸. 여기 명시한 이름(소유격 's 포함)만 섬 1~3 영어 검사에서 뺀다 — 대문자 추측 없음. Gappu Can't Dance 는 꾸러미에 `names: ['Gappu']` 를 넣으면 W5 막음이 풀린다(꾸러미 저장은 이끎 편집기에서 — DB 쓰기 안 함).
- **승인 ③ 준비(실행 안 함)**: 조회 — cone·pyramid·tongue 모두 shared_dictionary 에 있음(archived false) · kid_safe NULL · kid_core 없음. `dictionary_kid_core` 열 word·kid_v_level(0~2)·source(CHECK 8종)·added_at·evidence·split. SQL = kid_safe NULL→true(3) + kid_core 넣기(source `picture_book_audit`, kid_v_level 2, evidence.approval `play-admin-3-20261215`) + 되돌리기. 파일은 세션 scratchpad `approval3.sql`, sha256 `43090b7b8df740bf27be08cce3fe9d53f9c991db1dc0006af375306e2e02ddae`.
  - Cube Cat Cone Cat 의 have·point·shape 는 책 밖 낱말(english_outside_island) — kid_core 로는 풀리지 않는다. 이끎 영어를 섬 낱말로 고치거나 섬 낱말 목록을 넓히는 결정이 필요(남은 일).
- **계약 판 3**: `PLAY_CONTRACT_HANDOFF.md` — 미리 만날 낱말 `elements.premeet`(`readPremeet`), 낱말 클립 id, 색인 `sha256` 맵(선택), 층 표시 curriculum·story, `guide.names`. 모두 선택 칸 · 판 1 견본 그대로 읽힘(테스트). 판 2 번호는 차례 3 낭독 계약 자리로 비워 둠.
- **「요청」 칸 처리**: 이끎 소리 누락·낭독/쪽 글 0·수 낱말 클립 = 대기(TTS 한도·확인 5 판정 전) · sha256 칸 = 계약 반영(값은 다음 소리 생성 때).
- 남은 사람 일: 승인 ③ SQL 승인 · 「이렇게 읽기」 낱말의 읽기 적기·듣기.

## 차례 6 — STEM (2026-12-15)

- **R1 원천**: `strapi.storyweaver.org.in/api/lesson-plans` 목록·상세가 로그인 없이 읽힌다(1.5초 간격, 429 없음). 수업안 **80**(수학 39 · 과학 41), 연결 책 **156권**(설계서 §2.2의 167과 다름 — 활동용·더 읽을 책 번호를 겹침 제거해 센 값), 낱말 593(서로 다른 364). 능력 표시(`stemSkillSet`)는 로그인 없이 `{id}`만 내줘 **skills는 빈 배열**. 이용 조건 문구는 이번에 다시 확인하지 않음(권리 `reference_only` 유지).
- **어디에 있나**: DB에 수업안 데이터는 없었다(`storyweaver_stem` 0행, 관련 표 없음). 저장소에도 없음. → 정적 색인 `apps/web/src/lib/play-factory/stem-index.json`(주제·과목·학년·번호·연결 책과 역할·칸별 개수·낱말만). 수집 `scripts/play/stem/stem-index.mjs`(드라이런 기본, `--write`).
- **L1 카탈로그 키**: 156권 모두 `library_seed_catalog`(source=storyweaver, source_id 앞 숫자)와 일치. `curation_meta.storyweaver_stem` 쓰기는 **승인 ④ 대기** — SQL·되돌리기는 `stemCatalogSql()`(화면에도 표시). 마이그레이션 없음.
- **L3 STEM 화면**: 새 경로 `/admin/play/stem`(큐레이션 탭 파일 무변경) — 주제 지도 22줄(§6), Play 후보 수업안이 모두 줄에 든다(미배정 0), 주제 칸에 수업안 번호·칸 수·낱말·원천 링크, 연결 책의 단계·입고·쓰임 판정. 도움말 `play-stem`(`lib/admin/help/play.ts`).
- **L5 탐험 유닛**: `lib/play-factory/stem.ts` — 다섯 걸음(걸음 1 채점 없음, 3~5만 스스로 근거), 보호자 칸 여섯, 초안 입력 제한(책 본문·주제·섬 낱말), 발행 관문(다섯 걸음·네 기능 스스로 과제·보호자 칸·집에서 해 보기 안전·금지 문구·수업안 유사도·권리·영어/사실/말투안전 사람 검수와 계정 분리). 검수 기록·계정 분리·유사도는 이끎 꾸러미 함수(`canReview`·`currentApprovals`·`reviewSeparation`·`similarityToTeacherNotes`)를 그대로 쓴다. AI 검수는 `reviewer_kind:'ai_review'`+`ai_model`로만 기록, 사람 검수로 세지 않음.
- **시범 3권(초안)** `stem-pilots.ts`: 섬 4 까닭 《The Mango Tree》(식물) · 섬 5 견주어 말하기 《Busy Ants》(동물) · 섬 6 알아보기 《The Case of the Missing Water》(물). 수업안 유사도(원천에서 그 주제 수업안 3개씩 읽어 계산, 문장은 저장하지 않음): 0.286 · 0.182 · 0.200 — 모두 기준 0.3 미만 통과(망고나무는 기준에 가까움 — 검수 때 다시 잰다). 관문 드라이런: 셋 다 검수·권리·유사도 기록 전이라 막힘(내용 칸·안전·금지 문구는 통과).
- 테스트 `stem.test.ts` 15/15 · eslint 변경 파일 0 오류 · tsc(아래 보고).
- **남은 사람 일**: 승인 ④(storyweaver_stem 156행) · 시범 3권의 영어·사실·말투안전 사람 검수(계정 분리) · 《Busy Ants》 다리 세기 근거 쪽 주석 확정 · 책 권리 판정(Busy Ants는 Let's Read).
- **남음(다음)**: 유닛 저장 자리(꾸러미 JSON 또는 표 — 저장 전까지 정적 초안) · 작업대 편집·초안 생성 실행 · 큐레이션 허브에서 STEM 링크(다른 세션 편집 중이라 미반영) · 탐험 유닛 아이 화면(앱 세션).

### 차례 3 — 소리 확인 다시 채움 (2026-12-16, 한도 풀린 뒤)

- 같은 명령으로 남은 45클립 생성 → 계획 91클립 전부 완료(시도 147 · 누적 오디오 6,375토큰 ≈ **$0.057**, 승인 ② 상한 $0.30 안).

| # | 확인 | 결과 | 수치 | 조치(출발값) |
| --- | --- | --- | --- | --- |
| 1 | 같은 낭독자 | FAIL(18/18) | 크기 편차 1.27dB(통과) · 음높이 편차 2.37반음(>2) · 말투 없음 대조 2.17반음 | 대조도 2반음을 넘으므로 문장별 연출 탓이 아니라 목소리 자체 변동 — 연출 유지, 기준을 「대조 +0.5반음 이내」로 바꿔 사람 듣기로 확정 |
| 2 | 속삭임·큰 소리 | **PASS**(4/4) | 모두 받아 적기 일치 | 섬 3부터 틀에 넣어도 됨 |
| 3 | 쉼 표시 | **PASS**(6/6) | 표시 12자리 12 적중 · 표시 읽기 없음 | 덩이 끊기 사용 |
| 4 | 낭독자→인물 | PASS | (어제와 같음) | — |
| 5 | 수 클립 이어 세기 | FAIL(20/20 일치) | 길이 변동 0.25(통과) · 음높이 편차 4.95반음(>2) | 공용 수 클립을 낱개로 이어 붙이지 않는다 — 「one, two, three…」를 한 클립으로 만들고 낱개 클립은 따로 쓴다 |
| 6 | 같은 철자 다른 소리 | PASS(10/10 받아 적기) | 철자만 판정 | 어느 소리였는지는 사람 듣기 |
| 7 | 질문 상승 | FAIL | (어제와 같음) | wh-질문 상승 요구 제거 |
| 8 | 또렷한 낭독 | FAIL(23/23 일치) | 낱말당 0.50~0.77초, 한 낱말 클립 1.39초만 범위 밖 | 한 낱말 클립은 속도 판정에서 뺀다 |

- 남은 사람 일 추가: `c6-*.wav` 10개 — 같은 철자를 맞는 소리로 읽었나. `c5-*.wav` 이어 듣기 — 튐이 들리나.

## 승인 ③·④ 적용 (2026-12-16, 사용자 「승인」)

- 승인 ③ `approval3.sql`(sha 43090b7b…) 적용 — `dictionary_kid_core` +3(cone·pyramid·tongue, approval `play-admin-3-20261215`) · `shared_dictionary.kid_safe` NULL→true 3. 확인 3·3. 되돌리기는 SQL 파일 끝 주석.
- 승인 ④ STEM: 승인본(sha 6111fff7…)의 책 번호 정규식이 `'^(d+)'`(역슬래시 유실)라 0행이 될 오류 → `'^(\d+)'` 한 글자 고친 v2(sha 385b652e…)와 같은 효과를 service role 행 단위 합치기로 적용. `curation_meta.storyweaver_stem` 156/156행, 미대응 0. 되돌리기: `update library_seed_catalog set curation_meta = curation_meta - 'storyweaver_stem' where source='storyweaver' and curation_meta ? 'storyweaver_stem';`
- 꾸러미 2행: Cube Cat(`ec0ba0dc`) point.en 「Cone, pyramid. Same!」 · link.en 「Where is a cone?」(shape·have·point 제거) · contentRevision 3 — **이전 검수(판 2)는 무효, 영어·사실·말투 재검수 필요**. Gappu(`d216ecb2`) `guide.names=['Gappu']`. 두 행 elements_sha256 다시 계산(이전 해시 일치 조건부 갱신).

## 한국어 소리 없이 진행 (2026-12-16, 사용자 결정)

- `guideReadiness`: 핍 소리(`voice.pipOpen/pipPoint/pipLink`)와 그것만 없어 빠진 `variant.pip` 은 missing → warnings. 영어 소리(open·point·link)는 계속 필수. `guidePublishGate` 는 이 경고를 `ready.*` 사유로 다시 올려 발행 기준은 그대로. 한국어 TTS 는 만들지 않는다.

### 차례 2 P3 후속 — 주석 거부 4권 고침 (2026-12-16)

- 모으기(drag_group) 묶음 이름을 보기와 맞춤: `same`(서로 같은 것) / `different`(다른 것), 정답 = 보기 안의 값. 이끎 영어는 바뀌지 않음(contentRevision·검수·영어 소리 그대로, TTS 0클립).
- 첫 확정 `ai:claude-subagent:notes`(그림 직접 확인) → 두 번째 Codex CLI(gpt-6-luna, 그림 첨부) 모두 confirmed. 앞 거부 기록은 고친 주석에 대해 무효라 새 확인으로 바꿈.
- How Do You Sleep? `60f02f7d`: 자는 오리 4 = same · 깬 오리 1 = different, 정답 guard→different. **release dev** (d146a92b→c11b9340).
- How Many? `b0290d59`: 물고기 3·4 점을 몸통으로(58,27)(73,52). **release dev** (ff732464→617873de).
- The Mango Tree `f153a9cc`: 파란 새 3 = same(정답) · 빨강/주황 새 5 = different(빨강·주황 구분 안 함, 쥐는 새가 아니라 점 없음). 꾸러미 검사 칸 채움(이해 질문 2·해 보기·우리 집에서·대화 카드 「Many birds come.」), 낱말 mango(범위 밖)→dog. **release dev** (e5cc6b2c→38046648).
- Ammachi `97ed006c`: 나무 초록 코코넛 점 (17,28) = different · 딴 갈색 코코넛 5 = same(정답 brown→same). 꾸러미 검사 칸 채움, 낱말·여는 낱말 coconut(범위 밖)→brown·ready·good. 주석 두 AI 확인·꾸러미 검사 통과, **개발 발행은 막힘**: `story_word_ungated:coconuts` — 이끎 영어의 coconut 이 dictionary_kid_core 에 없다(추가는 DB 승인 대상). (d76ce22b→d5b6fd72, release 없음)

### 차례 2 P3 이어서 — 꾸러미 낱말 관문 4권 채움 (2026-12-16)

- 막힘 원인: 개발 발행의 `words` = `checkBookBundle` 전체 통과(이해 질문 2~3·해 보기·우리 집에서·대화 카드 칸 + 낱말·여는 낱말이 책에 있고 Play 범위 = CONTENT_WORDS 또는 사전 v_level≤1·kid_safe). 이끎 관문의 나머지 조건은 이미 통과 상태였다.
- 채움(책 쪽 글에서만 · 수업안/교사 안내 문장 안 씀): Gappu Can't Dance `d216ecb2`(질문 3·해 보기·집·카드 「Yes, she can dance.」) · Sleepy Mr Sloth `00eb751d`(낱말 giraffe·branch → tree·bird·bed·sleep, 카드 「He sleeps in the tree.」) · Angry Akku `8bfa38d7`(여는 장면 crow → 9쪽 boy, 낱말 crow·crayons·brick → angry·draw·boy·paper, 카드 「She is angry.」) · Hugs in the City `0dd15a6d`(낱말 + old·young, 카드 「I see a long cat.」).
- 독립 AI 검수(사람 기록 아님, `elements.bundle_core.reviews`, reviewer_kind `ai_review`): english·fact = Codex CLI `codex exec --sandbox read-only`(gpt-6-luna) · tone_safety = 별도 Claude 서브에이전트(claude-sonnet). 12건 모두 approved. 제작 = `ai:claude:bundle-writer`(claude-opus-5-5).
- `release:'dev'`(조건부 갱신·elements_sha256 재계산, status draft 유지): d216ecb2(bb2bc5ce→f93b5c29) · 00eb751d(ab145cd2→bfb696aa) · 8bfa38d7(2fad5db6→e3a8cbfe) · 0dd15a6d(21e84e16→fb98ca54). 저장 뒤 devReleaseGate 재판정 4/4 통과(경고 ready.variant.pip 만).
- 범위 밖 낱말: branch·brick·crayon·crow 는 이미 kid_core(이야기 관문 통과) — 꾸러미 words 는 v_level 기준이라 kid_core 로 열리지 않아 뺐다. giraffe 만 kid_core 없음 → 선택 승인 ③b 후보 SQL(세션 scratchpad `approval3b.sql`, sha256 `61bbe0cabdb53c66003073a0a1e06afbe73f4c658f40162a89e3403187ce5242`, 실행 안 함).
- 소리: 대화 카드 영어 문장은 소리 경로가 없어(아이 화면·관문 모두 클립 요구 없음) 생성하지 않음.

## 2026-12-16 — 이야기 낱말 관문 호출부 결함(fx5)

- 결함: `guideGateFor`(검수 대기·승인·관문 상태)와 편집기 `guideReadiness` 가 `storyWords` 를 넘기지 않아, 관문 통과 낱말(coconut)의 굴절형 `coconuts` 도 `story_word_ungated` 로 막혔다. `book-shelf-server.ts` 에 `loadStoryWords`(굴절 원형으로 dictionary_kid_core 조회) 추가 → `guideGateFor`·`loadBundleBook`(→ GuideEditor `storyWords`)이 같은 값을 쓴다. 회귀 `story-words-server.test.ts`.
- 97ed006c(Ammachi's Amazing Machines): devReleaseGate 통과 → `release:'dev'` (d5b6fd72→e54cd7a2).
- f153a9cc(The Mango Tree): words `dog`→`garden`(2쪽 「in her garden」, 꾸러미 낱말 검사 통과). 재검수 AI 기록 english·fact(codex-cli) · tone_safety(claude 서브에이전트) 승인, devReleaseGate 통과 · release dev 유지 (38046648→fac92447). 안내 영어 변화 없음 → 소리 생성 없음.

### 차례 2 P3 — 관리 화면 9~12 (2026-12-16)

- 9 개발 발행 동작: `dev-release-action.ts`(순수 — 계획·같은 사이트·클립·기록·현황 줄) + `dev-release-server.ts`(관문 입력 = 운영 관문과 같은 권리·쓰임·낱말·storyWords + 영어 클립 색인 voice-g1) + `POST /api/admin/play/dev-release`(admin 만 · Origin/Sec-Fetch-Site 같은 사이트 · 이전 elements_sha256 조건 갱신 · 해시 재계산 · status·revision 그대로). 편집기 「개발 발행」 칸(DevReleasePanel): 관문 통과·사유·경고, 「개발 발행」·「개발 발행 해제」. 운영 발행 변경 없음. 테스트 `dev-release-action.test.ts` 11. DB 에 호출하지 않음.
- 10 검수 화면 확인 기록(ConfirmRecords, 이끎 검수 칸): 쪽 주석 첫 확정 + `page_notes.confirmations[]` + 이끎 검수 + `bundle_core.reviews` — AI 기록(ai_review·모델)/사람 기록을 글로 구분, AI 는 운영 관문에 세지 않음을 표시.
- 11 운영 관문 storyWords: `guidePublishGate` 호출부 = `guideGateFor`(loadStoryWords) · `guide-pipeline`(같은 gatedStoryWords/storyWordLookups) · 개발 발행(dev-release-server, 같은 loadStoryWords). 아이 앱 읽기(`app/kids/_data/*`)는 관문을 부르지 않고 release·status 만 읽음(앱 소유, 변경 없음). 회귀 `guide-gate-story-words.test.ts`(coconut 관문 → coconuts 통과, 사람 조건은 그대로 막음).
- 12 현황판 `/admin/play/curation/dev-release`(읽기만): 이끎 꾸러미별 release·관문 사유·영어 소리 n/3·한국어 핍 소리 경고·쪽 주석 독립 확인 수, 책 이름 → 편집기. 도움말 `play-curation` 탭 키 「개발 발행 현황」(새 키만).

## 차례 5 후속 — 섬 2(모으기·잇기) 후보 찾기 (2026-12-16, 읽기만)

- 파일: `scripts/play/sourcing/island2-candidates-20261216.json`(28권 · 순위·까닭). DB 쓰기 없음. 원천 5곳(StoryWeaver·Book Dash·ASB·Let's Read·GDL) 영어·CC BY(NC/ND 제외)를 제목·소개·주제 낱말(same/different·sort/match/pair·colour/shape)로 점수 매기고 `curation_metadata.play_loop` 초안 신호와 합쳤다. 쪽 그림은 아직 안 봤다 — 고리를 쓰기 전에 그림이 묶을 수 있는 무리를 받치는지 쪽 단위로 확인해야 한다.
- A(입고·sort_pattern 초안·판정 전) 9권: Samoosas!(모양 같음/다름, 1순위) · Different Houses(발행) · Spot and Spike · Look Up · My Special Hair · 찾기 틀이 강한 3권(섬 1에 더 가까움) · 치약(섬 4에 더 가까움). → `/admin/play/kid-judge`에서 아이용 판정이 먼저다.
- B(입고·다른 고리/없음, 잇기 적합) 6권: Everyone Eats(동물↔먹이) · Whose Voice is This?(동물↔소리) · Egg(동물↔알, 발행) · Can Duck Jump?(움직임으로 묶기, 발행) · Stick Your Tongue Out · Different Occupations.
- C(카탈로그만) 13권: ASB Buttons(색·크기 분류, 권리 pass — 입고 1순위) · Types of shoes · Colours · Same Same or Different · How the Insects Got Their Colors · StoryWeaver Sorting Things Around Us / Odd one out / Same or Different? / Different and Similar / We like Different Things(1단계) — StoryWeaver는 본문 접근 401로 권리 보류.
- 판정이 모두 kids가 되면 섬 2 재고는 1 → 최대 16(A 9 + B 6 + 기존 1), 그림 확인으로 줄어든다. 낮은 레벨 공급은 C의 ASB 입고가 필요하다.

### 차례 3 — 확인 결정 반영 · 두 벌 연출표 · 재생 미리보기 · 계약 판 2 (2026-12-16)

- **결정 반영(소리 도구)**: `cast.json` `content_styles`(낱말·wh 질문·예/아니오 질문·이어 세기·코스 문장·부모·핍) + `check_rules` · 순수 규칙 `scripts/kids/voice/voice-rules.mjs`. wh-질문 상승 요구 제거(예/아니오만 상승·판정) · 한 낱말 클립은 속도 판정 제외 · 수는 `countClip`(「One, two, three…」 한 클립, 낱개 이어 붙이기는 `numberConcatError`로 막음) · 같은 낭독자 = 말투 없음 대조 +0.5반음 이내. `tts-checks.mjs --judge` 다시 판정: 1 PASS(2.37 ≤ 2.17+0.5) · 7 해당 없음(시범 질문 22개 모두 wh) · 8 PASS(`clear-p11s2` 제외) · 5 FAIL 그대로(낱개 이어 세기 불가 근거). 테스트 `voice-rules.test.mjs`.
- **두 벌 낭독 계약·연출표**: `lib/play-content/narration.ts`(story·clear 클립, 연출표 direction, `draftDirection` 쪽 글만으로 초안, `synthesisInput`, `narrationPlan`, `narrationGate`, `readNarrationV2`, `pickClip`). 시범 12권(release dev 최신 개정) 연출표 초안 `lib/play-content/narration-directions.json` — 생성 `node --tls-max-v1.2 scripts/kids/voice/narration-directions.mjs`(DB 읽기만), 계획 `--dry`(네트워크 없음). 모두 B 등급·draft(큐레이터 확정 편집기는 아직 없음).
- **생성 계획(실행 안 함, 승인 ① 대상)**: gemini-3.8-flash-tts · 책 12 · 문장 420 · 클립 748(story 374 + clear 374, 되풀이 다시 씀) · 글자 19,444 · 예상 2,491초(41.5분) · 62,276 오디오 토큰 · **약 $0.56**. Tier 1 하루 100회 한도면 생성만 8일 이상 — 한도 상향 또는 Batch 필요.
- **재생 미리보기** `/admin/play/narration`(도움말 `play-narration`): 책 고르기 · 연출표 요약 · 문장마다 이야기/또렷한 듣기 · 이어 듣기와 문장 불빛 · 인물 목소리 표시 · 느리게 0.8배. 소리는 How Do You Sleep? §17 확인 wav(관리자 전용 `/admin/play/narration/clip`)만, 나머지는 「없음」.
- **계약 판 2**: `PLAY_CONTRACT_HANDOFF.md` §10~§13 — `elements.narration_v2`, 소리 주소·sha256·길이, 내려받기 규칙, 견본 `__fixtures__/handoff/narration-two-voice.json`(23문장 두 벌, sha256 = 실제 wav 바이트). 판 1 견본은 `readNarrationV2` = null 로 그대로 읽힘(테스트).
- 남은 사람 일: 12권 연출표 확정(맛·낭독자, A 등급은 문장별 연출·인물) · 두 벌 생성 승인 ① · 버킷/배포 승인 ②.

## 차례 4 후속 — 꾸러미 낱말 규칙·쓰임 탭 책 사다리·다리 기준 보정·원형 재측정 (2026-12-16)

- **꾸러미 낱말 규칙**: `checkBookBundle` 의 `words` 검사가 Play 범위(CONTENT_WORDS · 사전 V1 이하 kid_safe) 밖이라도 **이야기 낱말 관문 통과(dictionary_kid_core) 책 낱말**이면 받는다(굴절 -s/-es/-ies 는 `guide-words` `stems`, mangoes ↔ mango). `bundleContext` 가 `loadStoryWords` 로 넘긴다. 여는 장면·대화 카드·책에 있어야 한다는 조건은 그대로.
- **원형 묶기**: `book-ladder.ts` `lemmatize` — 불규칙 표(ran→run, went→go, children→child 등) + -ies/-es/-s · -ied/-ed · -ing 를 걷은 꼴이 사전·본문 낱말(또는 불규칙 원형)에 있을 때만 묶는다. -er/-est 는 걷지 않는다(mother→moth 방지), morning·evening·thing 등은 그대로.
- **W1 재측정**(`node --tls-max-v1.2 scripts/play/ladder/word-curve.mjs`, 읽기 전용, 같은 241권). 낱말 6,548 → 원형 **4,940**(−24.6%).

| 낱말 | 시작 낱말 | 낱말 수 | 누적 새 낱말 10·25·50·100·150·200·241권 | 책별 새 낱말 중앙값(p25–p75, p90, 최대) | ≤8 | ≤12 | 첫 「8 넘음」 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 철자형 | 없음 | 6,548 | 95 · 287 · 666 · 1,459 · 2,381 · 3,711 · 6,548 | 18 (16–28, 57, 146) | 5 | 14 | 4번째 |
| 철자형 | kid_core 355 | 6,231 | 63 · 220 · 528 · 1,256 · 2,113 · 3,414 · 6,231 | 17 (14–27, 57, 146) | 10 | 45 | 9번째 |
| **원형** | 없음 | 4,940 | 91 · 260 · 573 · 1,171 · 1,848 · 2,870 · 4,940 | 14 (12–20, 41, 99) | 5 | 74 | 4번째 |
| **원형** | kid_core 355 | 4,608 | 55 · 180 · 418 · 945 · 1,566 · 2,560 · 4,608 | 12 (10–19, 41, 99) | 22 | 125 | 13번째 |

- 원형 기준 3권 이상 낱말 1,551개 = **31.4%**, 본문 출현의 **88.6%**. 한 권에만 나오는 원형 2,664개(53.9%). 사전 있음 3,921(79%) · kid_safe 760(15%). 3권 이상 1,551 중 사전 1,478(95%) · kid_safe 641(41%) · kid_core 276.
- 출처별 원형 새 낱말 중앙값: african_storybook 20 · book_dash 26 · lets_read 29 · gdl 50 · storyweaver 66.
- **정정**: 앞 W1 표의 사전 덮음(사전 2,801 · kid_safe 599)은 `shared_dictionary` 를 정렬 없이 쪽 나눠 읽어 행이 빠진 값이었다. 정렬(`order('word')`)로 다시 읽으면 철자형 6,548 중 사전 5,403(82.5%) · kid_safe 1,285(19.6%) · kid_core 575, 3권 이상 1,862 중 사전 1,743 · kid_safe 930. 누적·분포 값은 같다.
- 판정 갱신: 원형으로 묶어도 8 이하 책은 kid_core 를 알 때 22권(9%) — 「8 넘으면 다리」는 여전히 91%를 표시한다. 12(하루 상한)는 원형·kid_core 기준 125권(52%)이 맞는다. 3권 기준은 그대로 맞다.

- **다리 기준 보정(bridge_needed)**: 새 낱말 중 8개까지는 가르치는 낱말(미리 만나기), 나머지는 문맥 노출. 원형·kid_core 기준 책별 문맥 낱말 수 p50 4 · p75 11 · p90 33 · 0인 책 22, 본문 대비 비율 p50 2.7% · p75 4.4% · p90 6.9% · 최대 15.9%(본문 낱말 중앙값 177). → **문맥 비율 > 5%면 다리 필요**(45권, 18.7%), 본문 길이를 모르면 문맥 낱말 > 11(p75). 옛 기준(새 낱말 > 8)은 원형 219권(91%) · 철자형 231권(96%). `USAGE_DEFAULTS.contextMaxPct`·`contextMaxCount`, `usage-draft.ts` `bridgeNeeded`. 5%는 「모르는 낱말 5% 이하면 문맥으로 읽힌다」는 95% 덮음 기준과도 맞는다 — 실제 이해는 학습자 확인 전이다.
- **쓰임 탭 책 사다리**: `/admin/play/curation?tab=usage` 초안의 새 낱말 수를 책 사다리로 자동 채움 — 같은 단계의 입고 책(쪽 글 있음)을 원형 사다리로 세우고, 아는 낱말 = 섬 1~3 낱말 + dictionary_kid_core. 입력 칸은 덮어쓰기용으로 남김. 본문 낱말 수가 다리 비율 분모(`basis.tokens`). 입고 안 된 책은 「책 사다리 없음」. 도움말 같은 커밋.
- 남음: 사다리는 StoryWeaver 카탈로그 중 입고된 책만 센다(카탈로그 대부분은 쪽 글 없음). 원형 규칙은 사전 품사 없이 철자 규칙이라 left(왼쪽)·saw(톱) 같은 명사도 동사 원형으로 묶는다.

## 차례 5·6 이어서 — 13~16 (2026-12-16)

- **13 링크**: `/admin/play/curation` 머리에 STEM(`/admin/play/stem`) · 아이용 판정(`/admin/play/kid-judge`) · 이야기 낱말(`/admin/play/words`) 링크(사이드바 작업 공간 수는 그대로). 도움말 `play-curation` 「머리 연결 링크」.
- **14 유닛 저장 자리**: 새 표 없이 중심 책 `library_books.curation_metadata.play_stem_unit`(jsonb 키 하나). `stem.ts` `readStemUnit`·`withStemUnit`·`applyUnitEdit`(바뀐 칸만 · 개정 +1 · 편집자 기록)·`parseUnitEdit`·`stemUnitSeedSql`, 읽기·저장 `stem-units-server.ts`, API `POST /api/admin/play/stem-unit`(관리자 · 같은 사이트 · 개정 조건부 · 키 없으면 `dry_run` 쓰기 없음), 화면 편집기 `StemUnitEditor`. 승인 SQL(씨앗 3행 · 키 있으면 건너뜀 · 되돌리기 = 키 빼기)은 세션 scratchpad `approval-stem-units.sql` — **승인 대기, 적용 안 함**.
- **15 시범 3권 AI 검수**(모두 `reviewer_kind:'ai_review'`, 사람 검수로 세지 않음 · `stem-pilots.ts` `AI_RECORDS`):
  - english·fact = Codex CLI `codex exec --sandbox read-only`(gpt-6-luna, Busy Ants 2쪽 그림 첨부). Mango english 승인 · fact 고침 요청(「잎이 숨겨 준다」는 3쪽 글에 없음) · Busy Ants english·fact 고침 요청(2쪽 그림에서 다리를 셀 수 없음) · Missing Water english·fact 승인. Codex 입력에서 한국어 보호자 칸이 깨져 읽혀 보호자 칸 사실 검수는 빠짐 — 다시 받아야 함.
  - tone_safety = 별도 Claude 서브에이전트(claude-sonnet). Busy Ants 승인 · Mango·Missing Water 고침 요청(밖 활동에 「어른과 함께」 없음, 물웅덩이 근처).
  - 유사도 다시 잼(같은 주제 수업안 3개를 원천에서 읽어 계산 · 문장 저장 안 함): Mango 0.286(#9·#20·#30) · Busy Ants 0.182(#8·#11·#65) · Missing Water 0.200(#372·#373·#375) — 어제와 같은 값, 모두 0.3 미만. Mango 는 여유 0.014.
  - Busy Ants 2쪽 근거 주석: Claude(약 50마리 줄, 다리 셀 수 없음)·Codex(약 27마리 줄, 다리 셀 수 없음) **둘 다 거부**. 8쪽(큰 공을 든 개미)은 「작은 동물도 힘세다」 근거로 맞음(Claude). → 다리 세기 근거를 다른 쪽·다른 책으로 바꾸거나 고리를 바꿔야 함.
- **16 아이용 판정 AI 제안**: 미판정 CC BY 157권(쪽 글 전부)을 Claude 서브에이전트 2개(청크 4)와 Codex CLI 가 따로 판정 → `lib/play-factory/kid-judge-ai-20261216.json`. 둘 다 kids **142** · Claude all/Codex kids 3 · Claude kids/Codex hold 9 · Claude hold/Codex kids 1 · teen/hold 1(The cooking game) · kids/all 1. Codex 가 UUID 3개를 틀리게 적어 편집 거리로 맞춤, 빠진 7권은 다시 돌림. `/admin/play/kid-judge` 책마다 두 제안(ai_review)과 같음/다름 표시 — 저장·판정 아님. 142권 age_band 쓰기 SQL 은 scratchpad `approval-kid-ai.sql` — **승인 대기, 적용 안 함**. Claude 쪽 kids 이유는 대부분 공통 문장(책별 인용 아님).
- **남은 일**: 승인 2건(아래 보고) · Mango·Missing Water 보호자 칸 「어른과 함께」 고친 뒤 개정 2 재검수 · Busy Ants 근거 쪽 바꾸기 · 보호자 칸 사실 검수(한국어 입력 인코딩 고쳐 다시).

## TTS 하루 한도 — 첫날 확인 (2026-12-16)

- 도구 `node --tls-max-v1.2 scripts/kids/voice/quota-probe.mjs`(재실행 시 끝난 확인 건너뜀 · TTS 상한 10 · 7초 간격 · 429면 그날 멈춤 · 재시도 없음) · 결과 `scripts/kids/voice/checks/20261216-quota/results.json` + c1·c2·c3·c5 wav(c4 3·6·9분 wav 34MB는 커밋 안 함, 로컬만).
- **쓴 요청: TTS 7회**(시험 몫 10 안, 429 없음, gemini-3.8-flash-tts, 영어만) · 받아 적기 gemini-3.8-flash 28회(TTS 한도와 별개) · 모델 목록 1회. 오디오 출력 20,935토큰 · **TTS 약 $0.19**(표준 $9/1M) + 받아 적기 소액(미집계). 오늘(태평양 날짜) 앞서 쓴 몫은 로그 추정 약 51 → 약 58.
- **남은 한도 머리글: 없음.** 응답 머리글에 rate/quota/remaining 항목이 하나도 없다 → 「한 요청 = 1회로 세어지는가」는 **모름**(AI Studio 한도 화면에서 전후 비교 필요). 다만 모든 요청이 HTTP 응답 1개·소리 1개로 와서 조각 수만큼 세어질 근거도 없다.

| # | 확인 | 소리 | 결과 | 수치 |
| --- | --- | --- | --- | --- |
| 1 | 문장 10 · 긴 쉼 한 글 | 1개(29.9초) | **됨** — 0.6초 자르기 10/10, 받아 적기 10/10 차례대로 | 쉼 최소 0.82·중앙 1.02초 · 낱말당 0.30~0.50초 · 크기 편차 0.94dB |
| 2 | 조각마다 말투(10조각 중 3개 다름) | 1개(34.5초) | **됨**(한 요청·소리 하나) — 받아 적기 10/10, 자르기 11/10(속삭임 조각 안에서 한 번 더 끊김) | 크기 편차 8.2dB(속삭임 탓, 말투 반영됨) |
| 3 | 목소리 둘(Sulafat·Puck) 대화 6 | 1개(17.1초) | **됨** — 6/6 차례대로, 두 목소리 높이 차 크게 나옴 | 높이 편차 6.0반음(목소리 다름) |
| 4 | 긴 요청 3·6·9분 | 각 1개 | **잘림 없음, 흔들림 작음 / 자르기 실패** — 9분 분량 글이 5.9분으로 옴. 문장이 많으면 긴 쉼이 0.2~0.6초로 줄어 0.6초 자르기 30/49·70/93·107/128, 받아 적기 일치 8·26·33 | 앞⅓ 대비 뒤⅓: 높이 −0.8/−0.7/+0.6반음 · 크기 +1.2/−1.6/+3.0dB · 낱말당 −0.05/−0.15/−0.08초 |
| 5 | 낱말 25 | 1개(41.7초) | **됨** — 25/25 잘림 없음, 받아 적기 25/25 | 끝 기울기 잰 15개 중 올라감(>1반음) 2 · 내려감 7 · 평균 −0.34반음 |
| 6 | 받아 적기 10개 묶음 번호별 | — | **됨**(짧은 조각) — c1 10/10·c3 6/6·c5 25/25 번호 일치. c4 불일치는 자르기 어긋남 탓(받아 적기 탓과 분리 못 함) | — |

- 읽어서 확인(호출 없음, 공식 문서 aistudio.google.com/docs): 3.8 Flash-Lite 음성 하루 한도 **모름**(한도 문서에 TTS 표 없음) · 묶음(Batch): 3.8 음성 모델 페이지는 「Batch 지원」, 묶음 문서는 generateContent 형식만 — Interactions 말투 칸(speech_metadata)이 묶음에서 되는지 **모름**, 3.8 음성의 대기 토큰 한도 **모름**(2.5 Flash TTS는 Tier1 10만), 값 절반($4.50/1M) · Tier 2 음성 한도 **모름**(조건: 선결제 누적 $100 즉시 또는 후불 $100+3일) · 429가 한도에 세어지는지 **모름** · 남은 한도는 AI Studio `rate-limit` 화면에서만. 3.8 음성 값은 2027-01-01부터 두 배($18/1M).
- **고친 출발값**(`scripts/kids/voice/quota-defaults.json`, cast.json 반영은 소리 도구 세션): 요청 길이 6분 → **3분·문장 20개 이하**(문장당 글 조각 하나 + 긴 쉼), 무음 0.6초 유지(어긋나면 0.5/0.8 다시 → 받아 적기 재정렬 → 고침 묶음), 낱말 25 유지(끝 올라간 낱말만 고침), 받아 적기 10 유지, 조각별 말투 한 요청 허용, 목소리 둘.
- 남은 확인: 문장 20~40 사이 자르기 한계 · 조각별 글(c2 방식)로 긴 책을 담을 때 쉼 유지 · AI Studio 화면으로 요청당 1회 세기.

## 음성 하루 100회 대응 — Q1~Q5 도구 (2026-12-16, TTS 호출 없음)

- 도구 `scripts/kids/voice/queue/`: `config.mjs`(cast.json `quota` → `quota-defaults.json` → 설계 출발값 6분·0.6초·25·10) · `targets.mjs`(대상·무료 글 검사·한국어/글자 낱소리/챈트 막힘) · `assemble.mjs`(Q1 목소리·말투별 담기, 6분·목소리 둘·조각 번호, 해시 장부 글+목소리+말투+모델) · `split.mjs`(Q2 무음 자르기·조각 수 대조·받아 적기 시각 폴백·쪽 잇기와 문장 시각) · `verify.mjs`(Q3 묶음 받아 적기·길이·크기·높이·요청 안 흔들림·낱말 끝 올림) · `queue.mjs`(Q4 상태·우선순위 5·몫 70/20/10·429 멈춤·반 쪼개기·고침 묶음·한 줄 기록·예상 끝) · `run.mjs`(실제 호출 유일 경로: 승인 항목만, 호출 직전 한 번 셈, 7초 간격, 재시도 없음) · `cli.mjs plan|enqueue|approve|status|run`. 한 클립 길 `gemini-tts.mjs` 그대로(loadKey·toWav·listen 재사용).
- Q5 `/admin/play/voice-queue`(도움말 `play-voice-queue`): 오늘 몫·대기열·책별 두 벌 통과 문장·실패와 고침·예상 끝·날마다 한 줄 + 책 줄 「대기열에 넣기」(inbox.json, 로컬 개발 서버만). 책 꾸러미 편집기 낭독 칸 단추는 편집기에 다른 세션의 미커밋 변경이 있어 이번엔 넣지 않음(낭독 미리보기에서 대기열로 링크).
- `cli.mjs plan` (출발값, 장부 비어 있음, 12권 = DB release='dev' 최신 개정과 연출표 일치 확인): 대상 774조각 · 글 검사 걸림 0 · 중복 다시 씀 9 · 요청 **33**(또렷한 낭독 13 · 수 이어 세기 1(count/1-1~1-20) · 이야기 낭독 18 · 확인 7 예/아니오 시험 1) · **56.4분** · 84,555 오디오 토큰 · **$0.76** · 생산 32/70 → **하루** · 책당 요청 2.6. 빠진 이끎 영어 클립 0(색인·파일 모두 있음). 고침은 하루 고침 몫 20 으로 따로.
- 남은 것: 첫날 확인 6가지 결과로 `requestBody` 모양·출발값 확정(quota-defaults.json) → 사용자 범위 승인 → 17시 뒤 `run` → 스토리지 올리기·꾸러미 `narration_v2` 쓰기(장부 읽기 단계, 미구현).

## 2026-12-16 하루 정리 · 사용자 결정 거리

- 섬 2 후보(`scripts/play/sourcing/island2-candidates-20261216.json`) 28권: 입고·아이용 판정 대기 9(1순위 Samoosas!) · 입고·잇기 맞음 6 · 카탈로그만 13(1순위 ASB Buttons). 쪽 그림 확인 전.
- 음성 대기열 Q1~Q5: d3b75ebd5 · d75e0b100 + 이야기 쪽 잇기. 첫날 확인 출발값 **3분·문장 20개 이하**(`quota-defaults.json`).
- 오늘 적용한 SQL: usage-pilot 12 · giraffe · stem-units 3 · kid-ai 142 · reconfirm 10 · mango 고침.
- 개발 관문 11/12 통과 — Ammachi 대기.
- 남은 사람(→AI 배정 가능) 일: 섬 2 아이용 판정 9권 · Busy Ants 근거 쪽 바꾸기 · 보호자 칸 사실 검수 · Ammachi 관문 · AI Studio 한도 화면으로 요청당 1회 세기 확인 · 대기열 범위 승인 후 17시 뒤 `run`.
- 길 넓히기(§4, 공식 문서 읽기만 · API 호출 없음 · 등급/한도 신청 안 함): Batch — 3.8 Flash TTS 모델 페이지 「Batch 지원」, Batch 문서는 generateContent 형식만, Interactions 말투 칸(speech_metadata)이 Batch에서 되는지 **모름**, 값 $4.50/1M(표준의 절반), 3.8 음성 대기(enqueued) 토큰 한도 **모름**(2.5 Flash TTS Tier1 10만) · Flash-Lite TTS 값 $6/1M, 하루 한도 **모름** · Tier 2 조건: 선결제 누적 $100(즉시) 또는 후불 $100+3일, 음성 한도 **모름** · 2027-01-01부터 3.8 음성 값 2배.
- **사용자 결정**: ① Tier 2 올리기 — $100 결제 필요, 음성 한도 증가폭 모름(품 적음) ② Batch 시험 — 또렷한 낭독 한 권, 비용 절반·처리 지연(최대 24시간)·말투 칸 지원 여부 직접 확인 필요(품 중간, 요청 형식을 generateContent로 바꿀 수 있음) ③ Flash-Lite 비교 — 낱말 20개×2 모델 = 시험 몫 약 2~4회, 값 1/3 싸짐 대신 품질 비교 필요(품 적음). 결정 전 실행 없음.

## 2026-12-16 차례 7 — 낱말 맞춤 도구 견주기(§5.2)

- 한 것: `scripts/kids/voice/align/`(순수 `align.mjs` · `cli.mjs measure|ledger` · 테스트 12). TTS 생성 0 · DB 쓰기 0 · 대기열/장부 읽기만. 받아 적기(일반 모델 `gemini-3.8-flash`, TTS 몫 밖) **10회**(상한 20).
- 후보: ① 받아 적기 모델에 낱말 시각 요구 ② 로컬 에너지 맞춤(말 구간 안 음절 비례 + 무음 틈·가장 조용한 틀로 경계 당김) ③ 로컬 강제 정렬 도구 — `.venv`·전역 pip·node_modules 에 whisper·aeneas·vosk·MFA 없음(ffmpeg 만 있음). 설치하지 않음.
- 실측(`checks/20261215` 또렷한/이야기 낭독 10줄, 60낱말, `align-measure.json`): 모델은 10/10 낱말 수·순서 맞음, 그러나 두 방법 시작 시각 차 **중간 0.275초 · 0.2초 넘음 57%** → 기준(중간 ≤0.08·초과 ≤5%) 통과 **0/10**. 시작·끝 맞춰 늘려도 중간 0.226초.
- 실패 모양: 모델 시각은 클립 길이보다 짧게 눌림(마지막 끝이 실제 길이의 60~99%, 배율 1.05~1.80) · 앞 무음 무시(`clear-p02s2` 실제 첫 소리 0.40초, 모델 0.10초). 에너지 맞춤은 붙은 낱말(「I sleep」)을 못 가르고 무음 없는 경계는 음절 비례 추정에 그친다. 손 확인(ffmpeg silencedetect·틀 크기) 한 줄에서 에너지 쪽이 무음 경계 낱말은 맞고 모델이 0.3~0.5초 앞섬.
- 정한 것: 줄 판정 `gateLine` = 모델 시각을 쓰되 낱말 수·오름차순·길이 안 + **에너지 맞춤과 기준 안 일치**, 한 낱말 줄 제외. 지금 도구로는 통과 0 → **낱말 불빛 끔, 문장 불빛만**(추정으로 채우지 않음). `cli.mjs ledger` 는 통과 줄(대기열 최신 시도=장부 요청·판정 통과·sha 일치)만 `scripts/kids/voice/queue/word-times.json` 에 쓰고 미달은 reasons 만. 장부가 아직 없어 이번 실행은 쓰지 않음.
- 남은 사람 일: 강제 정렬 도구 설치 승인(후보 aeneas 또는 whisper-timestamped/MFA — 설치 시 `align.mjs` 에 같은 꼴 함수로 붙여 같은 기준으로 재측정) · 사람(→AI) 표시 낱말 50개 기준표.

## 2026-12-16 어드민 지시 2 — 소리·책 공급·범위 (ROUND2)

- **V1 대기열**: 60요청(생산 59·시험 1) · 3,223초 · 조각 통과 195 / 실패 570(25%). 원인 = 무음 수가 안 맞을 때 「가장 긴 무음」에서 잘라 문장 안 긴 쉼(말줄임·따옴표)에서 한 칸씩 밀림 + 흔들림 기준에 어긋난 조각 섞임. 고침 `4005b3c26`(글자 수 기대 경계 DP · 통과 조각만 흔들림 기준 · 요청 원본 `queue/raw/` 보관). 오늘 원본은 저장 안 돼 다시 자르기 불가 → 고침 길 58요청/567조각, 12-17~19(하루 26·26·24요청).
- **V2 올리기**: `1784ecd9e` · 통과 조각만 `play-book-audio/<book>/<set>/<sha256>.wav` · 12권 `narration_v2`·`page_words` 씀(문장의 약 25%). 쪽 길이를 실제 WAV로 `5b785b89d`(장부 9쪽·꾸러미 6권 고침). 남음: 앞 무음 깎임만큼 `sentence_starts` 당기기.
- **V3 한도 세기**: AI Studio 사용량(AI Simulation, 최근 1일) 총 요청 401 · 429 있음 — 모델·날짜별 숫자가 차트 안이라 「한 요청 = 1회」 **모름**.
- **V4**: 수 클립 20조각 중 1 통과, 19조각 고침 길(12-17).
- **V5 계약**: 판 5 `9703c455d`(수 클립 `count/1-<n>` — 앱 `word/<수>` 요청과 id 다름, 앱 확인 필요 · sha256 · `book_count`), 판 6 `1f4f7f705`(탐험 유닛), 판 4(다음 앱 층) 문서는 미커밋.
- **W1**: 두 AI 일치 1,157낱말 `dictionary_kid_core` 적용(승인 ② · sha cc91b1e3) → 1,513행. 낱말 클립 450낱말/18요청 대기(`word_daily_max: 6`).
- **W2·premeet**: `splitPremeet` `3beb7915d` · 12권 premeet(가르침 8 · 만남 4~184 · book_count). 다리 5%는 12권 모두 걸림 → 제안 `PLAY_BRIDGE_PROPOSAL.md`(`427435bc1`, 기준값 미변경).
- **관문 버그**: 쪽 번호를 0부터 검사 → 1부터로 `0cfdcf2f9`. 12권 다시 12/12.
- **W3 섬 2**: 개발 발행 5권(Visiting grandmother · Samoosas! · Whose Voice · Everyone Eats · Same Same or Different, 이끎 클립 15 `4339fc285`). 소리만 남은 초안 6권(Colours · Buttons · Types of shoes · My first pair · Can Duck Jump · Look Up, `f7624e1c3`, 줄 18개 미생성). Can Duck Jump 의 닭 「fly」 묶음은 책 글 근거 없음 — 발행 전 다시 볼 것. 막힘: Different Houses(고리 재설계) · Different Occupations(초안 미완·chef) · How the Insects(license 표기 `CC-BY-4.0`).
- **W4**: 견주기 규칙 `784a698bd` → 새 표본 14/20 → 서수 빼고 4쪽 이상 `b0d8bea63`(옛 17/20 · 새 18/20, 문턱은 두 표본으로 고름). DB `play_loop` 재계산 안 함.
- **W5 Ammachi**: 해시 결속으로 낡은 확정 → 두 AI 재확정, 통과.
- **§4 STEM**: 개정 3 세 갈래 AI 검수 통과(Mango 유사도 0.286→0) · Missing Water 개정 4(물탱크 구분).
- **§5 S1~S5**: `326301c3a` · 승인 ③ 카탈로그 19,835행(`play_usage` 19,823+12 · `content_age`). S4: 2~3단계 입고 10권 · 다리 없는 책 0. 입고 후보 StoryWeaver 2~3단계 130권 모두 권리 hold(/read 401).
- **§6**: `/admin/play/review-sheet` `475d91978` — 브라우저 확인 못 함(3000 서버 꺼짐).
- **§7 독립 검토**: 1~5 통과(파일 241 해시 일치 · 순서 · 1,157 집합 동일 · 영어만 · 견본 18/18). 앱 지적 두 커밋: `ca119064c` 어드민 소유(오탐), `3b7e8de52` 어드민 세션이 앱 소유 `lib/play-content` 고침 — 같은 유형 `3c5ffc141`·`2a762fa86`·`d75e0b100`. 이후 어드민은 `lib/play-content` 를 고치지 않는다.
- **미커밋**: `voice-g1.json`(다른 세션 변경과 섞임 · 섬 2 이끎 15클립 색인 포함 · 한국어 핍 색인 2건 파일 없음) · 계약 문서 판 4 + 앱 요청 두 줄.

## 게시판 답(24차 · 2026-12-25 저녁 · PLAY_CROSS_SESSION_BOARD 는 세계 공장 파일이라 직접 고치지 않음)

### 4. 어드민 ← 모자란 낭독 19문장 — 답함

- **새로 만들 문장 0 · 대기열에 넣은 것 0.** 19문장 모두 통과 클립이 이미 있고 꾸러미 `narration_v2` 에 올라가 있으며 판정 기록(R14 · `audit-records/<bundle_id>.json`, 10권 모두 전수·뜻 바뀜 0 · 기록 `elements_sha256` = 지금 꾸러미)도 통과다.
- **못 찾은 까닭:** 같은 글·목소리·말투·모델 문장이 다른 책에서 먼저 만들어져 `assemble.mjs dedupe` 가 그 클립을 다시 썼다. 그래서 자기 책 폴더 `narr/<책 id>/pNNs1-clear.wav` 파일과 대기열 항목이 생기지 않았다. 움직임 공장은 자기 책 폴더 경로만 찾는다(`stories.json` · `join.py`).
- **쓰는 법(공장 쪽):** 아래 원본 파일(`apps/web/public/kids/media/narr/` 아래 · sha 확인함)을 쓰거나 꾸러미 `narration_v2.sentences[].clear.url`·`sha256` 을 읽는다. 1~4번으로 네 편, 19개로 아홉 편이 모두 찬다. 어드민은 남의 영역으로 복사하지 않았다.

| # | 책 · 쪽 | 문장 | 원본 `narr/…-clear.wav` | sha(앞 12) |
|---|---|---|---|---|
| 1 | One, Two, Three `11797e99` p3 | I see three cups. | bb3d20ab-fea0-4c09-b2c8-daffe84079fc/p04s1 | 6a885934fe0f |
| 2 | Is It a Bird? `02ddcb49` p3 | I see a yellow bird. | 8375b23f-0ffc-43fa-9303-9cc3abd48051/p02s1 | 2d1bd07f50d9 |
| 3 | Here Is My Bread `4f753288` p1 | Here is my bread. | 025bcea7-9654-4489-8d80-7d54ddad576c/p03s1 | 7eb71aa198ce |
| 4 | This Is My Arm `ec2cae6b` p1 | This is my arm. | 43af7784-23ad-4a99-b664-cd0ed7c608c6/p05s1 | f11556dee8af |
| 5 | Pip Is Pink `accd0950` p4 | The sun is yellow. | af4dab62-3c86-4172-902b-da1b9488bbcd/p05s2 | 7196b84ea864 |
| 6 | Pip Is Pink `accd0950` p5 | My hat is green. | 9eabc6f9-d32d-46a9-8b28-17bb5039ca71/p03s1 | 0952f334e982 |
| 7 | My Leg and Me `e1e03e3a` p1 | This is my leg. | 43af7784-23ad-4a99-b664-cd0ed7c608c6/p02s1 | af33a4593226 |
| 8 | My Leg and Me `e1e03e3a` p6 | I sit down. | 22883fe3-65d2-4bc6-96df-6c9d6515cb1c/p04s1 | f1b0056e6af1 |
| 9 | The Sun, the Moon, and My Egg `09153631` p1 | I see the sun. | 85d2045d-e4da-4183-8dc0-65a3ed75520d/p01s1 | c969eec97f09 |
| 10 | 같은 책 p2 | I see the moon. | 85d2045d-e4da-4183-8dc0-65a3ed75520d/p02s1 | 3b57f8001595 |
| 11 | 같은 책 p5 | Here is my red cup. | d82e0af0-7f86-4b97-887a-391930a0e909/p05s1 | e92142d6a6b1 |
| 12 | Here Is My Box `a674b938` p1 | Here is my door. | d82e0af0-7f86-4b97-887a-391930a0e909/p01s1 | 788a1f9703c4 |
| 13 | 같은 책 p3 | Here is my green bag. | d82e0af0-7f86-4b97-887a-391930a0e909/p03s1 | ab50a4c538b9 |
| 14 | 같은 책 p4 | Here is my box. | d82e0af0-7f86-4b97-887a-391930a0e909/p06s1 | 55c3b939d634 |
| 15 | This Is My Head `25a9c84a` p1 | This is my head. | 43af7784-23ad-4a99-b664-cd0ed7c608c6/p01s1 | eba554646764 |
| 16 | 같은 책 p3 | This is my ear. | 43af7784-23ad-4a99-b664-cd0ed7c608c6/p06s1 | c9cfc9a0f44f |
| 17 | 같은 책 p4 | This is my mouth. | fa8ad130-f2a6-4fbe-a35e-f7a5c8a4b160/p03s1 | 712b9bed0ca7 |
| 18 | 같은 책 p5 | This is my hand. | 43af7784-23ad-4a99-b664-cd0ed7c608c6/p03s1 | 48e927e7cc4b |
| 19 | 같은 책 p6 | This is my foot. | 43af7784-23ad-4a99-b664-cd0ed7c608c6/p10s1 | af9e62e09089 |

- **「One, Two, Three」 정본 = `11797e99-7640-45ed-b87b-5ada8d3ea641`.** 두 id 는 중복이 아니라 다른 유닛의 다른 책이다: `11797e99` = `own-unitfit-numbers`(유닛 numbers · 6쪽 · 처음 코스 11 · 꾸러미 8e6cef95) · `b642c367` = `own-unitfit-count-picnic`(유닛 count-picnic · 7쪽 · 처음 코스 96 · 꾸러미 2bb7acb0). 게시판 numbers 행은 `11797e99` 다(공장 `story-books.ts` `unit-fit-numbers` 6쪽 글과 같음).

### 24차 나머지 답

- **2) 섬 1 유닛 맞춤 이야기 31편 표:** 이미 계약 판 17(PLAY_CONTRACT_HANDOFF §43~45 · `reviews/r23/isl1-story-motion/timetable.json` · 커밋 f1c927904). 새 그림 5 · R14 30 · 셋 다 4(유닛 2·4·7·11). 쪽 바꾸기 10편 계획 sha `5a028bd0…`(두 AI 새 판정 · 판정 쪽 sha 결속) 승인 대기.
- **3) 17시 뒤:** 예약 하나(17:25)로 정리 — publish → 다른 모델 전수 판정(`gemini-3.5-flash`, 응답 모델 확인) → 새 관문 발행. 429 면 다음 날. 내린 네 권(Angry Akku · Gappu · Cube Cat · Ammachi)은 고친 문장이 새 클립으로 오고 전수 판정이 통과할 때만 다시 연다. 옛 17:07 예약(옛 관문 문구)은 지웠다.
- **4) 지워진 임시 폴더:** 산출물은 이제 admin `reviews/` 에만 쓴다. 잃은 것은 이미 적용한 쓰기의 「앞 모습」 백업(r5·r6·r8·r10·r11·r13·r15·r17·r18 꾸러미·대기열·쓰임 사진)뿐이다. **다시 만들 것 없음** — 승인 대기 SQL 로 적혀 있던 approval3b(giraffe)·stem-units(52행)·아이용 판정(157권 중 kids 153)은 DB 조회로 모두 적용돼 있음을 확인했다. 되돌리기는 저장소에 있는 rollback.sql·계획 파일과 DB 꾸러미 revision 이력으로 한다(대기열·장부는 git 밖 런타임 파일이라 항목 history 로만).

### 24차 적용(사용자 「적용 승인」 · 2026-12-25 저녁)

- **권리 표기**: MCP `apply_migration` `play_band_ga_rights_credit_fix`(SQL sha256 `183e5a9a…2089`) 성공 · 뒤 조회 Dog's Day credit「Author: Sunando C · Illustrator: Sunando C」· illustrators ["Sunando C"] · I Like 원 출판 구절 빠짐 · sources 1개. 되돌리기 `reviews/r23/rights-sql/_rollback_*`(삭제 없음).
- **이름 4권**: `premeet-names-apply.mts --commit --confirm-sha d1cfd50d…` → 4/4 씀(Pula · Pip · Pip · Mr Sloth) · 앞 모습 `reviews/r23/names/premeet-names-backup-r23.json`.
- **섬 1 쪽 그림 10편**: `upload-pages.mjs --commit` 63(올림 39 · 이미 있음 24 · 실패 0) → `swap-pages-r9.mts --require-sha --commit --confirm-sha 5a028bd0…` 10편 새 revision · 앞 모습 `reviews/r23/isl1-swap/backup-r23-swap-before.json` · 되돌리기 `rollback.sql`(sha `370664a1…`). 새 revision 이라 관문이 `narration.audit_missing` 으로 다시 열기를 막음(설계대로).
- **다시 듣기·다시 열기(R14)**: 10편 + 이름 넣은 Pip 2권 = 12권을 `narration-audit.mts`(AUDIT_MODEL `gemini-3.5-flash` · 응답 `gemini-3.6-flash` · 러너 아님) → 12/12 전수·뜻 어긋남 0 · 12호출(`reviews/r24/audit-reopen-12.log`). `read-aloud-release-r6.mts --only reviews/r24/reopen-12.txt` 계획 sha `80f33dd3…dbab9` → 10권 개발 발행(dev). Pip 2권은 발행 표시가 그대로라 후보가 아니고, 판정 기록 elements sha 가 새 값(4cd83d73 · d5c67a97)과 같아 관문 통과 상태.

- **25차-2(17:25 손 실행)**: 낭독 요청 92 → 꾸러미 18 씀 → 전수 판정 18/18(응답 gemini-3.6-flash) → 섬 2·3 유닛 맞춤 13권 개발 발행(계획 sha `47a2095b…`) · 내린 네 권(Angry Akku · Gappu · Cube Cat · Ammachi)은 고친 문장이 차례 #406~#486 이라 오늘 안 와서 닫힌 그대로.

### 26차(2026-12-25 밤 · 조율 19:20)

1. **하루 낭독 예약**: 세션 예약 `adb6bdca`(매일 17:07 · 다음 12-26 17:37 무렵 · 세션이 닫히면 사라지고 7일 뒤 끝남)가 낭독 → publish → 다른 모델 전수 판정 → 새 관문 발행 → 기록을 돈다. 25차에 실수로 지운 예약을 대신한다.
2. **뜻 고침 7요청 맨 앞**: `book-order.json` 에 `front`(조각 id 7)를 더하고 `book-order.mjs` `applyFront` 가 길마다 자리 수는 그대로 두고 그 안에서만 앞으로 옮긴다(main `492896553` · 시험 139 통과). 12-26 모의: 고침 1~7 = Gappu p08s1·p08s2·p10s2 · Cube Cat p14s5·p04s1 · Ammachi p03s4 · Angry Akku p13s6. 생산 36요청 차례는 전과 같음. 밀려난 7요청은 섬 3·그 뒤(차례 2628~2709) — 섬 2 남은 고침 조각 2개(차례 2500대)는 내일 몫 안. `reviews/r26/fix-front-dryrun.log`.
3. **섬 3 낱소리**: 필요한 낱소리 20(섬 2까지 26) · 지금 녹음 0 · 이은 낱말은 앱이 낱소리+낱말 클립을 이어 트는 방식(TTS 0) 권장 · 계획 최소 6~13요청(`reviews/r26/phoneme-plan-isl3.md`). 시험: 26차-3 지시로 시험 몫만 열어 시험 전용 kind `phoneme_probe`(시험 길 · checks/ 출력만 · 다시 보내기 없음 · main `2dbe9c364` · 시험 146+31 통과) → 3요청 14조각(20:04 · 하루 합 96/100). 판정 gemini-3.6-flash 응답: R1 슬래시 표기 2/5 · **R2 늘인 표기(sssss · t t t · aaa) 4/5 = 생산 후보**(d 는 schwa 로 실패) · R3 쪼갠 뒤 잇기 통째 4/4(조각 경계는 못 씀). 생산은 정본(PLAY_TTS_DESIGN §13 · ADMIN_MASTER:96 「낱소리 합성 안 함」)대로 막힘 — 개정은 사용자 결정. 나머지 15소리는 재지 않음. `reviews/r26/phoneme-test-result.md`.
4. **게시판 9·11**: `reviews/r26/board-9-11-answer.md` — 아래 게시판 답.
5. **구간 가 운영 확정 문서**: `PLAY_BAND_GA_PROD_CONFIRM.md`(25차 `b0a4c6f48` · 15권 · 「운영에 올릴 때 바뀌는 것」 두 표 30행 · 삭제 0)가 지금도 맞다 — 오늘 publish 18권에 구간 가 책 0. 권마다 확정/빼기 답을 기다린다.

- **게시판 답(26차 · 9·11)**: 9 가게와 부엌 — more(`/kids/media/voice-g1/word/more.wav` sha `0a8c4881…`) · give(sha `d2714543…`)는 통과 클립이 있다(main-serving 에서 git 밖이라 다른 가지에서 못 찾음 — 넘기려면 커밋 필요) · in 은 없음(1요청 · 빠르면 12-29 몫) · 세 낱말 사전 행 있음 · give·in 은 섬 4 코스에만 있어 하루 흐름 장면은 섬 4 코스 코드가 먼저. 11 글자 친구 — 섬 2 장면 46번은 소리 다 있음(막힌 것은 그림) · 섬 3 은 그림 있는 장면이 car 하나 · 낱말 23 중 9는 클립 없음(섬 3 소리 범위 승인 때 함께 생김) · 낱소리는 3번 참고. 함께 찾음: `voice-g1.json` 에 `word` 맵이 없어 통과 낱말 클립 781개가 색인에 없음(눌러 듣기에서 쓰려면 따로 일감).

### 27차(2026-12-25 밤 ~ 12-27 저녁 · 조율 21:40)

- **준비(12-25 밤)**: 예약을 `50ca44a4`(매일 17:07 · 세션 묶임 · 12-28 이후 스스로 지움)로 바꿔 낭독 → publish → 다른 모델 전수 판정 → 발행 → 낱소리 판정 → 기록을 돈다. 승인 거리는 `reviews/APPROVAL_QUEUE.md` 한 파일(6항목).
- **2 낱소리**: 시험 4요청(남은 15소리 늘인 표기 + d·b·g·dʒ 대안 둘)을 12-26 시험 몫에 넣음(시험 길 5/10) · 판정 `reviews/r27/phoneme-probe-judge.mjs`(admin `a393115a5`). 26차 t·æ 통과는 새 판정에서 보류로 약해짐 — 소리별 표에 함께 적는다. 생산은 막힌 그대로.
- **3 섬 3 낱말**: 9낱말은 섬 3 소리 범위 안(범위 sha 다시 뽑아 같음) · `in` 은 범위 밖 → voice-g1 낱말 · 1요청 · 기본 차례 2027-01-04 · 넣는 공식 명령 없음 → 승인 묶음 4.
- **4 낱말 색인**: voice-g1.json 을 건드리지 않는 따로 파일 `voice-g1-words.json` + `withWordIndex` + 생성기 `word-index.mjs`(admin `f4555db63` · 시험 3+17 통과) · DRY 775 넣음 · 2 빠짐(drink · go 디스크 sha 다름) → 승인 묶음 5.
- **5 구간 다·라**: 지금 대기열 그대로는 끝나지 않음(옆칸 다 140 · 라 886) → 다시 넣기 계획 → 승인 묶음 6(적용 시 다 01-07 · 라 01-11 중앙). 섬 2·3 「빠진」 15문장은 같은 글의 다른 책 대기 요청에 이미 있음(넣기 0). 「I ask.」 열쇠 차례 4098 → 2502 고침(섬 2 앞 지시 안) → 섬 2 30편 clear 모의 12-27 / 12-31. `reviews/r27/band-da-ra-eta.md`(admin `43ce38457`).
- **6 섬 1 옛 그림**: 25차와 같음 — 새 그림 15편 · 옛 그림 16편 110쪽 그래픽 요청 · 바꿀 후보 0(admin `43ae68a97`). 그래픽은 섬 1 16권 그리기를 시작(커밋 전).
## 28차 인수인계 확인(2026-12-26 · KST 17시 이후)

- **확인**: 실제 작업 공간 `D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin`, `feat/play-method-admin` HEAD `44261b1942eff23a5d2b16693564b5995c076d3b`. tracked 미커밋 0 · 기존 untracked 6경로 유지. 낭독은 `D:/workspace/projects/vocaflow/main`(옛 호환 경로). 받은 지시의 별도 「인수인계」 절은 이전 진행 기록에 없어서 23~27차·인수인계서 §1·§4·계약·승인 표와 대조했다.
- **대조**: queue SHA `d70b07f7da65ea1a8494029ecc3392ab3c6c12cc78f923489fd293145f86ef00`, ledger SHA `5349e9058da52a80795eced1cd7a7abdc71f704442873cbb72cc3622dab2560b` = 27차 승인 4·6A 기록과 일치. queue 2,049행 중 queued 605(생산 208·고침 392·시험 5, 모두 승인), done 574·fix 823·split 23·blocked 23·superseded 1. 장부 clips 3,895 · pages 1,744. 501 + 시험 4 + 다·라 99 + 낱말 1 = 605. 마지막 한도 날 12-25.
- **1 일일 낭독**: 17:21에 12-26 실행 기록 없음, 활성 Claude 프로세스/세션 기록 및 OS 예약에서 일치 항목을 확인하지 못함(옛 세션 내부 Cron API는 접근 불가). 새 예약(매일 17:07 KST, 다음 12-27) `Automation_791bb0fc01e481919658b813f737306a` 생성 확인, 로컬 환경 실제 연결 여부는 예약의 첫 실행 전 미검증. 오늘 17:22 정식 run, TLS 1.2 재시도 각각 exit 1 `fetch failed`. 두 번 모두 queue/ledger 바이트 SHA 불변·오늘 tts_calls 기록 0. 로그 `reviews/r28/voice-run-20261226{,-retry}.log`. 따라서 오늘 publish·판정·발행·course-baseline 미실행, 내린 네 권 및 섬 2 열린 실제 권수 새 조회 불가(12-25 run 앞 마지막 기록 18/30, 12-25 개발 13편 발행 기록과 별개). 연결 가능한 다음 실행에서 이어감; DB/Storage 쓰기 없음.
- **2 낱소리 20**: `r28/phoneme-status-20.md` 현재 후보 2 · 보류 2 · 실패 1 · 미측정 15. 시험 4요청 오늘 미실행. 낱소리 생산 금지 그대로.
- **3 섬 3 소리**: 통합 가지 manifest 735 전수(350 낱말·230 책·150 퀴즈·5 한국어 이끎). 한국어 5 제외, 영어 730 = 신규 490/38요청 + 장부 SHA 일치 174 + 대기 28 + 같은 범위 중복 37 + look 장부 SHA 불일치 1. 12-27 시작 낙관 모의 신규 요청 12-31~01-08. 상세 `r28/isl3-audio-plan.{mjs,json,md}`·승인 묶음 7. 실제 대기열 넣기·TTS 0. 5개 이끎 계약 변경은 앱/조율 대상.
- **4 낱말 775**: 실제 WAV 775/775 색인 SHA 일치·30,006,586바이트·Git 추적 0. 전달 manifest/계획 `r28/voice-word-transfer-{manifest.json,plan.md}`·승인 묶음 8. 앱 통합 가지에 경로 그대로 넘기는 자산 커밋 권고(실행 0), Storage는 목적지/계획/명시 승인 후. voice-g1.json 미변경.
- **6 구간 가 운영 확정**: 사용자 15권별 확정/제외 결정 대기(승인 묶음 1). 계획/적용 없음.
- 기록/검증: 내 변경 범위는 어드민 진행 기록·승인 묶음·r28 읽기 계획/로그만. 커밋 2회 시도 모두 pre-commit 실행 단계 exit 1; Git Bash 직접 훅 진단 exit -1073741502(셸 초기화 실패). 훅 우회·설정 변경 없이 중단, HEAD 44261b194 그대로, 내 경로의 staging만 원복. 계획 JSON 전수·SHA 검증 및 node --check 통과; 기존 plan-enqueue 계약 시험 4/4 통과. 실제 외부 발행·수용 또는 TTS 효과 검증 아님. 새 일일 실행과 계약·전달 승인 대기.

### 게시판 답(28차)

- 4 모자란 낭독 19문장: 24차 답 그대로. 꾸러미 `narration_v2.sentences[].clear|story`의 URL·SHA를 읽는다; 새 TTS 0. 오늘 새 발행 기록 없음.
- 9 가게/부엌: `more`, `give`는 main의 `voice-g1-words.json` 색인과 로컬 파일 SHA가 일치한다. `in`은 승인된 기존 요청 `1a8e830ca7d2b4e4` 대기; 오늘 미실행. 775 파일 전달 계획은 승인 묶음 8.
- 11 글자 친구: 낱소리 생산 금지·시험 15개 미측정. 믿을 수 있는 낱소리 녹음 없으면 소리 없이 둔다. 섬 3 영어 소리 범위는 승인 묶음 7; 한국어 이끎 5는 앱 계약 조정 요청. 게시판/공장 소유 파일 변경 없음.

## 게시판 44 확인 (2026-12-27)

- 상세와 앱·A·B·C 전달 후보는 `scripts/play/open-books/reviews/board-44-audio-books.md`. 이 기록은 미커밋일 때 인수 완료가 아니다. ring의 Git 추적 파일·SHA·SAPI manifest와 sing의 8개 낱말 색인 SHA·발음 판정을 확인했다. `voiceSrc`가 word 색인이 아닌 swap만 보므로 sing은 아직 실제 코스에서 연결되지 않는다. SAPI 배포 권리, Gemini 사전 생성 음원의 어린이 대상 앱 사용 조건 및 각 실제 경로 재생은 미확인이다.
- my-family 5쪽: 이전 37번에서 활성 장부만 살펴 미결로 남긴 것을 정정한다. 동일 SHA `4bc10c09…`가 `aside_batch`와 t3 통과 판정·로컬 파일에 연결된다. 책의 interactive lane 전환으로 보류된 것이므로 현재 활성 낭독으로 복원하지 않았다. 4쪽은 활성 장부·파일 일치. 개발 DB 수정·공개 0.
- 영상 15권 DB 재조회: 14권 dev·clear 95/95, my-family 4/6. 14권 R14는 현재 SHA 직접 일치 4와 release 제거 내용 SHA 일치 10으로 나뉘고, 전부 클립 목록 SHA 일치·다른 응답 모델·전수·뜻 변경 0이다. `board-44-books-db.json` 및 `inspect-board44.cjs`. 15권 권리 표기와 KR 안전 플래그가 달라 사유를 확인해야 하며, 영상 독립 심사·공개 권리는 미확인이다. 파일 GET을 이번 회차 다시 하지 않았다.
- 네 표현 대상은 각 판·3장 URL을 DB에서 다시 대조해 유일한 배열 순서로 일치(Everyone 2·8·12, Visiting 3·11·18, Same 1·13·17, Whose 2·6·10). Same의 idx와 배열 순서가 혼재하므로 혼용하지 않는다. 쓰기 문항·권리 최종 검증과 실제 배정은 별개다.
- u1 및 그래픽2 u4~6의 평가 20경로는 통합 가지에서 모두 없었다(17개 서로 다른 낱말). 20경로와 hike·fail 2경로만 추린 `board-44-tts-plan.json` SHA `1b4c2f40921a347a5e9ce47dac785eb4d6620aa18cbf37dd631366ca41cd11c0`. 정식 dry 재사용 3·신규 2요청 19조각·blocked 0. 승인 묶음 9는 **미적용**. 음원 사용 조건과 정확한 승인 전 호출·대기열 쓰기 0. my-family DB 계획은 5쪽·R14·권리가 닫히지 않아 승인 요청이 아닌 미확정 항목 10으로 남겼다.
- Node 구문 검사 3개와 `git diff --check` 통과. 첫 실행은 계획 SHA를 잘못 전달해 거절됐고 올바른 SHA로 dry만 재실행했다. 대기열·장부 해시는 28차 기록과 같고 DB·Storage·TTS 변경 0. 37번 커밋 시도는 Git 훅의 Windows `NtCreateDirectoryObject` 0xC0000022로 실패했다. 해당 파일과 이전 28차 미커밋을 보존하며 훅을 우회하지 않는다.

## 29차(2026-12-27 · 콘텐츠 세션 · 조율 17:25·17:35·17:45·18:20)

- 낭독(대화형): 95요청(생산 70·고침 20·시험 5) · 통과 조각 165/360(46%) · 429 로 멈춤 · 남은 요청 577. publish clear 19권 · 쪽 소리 41(계획 sha `7bcb6cc3…` · APPROVAL_QUEUE 상시 승인 기록).
- **막힘 — Gemini 프로젝트 월 지출 상한 초과**(18:2x 응답 「exceeded its monthly spending cap」 · pro·flash 모두 429). 뜻 전수 판정 1/19권(46c1c1b6 · 응답 gemini-3.1-pro-preview · 뜻 바뀜 0)에서 멈춤 → 관문 발행 0(후보 0). 상한 올리기는 결제·한도라 멈춤 항목.
- 섬 4 코스 소리 계획 `r29/isl4-audio-plan.json` sha `b415b389…` 대기열 넣음 38요청(새 534 · 장부 재사용 128). 승인 묶음 9 는 같은 조각이 이미 대기(새 0).
- 배치 길(클립 하나 = 요청 하나 · JSONL 파일 · `r29/batch-clip.mjs`): 코스 한 클립 섬 3·4 897 + 섬 5·6 717(`r29/isl56-audio-plan.json` sha `c0bc2ba9…` · 있는 클립 667 뺌) = 1514 · JSONL 8개 `r29/jsonl-ready/`(보내기 전 · 어림 0.47달러). 시범 vf-clip-2026-12-27-35(낱말 50·문장 50) 받아 적기를 로컬 Whisper(onnx-community/whisper-small.en · transformers.js 3.7.5 · cpu · `r29/local-collect.mjs`)로: **통과 70/100**(낱말 42/50 — 8 끝 올라감 · 문장 28/28 · 짝 문장 「afraid. way.」 0/22 — 빠르기만). 짝 문장은 한 낱말 문장 여럿이라 한 낱말처럼 빠르기에서 뺌(main `voice-rules.mjs isWordList` · 시험 185 통과) → 같은 규칙이면 **91/100(85% 넘음)** · 탈락 30 은 고침 길.
- 승인 묶음 8: 낱말 WAV 775 main 커밋(sha 775/775 일치). 4·5·6A·7 은 앞서 적용 · 6B 안 함.
- 섬 4 이야기 30편: 두 판정(Gemini · Claude) 모두 통과 14 → 고침 뒤 Claude 통과 확인 13편 · Gemini 다시 판정은 상한으로 멈춤. Gemini 판정이 질문 정답 자리를 쪽 번호로 읽던 결함 고침(U6·U23 오판). 나중에 U18·U26.
- 어림: 섬 3·4 코스 소리 897클립은 상한이 풀리면 배치로 하루(통과율 85% 가정) · 상한이 안 풀리면 멈춤. 2027-01-01 부터 3.8 음성 값 두 배.
- 뜻 전수 판정(Gemini 밖): 19권 161클립 로컬 Whisper + 어긋남 13줄 Claude 하위 작업(claude-opus-5-5 · same 12 · changed 1) → 관문 후보 13 중 **개발 발행 3**(We Are a Family · Hands Help · The Man and the Map · 계획 sha `017f2286…`) · 10권은 쪽 낭독 미완 · Cube Cat p14s5 clear 클립이 「PYRAMID 5.」 대신 「Cube」(두 모델 같음) → 고침 길.
- 46% 원인: 상한(9)은 그대로 — 섬 3 코스 짝 문장(생산 47%)이 빠르기 판정에 걸린 것과 어려운 문장 고침 되풀이(10–43%)가 낮춤(짝 문장은 위 규칙으로 풀림).
- 이번 달 Gemini 어림(큐 기록 · 정확한 값은 AI Studio): 대화형 낭독 835요청 40,173초 ≈ 9달러 · 배치 763요청 27,237초 ≈ 3달러 · 받아 적기 7,074호출 ≈ 4달러 · Pro 판정·감사 < 1달러 = 약 17달러. 상한을 채운 것은 12-24 큰 배치와 그 받아 적기 4,958호출 + 날마다 대화형 낭독.
- 섬 5·6 유닛 맞춤 이야기 60편(작가 claude-opus-5-5 6 · 검사기 `unit-fit-check-isl5-6.mts` 60/60 OK ★) → Claude 검수 한 번(따로 띄운 하위 작업 · 첫 42 통과 · 고침 18 중 10 통과) = **통과 52**(섬 5 26 · 섬 6 26 · `own-stories/r29-isl56/passed.json`) · 두 번 탈락 8 은 PLAY_LATER. 섬 4 는 Claude 판정으로 28/30.

## 29차 이어서(2026-12-27 · 콘텐츠 세션 · 조율 19:45 — 소리는 추후)

- 이야기 끝까지(판정 Claude 한 번): 섬 4 30/30 · 섬 5 30/30 · 섬 6 30/30 = **90편**(`own-stories/r29-isl4/passed.json` · `r29-isl56/passed.json`). 두 번 탈락 10편은 새로 씀 — 섬 5 문형 셋(Let's · What color · I'm ~ing)은 문형 낱말을 premeet 로(★ 없음) · 섬 6 견주기는 한 카드 안 크기 차이만. 검수 지적 두 곳(섬 4 U18 물음 보기 · 섬 5 l24-u3 두 문장)은 콘텐츠 세션이 고침(검사기 OK).
- 열린 바다 재고(개발 DB 읽기만): 후보 465(단계 1 136 · 2 138 · 3 109 · 4 82) · 개발 열림 0 · 목표 150. 막힘 겹침 — 질문·쪽 글그림·미리 만남·쓰임 넷 327 · 낭독만 58. 게시판 §66(통합 가지)에 구현께 물음(소리 나중 동안 낭독 조건).
- 섬 3~6 소리: 게시판 §63 한 파일 영어 1,725줄 → JSONL 1,552 + 장부 통과 173 = 빠짐 0(한국어 11 은 만들지 않음). 대화형 요청에만 있던 210 을 한 클립으로(`r29/todo-gap-clip.mjs`) · 시범 탈락 30 은 다시 배치로(`requeue-pilot-fix.mjs`) → JSONL 9개 1,754줄 · 어림 0.53달러 · 보내지 않음.
- 이번 달 Gemini 지출(큐 기록 어림 · 정확한 값은 AI Studio):
  - 낭독(대화형 TTS): 835요청 · 40,173초 ≈ 9달러
  - 배치(TTS 반값): 763요청 · 27,237초 ≈ 3달러
  - 받아 적기(listen): 7,074호출(12-24 하루 4,958) ≈ 4달러
  - 판정(Pro 뜻 감사 · 이야기 판정): < 1달러
  - 합계 약 17달러 · 상한을 채운 것: 12-24 큰 배치와 그 받아 적기 + 날마다 대화형 낭독
- 커밋: main 소리 도구(받아 적기 끼우기 · 낱말 목록 빠르기 제외 · `b16463200`) · 통합 가지 게시판 §66 · 이 가지 이야기·판정·JSONL·도구.

## 30차(2026-12-27 · 콘텐츠 세션 · 조율 20:35 — 소리 추후 · Gemini 없이)

- 혼자 읽기(계약 판 19 §46): 관문 `soloReadGate`(AI 한 번 `aiOnce`) · kind `solo_read` · 층 `elements.solo_read`(bands ['open'] · sound 'waiting') · 재고는 열린 바다에만. play-factory 842 통과 · 타입 오류 0.
- 열린 바다 개발 열림 **155권**(목표 150 · 단계 1 34 · 2 46 · 3 46 · 4 29): 낭독만 58(두 AI 층 옮김) + Claude 한 번 판정 207권 중 통과 97(1묶음 150→75 · 2묶음 단계 3·4 57→22). 삭제 0.
- 떨어진 까닭 많은 순: 쪽 글과 그림 어긋남(펼친 면 조각·글 쪽에 장식만) · 쓰임(전쟁·죽음·체벌·어른 주제) · 질문 못 만듦. 스톡 사진 워터마크 책 2(Myriad of Possibilities · Where the Grass Is Red)는 권리도 의심.
- 판정 안 한 몫: export2 청크 16~27(단계 1·2·3 120권) — 다음 차례.
- 섬 4·5·6 이야기 90편: 쪽 그림 687 올림 · 책 90행 · 꾸러미 90(소리 대기 · 앱에 안 보임) · 유닛 표 `PLAY_UNIT_STORY_BOOKS_ISL4-6.json`(§47).
- 쪽 그림 요청 섬 2~6 147편 1,240쪽(통합 가지 · 주인공 칸 heroes 한 곳 · tier1 핍 · tier2/3 D2 정함) · 게시판 §68.
- 승인 묶음 30차 ①~⑥(계획 sha · 복구 · 결과).

## 31차(2026-12-27 · 콘텐츠 세션 · 조율 22:10 — 소리 추후 · Gemini 없이)

- 열린 바다 +82(청크 16~27 120권 Claude 한 번 · 스톡 워터마크 0) → 개발 열림 **237**(단계 1 51 · 2 87 · 3 70 · 4 29). 단계 4 는 후보 82 를 다 판정해 29 — 40 은 새 책이 있어야 한다.
- 「질문 못 만듦」 다시 쓰기 대상 0: 질문 못 만든 14권이 모두 글그림·쓰임도 떨어짐(그대로 둠).
- 권리 의심 2권(Myriad of Possibilities · Where the Grass Is Red)은 열지 않고 M7 #16.
- 주인공 이름 한 곳 `own-stories/heroes.json` + `apply-hero-r31.mts`(쪽 글·꾸러미·소리 목록 함께 · 자기 확인 ok) — 90편에 이름 0곳(1인칭) → 다시 만들 소리 0줄.
- 섬 3~6 낱말 표 1,651 중 뜻 둘 이상 980 다시 봄(Claude 한 번): 그대로 924 · 고침 제안 39 · 사람 확인 17 → `r31/polysemy-review.json` · 표는 앱 코드라 구현께 넘김(게시판 §69).
- 구현께 물음: 섬 4~6 이야기 90편이 소리 없이 개발에서 읽히는 길(§69).
- 승인 묶음 31차 ①(계획 sha 2 · 결과) · 삭제 0.

## 32차(2026-12-27~28 · 콘텐츠 세션 · 조율 23:05 — 소리 추후 · Gemini 없이)

- 열린 바다 개발 열림 **272**(DB 확인 · 단계 1 **73** · 2 97 · 3 71 · 4 **31**). 이번 +35(단계 1 22 · 2 10 · 3 1 · 4 2). 단계 1 목표 70 넘음 · **단계 4 40 은 못 미침**.
- 새 책: ASB 서버 연결 시간 초과(여러 번) → 라이브러리 안 꾸러미 없던 책 37 + GDL 새로 65권(Level 4·5 21 · Level 1 44 · 권리 기준 그대로). GDL 65 중 26 은 수집기 책 안 표기 관문(NC·ND·저작권 유보)이 멈춤 — Level 5 는 16 중 15. 그래서 단계 4 새 몫이 거의 없다.
- 아이 적합 Claude 한 번(80권: kids 74 · not_kids 6) → 꾸러미 71 저장 → 혼자 읽기 판정 64권 → 통과 35. Ennie the elephant 는 스톡 워터마크로 리드가 뺌.
- 주인공: heroes.json tier2 Bix(맥 · 탐험가) · tier3 Ren(눈표범 · 이야기꾼) · 시트 play-design-baseline. 쪽 그림 요청 섬 4~6 746쪽 중 주인공이 나오는 634쪽에 시트 닻 · 핍·핍 생김새 남은 곳 0.
- 섬 4~6 이야기 90편 됨됨이 Claude 한 번: 그대로 89 · 고침 1(l30-u5 쪽 1 · 새 낱말 0 · 검사기 OK · 다시 판정 agree).
- 소리 JSONL(보내지 않음): 코스 1,754 + 낭독 1,346 = 3,100줄 · 약 11,313초 · 배치 약 $1.27(대화형 $2.55) · `reviews/r32/jsonl-ready/`.
- 보호자 「이번 주에 한 것」 글감 180유닛(금지 검사 0) → 통합 `PLAY_GUARDIAN_WEEK.json` · 화면은 구현 몫.
- 도구: export-r30 `--only` · bundle-drain `--stage`/`--any-band` · draft-missing `--ids` · kidfit-apply-r32 · apply-persona-r32 · GDL 들임 drive.mts(20권씩).
- 승인 묶음 32차 ①~⑥(계획 sha 9 · 결과) · 삭제 0.
- 남은 일: 단계 4 +9 는 ASB 서버가 다시 열리면 `import-r32-asb.mts`(ids 준비됨)로 · GDL NC·ND 26권은 queued 로 남음(정리는 따로).

## 33차(2026-12-28 · 콘텐츠 세션 · 조율 04:10 — 소리 추후 · Gemini 없이)

- 단계 4: ASB 서버 세 번 더 시간 초과(000 · 20초) → `import-r32-asb.mts` 못 이음. 단계 3 71권을 기준 그대로 다시 잼 — 740 낱말 넘는 12권은 모두 원천 수준 3(Let's Read · StoryWeaver)이 단계를 정해 옮길 수 없고, 원천 수준 없는 9권은 모두 740 미만 → **옮김 0 · 단계 4 31(모자람 9)** · `reviews/r33/stage4-remeasure.json`.
- 바탕 자료: `shelf-export-r33.mts` → 혼자 읽기 개발 열림 272권 · 3,451쪽(단계 1 73 · 2 97 · 3 71 · 4 31 · 단계 출처 SW level 32 · 원천 수준 159 · 저장 50 · 낱말 수 31).
- 책장 차림표 `reviews/r33/shelf-menu.json`: 주제 10 × 단계 4 · 칸 안은 섬 1~6 을 마친 아이의 아는 낱말 비율 높은 차례(아는 낱말 1,597 · 굴절 맞춤 · 이름 뺌). 단계별 중앙값 0.81 · 0.79 · 0.79 · 0.78. 비율은 고르기용 — 보상·기록에 넣지 않음.
- 주제(첫 주제): 동물 65 · 가족·친구 56 · 자연 31 · 마음 27 · 놀이·학교 27 · STEM 21 · 옛이야기 14 · 먹을 것 12 · 집·마을 12 · 탈것 7.
- 읽은 뒤 한 가지 272/272(Claude 한 번 · 10청크): 그림 물음 하나 + 다시 말하기 틀(빈칸 · 힌트 낱말은 책 글에 있음) · 채점 없음 · 금지 말 검사 0.
- 그림 물음 다시 보기(쪽 그림을 열어 봄 · 3청크): 맞음 266 · 바로잡음 6(Druvi · 첫 신발 · 씨앗 모으기 · Grand Patch Up · Generous Crow · May) — 판정 몇 청크가 그림이 맥락에서 빠진 채 메모로 써서 넣은 확인.
- 섬 1~3 핍(`heroes/r33/pip-scan.json`): 글 71,055줄 중 이야기 225글(주인공 핍 그대로) · 제목 36(읽기책 35 · 코스 「핍과 해와 달」) · 활동 안내 1글 777곳(「핍의 소리를 듣고 그림으로 함께해요.」) · 뜻 장면 0 · 화면 글 32(생김새 4: Moru 「shell hat · compass」 · 「Pip is pink」 이야기 3).
- 낱말 표 한 장 `docs/vocaflow-2.0/PLAY_WORD_SHEET_CHECK.html` + `scripts/play/words/r33/word-sheet.json`: 537(판정 509 + 새 행 20 + 사람 확인 17 중 목록 밖 8) · Claude 한 번 꼭 보기 23 · 한 번 보기 81 · 괜찮음 433 · 뜻 제안 4(anymore · pipe · steam · stomach). 표(앱 코드)는 고치지 않음.
- 고침: export-r30 `--only` 가 줄바꿈 목록을 못 나누던 정규식(`[s,]`→`[\s,]`) — 지난 실행은 쉼표 목록이라 결과 영향 없음.
- DB 쓰기 0 · 삭제 0 · 남은 일: 단계 4 +9(ASB 재개) · 핍 활동 안내·화면 글 바꾸기는 구현 몫(게시판 §71).

## 34차(2026-12-28 · 콘텐츠 세션 · 조율 06:15 — 소리 추후 · Gemini 없이)

- 단계 4 우리 글 12권(작가 Claude 4 · `own-books/_STAGE4_WRITE_R34_PROMPT.md`): 탈것 3 · 먹을 것 2 · 집·마을 2 · STEM 2 · 옛이야기 3(그림 형제 KHM 39 · 판차탄트라/자타카 208 · 흥부 구전 — 무서운 대목 순화) · 758~817낱말 · 아는 비율 0.973~1.0.
- 열두 캐릭터의 책 12권: 첫 무리 단계 1(75~84낱말 · 섬 3 끝 낱말) · 둘째 단계 2(156~179 · 섬 3 끝 = 만나는 때) · 셋째 단계 3(351~400 · 섬 5 끝) · premeet 책마다 0~2(지닌 것).
- heroes.json `cast` 열둘(닻 넷 · 색 · 지닌 것 · 몸짓 — 시트 cast-*.jpg · make_cast INFO·PAL). tiers 는 그대로.
- 검사기 `own-books-check-r34.mjs` 24/24 OK · 판정 Claude 한 번: 첫 통과 4 · 고침 20 → 편집 줄임 5(`fix-overrides.json`) → 다시 판정 20/20 통과 = **24권 통과** · `own-books/r34/books.json`.
- 쪽 그림 요청 `PLAY_PAGE_ART_REQUEST_OWN-R34.json`(24권 · 캐릭터 책은 heroes cast look 붙임).
- 권리 셋(조사만) `PLAY_RIGHTS_CHECK_R34.json`: SAPI **모름**(Windows 사용권에 합성 소리 배포 조항 없음) · Gemini TTS **아니오**(API 추가 약관 「18세 미만 대상·접근 서비스에 쓰지 않음」) · 영상 15편 **아니오**(낭독 Gemini · AI 생성 표시 없음 · 원작 표기 = 자체).
- 섬 1 활동 안내 777곳 안 `heroes/r34/pip-guide-proposal.json`: kind 마다 소리 안내 대본(guide-<kind>, 이름 없음) 그대로 · 글은 화면 읽기 전용(kids-sr)이라 보이는 한국어 0 규칙과 맞음.
- 소리 JSONL(보내지 않음): 3,100 + 단계 4 1,189 + 캐릭터 388 = 4,677줄 · 약 22,025초 · 배치 약 $2.48(대화형 $4.96) · `own-books/r34/jsonl-ready` — 위 권리 「아니오」로 Gemini 길은 운영 전 결정 필요.
- DB 쓰기 0 · 삭제 0 · 책 DB 들이기는 아직(쪽 그림이 먼저).
- 남은 일: 단계 4 책 DB 들이기(그림 뒤) · 물음 없는 4권(§79) · Gemini 운영 사용 결정(M7).

## 35차(2026-12-28 · 콘텐츠 세션 · 조율 07:55 — 소리는 만들지 않음)

- ① 소리 길 조사(조사만 · 가입·결제·API 0) `PLAY_TTS_OPTIONS_R35.json`: Google Cloud TTS(Neural2·WaveNet) 예 · Chirp 3 HD·Gemini-TTS 모름 · Azure 예(유료 등급만) · Polly 예(FAQ 가 COPPA 대상 앱 허용) · ElevenLabs 아니오(서면 승인 없이는 18세 미만 대상 금지) · OpenAI 예(보호자 동의 · 표시) · 사람 녹음 예(약 $11k~30k). 4,677줄 어림 $0~26 · 구글에 물을 영어 문단 `google_question_en`.
- ② 음원 장부 `scripts/play/sound/r35/audio-ledger-{rows,summary}.json`: Gemini 장부 4,130(9,661초 · 낭독 2,884 · 낱말 880 · 안내 257 · 문장 109) + 비켜 둔 1,872 + voice-g1 swap 88 · 글 빠짐 0 · 말투 12종.
- **조율의 「SAPI 낱말 775」는 voice-g1/word 파일이며 장부 sha 775/775 일치 — Gemini(Sulafat)다.** 실제 SAPI 는 1,014파일(글자섬 454 · 확장 316 · 교과 109 · 노래 66 …) · 권리 모름 · 앱에서 Gemini 로 바뀌는 것 88.
- 이야기 영상 mp4 는 6편(+i-run v2) · 낭독은 이미 있던 Gemini 를 얹음 · 영상 낭독 줄 78 · 출처 모를 파일 283 은 따로 표시.
- ③ 쪽 그림 요청 `PLAY_PAGE_ART_REQUEST_OWN-R35.json`: 캐릭터 책 쪽마다 refs(주인공 시트 + 친구 시트 29쪽) · 단계 4 11권 사람 → 책마다 동물 표(주인공 열둘의 동물 피함 · Kapi 책은 이미 동물) · 글 그대로(검사기 24/24 OK).
- ④ 물음 없는 4권: quote = 정답 쪽 글 그대로(The Box 새 물음 · Dragons 물음 말 맞춤 · Amma·Puchku quote 채움) · 그림 12장 열어 봄 · 상시 승인 계획 sha `ccf96c41…` → play_book_bundles 4행 저장(release dev 그대로 · DB 확인 4/4) · 읽은 뒤 한 가지 = 33차 판 모음.
- ⑤ 섬 4·5 60편 글 ↔ 종이 오림 그림(Claude 한 번 · 477쪽 모두 엶) `PLAY_FIT_CHECK_ISL4-5_R35.json`: 어긋난 쪽 5(l16-u4 과학자 3 · l19-u5 엄마 1 · l24-u1 땅콩 1) · 물음 ok 48 · 답이 둘 6 · 그림이 바로 답 6.
- 커밋(admin): f4ef4a4016 · a5fd7fb765 · 99e62d6153 · bafbe9032c · 76b9e954b6 · fdccbdc810 · 게시판 §83.
- DB 쓰기 = ④ 4행뿐(상시 승인 · 기록 APPROVAL_QUEUE) · 삭제 0 · 소리 만들기 0 · voice-g1.json 읽기만.
- 남은 일: 답이 둘인 물음 6의 choices 바꾸기(그림 고침 전 콘텐츠가 할 수 있음) · 섬 6 첫 유닛 1일 홈 책 백지(§82) · 단계 4 책 DB 들이기(그림 뒤) · M7 소리 길 결정.

### 36차 (2026-12-28 08:30 조율 · 콘텐츠)
- ① 섬 4·5 물음 12(답이 둘 6 · 그림이 바로 답 6) 보기·물음만 고침 → 다른 판정 ok 12/12 · 관문 사유 늘지 않음(--gate-same) · 개발 DB 12행(release dev 그대로) · §83 5쪽은 D1 에 넘긴 것 확인.
- ② 맞춤 보기(Claude 한 번) `PLAY_FIT_CHECK_ISL1-3-6_R36.json`: 섬 1 208쪽 어긋남 7 · 섬 3 229쪽 어긋남 7(p1 없음 8편) · 섬 6 5편 45쪽 어긋남 1 → D1 4 · D3 11 (§84).
- ② 물음: 섬 6 2편 적용 · 섬 3 3편은 read_aloud 두 AI 합의라 안 씀(GPT 대기) · 섬 1 발행 코스는 목록만(그림이 바로 답 11 · 답이 둘 2 · 답 없음 2).
- ③ 홈 표지 규칙 = 첫 장면 그림 쪽 → cover_image_url → 제목 글자판 · 117권 실측: 첫 쪽 낱말 그림 68(규칙으로 풀림 28 · 장면 쪽 없음 40) `PLAY_HOME_COVER_R36.json`.
- ④ 소리 길 한 장(통합 `PLAY_SOUND_PATH_ONEPAGE.md` · M7 §0 맨 위에 걸음) · 권고 Amazon Polly Neural · 구글 물음 영어 문장.
- ⑤ 목소리 견본 20줄(낱말·문장·낭독·물음 각 5 · 섬 1·3·6) · 길 넷 요청 파일(목소리 셋 × 20줄 · 보내지 않음 · 길마다 3센트 안쪽).
- ⑥ 새 책: 그림 다 온 8권 판정 — 쪽 문제 0 은 zig 1권 → Storage 10 · library_books 1 · 묶음 draft r1(개발 공개 없음 — usage 두 AI 합의 필요). 7권 쪽 문제·빈 그림 2 → D1. 그림 없는 16권 읽은 뒤 초안.
- ⑦ 보호자 글감 둘 `PLAY_GUARDIAN_COPY_R36.json`(캐릭터가 왜 바뀌나요 · 이번 주 지은 말 칸).
- DB 쓰기 = ① 12 · ② 2 · ⑥ 객체 10·책 1·묶음 1(모두 상시 승인 · APPROVAL_QUEUE) · 삭제 0 · 소리 만들기 0 · voice-g1.json 읽기만.
- 커밋(admin) f2dffd491d~e2ffb8fab1 · (통합) c26beac7c4 · ac4f89eadf 게시판 §84. 남은 일: 섬 3 물음 3 두 번째 AI · 새 책 7+16권 그림 · 표지 규칙 구현 · 소리 길 고르기.

## 37차 (2026-12-28) — 소리 길 OpenAI TTS (cedar)
- ① 열쇠: `main/apps/web/.env.local` OPENAI_API_KEY(200). 옛 `.env.vuda.local` 열쇠는 401 — 값은 출력 안 함.
- ② 견본 20줄 × 6길(Speech cedar·coral·marin·sage · Realtime marin·cedar) → **cedar** 고름(받아 적기 20/20 · Realtime 과 음높이 142/143Hz·음색 0.990 · 따뜻한 낭독). `play-sound-samples/` 6ebc0838a2.
- ③ 목록 9,534줄·8,653클립(같은 글 한 번). 준비: 섬 3~6 코스 2,250/2,256 · 낭독 섬 4~6 1,346/1,346 · 섬 1·2 바꾸기 4,203/4,355 · 새 책 1,522/1,577.
- ④ th→f/t 13낱말 다시: 또박또박·문장 속 자르기로 9 회복, than·you'll·we'll·caw 는 목록. 같은 소리 판정(철자·동음·띄어쓰기) 103클립은 사람 듣기 목록.
- ⑤ 장부 `scripts/play/sound/r37/ledger.jsonl`(openai·모델·목소리·날짜·글 sha·파일 sha) · 지도 `r37/map/`. Gemini·SAPI 파일 지우지 않음.
- ⑥ 지출 어림 **$7.40**(하루 한도 100달러 안). 낱소리·한국어·Readalong 0 · voice-g1.json 건드리지 않음.
- ⑦ D: 가득 참 이후 소리는 Storage 에만. 이미 로컬에 있던 wav 가운데 올라간 4,653클립 = 504,547,932바이트(약 504.5MB, C: 임시 폴더 · 지우지 않음).
- ⑧ AI 표시 한 장 `PLAY_AI_LABEL_R37.md` · 섬 1 물음 15 새 안 `r37/island1-q15-proposals.json` · 사람 확인 묶음 `PLAY_HUMAN_CHECK_R37.json`(탈락 199 · 같은 소리 103 · 다시 만든 9 · 기타 5).
- ⑨ DB/Storage 쓰기 = 개발 Storage 소리 객체 올림만(상시 승인 · APPROVAL_QUEUE) · 삭제 0 · 운영 0. 게시판 §89·§90·§91·§92·§93.
- ⑩ 남은 일: 탈락 199 사람 판정 · 지도대로 앱 경로 바꾸기(구현) · 1월 6일 뒤 보충은 Realtime cedar(§91).

## 37차 이어서 (2026-12-28 18:15 조율)
- ① D2 건넴: `D:/workspace/projects/vocaflow/play-sound-handoff-d2/`(저장소 밖) wav 658 · 49.2MB — 영상 15편 문장 108(섬 4~6 48 새로 만듦) · 뜻 장면 낱말 548(key·thank 빠짐). 지울 후보로 승인 묶음. 게시판 §94.
- ② 탈락 197 → 15: 말투 바꾸기 33 · +소리 꼴 맞춤 126 · 문장 속 자르기 4 · 처음 소리 맞춤 8 · 다시 2 · Kol=Cole 9. 듣기 한 쪽 `PLAY_LISTEN_R37.html` 276(승급·확인 낱말 44 맨 위).
- ③ 캐릭터 책 12권 138쪽: Opus 가 쪽마다 보고 Sonnet 이 쓰임 둘째. **lum · vox 개발 공개**(cedar 낭독 narration_v2). 10권 보류 — 쪽 어긋남 6권(ren 3쪽) · 쓰임 구간 다름 4권. wim 8쪽 글 고침 + 소리.
- ④ 구현 58차 셈으로 글 쪽 막힘은 We Can Act! 의 let 하나 → 꾸러미 미리 만남 let·us(판 4). 섬 3 은 22편 낭독 없음이 막음(다음 묶음).
- ⑤ 섬 3 낱소리 자리 145 가운데 꼭 필요한 50(첫·끝 글자 · 지금 SAPI 글자 이름) · 견본 열 개 계획만 · M7 #18.
- ⑥ Realtime cedar 보충 스크립트 · 마른 실행(남은 15 · $0.04) · 견본 5 중 1 통과.
- ⑦ 섬 1 물음 15 · AI 표시 한 장은 게시판에 없었다 → §95 로 넘김. §94 의 15 파일: enough 만듦 · 한국어 안내 14 는 안 만듦(M7 #19).
- 지도: 코스 2,254/2,256 · 낭독 1,346/1,346 · 섬 1·2 4,344/4,355 · 새 책 1,575/1,577. 지출 어림 누계 $8.07.
- DB/Storage 쓰기(상시 승인 · APPROVAL_QUEUE): 소리 객체 · 듣기용 cedar-review 15 · webp 28 · 책 2 · 꾸러미 2(+공개) · We Can Act! 판 4. 삭제 0 · 운영 0 · 한국어·낱소리 소리 0.
- 남은 일: 섬 3 22편 낭독 · D1 6권 쪽 · 사람 듣기 276 · M7 #18·#19 · 남은 탈락 15.

## 37차 이어서 (20:00 배역)
- 19:15 ⑤: Realtime 짧은 낱말은 틀 문장 속에서 가려 자름. 탈락 14 가운데 5 통과(than · caw · key 등), 남은 9 는 고유 이름(08a7e97584).
- 과녁(Gemini Sulafat 60 클립): 낭독 218Hz · 2.0낱말/초 · 쉼 0.22초 · -17.6 LUFS. 문장 249Hz · 1.74.
- 후보 13 목소리: fable · nova · onyx 는 Realtime 에 없어 뺌. marin 이 과녁 높이(213/202Hz).
- 배역: 선생님 marin · 핍 coral · Bix ash · Ren ballad · 열린 바다 sage/verse/echo/shimmer/alloy/cedar(배정 규칙 표).
- 말투: 빠르기 2.0/2.3/2.6 · 쉼 0.5/0.4/0.35 · 쪽 1.0/0.9/0.8 · 새 낱말 살짝 강세 · 장면 감정 다섯 · 모두 -17.5 LUFS.
- 견본: 줄 53/55 · 책 셋 문장 75/76 통과 · 약 0.10달러. 다른 모델 평은 친근 4~5, 갈림은 echo · alloy · cedar 가 3.
- 듣기 쪽 「Play 목소리 견주기」(전화기 · 판정 저장): https://claude.ai/artifact/PNdYjf5oqSmkKH6587EERp
- 표: docs/vocaflow-2.0/PLAY_VOICE_CAST.md · 코드 scripts/play/sound/cast/.
- 다음: 사용자 판정을 읽고, 다른 말이 없으면 선생님 목소리(섬 1→6)부터 다시 만든다(2027-01-04 까지).
- 19:15 의 섬 3 낭독 22편 등은 지시대로 멈춤.

## 37차 이어서 (21:20 배역 만들기)
- 선생님 marin 3,751줄(섬 1~6 · §97 한마디 46 경로) · 섬 1~3 coral 1,324줄(이야기 110권 · hello-g1) → map-teacher-tier1(5,075/5,090).
- 섬 6 ballad 577줄(31권 · hello-g3) 모두 준비 → map-tier3.
- 받아 적기: 같은 소리 철자(영국 철자 · 동음이의어 · theatre) 통과를 cast-run 에 넣음. 남은 탈락 15(모두 선생님 줄).
- 섬 1 책 8권은 낭독 글이 없어 목록 밖 — 구현께 물음(§106).
- Bix 대안(ash · sage · ballad · marin)과 열린 바다 넷 안(sage · verse · shimmer · cedar) 견본을 듣기 쪽 판 2 에 더함.
- 섬 3 빈 유닛 셋 이야기를 씀(검사기 OK ★ · 판정 pass) · D1 쪽 그림 요청 목록.
- 게시판 §106(지도 · 주소 openai/cast/<voice>/ · role 값) · §107(섬 6).
- 사용자 판정: 아직 0. Bix(섬 4~5) · 열린 바다는 계속 기다림.
- 지출 누계 약 4.6달러(20:00 이후). 남은 것: 섬 4~5 · 열린 바다 · 새 책.
- cedar 클립은 지우지 않음 · Storage 만 · 운영 반영 없음.

## 38차 (12-29 00:20 게임 층 · 할 수 있는 것만)
- 섬의 친구 서른 표 PLAY_WORD_FRIENDS_ROSTER.json: 레벨마다 하나 · CVC 이름 · 지닌 낱말 · 두 모습 · 사연 · 한마디 다섯(473 낱말 검사 통과).
- 자라는 조건: 묶음 낱말을 다 한 번 이상 복습했고, 복습 간격 가운데값이 7일 이상일 때. 되돌아가지 않는다.
- 이름 겹침: Wob→Mub · Yop→Nok · Bek→Teb 으로 바꿈. Zig · Lum 은 사용자가 정함. Pip 은 상품 이름으로 홀로 쓰지 않음.
- 대본 PLAY_WORD_FRIENDS_STORY.md: 섬마다 여는 · 마침 장면 · 레벨 만남 30(18~20초) · 등대지기 여섯(Tam · Gus · Wen · Lok · Zin · Pem).
- 고요의 실마리 여섯 → 정체는 첫 이야기의 말벗 Hum. 섬 6 의 다시 말하기 · 쓰기로 깨어남.
- 섬 3~6 영어 대사 112줄은 검사기 통과(처음 74 → 고쳐 112). 섬 1~2 는 몸짓만.
- 주인공 넷(Kit · Jun · Ari · Mo 가칭): 됨됨이 한 줄 · 세 모습마다 다섯 줄.
- 이야기 책 208권 표 PLAY_WORD_FRIENDS_BOOKS.json: 글 고칠 곳 2권(작게) · 친구 얼굴 내밀기 30/30 · 쪽 그림 요청 문구.
- 판정 Claude 한 번(대본 끝 절). 맞수 · 대회 · 도감 · 잡기 · 열매는 넣지 않음.
- 글 고칠 2권과 쪽 그림 요청은 아직 DB · D1 께 넘기지 않음(다음 묶음).

### 39차 · 2026-12-29 01:15 조율 — 그림 짝 · 닮음 · 쪽 다시 그리기 · voice-g1 · 소리
1. 친구 서른 모두 Codex 60장 중 하나에 이음(ROSTER `art` · `looks` 그림에 맞춤) · 못 맞춘 친구 0 · 섬 결로 다시 그릴 것 5(Dov · Fen · Mub · Nok · Zig).
2. 주인공 Kit=hero-1 · Jun=hero-2(한 줄 성격을 씩씩한 돌봄이로) · Ari=hero-4 · Mo=hero-3.
3. 닮음(그림 직접 + 웹): Rok 도널드 덕 차림 · Ren 루카리오 계열 = 중간, 고칠 방향 적음. 붓꼬리 영원(루브도) · 나무 거북(토대부기)은 강함/중간이라 쓰지 않음.
4. 쪽 다시 그리기 `PLAY_WORD_FRIENDS_PAGE_REDRAW.json` — 200권 1,177쪽 + 배경 확인 344 + 카메오 30, 섬 1 부터 · 참조 그림 이름.
5. 글: 「The Sea and the Snow」 my son → my friend dev DB 10곳(APPROVAL_QUEUE · backup) · 「I Am a Bee」는 Mub 꿀벌이라 그대로.
6. main voice-g1.json 미커밋 변경 = 12-20 gemini-tts.mjs 산출, 내 것 아님 → 게시판 §110(손대지 않기로 한 파일이라 커밋 · 되돌림 없음).
7. 소리: teacher · tier1 16클립 더 만듦(바뀐 두 문장 포함) → 5,079/5,090, 남은 11은 받아 적기가 계속 안 맞는 선생님 줄.
8. 지출 이번 약 0.03달러 · 20:00 뒤 누계 약 4.6달러.
9. 목소리 정해질 때까지 안 만든 줄: 친구 한마디 150 · 등대지기 영어 대사 11(Wen 1 · Lok 2 · Zin 3 · Pem 5).
10. 듣기 쪽 판정 아직 0건 → 섬 4~5 · 열린 바다는 계속 기다림. 커밋 1a6a2a1f24 · 93486760d7 · 게시판 27e6421e5b.

### 40차 · 2026-12-29 06:50 조율 — 콘티 · 친구 목소리 · 맞춤 검사 · 닮음 한 장 · 보호자 글
1. 콘티 `PLAY_WORD_FRIENDS_STORYBOARD.json` — 42장면(여는 6 · 마침 6 · 만남 30) 173컷 · 1,090초 · 컷마다 초 · 배경 · 주인공 자세(hero1-motion 키 15) · 친구 몸짓 · 대사.
2. 섬 1 여는 장면과 Pip 만남은 arrive.mp4(9.6초) 자세 흐름(idle → curious → prepare → air → land → front → walk → greet → wave → joy)을 따름.
3. 콘티 검사: 키 밖 자세 0 · 장면 길이(S5) 위반 0 · 대사 수 초과 0(i6-close 60초는 넷 허용).
4. 친구 한마디 · 등대지기 대사 섬 1~3 76줄(친구 75 · Wen 1)을 coral 임시로 만듦 — 76/76 · 탈락 0 · 약 0.05달러 · map-friends-tier1.
5. 섬 4~6 85줄(친구 75 · Lok 2 · Zin 3 · Pem 5)은 듣기 판정 뒤. 판정 아직 0건.
6. 맞춤 검사 `word-friends-redraw-fit-r40.mjs` — 다시 그릴 1,521쪽의 지금 그림 sha 를 바탕으로 적음. 새로 그려진 쪽 0 → 볼 것 0.
7. 다음부터 이 스크립트를 돌리면 바뀐 쪽만 섬 1 부터 queue.json 에 올라오고, 눈으로 본 판정은 state.json looked 에 남김.
8. 닮음 한 장 `PLAY_WORD_FRIENDS_RESEMBLANCE_SHEET.md` + 그림 모음 r40-resemblance/sheet.jpg(38칸) · 사람 확인 묶음 R37 other 에 한 항목.
9. 정할 것 5칸: Rok · Ren(중간 · 고친 그림으로 갈지) · 붓꼬리 영원(강함) · 붓 다람쥐 · 팝업북 거북(중간 · 계속 안 쓸지).
10. 보호자 글 `PLAY_GUARDIAN_COPY_R40.json` — 줄거리 · 「주인공이 왜 자라나요」 · 「친구는 어떻게 만나나요」 · R36 why_hero_changes(Pip → Bix → Ren) 대체.

## 41차 (2026-12-29 16:00 지시함) — 기록 열 줄
1. 친구 책 30권: 섬 1 다섯(621c61760a) · 섬 2~3 열(ebd564795d) · 섬 4~6 열다섯(48d8914758) — 낱말 검사 모두 통과 · 쪽마다 장면 한 줄.
2. 목소리 정함(Codex 권고 · AI 판정, 사람 귀 아님)을 PLAY_VOICE_CAST.md §7 에 적었다.
3. 섬 4~6 친구·등대지기 85줄 · 섬 4~5 낭독 770 · 열린 바다 272권 9,504 · 잡음 두 문장 다시 — 소리 만들기 진행 중(어림 12.6달러).
4. 굿즈 명단 PLAY_GOODS_LIST.json: 섬 1 48개 영어 이름·누르면(검사 0 실패) · 섬 2 먼저(58c9db99b2) · 섬 3~6(6b06e39460).
5. 굿즈 장면은 소품 = 그 친구 레벨 낱말 하나의 작은 그림 · 글자 없음 · 인형·피규어는 누르면 친구 첫 한마디.
6. 다시 그린 쪽 맞춤: 1,521쪽 모두 바탕 sha 그대로 — 744 · 595쪽이 DB 에 아직 없다. 게시판 §116 에 D1 · D3 로 알림(어긋남 목록 0).
7. 섬 1 친구 책 낭독 123 · 문항 30(coral) scope-fbook-isl1.json → map-fbook-isl1 만드는 중.
8. 보호자 글 「빛조각과 굿즈는 무엇인가요?」 — 돈으로 사지 않고 배움으로만(05e11395c3).
9. 삭제 없음 · 운영 반영 없음 · 음원은 Storage 에만 · voice-g1.json 손대지 않음.
10. 남은 것: 낭독 9,694 클립 끝 확인 · 맵 커밋 · D1/D3 그림이 올라오면 맞춤 다시.

## 42차 (2026-12-30 01:20 지시함) — 기록 열 줄
1. 소리 마무리: 친구·등대지기 160/161 · 섬 1 친구 책 152/153 · narr-r41 9,307/10,276(섬 4~5 · 열린 바다 · 잡음 두 문장) — 탈락 969. 41~42차 소리 지출 약 21달러.
2. 맵: scripts/play/sound/cast/map/map-friends.json · map-narr-r41.json · map-fbook-isl1~6.json (게시판 §117).
3. 친구 책 검수 글 고침(105e86c28b): Mip 보기 · Gub ① key 보기 c→m · Gub 1쪽 · Mub 5쪽.
4. 그림 고칠 곳 8건(Dov 5·6 · Tav 2 · Mip 2~3 · Rup 5 · Mub 4 · Nok 5 · Gub 5)을 D1 께 게시판 §117 로.
5. 보기 첫째 = 정답: 보기 문항 100개 모두 answer 칸 있음 — 화면에서 섞기는 구현.
6. 친구 책 섬 2~6 스물다섯 권 낭독·문항 소리(섬 2~3 coral · 4~5 ash · 6 ballad) — 준비 758 · 탈락 22.
7. 둘째 책 「자란 뒤 이야기」 섬 1 다섯 권 PLAY_FRIEND_BOOKS2_ISL1.json · 항해 일기 PLAY_HERO_VOYAGE_DIARY.json(8bc7e07686).
8. 맞춤 다시: 1,521쪽 바탕 sha 그대로 — 다시 그린 쪽이 개발 DB 에 아직 없다(볼 쪽 0).
9. 사람 확인 묶음 PLAY_HUMAN_CHECK_R37.json 에 친구 책 서른 권 · 목소리 배역(AI 판정) 더함(dc66b95c84).
10. 남은 것: 탈락 969 + 22 다시 · 섬 2~6 둘째 책 · 다시 그린 쪽 도착 뒤 맞춤.
묶음 끝 · 2026-12-30 01:20

## 43차 (2026-12-30 06:30 지시함) — 기록 열 줄
1. 둘째 책 「자란 뒤 이야기」 섬 2~6 스물다섯 권(24c579f181) — 검사 friend-books2-check-r43 모두 통과(묶음 58~100%).
2. 소리 탈락 993 나눔(fails-r43.json): 받아 적기 어긋남 919 · 이름 56 · 잘림 17 · 잡음 1 · 한도 0. 세 번 탈락 30줄은 뺐다.
3. 다시 만들기 918클립 → 128 살림 · 835 남음(fails-r43-after.json strikes — 같은 글이 세 번 넘게 떨어짐 · 글 고칠지 목록을 보고). 3.47달러.
4. 친구 책 섬 3~6 검수 고침(6c0b4e902e): 답이 둘인 물음(Rok ① · Jot ② · Wem ④ · Bix ④ · Mox ④ · Lod ②⑥) · 한 문장 예시 · 섬 6 ③.
5. 그림 고칠 곳 25건 PLAY_FRIEND_BOOKS_PICTURE_FIXES_R43.md(D1 섬 3~4 · D3 섬 5~6).
6. 고친 글의 소리 다시: fbook-isl3~6 · 섬 4·5 각 7줄 탈락.
7. 굿즈 누르면 소리 map-goods-r43(198 중 194 · 섬 1~3 굿즈 폴더 + 섬 4~6 명단 미리) · 버릇 낱말 map-habits-r43(30/30).
8. 보호자 글 한 번에 보기(70043eeacd): 친구 책 · 목소리 · 왜 비밀번호를 다시 묻나요 채움 · copy_index.
9. 맞춤: 구현 기록에 65차 없음 · 1,521쪽 바탕 그대로(볼 쪽 0) — 기다리지 않고 1~3 을 했다.
10. main 통합: 작업 폴더의 남의 미커밋 변경으로 보류 중(가지는 push · main 최신 합침).
묶음 끝 · 2026-12-30 06:30

## 44차 (2026-12-30 07:30 지시함) — 기록 열 줄
1. main 통합: 조율 문서 inbox 만 「docs(조율): inbox · 설계」(9d1accc0c2)로 커밋 · 남의 미추적 1,340 경로는 손대지 않고 local-merge 로 합침(ad600b2fb5).
2. 소리 탈락 표본 120(받아 적기 85 · 이름 20 · 잘림 14 · 잡음 1, 목소리 고르게) → D:/workspace/projects/vocaflow/play-sound-fails/(wav 109 · index.json) — Codex REPORT-sound-3 기다림 · 그때까지 다시 만들지 않음.
3. 이름 읽는 법 name-readings-r44.json(Nok · Rok · Kol · Zun · Nhây) → 지시문에 넣고 같은 소리 철자 받음 · 24줄 중 13 살림(Nhây 11 남음).
4. 의성어 · 숫자 · Mr./Dr. 줄임이 「이름」 갈래에 섞여 있었다 — 검사기 탓 후보로 표본에 넣음.
5. 둘째 책 섬 1 · 일기 검수 고침(bf551b751f): Pip moon → pink · Tug foot → head · Dov 4쪽 셋 · 일기 섬 1 친구 다섯 · 섬 6 장면.
6. 둘째 책 서른 권 낭독 · 문항 소리 map-fbook2-isl1~6 — 361/368(섬 1 탈락 2).
7. 버릇 낱말 대조 PLAY_HABIT_WORDS_CHECK_R44(.json · .md): 30 중 22 묶음 밖(Dov shell 포함) → 묶음 안 후보 · 후보 소리 map-habits-r44.
8. 낱말 뜻 장면 옛 그림 112 목록 PLAY_WORD_SCENES_REDRAW_R44(섬 2 52 → D1 · 섬 3 60 → D3 · 낱말 · 뜻 · 꼭 보여야 할 것).
9. 사람 확인 한 장 PLAY_HUMAN_CHECK_ONEPAGE.md — 닮음 · 목소리(AI) · 친구 책 서른 · 소리 탈락 · 열린 바다 권리(272권 모두 CC BY · 표시 필요) · 칸 「그대로 · 고침 · 뺌」.
10. cast-run 에 --keep-fails · say_hint · 이름 같은 소리 받기를 더했다.
묶음 끝 · 2026-12-30 07:30
