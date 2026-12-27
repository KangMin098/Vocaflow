# 섬 2·3 유닛 맞춤 이야기 — 낭독 진행 · 관문 · 남은 날(25차-3)

만든 때 2026-12-25 17:00 KST · 읽기만(DB 조회 · 대기열/장부 **사본** 읽기 · 쓰기 0 · 실행 잠금 안 잡음 · TTS/Gemini 0). 스크립트 `narration-progress-isl23.mts` · 숫자 `narration-progress-isl23.json`. r23 표(`reviews/r23/`)는 그대로 둠.

**사진 찍은 때: 2026-12-25 15:03 KST에 마지막으로 쓰인 queue.json·ledger.json 사본(16:55 KST 복사 · 16:58 KST 원본과 바이트 같음 확인)** — 대기열 `days` 에 2026-12-25 키가 **없다 → 오늘 17:00 KST run 전**. 마지막 log: 「2026-12-24 · 요청 92(생산 70·고침 20·시험 2) · 받아 적기 260 · 만든 1009초 · 통과 조각 177 · 실패 조각 53 · 남은 요청 394 · 예상 끝 2027-01-03」. queue sha `ae598f59b8f0…` · ledger sha `3e6b86d047c7…` · book-order sha `99a69c22fb2e…`.

## 합계

- **섬 2: 관문 통과·개발 열림 18/30** · **섬 3: 2/27**(유닛 30 가운데 3유닛은 이야기 없음 · 22차 설계 예외).
- 상태별: 통과·열림 20 · 낭독 대기 37 · 이야기 없음(설계 예외 · 22차) 3.
- 대화형 대기 516요청 · 섬 2·3 첫 요청 앞 차례 16요청 · 섬 2 마지막 요청 차례 53.

## 섬 2 30편 모두 관문 통과하는 날(어림)

| 경우 | 가정 | 섬 2 모두 (중앙 / 90%) | 섬 3 모두 (중앙 / 90%) |
|---|---|---|---|
| 가장 좋음 | 실패 0 · 판정 막힘 0 · 429 0 | 2026-12-25 / 2026-12-25 | 2026-12-26 / 2026-12-26 |
| 실측 | 최근 3 한도 날 실측 통과율 생산 0.853 · 고침 0.545 · 판정 막힘 1/94 · 429 없음 | 2026-12-27 / 2026-12-29 | 2026-12-30 / 2026-12-31 |
| 나쁨 | 생산 실패 20% · 고침 통과 0.417(최근 가장 나쁜 날 12-24) · 판정 막힘 2/94 · 429 멈춤 날 실측 0.125 | 2026-12-29 / 2026-12-31 | 2027-01-01 / 2027-01-03 |

- 날 = 그날 17:00 run 에서 마지막 clear 문장이 통과하고, 같은 날 저녁 예약(publish → 다른 모델 전수 판정 → 새 관문 개발 발행)까지 된다고 본 날. 판정에서 뜻 막힘이 나면 하루 뒤.
- 차례 = 실행기 `pickToday` 와 같다(book-order 비교기 → priority → added → id) · 배치 길 책 뺌 · 시험 길 뺌 · 생산·고침 한 줄 몫 하루 90(share_lanes) · 한도 날 17:00 KST 바뀜 · 같은 문장 하루 2번(실패 조각을 바로 뒤에 고침 요청으로) · 고침 요청은 9문장 이하로 묶음. 대기열에 있는 9문장 넘는 옛 요청은 그대로 하나로 셈.
- 통과율 실측 = 대기열 verdicts(대화형으로 보낸 낭독 clear · 9문장 이하 요청 · 한도 날 2026-12-22·2026-12-23·2026-12-24): 생산 454/532 = 0.853 · 고침 84/154 = 0.545. 문장마다 따로 뽑음(같은 문장이 거듭 실패하는 쏠림은 넣지 않음 — 이름·짧은 말은 실제로 더 오래 걸릴 수 있음). 시행 2000번 · 씨앗 고정.
- 넣지 않은 것: 앞으로 다른 세션이 앞 차례에 새로 넣는 요청 · run 을 건너뛰는 날 · 예약 판정의 429(그러면 다음 날) · 판정 모델 부족. 이것들은 모두 날을 늦춘다.

## 표

- 「문장」= 연출표의 clear 벌 문장 수(관문이 보는 벌). 「클립 만든」= 장부에 clear 클립이 있었던 문장(옆칸 `aside_batch`·`aside_meaning` 포함 — 23차에 배치 클립을 옆칸에 두고 대화형으로 다시 넣음) · 「통과」= 실행기 `selectSentenceClips` 가 지금 고르는 클립(publish 에 들어갈 것).
- 「차례」= 대화형 대기 전체에서 실행기 정렬 차례(#1 이 먼저) · 「이 책 문장」= 그 요청에 든 이 책 clear 조각 수. 「관문」= `devGateFor`(읽어 줄 책 관문 + R14 `narrationAuditGate`, 기록 `scripts/play/open-books/audit-records/<bundle_id>.json`) 실제 호출 · 파일 바이트 대조는 끔.

| 섬·유닛 | 제목 | book_id | 문장 | 클립 만든 / 통과 | 대기 요청 (길·우선·차례·이 책 문장) | 옆칸 batch / meaning | 꾸러미 rev · 상태 · release · nv clear | 관문 · R14 판정 기록 | 남은 것 | 통과 날 실측 중앙 / 90% |
|---|---|---|---|---|---|---|---|---|---|---|
| 섬2-1 | The Sea and the Snow | 746b9ae3 | 17 | 17 / 17 | — | 0 / 0 | r1 · draft · dev · 17 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 17/17 · 뜻 0) | 없음 | 이미 |
| 섬2-2 | My Aunt and Her Album | e04c1db0 | 16 | 15 / 14 | production·p1·#17·1 | 1 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 2문장 · 낭독 대기 | 2026-12-25 / 2026-12-25 |
| 섬2-3 | Is It a Toy? | b522b5cf | 15 | 15 / 15 | — | 0 / 0 | r1 · draft · dev · 15 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 15/15 · 뜻 0) | 없음 | 이미 |
| 섬2-4 | My Pencil and My Page | b327f77d | 16 | 16 / 16 | — | 0 / 0 | r1 · draft · dev · 16 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 16/16 · 뜻 0) | 없음 | 이미 |
| 섬2-5 | A Nose Inside the Box | ff36cd49 | 14 | 14 / 14 | — | 0 / 0 | r1 · draft · dev · 14 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 14/14 · 뜻 0) | 없음 | 이미 |
| 섬2-6 | Is a Toy Inside? | 392fa6ef | 17 | 17 / 17 | — | 0 / 0 | r1 · draft · dev · 17 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 17/17 · 뜻 0) | 없음 | 이미 |
| 섬2-7 | The King and the Camp | d47d4c8a | 19 | 19 / 19 | — | 0 / 0 | r1 · draft · dev · 19 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 19/19 · 뜻 0) | 없음 | 이미 |
| 섬2-8 | The Elephant and Me | 2138f47b | 14 | 12 / 11 | fix·p0·#18·1 | 0 / 1 | r1 · draft · — · 14 | 막힘 narration.audit_missing · 기록 없음 | clear 3문장 · 낭독 대기 | 2026-12-25 / 2026-12-26 |
| 섬2-9 | Is a Hero Here? | 5d79c1fa | 15 | 15 / 15 | — | 0 / 0 | r1 · draft · dev · 15 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 15/15 · 뜻 0) | 없음 | 이미 |
| 섬2-10 | Mail Is Here! | 5764ad02 | 16 | 16 / 16 | — | 0 / 0 | r1 · draft · dev · 16 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 16/16 · 뜻 0) | 없음 | 이미 |
| 섬2-11 | The Daughter Can Dance | e4124708 | 18 | 18 / 18 | — | 0 / 0 | r1 · draft · dev · 18 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 18/18 · 뜻 0) | 없음 | 이미 |
| 섬2-12 | Is the Ring Here? | a6b3439d | 15 | 15 / 15 | — | 0 / 0 | r1 · draft · dev · 15 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 15/15 · 뜻 0) | 없음 | 이미 |
| 섬2-13 | The Girl and the Gold | 181d4732 | 18 | 14 / 1 | fix·p1·#19·1<br>fix·p1·#20·1<br>fix·p1·#21·1<br>fix·p1·#22·1<br>production·p1·#23·13 | 13 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 17문장 · 낭독 대기 | 2026-12-26 / 2026-12-27 |
| 섬2-14 | Is It My Hobby? | 22a38682 | 15 | 13 / 0 | fix·p1·#24·1<br>fix·p1·#25·1<br>production·p1·#26·9<br>production·p1·#27·4 | 13 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 15문장 · 낭독 대기 | 2026-12-26 / 2026-12-27 |
| 섬2-15 | My Uncle and a Puppy | a1e1cd9e | 15 | 15 / 15 | — | 0 / 0 | r1 · draft · dev · 15 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 15/15 · 뜻 0) | 없음 | 이미 |
| 섬2-16 | The Lion and the Letter | 9792dd5d | 18 | 14 / 0 | fix·p1·#28·1<br>fix·p1·#29·1<br>fix·p1·#30·1<br>production·p1·#31·5<br>production·p1·#32·9 | 14 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 18문장 · 낭독 대기 | 2026-12-26 / 2026-12-27 |
| 섬2-17 | I Am a Bee | 73e487d1 | 20 | 20 / 20 | — | 0 / 0 | r1 · draft · dev · 20 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 20/20 · 뜻 0) | 없음 | 이미 |
| 섬2-18 | Uncle and the Puppy | d996e1d2 | 18 | 16 / 4 | fix·p1·#33·1<br>production·p1·#34·3<br>production·p1·#35·9 | 12 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 14문장 · 낭독 대기 | 2026-12-26 / 2026-12-27 |
| 섬2-19 | Jump at the Zoo | 94ad4fbb | 18 | 16 / 3 | fix·p1·#36·1<br>production·p1·#37·9<br>production·p1·#38·4 | 13 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 15문장 · 낭독 대기 | 2026-12-26 / 2026-12-27 |
| 섬2-20 | The Woman at the Window | a0173a12 | 17 | 17 / 17 | — | 0 / 0 | r1 · draft · dev · 17 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 17/17 · 뜻 0) | 없음 | 이미 |
| 섬2-21 | The Queen and the Fox | 48f6e551 | 17 | 13 / 3 | fix·p1·#39·2<br>fix·p1·#40·2<br>production·p1·#41·10 | 10 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 14문장 · 낭독 대기 | 2026-12-26 / 2026-12-27 |
| 섬2-22 | Up the Mountain | d5de8a7e | 18 | 18 / 18 | — | 0 / 0 | r1 · draft · dev · 18 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 18/18 · 뜻 0) | 없음 | 이미 |
| 섬2-23 | The Robot and the Soup | 8525f386 | 19 | 18 / 2 | fix·p1·#42·1<br>production·p1·#43·9<br>production·p1·#44·7 | 16 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 17문장 · 낭독 대기 | 2026-12-26 / 2026-12-27 |
| 섬2-24 | A Big Zoo | e92773ab | 16 | 13 / 13 | — | 0 / 0 | r1 · draft · dev · 16 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 16/16 · 뜻 0) | 없음 | 이미 |
| 섬2-25 | The Man and the Map | 11043d47 | 19 | 18 / 2 | fix·p1·#45·1<br>production·p1·#46·9<br>production·p1·#47·7 | 16 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 17문장 · 낭독 대기 | 2026-12-26 / 2026-12-27 |
| 섬2-26 | The Kid Can Win | 8667fb2b | 15 | 11 / 1 | fix·p1·#48·1<br>fix·p1·#49·2<br>production·p1·#50·10 | 10 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 14문장 · 낭독 대기 | 2026-12-26 / 2026-12-27 |
| 섬2-27 | Is It My Sock? | dc60408b | 12 | 12 / 12 | — | 0 / 0 | r1 · draft · dev · 12 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 12/12 · 뜻 0) | 없음 | 이미 |
| 섬2-28 | The Yellow Bus | 71dccc33 | 15 | 15 / 15 | — | 0 / 0 | r1 · draft · dev · 15 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 15/15 · 뜻 0) | 없음 | 이미 |
| 섬2-29 | Sell, Sell, Sell! | 52a30c16 | 13 | 12 / 0 | fix·p1·#51·1<br>production·p1·#52·3<br>production·p1·#53·9 | 12 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 13문장 · 낭독 대기 | 2026-12-26 / 2026-12-27 |
| 섬2-30 | I Am Mad | a4a4a546 | 17 | 15 / 15 | — | 0 / 0 | r1 · draft · dev · 17 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 17/17 · 뜻 0) | 없음 | 이미 |
| 섬3-1 | Show Me a Ship! | d7f4115d | 18 | 17 / 1 | fix·p1·#54·1<br>production·p1·#55·1<br>production·p1·#56·9 | 10 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 11문장 · 낭독 대기 | 2026-12-26 / 2026-12-27 |
| 섬3-2 | Can I Choose My Lunch? | 3b47a069 | 15 | 9 / 0 | fix·p1·#57·1<br>fix·p1·#58·1<br>fix·p1·#59·4<br>production·p1·#60·9 | 9 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 15문장 · 낭독 대기 | 2026-12-27 / 2026-12-28 |
| 섬3-3 | Think, Think! The Weather Can Change | — | — | — | — | — | — | — | 이야기 없음(설계 예외 · 22차) | — |
| 섬3-4 | Morning! Can You Sing? | e0662d8c | 16 | 14 / 0 | fix·p1·#61·2<br>production·p1·#62·9 | 9 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 11문장 · 낭독 대기 | 2026-12-27 / 2026-12-28 |
| 섬3-5 | Come and Kick! | 185a4d4b | 16 | 14 / 0 | fix·p1·#63·2<br>production·p1·#64·9<br>production·p1·#65·1 | 10 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 12문장 · 낭독 대기 | 2026-12-27 / 2026-12-28 |
| 섬3-6 | Can I Pick the Gold? | 3292396e | 13 | 12 / 0 | fix·p1·#66·1<br>production·p1·#67·9<br>production·p1·#68·3 | 12 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 13문장 · 낭독 대기 | 2026-12-27 / 2026-12-28 |
| 섬3-7 | The Evening Song | 8f60818b | 18 | 15 / 0 | fix·p1·#69·1<br>fix·p1·#70·2<br>production·p1·#71·9<br>production·p1·#72·6 | 15 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 18문장 · 낭독 대기 | 2026-12-27 / 2026-12-28 |
| 섬3-8 | A Clean Place to Play | ed1a000e | 16 | 15 / 1 | fix·p1·#73·1<br>production·p1·#74·9<br>production·p1·#75·5 | 14 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 15문장 · 낭독 대기 | 2026-12-27 / 2026-12-28 |
| 섬3-9 | Can I Draw It? | 34d1d4e3 | 18 | 16 / 0 | fix·p1·#76·1<br>fix·p1·#77·1<br>production·p1·#78·6<br>production·p1·#79·9 | 15 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 17문장 · 낭독 대기 | 2026-12-27 / 2026-12-28 |
| 섬3-10 | Stop and Smile! | d5ee62f1 | 18 | 14 / 1 | fix·p1·#80·1<br>fix·p1·#81·1<br>fix·p1·#82·1<br>fix·p1·#83·1<br>production·p1·#84·11 | 11 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 15문장 · 낭독 대기 | 2026-12-27 / 2026-12-28 |
| 섬3-11 | I Want a Kind Friend | 01e6b2ee | 16 | 16 / 16 | — | 0 / 0 | r1 · draft · dev · 16 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 16/16 · 뜻 0) | 없음 | 이미 |
| 섬3-12 | We Plan to Travel | b25d8240 | 16 | 14 / 0 | fix·p1·#85·2<br>production·p1·#86·5<br>production·p1·#87·9 | 14 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 16문장 · 낭독 대기 | 2026-12-27 / 2026-12-28 |
| 섬3-13 | We Make a Cake | bfbbd246 | 20 | 15 / 0 | fix·p1·#88·1<br>fix·p1·#89·1<br>fix·p1·#90·1<br>fix·p1·#91·1<br>production·p1·#92·14<br>production·p1·#93·1 | 15 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 20문장 · 낭독 대기 | 2026-12-27 / 2026-12-28 |
| 섬3-14 | It Is Time to Hike | 939e2e21 | 20 | 19 / 2 | fix·p1·#94·1<br>production·p1·#95·7<br>production·p1·#96·9 | 16 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 17문장 · 낭독 대기 | 2026-12-27 / 2026-12-28 |
| 섬3-15 | Is the Puppy Home Alone? | 0a9fbe85 | 13 | 9 / 0 | fix·p1·#97·1<br>production·p1·#98·9 | 9 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 13문장 · 낭독 대기 | 2026-12-27 / 2026-12-28 |
| 섬3-16 | I Introduce My Robot | df15f4d7 | 18 | 15 / 0 | fix·p1·#99·1<br>production·p1·#100·9<br>production·p1·#101·6 | 15 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 18문장 · 낭독 대기 | 2026-12-27 / 2026-12-29 |
| 섬3-17 | I Want to Play a Game | d5e46d90 | 16 | 13 / 2 | fix·p1·#102·1<br>production·p1·#103·2<br>production·p1·#104·9 | 11 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 14문장 · 낭독 대기 | 2026-12-28 / 2026-12-29 |
| 섬3-18 | A Nice Place to Skate | 40787b43 | 16 | 14 / 1 | fix·p1·#105·1<br>fix·p1·#106·1<br>production·p1·#107·9<br>production·p1·#108·4 | 13 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 15문장 · 낭독 대기 | 2026-12-28 / 2026-12-29 |
| 섬3-19 | A Gray Day | 01f5718c | 17 | 14 / 1 | fix·p1·#109·1<br>fix·p1·#110·1<br>production·p1·#111·4<br>production·p1·#112·9 | 13 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 16문장 · 낭독 대기 | 2026-12-28 / 2026-12-29 |
| 섬3-20 | Lunch at the Beach | 8fb13e5f | 17 | 12 / 1 | fix·p1·#113·1<br>fix·p1·#114·1<br>fix·p1·#115·3<br>production·p1·#116·11 | 11 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 16문장 · 낭독 대기 | 2026-12-28 / 2026-12-29 |
| 섬3-21 | Go, Go to the Park | — | — | — | — | — | — | — | 이야기 없음(설계 예외 · 22차) | — |
| 섬3-22 | I Want Good Soup | 9636a967 | 16 | 13 / 1 | fix·p1·#117·3<br>production·p1·#118·12 | 12 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 15문장 · 낭독 대기 | 2026-12-28 / 2026-12-29 |
| 섬3-23 | A Flower in the Town | — | — | — | — | — | — | — | 이야기 없음(설계 예외 · 22차) | — |
| 섬3-24 | My Good Day | 32607d96 | 15 | 13 / 0 | fix·p1·#119·1<br>fix·p1·#120·1<br>production·p1·#121·9<br>production·p1·#122·4 | 13 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 15문장 · 낭독 대기 | 2026-12-28 / 2026-12-29 |
| 섬3-25 | Is the Market Far? | 31eb1c00 | 18 | 15 / 1 | fix·p1·#123·3<br>production·p1·#124·12 | 12 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 15문장 · 낭독 대기 | 2026-12-28 / 2026-12-29 |
| 섬3-26 | My Sport at the Store | eca71449 | 18 | 17 / 17 | — | 0 / 0 | r1 · draft · dev · 18 | 통과 · 기록 있음(gemini-3.5-flash→gemini-3.6-flash · 18/18 · 뜻 0) | 없음 | 이미 |
| 섬3-27 | Hurry, Hurry! | de6747d9 | 18 | 9 / 0 | fix·p1·#125·3<br>fix·p1·#126·2<br>production·p1·#127·9 | 9 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 14문장 · 낭독 대기 | 2026-12-28 / 2026-12-29 |
| 섬3-28 | I Want to Draw Autumn | 69981517 | 15 | 9 / 1 | fix·p1·#128·3<br>production·p1·#129·8 | 8 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 14문장 · 낭독 대기 | 2026-12-28 / 2026-12-29 |
| 섬3-29 | Party Day | eb9244ad | 16 | 12 / 2 | fix·p1·#130·1<br>production·p1·#131·1<br>production·p1·#132·9 | 10 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 13문장 · 낭독 대기 | 2026-12-28 / 2026-12-29 |
| 섬3-30 | An Autumn Party | 3c5453c7 | 15 | 9 / 3 | fix·p1·#133·2<br>production·p1·#134·6 | 6 / 0 | r1 · draft · — · 0 | 막힘 narration.clear_all, narration.audit_missing · 기록 없음 | clear 12문장 · 낭독 대기 | 2026-12-28 / 2026-12-29 |
