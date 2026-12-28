# 소리 견본 — OpenAI 목소리 고르기 (37차 · 2026-12-28)

같은 20줄(`scripts/play/sound/r36/voice-sample-20.json` · 낱말 5 · 짧은 문장 5 · 이야기 낭독 5 · 물음 5 · 섬 1·3·6)을 여섯 길로 만들었다. 폴더 하나가 목소리 하나다 — 파일 이름이 줄 번호(w=낱말 · s=문장 · n=낭독 · q=물음).

| 폴더 | 모델 | 목소리 | 글과 맞음(받아 적기) | 높이(중앙값) |
|---|---|---|---|---|
| `gpt-4o-mini-tts-cedar` | gpt-4o-mini-tts (Speech API) | cedar | **20/20** | 142 Hz |
| `gpt-4o-mini-tts-coral` | gpt-4o-mini-tts | coral | 20/20 | 219 Hz |
| `gpt-4o-mini-tts-marin` | gpt-4o-mini-tts | marin | 19/20 — n5 끝 「Not me!」 빠짐 | 200 Hz |
| `gpt-4o-mini-tts-sage` | gpt-4o-mini-tts | sage | 19/20 — n1 끝 「And Pip is pink!」 빠짐 | 195 Hz |
| `realtime-2.1-mini-cedar` | gpt-realtime-2.1-mini (Realtime API) | cedar | 19/20 — n4 앞에 「No」 더함 | 143 Hz |
| `realtime-2.1-mini-marin` | gpt-realtime-2.1-mini | marin | 20/20 | 200 Hz |

- 받아 적기: gpt-4o-mini-transcribe → 안 맞으면 whisper-1 · gpt-4o-transcribe 로 한 번 더. 낱말 하나는 첫 받아 적기가 자주 빈 글을 내서(낱말 7) 둘째 받아 적기로 판정. 둘 다 같게 빠뜨린 것만 「빠짐」으로 셌다. 원자료 `results.json`.
- 다른 모델(gpt-audio-1.5)이 들음 `judge-gpt-audio.json`: 여섯 모두 또렷함 5 · 낱말 발음 5 · 낱말과 낭독이 한 사람 · 과장 없음 · 물음 끝 올라감 — **가르지 못했다**. 「같은 사람인가」 짝 물음은 모델이 목소리 식별을 거절(`pair-gpt-audio.json`) → 높이·음색을 직접 쟀다(`acoustic.json` · 문장·낭독 10줄).
- Realtime 이어 만들기: **된다.** 같은 이름의 목소리가 Realtime 에도 있고 높이가 같다(cedar 142↔143 Hz · marin 200↔200 Hz). 음색 닮음(코사인)은 cedar Speech↔Realtime 0.990 으로 cedar 에게 가장 가까운 짝. 다만 Realtime 은 글에 없는 말을 한 번 더했다(20줄에 1) — 1월 6일 뒤 보충은 받아 적기 대조를 꼭 거친다.

## 고른 목소리: **cedar**

1. 4,677줄을 실제로 만들 Speech API(gpt-4o-mini-tts)에서 20줄을 하나도 빠뜨리지 않은 둘(cedar · coral) 가운데 하나다.
2. 1월 6일 뒤 보충할 Realtime 에도 같은 목소리가 있고, 높이(142↔143 Hz)·음색(0.990)이 가장 가깝게 이어진다 — coral 은 Realtime 짝을 시험하지 않았다.
3. OpenAI 가 품질로 권하는 둘(marin · cedar) 가운데 하나이고, 낱말을 끝소리까지 또박또박 읽었다(다른 모델 판정 낱말 발음 5).

사용자가 다른 목소리를 말하면 그때 바꾼다(전체를 다시 만드는 값 약 7달러 · 하루).
