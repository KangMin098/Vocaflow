# 독립 검수 요청 — 섬 3(파닉스 섬) 준비 상태 (보내지 않은 초안)

- 요청자(제작 쪽): Claude 세션(claude-opus-5-5). **검수자는 제작에 참여하지 않은 Codex** — 같은 세션·이름만 바꾼 자기 검수 금지. 결과는 `ai_review`로 적는다(human_review 아님).
- 성격: 읽기 전용 준비 점검. 이 요청은 DB 쓰기·음성 생성·대기열 넣기를 승인하지 않는다. 그런 일은 각각 SQL 전문+SHA / 요청 범위 sha 를 사용자에게 따로 승인받는다.
- 만든 날: 2026-12-25 · 근거 실행: 이 폴더의 스크립트(재현 방법 맨 아래).

## 1. 범위

| 항목 | 값 |
|---|---|
| worktree · 브랜치 | `D:/workspace/Vocaflow-play-method-admin` · `feat/play-method-admin` |
| HEAD | `7c4a4590ec8e6b3ec9376e9d265dc7d19fbdda36` (섬 3 생성기 파일은 커밋 `43d0b085…` 이후 바뀌지 않음, 미커밋 변경 없음) |
| 생성기 | `apps/web/src/lib/play-content/phonics-island.ts` sha256 `cbd899a95c6fa00e22802f17388548a0e07c662d4163976f53bf0fbeda875d03` |
| 계획 데이터 | `apps/web/src/lib/play-content/curriculum-plan.ts` sha256 `555039a5d14eb21ab81aec4149487dfae5432152b330b6a49778becb0e5e94ae` |
| 활동 틀 | `apps/web/src/lib/play-content/letter-frames.ts` `eefeaf2c…cb3d8a` · `apps/web/src/lib/play-factory/model.ts` `90124667…453aad` |
| 꾸러미 | `buildPhonicsIsland()` → 30 유닛 · 150 코스 · 30 퀴즈 · 새 낱말 251 · 꾸러미 전체 낱말 290(섬 1·2 낱말 39 포함) |
| 음성 목록 | `phonicsIslandAudioManifest()` → 클립 567 |
| 음성 목소리 | `D:/workspace/Vocaflow-main-serving/scripts/kids/voice/cast.json` revision `voice-g1` · 모델 `gemini-3.8-flash-tts` |
| 검수 테스트 | `apps/web/src/lib/play-content/__tests__/phonics-island.test.ts` |

**알려진 범위 변동(검수자가 판단할 것)**: 보완 10.1-2(`D:/workspace/Vocaflow-main-serving/docs/vocaflow-2.0/PLAY_METHOD_ALIGNMENT_DESIGN.md:294`)는 「섬 3 꾸러미를 만들 때 자주 쓰는 낱말 100(유닛 25 × 넷)을 함께 넣는다」고 한다. 지금 생성기에는 그 낱말이 없다(sightWords 0). 그 낱말을 넣으면 꾸러미·음성 목록·두 sha가 모두 바뀐다. → 음성을 만들기 전에 이 순서를 정해야 한다.

## 2. sha 값

| 이름 | sha256 | 무엇을 해시하나 |
|---|---|---|
| scope_sha_clips | `d03dcf9022cccfdb41b7516fd7d641b973c969680db629ea8f6a69a039f5d2f4` | `JSON.stringify(clips.map(c => [c.id, c.path, c.lang, c.role, c.text]).sort(id 오름차순))` — 목소리 가정 없음. 파일 `isl3-audio-canonical-clips.json`의 바이트 sha와 같음 |
| scope_sha_segments | `7676cc4bce1879ef9e33290f40484accd0acd94c66b834e7634f5f33ca091383` | `JSON.stringify(segs.map(s => [s.id, s.text, s.voice, s.kind]).sort(id 오름차순))` — 목소리·종류는 아래 3의 대응(voice-g1 관례). 파일 `isl3-audio-canonical-segments.json`과 같음 |
| 사전 행(읽기 결과) | `b060aa212f849d40cf9ceaaed355f892ec037adf410298a5e75be3c3354def73` | `isl3-dict-rows.txt`(2026-12-25 SELECT) |
| 사전 판정 | `fb3e293f2fd7cdab066c9cd844d59b3d5d3276b6959794c3e642a10e80a90fef` | `isl3-dict-criteria.json` |

## 3. 음성 범위와 요청 수

클립 567 = 낱말 251(en, `words/<w>.wav`) · 퀴즈 150(en, `check-<unit>-<n>.wav`, 글 = 정답 낱말) · 책 쪽 133(en, `pair-<a>-<b>.wav`, 「a. b.」) · 문장 29(en, `sent-<w>.wav`, Look at the _. / I can _. / It is _.) · 안내 4(ko: word-change · spell-pick · sentence-picture · word-sort).

조각 대응(가정 — 검수 대상): 낱말 = model 목소리 Sulafat + `content_styles.word` · 퀴즈 = quiz 목소리 Achird(학습 목소리와 달라야 한다는 기존 계약) + `content_styles.word` · 책 쪽·문장 = Sulafat + `content_styles.course_sentence` · 안내 = pip Leda(ko).

요청 수(main-serving `scripts/kids/voice/queue/assemble.mjs`의 `assemble()`를 그대로 불러 셈 · 설정 낱말 25/요청 · 문장 14/요청 · 3분/요청 · 목소리 둘까지):

| | 낱말 Sulafat | 퀴즈 Achird | 책·문장 Sulafat | 합 | 예상 초 |
|---|---|---|---|---|---|
| 재사용 전 | 11 | 6 | 12 | **29** | 1,381 |
| 장부·대기열 재사용 뒤 | 4 | 5 | 12 | **21** | 937 |

- 재사용(읽기만 대조): 장부(ledger.json)에 같은 열쇠(글+목소리+말투+모델) 142 · 대기열에 14 · 목록 안 중복 37(같은 정답 낱말 퀴즈) → 새로 만들 조각 370.
- **한국어 안내 4는 대기열이 막는다**(`targets.mjs` `blockedReason` → `korean_voice_blocked`). 섬 2는 이 4종이 없었고 섬 2 전체는 로컬 SAPI(`scripts/kids/letter-island/generate-letter-island-audio.ps1`)로 만들었다. 섬 3 안내 4의 길이 따로 정해져야 한다.
- 낱말 무리 하루 상한 `word_daily_max` 6 → 낱말·퀴즈 요청 9(재사용 뒤)는 최소 이틀.
- 재사용 142는 `/kids/media/voice-g1/word/<w>.wav`에 있는 소리다. 섬 3 경로(`/kids/media/phonics-island/words/<w>.wav`)로 잇는 방법(복사·경로 바꿈)은 아직 없다.

## 4. 사전 — 지금 기준과 실패 수

지금 기준(섬 2 발행 관문): `dictionary_kid_core.kid_v_level = 0` **그리고** `shared_dictionary.kid_safe = true`, 꾸러미 안 모든 `word` 키에 대해. 자리: `scripts/kids/letter-island/build-release.cjs:92`(publish.sql) · `apps/web/src/lib/play-factory/model.ts:28` `gatePlayWords` · `apps/web/src/lib/play-factory/server.ts:53` `safeGate`.

섬 3 새 낱말 251: **통과 2(play · thank) · 실패 249**.

| 실패 까닭(겹침 없는 조합) | 수 |
|---|---|
| kid_core 층 2만 (kid_safe true) | 125 |
| kid_core 층 2 + kid_safe NULL | 74 |
| kid_core 없음 + kid_safe NULL | 36 |
| kid_core 없음 (kid_safe true) | 14 |

까닭별(겹침 있음): 층 2 199 · kid_core 없음 50 · kid_safe NULL 110 · kid_safe false 0 · 사전 없음 0 · archived 0 · DB 뜻/예문 빈 칸 0. 꾸러미 안 섬 1·2 낱말 39는 모두 통과. 목록: `isl3-dict-criteria.json`.

섬 2 선례: `supabase/migrations/20261213150000_play_letter_island_words.sql` — 꾸러미 낱말 228을 kid_core 층 0으로 올림(없음 154 → 넣음 `play_curriculum`, 층 2 hand_picked 18 → 0, evidence `play_letter_island{migration, prev_kid_v_level}`) · kid_safe NULL 112 → true(구체 명사·기본 뜻 판정). 섬 3에서 같은 방식이면 층 2→0 199 · 넣기 50 · kid_safe NULL→true 110(판정 뒤).

## 5. 섬 3 기준 — 제안(확정 아님)

한 낱말이 섬 3에 쓰이려면:

1. **사전 관문(섬 1·2와 같음)**: shared_dictionary 행이 있고 archived 아님 · `kid_safe = true` · `dictionary_kid_core.kid_v_level = 0`. 관문 코드는 그대로 두고, 섬 2처럼 승인된 마이그레이션으로 251을 올린다(evidence `play_phonics_island`, 이전 층 기록). 관문을 「층 ≤ 2」로 넓히는 대안은 공용 관문 코드와 발행 SQL을 바꾸므로 권하지 않는다.
2. **kid_safe 판정**: NULL 110은 AI 두 명(제작과 다른 검수자 포함)이 「아이에게 맞는 기본 뜻 · 그림으로 보일 수 있음」을 판정한 것만 true. 그림으로 보이기 어려운 낱말(TABLE 품사 x 118 — mathematics · congratulate · compute · history 등)은 「그림 없이 소리·글자로만 쓰는 낱말」로 따로 표시할지 정한다.
3. **뜻**: `phonics-island.ts` TABLE의 짧은 뜻이 비어 있지 않다(이미 251/251, 테스트). DB `meaning_ko`는 관문이 아니다.
4. **그림**: 4×4 시트 칸 + `pics/<w>.webp`, 섬 1·2와 같은 납작한 그림체(사용자 결정), Claude+Codex 두 판정 통과. 지금 앱 매체 0/251(받은 35는 papercut 경로라 앱 경로에 없음 · 보류 5).
5. **소리**: `words/<w>.wav` 파일 > 1000바이트, 받아 적기 통과(섬 2 `letter-island-audio.test.ts`와 같은 검사). 지금 0/251.
6. **예문**: 품사 n·v·a 133에만 문장 틀. 쓰이는 29에 `sent-<w>.wav`.
7. **레벨**: 사전 v_level은 관문으로 쓰지 않는다(bath·flower가 4 — 아이 기준과 안 맞음). 섬 3 순서는 계획(레벨 11~15)을 따른다.

## 6. 검수자가 볼 것

1. 생성기가 결정적인가(같은 HEAD에서 두 sha를 다시 셈해 같은가).
2. 음성 목록 567이 꾸러미가 부르는 섬 3 `.wav`와 정확히 같은가(빠진 것·남는 것 없음), 원고가 화면 글과 같은가(퀴즈 = 정답 낱말, 책 쪽 = 두 낱말, 문장 = 틀).
3. 3의 조각 대응(퀴즈 목소리 ≠ 학습 목소리, 말투)이 기존 계약과 맞는가.
4. 요청 수 셈이 대기열 규칙(25·14·3분·목소리 둘·하루 낱말 6)과 맞는가, 재사용 142의 열쇠가 정말 같은 소리인가.
5. 사전 실패 수(249)와 까닭 셈이 DB와 맞는가(SELECT만).
6. 5의 제안이 섬 1·2 기준과 어긋나는 곳이 있는가, 빠진 조건이 있는가.
7. 순서: 자주 쓰는 낱말 100을 넣기 전에 음성을 만들면 다시 일하게 되는가.

## 7. 받을 답(예/아니오 + 까닭)

- Q1 두 sha를 재현했나? (값)
- Q2 음성 범위 567이 맞나? 고칠 클립은?
- Q3 요청 수 29/21이 맞나?
- Q4 사전 통과 2 · 실패 249와 네 까닭 수가 맞나?
- Q5 제안 기준 1~7을 받아들이나? 고칠 조항은?
- Q6 섬 3 음성 생성을 자주 쓰는 낱말 100을 넣은 뒤로 미뤄야 하나?
- Q7 한국어 안내 4를 어느 길로 만들지(SAPI / 한국어 음성 길 새로) 의견.
- 결과 모양: `{ kind:'ai_review', model, scope_sha_clips, scope_sha_segments, answers:{Q1..Q7}, notes }`.

## 8. 재현

```
cd D:/workspace/Vocaflow-play-method-admin/apps/web
node --tls-max-v1.2 ../../node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json <scratch>/r20/isl3/isl3-audio-scope.mts   # 음성 범위·sha·요청 수 (호출 없음, ledger/queue 읽기만)
node ../../node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json <scratch>/r20/isl3/isl3-words-media.mts             # 꾸러미 낱말 290 · 매체 파일 유무
bash <scratch>/r20/isl3/fetch-dict.sh                                                                                                         # 사전 SELECT 40행씩 → analyze-dict.mjs
```
`<scratch>` = `C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad`.
