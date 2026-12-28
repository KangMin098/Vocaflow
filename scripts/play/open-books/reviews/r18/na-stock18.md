# 구간 나 재고 — 17차 지시 4(읽기만)

만든 것: `scripts/play/open-books/na-stock-r17.mts` · 시각 주입 2026-12-25T00:00:00.000Z · 결과 `reviews/r17/na-stock.json`

## 요약

- 16차 「나 8」 재현: 15차 575권 코스 셈 base_island 2·3 = **8권**(섬2 1 · 섬3 7) — 「가진 책」(쪽 글 · 코스 낱말로 읽힘) 기준이지 개발 열림이 아니다. 이 8권 중 지금 개발 열림 나 재고에 든 책 0권.
- **지금(개발 열림)**: 나 재고 **10권**(섬2 고름 10 · 섬3 고름 0) · 나 그룹 전체 10(쓰임 구간이 섬 2·3 밖이라 못 고르는 0).
- **57편 다 열린 뒤**: 나 재고 **57권**(섬2 고름 57 · 섬3 고름 27) · 나 그룹 57. 최소 40 대비 채움.
- 낭독만 채우고 개발 발행 전(A): 나 재고 10권 — 47편은 지금 dev_gates 가 비어 관문(gate)이 남는다. 위 「열린 뒤」는 개발 발행까지 한 경우(B).
- **섬 3 아이에게 고를 책 27권**: 섬 3 유닛 자체 이야기 27편의 쓰임 판정이 1-2 뿐이라 devOpenForIsland(3)(쓰임 3-4)에 안 든다 — 이 책들은 섬 2 아이 쪽으로만 나온다. 3-4 를 가졌다면(참고 C) 섬2 57 · 섬3 27.
- 57편 = 오늘 열린 10 + 낭독 대기 47(own57.txt 57 − 16차 가정 10 제목). 57편 중 열린 뒤 나 재고에 드는 책 57 · 안 드는 책 0.
- 열린 뒤 0권 유닛 3개 / 60 (섬2 0 · 섬3 3).

## 기준

- r16_eight: 16차 「나 8」 = 15차 listen-threshold.json books_rows 의 base_island 2·3 — 쪽 글 있는 575권을 코스 낱말 셈(섬 1~3 읽어 주기 95% · 혼자 98%)으로 처음 읽히는 섬에 놓은 「가진 책」 수. 낭독·쓰임·관문(개발 열림)과 무관. 585권 18 = 같은 셈에 오늘 쪽 글 생긴 섬 2 이야기 10권을 더한 것.
- dev_open: 개발 열림 = devOpenOf(loadStockBooks()) — 읽어 줄 책 관문(조건 일곱) 또는 그림 산책 관문 통과 + 그 관문 개발 발행(dev_gates).
- na_group: 구간 나(그룹) = 개발 열림 중 groups 에 나(꾸러미 elements.level 2·3).
- na_reach: 나 재고(이 보고의 주 수) = devOpenForIsland(섬2) ∪ devOpenForIsland(섬3) — 나 그룹이면서 쓰임 판정 구간에 1-2(섬 2) 또는 3-4(섬 3). 한 책은 한 번만.
- after: 열린 뒤(주) = 57편(own57 = 오늘 열린 10 + 낭독 대기 47)의 또렷한 벌 모든 문장 완성 + 읽어 줄 책 관문 개발 발행(dev_gates — 오늘 10권이 거친 마지막 단계) 가정 · 관문 사유는 narration.clear_all 만 제거 · 다른 사유는 남김. 57편 밖 책은 지금 그대로. 낭독만 채운 경우(A)는 after_narration_only.
- unit: 유닛 = 자체 이야기는 library_books.curation_metadata.own_story.unit · 그 밖은 15차 base_open 코스가 든 유닛(unit-fit-steps-isl23.json courses 범위) · 둘 다 없으면 미배정.
- target: 나 최소 40 · 쉬운 책 최소 10(쉬움 판정은 앱 몫 — 여기서 재지 않음). 유닛별 목표는 정본에 없음 → 모자란 수를 열린 뒤 0권 유닛부터 한 권씩 배정(추천).

## 입력 · sha256

| 파일 | sha256 |
|---|---|
| `C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/r15/own57.txt` | `e696ecb4ff0c6c087fd7796ff435eb6a047e02f9804f4661489eed8f41d27024` |
| `D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue/queue.json` | `78c2e0002494f6b81ab52714e048d9bdfa49bcf77b9e54010afa6d44cfce378a` |
| `D:\workspace\Vocaflow-play-method-admin\scripts\play\own-stories\unit-fit-steps-isl23.json` | `f236be0230a8fdb21be6a625f1a3d76e74eba11301f75065828f04111e7b54dd` |
| `D:\workspace\Vocaflow-play-method-admin\scripts\play\open-books\reviews\r15\listen-threshold.json` | `5f9188783505df9a2a2e7164ba2fb66001e198afd3baf5e20aeb6dfe105bd98c` |
| `D:\workspace\Vocaflow-play-method-admin\scripts\play\open-books\reviews\r16\narration-80.json` | `98c9d8c9b850cafb3f2f48d420499753c40dce920d4733c1400e65c76fd2f4a0` |
| `D:\workspace\Vocaflow-play-method-admin\scripts\play\open-books\reviews\r15\publish-books-27.txt` | `6650f4ca6d726805914e0631cb05b72a0f77382ae2ab9b4ddf56811e93992fcd` |

## 16차 「8」(15차 575권 코스 셈)

| 제목 | 섬 | 처음 코스 | 유닛 | 꾸러미 level | 지금 개발 열림 나 |
|---|---:|---:|---|---:|---|
| Friends | 3 | 371 | i3-l13-u2 | 2 | 아니오 |
| Snack Party ★ | 3 | 371 | i3-l13-u2 | 1 | 아니오 |
| Water | 3 | 381 | i3-l13-u4 | 2 | 아니오 |
| My Family ★ | 3 | 371 | i3-l13-u2 | 1 | 아니오 |
| My Aunt Sells Fish | 2 | 296 | i2-l10-u5 | 2 | 아니오 |
| Island Review ★ | 3 | 411 | i3-l14-u4 | 1 | 아니오 |
| Garden Trip ★ | 3 | 411 | i3-l14-u4 | 1 | 아니오 |
| Feet Go ★ | 3 | 406 | i3-l14-u3 | 1 | 아니오 |

## 지금 · 열린 뒤 책 목록

### 지금 나 재고 — 10권

| 제목 | level | 쓰임 구간 | 유닛 | 57편 |
|---|---:|---|---|---|
| Is a Toy Inside? | 2 | 1-2 | i2-l06-u6 | opened10 |
| Mail Is Here! | 2 | 1-2 | i2-l07-u4 | opened10 |
| Is a Hero Here? | 2 | 1-2 | i2-l07-u3 | opened10 |
| The Sea and the Snow | 2 | 1-2 | i2-l06-u1 | opened10 |
| Is the Ring Here? | 2 | 1-2 | i2-l07-u6 | opened10 |
| My Pencil and My Page | 2 | 1-2 | i2-l06-u4 | opened10 |
| Is It a Toy? | 2 | 1-2 | i2-l06-u3 | opened10 |
| The King and the Camp | 2 | 1-2 | i2-l07-u1 | opened10 |
| The Daughter Can Dance | 2 | 1-2 | i2-l07-u5 | opened10 |
| A Nose Inside the Box | 2 | 1-2 | i2-l06-u5 | opened10 |

### 열린 뒤 나 재고 — 57권

| 제목 | level | 쓰임 구간 | 유닛 | 57편 |
|---|---:|---|---|---|
| I Want a Kind Friend | 3 | 1-2,3-4 | i3-l12-u5 | wait47 |
| A Gray Day | 3 | 1-2,3-4 | i3-l14-u1 | wait47 |
| Is the Puppy Home Alone? | 3 | 1-2,3-4 | i3-l13-u3 | wait47 |
| The Man and the Map | 2 | 1-2 | i2-l10-u1 | wait47 |
| The Girl and the Gold | 2 | 1-2 | i2-l08-u1 | wait47 |
| Come and Kick! | 3 | 1-2,3-4 | i3-l11-u5 | wait47 |
| The Elephant and Me | 2 | 1-2 | i2-l07-u2 | wait47 |
| Is It My Hobby? | 2 | 1-2 | i2-l08-u2 | wait47 |
| Is the Market Far? | 3 | 1-2,3-4 | i3-l15-u1 | wait47 |
| My Good Day | 3 | 1-2,3-4 | i3-l14-u6 | wait47 |
| Can I Pick the Gold? | 3 | 1-2,3-4 | i3-l11-u6 | wait47 |
| Can I Draw It? | 3 | 1-2,3-4 | i3-l12-u3 | wait47 |
| Is a Toy Inside? | 2 | 1-2 | i2-l06-u6 | opened10 |
| Can I Choose My Lunch? | 3 | 1-2,3-4 | i3-l11-u2 | wait47 |
| An Autumn Party | 3 | 1-2,3-4 | i3-l15-u6 | wait47 |
| A Nice Place to Skate | 3 | 1-2,3-4 | i3-l13-u6 | wait47 |
| The Queen and the Fox | 2 | 1-2 | i2-l09-u3 | wait47 |
| Sell, Sell, Sell! | 2 | 1-2 | i2-l10-u5 | wait47 |
| Mail Is Here! | 2 | 1-2 | i2-l07-u4 | opened10 |
| Is a Hero Here? | 2 | 1-2 | i2-l07-u3 | opened10 |
| I Want to Draw Autumn | 3 | 1-2,3-4 | i3-l15-u4 | wait47 |
| The Yellow Bus | 2 | 1-2 | i2-l10-u4 | wait47 |
| I Am a Bee | 2 | 1-2 | i2-l08-u5 | wait47 |
| The Sea and the Snow | 2 | 1-2 | i2-l06-u1 | opened10 |
| The Robot and the Soup | 2 | 1-2 | i2-l09-u5 | wait47 |
| The Kid Can Win | 2 | 1-2 | i2-l10-u2 | wait47 |
| The Evening Song | 3 | 1-2,3-4 | i3-l12-u1 | wait47 |
| Lunch at the Beach | 3 | 1-2,3-4 | i3-l14-u2 | wait47 |
| It Is Time to Hike | 3 | 1-2,3-4 | i3-l13-u2 | wait47 |
| Jump at the Zoo | 2 | 1-2 | i2-l09-u1 | wait47 |
| I Want Good Soup | 3 | 1-2,3-4 | i3-l14-u4 | wait47 |
| The Lion and the Letter | 2 | 1-2 | i2-l08-u4 | wait47 |
| The Woman at the Window | 2 | 1-2 | i2-l09-u2 | wait47 |
| My Uncle and a Puppy | 2 | 1-2 | i2-l08-u3 | wait47 |
| I Am Mad | 2 | 1-2 | i2-l10-u6 | wait47 |
| Is the Ring Here? | 2 | 1-2 | i2-l07-u6 | opened10 |
| We Plan to Travel | 3 | 1-2,3-4 | i3-l12-u6 | wait47 |
| My Pencil and My Page | 2 | 1-2 | i2-l06-u4 | opened10 |
| Is It a Toy? | 2 | 1-2 | i2-l06-u3 | opened10 |
| We Make a Cake | 3 | 1-2,3-4 | i3-l13-u1 | wait47 |
| The King and the Camp | 2 | 1-2 | i2-l07-u1 | opened10 |
| Up the Mountain | 2 | 1-2 | i2-l09-u4 | wait47 |
| I Want to Play a Game | 3 | 1-2,3-4 | i3-l13-u5 | wait47 |
| Stop and Smile! | 3 | 1-2,3-4 | i3-l12-u4 | wait47 |
| Show Me a Ship! | 3 | 1-2,3-4 | i3-l11-u1 | wait47 |
| Uncle and the Puppy | 2 | 1-2 | i2-l08-u6 | wait47 |
| Is It My Sock? | 2 | 1-2 | i2-l10-u3 | wait47 |
| Hurry, Hurry! | 3 | 1-2,3-4 | i3-l15-u3 | wait47 |
| I Introduce My Robot | 3 | 1-2,3-4 | i3-l13-u4 | wait47 |
| My Aunt and Her Album | 2 | 1-2 | i2-l06-u2 | wait47 |
| Morning! Can You Sing? | 3 | 1-2,3-4 | i3-l11-u4 | wait47 |
| The Daughter Can Dance | 2 | 1-2 | i2-l07-u5 | opened10 |
| A Big Zoo | 2 | 1-2 | i2-l09-u6 | wait47 |
| Party Day | 3 | 1-2,3-4 | i3-l15-u5 | wait47 |
| My Sport at the Store | 3 | 1-2,3-4 | i3-l15-u2 | wait47 |
| A Clean Place to Play | 3 | 1-2,3-4 | i3-l12-u2 | wait47 |
| A Nose Inside the Box | 2 | 1-2 | i2-l06-u5 | opened10 |

### 참고: 개발 열림 · 쓰임 1-2/3-4 이지만 level 이 2·3 아님(나 밖) — 65권

| 제목 | level | 쓰임 구간 | 유닛 | 57편 |
|---|---:|---|---|---|
| Everyday Review | 1 | 1-2 | — |  |
| Is It a Bird? | 1 | 1-2 | — |  |
| The Sun and the Moon | 1 | 1-2 | — |  |
| The Sun, the Moon, and My Egg | 1 | 1-2 | — |  |
| Dog's Day | 1 | 1-2 | — |  |
| Animal Sounds | 1 | 1-2 | — |  |
| The Sun and the Moon | 1 | 1-2 | — |  |
| One, Two, Three | 1 | 1-2 | — |  |
| Breakfast | 1 | 1-2 | — |  |
| Josias goes shopping | 1 | 1-2 | — |  |
| Is This My Leg? | 1 | 1-2 | — |  |
| Pip Snack | 1 | 1-2 | — |  |
| I Can Run | 1 | 1-2 | — |  |
| I Run and I Sit | 1 | 1-2 | — |  |
| Snack Party | 1 | 1-2 | snack-party |  |
| This Is My Head | 1 | 1-2 | — |  |
| My Street | 1 | 1-2 | — |  |
| My Family and Our Car | 1 | 1-2 | — |  |
| My Family | 1 | 1-2 | my-family |  |
| Pip and the Yellow Bag | 1 | 1-2 | — |  |
| ABCD - A Nature Alphabet Book | 1 | 1-2 | — |  |
| Day with my doll | 1 | 1-2 | — |  |
| Opposite Play | 1 | 1-2 | — |  |
| I Lost My Puppy | 1 | 1-2 | — |  |
| The Sun and the Moon | 1 | 1-2 | — |  |
| I Like | 1 | 1-2 | — |  |
| Here Is My Bread | 1 | 1-2 | — |  |
| Big and Small | 1 | 1-2 | — |  |
| Sun, Rain, and Me | 1 | 1-2 | — |  |
| We Play to Learn | 1 | 1-2 | — |  |
| I know colours | 1 | 1-2 | — |  |
| My Happy Family | 1 | 1-2 | — |  |
| Bread and Milk | 1 | 1-2 | — |  |
| I Can Dress Myself! | 1 | 1-2 | — |  |
| The Little Red String | 1 | 1-2 | — |  |
| Feelings | 1 | 1-2 | — |  |
| Lost Toy | 1 | 1-2 | — |  |
| My Yellow Shoe | 1 | 1-2 | — |  |
| My Yellow Shoe | 1 | 1-2 | — |  |
| Island Review | 1 | 1-2 | island-review |  |
| I See a Mouse and My Shoe | 1 | 1-2 | — |  |
| A Hot Cup | 1 | 1-2 | — |  |
| Color Room | 1 | 1-2 | — |  |
| Here Is My Box | 1 | 1-2 | — |  |
| Pip Is Pink | 1 | 1-2 | — |  |
| Garden Trip | 1 | 1-2 | garden-trip |  |
| Big Small | 1 | 1-2 | — |  |
| Together Review | 1 | 1-2 | — |  |
| A Horse and a Mouse | 1 | 1-2 | — |  |
| One, Two, Three | 1 | 1-2 | — |  |
| I Am a Girl | 1 | 1-2 | — |  |
| Feet Go | 1 | 1-2 | feet-go |  |
| Rain or Sun, I Am Happy | 1 | 1-2 | — |  |
| My Hat and My Shoe | 1 | 1-2 | — |  |
| Family Trip | 1 | 1-2 | — |  |
| Day with my doll | 1 | 1-2 | — |  |
| Body Friends | 1 | 1-2 | — |  |
| My Little Garden | 1 | 1-2 | — |  |
| I like | 1 | 1-2 | — |  |
| My Ear | 1 | 1-2 | — |  |
| My Leg and Me | 1 | 1-2 | — |  |
| This Is My Arm | 1 | 1-2 | — |  |
| Animal Homes | 1 | 1-2 | — |  |
| Look Listen | 1 | 1-2 | — |  |
| My school uniform | 1 | 1-2 | — |  |

## 57편 한 권씩

| 묶음 | 제목 | level | 유닛 | 쓰임 구간 | 또렷한 벌 지금 | 대기열 clear(요청·조각·막힘) | 지금 미충족 | 열린 뒤 미충족 | 열린 뒤 고르는 섬 |
|---|---|---:|---|---|---|---|---|---|---|
| 열린 10 | The Sea and the Snow | 2 | i2-l06-u1 | 1-2 | 17/17 | 0·0·0 | 없음 | 없음 | 2 |
| 대기 47 | My Aunt and Her Album | 2 | i2-l06-u2 | 1-2 | — | 1·1·0 | narration,gate | 없음 | 2 |
| 열린 10 | Is It a Toy? | 2 | i2-l06-u3 | 1-2 | 15/15 | 0·0·0 | 없음 | 없음 | 2 |
| 열린 10 | My Pencil and My Page | 2 | i2-l06-u4 | 1-2 | 16/16 | 0·0·0 | 없음 | 없음 | 2 |
| 열린 10 | A Nose Inside the Box | 2 | i2-l06-u5 | 1-2 | 14/14 | 0·0·0 | 없음 | 없음 | 2 |
| 열린 10 | Is a Toy Inside? | 2 | i2-l06-u6 | 1-2 | 17/17 | 0·0·0 | 없음 | 없음 | 2 |
| 열린 10 | Is a Hero Here? | 2 | i2-l07-u3 | 1-2 | 15/15 | 0·0·0 | 없음 | 없음 | 2 |
| 열린 10 | Mail Is Here! | 2 | i2-l07-u4 | 1-2 | 16/16 | 0·0·0 | 없음 | 없음 | 2 |
| 열린 10 | The Daughter Can Dance | 2 | i2-l07-u5 | 1-2 | 18/18 | 0·0·0 | 없음 | 없음 | 2 |
| 열린 10 | Is the Ring Here? | 2 | i2-l07-u6 | 1-2 | 15/15 | 0·0·0 | 없음 | 없음 | 2 |
| 대기 47 | The Girl and the Gold | 2 | i2-l08-u1 | 1-2 | — | 5·17·0 | narration,gate | 없음 | 2 |
| 대기 47 | Is It My Hobby? | 2 | i2-l08-u2 | 1-2 | — | 4·15·0 | narration,gate | 없음 | 2 |
| 대기 47 | My Uncle and a Puppy | 2 | i2-l08-u3 | 1-2 | — | 4·14·0 | narration,gate | 없음 | 2 |
| 대기 47 | I Am a Bee | 2 | i2-l08-u5 | 1-2 | — | 5·17·0 | narration,gate | 없음 | 2 |
| 대기 47 | Uncle and the Puppy | 2 | i2-l08-u6 | 1-2 | — | 4·13·0 | narration,gate | 없음 | 2 |
| 대기 47 | Jump at the Zoo | 2 | i2-l09-u1 | 1-2 | — | 4·14·0 | narration,gate | 없음 | 2 |
| 대기 47 | The Woman at the Window | 2 | i2-l09-u2 | 1-2 | — | 3·12·0 | narration,gate | 없음 | 2 |
| 대기 47 | The Queen and the Fox | 2 | i2-l09-u3 | 1-2 | — | 4·14·0 | narration,gate | 없음 | 2 |
| 대기 47 | Up the Mountain | 2 | i2-l09-u4 | 1-2 | — | 4·15·0 | narration,gate | 없음 | 2 |
| 대기 47 | The Robot and the Soup | 2 | i2-l09-u5 | 1-2 | — | 5·17·0 | narration,gate | 없음 | 2 |
| 대기 47 | A Big Zoo | 2 | i2-l09-u6 | 1-2 | — | 3·11·0 | narration,gate | 없음 | 2 |
| 대기 47 | The Man and the Map | 2 | i2-l10-u1 | 1-2 | — | 5·17·0 | narration,gate | 없음 | 2 |
| 대기 47 | The Kid Can Win | 2 | i2-l10-u2 | 1-2 | — | 4·13·0 | narration,gate | 없음 | 2 |
| 대기 47 | Is It My Sock? | 2 | i2-l10-u3 | 1-2 | — | 2·8·0 | narration,gate | 없음 | 2 |
| 대기 47 | The Yellow Bus | 2 | i2-l10-u4 | 1-2 | — | 4·15·0 | narration,gate | 없음 | 2 |
| 대기 47 | I Am Mad | 2 | i2-l10-u6 | 1-2 | — | 3·12·0 | narration,gate | 없음 | 2 |
| 열린 10 | The King and the Camp | 2 | i2-l07-u1 | 1-2 | 19/19 | 0·0·0 | 없음 | 없음 | 2 |
| 대기 47 | The Elephant and Me | 2 | i2-l07-u2 | 1-2 | — | 0·0·0 | narration,gate | 없음 | 2 |
| 대기 47 | The Lion and the Letter | 2 | i2-l08-u4 | 1-2 | — | 5·17·0 | narration,gate | 없음 | 2 |
| 대기 47 | Sell, Sell, Sell! | 2 | i2-l10-u5 | 1-2 | — | 4·13·0 | narration,gate | 없음 | 2 |
| 대기 47 | Show Me a Ship! | 3 | i3-l11-u1 | 1-2,3-4 | — | 3·11·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | Can I Choose My Lunch? | 3 | i3-l11-u2 | 1-2,3-4 | — | 4·15·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | Come and Kick! | 3 | i3-l11-u5 | 1-2,3-4 | — | 3·12·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | Can I Pick the Gold? | 3 | i3-l11-u6 | 1-2,3-4 | — | 4·13·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | The Evening Song | 3 | i3-l12-u1 | 1-2,3-4 | — | 5·18·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | Can I Draw It? | 3 | i3-l12-u3 | 1-2,3-4 | — | 5·17·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | Stop and Smile! | 3 | i3-l12-u4 | 1-2,3-4 | — | 4·15·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | I Want a Kind Friend | 3 | i3-l12-u5 | 1-2,3-4 | — | 4·16·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | We Plan to Travel | 3 | i3-l12-u6 | 1-2,3-4 | — | 4·16·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | It Is Time to Hike | 3 | i3-l13-u2 | 1-2,3-4 | — | 5·17·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | I Introduce My Robot | 3 | i3-l13-u4 | 1-2,3-4 | — | 5·16·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | I Want to Play a Game | 3 | i3-l13-u5 | 1-2,3-4 | — | 4·12·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | Lunch at the Beach | 3 | i3-l14-u2 | 1-2,3-4 | — | 5·16·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | My Good Day | 3 | i3-l14-u6 | 1-2,3-4 | — | 4·15·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | Is the Market Far? | 3 | i3-l15-u1 | 1-2,3-4 | — | 4·15·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | My Sport at the Store | 3 | i3-l15-u2 | 1-2,3-4 | — | 5·16·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | Hurry, Hurry! | 3 | i3-l15-u3 | 1-2,3-4 | — | 4·14·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | I Want to Draw Autumn | 3 | i3-l15-u4 | 1-2,3-4 | — | 3·11·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | Party Day | 3 | i3-l15-u5 | 1-2,3-4 | — | 3·11·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | An Autumn Party | 3 | i3-l15-u6 | 1-2,3-4 | — | 3·8·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | Morning! Can You Sing? | 3 | i3-l11-u4 | 1-2,3-4 | — | 3·11·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | A Clean Place to Play | 3 | i3-l12-u2 | 1-2,3-4 | — | 4·15·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | We Make a Cake | 3 | i3-l13-u1 | 1-2,3-4 | — | 5·19·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | Is the Puppy Home Alone? | 3 | i3-l13-u3 | 1-2,3-4 | — | 3·10·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | A Nice Place to Skate | 3 | i3-l13-u6 | 1-2,3-4 | — | 4·15·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | A Gray Day | 3 | i3-l14-u1 | 1-2,3-4 | — | 4·15·0 | narration,gate | 없음 | 2·3 |
| 대기 47 | I Want Good Soup | 3 | i3-l14-u4 | 1-2,3-4 | — | 4·15·0 | narration,gate | 없음 | 2·3 |

## 유닛별(섬 2·3 · 60유닛)

| 유닛 | id | 제목 | 지금 | 열린 뒤 | 57편 중 이 유닛 |
|---|---|---|---:|---:|---:|
| 2-1 | `i2-l06-u1` | s 소리 | 1 | 1 | 1 |
| 2-2 | `i2-l06-u2` | a 소리 | 0 | 1 | 1 |
| 2-3 | `i2-l06-u3` | t 소리 | 1 | 1 | 1 |
| 2-4 | `i2-l06-u4` | p 소리 | 1 | 1 | 1 |
| 2-5 | `i2-l06-u5` | i·n 소리 | 1 | 1 | 1 |
| 2-6 | `i2-l06-u6` | s a t p i n 되짚기 | 1 | 1 | 1 |
| 2-7 | `i2-l07-u1` | c·k 소리 | 1 | 1 | 1 |
| 2-8 | `i2-l07-u2` | e 소리 | 0 | 1 | 1 |
| 2-9 | `i2-l07-u3` | h 소리 | 1 | 1 | 1 |
| 2-10 | `i2-l07-u4` | r·m 소리 | 1 | 1 | 1 |
| 2-11 | `i2-l07-u5` | d 소리 | 1 | 1 | 1 |
| 2-12 | `i2-l07-u6` | c k e h r m d 되짚기 | 1 | 1 | 1 |
| 2-13 | `i2-l08-u1` | g 소리 | 0 | 1 | 1 |
| 2-14 | `i2-l08-u2` | o 소리 | 0 | 1 | 1 |
| 2-15 | `i2-l08-u3` | u 소리 | 0 | 1 | 1 |
| 2-16 | `i2-l08-u4` | l·f 소리 | 0 | 1 | 1 |
| 2-17 | `i2-l08-u5` | b 소리 | 0 | 1 | 1 |
| 2-18 | `i2-l08-u6` | g o u l f b 되짚기 | 0 | 1 | 1 |
| 2-19 | `i2-l09-u1` | j·z 소리 | 0 | 1 | 1 |
| 2-20 | `i2-l09-u2` | w·v 소리 | 0 | 1 | 1 |
| 2-21 | `i2-l09-u3` | y·x·qu 소리 | 0 | 1 | 1 |
| 2-22 | `i2-l09-u4` | 글자 이름 A~M | 0 | 1 | 1 |
| 2-23 | `i2-l09-u5` | 글자 이름 N~Z | 0 | 1 | 1 |
| 2-24 | `i2-l09-u6` | j z w v y x qu · 글자 이름 되짚기 | 0 | 1 | 1 |
| 2-25 | `i2-l10-u1` | 짧은 a 이어 읽기 | 0 | 1 | 1 |
| 2-26 | `i2-l10-u2` | 짧은 i 이어 읽기 | 0 | 1 | 1 |
| 2-27 | `i2-l10-u3` | 짧은 o 이어 읽기 | 0 | 1 | 1 |
| 2-28 | `i2-l10-u4` | 짧은 u 이어 읽기 | 0 | 1 | 1 |
| 2-29 | `i2-l10-u5` | 짧은 e 이어 읽기 | 0 | 1 | 1 |
| 2-30 | `i2-l10-u6` | CVC 이어 읽기 되짚기 | 0 | 1 | 1 |
| 3-1 | `i3-l11-u1` | sh 낱말 | 0 | 1 | 1 |
| 3-2 | `i3-l11-u2` | ch 낱말 | 0 | 1 | 1 |
| 3-3 | `i3-l11-u3` | th 낱말 | 0 | 0 ✗ | 0 |
| 3-4 | `i3-l11-u4` | 두 글자 섞기 낱말 | 0 | 1 | 1 |
| 3-5 | `i3-l11-u5` | k 소리 낱말 | 0 | 1 | 1 |
| 3-6 | `i3-l11-u6` | 두 글자 한 소리 되짚기 | 0 | 1 | 1 |
| 3-7 | `i3-l12-u1` | ng·nk 낱말 | 0 | 1 | 1 |
| 3-8 | `i3-l12-u2` | l 이어 소리 낱말 | 0 | 1 | 1 |
| 3-9 | `i3-l12-u3` | r 이어 소리 낱말 | 0 | 1 | 1 |
| 3-10 | `i3-l12-u4` | s 이어 소리 낱말 | 0 | 1 | 1 |
| 3-11 | `i3-l12-u5` | 끝 이어 소리 낱말 | 0 | 1 | 1 |
| 3-12 | `i3-l12-u6` | 이어진 자음 되짚기 | 0 | 1 | 1 |
| 3-13 | `i3-l13-u1` | a_e 낱말 | 0 | 1 | 1 |
| 3-14 | `i3-l13-u2` | i_e 낱말 | 0 | 1 | 1 |
| 3-15 | `i3-l13-u3` | o_e 낱말 | 0 | 1 | 1 |
| 3-16 | `i3-l13-u4` | u_e·e_e 낱말 | 0 | 1 | 1 |
| 3-17 | `i3-l13-u5` | 마법의 e 모음 낱말 | 0 | 1 | 1 |
| 3-18 | `i3-l13-u6` | 마법의 e 되짚기 | 0 | 1 | 1 |
| 3-19 | `i3-l14-u1` | ai·ay 낱말 | 0 | 1 | 1 |
| 3-20 | `i3-l14-u2` | ee·ea 낱말 | 0 | 1 | 1 |
| 3-21 | `i3-l14-u3` | 긴 o 낱말 | 0 | 0 ✗ | 0 |
| 3-22 | `i3-l14-u4` | oo·ew 낱말 | 0 | 1 | 1 |
| 3-23 | `i3-l14-u5` | ou·ow 낱말 | 0 | 0 ✗ | 0 |
| 3-24 | `i3-l14-u6` | 모음 짝꿍 되짚기 | 0 | 1 | 1 |
| 3-25 | `i3-l15-u1` | ar 낱말 | 0 | 1 | 1 |
| 3-26 | `i3-l15-u2` | or 낱말 | 0 | 1 | 1 |
| 3-27 | `i3-l15-u3` | er·ir·ur 낱말 | 0 | 1 | 1 |
| 3-28 | `i3-l15-u4` | oi·oy·aw·au·al 낱말 | 0 | 1 | 1 |
| 3-29 | `i3-l15-u5` | 끝 y 낱말 | 0 | 1 | 1 |
| 3-30 | `i3-l15-u6` | r이 바꾸는 모음 되짚기 | 0 | 1 | 1 |
| | | **합** | 10 | 57 | 57 |

## 모자람 · 채우는 차례(추천 · 새 책은 만들지 않음)

- 열린 뒤 57권으로 최소 40 을 채운다. 다만 0권 유닛 3개는 아래와 같다(재고 수 조건 밖 · 참고).

- 3-3 th 낱말 (`i3-l11-u3`)
- 3-21 긴 o 낱말 (`i3-l14-u3`)
- 3-23 ou·ow 낱말 (`i3-l14-u5`)

## 주의

- 중복: 57편 중 10권은 16차 「585권 18」의 +10 과 같은 책이고, 지금 이미 개발 열림이면 「지금」에도 들어 있다 — 열린 뒤 수는 책 id 합집합이라 두 번 세지 않는다.
- 열린 뒤 가정은 낭독(또렷한 벌)만 채운다. 그 밖 관문 사유(질문·미리 만나기·글·그림 등)가 남은 책은 「열린 뒤 미충족」 칸에 있고 재고에 넣지 않았다.
- 쓰임 구간이 섬 2·3 아이 쓰임(1-2 · 3-4)이 아닌 나 그룹 책은 앱이 고르지 않아 주 수에서 뺐다(따로 표).
- 유닛 배정: 자체 이야기는 쓰인 유닛, StoryWeaver 등은 15차 코스 셈의 처음 코스 유닛 — 앱이 유닛으로 책을 거르지는 않는다(앱은 섬·쓰임 구간만 본다). 유닛 표는 채우는 차례를 정하는 참고다.
- 대기 47편: 대기열 clear 요청이 queued 로 있는 책 46 · 없는 책 The Elephant and Me(대기열에서 clear 가 이미 done 이면 꾸러미 올리기만 남은 것). 꾸러미의 narration_v2 는 47편 모두 아직 비어 있다(낭독 상태 null).
- 쉬운 책 최소 10 은 앱 판정이라 재지 않았다. 학습 효과는 재지 않았다.
