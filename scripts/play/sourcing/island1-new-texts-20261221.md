# 섬 1 새 글감 후보 — 2026-12-21

- 읽기·조사만 했다. DB는 SELECT만 썼고, 쓰기·적재·파일 다운로드는 없다. 웹은 페이지를 보기만 했다.
- 판정은 Claude(claude-opus-5-5) 혼자 했다(ai_review). 독립 검수는 아직 없다.
- 기계 판독본: `island1-new-texts-20261221.json`. 행마다 원문 라이선스 문구, 상업 이용·개작 가능 여부, URL, 쪽수, 쪽당 문장 수, 문형, 찾기·세기 적합도가 있다.
- 중복 규칙: 같은 작품(제목과 저자 또는 본문)이 library_books, play_book_bundles, library_seed_catalog 중 하나에 있으면 뺐다. 제목만 같고 저자가 다른 것은 남기고 `catalog_check`에 적었다.

## 숫자

| 항목 | 수 |
|---|---|
| 후보 합계 | **25** |
| 이미 들여온 책(출처 1, 꾸러미 없음) | 5 — Book Dash 2, Let's Read 2, ASB 1 |
| 새 글감(출처 2) | 20 — African Storybook 19, Bloom Library 1 |
| 라이선스가 분명한 것 | 25 (모두 CC BY 4.0, 상업 이용·개작 가능) |
| 찾기·세기 적합: 예 | **18** |
| 찾기·세기 적합: 약함 | 5 |
| 본문을 들여와야 하는 것 | **20** (출처 2 전부) |
| 제외 행 | 27 |

## 찾기·세기에 가장 맞는 것

| 책 | 출처 | 쪽 | 문형 | 놀이 |
|---|---|---|---|---|
| I Lost My Puppy | ASB 45579 | 14 | "Is that my puppy? No, it's a ___." | 동물 10마리 가운데 강아지 찾기 |
| Can you see them? | ASB 32011 | 11 | "Can you see the ___?" | 숨은 동물 찾기, 모두 세기 |
| Where is the Rat? | ASB 7449 | 10 | "Are you in/under/behind the ___?" | 쥐 찾기와 위치 말(전치사) |
| Let's Count Birds | Bloom | 12 | "___ birds." / "How many birds can you count?" | 새 1~10 세기 |
| Ennie the elephant | ASB 50635 | 7 | "He has ___ ___." | 귀·다리 세기 |
| What Is Green / What Colors Do You Like? | ASB 21486 / 9266 | 4 / 12 | "The ___ is green." / "___ likes a ___ ___." | 색 찾기 |
| Khady's Trip to the Market | ASB 39401 | 12 | "and ___ ___." | 바구니 물건 세기(낱말은 더 어려움) |
| Egg, Colours, Colours of a rainbow, Butterfly and Hornbill | 이미 들여옴 | — | 지난 판정과 같음 | 지난 판정과 같음 |

글자 이름표만 있는 책(My Picture Reading Book, We Play to Learn, My Vocabulary Book, Domestic Birds)은 찾기에는 맞지만 문장 틀이 없다. 쓰려면 "I see a ___." 같은 틀을 덧붙여야 한다. CC BY라서 개작은 허용된다.

## 출처별로 본 것

- **African Storybook**: 영어 1단계 298권과 2단계 386권 가운데 카탈로그에 없는 책(1단계 141권, 2단계 일부)의 쪽 글과 뒷표지 라이선스를 읽었다. 새 후보는 대부분 "approved" 목록 밖의 커뮤니티 업로드라서 쓰기 전에 교정을 봐야 한다. 뒷표지가 "Attribution-Non Commercial 3.0"인 8권은 뺐다.
- **Let's Read**: 공개 API에 영어 0~1단계 책이 322권 있다. 322권 모두 이미 카탈로그에 있어서 새 책은 0권이다.
- **Book Dash**: 영어 책 가운데 확인한 것은 모두 카탈로그에 있다. 책 페이지에는 라이선스가 없고 사이트 전체 문구 "All Book Dash books are published under a Creative Commons CC BY 4.0 license."만 있다.
- **StoryWeaver**: 공개 페이지에 책별 라이선스가 없다(로그인 뒤 /read에만 있음). 규칙대로 0권으로 셌다.
- **Global Digital Library**: 책 페이지에는 "released under a Creative Commons license"라는 문구만 있고 버전이 없다. 분명하지 않아서 0권으로 셌다.
- **Bloom Library**: 카탈로그에 없는 새 출처다. 책 안의 크레딧 쪽에 라이선스 문구 전체가 있다. 브라우저 플레이어가 자주 멈춰서 1권만 확정했다. "I See A Tail..."은 틀이 아주 좋지만 크레딧이 by-nc라서 뺐다(카드에는 "cc-by"라고 나와 서로 어긋난다).

## 함께 알게 된 것(새 후보는 아님)

- Ubongo의 책 여섯 권(Animal Alphabet, Food, School, My home, My Day, I Love To Be Clean)과 Primary Colours는 이미 StoryWeaver 행으로 카탈로그에 있다. 대부분 권리 보류(hold) 상태다. ASB 판에는 공개 뒷표지에 "Creative Commons: Attribution 4.0"이 적혀 있어서 그 보류를 풀 근거가 될 수 있다.
- ASB 33035 "Day with my doll"은 글이 있는 판이다. 이미 들여온 d459db26(Nina Orange, word_count 0)과 제목이 같다. 빠진 쪽 글을 채울 원천이 될 수 있지만 같은 작품인지는 확인하지 못했다.
- "Where is Lulu?"는 "Where is...?" 문형이 좋은 책이다. Book Dash 판이 카탈로그에 있으나 아직 들여오지 않았다(rights pass).

## 다음에 막히는 것

1. 새 글감 20권은 모두 본문을 들여와야 한다(ASB readbook / Bloom).
2. ASB 커뮤니티 업로드는 철자와 문장부호를 교정해야 한다(예: I like의 첫 쪽, What Colors의 "i").
3. 이 판정은 한 AI만 했다. 지난 B3처럼 꾸러미에 넣기 전에 독립 AI가 판정해야 한다.
4. Bloom은 브라우저 플레이어가 불안정해서 더 훑지 못했다. 검색 결과에 1단계 영어 책이 1,389권 있으니 후속으로 볼 수 있다.
