# 낭독을 더 만들 책 80권 — 16차(읽기만 · 계획만)

만든 것: `scripts/play/open-books/narration-80.mts` · 시각 주입 2026-12-24T00:00:00.000Z · 결과 `reviews/r16/narration-80.json` · 책 목록 `reviews/r16/narration-80-books.txt`

## 요약

- 문턱 들으며 읽기 95% · 재고 최소 다 80 · 라 섬6 60 · 열린 바다 150.
- 낭독 완성(지금 DB) 96권 → 다 46 · 라 38 · 바다 70. 대기열이 끝나면 완성될 책 82권을 더한 시작 재고: 다 63 · 라 33 · 바다 78.
- 후보 125권(권리·아이용에 막힘 0권 → 고르지 않고 아래 따로) · 고를 수 있는 125권 중 **80권**. 셋 다 채우는 데 72권(1단) · 나머지 8권은 여유분(2단).
- 고른 뒤 재고: 다 98 · 라 섬6 75 · 열린 바다 153 (셋 다 채움).
- 구간(주 기여)별 권수: 다 35 · 라 섬6 45 · 열린 바다만 0.
- 낭독 요청(80권 함께 · 장부 dedupe): **266요청** · 조각 3132 · 319.1분 · 오디오 토큰 478725 · $4.31(12월 값) — 책별 단독 합 271 · 임시 연출표 책 80권 · 글 검사 걸림 0 · 새 열쇠 중 이미 대기열에 있는 것 14.

## 날짜 · $ 어림

시작 2026-12-25 · 하루 90요청 · 지금 대기열 393요청(차례 3000 앞 197 · 뒤 196) · 고침 비율 0.882 · 2027-01-01 부터 값 두 배

| 놓임 | 고침 | 새 요청 첫날 | 새 요청 마지막 날 | 12-31까지 끝나는 권수(다·라·바다) | 12월 요청 · $ | 1월 요청 · $(두 배) | 합 $ | 대기열 전체 마지막 날 |
|---|---|---|---|---|---|---|---|---|
| (가) 지금 대기열 뒤 | 안 넣음 | 2026-12-29 | 2027-01-01 | 71(30·41·0) | 237 · $3.80 | 29 · $1.01 | $4.82 | 2027-01-01 |
| (가) 지금 대기열 뒤 | 넣음 ×1.882 | 2027-01-02 | 2027-01-07 | 0(0·0·0) | 0 · $0.00 | 266 · $16.22 | $16.22 | 2027-01-07 |
| (나) 섬2·3 이야기 뒤·책 없는 조각 앞 | 안 넣음 | 2026-12-27 | 2026-12-30 | 80(35·45·0) | 266 · $4.31 | 0 · $0.00 | $4.31 | 2027-01-01 |
| (나) 섬2·3 이야기 뒤·책 없는 조각 앞 | 넣음 ×1.882 | 2026-12-29 | 2027-01-03 | 52(25·27·0) | 137 · $3.89 | 129 · $8.44 | $12.33 | 2027-01-07 |

## 범위 sha

- 범위 sha256 `d5826681066fa6d76e1dc71488055f6bea67e03cb3ed0ad1109da1ae5592b63f` (3225줄) — pick 80권 연출표의 또렷한 벌 대상(narrationTargets set=clear · 되풀이 refrain_of 제외)마다 `${bookId}\t${문장 id}\t${글}` 한 줄 → 문자열 정렬 → \n 으로 이음(끝 줄바꿈 없음) → sha256(utf8). 장부 dedupe 전.
- 책 목록 파일 `reviews/r16/narration-80-books.txt` sha256 `b2956cc182dc9ccc3126e4709c97d5373b8ca01a056d91ec201f8c77202d1517` — 고른 차례대로 bookId 한 줄씩 + 끝 줄바꿈(LF) · 파일 바이트 sha256

## 고른 책

들으며 읽기 열림 = 낭독이 생기면 처음 열리는 섬/코스(섬 1~3 읽어 주기·혼자 98% 가 더 이르면 그 코스). 요청 = 책 단독(장부 dedupe) · 「80권 안」은 함께 담을 때 그 책 몫.

### 다(섬4~5) — 35권

| 차례 | 제목 | bookId | 기여 | 처음 열리는 섬/코스 | 눌러 들을 낱말 | 문장 | 낭독 요청(단독·80권 안) | 연출표 | 다른 미충족 |
|---:|---|---|---|---|---:|---:|---|---|---|
| 1 | A Day Out | `b968a32d-1584-445c-9e26-8d6bd9b556b7` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u3 d5 (#740) | 1 | 9/10 | 1 · 1 | 임시 | usage · question · premeet · text_picture |
| 2 | Who's That Baby? | `e6b25b99-61db-4c40-a5a0-e3d73e4bf49e` | 다(섬4~5) + 열린 바다 | 섬5 i5-l24-u4 d5 (#715) | 1 | 18/21 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 3 | Come stay with me | `469c59e5-a452-4d51-ae6f-398794bade2b` | 다(섬4~5) + 열린 바다 | 섬5 i5-l23-u1 d5 (#670) | 2 | 16/16 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 4 | Billy to the Rescue | `78765df5-bbd8-41f9-9800-1ad61d2ec1e5` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u3 d5 (#740) | 2 | 18/18 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 5 | I Am Not Afraid! | `e58f42d0-62c6-47a6-9868-3f6c953d4e4e` | 다(섬4~5) + 열린 바다 | 섬5 i5-l21-u2 d5 (#615) | 3 | 18/23 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 6 | What's Ameena Up To? | `19efb1ea-6210-423e-b57d-36ec960c72c0` | 다(섬4~5) + 열린 바다 | 섬5 i5-l22-u2 d5 (#645) | 4 | 22/23 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 7 | Funny story | `2d7fb852-614a-40ea-ab69-f30aa82a1b9f` | 다(섬4~5) + 열린 바다 | 섬5 i5-l24-u5 d5 (#720) | 4 | 18/18 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 9 | My cat is hiding | `5bd947a3-2126-4c4b-b8e7-6fab7eb4b156` | 다(섬4~5) + 열린 바다 | 섬5 i5-l22-u2 d5 (#645) | 4 | 17/24 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 10 | Do and don't | `6471807e-d008-4d99-85f2-37687f8c49a7` | 다(섬4~5) + 열린 바다 | 섬5 i5-l23-u1 d5 (#670) | 4 | 19/19 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 12 | Ali’s Little Star | `e4347a16-38dc-4373-879b-0f2980e66fa3` | 다(섬4~5) + 열린 바다 | 섬5 i5-l23-u1 d5 (#670) | 5 | 16/16 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 14 | Going to the city | `e596178a-4034-4e84-b328-20eea27e73ee` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u3 d5 (#740) | 6 | 24/24 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 17 | Baby Talk | `e94651f3-ed43-46c3-a581-8acded2a547c` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u3 d5 (#740) | 6 | 31/31 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 20 | Grandpa’s Gold | `2be49e60-50ed-4d90-9fe6-7d493f3cca53` | 다(섬4~5) + 열린 바다 | 섬5 i5-l23-u1 d5 (#670) | 7 | 27/28 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 21 | Alidu's family visits the zoo | `78e1b240-246b-44f0-b461-3dce8708eac6` | 다(섬4~5) + 열린 바다 | 섬5 i5-l24-u4 d5 (#715) | 7 | 16/16 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 23 | Snail Speeds Up! | `3cb09564-f895-4872-b195-bf4208076210` | 다(섬4~5) + 열린 바다 | 섬5 i5-l24-u4 d5 (#715) | 7 | 31/32 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 29 | Little Ant's Big Plan | `f294b56c-a462-4ec5-8b1b-c70bd869cd90` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u2 d5 (#735) | 8 | 24/24 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 30 | Let's Play Cricket | `6200e80a-0f17-4543-b957-d7bb3834ae3b` | 다(섬4~5) + 열린 바다 | 섬5 i5-l24-u5 d5 (#720) | 8 | 33/36 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 45 | Every Minute Counts | `30bb63a7-9d9e-4065-8d5e-ae09b9755603` | 다(섬4~5) + 열린 바다 | 섬5 i5-l23-u3 d5 (#680) | 8 | 44/45 | 4 · 4 | 임시 | usage · question · premeet · text_picture |
| 46 | Bicycle Race | `01f46367-a8e3-4351-a171-cfa3546cda97` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u4 d5 (#745) | 9 | 28/28 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 47 | Chameleon Races Rabbit | `05848fcb-c6f6-454f-b37b-eb97db980e2f` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u3 d5 (#740) | 9 | 26/26 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 48 | Elders | `d810c619-573b-4e1c-9f54-0bd97d9460fa` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u3 d5 (#740) | 9 | 26/28 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 49 | The Biscuit Jar Must Fall | `211f2b73-3f44-48c0-b5ac-d9430319e362` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u3 d5 (#740) | 9 | 29/29 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 50 | Bheema, the Sleepyhead | `e618046f-459e-4c52-bf39-3ecc6c61afa8` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u2 d5 (#735) | 9 | 37/37 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 51 | We Are All Nepali | `4c1e764d-2d73-48f2-91b1-9836932b026c` | 다(섬4~5) + 열린 바다 | 섬5 i5-l23-u1 d5 (#670) | 10 | 48/50 | 4 · 4 | 임시 | usage · question · premeet · text_picture |
| 52 | Abel and his sister's doll | `56fbded6-1baf-4848-a3d9-ca38975e43ee` | 다(섬4~5) + 열린 바다 | 섬5 i5-l24-u2 d5 (#705) | 12 | 57/57 | 5 · 5 | 임시 | usage · question · premeet · text_picture |
| 53 | When Will Amma Be Back? | `5da8a331-3d97-4230-a567-313aa257f382` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u5 d5 (#750) | 12 | 72/90 | 6 · 6 | 임시 | usage · question · premeet · text_picture |
| 54 | The Drawing Game | `80bd46bd-8071-477f-b051-0295c1e1a014` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u1 d5 (#730) | 13 | 58/61 | 5 · 5 | 임시 | usage · question · premeet · text_picture |
| 55 | This is How You Count Eggs | `e8b40b06-b71a-46b7-ae60-44760c1bfd7f` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u2 d5 (#735) | 15 | 60/60 | 5 · 5 | 임시 | usage · question · premeet · text_picture |
| 66 | Three Gifts | `6a96ff7a-e62a-4e18-b099-35f6f95dafe7` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u3 d5 (#740) | 21 | 41/41 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 70 | Waiting for baby | `a0c107d3-1e2c-4118-b8e0-63517d3647fe` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u2 d5 (#735) | 25 | 71/71 | 6 · 6 | 임시 | usage · question · premeet · text_picture |
| 74′ | The Birthday Present | `f01aeb82-a4ff-417b-b724-045502ff9deb` | 다(섬4~5) + 열린 바다 | 섬5 i5-l25-u3 d5 (#740) | 32 | 119/119 | 9 · 9 | 임시 | usage · question · premeet · text_picture |
| 76′ | The Box | `9fa43e29-5542-42b8-9d41-902ae811f58a` | −라 섬6 + 다(섬4~5) | 섬4 i4-l18-u2 d5 (#525) | 2 | 13/16 | 1 · 1 | 임시 | usage · question · premeet · text_picture |
| 77′ | What Am I? | `11838814-3021-46a5-a0f4-d3933d683743` | −라 섬6 + 다(섬4~5) | 섬5 i5-l24-u1 d5 (#700) | 3 | 17/17 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 79′ | Who is Faster? | `a7f124f0-4b89-44bb-870b-afe13d006dbd` | 다(섬4~5) | 섬5 i5-l23-u5 d5 (#690) | 3 | 23/23 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 80′ | Is There Anyone Like Me? | `b5f5c650-84af-4c4b-8287-84af8570ce71` | −라 섬6 + 다(섬4~5) | 섬5 i5-l23-u4 d5 (#685) | 3 | 17/17 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| | **소계 35권** | | | | 평균 8.1 | 1143 | 102 · 102 | | |

### 라 섬6 — 45권

| 차례 | 제목 | bookId | 기여 | 처음 열리는 섬/코스 | 눌러 들을 낱말 | 문장 | 낭독 요청(단독·80권 안) | 연출표 | 다른 미충족 |
|---:|---|---|---|---|---:|---:|---|---|---|
| 8 | Playtime | `53c9cf47-187e-44cc-af62-1a01b64a8151` | 라 섬6 + 열린 바다 | 섬6 i6-l29-u5 d5 (#870) | 4 | 26/27 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 11 | Different Houses | `38e3cd7e-b560-459d-b290-2197ef39b62b` | 라 섬6 + 열린 바다 | 섬6 i6-l29-u3 d5 (#860) | 5 | 16/16 | 2 · 2 | 임시 | usage · question · text_picture |
| 13 | The best thing ever | `69985581-b57e-4f1a-ac58-04895ecb524d` | 라 섬6 + 열린 바다 | 섬6 i6-l30-u5 d5 (#900) | 5 | 31/31 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 15 | Alake loves visitors | `fa24fd90-0d58-4dfd-bdca-f77431107351` | 라 섬6 + 열린 바다 | 섬6 i6-l28-u5 d5 (#840) | 6 | 21/21 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 16 | Secret Owner | `0255fec3-5200-48b9-a7c8-0795c2b87faa` | 라 섬6 + 열린 바다 | 섬6 i6-l29-u2 d5 (#855) | 6 | 42/42 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 18 | Visiting grandmother | `022d4269-e51f-41d3-a3f0-a69b397521ee` | 라 섬6 + 열린 바다 | 섬6 i6-l27-u1 d5 (#790) | 7 | 27/27 | 2 · 2 | 임시 | usage · question · text_picture |
| 19 | Under My Bed | `24021eb1-fe4f-4e06-8515-9a7ba7cdda74` | 라 섬6 + 열린 바다 | 섬6 i6-l26-u1 d5 (#760) | 7 | 25/25 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 22 | I’m the Colour of Honey | `294f4ba2-305b-46ae-9965-7421250583a3` | 라 섬6 + 열린 바다 | 섬6 i6-l29-u3 d5 (#860) | 7 | 36/38 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 24 | Just Like Me | `dfd35186-5d63-41d1-bbd1-b9238ab621e2` | 라 섬6 + 열린 바다 | 섬6 i6-l28-u1 d5 (#820) | 7 | 31/31 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 25 | Animals of Uganda | `f1dba5bd-f22a-46a5-a143-316ff485a52b` | 라 섬6 + 열린 바다 | 섬6 i6-l28-u5 d5 (#840) | 7 | 41/41 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 26 | The Bounce | `1e608cea-13ac-4a16-ad77-a5b918f9dd91` | 라 섬6 + 열린 바다 | 섬6 i6-l30-u2 d5 (#885) | 8 | 28/41 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 27 | Akadeli's Lucky Day | `ae50013a-3889-41cf-a362-f199d49d2fd2` | 라 섬6 + 열린 바다 | 섬6 i6-l27-u2 d5 (#795) | 8 | 27/27 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 28 | What If? | `e1f57771-2ec4-4dda-bbbd-bb151ab9b872` | 라 섬6 + 열린 바다 | 섬6 i6-l30-u2 d5 (#885) | 8 | 19/19 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 31 | Why Hippos Have No Hair | `98f28883-74ec-4356-8666-dc444f22f4ab` | 라 섬6 + 열린 바다 | 섬6 i6-l29-u3 d5 (#860) | 9 | 25/25 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 32 | Ah! Football! | `3ef9e7c8-09d8-4b49-8e2e-d42d8cbff374` | 라 섬6 + 열린 바다 | 섬6 i6-l26-u4 d5 (#775) | 9 | 34/34 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 33 | Elephant's nose | `c0d363e1-1490-4b9b-9bfa-c97f42dc0d1e` | 라 섬6 + 열린 바다 | 섬6 i6-l28-u4 d5 (#835) | 9 | 37/40 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 34 | Curious baby elephant | `59654648-761a-4d26-b9c4-b1a053b2749d` | 라 섬6 + 열린 바다 | 섬6 i6-l28-u5 d5 (#840) | 9 | 49/52 | 4 · 3 | 임시 | usage · question · premeet · text_picture |
| 35 | Thato’s Birthday Surprise | `e0574227-4425-4d72-bd59-c9fe9359c81c` | 라 섬6 + 열린 바다 | 섬6 i6-l28-u2 d5 (#825) | 10 | 17/17 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 36 | The Big Game: Friendship and Football | `f00e1c99-6922-4b28-9361-0e033b3989a7` | 라 섬6 + 열린 바다 | 섬6 i6-l30-u5 d5 (#900) | 11 | 24/24 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| 37 | Amara and animals | `4cd652fa-d087-4bfa-9169-36f58ab38957` | 라 섬6 + 열린 바다 | 섬6 i6-l30-u2 d5 (#885) | 11 | 29/29 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 38 | The Great Cake Contest | `a2b6ac8f-e963-4452-8bae-c62e89db96be` | 라 섬6 + 열린 바다 | 섬6 i6-l27-u4 d5 (#805) | 11 | 32/32 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 39 | Baby Giraffe and the Sun | `eb3680ba-b854-4a55-ad6c-01d92c7fc117` | 라 섬6 + 열린 바다 | 섬6 i6-l26-u3 d5 (#770) | 11 | 42/49 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 40 | We Are All Animals | `9c2a5650-e605-45dc-bf2a-ca84b0d17732` | 라 섬6 + 열린 바다 | 섬6 i6-l27-u2 d5 (#795) | 11 | 67/70 | 5 · 5 | 임시 | usage · question · premeet · text_picture |
| 41 | Adun, the Beautiful | `416602f2-dedd-45af-9269-b917f83817fc` | 라 섬6 + 열린 바다 | 섬6 i6-l30-u4 d5 (#895) | 12 | 32/32 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 42 | My first pair of shoes | `5dbc7ccc-673d-4329-907c-99f15dd0ad69` | 라 섬6 + 열린 바다 | 섬6 i6-l27-u4 d5 (#805) | 14 | 34/34 | 3 · 3 | 임시 | usage · question · text_picture |
| 43 | The blacksmith's dilemma | `b9ef7bdf-6fb9-4262-a104-174222254081` | 라 섬6 + 열린 바다 | 섬6 i6-l29-u2 d5 (#855) | 15 | 52/52 | 4 · 4 | 임시 | usage · question · premeet · text_picture |
| 44 | Little mouse with fur | `8291e988-6ab7-4620-ae8e-7e7434652b76` | 라 섬6 + 열린 바다 | 섬6 i6-l26-u5 d5 (#780) | 16 | 58/59 | 5 · 5 | 임시 | usage · question · premeet · text_picture |
| 56 | Aku and her ice cream | `06886f0b-787c-42bc-a09a-58b5b04cc72f` | 라 섬6 + 열린 바다 | 섬6 i6-l30-u1 d5 (#880) | 16 | 77/81 | 6 · 6 | 임시 | usage · question · premeet · text_picture |
| 57 | How Ant Saved Dove | `c9b8751f-33a7-4f3d-b0eb-2c9c4cbbd77e` | 라 섬6 + 열린 바다 | 섬6 i6-l26-u5 d5 (#780) | 17 | 45/45 | 4 · 4 | 임시 | usage · question · premeet · text_picture |
| 58 | Bohlale's adventure | `099fec28-3982-455e-a66c-1dc3daa8e0b6` | 라 섬6 + 열린 바다 | 섬6 i6-l27-u1 d5 (#790) | 17 | 67/67 | 5 · 5 | 임시 | usage · question · premeet · text_picture |
| 59 | The Adventures of Mboza and her Rooster | `88c8a947-9dbe-4cf8-a671-c2146b15b538` | 라 섬6 + 열린 바다 | 섬6 i6-l29-u5 d5 (#870) | 17 | 75/88 | 6 · 6 | 임시 | usage · question · premeet · text_picture |
| 60 | A Book for Puchku | `99a29068-b598-42c1-a4f2-b0eeda53e930` | 라 섬6 + 열린 바다 | 섬6 i6-l27-u2 d5 (#795) | 18 | 87/89 | 7 · 7 | 임시 | usage · question · premeet · text_picture |
| 61 | Goodnight, Tinku! | `25a1a127-719c-4834-a446-3c5617489b72` | 라 섬6 + 열린 바다 | 섬6 i6-l26-u5 d5 (#780) | 19 | 65/77 | 5 · 5 | 임시 | usage · question · premeet · text_picture |
| 62 | A Tiny Seed | `ada1c8d2-c025-497c-b1d7-3d069f2ba23d` | 라 섬6 + 열린 바다 | 섬6 i6-l27-u5 d5 (#810) | 20 | 40/40 | 3 · 3 | 임시 | usage · question · premeet · text_picture |
| 63 | Anansi and Vulture | `40a33d8e-85bd-4f5c-9867-a3b1afcfd890` | 라 섬6 + 열린 바다 | 섬6 i6-l29-u4 d5 (#865) | 20 | 51/52 | 4 · 4 | 임시 | usage · question · premeet · text_picture |
| 64 | The Grand Patch Up | `eb881fcd-fcd0-4e07-bc71-d47d943ae223` | 라 섬6 + 열린 바다 | 섬6 i6-l30-u2 d5 (#885) | 20 | 51/51 | 4 · 4 | 임시 | usage · question · premeet · text_picture |
| 65 | May Searches for the Sea | `ccab4d0b-3a6b-4331-8214-c48b43c57f5d` | 라 섬6 + 열린 바다 | 섬6 i6-l29-u2 d5 (#855) | 20 | 66/69 | 5 · 5 | 임시 | usage · question · premeet · text_picture |
| 67 | Brushing Is No Fun! | `3ceacdef-a465-4cff-9ad7-7fc1204320ad` | 라 섬6 + 열린 바다 | 섬6 i6-l30-u5 d5 (#900) | 23 | 84/89 | 6 · 6 | 임시 | usage · question · premeet · text_picture |
| 68 | My first day at the market | `394668a2-3a88-47b1-b98d-b0fe99fa58ec` | 라 섬6 + 열린 바다 | 섬6 i6-l27-u2 d5 (#795) | 24 | 68/68 | 5 · 5 | 임시 | usage · question · premeet · text_picture |
| 69 | Is This My Home? | `b0041690-5994-46aa-b46f-eff9bf36173b` | 라 섬6 + 열린 바다 | 섬6 i6-l28-u3 d5 (#830) | 24 | 89/95 | 7 · 7 | 임시 | usage · question · premeet · text_picture |
| 71 | The Storybook Princess | `333b1000-334b-4550-853e-aa6bac2b3b1e` | 라 섬6 + 열린 바다 | 섬6 i6-l27-u1 d5 (#790) | 26 | 102/116 | 8 · 7 | 임시 | usage · question · premeet · text_picture |
| 72 | Sister! Sister! Where Does the Sun Go at Night? | `24538828-d7c3-484a-8e6e-5db48cfd1715` | 라 섬6 + 열린 바다 | 섬6 i6-l26-u1 d5 (#760) | 27 | 45/55 | 4 · 4 | 임시 | usage · question · premeet · text_picture |
| 73′ | Sister Where Does the Sun Go at Night? | `71dac5c6-23dc-4126-a4e8-5d77601dc618` | 라 섬6 + 열린 바다 | 섬6 i6-l26-u1 d5 (#760) | 27 | 45/55 | 4 · 1 | 임시 | usage · question · premeet · text_picture |
| 75′ | My Big Sister Can See Dragons | `a58b7e4d-a2fc-4254-af13-b6c062ab2019` | 라 섬6 + 열린 바다 | 섬6 i6-l27-u2 d5 (#795) | 38 | 106/106 | 8 · 8 | 임시 | usage · question · premeet · text_picture |
| 78′ | The Soil | `5c25657f-f52d-4e96-be8b-175c5df6c546` | 라 섬6 | 섬6 i6-l30-u2 d5 (#885) | 3 | 17/17 | 2 · 2 | 임시 | usage · question · premeet · text_picture |
| | **소계 45권** | | | | 평균 13.8 | 2082 | 169 · 164 | | |

### 열린 바다 — 0권

| 차례 | 제목 | bookId | 기여 | 처음 열리는 섬/코스 | 눌러 들을 낱말 | 문장 | 낭독 요청(단독·80권 안) | 연출표 | 다른 미충족 |
|---:|---|---|---|---|---:|---:|---|---|---|
| | **소계 0권** | | | | 평균 - | 0 | 0 · 0 | | |

′ = 셋 다 채운 뒤 여유분(2단). 문장 = 또렷한 벌 대상(되풀이 제외)/연출표 문장.

## 대기열에 있으나 대기열만으로는 또렷한 벌이 다 갖춰지지 않는 책 0권(후보에서 뺌)

구간을 바꾸는 책 0권 — 빠진 문장(장부·대기열에 없는 또렷한 벌) 요청 합 0. 고른 80권 + 이 책들의 빠진 문장까지 채우면 재고: 다 98 · 라 섬6 75 · 열린 바다 153.

| 제목 | bookId | 지금 → 낭독 뒤 | 바다 | 빠진 조각 · 요청 | 연출표 |
|---|---|---|---|---|---|

## 권리·아이용에 막혀 뺀 후보 0권

없음

## 안 고른 후보 45권(눌러 들을 낱말 순 위 30)

The fish that couldn’t swim(다(섬4~5) · 4낱말 · 0요청) · Bunty and Bubbly(라 섬6 · 4낱말 · 2요청) · Cat & Dog: Dog Is Cold(다(섬4~5) · 4낱말 · 4요청) · Nema buys thread(다(섬4~5) · 4낱말 · 3요청) · Lazy Anansi(다(섬4~5) · 4낱말 · 2요청) · Busy Mother Hen(다(섬4~5) · 4낱말 · 2요청) · Who is our friend?(다(섬4~5) · 4낱말 · 2요청) · Who Ate My Hat?(다(섬4~5) · 4낱말 · 2요청) · The lost laugh(다(섬4~5) · 5낱말 · 2요청) · Puppy's Birthday Party(다(섬4~5) · 5낱말 · 2요청) · Dance, Mihlali!(다(섬4~5) · 5낱말 · 2요청) · Where is Thabo?(다(섬4~5) · 5낱말 · 2요청) · Learning to Count(다(섬4~5) · 5낱말 · 2요청) · And Also!(라 섬6 · 6낱말 · 3요청) · Catch That Cat!(라 섬6 · 6낱말 · 3요청) · Bako goes hunting(다(섬4~5) · 7낱말 · 2요청) · The race(다(섬4~5) · 7낱말 · 2요청) · Baby Mosquito(다(섬4~5) · 7낱말 · 2요청) · Talking about the earth(라 섬6 · 7낱말 · 2요청) · Tlotlego’s Tea Party(라 섬6 · 7낱말 · 3요청) · Papa and the Snake(라 섬6 · 7낱말 · 3요청) · A trip to the tap(라 섬6 · 7낱말 · 3요청) · Khalai talks to plants(다(섬4~5) · 7낱말 · 2요청) · Aaloo-Maaloo-Kaaloo(다(섬4~5) · 7낱말 · 2요청) · Best Friends(다(섬4~5) · 7낱말 · 3요청) · Tone’s Big Drop(라 섬6 · 8낱말 · 3요청) · The day the Sun went away(다(섬4~5) · 8낱말 · 2요청) · Big blue bus(다(섬4~5) · 8낱말 · 4요청) · Mme Maneo\'s Pumpkin(다(섬4~5) · 9낱말 · 5요청) · Who Took My Shoe?(다(섬4~5) · 9낱말 · 3요청)

## 근사·가정

- 15차 엔진 그대로(names-listen.mts 13~526행) · 이름 판정·300·빈도·시작 대조 = 15차 575권 고정(--base-ids · 대조 통과). 그 뒤 생긴 쪽 글 책 10권은 평가에만(Is a Toy Inside? · Mail Is Here! · Is a Hero Here? · The Sea and the Snow · Is the Ring Here? · My Pencil and My Page · Is It a Toy? · The King and the Camp · The Daughter Can Dance · A Nose Inside the Box).
- 들으며 읽기 95% = 섬 4 첫 코스(456)부터, 낭독 있는 책만, 혼자 읽기 셈(이름 앎 · 300 · 묶기)이 문턱 이상이면 그 코스에서 연다. 섬 1~3 은 읽어 주기 95% · 혼자 98% 그대로.
- 시작 재고 = 지금 낭독 완성(DB 꾸러미 narrationComplete 96권) + 대기열(queued)이 끝나면 또렷한 벌 모든 문장이 갖춰지는 책 82권. 후보 = 그 밖이고 대기열(queued·blocked) 조각에 없는 책 중 낭독을 더하면 구간이 바뀌거나 열린 바다에 드는 책.
- 권리·아이용(band-stock ageBand=kids && licenseOk, 또는 관문 사유 kids_rights)에 막힌 후보는 고르지 않고 따로 표시한다(어차피 못 엶).
- 고르기 = 탐욕: 1단은 아직 모자란 구간을 채우는 수(다·라 섬6·바다 · 둘 다면 2 · 채운 구간을 최소 밑으로 떨어뜨리면 −2)가 큰 책, 셋 다 채운 뒤 N 권까지는 구간 하나라도 더하는 책(여유). 같은 이득이면 눌러 들을 낱말 적은 책 → 요청 적은 책 → bookId. 구간별 몫은 비례 배분이 아니라 이 탐욕의 결과다.
- 눌러 들을 낱말 = 열리는 코스 시점 모르는 묶음 열쇠(타입) 수 · 이름·기능어 42 제외(15차 pressStats 와 같음).
- 요청 수 = main cli.mjs buildScope(또렷한 벌만 · 글 검사 · 장부 ledger.json 열쇠 dedupe · assemble: 문장 14개 이하 · 요청 6분 이하 · config.mjs/cast quota). 연출표 = narration-directions.json + publishDirections 의 *-directions.json(같은 책이면 앞 파일), 없으면 꾸러미 page_words 를 draftDirection 으로 나눈 임시 연출표(또렷한 벌은 늘 Sulafat 한 목소리·CLEAR_STYLE). 「80권 함께」는 책 사이 같은 열쇠(같은 글)도 한 번만.
- 날짜 = 하루 90요청(생산 70 + 고침 20 한 줄) · 시작 2026-12-25 · 지금 대기열 queued(시험 길 뺌) 393요청을 book-order 차례로 앞에 둠. (가) 새 요청을 그 뒤 · (나) 차례 3000 앞(섬 2·3 이야기 57편 뒤 · 책 없는 조각 앞) 197요청 뒤, 나머지 196요청 앞. 고침 넣음 = 모든 요청을 1+고침 비율(0.882 = fix 길 411 / 보낸 생산 466)로 셈.
- $ = 요청 초 × 25 토큰/초 × $9/1M · 2027-01-01 부터 두 배. 고침 넣음 줄은 고침 요청도 같은 크기로 어림(상한 쪽).
- 재고는 「가진 책」 기준 — 낭독 말고 다른 관문 조건(질문·미리 만나기 등)은 「다른 미충족」 칸에 참고로만. 학습 효과는 재지 않았다.
