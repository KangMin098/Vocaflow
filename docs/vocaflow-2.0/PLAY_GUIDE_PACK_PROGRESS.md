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
