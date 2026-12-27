# premeet.names 5권 전후 (2026-12-25 · 읽기 전용 · 백업 행 vs 현재 DB 행)

현재 행과 백업 행은 premeet.names 말고 같다(5/5). 저장된 premeet.bridge 는 다시 계산되지 않았다(그대로).
섬(elements.level) 1~3 이라 listenReadChoice 는 섬 1~3 에서 mode null(바뀔 수 없음). 앱 readAloudChoice(Vocaflow-play-method)는 premeet.words 만 받아 이름의 영향이 없다.
아는 낱말 근사 = CURRICULUM_UNITS newWords(섬 ≤ 책 섬) + r16 frequent-300(섬 ≤ 책 섬). 비율의 절대값은 근사이고, 전후 차이만 본다.

| 책 | 섬 | 이름 | 다리 셈(사전 없이) 전→후 / 판정 | 다리 셈(사전 거름) | 모르는 뜻 낱말(섬6 근사) 전→후 · 비율 | 고르기(readAloudChoice) | 판정 |
|---|---|---|---|---|---|---|---|
| Ammachi's Amazing Machines | 2 | Ammachi, Sooraj | 36→34 / 필요→필요 | 27→27 | 44→42 · 53.7→55.8% | 불가→불가(같음) | 같음 |
| How Do You Eat? | 3 | Miri | 33→32 / 필요→필요 | 29→29 | 16→15 · 79.7→81.0% | 같음 | 같음 |
| Can We Count Our Cats? | 1 | Paul | 6→5 / 불필요→불필요 | 4→4 | 5→4 · 87.5→90.0% | 같음 | 같음 |
| Angry Akku | 2 | Akku, Amala, Appa, Bikku | 79→75 / 불필요→불필요 | 59→59 | 50→46 · 72.8→75.0% | 같음 | 같음 |
| Hugs in the City | 3 | Ben, Jilly, Lilly | 27→24 / 필요→필요 | 15→15 | 25→22 · 60.3→65.1% | 같음 | 같음 |

checkPremeetSplit(쪽 글 포함) 전후 모두 문제 0. 아이 화면 변화: 미리 만나기 단계 앞에 이름 화면(GuideStoryMeet names) 한 장이 생긴다.
결론: 결정(다리·고르기) 바뀐 책 0 · 나빠진 책 0 → 유지. 되돌리기 불필요.
