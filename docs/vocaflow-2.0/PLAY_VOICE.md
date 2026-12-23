# everyEn Play 원어 음성 — voice-g1 (Gemini TTS)

> 배역·말투 정본: `scripts/kids/voice/cast.json` · 생성: `node scripts/kids/voice/gemini-tts.mjs` · 재생 색인: `apps/web/src/lib/play-content/voice-g1.json`
> 2026-12-10 사용자 지시: Google AI Studio(유료) Gemini TTS 로 원어 음성을 재미있게. 기존 Windows SAPI 녹음을 대체한다.

> **2026-12-15**: 모델을 `gemini-3.8-flash-tts`로 옮기고 책 낭독 공정을 세우는 설계는 [PLAY_TTS_DESIGN](./PLAY_TTS_DESIGN.md)이 정본이다(2.5·3.1 미리보기 TTS는 종료 대상, 입력은 `text` + `speech_metadata.style`).

## 1. 무엇이 가장 중요한가

학습자는 초등 저학년. 소리는 **① 정확한 원어 모델 → ② 캐릭터의 친근함 → ③ 재미 순간** 순서로 중요하다.
재미가 최우선 가치지만, 낱말 모델 소리가 과장되면 발음 학습이 망가진다. 그래서 **재미는 배역과 순간으로 내고, 낱말 자체는 또렷하게** 읽는다.

## 2. 배역 4 (서로 다른 목소리)

| 배역 | 쓰는 곳 | 목소리 | 특성 | 이유 |
|---|---|---|---|---|
| 원어 모델 `model` | 낱말·장면 문장·이야기 낭독(198) | Sulafat(따뜻함) | 일반 미국 영어, 보통보다 조금 느림, 자음 또렷, 웃는 낭독자 · 아기 말투·늘인 모음 금지 | 아이가 따라 할 기준 소리 |
| 듣기 확인 `quiz` | 「듣고 찾기」 한 낱말(130) | Achird(친근한 남성) | 한 번만, 게임 진행자처럼 | 학습 목소리와 달라야 「소리 자체」를 알아듣는지 확인된다(기존 계약 유지) |
| 핍 안내 `pip` | 한국어 안내·격려(66) | Leda(젊고 밝음) | 친구에게 말하듯 신나게, 표준어 · 유아 말투 금지 | 주인공 탐험가 캐릭터 = 초등 게임형 |
| 핍 응원 `cheer` | 놀이 끝·최고 기록·연속 5·선물(11) | Leda | 짧고 크게 터지는 영어 한마디 | 재미 순간 + 덤 영어 노출 |

응원은 합성 효과음 0.45초 뒤에 얹히고 순간마다 돌아가며 나온다. 보호자 「효과음 끄기」를 따른다.

## 3. 품질 게이트

- 만든 소리를 Gemini 로 다시 받아 적어 대본과 같을 때만 색인에 넣는다(영어는 정확히 일치, 한국어 20자당 1자 오차). 길이 이상도 버린다. 3번 실패하면 원래 녹음 유지.
- 앞뒤 무음 정리 + 0.06초 여백 + 최고 -3 dBFS 로 소리 크기를 맞춘다.
- 원래 SAPI 녹음은 해시 고정 계약이라 덮지 않는다. 새 파일은 `kids/media/voice-g1/` 에 따로 두고 재생할 때 바꿔 끼운다. 새 파일이 깨지면 한 번 원래 녹음으로 돌아간다.
- **대상(2026-12-13 플랫폼 소리 전체 적용)**: 확장(expansion) · 교과(curriculum, 책 쪽 제외) · 해와 달(sun-moon) · **글자 섬(letter-island 454)** · **알파벳(letters 52)** · 응원 11 = 909 클립. 섬 생성기 목록은 클립 `role`(word·book·quiz)로 배역을 고른다 — 듣기 확인(quiz)은 lang 이 en 이어도 Achird. 새 섬(섬 3~6)은 media.json 을 만들면 `cast.json` `sources` 에 한 줄 더한다. 재생은 `useKidsAudio` 한 곳에서 `voiceSrc` 로 바꿔 끼우므로 화면 코드는 고치지 않는다.
- **제외**: 따라 읽기 책 쪽(`curriculum/*-page-*`), 챈트, 도서 낭독 — 낱말 시각(cue)이 원래 녹음에 묶여 있다. 바꾸려면 cue 를 다시 맞추는 별도 작업.

## 4. 책별 이끎 소리(새 소스 · 잠김)

- 대본: 이끎 꾸러미(`PLAY_GUIDE_PACK_CURATION_DESIGN.md` §2.3) 책마다 영어 문장 3(`model`) · 핍 대사 3(`pip`, 한국어) · 「정말일까?」 1(`model`) = 7 클립. 부모 도움말은 소리로 만들지 않는다.
- 목록: `node scripts/play/guide/voice-lines-export.mjs <packs.json...> [--merge]` → `scripts/kids/voice/book-guide-lines.json`. 입력은 `{ bookId, guide }` · 배열 · `{ books }`. 클립 id `guide/<bookId>-open|point|link|pip-open|pip-point|pip-link|misconception` = `GuideVoice` 값.
- 새 소리(`new: true`)라 원래 SAPI 녹음이 필요 없다. 색인 `voice-g1.json` 의 `guide` 에 들어가고, 화면은 `guideClipSrc(id)`(`lib/play-content/voice.ts`)로 찾는다 — 없으면 null(글로만). swap·응원 동작은 그대로다.
- **하드 스위치**: `cast.json` 소스에 `approved` 키가 있으면 잠긴 소스다. `approved: true` **그리고** 환경 `VOICE_GEN_APPROVED=1` 일 때만 생성한다. 아니면 계획(클립 수·배역별 글자 수·예상 호출 클립당 2~6)만 출력하고 **키를 읽거나 네트워크를 부르기 전에 종료 코드 4**. `--dry` 는 언제나 계획만 출력한다. 현재 `approved: false`.

## 5. 아직 아닌 것

받아쓰기 일치는 기계 확인이다. 사람·아이의 청취 평가와 학습 효과는 확인되지 않았다.
