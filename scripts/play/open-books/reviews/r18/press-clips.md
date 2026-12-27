# 열리는 책 18차 — 들으며 읽기 낱말 클립 요청 범위(계획만 · 대기열에 넣지 않음)

> 도구 `scripts/play/open-books/press-clips-r18.mts` · 시각 2026-12-25T00:00:00.000Z · 쓰기 0(DB·대기열·장부·색인·TTS). 계약 판 15 `elements.listen_read`. 낱말 클립은 영어 TTS 라 **별도 승인** 대상이다.

- 입력: `scripts/play/open-books/reviews/r17/build-plan.json` sha256 `34fad13a9257ecb0dd461ebde68696ae4c5e7c9a92c6e768d5dd20b6d519899f` (plan_sha `8b4f13a42441326049b047e673fa8e8b27c063f57593a695e20246a53a533742`) · 대기열 1340항목 sha256 `78c2e0002494f6b81ab52714e048d9bdfa49bcf77b9e54010afa6d44cfce378a` · 장부 2439클립 sha256 `70df91091be00e64e367deef9504ae25bd66c37bdb19f310706dd06ec8ca7b6a` · 색인 word 맵 0개.
- 열쇠: 공용 `word/<w>` → `/kids/media/voice-g1/word/<w>.wav` · 목소리 Sulafat · 말투 cast.content_styles.word · 모델 gemini-3.8-flash-tts · 요청당 25낱말 · 낱말 하루 상한 6요청. 대기열 낱말 조각 527개 중 낱말 말투 518개와 열쇠·출력 대조 모두 같음 · 장부 낱말 클립 말투 roles.model.style(앞 말투) 3 · content_styles.word 207.
- 있음 = 색인 `word` 맵 또는 장부 열쇠 · 대기 중 = queue queued/sent 조각 열쇠 · 나머지 없음. 책마다 `word/<w>@<bookId>` 는 만든 것·도구 없음(60권 661개 · 59권 634개 · 있음 0).
- 뺀 책(59권 기준): Sister Where Does the Sun Go at Night? `71dac5c6-23dc-4126-a4e8-5d77601dc618` — 중복.
- 쪽 글 검사(checkListenRead · 17차 쪽 글): 60권 모두 통과.

| 범위 | 책 | 눌러 들을 낱말(책별 합) | 낱말(중복 없음) | 색인 있음 | 장부 있음 | 대기 중 | 없음 | 글 검사 걸림 | 요청 | 예상 초 | 날(하루 상한) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 60권 | 60 | 661 | 522 | 0 | 13 | 20 | 489 | 0 | 20 | 1125 (18.7분) | 4 |
| 59권 | 59 | 634 | 522 | 0 | 13 | 20 | 489 | 0 | 20 | 1125 (18.7분) | 4 |

| 범위 | 요청 id 범위 sha(정렬 · \n · sha256) | 낱말 범위 sha(없음 낱말 `word/<w>\t글` 정렬) | 전체 낱말 sha | 책 목록 sha |
| --- | --- | --- | --- | --- |
| 60권 | `8980827fd6c21c41239ec166aaa5487bf070a83f4cca100705149c1be2012385` | `a2b18fe4956ff8e329258ec9ef56eb223f115b085adf4c852a9a28765abd7413` | `75dbfaa881a3a1c0467d3a45d394bdcb39a4eea909b2c99cf45e85e7f1fb60df` | `95212744d093a13095e7a8840a41c0e8fe5b07a763001992ff836cfd1fdb39f5` |
| 59권 | `8980827fd6c21c41239ec166aaa5487bf070a83f4cca100705149c1be2012385` | `a2b18fe4956ff8e329258ec9ef56eb223f115b085adf4c852a9a28765abd7413` | `75dbfaa881a3a1c0467d3a45d394bdcb39a4eea909b2c99cf45e85e7f1fb60df` | `a8899424e52df76cb094de03c831d157ed97bd0bedb4d2bf4157bad475c13b8f` |

- 같은 id 이나 열쇠가 다른 것(앞 말투로 만든 장부 클립 등 — 코드는 새로 만든다 · 「없음」에 셈): 60권 1개 word/moo.
- 쪽 글 꼴이 아니라 원형으로만 맞는 낱말(16차 셈 원형 · 클립은 원형을 읽는다): 60권 110항목 · 85낱말 — arrange, bark, behave, boast, boot, bore, cheer, claw, community, consider, contain, crack, crest, curl, dancer, declare, delight, difference, dive, dosa, dot, drawing, fin, flow, fuss, grab, graze, grocery, hiss, idli, impress, invite, log, meow, million, moo, nail, ocean, passenger, persuade, pigeon, post, president, reed, relative, relieve, reply, rub, sail, scare, scold, scramble, seem, settle, sherpa, shine, shout, shush, sibling, slipper, slope, snatch, snore, soak, splash, squeak, stain, stock, storm, stretch, strip, stroll, stumble, summon, swamp, terrace, til, toss, tusk, volunteer, wail, warn, whisper, wrap, yell.
- 고침(fix) 상태 항목에만 있는 낱말(대기열 live 가 아니라 enqueue 가 다시 넣는다): 60권 word/moo.
- 글 검사 걸림: 없음.
- 다음: 사용자가 59권(또는 60권) 요청 id 범위 sha 를 승인하면 같은 조각으로 enqueue → approve(이번 요청 id 만). 승인 전에는 대기열에 넣지 않는다.
