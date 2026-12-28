# r23 섬 3 낱말 관문 — Gemini 빠진 50어 판정 · 계획 다시 짜기 (적용 안 함)

- 사용자 23차-3. **DB 쓰기 없음 · 계획 + sha 만.** 판정은 `ai_review`(사람 검수 아님).
- 기준: `../../r21/isl3dict/RUBRIC.md`. r21 청크 파일은 임시 폴더와 함께 지워져, 프롬프트는 RUBRIC 전문 + 낱말·앱 뜻(`phonics-island.ts` TABLE)·사전 뜻(`shared_dictionary.meaning_ko`)으로 다시 짰다. Claude 판정은 프롬프트에 넣지 않았다.

## Gemini 모델

| 범위 | 요청 모델 | 응답 modelVersion |
|---|---|---|
| r21 199어(gemini.json) | gemini-pro-latest | gemini-3.1-pro-preview |
| r23 50어(gemini-50.json · 2회 호출) | gemini-3.5-flash | gemini-3.6-flash (두 호출 모두) |

429 없음 · 남은 낱말 0. 독립성 축은 Claude 대 Gemini.

## 수(섬 3 코스 249어)

| | r21 | r23 |
|---|---|---|
| 둘 다 OK | 185 | **235** (+50) |
| 보류 | 14 | 14 (그대로) |
| Gemini 없음 | 50 | 0 |

새 50어는 Gemini 50/50 yes/yes, Claude 도 50/50 yes/yes. 눈여겨볼 낱말: `knife`(앱 뜻 칼 — 부엌 도구로 둘 다 yes), `hate`·`hunt`(RUBRIC상 감정어·동화 사냥은 yes), `kind`(앱 뜻 「친절한」, 사전 첫 뜻은 「종류」).
자주 쓰는 낱말(isl3_frequent, `20261225150100`)은 이 작업 범위 밖이라 그대로다(그쪽도 Gemini 50 없음).

## 마이그레이션(r21 판을 대신함)

| 파일 | sha256 |
|---|---|
| `20261225150000_play_phonics_island_words.sql` | `188ff54b21e9069058243e46b89b04a6f1bc824f176779af57750e70bbbf72ba` |
| `_rollback_20261225150000_play_phonics_island_words.sql` | `d18256795ad0d03e914a442ef216994a50e0567cc5bf68360ca53cea08fd811f` |

- 대신하는 r21 판: sha `38c8b2e1…`(185어 · 적용 안 됨). 둘 중 r23 판만 적용한다. 같은 마이그레이션 번호라 하나가 들어가면 다른 하나는 앞 검사에서 멈춘다.
- 영향(235어): `dictionary_kid_core` 층 2→0 **193**(+39) · kid_core 새 행 넣기 **42**(+11: gray·hate·hike·history·honest·introduce·knife·marathon·mathematics·north·oil) · `shared_dictionary.kid_safe` NULL→true **101**(+17) · 이미 true 134 · false 0.
- 적용 전 실측(2026-12-25 SELECT 전용, MCP): 235 모두 있음(보관 아님) · lv2 목록 193 모두 층 2 · ins 42 kid_core 행 0 · kid_safe NULL 101 · false 0 · `play_phonics_island` evidence 0. 수가 다르면 SQL 이 멈춘다.
- evidence 의 reviewers: `claude-opus-5-5` · `gemini-pro-latest` · `gemini-3.5-flash`.

## ⚠ 복구 SQL 에 DELETE 가 있다

`_rollback_…` 은 넣은 kid_core 행 **42개를 DELETE** 한다(source `play_curriculum` · migration `20261225150000` 표시가 있는 행만). 데이터 삭제라 **별도 명시 승인** 후에만 실행한다. 되돌리면 섬 3 관문이 다시 막힌다.

## 파일

- `gemini-50.json` — Gemini 판정 50 · 호출별 modelVersion
- `agreement-r23.json` — 249어 합의(r21 + r23) · 보류 14
- `plan-summary-r23.json` — 수 · sha · DB 실측
