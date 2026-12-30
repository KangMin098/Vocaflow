# Play 어드민 승인 대기열 — 한 곳 모음

> 처음 만든 날 2026-12-25(27차). **승인 기록이 아니다.** 사용자가 대화에서 승인해야 하는 일을 한곳에 모은 목록이다. 이 파일을 고쳐도 아무것도 적용되지 않는다.
> sha 는 해당 파일 바이트에 `sha256sum` 을 돌린 값이고 경로는 `D:/workspace/Vocaflow-play-method-admin` 기준이다. 따로 적은 것만 main-serving 이다. 승인할 때는 sha 전문을 그대로 말한다. 파일이 바뀌면 sha 도 바뀌므로 다시 셈한다.
> 새 항목은 아래 표에 한 줄, 그 밑에 절 하나를 더한다. 끝난 항목은 지우지 말고 상태만 「적용됨(날짜 · 커밋)」이나 「거절」로 바꾼다.

> **상시 승인(2026-12-27 사용자 대화 원문):** 「상시 승인: 개발 프로젝트(jajenrevcbmrpaliomxv)의 DB·Storage 쓰기 가운데 삭제가 아닌 것(표·함수·정책 만들기와 바꾸기, 행 넣기와 고치기, 버킷 만들기, 객체 올리기)은 SQL 과 sha256, 복구 방법을 승인 묶음 파일에 적은 뒤 묻지 않고 적용한다. 적용 뒤 결과를 같은 파일에 적는다. 삭제·DROP·TRUNCATE·객체 지우기, 운영 프로젝트, push 는 포함하지 않는다.」 — 이 뒤로 그런 쓰기는 이 파일 「상시 승인 적용 기록」 절에 계획·sha·복구를 먼저 적고 적용한 뒤 결과를 덧붙인다.

| # | 무엇 | 계획 파일 | sha256 | 종류 | 상태 |
| --- | --- | --- | --- | --- | --- |
| 1 | 구간 가 15권 운영 확정 | `docs/vocaflow-2.0/PLAY_BAND_GA_PROD_CONFIRM.md` | 자료 `f34610864696c5e61e214632861a855280691a0e5621e0e49fa9b7129e9dac0c` · **적용 계획 sha 는 고른 뒤 계산** | DB 쓰기(30행 · 삭제 0) | 권마다 확정/빼기 고르기 대기 |
| 2 | 섬 3 사전 되돌리기(필요할 때만) | `supabase/migrations/_rollback_20261225150000_play_phonics_island_words.sql` | `d18256795ad0d03e914a442ef216994a50e0567cc5bf68360ca53cea08fd811f` | DB 쓰기 + **DELETE 42행**(별도 명시 승인) | 쓰지 않음 — 필요해지면 그때 |
| 3 | 낱소리 생산 = 정본 개정 결정 | 개정안 아직 없음(근거 `reviews/r26/phoneme-test-result.md`) | 근거 `b0c2c78a6ee6d839744a8f5737e9399a9806031eba9d2cd31ec3f569c2cad7e0` · **개정안 sha 는 쓴 뒤** | 제품 정본 개정 + TTS 생산 | 27차 시험 결과 대기 |
| 4 | 섬 3 낱말 9 + `in` 소리 만들기 | `scripts/play/open-books/reviews/r27/isl3-sound-scope-plan.json` | `c7638c7578b5ad88c672d25edb7292d313e244689f1ed0fda1ac6024d0ab6b89` | TTS 생산 1요청(대기열 넣기) | 적용함 2026-12-25 22:5x · main `enqueue-plan`(0758a1d2f)으로 요청 `1a8e830ca7d2b4e4`(10조각) 넣고 승인 · plan sha 일치 · front 없음 · 모의 01-05 · 기록 `r27/approved-4-6a.log` |
| 5 | voice-g1 낱말 색인 쓰기(775클립) | `scripts/play/open-books/reviews/r27/voice-word-map-proposal.md` · 생성기 `scripts/kids/voice/queue/word-index.mjs` | 제안 `6cb994fa86ac3ed8bf9f7efa6d597254bdc88da15d052988d2fa699167cd9bf9` · 생성기 `d2d7ca3c2a5ee26d7186c07e253042c5d72969858067c29b2edd3bc05297fdc0` · DRY-RUN 결과 `dc9504c7d31cce2075b9fe8d1a29dbd647f747e2cbd53b800879180190d97460`(대기열이 바뀌면 다시 셈) | 저장소 파일 쓰기(`voice-g1-words.json`) · DB 0 · TTS 0 | 적용함 `dc9504c7…` · 커밋 `8def30be7`(main) |
| 6 | 구간 다·라 옆칸 문장 다시 넣기(A) · 배치 길 17권 batch-submit(B) | `scripts/play/open-books/reviews/r27/band-da-ra-refill-plan.json` · 적용 `r27/band-da-ra-refill-plan.mjs` | plan 배열 `8b9b18000130903205e115b5b31a2a3b7d49525b3b43a3102e6fbcf3e0d16153`(파일 sha 는 만든 시각 때문에 바뀜 · 기준 queue c37af4b1… · ledger 5349e905… · book-order ae9f30aa… — E 적용 뒤라 적용 때 다시 셈) | 대기열 쓰기 772문장 → 100요청 · DB 0 · TTS 는 하루 몫 안 | 적용함 2026-12-25 22:5x · A 적용(plan sha `8b9b1800…` 다시 셈 같음 · 99요청 771조각 · 1요청은 같은 열쇠 중복이라 빠짐) · B 하지 않음 · 기록 `r27/approved-4-6a.log` |
| 7 | 섬 3 소리 735 요구 중 영어 730 계획 | `scripts/play/open-books/reviews/r28/isl3-audio-plan.json` | `9d7b3b48bb1eb59de0d492121654aad6b2c80ca5314b729a961fcbdde6e62a9f` | 대기열 넣기·TTS 생산 38요청 후보(DB·Storage 0) | **적용함 2026-12-27 15:3x KST(29차 · 사용자 편성 지시로 권고안 진행)** · main `enqueue-plan` dry=실제 38요청(낱말 13·문장 25 · 장부 재사용 212 · 막힘 0) · 승인 표시 `승인 묶음 7` · book-order front 맨 앞(r29/reorder-20261227 · order sha `62d6aaa3…`) · queue sha 뒤 `ef330c57…` |
| 8 | 낱말 색인 WAV 775 전달 | `scripts/play/open-books/reviews/r28/voice-word-transfer-manifest.json` · `voice-word-transfer-plan.md` | manifest `352ff9195914ae6e224c7b549e8a1724983214defee02558718e19b62133a637` · 계획 `063b8548e1205afeecba4d6f7cacef9d5f5327c00e2350f0fdd9f9a7883d528f` | 자산 전달 방법 선택(저장소 또는 Storage) | 미승인·실행 없음 |

## 1. 구간 가 15권 운영 확정

- **무엇:** 그림 산책 12권과 읽어 줄 책 3권을 운영에 연다. 바뀌는 칸은 둘이다.
  - 쓰임 `library_seed_catalog.curation_meta.play_usage.<walk|aloud>.status`: draft → confirmed. `confirmed_by` · `confirmed_at` 도 적는다.
  - 꾸러미 `play_book_bundles`: draft · release dev → approved · prod. `release` · `dev_gates` 키를 빼고 `reviewed_*` 를 적는다.
- **계획 파일:** `docs/vocaflow-2.0/PLAY_BAND_GA_PROD_CONFIRM.md`(sha 위 표). 후보 근거는 `reviews/r11/prod-candidates-ga.json`(`2c682189a6a65b7b2b9161b0c01718b920ed253747a10d30992ccfe26b332124`)이다.
- **sha:** 적용 SQL·러너 계획은 **아직 없다.** 표의 「확정」 칸에서 권마다 확정/빼기를 고르면(번호로 답해도 된다), 확정 권만으로 계획을 만든다. 계획에는 앞 스냅숏, 전·후 값, 새 `elements_sha256`, 앞/뒤 검사, 되돌리기를 넣는다. 그때 sha 를 계산해 이 칸에 적는다.
- **되돌리기:** 앞 스냅숏으로 정확히 되쓴다(삭제 0).
  - 카탈로그는 `jsonb_set(curation_meta,'{play_usage}',<앞 값>)` 한 키만 되쓴다.
  - 꾸러미는 `elements` · `elements_sha256` · `status` · `revision` · `reviewed_*` 를 앞 값으로 돌리고, `WHERE elements_sha256=<적용 뒤 sha>` 조건을 건다. 자세한 것은 문서 §5.
- **영향:** 15권 × 2테이블 = 30행이다.
  - 운영 아이 화면에는 지금 코드로 새로 보이는 곳이 없다(문서 §4). 「오늘의 책」은 `motto_questions` 를 요구하고, 「이끎」은 `elements.guide` 를 요구하기 때문이다.
  - 바뀌는 것은 운영 재고 숫자다(구간 가 `walk.prod` +12 · `prod` +3). 운영 승인 꾸러미를 읽는 앱 계약도 영향을 받는다.
  - 읽어 줄 책 3권은 적용 뒤 R14 기록을 새 sha 에 다시 묶어야 한다(외부 모델 3호출 · 따로).

## 2. 섬 3 사전 되돌리기 — 필요할 때만

- **무엇:** 23차에 적용한 `20261225150000_play_phonics_island_words`(235어)를 되돌린다. 할 일은 셋이다.
  - `shared_dictionary.kid_safe` true → NULL(101어)
  - `dictionary_kid_core.kid_v_level` 0 → 2(193어 · evidence 키 제거)
  - 넣은 `dictionary_kid_core` **42행 DELETE**
- **계획 파일:** `supabase/migrations/_rollback_20261225150000_play_phonics_island_words.sql`. r23 사본 `reviews/r23/isl3dict/_rollback_…sql` 과 바이트가 같다.
- **sha:** `d18256795ad0d03e914a442ef216994a50e0567cc5bf68360ca53cea08fd811f`.
- **적용됐던 SQL:** `reviews/r23/isl3dict/20261225150000_play_phonics_island_words.sql` 이고 sha 는 `188ff54b21e9069058243e46b89b04a6f1bc824f176779af57750e70bbbf72ba` 다(커밋 `91b656cb2`, MCP 적용).
  - `supabase/migrations/` 사본은 첫 줄 주석만 「적용됨」으로 바꿔 sha 가 `4b7ce535c2ca37440e50ead8746beb85e01cf51e8834fd052dc290ca25cca464` 다. 본문은 같다.
- **승인:** 데이터 삭제가 들어 있다. 그래서 다른 승인과 묶지 않고 **DELETE 42행을 밝힌 별도 명시 승인**을 받는다. 지금은 되돌릴 까닭이 없다.
- **되돌리기의 되돌리기:** 적용 SQL(`188ff54b…`)을 다시 적용한다. 멱등인지는 다시 쓰기 전에 확인한다.
- **영향:** 섬 3 꾸러미 사전 관문(`kid_safe=true` · `kid_v_level=0`)이 다시 막힌다. 섬 3 낱말 235어가 관문에 걸린다.

## 3. 낱소리 생산 = 정본 개정 결정

- **무엇:** 글자 낱소리(/s/ · /ʃ/ · /t/ …) 클립을 TTS 로 **생산**할지 정한다. 지금 정본은 막고 있다.
  - main-serving `docs/vocaflow-2.0/PLAY_ADMIN_MASTER_DESIGN.md:96` 「글자 낱소리와 챈트는 합성하지 않는다」
  - `PLAY_TTS_DESIGN.md §13`(233줄~) 「합성으로 믿을 수 없다 · 새로 필요하면 사람이 하나하나 듣는다」
  - 대기열 코드 `targets.mjs BLOCKED_KINDS`(phoneme · letter_phoneme)
- **계획 파일:** 개정안은 **아직 없다.** 정본 두 곳의 지금 sha(main-serving HEAD 블롭)는 다음과 같다.
  - `PLAY_TTS_DESIGN.md` `60501f7c741eec1f07430de0ffc9aeb7ae4efc81bfb9e74f2ff23b3eeef9a54e`
  - `PLAY_ADMIN_MASTER_DESIGN.md` `ef62e233ad4ac02a0cf05412c81da3c66dbb45430a11eb24db9c2133c0df453f`
- **근거:**
  - `reviews/r26/phoneme-test-result.md`(`b0c2c78a…`): R1 2/5 · R2 4/5(d 실패) · R3 4/4 · ai_review 만, 사람 듣기 0.
  - 계획 `reviews/r26/phoneme-plan-isl3.json`(`3e2af0215c76e54f613943c746884aecb291beb6ab2db0cc6b2f79ec0ca93ee1`).
  - **27차 시험 결과는 아직 오는 중이다**(r27 `phoneme-probe-*` · 다른 작업). 결과를 본 뒤 개정안과 sha 를 낸다.
- **sha:** 개정안을 쓴 뒤 계산한다.
- **되돌리기:** 정본 개정 커밋을 되돌리고, `BLOCKED_KINDS` 를 원래대로 둔다. 생산된 클립은 색인에서 빼면 앱이 소리 없이 둔다(삭제 불필요).
- **영향:**
  - 생산은 최소 3요청(섬 3 20 낱소리 · 섬 2 까지 26)이고, 고침이 3요청 이하로 붙는다.
  - 앱이 글자 친구 장면에 낱소리를 붙인다. 섬 2 는 바로 들리고, 섬 3 은 그림이 생긴 뒤 들린다.
  - 정본 「사람이 듣는다」 조항을 AI 판정으로 바꿀지가 핵심 결정이다. 교육 효과는 검증되지 않았다(EDUCATION_EFFECT_UNVERIFIED).

## 4. 섬 3 낱말 9 + `in` 소리 만들기

- **무엇:** 섬 3 코스 낱말 클립 9개(cash · climb · fresh · rich · ship · sick · staff · thank · track → `/kids/media/phonics-island/words/<w>.wav`)와 게시판 9 의 `word/in` → `/kids/media/voice-g1/word/in.wav` 를 만든다. 합쳐서 생산 **1요청**(10조각 · Sulafat · 낱말 말투)이다.
- **계획 파일:** `scripts/play/open-books/reviews/r27/isl3-sound-scope-plan.json`. 설명은 같은 이름의 `.md` 에 있다.
- **sha:** `c7638c7578b5ad88c672d25edb7292d313e244689f1ed0fda1ac6024d0ab6b89`.
  - 9어가 섬 3 범위(`d03dcf90…`) 안에 있다는 것을 낱말마다 확인했다(567클립 다시 셈 · sha 일치).
  - `in` 은 범위 밖이다.
- **막힘:** 공식으로 넣는 명령이 없다. 소리 도구 담당 세션이 `enqueue-plan`(가칭)을 더해야 한다. 명령 순서는 계획 json `enqueue.command_after_approval` 에 있다.
- **차례:** 기본 안은 front 를 쓰지 않는다. 모의상 2027-01-04 이고, 낱말 하루 6요청 상한 앞에 낱말 고침 36요청이 있어서다. 섬 2 와 고침 7 은 밀리지 않는다.
  - 앞당기는 안(front 끝)을 쓰면 12-26 이 되고, 낭독 4요청(da80 · ra80 · other)이 하루씩 밀린다.
- **되돌리기:**
  - 보내기 전이면 그 요청을 대기열에서 빼는 공식 길이 필요하다(지금은 없음).
  - 만든 뒤에는 색인 · 꾸러미에 넣지 않으면 쓰이지 않는다. 파일은 남겨도 해가 없다.
- **영향:** 하루 몫 생산 70 가운데 1, 낱말 6 가운데 1. DB 0.
- **적용함(2026-12-25 22:5x · 조율 22:40 승인):** main-serving `cli.mjs enqueue-plan`(커밋 0758a1d2f)을 더해 `--dry` 뒤 실제로 넣었다. 계획 파일 sha `c7638c75…` 일치 · 요청 `1a8e830ca7d2b4e4`(계획 id 와 같음 · 생산 · priority 2 · 10조각) · approved_by 「조율 승인 2026-12-25 22:40 APPROVAL_QUEUE 4」. `cli approve`(대기 범위 전체 승인)는 돌리지 않았다. 모의상 보내는 날 2027-01-05(6A 100요청이 앞 차례). 섬 2·3 · 고침 7 밀림 0.
  - 대안: 섬 3 소리 범위 전부(27/30요청)를 승인하면 9어는 거기에 포함된다.

## 5. voice-g1 낱말 색인 쓰기

- **상태:** 적용함 `dc9504c7d31cce2075b9fe8d1a29dbd647f747e2cbd53b800879180190d97460` · 커밋 `8def30be7`(main-serving main · 코드 cherry-pick `5aa2ddcfd` ← `f4555db63`). 넣음 775 · 빠짐 2(`word/drink` · `word/go` sha 불일치). 파일 sha `f365943a929ecebf936409c7d99e3207084698a5ead84ab5f201bcf7e1ab4dc8`. 기록 `reviews/r27/word-index-apply.log`.
- **무엇:** 장부의 통과 낱말 클립을 앱 색인에 넣는다. publish 판정과 디스크 sha 일치를 거친 **775**개다(DRY-RUN). `word/drink` · `word/go` 는 sha 가 달라 빠진다.
  - 넣는 곳은 `voice-g1.json` 이 아니라 따로 만든 `apps/web/src/lib/play-content/voice-g1-words.json` 이다. `voice-g1.json` 은 다른 세션이 고치는 중이라 섞이지 않게 했다.
  - 그 뒤 `wordClipSrc('word/more')` 같은 낱말 눌러 듣기가 소리를 낸다.
- **계획 파일:** `reviews/r27/voice-word-map-proposal.md`. 코드(생성기 · 함께 읽기 · 시험)는 이 가지에 커밋돼 있다. 생성물은 지금 빈 씨앗(`20e1d1371122188973561fa382eddb859457910a60d1b845322eee83fe879e13`)이다.
- **sha:** 생성기 `d2d7ca3c…`. 쓰기 명령은 `--confirm-sha <DRY-RUN 결과 sha>` 를 요구한다. 위 표의 `dc9504c7…` 는 2026-12-25 21:5x 대기열 기준이고, 승인 때 main-serving 에서 다시 돌려 나온 sha 로 승인한다.
- **명령(코드 main 통합 뒤 · main-serving):**
  - `node scripts/kids/voice/queue/word-index.mjs`
  - `VOICE_PUBLISH_APPROVED=1 node scripts/kids/voice/queue/word-index.mjs --commit --confirm-sha <sha>`
- **되돌리기:** `voice-g1-words.json` 을 빈 씨앗으로 되돌린다(코드 그대로 · 동작은 지금과 같음).
- **영향:**
  - 아이 화면의 책 읽기 낱말 눌러 듣기 · 미리 만나기 · 책 평가의 낱말 소리가 켜진다. DB 0 · TTS 0.
  - **넘길 것:** `voice-g1/word/*.wav` 파일은 main-serving 에서 git 밖이다. 3000 서빙 밖(다른 가지 · 배포)에서는 파일이 없다. 파일 커밋은 따로 정한다.

## 6. 구간 다·라 옆칸 문장 다시 넣기 + 배치 길 책 + blocked 2권

- **왜:** 지금 대기열 그대로면 구간 다·라는 끝나지 않는다(2,000번 모의 · 150일 안에 0번) — 22차 `aside_only_22` 로 옆칸에 둔 문장(다 140 · 라 886)이 대기열에 없다. 근거 `reviews/r27/band-da-ra-eta.md`.
- **A 옆칸 다시 넣기:** 꾸러미가 선 다·라 대화형 30권(다 5 · 라 25)의 옆칸 clear 문장 772 → 생산 100요청(다 14 · 라 86) · priority 1 · book-order 차례 그대로(front 없음). 새 책 0 · 한국어 0.
  - 적용: `node scripts/play/open-books/reviews/r27/band-da-ra-refill-plan.mjs --commit --confirm-sha 8b9b18000130903205e115b5b31a2a3b7d49525b3b43a3102e6fbcf3e0d16153`(잠금 안에서 라이브 파일로 다시 셈 · sha 같을 때만 씀 — 12-25 밤 E 적용으로 book-order 가 바뀌었으니 적용 전 dry 로 sha 를 다시 확인).
- **B 배치 길 17권:** 빠진 64문장이 배치 길 대기 26요청에만 있다 → `batch-submit`(반값 · 하루 몫과 따로) 권함. 배치에 책 거름이 없어 `--dry` 로 34요청 범위 먼저 확인.
- **C blocked 2권은 그대로:** Let's Play Cricket(쪽 글 「F ive」 깨짐) · Sister Where Does the Sun Go at Night? gdl 판 — 18차 사용자 지시로 뺀 책. 다·라 셈에서만 뺀다.
- **함께 정할 것:** 꾸러미 없는 다·라 19권이 대기 57요청 · 382문장으로 대화형 몫을 쓰고 있다(막을지) · When Will Amma Be Back? p15s1 글 「4.」(쪽 번호로 보임) 고칠지.
- **되돌리기:** json `rollback_request_ids`(100개)의 queued 항목을 지우고 30권 `book_lanes` 앞 값으로 되돌림. 장부 변경 0.
- **영향:** 100요청은 다·라 자리(2701~2845)에 들어가 섬 2·3 은 밀리지 않는다. 그 뒤 차례(책 없는 조각 · 이야기 벌)는 약 3일 밀림. 적용 시 끝나는 날: 다 01-07 / 01-11(중앙 / 90%) · 라 01-11 / 01-15.
- **적용함(2026-12-25 22:5x · 조율 22:40 승인 · A 만):** dry 다시 셈 plan 배열 sha `8b9b18000130903205e115b5b31a2a3b7d49525b3b43a3102e6fbcf3e0d16153` 같음(book-order sha 만 E 적용으로 바뀜 · 30권 집합 무관) → `--commit` 결과 30권 대화형 · 772문장 다시 넣음 · 새 요청 99(771조각, 모두 queued·approved). `6bdf4ce004c2570b-t2`(The Drawing Game 「she asks.」)는 Every Minute Counts 와 같은 열쇠가 이미 대기 중이라 빠졌다(같은 소리로 두 책을 채움 · 스크립트 verified=false 는 이 때문). **B batch-submit 은 하지 않음.** 모의 12-26·12-27: 섬 2·3 72요청 · front 7 날·자리 그대로. 기록 `r27/approved-4-6a.log`.
- **이미 한 것(E · 승인 밖 아님):** 「I ask.」 열쇠 book-order keys 4098 → 2502(조율 「섬 2 차례 앞」 지시 안 · 대기열 자료 · DB 0). 앞 모습 `reviews/r27/book-order.before-isl2-key.json`. 섬 2 30편 clear 끝 01-04 / 01-06 → 12-27 / 12-31(모의).
## 7. 섬 3 소리 735 요구 중 영어 730 계획

- 계획 원고 `r28/isl3-audio-plan.json` SHA 위 표, 통합 가지 missing-assets.json SHA `4a6a371b…`. 전체 735 = 영어 730 + 한국어 이끎 5(생성 금지). 영어 730 중 새 490조각/38요청(낱말 7·퀴즈 5·문장 26), 장부 SHA 일치 174, 기존 대기 28, 범위 중복 37, 장부 SHA 불일치 1(look).
- `r28/isl3-audio-plan.md`에 입력·출력, 재사용, 17시 이후 하루 몫, 실행 차례, 파일 전달 조건을 명시했다. 12-27부터 무실패 가정의 신규 요청 모의 12-31~01-08(보장 아님). 5개 이끎은 앱 측 계약 조정 필요. 낱소리·한국어·배치 금지 그대로.
- 적용: 사용자가 계획 SHA를 승인하고 현재 source/queue/ledger/order 다시 대조 및 `enqueue-plan --dry`에서 같은 범위일 때만 새 요청 넣기. 달라지면 다시 계획. 대기열 전체 승인 금지. 실제 TTS는 승인된 일일 run. 파일 전달·DB/Storage는 별도 계획/승인. 되돌리기: 보내기 전 해당 38 요청만 공식 취소 계획 필요(직접 삭제 금지), 생성 후 색인/꾸러미 미반영. 현재 넣기 0.

## 8. 낱말 색인 775 WAV 전달 방법 선택

- manifest 775/775 원본 바이트 SHA 일치(30,006,586바이트), Git 추적 0. 기존 경로/색인을 그대로 쓰는 앱 통합 가지의 자산 전달 커밋을 권고하되 어드민이 타 세션 파일을 쓰지 않는다. 대상은 `r28/voice-word-transfer-manifest.json`, 전달·되돌리기는 `r28/voice-word-transfer-plan.md`.
- Storage 대안은 대상 버킷·경로·권한·URL 계약 및 새 객체 계획 SHA를 별도 확정하고 사용자 승인 뒤만 적용. 원본 덮기·삭제 금지. 현재 복사·커밋·Storage 쓰기 0. `voice-g1.json` 미변경.

## 9. 게시판 44 — 섬 3 필요한 음원 소량 계획 (준비, 적용 안 함)

- `board-44-tts-plan.json` SHA-256 `1b4c2f40921a347a5e9ce47dac785eb4d6620aa18cbf37dd631366ca41cd11c0`. 기존 7번의 730개 전체가 아니라 평가 u1·u4·u5·u6 20경로와 일반 낱말 hike·fail 2경로만 담았다. 평가 화자 Achird, 낱말 Sulafat. 총 22경로, 한국어·낱소리·DB·Storage 0. 원본 계획 SHA `9d7b3b48bb1eb59de0d492121654aad6b2c80ca5314b729a961fcbdde6e62a9f`.
- 2026-12-27 정식 `enqueue-plan --dry`에서 기존 장부 재사용 3조각, 신규 요청 2개(17조각 `ab6938e79fc02b44`, 2조각 `cd3c32d23e1ea75e`), blocked 0. 같은 말이라도 평가와 낱말 화자가 달라 따로 구성하며, 중복 평가 경로는 정식 dedupe가 다룬다. 이 수치는 실제 생산·파일 생성이 아니다. 기존 승인된 ship·sick·pick·dry·dark의 다른 요청을 중복 등록하지 않는다.
- 실제 추가 전 이 계획 SHA와 source·대기열·장부·요청 범위를 재대조하고 같은 결과인지 dry 재실행한다. Google 약관의 아동 대상 API Client 조건과 사전 생성물 배포 범위, 개별 사용 권리 확인이 선행된다. 이 계획은 기존 7번이나 다른 항목의 적용 승인이 아니다. 그 결과와 해당 계획에 대한 명시 승인 전 대기열 쓰기·TTS 호출을 하지 않는다.
- 실행 형태(선행 조건과 이 계획에 대한 승인 후): main에서 `node scripts/kids/voice/queue/cli.mjs enqueue-plan --file D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/scripts/play/open-books/reviews/board-44-tts-plan.json --confirm-sha 1b4c2f40921a347a5e9ce47dac785eb4d6620aa18cbf37dd631366ca41cd11c0 --by <승인근거>`; 이후 기존 일일 run의 범위·몫을 재확인한다. run이 이 두 요청만 처리한다고 가정하지 않는다.
- 복구: 전송 전 큐의 해당 두 신규 요청에 한해 정식 취소 계획을 세운다(직접 삭제 금지). 생성 뒤라도 색인·앱·DB·Storage에 자동 반영되지 않으며 수용 전에는 연결하지 않는다. 기존 승인 4·6A 및 기존 큐는 변경하지 않는다.

## 10. 게시판 44 — my-family DB 변경 (계획 미확정)

- 꾸러미 `f36fe08b-a9d0-4ad4-94cb-1f2e1c19b69a`, 판 2, 현재 SHA `ea2a4b279a5b2414d8347db245e56162210b76013fb3d67d9258625167243cef`. 4·5쪽 clear 참조가 없다. 5쪽의 통과 파일은 `aside_batch`에 있어 책의 현재 interactive lane 계약에서 활성 자료가 아니다.
- 같은 lane의 5쪽 결과·R14·권리·Storage 실제 객체가 확인되기 전 정확한 새 참조·변경 후 내용 해시를 확정할 수 없다. 이 항목은 SQL·SHA·예상 행·복구가 없는 **승인 요청이 아니며 적용 금지**다. 자료가 닫히면 이전값·정확한 객체·SQL 전문·1행 조건·변경 후 SHA·복구를 이 묶음에 추가한 후 승인받는다. `release`·실제 배정·운영 전환을 별도 승인이 없는 수정에 포함하지 않는다.

## 29차(2026-12-27) 처리

- **7 적용함**: 위 표. 계획 sha `9d7b3b48…` 바이트 대조 · 통합 가지 missing-assets.json sha `4a6a371b…` 같음(원본 그대로) · dry 와 실제 같은 38요청. 대기열 파일만(DB·Storage 0). 되돌리기: 보내기 전 38요청만 공식 취소 계획(직접 삭제 금지) · 앞 차례 `r29/book-order.before.json`.
- **9 · 게시판 52 소량 계획은 넣지 않음**: 같은 열쇠가 7 로 이미 대기 — 중복 0(PLAY_LATER 한 줄).
- **8 권고안으로 정함**: 낱말 775 WAV 는 구현 세션이 통합 가지에 자산 커밋(30MB · 경로 그대로). 어드민은 다른 세션 파일을 쓰지 않으므로 게시판으로 넘긴다. Storage 길은 쓰지 않음.
- **1 구간 가 15권 운영 확정은 멈춤 항목**(운영 반영) — 그대로 대기.

## 상시 승인 적용 기록

(적용마다: 날짜 · 무엇 · 계획 파일과 sha256 · 영향 범위 · 복구 · 결과)

### 12-27 낭독 publish(clear · 19권)
- 계획 `r29/publish-20261227.plan.txt` sha256 `7bcb6cc3bfc346aa8bc8960f24d89515db7fc83fd5c6f5b244f75bc35e1e3525` · 책 목록 `r29/books-20261227.txt`(오늘 장부 통과 38클립의 책 19권).
- 쓰기: 개발 프로젝트 Storage `play-book-audio/<책>/clear/…` 내용 해시 주소 새 객체 올리기(덮기·지우기 0) + 꾸러미 쪽 소리·narration_v2 칸 고침(행 고치기 · 삭제 0).
- 복구: 계획 파일의 책마다 「sha 앞 → 뒤」— 꾸러미 narration 칸을 앞 값으로 되돌린다(새 객체는 남겨 둠 · 지우지 않음).
- 적용 결과(12-27 18:0x): 꾸러미 씀 19 · Storage 새 객체(내용 해시 주소) · 덮기·지우기 0. 뜻 판정은 1/19권에서 Gemini 지출 상한으로 멈춤 → 관문 발행 0.

### 12-27 관문 개발 발행(19권 중 후보 13 · 통과 3)
- 뜻 전수 판정(Gemini 밖 · 18:30 조율): 받아 적기 onnx-community/whisper-small.en(로컬 · @huggingface/transformers 3.7.5 · onnxruntime cpu) 161클립 + 어긋남 13줄 Claude 하위 작업 판정(claude-opus-5-5 · same 12 · changed 1). Ammachi 는 앞선 Gemini 기록(gemini-3.1-pro-preview) 유지.
- 뜻 바뀜 1: Cube Cat, Cone Cat p14s5/clear 「PYRAMID 5.」 클립이 「Cube」(0.73초 · whisper-base.en 도 같음) → 이 책 관문 막힘 · 고침 길.
- 계획 `read-aloud-release-r6.mts --only r29/books-20261227.txt` sha256 `017f2286830e7a51d66506cd49d85ea8b2fa7e6b8a9fbcb6b0f0035270c2b2ba` · 통과 3(We Are a Family r2 · Hands Help r1 · The Man and the Map r1) · 10권은 narration.clear_all(쪽 낭독 미완 · 다음 낭독 뒤).
- 쓰기: setDevRelease — 꾸러미 3행 elements_sha256 조건 UPDATE(삭제 0). 복구: `dev-unrelease.mts --bundle <id>`(계획 sha 확인 뒤 --commit).
- 적용 결과(12-27 19:xx): 개발 발행 3(We Are a Family r2 · Hands Help r1 · The Man and the Map r1) · 삭제 0.

### 12-27 30차 ① 섬 4·5·6 유닛 맞춤 이야기 90편 — 쪽 그림 올리기 + 책 행 넣기(20:35 조율 2)
- 원고: `own-stories/unit-fit{4,5,6}-passed-20261227.json`(r29 Claude 한 번 통과본 · sha cd0e52f4… · 01494eb3… · cedc2bda…).
- 계획(쓰기 0으로 만든 것 · `build-unit-fit.mts --round play-open-books-r30 --island N --prefix own-unitfitN-`):
  - `r30/isl4/insert.sql` `51d1f2b6dd0c6b140090ab6103a515ebad903541c6cd849080b64ffe6b652a37` · `r30/isl5/insert.sql` `cc45a9ec9e0652d22197e43ff4de63c9d76d4186fa6f0f3a9d6b43687c785b75` · `r30/isl6/insert.sql` `71b37e483d2d749f40dc849889676ff0c58855b63d40219a4bc197a4ce1d22c8` — `library_books` 30행씩 INSERT(source manual · status ready · 발행 아님 · 고정 id · ON CONFLICT DO NOTHING).
  - 쪽 그림 `r30/isl{4,5,6}/uploads.json`(sha 2b0dac19… · 66925ea5… · 8e2391ec…) — Storage `book-reader-assets/own-stories/unit-fitN-*/<webp sha>.webp` 새 객체 687개(1.41+1.86+2.04MB · 같은 그림 재사용 포함) · 내용 해시 주소라 덮기 없음 · `upload-pages.mjs` 가 이미 있는 것은 건너뜀.
- 영향: 새 행 90 · 새 객체 ≤687. 고침·삭제 0. 적용 전 DB 확인: own-unitfit4/5/6 행 0.
- 복구: 행은 `r30/isl{4,5,6}/rollback.sql`(sha 1b45bc31… · 9908de36… · beed7bc1… · **DELETE — 상시 승인 밖, 쓸 때 따로 승인**). 지우지 않고 감추려면 `status` 를 `archived` 로 고친다(행 고치기). 객체는 남겨도 무해(어디서도 안 가리킴).
- **적용 결과(12-27 21:1x)**: `upload-pages.mjs --commit` 섬 4 올림 220·있음 1 · 섬 5 233·23 · 섬 6 234·35 · 실패 0. 책 행 = insert.sql 과 같은 행(`build-unit-fit --rows-out` 의 rows.json)을 supabase-js `upsert(onConflict source,source_id · ignoreDuplicates)`(= ON CONFLICT DO NOTHING)로 넣음 → 30·30·30 넣음. 고침·삭제 0.

### 12-27 30차 ② 섬 4·5·6 이야기 90편 꾸러미(글·질문·미리 만남 · 「소리 대기」)
- 계획 `own-stories/pack-unit-fit-r30.mts` → `r30/unit-fit-pack-plan.json` · **계획 sha `dcf487dc7265abc4f7bfb9fe75fcd8a804faa7f82fe5a438ffcab3f8cc8f5546`**(두 번 돌려 같음) · 90/90 꾸러미 검사 통과.
- 쓰기: `play_book_bundles` 새 행 90(판 1 · draft · 제출·발행 아님 · 제작자 `cc8cf2ed…`) — 이미 꾸러미가 있는 책은 건너뜀. 고침·삭제 0.
- 꾸러미 칸: level 4/5/6 · series `theme:island-N-units`(order = 유닛 번호) · `own_unit {island, unit, unit_no, story_id}` · premeet(가리키기만) · read_aloud 질문 1(Claude 한 번) · `sound.status 'waiting'`(낭독 칸 없음).
- 관문: 90권 모두 개발에서 닫힘(narration.clear_all · question.ai_agree · text_picture · usage) — 소리가 오고 두 번째 AI·쓰임 판정이 붙을 때 연다. 앱에 지금 보이지 않는다.
- 복구: 새 행만 생겼으므로 그 행을 `archived` 로 고치면 감춰진다(행 고치기). 행 지우기는 상시 승인 밖.
- **적용 결과(12-27 21:2x)**: 꾸러미 90행 씀(sha 계획과 같음 · 건너뜀 0 · 삭제 0).

### 12-27 30차 ③ 열린 바다 「낭독만」 58권 → 혼자 읽기 층(게시판 §67 답 ①)
- 계획 `open-books/solo-from-aloud-r30.mts` · **계획 sha `642cd5e452b14e17320fc33acc9271b2ba99c1ab99caf156a988fdd2fada6848`** · 후보 58(열린 바다 쓰임 · 낭독만 막힘) · 통과 58(단계 1 13 · 2 23 · 3 19 · 4 3). 새 판정 없음 — 지금 read_aloud 층(두 AI)·쓰임 두 AI 를 solo_read 로 옮김.
- 쓰기: `play_book_bundles` 책마다 새 revision(draft) 58행 — 앞 revision·sha 가 계획과 같을 때만. 고침·삭제 0(옛 revision 그대로).
- 복구: 새 revision 은 발행 전이면 앱에 안 보인다. 발행 뒤는 `dev-unrelease.mts`. 앞 elements 로 되돌리려면 앞 revision elements 를 새 revision 으로 저장(삭제 없음).
- **적용 결과(12-27 21:4x)**: 새 revision 58행 씀(sha 계획과 같음 · 삭제 0). 개발 발행은 아래 ⑤ 에서.

### 12-27 30차 ④ 열린 바다 1묶음 75권 — 혼자 읽기 층 새로 채움(Claude 한 번 · 20:35 조율 1)
- 계획 `open-books/build-r30.mts --export r30/export`(150권 판정 · 단계 1~4 고르게 고름) · **계획 sha `a535a22b7fcdb5c1f6824c04f75a91a865dc5295781cf03d8a5ffa0ca241bda6`**(두 번 돌려 같음) · 통과 75(단계 1 21 · 2 23 · 3 20 · 4 11) · 떨어짐 75(claude_fail 73 · text_picture 52 · usage 55 · same_title 2 · question.none 9 — 겹침).
- 판정: 쪽 그림 512px 를 모두 본 Claude 한 번(`claude-solo-read-judge-r30`) — 글그림 맞춤·열린 바다 쓰임·질문(인용 그대로)·미리 만남 가리키기. 자동 검사 = 꾸러미 검사 + evalOpenBook solo_read ok.
- 쓰기: `play_book_bundles` 책마다 새 revision(draft) 75행 — 앞 revision·sha 가 계획과 같을 때만. 고침·삭제 0.
- 복구: ③ 과 같음(발행 전이면 안 보임 · 앞 elements 를 새 revision 으로 다시 저장).
- **적용 결과(12-27 21:5x)**: 새 revision 75행 씀(sha 계획과 같음 · 삭제 0).

### 12-27 30차 ⑤ 혼자 읽기 133권 개발 발행(③ 58 + ④ 75 · 게시판 §67 요청 ⑴ · 단계 1→4 차례)
- 계획 `read-aloud-release-r6.mts --only r30/solo-release-ids.txt`(단계 1→4 · 제목 차례) · **계획 sha `50f895cf9ff0b35957fd18e5c5eab78a304e5e61f7eee0d1b848eef936ee3c95`** · 후보 133 · 통과 133(관문 kind solo_read).
- 쓰기: setDevRelease — 꾸러미 133행 elements_sha256 조건 UPDATE(release 'dev' · dev_gates ['solo_read']). 삭제 0.
- 복구: `dev-unrelease.mts --bundle <id>`(계획 sha 확인 뒤 --commit).
- **적용 결과(12-27 22:0x)**: 개발 발행 133(release 'dev' · dev_gates ['solo_read'] · 삭제 0).

### 12-27 30차 ⑥ 열린 바다 2묶음 22권 — 혼자 읽기 층(Claude 한 번) + 개발 발행
- 판정 대상: 단계 4 가 모자라 `r30/export2` 청크 28~33(단계 3 14 · 4 43 · 57권)만 Claude 한 번. 청크 16~27(120권)은 판정하지 않음(claude_none · 다음 차례 몫).
- 계획 `build-r30.mts --export r30/export2` · **계획 sha `6ba22b14518da1e8b6eaadea951c83d65313093f05a72678d1173d56ff860bab`** · 통과 22(단계 3 7 · 4 15) · 이미 혼자 읽기인 책·같은 제목은 뺌(same_title 5).
- 쓰기 ①: `play_book_bundles` 새 revision(draft) 22행(앞 revision·sha 같을 때만). ② 그 22권 setDevRelease(elements_sha256 조건 UPDATE). 삭제 0.
- 복구: 발행 뒤는 `dev-unrelease.mts --bundle <id>` · 앞 elements 는 새 revision 으로 다시 저장.
- 개발 발행 계획 `read-aloud-release-r6.mts --only r30/solo-release-ids-2.txt` sha `ba68c9c5b3aa8204de14f37f7a5b788303cea714a57526e9c17bec23b668ce10` · 22/22 통과.
- **적용 결과(12-27 22:1x)**: 새 revision 22행 · 개발 발행 22(삭제 0). 혼자 읽기 개발 열림 합계 **155**(단계 1 34 · 2 46 · 3 46 · 4 29).
- 적용 결과(12-27 22:1x): 개발 발행 22(삭제 0).

### 12-27 31차 ① 열린 바다 3묶음 82권 — 혼자 읽기 층(Claude 한 번) + 개발 발행(22:10 조율 1)
- 판정: `r30/export2` 청크 16~27(120권 · 단계 1 25 · 2 58 · 3 37)을 쪽 그림을 모두 본 Claude 한 번. 스톡 워터마크 0.
- 계획 `build-r30.mts --export r30/export2` · **계획 sha `e7b53f88a0f2e8c896e2ac4fa052554b2b1a493187124d6a0a0e1582d3c68d39`** · 통과 82(단계 1 17 · 2 41 · 3 24) · 이미 혼자 읽기 22 · 같은 제목 7 은 뺌.
- 쓰기 ①: `play_book_bundles` 새 revision(draft) 82행(앞 revision·sha 같을 때만). ② 그 82권 setDevRelease(elements_sha256 조건 UPDATE). 삭제 0.
- 복구: 발행 뒤는 `dev-unrelease.mts --bundle <id>` · 앞 elements 는 새 revision 으로 다시 저장.
- 개발 발행 계획 `read-aloud-release-r6.mts --only r30/solo-release-ids-3.txt` sha `fbaf7e5166872fe7d737fd1a3a603d20464433004c2d92460063715840b9a86c` · 82/82 통과.
- **적용 결과(12-27 23:xx)**: 새 revision 82 · 개발 발행 82(삭제 0). 혼자 읽기 개발 열림 합계 **237**(단계 1 51 · 2 87 · 3 70 · 4 29).

### 12-27 32차 ① 섬 6 유닛 이야기 한 편 주인공 됨됨이 고침(23:05 조율 3)
- 검토: 섬 4~6 90편을 Claude 한 번(`reviews/r32/persona-review.json` · 지시 `own-stories/_PERSONA_FIT_R32_PROMPT.md`) — 그대로 89 · 고침 1. 섬 6 l29-u2 제안(my hand)은 섬 4·5 판정과 맞춰 받지 않음.
- 고침: `unit-fit6-i6-l30-u5` 쪽 1 「Hello! I am a girl, and I am ten.」→「Hello! I am ten. Here is a girl, and we are friends.」(새 낱말 0 · 검사기 OK · 다시 판정 agree `reviews/r32/persona-judge.json`).
- 계획 `apply-persona-r32.mts --fixes r32/persona-fixes.json --judge r32/persona-judge.json` · **계획 sha `cf462d488ddf4c61c046435a6042f04b72c9dc874f7a24c1a96c3d2f431122e0`**.
- 쓰기: `library_books` 1행 illustrations[0].alt · word_count 98→101 UPDATE · `play_book_bundles` 새 revision(draft · 앞 revision·sha 같을 때만 · 쪽 sha 판정 배열 1에 새 판정 한 줄 덧붙임 · word_count) · 소리 목록 `r30/isl6/narration-requests.json` 쪽 1 줄 2→3. 발행 상태 아님(draft). 삭제 0.
- 복구: 계획 파일의 before(alt · word_count)로 되쓰고 앞 elements 를 새 revision 으로 다시 저장 · 소리 목록은 git 앞 판.

### 12-27 32차 ② 열린 바다 새 책 — 라이브러리에 있으나 Play 꾸러미가 없던 책 37권(23:05 조율 1)
- 까닭: ASB 서버(129.232.178.121)가 연결을 받지 않아(23:4x 세 번 시도 · 시간 초과) 카탈로그 새 들임(import-r32-asb.mts)은 멈춤. 먼저 이미 들인 CC BY 책(권리 판정 기준 그대로 · 카탈로그 license CC BY 4.0/3.0 · 슬레이트 품질 제외 thin_text·age_band_quality·duplicate·replacement 는 뺌) 가운데 꾸러미가 없던 37권(단계 4 후보 12 · 단계 1 후보 25).
- 판정: Claude 한 번(`bundle/_KID_FIT_R32_PROMPT.md`) — 아이 적합 kids 32 · not_kids 5(죽음·잔혹 2 · 글 깨짐 1 · 어른 연극 대본 1 · 어른 성교육 1). 같은 판의 중복(replacement) 2권은 꾸러미에서 뺌.
- ① 아이 적합 표시 `kidfit-apply-r32.mts` · **계획 sha `afba3eb5914fb769d04aea5e5503662657fc6bc8f646e52662ae89d5a5255fb6`** — `library_books` 37행 UPDATE(curation_metadata 에 kid_fit_r32 키 하나 더함 · kids 판정 13권 age_band → 'kids'). 복구: 계획 파일 before 의 age_band 로 되쓰고 kid_fit_r32 키를 무시(키 삭제는 따로 승인).
- ② 꾸러미 `bundle-drain.mts import --dir drain/r32-s1 · r32-s4 --commit` — 검사(checkBundleAgainstBook) 통과 30(단계 1 20 · 4 10) · `play_book_bundles` 새 draft 행 30(꾸러미 있는 책은 건너뜀). 복구: 그 30행은 draft 이므로 화면에 나오지 않음 · 되돌릴 때는 새 revision 으로 비운 꾸러미를 저장하지 않고 쓰임 초안을 막는다(삭제는 따로 승인).
- ③ 쓰임 초안 `usage/draft-missing.mts --ids <30> --commit` — library_seed_catalog.curation_meta 에 play_usage 키 하나(없을 때만). 복구: 키 무시 · 열린 바다 후보에서 빼려면 play_usage 를 고치는 새 값 쓰기.
- **적용 결과(12-27 23:5x)**: ① library_books 37행(age_band 바뀜 13) ② play_book_bundles 새 draft 30행(단계 1 20 · 4 10 · 검사 통과 30/30) ③ play_usage 22행 새로 씀(나머지 8 은 이미 있음). 삭제 0. ASB 는 00:0x 다시 시도에도 시간 초과(바깥 막힘).

### 12-28 32차 ③ 열린 바다 새 꾸러미 24권 — 혼자 읽기 층(Claude 한 번)(23:05 조율 1)
- 판정: `export-r30.mts --only drain/r32-ids.txt`(32차 ② 새 꾸러미 30 중 고를 수 있는 24 · 단계 1 15 · 3 1 · 4 8) — 쪽 그림을 모두 본 Claude 한 번(`reviews/r32/solo-a/chunk-0N.claude.json`). Ennie the elephant 는 판정이 pass 였으나 쪽 5 스톡 워터마크로 리드가 뺌(31차 기준).
- 계획 `build-r30.mts --export <r32 export>` · **계획 sha `b61dbccad8716a1f16ab55c7ee7033438724bb99329cc888110003b09ac9755c`** · 통과 6(단계 1 4 · 4 2) · 같은 제목 1(The Moon and the Cap) 뺌.
- 쓰기 ①: `play_book_bundles` 새 revision(draft) 6행(앞 revision·sha 같을 때만). ② 그 6권 개발 발행(read-aloud-release-r6 --only). 삭제 0.
- 복구: 발행 뒤는 `dev-unrelease.mts --bundle <id>` · 앞 elements 는 새 revision 으로 다시 저장(백업 `reviews/r32/solo-a/backup.json`).
- 개발 발행 계획 `read-aloud-release-r6.mts --only r32/solo-release-ids-a.txt` sha `b91c547c27016cb43db468cda780825056c92c999d1dd56ac56c4da09a6d4eb2` · 6/6 통과.
- **적용 결과(12-28 00:3x)**: 새 revision 6 · 개발 발행 6(삭제 0).

### 12-28 32차 ④ GDL 새 책 65권 들이기(단계 4 = GDL Level 4·5 · 단계 1 = Level 1)(23:05 조율 1)
- 까닭: ASB 서버 시간 초과(00:0x 다시 시도도 실패) · 라이브러리 안 후보를 다 씀. GDL content API(content.digitallibrary.io)는 닿음.
- 권리 기준 그대로: 카탈로그 책별 rights.verdict pass · rights.illustrations_excluded 아님 · 대표 판(work.primary) · 라이브러리 미보유 · 같은 제목 미보유 · 카탈로그 cautions 없음 · 이야기 책(연극·종교·명절·결혼·유령·무거운 주제·중복 판 뺌). 아이 적합·쪽 그림 맞음은 꾸러미 단계 Claude 한 번.
- 선정 `scripts/lcp/sourcing/runs/20261228-play-r32-gdl/drive.mts a|b|c|d` → selection.json sha256: a 8752238f4f14f78e6bf82f8fb0299d47cbdbb3ffc464deee7e85eecee7a48a23 b 0cde732111cff75cc51fb52a618e80f01a625515b05a1d215031380188157ace c 4a834529d993de8c961395f600f2abeba07acede32db58de466b71ce9f33ace5 d d6a1abc1c0a7c9aa8370e8b3b651fb149f0fdf333919fe2c342c1e7d24c51468 
- 쓰기 ①: `request.mjs commit --dir scripts/lcp/sourcing/runs/20261228-play-r32-gdl/<a|b|c|d> --commit` — library_seed_catalog upsert(이미 있음 · 신규 0 예상) · library_books queued 65행 INSERT. ② 책마다 `scripts/lcp/reprocess-book.mjs <id> --commit`(ingest → 분석 · 그림은 book-reader-assets 에 내용 주소로 올림 · 새 책이라 지워질 앞 챕터 없음).
- 복구: 새 행은 queued/ready 이며 Play 꾸러미 전에는 화면에 나오지 않음 · 되돌릴 때는 status 를 archived 로 고침(삭제는 따로 승인).
- **적용 결과(12-28 01:xx)**: library_books queued 65행 INSERT(카탈로그 신규 0). 처리 ready **39**(Level 4 2 · Level 5 1 · Level 1 36). **26권은 GDL 수집기의 책 안 표기 관문(NC·ND·저작권 유보)이 멈춤** — 목록 라이선스는 CC-BY-4.0 이나 책 안 표기가 다름 → 권리 기준대로 들이지 않음(queued 로 남음 · 화면 0 · 정리는 status 바꾸기로 따로). Level 5 는 16 중 15 가 이 관문에 걸림. 삭제 0.

### 12-28 32차 ⑤ GDL·남은 책 43권 아이 적합 판정 + 꾸러미 + 쓰임 초안(23:05 조율 1)
- 대상: `bundle/drain/r32-gdl1`(Level 1 36) · `r32-gdl4`(Level 4·5 3) · `r32-s4b`(Tok Tok) · `r32-s1b`(Egg · Dancing · Come Back, Cat!) — 같은 길(32차 ②): `kidfit-apply-r32.mts` 계획 sha → `bundle-drain import --commit` → `draft-missing --ids`.
- 판정: Claude 한 번 — kids 42 · not_kids 1(Nonkungu And The Imbulu · 괴물을 산 채로 묻는 결말). Egg 는 kids 이나 쓸 낱말이 둘뿐이라 꾸러미 없음.
- ① `kidfit-apply-r32.mts --dirs r32-gdl1,r32-gdl4,r32-s4b,r32-s1b` · **계획 sha `a987304afa7ea155dd91c46ca47f2d8daddccbc9440727fb8707d9bc771693b2`** — library_books 43행 UPDATE(kid_fit_r32 키 하나 · age_band → kids 40). 복구: 계획 파일 `drain/r32-kidfit-plan-b.json` before 의 age_band 로 되쓰기.
- ② `bundle-drain import --dir <그 넷> --commit` — 새 draft 행(꾸러미 있는 책 건너뜀). ③ `draft-missing --ids` — play_usage 키 하나(없을 때만). 복구는 32차 ② 와 같음.
- **적용 결과(12-28 01:xx)**: ① library_books 43행(age_band 바뀜 40) ② play_book_bundles 새 draft 41행(검사 통과 41/41 · gdl1 36 · gdl4 2 · s4b 1 · s1b 2) ③ play_usage 41행. 삭제 0. 열린 바다 단계(openSeaStage) = 단계 1 22 · 2 16 · 3 2 · **4 0** — GDL Level 은 카탈로그에 없어 글 수로 잡힘(Goat 546 · Tok Tok 슬레이트 단계 3).

### 12-28 32차 ⑥ 열린 바다 새 꾸러미 40권 — 혼자 읽기 층(Claude 한 번) + 개발 발행(23:05 조율 1)
- 판정: `export-r30.mts --only drain/r32-ids-b.txt --target 200`(40권 · 단계 1 22 · 2 16 · 3 2) — 쪽 그림 모두 본 Claude 한 번(`reviews/r32/solo-b/`) · 스톡 워터마크 0.
- 계획 `build-r30.mts` · **계획 sha `061daef7cbeff3d6ab4db7ac153077be71ae004e61be430f0ddd03fb066e8eb5`** · 통과 29(단계 1 18 · 2 10 · 3 1) · 같은 제목 1(Come Back, Cat!) 뺌.
- 쓰기 ①: play_book_bundles 새 revision(draft) 29행(앞 revision·sha 같을 때만). ② 그 29권 개발 발행(release-r6 --only r32/solo-release-ids-b.txt). 삭제 0. 복구: `dev-unrelease.mts --bundle <id>` · 백업 `r32/solo-b/backup.json`.
- 개발 발행 계획 `read-aloud-release-r6.mts --only r32/solo-release-ids-b.txt` sha `b2ec94451b370c01b2ca515e28afdea4e6e08003d258c3649dac93ae317fa41a` · 29/29 통과.
- **적용 결과(12-28 02:xx)**: 새 revision 29 · 개발 발행 29(삭제 0). 혼자 읽기 개발 열림 합계 **272**(DB 확인 · 단계 1 73 · 2 97 · 3 71 · 4 31).

### 12-28 35차 ④ 물음 근거가 빈 열린 바다 4권 — 혼자 읽기 물음 고침(07:55 조율 4)
- 까닭: 구현 §79 — When Will Amma Be Back? · The Box · My Big Sister Can See Dragons · A Book for Puchku 는 `solo_read.questions[0].evidence.quote` 가 비어 화면에서 빠진다.
- 물음 `reviews/r35/solo-q-fix-4.json`(콘텐츠 세션 Claude 가 정답·보기 쪽 그림 12장을 열어 보고 씀 · quote 는 정답 쪽 글 그대로 · 160자 이하). The Box 는 정답 쪽(6·8·10)에 글이 없어 물음을 새로(2쪽 과일·채소 상자) · Dragons 는 10쪽 글에 맞춰 물음 말을 고침 · Amma · Puchku 는 quote 만 채움.
- 계획 `solo-q-fix-r35.mts --in reviews/r35/solo-q-fix-4.json --out reviews/r35/solo-q-fix-plan.json` · **계획 sha `ccf96c416752928649249634523830e0706444a70b606f3533c95f99b9148703`** · 4/4 통과(관문 solo_read ok).
- 쓰기: `play_book_bundles` 4행 — 최신 revision elements 그대로 + `solo_read.questions` 와 `question_judges`(새 물음 sha 에 묶은 ai_review 하나)만 바꿈 · `savePlayBundle`(play_book_bundle_save · 앞 revision·sha 같을 때만 · revision+1 · draft) · release dev · dev_gates 그대로. 삭제 0.
- 복구: 백업 `reviews/r35/solo-q-fix-backup.json` 의 앞 elements 를 같은 길(savePlayBundle)로 다시 저장.
- **적용 결과(12-28 08:3x)**: 4행 저장(written 4 · 계획 sha 같음) — revision The Box 5→6 · 나머지 셋 4→5 · draft · release dev 그대로. DB 확인: 네 권 모두 quote 가 정답 쪽 글(illustrations[n].alt) 안에 있음. 백업 `reviews/r35/solo-q-fix-backup.json`. 삭제 0.

### 12-28 36차 ① 섬 4·5 물음 12 고침 — 답이 둘 6 · 그림이 답을 줌 6(08:30 조율 1)
- 까닭: 35차 맞춤 판정(`docs/vocaflow-2.0/PLAY_FIT_CHECK_ISL4-5_R35.json`)의 ambiguous 6 · gives_away 6. 쪽 글·낱말·문형은 그대로, 보기(choices)나 물음 말만 바꿈.
- 물음 `reviews/r36/solo-q-fix-12.json`(sha256 `4c51c62bfa276f11e4693da09c7a11962e10856da20fbfa64e3a23783ae577fd` · Claude 가 이야기마다 모든 쪽 그림을 열어 보고 씀) · 따로 다시 판정 `reviews/r36/q12-rejudge.json`(다른 Claude 한 번 · 보기 그림 36장 · **ok 12/12**).
- 계획 `solo-q-fix-r35.mts --gate-same --in reviews/r36/solo-q-fix-12.json --out reviews/r36/solo-q-fix-plan.json` · **계획 sha `785ef57207c6e55411cbd39a999505a04d8934e238e2f07881cef150372aee78`** · 12/12 통과 — quote 가 정답 쪽 글 안 · 160자 이하. 관문: 섬 이야기 책은 고치기 전에도 `solo_read:usage` 로 같은 사유라 `--gate-same`(고친 뒤 사유가 늘지 않음)으로 봄.
- 쓰기: `play_book_bundles` 12행 — 최신 revision elements 그대로 + `solo_read.questions` 와 `question_judges`(새 물음 sha 의 ai_review 하나)만 · `savePlayBundle`(앞 revision·sha 같을 때만 · revision+1 · draft) · release dev · dev_gates 그대로. 삭제 0.
- 복구: 백업 `reviews/r36/solo-q-fix-backup.json` 의 앞 elements 를 같은 길(savePlayBundle)로 다시 저장.
- **적용 결과(12-28 09:xx)**: 12행 저장(written 12 · 계획 sha 같음) · draft · release dev 그대로. DB 확인: 12권 모두 새 물음(actor claude-content-r36) · quote 가 정답 쪽 글 안 12/12. 백업 `reviews/r36/solo-q-fix-backup.json`. 삭제 0.

### 12-28 36차 ② 섬 6 물음 2 고침 — D3 판정 통과 5편 맞춤 판정의 gives_away 1 · ambiguous 1(08:30 조율 2)
- 까닭: `docs/vocaflow-2.0/PLAY_FIT_CHECK_ISL1-3-6_R36.json` — l28-u2 무지개(p8 전체) · l28-u4 완성된 기차(p5 에도 거의 다 된 기차). 쪽 글 그대로.
- 물음 `reviews/r36/solo-q-fix-i6.json`(sha256 `b468ebe3c38a45b67d94b4300836ef1bba800dd1c07503dd1673be2dd2702a4d`) — l28-u4 → 풀 통(p4) · 따로 다시 판정 `reviews/r36/q5-rejudge.json` ok. l28-u2 → 나무 안이 다시 판정에서 gives_away 라 콘텐츠 세션이 8쪽 그림을 한 장으로 보고 「초록 잎」(p3 · 보기 p3·p7·p8 주인공 장면)으로 바꿈.
- 계획 `solo-q-fix-r35.mts --gate-same --in reviews/r36/solo-q-fix-i6.json --out reviews/r36/solo-q-fix-i6-plan.json` · **계획 sha `e01740985b684a1ac27b732d3685e3ae4025de16c551ffb48b08762b2b5b4502`** · 2/2 통과.
- 쓰기: play_book_bundles 2행(solo_read.questions·question_judges 만 · savePlayBundle · revision+1 · draft · release dev 그대로). read_aloud 층 물음은 그대로(두 AI 일치가 필요한 층). 삭제 0. 복구: 백업 `reviews/r36/solo-q-fix-i6-backup.json` 의 앞 elements 를 같은 길로.
- 섬 3 물음 3(`reviews/r36/read-aloud-q-fix-i3.json` · 다시 판정 ok 3)은 읽어 주기 층이라 서로 다른 AI 둘의 판정(aiAgreed)이 있어야 해 **쓰지 않음** — GPT 쪽 판정을 받은 뒤 같은 길로.
- **적용 결과(12-28 09:xx)**: 2행 저장(written 2 · 계획 sha 같음 · revision 2→3 · draft · release dev). 백업 `reviews/r36/solo-q-fix-i6-backup.json`. 삭제 0.

## 36차 ⑥ 새 책 1권 개발에 열기(그림 온 8권 중 쪽 문제 0) — 2026-12-28 · 콘텐츠 세션

- 대상: own-cast-zig 「Zig and the Paper Boat」(10쪽) 한 권. 나머지 7권(pip·tug·fen·bix·kol·jot·ren)은 쪽 문제·빈 그림(bix p2 · jot p3 0바이트)으로 열지 않음 → D1 게시.
- 쓰기(삭제 없음 · 덮지 않음): ① Storage `book-reader-assets/own-books/own-cast-zig/<sha>.webp` 10개 올림(upsert false) ② `library_books` 1행 넣기(source manual · source_id own-book-own-cast-zig · license Vocaflow original · age_band kids · status ready) ③ `play_book_bundles` 새 묶음(revision 0→1 · draft · solo_read bands open · 물음은 판정 고침 「바람이 종이배를 밀어 준 그림」[2,7,9]/1).
- 개발 공개 안 함: 열린 바다 관문 usage 가 두 AI 합의를 요구 — Claude 하나로는 못 연다(실제 차단).
- 스크립트 `scripts/play/own-books/own-books-open-r36.mts` · 계획 `scripts/play/own-books/r36/open-plan.json` · plan_sha `91a6dd0d3ad240d1f1956836b430fe6192cf9181c29e08ff661fe2c07d2eaba4` · 판정 `r36/art8-judge.json`(claude-own-art8-r36).
- 복구: 행·객체는 그대로 두고(삭제는 승인 밖) 묶음을 개발 공개하지 않으면 아이 화면에 안 나온다. 잘못이면 묶음을 새 revision 으로 고치거나 library_books.status 를 archived 로 바꾼다.
- 결과 1차(09:3x): Storage 10개 올림 · library_books 1행 넣음(3653603d-26e9-404b-bb5e-12c5097d5fcf) · 묶음은 꾸러미 검사 거절(일곱 요소 빠짐) → 저장 안 됨.
- 2차 계획: 일곱 요소(여는 낱말 morning · 낱말 6 · 둘째 물음 「sand」 · 틀 문장 해 보기·우리 집에서·대화 카드)를 넣고 계획 단계에서 검사 통과 확인. 새 plan_sha `2ae4de0f662056e9c145db81340128dbd5f90cf3dccd4d3fb408091634f58ca8`(올림·행은 있으면 건너뜀).
- 결과 2차: 묶음 revision 1 · draft · solo_read bands open · 그림 10 · 개발 공개 없음(DB 확인). 올림 0(이미 있음).

## 37차 ③④ OpenAI 소리 — 개발 Storage 올리기 · 2026-12-28 · 콘텐츠 세션 (사용자 결정 10:47 · PLAY_RUN_ORDER §9)

- 쓰기(삭제 없음 · 덮지 않음): 개발 Storage `play-book-audio/openai/cedar/<clip>.wav` 객체 올림(upsert false). 표(DB 행)는 쓰지 않는다 — 출처는 장부 파일 `scripts/play/sound/r37/ledger.jsonl`(클립마다 openai · gpt-4o-mini-tts · cedar · 만든 날 · 글 sha · 파일 sha).
- 대상 목록 `scripts/play/sound/r37/inventory.json` sha256 `8a595cfacf76f4b9af22dfd15af8378e29ad9482e6151352a9955e474fd3e78c` — 클립 8,653(글 207,014자) · 묶음 차례 c3 → c4 → c5 → c6 → n4 → n5 → n6 → g12 → nb. 받아 적기 통과 클립만 올린다.
- 스크립트 `scripts/play/sound/openai-run-r37.mjs`(+ openai-tts-lib.mjs) · 어림 한도 15달러(넘기 전에 멈춤).
- Gemini·SAPI 음원·앱 경로는 그대로(지우지 않음 · 바꾸지 않음). 연결은 구현 몫. voice-g1.json 은 건드리지 않음. 운영 반영 없음.
- 복구: 객체는 앱이 가리키기 전에는 쓰이지 않는다. 잘못 만든 클립은 같은 이름을 덮지 않고 새 목소리·새 이름으로 다시 만든다(삭제는 승인 밖).
- 목록 고침(12:xx): 지금 앱 Gemini 줄 가운데 섬 3~6 코스 할 일과 같은 글 502줄을 그 섬 코스 묶음으로 옮김(섬 3 클립 +173 · 클립 이름 그대로) → inventory sha256 `2cd128d80e198252404b0e199d7d1d1cc07b54791e36938ad57835a78a318931`.
- 지출 한도 고침(사용자 · 12-28): 합계 15달러 → **하루 100달러**(오늘 만든 클립 어림값으로 셈 · openai-run-r37.mjs --budget 기본 100).

## 37차 18:15 ① — D2 소리 건넴 로컬 폴더(다 쓰면 지울 후보 · 삭제는 승인 대상)
- 자리: `D:/workspace/projects/vocaflow/play-sound-handoff-d2/`(worktrees 밖 · 저장소 밖) · 658 wav + `list.json` · 49,209,752 바이트(약 49.2MB).
- 내용: 이야기 영상 15편(섬 1~3 9 · 섬 4~6 6)의 낭독 108문장 + 뜻 장면 낱말 550 — 모두 개발 Storage `play-book-audio/openai/cedar/` 의 사본(sha256 대조).
- 새 Storage 올림: 섬 4~6 영상 문장 48클립(상시 승인 범위 · 장부 group d2film). 같은 소리 판정 6 더 통과(eye · eye. moon. · 영국 철자 4).
- **지울 후보:** D2 가 영상에 얹고 「다 썼다」를 게시판에 적으면 이 폴더 통째(되돌리기 = 같은 스크립트 `openai-handoff-d2-r37.mjs` 를 다시 돌리면 Storage 에서 다시 받는다). 지우기는 사용자 승인 뒤에만.
- 37차 18:15 ② — 다시 만든 173클립 `openai/cedar/` 올림 · 남은 탈락 24클립의 처음 소리를 듣기용 `openai/cedar-review/` 에 올림(앱이 쓰는 자리 아님 · 상시 승인 범위 · 지우기 없음). 장부 `retry2_r37`.

## 37차 18:15 ④ — 섬 5 「We Can Act!」 꾸러미 미리 만남 낱말 채움(상시 승인 · 삭제 없음)
- 대상: play_book_bundles book_id 732d9172-6e5c-432e-a075-9c859bb464f3(i5-l23-u4) 판 3 → 4. `premeet.words` 에 let(1쪽) · us(1쪽) 더함 — 이야기 파일 premeet 와 같게. 다른 칸 그대로.
- 까닭: 구현 58차 게시판 §92 — 96편 가운데 글 쪽으로 막는 낱말은 이 책의 let 하나.
- 스크립트 `scripts/play/own-stories/premeet-fill-r37.mts`(계획 → --commit). 되돌리기 = 판 3 elements 로 다시 저장.

## 37차 18:15 ③ — 캐릭터 책 둘(lum · vox) 들이기(상시 승인 · 삭제 없음)
- 계획 sha `9eab1069820a36afe1226066867fe0411df7be859be3e50d54d96985a3b570fc` · 스크립트 `scripts/play/own-books/own-books-open-r37.mts` · 계획 `r37/open-plan.json`.
- 쓰기: Storage `book-reader-assets/own-books/<id>/<sha>.webp` 28개(D1 이 낸 webp 그대로 · upsert false) · library_books INSERT 2(manual · own-book-own-cast-lum/vox · play_usage.ai_agreement 두 Claude 판정) · play_book_bundles 새 꾸러미 2(draft · 낭독 narration_v2 cedar · narration_sets clear) · 그다음 setDevRelease 시도(관문이 막으면 쓰지 않음).
- 되돌리기: 꾸러미 release 칸 빼기 · 책 행 status archived(지우기 없음).
- **결과(③):** 계획 sha `e72b3e84d0ab…`(꾸러미 검사로 lum·vox 여는 낱말·대화 카드 고친 뒤). Storage webp 28 올림 · library_books 2(lum `1b8e569a-1795-4400-93e8-f5fbac0b5724` · vox `73aabd9e-db8c-4a27-97dc-c22baeeb0f53`) · 꾸러미 판 1 둘 · **개발 공개 dev**(관문 devGateFor 통과 · sha 754a2d681641 · 970a53b38645). 앞 두 번은 꾸러미 검사가 거절해 꾸러미를 쓰지 않았다(책 행·그림만 먼저 들어감).

## 37차 20:00 ⑤ — 배역 견본 소리 올리기(상시 승인 · 삭제 없음)
- 계획 sha `b315124a38871a8afdfe63b4e6b91a880c955898a83ceb925a7846bd28745237` · 스크립트 `scripts/play/sound/cast/cast-samples.mjs` + `cast.mjs`.
- 쓰기: Storage `play-book-audio/openai/cast-sample/<배역>/<id>.wav`(선생님 10 · 이야기꾼 9×5 · 책 셋 문장 · 책 통째 3) · 견줄 Gemini 앱 소리 복사 `openai/cast-sample/gemini/` · upsert false. DB 쓰기 없음.
- 되돌리기: 쓰는 곳 없음(듣기 견본만) — 두면 된다.
- **결과(20:00 ⑤):** Storage `openai/cast-sample/` 에 견본 131 클립, 책 통째 3, Gemini 복사본을 올림(upsert false · 삭제 없음 · DB 쓰기 없음). 듣기 쪽 https://claude.ai/artifact/PNdYjf5oqSmkKH6587EERp (판정은 db verdicts). 약 0.10달러.

## 37차 21:20 ①② — 배역 소리: 선생님(marin) 섬 1~6 · 섬 1~3 이야기꾼(coral)(상시 승인 · 삭제 없음)
- 계획 sha `698f26553345c0704c0d9b765f99b3a5eec8b601d27b9424bbd64cf750a321fa` · `scripts/play/sound/cast/cast-run.mjs` · 목록 `cast/scope-teacher-tier1.json`(줄 5,090 · 클립 4,242 · 어림 2.65달러).
- 쓰기: Storage `play-book-audio/openai/cast/<voice>/<clip>.wav` 만(upsert false). cedar 클립은 그대로 둔다. DB 쓰기 없음.
- 되돌리기: 지도가 이 클립을 가리키지 않게 하면 된다(앱은 지도로만 꽂는다).
- **결과(21:20 ①②③):** Storage `openai/cast/marin|coral|ballad/` 에 클립 약 4,800 개(upsert false · 삭제 없음 · DB 쓰기 없음). 지도 map-teacher-tier1(5,075) · map-tier3(577). 약 4.3달러.

## 39차 · 2026-12-29 01:40 · 「The Sea and the Snow」 my son → my friend (dev DB, 지우지 않음)
- 계획: library_books 746b9ae3 의 illustrations alt 2곳 · play_book_bundles b7d6e632 의 page_words · narration_v2 문자열 8곳만 바꾼다. 다른 칸 · 다른 책 없음. 「I Am a Bee」는 Mub 그림이 꿀벌로 정해져 고치지 않는다.
- 스크립트 scripts/play/own-stories/word-friends-text-fix-r39.mjs (sha256 앞 16자 b871b426f2484372) · 마른 실행 10곳 확인.
- 되돌리기: r39-text-fix/backup.json 의 앞 값(책 한 줄 · 묶음 elements)을 그대로 다시 쓴다.
- 결과: 적용 10곳(책 2 · 묶음 8) · 다시 마른 실행 0곳 — 남은 my son 없음.

## 40차 ② 친구 한마디 · 등대지기 대사 소리(섬 1~3 · 임시 coral) — 2026-12-29
- 계획: scope-friends.json 76줄(친구 75 · Wen 1) → cast-run --roles tier1 --map friends-tier1. Storage play-book-audio/openai/cast/coral/ 에 새 클립 upsert false(덮어쓰기·삭제 없음). 어림 0.04달러.
- 되돌리기: 지도 map-friends-tier1.json 을 쓰지 않으면 앱에 닿지 않는다. 클립은 남겨 둔다(삭제 없음).
- 결과: 76/76 만듦 · 탈락 0 · 약 0.05달러 · 지도 map-friends-tier1.json ready 76. 섬 4~6 85줄(친구 75 · Lok 2 · Zin 3 · Pem 5)은 판정 뒤.

## 41차 ② 목소리 정함(Codex 권고 · AI 판정) 뒤 소리 — 2026-12-29 16:00
- 계획 1: scope-friends.json 161줄 중 새 85줄(섬 4~5 ash · 섬 6 ballad) → map-friends.json. 어림 0.07달러.
- 계획 2: scope-narr-r41.json 10,276줄 / 9,694클립 — 섬 4~5 낭독 770(ash) · 열린 바다 272권 9,504(sage·verse·echo·shimmer·alloy·cedar) · 잡음 두 문장 다시(verse·cedar) → map-narr-r41.json. 어림 12.6달러(20:00 뒤 누계 약 4.7 → 약 17.4, 친구 책 소리까지 넣으면 20달러를 넘음 — 하루 100달러 안).
- Storage play-book-audio/openai/cast/<voice>/ upsert false · 덮어쓰기 · 삭제 없음. 되돌리기: 지도 파일을 쓰지 않으면 앱에 닿지 않는다.
- 41차 ⑤ 계획: scope-fbook-isl1.json 153줄(섬 1 친구 책 다섯 권 낭독 123 · 문항 30, coral) → map-fbook-isl1.json · Storage 올림만(upsert false · 삭제 없음) · 어림 0.2달러 · 되돌림 = 맵 파일 안 씀. ② 일이 끝난 뒤 돈다.
- 41차 결과(친구 · 섬 1 책): friends 85 만듦 → 160/161 준비(1 탈락) · fbook-isl1 152/153 준비(「I am Dov.」 이름 받아쓰기 탈락 — 다음에 다시) · 약 0.17달러 · 삭제 없음. 낭독 9,694 는 도는 중.
- 42차 ③ 했다: scope-fbook-isl2~6.json(섬 2·3 coral · 4·5 ash · 6 ballad) → map-fbook-isl2~6 · Storage play-book-audio 올림만(upsert false · 삭제 없음) · 어림 1달러 · 되돌림 = 맵 안 씀.
- 42차 ① 결과(했다): narr-r41 9,307/10,276 줄 준비(섬 4~5 낭독 · 열린 바다 272권 · 잡음 두 문장) · 969 탈락(받아쓰기 대조 실패 — 다음에 글·말투 손봄) · 이 판 약 19.9달러. fbook-isl2~6 준비 130·147·173·156·152(탈락 1·0·9·10·2) · 약 0.7달러. Storage play-book-audio 올림만 · 삭제 없음.
- 43차 ② 계획(했다로 적음): scope-retry-r43.json(탈락 993 − 세 번 탈락 30) 다시 → map-retry-r43 · Storage 올림만 · 삭제 없음 · 어림 2~3달러.
- 43차 ⑤⑥ 했다: scope-goods-r43(198) · scope-habits-r43(30) → map-goods-r43 · map-habits-r43 · Storage 올림만 · 삭제 없음 · 어림 0.2달러.
- 43차 결과(했다): 탈락 다시 918클립 → 128 살림 · 835 남음(세 번 이상 탈락 → fails-r43-after.json strikes · 다시 만들지 않음) · 3.47달러. 굿즈 194/198 · 버릇 30/30 · 친구 책 섬 3~6 고친 글 다시 32클립 · 약 0.1달러. 삭제 없음.
- 44차 ① 했다: 탈락 표본 120 다시 만들어 음원을 D:/workspace/projects/vocaflow/play-sound-fails/ 에 남김(저장소 밖) · 통과분만 Storage · 어림 0.5달러.
- 44차 ① 이름 24줄 읽는 법(name-readings-r44.json)으로 다시 → map-names-r44 · 어림 0.05달러.
- 44차 ③ 했다: scope-fbook2-isl1~6(368줄) → map-fbook2-isl1~6 · Storage 올림만 · 어림 0.3달러.
- 44차 결과(했다): 표본 120(탈락 음원 109 · 이번 통과 11 → play-sound-fails/ · index.json) · 이름 24줄 중 13 살림(Nhây 11 남음) · 둘째 책 30권 소리 361/368(섬 1 탈락 2) · 버릇 후보 30/30 · 약 0.7달러 · 삭제 없음. 다시 만들기는 REPORT-sound-3 까지 멈춤.
