# §17 소리 확인 — 2026-12-15 (How Do You Sleep?)

- 만든 도구: `node scripts/kids/voice/tts-checks.mjs [--dry|--judge]` — 다시 돌리면 일치한 클립은 건너뛰고 남은 것만 만든다.
- 모델 gemini-3.8-flash-tts(Interactions) · 영어만 · 낭독자 Sulafat · 인물 Puck/Leda/Zephyr(대답 차례대로).
- 판정·수치: `results.json` 의 `checks`. 생성 46/91 — 나머지는 Tier 1 하루 한도(100회)로 못 만듦.

| 파일 | 무엇 |
| --- | --- |
| `story-pNNsK.wav` | 이야기 낭독(책 한 줄 연출 + 문장 연출, 대답은 인물 목소리) |
| `clear-pNNsK.wav` | 또렷한 낭독(Sulafat, 연기 없음) |
| `c1-plain-1.wav` | 말투 없음 대조 |
| `c3-pause-4.wav` · `c3-pause-5.wav` | 쉼 표시 `<short pause>` 두 자리 |
