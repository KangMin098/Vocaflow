# 이끎 꾸러미 파이프라인 — 진행 기록

지시문: `CLAUDE_CODE_PLAY_GUIDE_PACK_INSTRUCTION.md` · 정본 설계: `PLAY_GUIDE_PACK_CURATION_DESIGN.md`.

## 물결 1 — 실사 (2026-12-14, 완료)

| 갈래 | 결과 |
| --- | --- |
| R1 꾸러미 | `PlayBookBundleElements`(book-bundle.ts)에 선택 키 `guide?` 추가. `bundleSha256` 은 elements 전체 정렬 해시 → `bundleTemplate` 에 guide 를 넣지 않아야 손대지 않은 옛 꾸러미 해시가 그대로다. 편집기 `PlayBookBundleEditor.tsx` 는 탭 없는 한 폼 → 「8. 이끎 꾸러미」 fieldset 으로 붙인다. 도움말은 `lib/admin/help/play-curation.ts`(books 탭). guardian 계약이 둘로 갈린다(motto.ts 에 answerEn 없음, kids contracts.ts 에 있음) — 둘 다 건드리지 않고 보기용 대응만 둔다. |
| R2 초안 생성 | 저장소 관례는 에이전트 드레인(export → chunk → `.out.json` → import). 본보기 `scripts/textbook/explain-drain-*.mjs`, 프롬프트는 `_PROMPT.md`(bank-review). 허용 목록 입력 조립 함수는 저장소에 없음 → 이번이 첫 사례. 드레인은 호출당 비용 기록 없음. |
| R3 검수 | 기존 분리 관문: story-review.ts(파일, receiptHash 결속), `play_book_bundle_review` RPC(`created_by<>p_actor`, 행 하나 검수·이력 없음). **guide 안의 reviews 는 꾸러미 저장 RPC 로 제작자가 위조 가능**하고 저장마다 revision 이 올라 검수가 무효가 된다 → 검수 기록은 서버 API 만 쓰게 하고 revision 결속(`GuideReview.revision`)으로 판정. 위조 차단을 DB 수준으로 하려면 `review_log` 열(ALTER) 필요 — 승인 ① 대상, 물결 2 L3 에서 판단. 수업안 유사도 검사는 코드 없음(설계 문서만). |
| R4 음성 | `scripts/kids/voice/gemini-tts.mjs` + `cast.json` + 색인 `voice-g1.json`. 받아 적기 검증·길이 검사·재시도 있음. **원본 SAPI 파일 없는 클립은 조용히 건너뜀**(`inventory()`) → 책 대사용 새 원천 플래그 필요. 비용 정보 저장소에 없음(실측 필요). `--dry` 는 키 로드 전 종료. |
| R5 신호·시범 | 카탈로그 `curation_meta.storyweaver_teacher` 289행, 책 `curation_metadata.teacher_guide` 20권(reference_only). **`storyweaver_stem` 색인 0** — STEM 지시문 물결 2 미착수. STEM 신호는 `play_slate.types`(STEM·stem_math·counting) 로 대신. `play_book_bundles` 1행(The Race). |

### 시범 6권 후보(R5, 모두 published · CC BY 4.0 · 본문 적재 · teacher_guide 없음)

| 등급 | id | 제목 | 원천 | 낱말 |
| --- | --- | --- | --- | --- |
| B | 370bacbe-e4b2-4ba4-8bf7-844ca0b72a94 | Cube Cat, Cone Cat | lets_read | 102 |
| B | 9cd66f38-bb3b-4020-b298-19995ceffb0d | Can We Count Our Cats? | african_storybook | 128 |
| B | 5139e2e2-c6b4-4c13-9faf-c56d893f7acb | How Do You Sleep? | lets_read | 114 |
| B | 8eac6478-452e-48ab-8373-567159745c22 | How Do You Eat? | book_dash | 172 |
| B | 5a487be3-9e43-4535-9898-d63e8ad68a01 | How Many? | storyweaver | 104 |
| A | d2955483-4c51-4176-89bd-f1f1feaae2d8 | Let's Count Legs | lets_read | 36 |

쪽·그림 수는 A1 에서 확인한다.

## 물결 2 — 뼈대

- **L0 공용 계약 완료**: `apps/web/src/lib/play-factory/guide-pack.ts` — 타입, `GUIDE_DEFAULTS`(출발값 한 곳), `guideReadiness`(세 판 판정), `guidePublishGate`(§7), `canReview`·`reviewSeparation`(계정 분리), `linkHazards`, `bannedPhrases`, `guardianToGuideView`, 되먹임 계약 `GuideFeedbackAggregate`·`feedbackStatus`. `book-bundle.ts` 에 `guide?` 와 형식 검사. 테스트 15/15.
- L1~L8: 진행 예정.

## 출발값과 실측의 어긋남

(아직 없음)

## 남은 것

- STEM 지시문(쓰임 판정·이야기 낱말·STEM 색인) 미착수 — 시범 6권은 권리·쓰임·낱말을 최소한으로 채운다.
- 음성 비용 단가 미확인. 승인 ② 전 생성 호출 없음.

## 2판 — 고리로 묶기, 섬 1~3 정식화 (2026-12-15)

지시문: `CLAUDE_CODE_PLAY_GUIDE_PACK_V2_INSTRUCTION.md`.

| 갈래 | 결과 |
| --- | --- |
| C1·C2 계약·관문 | `GuideLoop`·`LOOP_RULES`·`PageNotes`·`checkAnswerAgainstNotes`. 고리 필수, 순간별 자유 질문 금지, 섬 미달·잇기 꼴·주석 미확정/불일치 차단, 근거=첫 쪽 경고 |
| C3·C4 초안·틀 | 고리 유형 6 × 세 순간 틀, `classifyLoop`, 미확정 주석 초안, `englishOutsideIsland` |
| C5 편집기 | 고리 편집기, 쪽 주석 편집기(서버가 확정자·시각 기록, 수정 시 확정 해제), 확인 활동 미리보기 8종 |
| C6·C7 | `loop-classify.ts`, 큐레이션 목록 고리 열·필터, 고리 유형별 재고, 되먹임 계약에 어림≠확인·한 번에 맞힘 |

### 실측

- **은행 그림책 241권 유형 판정 드라이런(초안, 값 미기록)**: 찾기·세기(섬 1) 46 · 모으기·잇기(섬 2) 10 · 견주기·차례(섬 3) 71 · 까닭 2 · 판정 보류 112. 섬 2 재고가 가장 모자란다. 견주기 71은 흔한 낱말(big·first) 탓일 수 있어 사람 확정으로 일치율을 재야 한다(미측정).
- **유형 판정 초안 vs 시범 권고**: 6권 중 4권 일치(세기 3·Cube Cat), 2권 보류(Sleep·Eat — 되풀이 문장 틀뿐).
- **쪽 주석 시간(에이전트 추정, 사람 실측 아님)**: 세기 2~3분, 모으기·견주기 5~7분.
- **「세 순간이 같은 것을 묻는가」**: 1판 1권 점검에서 불일치(Sleep). 2판 6권 모두 일치, Sleep 은 약함(같은 무리만 있어 고를 것이 없음 → 고침 중).
- **섬 낱말 검사**: 2판 초안 6권 모두 범위 밖 낱말 있음(let's·count·find·draw 등 지시형 낱말, cone·tongue 같은 책 낱말). 이야기 낱말 관문 부재 → 임시 규칙(책 본문 낱말은 경고, 책 밖 낱말은 차단)으로 고침 중.

### 출발값과 실측의 어긋남

- 쪽 주석 좌표: 계약 0~1 로 시작했으나 기존 `hotspots` 는 0~100 퍼센트 → 0~100 으로 통일(지시문 C1 「같은 좌표계」).
- 「영어 한 문장 6낱말 안팎」은 지켰지만 섬 1~3 낱말 범위가 더 강한 제약이다 — 지시형 문장을 쓸 수 없어 질문·답 꼴로만 쓴다.

### 독립 검토(만든 갈래가 아닌 에이전트, 2026-12-15) → 조치

| 항목 | 판정 | 조치 |
| --- | --- | --- |
| V2-1 세 순간이 다른 것을 묻는 꾸러미 | 실패(통과됨) | `loopCoherence` 추가 — 열기 영어=고리 질문, 짚기 핵심 낱말·근거 쪽, 정답∈보기, 모으기 보기=주석 이름, 1판 질문 잔존 차단(커밋 56627ce11) |
| V2-2 주석 미확정·불일치 | 통과(작은 틈) | count≠표시 수 차단 |
| V2-3 섬 낱말 밖 영어 | 부분 실패 | misconception.childEn 도 검사 |
| V1-5 잇기 안전·금지 문구 | 부분 실패 | 위험 낱말 확대, 도움말·돌려줄 말까지, C 등급에도 적용, 금지 문구 확대 |
| V1-2 제작≠검수 | 통과(틈) | 세탁 차단 — 내용을 고친 모든 계정을 `editors` 에 서버가 쌓고, 그중 누구도 검수 불가(`guideAuthors`) |
| V2-4 근거 쪽 눈 대조 | 6권 수·자리 모두 일치 | — |

시범 6권은 새 검사를 모두 통과한다(`guide-pilots.test.ts`).

### 개발 DB 저장

- 저장 RPC 는 `age_band='kids'` 책만 받는다. 시범 6권 중 아이 검수를 받은 책은 **How Many? 하나** → 저장(bundle `b0290d59…`, revision 1, draft, 해시 일치). 나머지 5권은 아이 검수 판정 전이라 저장하지 않았다(판정을 대신 채우지 않음).
- 주석 확정·검수·관문 길의 브라우저 확인은 아직 — 검수에 계정 3개(제작·영어·말투)가 필요하나 개발 계정은 2개.

### 자동 검수 길 (AI, 2026-12-15)

- 사용자 지시 「자동으로 검수·테스트」. AI 확정·검수는 `confirmed_kind:'ai_review'`·`reviewer_kind:'ai_review'`+`ai_model` 로 기록하고 **사람 확정·검수로 세지 않는다**(관문 `page_notes.ai_confirmed_only`, `review.*`).
- 시범 6권 전부: AI 주석 확정 → AI 영어·말투·(사실) 검수 → 관문. 남은 사유는 사람 주석 확정·사람 검수·음성뿐이고 그 밖의 결함 사유는 0 (`guide-pilots.test.ts`, 6/6).
- 발행까지 남은 것: 사람 주석 확정 1회·사람 검수(계정 분리)·음성(승인 ②).

### 자동 진행 20단계 (2026-12-15)

- 관문 틈: 제작자 없음·쪽 수 미상 차단, 끈·줄은 「목」 도움말 필수, 어간 꼼수(ises) 차단, 초안 주제는 40자 꼬리표만, 위험 낱말 「불」 오탐(이불·불편) 수정 — 마지막은 자동 검수가 2차 초안에서 잡아낸 규칙 결함.
- 화면: 주석 편집기·검수 패널에 AI 확정/AI 검수 표시, 파이프라인 판은 주석 미확정·AI 확정만을 「사람 쪽 주석 확정 대기」(7단계)로 둔다. 도움말 갱신.
- **2차 초안 6권**(`scripts/play/guide/pilot2`, 주석 미확정): 섬 2 모으기 4(Gappu Can't Dance·Ammachi's Amazing Machines·The Mango Tree·Angry Akku) · 섬 3 견주기 2(Sleepy Mr Sloth·Hugs in the City). 12권 모두 자동 검수 길에서 사람·음성 단계만 남음.
  - 후보 풀: 발행·kids·CC BY·쪽 그림·꾸러미 없음 조건에 23권뿐 — 아이 검수(kids) 판정이 재고의 병목이다.
  - 검수 때 볼 것: Gappu 는 본문(왼손·오른손)과 그림 기준(손 모양)이 어긋남, Hugs 는 본문에 long/short 가 그대로 나와 쉬움.
- **play_loop 초안 기록**: 은행 판정 129권(판정 보류 112권 제외)에 `curation_metadata.play_loop`(status draft) — 확정된 값은 덮지 않음.
- **유형 판정 초안 일치(AI 판정 기준, 사람 확정 아님)**: 1차 6권 중 4 일치, 2차는 판정이 있는 4권 중 1 일치(Hugs) — 모으기를 세기·견주기로 오판하는 경향. 합 5/10. 사람 확정 일치율은 미측정.
- 음성 줄 목록(`book-guide-lines.json`) 12권 72클립(영어 774자·핍 786자)로 갱신 — 생성 안 함(승인 ②).

### AI 역할 검수·저장·음성 (2026-12-15)

- **역할 배정(사용자 지시 「사람 검수는 Claude·Codex 에 역할 부여」)**: 영어·사실 = Codex(`ai:codex:english`·`ai:codex:fact`), 말투·안전 = 제작에 참여하지 않은 별도 Claude 에이전트(`ai:claude-subagent:tone_safety`), 쪽 주석 = AI 확정(`confirmed_kind: ai_review`). 모두 `reviewer_kind: ai_review`·`ai_model` 로 기록 — 관문은 사람 검수로 세지 않는다.
- **1차 결과**: Codex 12권 중 11 승인 — Cube Cat 「Cone and pyramid are the same.」(같은 모양이라는 사실 오류). 말투·안전 11 승인 — Cube Cat 집 활동의 「연필 끝」 예시(날카로운 물건).
- **조치 4권**: Cube Cat 문장 → 「have the same point」·안전한 물건만 · 고양이·물고기 세기 「몇 개→몇 마리」(집 물건 대답은 「몇 개」 유지) · Legs 집 활동 팁 교체. 재검수에서 Codex 가 Legs 의 「책 전체가 동물 다리 세기다」(근거 없음)를 다시 짚어 삭제 → 재검수 승인.
- **최종**: 12권 영어·사실·말투안전 모두 AI 승인, 개발 DB revision 2(draft) 저장·해시 일치. 남은 관문: `ready.page_notes.ai_confirmed_only`·`review.*`(사람)·음성.
- **음성**: cast guide 소스 승인 기록 후 생성 — 48/72 클립 완료. 24클립 미생성 = Gemini API 사용량 한도(HTTP 429) 21 + 문장 바뀐 3클립 삭제. 한도 회복 후 `--only "$(cat <scratch>/voice-missing.txt)"` 로 재실행. 색인 `voice-g1.json` 은 다른 작업 변경과 섞여 있어 아직 커밋하지 않음.
