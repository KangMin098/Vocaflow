# A5 열린 바다의 길 — StoryWeaver 2~3단계 권리 보류 130권 재확인 (2026-12-21)

> 읽기·조사만. DB 쓰기·카탈로그 변경·적재·로그인 0. 판정은 ai_review(claude-opus-5-5), 사람 확인 아님. 기계 판독본: `a5-storyweaver-hold-20261221.json`.

## 결과

| 가름 | 권수 | 내용 |
| --- | ---: | --- |
| 풀 수 있음 — 이미 풀림 | 52 | 12-16 운영자 로그인 세션 /read 뒷장 검증(CC BY 4.0) → pass. 49권 입고 · 3권 미입고(A Tiny Seed · DIVE! · The Magic Mirror) |
| 풀 수 있음 — 같은 작품이 이미 서가에 | 18 | GDL·Let's Read·Book Dash 판이 library_books 에 있음(CC BY 4.0). StoryWeaver 판을 따로 들일 까닭 없음 |
| 풀 수 있음 — 공개 판으로 받을 수 있음 | 6 | 미입고 GDL·Let's Read 판. 원 페이지에서 CC BY 4.0과 원작(Pratham·Room to Read, StoryWeaver 링크) 확인 |
| **풀 수 없음** | **54** | 레벨2 24 · 레벨3 30. 사유 하나: 본문·뒷장 라이선스가 /read(로그인 세션) 뒤에만 있고, 카탈로그의 다른 공개 원천에 같은 작품 없음 |

## 130권을 정한 규칙(재구성)

정확한 130권 목록 파일은 저장소·DB 어디에도 없다. 아래 규칙으로 다시 세웠다.

- library_seed_catalog source='storyweaver' · language='en' · curation_meta.storyweaver.level ∈ {2,3} · S4 측정 시점(326301c3a 2026-12-16 11:10Z · 진행 기록 112b6b323 12:43Z) 미입고(imported_book_id IS NULL) · rights 판정이 있는 행. 당시 그런 행은 전부 hold(/read 401)였다.
- 지금 DB: 그 조건의 rights.decided_at=2026-12-05 hold 미입고 78행(레벨2 37 · 레벨3 41)
- 같은 조건에서 2026-12-16T14Z 재판정 pass 52행(item_license_verified=true, checked_on 2026-12-16) — 20261216-sw-stage23{,-b,-c} 요청 「책별 /read 라이선스 검증 통과 52권」과 같은 수. 적재 커밋 14:32Z 는 S4 기록(12:43Z) 뒤 → S4 때는 hold 였다고 본다
- 78 + 52 = 130 — PLAY_ADMIN_PROGRESS.md 326행 수치와 일치
- 레벨 2~3 · 12-05 hold 였던 기입고 10행(rights_prev_20261219)은 S4 「2~3단계 입고 10권」에 해당 — 후보 130에서 제외
- 한계: 52행의 12-16 이전 판정값은 덮여 남지 않아 「S4 때 hold」는 추정

## 확인한 방법

- DB 읽기만(MCP execute_sql SELECT). 쓰기·카탈로그 변경·적재·로그인 0
- StoryWeaver 비로그인 메타데이터 /api/v1/stories/<slug> 78권 전부 2초 간격(429 없음). 라이선스 필드는 응답에 없다
- /api/v1/stories/<slug>/read 비로그인 = 401(1권 재확인). 본문·뒷장 라이선스는 로그인 세션 뒤
- 같은 작품의 공개 판 찾기: 정규화 제목 일치로 카탈로그 다른 원천·library_books 대조, 원 페이지(GDL 책 페이지 · Let's Read 공개 API)에서 라이선스 문구와 원작 출처(Pratham·Room to Read·StoryWeaver 링크) 확인
- 대체 후보: 카탈로그 미입고 · rights pass · license CC BY 4.0 · 대표 판 · 생성형 AI 삽화 표기 없음 · 주의 표시 없음 · 아이 적합도 ≥0.8 · library_books 에 같은 제목 없음. 단계는 open-sea-stage.ts(ASB 3→2·4→3, Let's Read 2→2·3→3). 원 페이지에서 라이선스·수준을 다시 보고 맞을 때만 넣음
- CC BY-SA 는 Play 관문(play-license.ts: CC BY 계열만)에 막혀 이번 대체 후보에서 뺌. NC·ND·미상은 넣지 않음

## 책별 근거 요약

- StoryWeaver 비로그인 메타데이터 78권(미해결 hold 전부): 모두 200, 레벨은 카탈로그와 같음, **라이선스 표기 없음**(copyrightNotice 에 출판사 문장만). 번역본 9권(isTranslation).
- 카탈로그 rights 의 commercial·derivatives=true 는 소스 기본값이다. 책별 확인이 아니므로 풀 수 없는 54권은 상업 이용·고쳐 쓰기 「모름」으로 적었다.
- 풀 수 있는 6권의 공개 판: A Cloud of Trash(GDL·LR) · Lassi, Ice-cream or Falooda?(GDL) · My First Book of Indian Dinosaurs(GDL·LR) · Rain, Rain(GDL·LR) · The Bubble Mystery(GDL·LR) · Tiger's Delicious Treats(GDL ×2·LR). 원 페이지 문구는 JSON `books[].mirror_evidence`.
- 「When I Grow Up」의 Book Dash 행은 제목만 같다 → 같은 작품 근거 없음(풀 수 없음).

### 풀 수 없음 54권

| 레벨 | 제목 | 글쓴이 | StoryWeaver id |
| --- | --- | --- | --- |
| 2 | A Camel for Kelam | Anu Chowdhury-Sorabjee | 103989-a-camel-for-kelam |
| 2 | A Girl Called Cheeku | Swagata Sen Pillai | 126876-a-girl-called-cheeku |
| 2 | A Kulfi for Free! | Sherein Bansal | 111783-a-kulfi-for-free |
| 2 | All Aboard | Rohini Kejriwal | 36960-all-aboard |
| 2 | Ammu's Puppy | Sowmya Rajendran | 1658-ammu-s-puppy |
| 2 | Binti Knows Her Mind | Richa Jha | 50458-binti-knows-her-mind |
| 2 | Bobo and the Worms | Abokali Jimomi | 108113-bobo-and-the-worms |
| 2 | Button Box | Aparna Kapur | 112040-button-box |
| 2 | Chhutti | Swagata Sen Pillai | 44722-chhutti |
| 2 | Farida Plans a Feast | Maegan Dobson Sippy | 24189-farida-plans-a-feast |
| 2 | Gudugu Thadugu | Ashok Rajagopalan | 99552-gudugu-thadugu |
| 2 | Gurru and Peechu's Day Out | Meenu Thomas | 25699-gurru-and-peechu-s-day-out |
| 2 | Janice Goes to Chinatown | Anuradha Sengupta | 25146-janice-goes-to-chinatown |
| 2 | Keya's Day at the Beach | Radha Rangarajan | 24769-keya-s-day-at-the-beach |
| 2 | Let's Make Some Lime Juice! | Nandini Bajpai | 31966-let-s-make-some-lime-juice |
| 2 | Meera and Ameera | Nimmy Chacko | 44659-meera-and-ameera |
| 2 | Pishi and Me | Timira Gupta | 44201-pishi-and-me |
| 2 | Sona's Very Smart Nose | Mala Kumar | 11974-sona-s-very-smart-nose |
| 2 | The Shapes in Our Pookalam | Megha Vishwanath | 355041-the-shapes-in-our-pookalam |
| 2 | The Story of Stories | Roopa Pai | 2380-the-story-of-stories |
| 2 | Uh-oh | Aparna Kapur | 69664-uh-oh |
| 2 | Who is Afraid of the Rakshas Sweetie-Man? | Ranjit Lal | 19586-who-is-afraid-of-the-rakshas-sweetie-man |
| 2 | Who Made the Tomato Chutney? | Kavitha Mandana | 31137-who-made-the-tomato-chutney |
| 2 | You Can't Find Me! | Jemma Jose | 19721-you-can-t-find-me |
| 3 | Ammachi's Incredible Investigation | Vinayak Varma | 89567-ammachi-s-incredible-investigation |
| 3 | Annual Haircut Day - ONCE AGAIN! | Rohini Nilekani | 150744-annual-haircut-day-once-again |
| 3 | Beauty Is Missing | Priya Kuriyan | 326772-beauty-is-missing |
| 3 | Chuchu Manthu's Jar of Toffees | Adithi Rao | 92361-chuchu-manthu-s-jar-of-toffees |
| 3 | Dipa Karmakar - In Perfect Balance | Sreelata Menon | 24754-dipa-karmakar-in-perfect-balance |
| 3 | Gola Gola | Aithihya Ashok Kumar | 351653-gola-gola |
| 3 | Hakeem's Hiccups | Sadaf Siddique | 256809-hakeem-s-hiccups |
| 3 | Haru | Manjari Chakravarti | 300555-haru |
| 3 | How Far is Far? | Sukanya Sinha | 4445-how-far-is-far |
| 3 | I Love Me | Menaka Raman | 105363-i-love-me |
| 3 | Kottavi Raja and his Sleepy Kingdom | Yasaswini Sampathkumar | 16054-kottavi-raja-and-his-sleepy-kingdom |
| 3 | Mini's First Vote | Shabnam Minwalla | 271304-mini-s-first-vote |
| 3 | Mukhil's Bloody Adventure | Kannal Achuthan | 28890-mukhil-s-bloody-adventure |
| 3 | One by Two | Maya Bisineer | 10398-one-by-two |
| 3 | Plants Are Everywhere | Ritu Desai | 342334-plants-are-everywhere |
| 3 | Puchku Seeks a Song | Deepanjana Pal | 109014-puchku-seeks-a-song |
| 3 | Razia Learns to Swim | Divya Panicker | 63826-razia-learns-to-swim |
| 3 | Shiro's Friends Save the Day | Niranjana Hariharanandanan | 352108-shiro-s-friends-save-the-day |
| 3 | Shoecat Thoocat | Shalini Srinivasan | 47980-shoecat-thoocat |
| 3 | Sizing Things Up | Aparna Kapur | 144609-sizing-things-up |
| 3 | Suppamma Loves to Craft | Thirupurasundari Sevvel | 136819-suppamma-loves-to-craft |
| 3 | The Laddoo Code | Saksham Arora | 125010-the-laddoo-code |
| 3 | The New Girl | Srividhya Venkat | 12172-the-new-girl |
| 3 | The Right Way School | Shabnam Minwalla | 139495-the-right-way-school |
| 3 | The Tiffin Gang | Shweta Ganesh Kumar | 105546-the-tiffin-gang |
| 3 | The Weightlifting Princess | Sowmya Rajendran | 51690-the-weightlifting-princess |
| 3 | Vira and Tilli | Meenu Thomas | 327645-vira-and-tilli |
| 3 | What's That Smell? | Ashwitha Jayakumar | 54646-what-s-that-smell |
| 3 | When I Grow Up | Priyadarshini Gogoi | 114216-when-i-grow-up |
| 3 | Whoop, Goes the Pufferfish | Sejal Mehta | 60744-whoop-goes-the-pufferfish |

## 대체 후보 62권 (풀 수 없는 54권 몫, 단계별로 맞춤)

원천별: african_storybook 38 · lets_read 24. 단계별: 2단계 32 · 3단계 30(필요 2단계 24 · 3단계 30). 모두 원 페이지에서 라이선스를 다시 읽었고 CC BY 4.0 → 상업 이용 예 · 고쳐 쓰기 예. 확인된 예비 52권은 JSON `alternatives_extra`.

| # | 원천 | id | 제목 | 원천 수준→단계 | 저장 표기 | 원 페이지 표기(본 그대로) | 상업 | 고쳐 쓰기 | 확인 URL |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | african_storybook | 10249 | Monkey and Crocodile | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=10249 |
| 2 | african_storybook | 10455 | Elephant and Chameleon | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=10455 |
| 3 | african_storybook | 10561 | River Temu | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=10561 |
| 4 | african_storybook | 11466 | Dembe the Shopkeeper | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=11466 |
| 5 | african_storybook | 13137 | How Tortoise's nose became crooked | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=13137 |
| 6 | african_storybook | 13455 | Locusts | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=13455 |
| 7 | african_storybook | 13548 | Hyena and Tortoise | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=13548 |
| 8 | african_storybook | 13623 | Goat and Hyena's knife | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=13623 |
| 9 | african_storybook | 13624 | Rooster and Leopard | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=13624 |
| 10 | african_storybook | 13981 | Mbone and Akinyi | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=13981 |
| 11 | african_storybook | 14792 | Fox and Rooster | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=14792 |
| 12 | african_storybook | 15297 | Pontshibobo's tree (Colour-in) | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=15297 |
| 13 | african_storybook | 15905 | Lerato, Thabo and Cow | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=15905 |
| 14 | african_storybook | 17484 | Ernst and the Jackal | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=17484 |
| 15 | african_storybook | 18147 | Man who grew feathers | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=18147 |
| 16 | african_storybook | 18769 | Beloved daughter | 3→2 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=18769 |
| 17 | lets_read | 03fb649d-0870-497d-beba-4dcbf23ddf5a | Flying High | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/03fb649d-0870-497d-beba-4dcbf23ddf5a |
| 18 | lets_read | 05ab0e87-0870-49f6-97a7-73ec28eb95a3 | The Plastic Bag’s Journey | 2→2 | undefined | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/05ab0e87-0870-49f6-97a7-73ec28eb95a3 |
| 19 | lets_read | 0670ebad-be5d-48ec-bb7e-ce786ed7629d | Older and Younger Brother | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/0670ebad-be5d-48ec-bb7e-ce786ed7629d |
| 20 | lets_read | 06f174e2-dc37-47f9-835f-8c201d14c43d | What Dad Says | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/06f174e2-dc37-47f9-835f-8c201d14c43d |
| 21 | lets_read | 0a5bf550-6407-4678-af83-3b70687cfa02 | Naughty Fish | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/0a5bf550-6407-4678-af83-3b70687cfa02 |
| 22 | lets_read | 0c97ed23-84aa-48a4-88f8-83df3d50d19b | Munni, the Lamb | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/0c97ed23-84aa-48a4-88f8-83df3d50d19b |
| 23 | lets_read | 138bbcbf-a40a-4576-bcf5-f7163452303e | Veeru goes to the Circus | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/138bbcbf-a40a-4576-bcf5-f7163452303e |
| 24 | lets_read | 13f0952e-f96f-41a5-a7ca-045e642581fe | I Can Climb! | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/13f0952e-f96f-41a5-a7ca-045e642581fe |
| 25 | lets_read | 1b593592-e521-4602-b1ce-ee771f26879d | My Best Friend | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/1b593592-e521-4602-b1ce-ee771f26879d |
| 26 | lets_read | 1dea40e9-6a32-4f7b-9bf3-cbf370b13198 | The Ocean Dream | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/1dea40e9-6a32-4f7b-9bf3-cbf370b13198 |
| 27 | lets_read | 1e810723-2379-4615-8b43-b11a1aeb1d0a | The Green Lizard and the Gecko | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/1e810723-2379-4615-8b43-b11a1aeb1d0a |
| 28 | lets_read | 2233b7e5-e799-4528-9a60-52c941bc8471 | Ledile's Red Balloon | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/2233b7e5-e799-4528-9a60-52c941bc8471 |
| 29 | lets_read | 2400aa47-b4b6-4a38-b2d4-13e3ac8a971e | My Friends | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/2400aa47-b4b6-4a38-b2d4-13e3ac8a971e |
| 30 | lets_read | 276339de-3f75-40db-9a72-6a56b6b17c1a | Little Goat | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/276339de-3f75-40db-9a72-6a56b6b17c1a |
| 31 | lets_read | 28da30b4-a3b3-4d40-82a1-1c822da752aa | We Like to Visit | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/28da30b4-a3b3-4d40-82a1-1c822da752aa |
| 32 | lets_read | 2cc14e66-3103-4677-8c21-f9a63dd83874 | Going to Buy a Book | 2→2 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/2cc14e66-3103-4677-8c21-f9a63dd83874 |
| 33 | african_storybook | 11759 | Namorutunga | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=11759 |
| 34 | african_storybook | 12169 | Friends become enemies | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=12169 |
| 35 | african_storybook | 13541 | Goat, the false king | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=13541 |
| 36 | african_storybook | 13542 | Guilty conscience? | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=13542 |
| 37 | african_storybook | 13546 | Mod the toad | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=13546 |
| 38 | african_storybook | 13935 | Pumpkins? | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=13935 |
| 39 | african_storybook | 14414 | The evil forest | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=14414 |
| 40 | african_storybook | 14497 | Byantaka and the dead pot | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=14497 |
| 41 | african_storybook | 15029 | Day I left home for the city | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=15029 |
| 42 | african_storybook | 15291 | Pontshibobo's tree | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=15291 |
| 43 | african_storybook | 16111 | Sun, Moon, Rain and Wind | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=16111 |
| 44 | african_storybook | 17266 | Father's advice | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=17266 |
| 45 | african_storybook | 17648 | Rat king's son | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=17648 |
| 46 | african_storybook | 18396 | Mother-in-law | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=18396 |
| 47 | african_storybook | 18398 | Fire, Water, Truth and Lies | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=18398 |
| 48 | african_storybook | 18485 | Jackal and Rabbit | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=18485 |
| 49 | lets_read | 08d65fe8-f06e-4d53-bcad-eca904a22d22 | Neema's Birthday | 3→3 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/08d65fe8-f06e-4d53-bcad-eca904a22d22 |
| 50 | lets_read | 2dabd161-5801-4abe-bbd6-f415afcf272a | Lebo and Gogo's Tea Party | 3→3 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/2dabd161-5801-4abe-bbd6-f415afcf272a |
| 51 | lets_read | 44700d40-c84d-4e7f-8094-f528642a7b9c | I Like to Eat | 3→3 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/44700d40-c84d-4e7f-8094-f528642a7b9c |
| 52 | lets_read | 82c4ca88-e606-46f9-84ff-c2ae4afc8b9e | Pishi Caught in a Storm | 3→3 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/82c4ca88-e606-46f9-84ff-c2ae4afc8b9e |
| 53 | lets_read | 92486b98-77f5-4a39-9e94-80c9022d4164 | Just the Way I Am | 3→3 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/92486b98-77f5-4a39-9e94-80c9022d4164 |
| 54 | lets_read | cdfe2d1e-d832-43ef-a1cc-ad6473574d95 | How the Tortoise Built Her House | 3→3 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/cdfe2d1e-d832-43ef-a1cc-ad6473574d95 |
| 55 | lets_read | a1d75991-6150-4c35-91cd-ebc316bb843d | In the Town of Kamayanan and the Legend of the Dancing Hands | 3→3 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/a1d75991-6150-4c35-91cd-ebc316bb843d |
| 56 | lets_read | e8086c85-633d-4371-bb25-16c4988e916e | The Healer | 3→3 | CC BY 4.0 | API license="CC-BY-4.0" · masterBookMetaData.license="CC-BY-4.0" | 예 | 예 | https://letsreadasia.org/api/v5/book/preview/language/4846240843956224/book/e8086c85-633d-4371-bb25-16c4988e916e |
| 57 | african_storybook | 19587 | Sofia escapes | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=19587 |
| 58 | african_storybook | 20309 | When the big blue bus was late | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=20309 |
| 59 | african_storybook | 20367 | Holiday experiences | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=20367 |
| 60 | african_storybook | 20414 | Shepherd and his best friend | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=20414 |
| 61 | african_storybook | 20452 | Nhimbe | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=20452 |
| 62 | african_storybook | 2058 | Hare and Tortoise (Again!) | 4→3 | CC BY 4.0 | Creative Commons: Attribution 4.0 | 예 | 예 | https://www.africanstorybook.org/read/readbook.php?id=2058 |

## 넣지 않은 것 · 모름

- african_storybook 1880 Nozibele and the three hairs — 모름(받지 못함)(원 페이지 접속 실패) → 넣지 않음
- african_storybook 19194 Hyena, Hare and their basins — 모름(받지 못함)(원 페이지 접속 실패) → 넣지 않음
- CC BY-SA 는 Play 관문(play-license.ts: CC BY 계열만)에 막혀 후보에서 뺐다. NC·ND·미상은 넣지 않았다.
- GDL 은 카탈로그에 수준이 없어 대체 후보 원천으로 쓰지 않았다(보류 책의 공개 판 확인에만 씀). Storybooks Canada 는 카탈로그에 없다.
- 모름: StoryWeaver 보류 책의 책별 라이선스(뒷장) — 비로그인으로는 확인 불가 → 모름
- 모름: African Storybook 원 페이지를 받지 못했거나 조건이 맞지 않은 책은 넣지 않음(alternatives_excluded)
- 모름: 대체 후보의 아이 적합·내용·낱말 수는 카탈로그 AI 초안(value.audience_fit·cautions)만 봤다 — 본문 검토 전
- 모름: Let's Read 의 Pratham·Room to Read·Book Dash 판은 원 출판처 페이지의 표기를 따로 보지 않았다(Let's Read API 표기 CC-BY-4.0 만 확인). Pratham 원작은 StoryWeaver 로그인 없이 뒷장을 볼 수 없다.

## 사용자 결정이 필요한 것

- 풀 수 없는 54권: 운영자 로그인 세션으로 /read 뒷장을 읽는 기존 도구(`scripts/lcp/sourcing/tools/verify-storyweaver-licenses.mjs`, 12-16에 52권 통과)를 다시 쓸지. 로그인 필요 · 12-19 기록상 StoryWeaver 429 지속이라 이번 조사에서는 하지 않았다.
- 대체 후보 62권과 공개 판 6권을 들일지(새 원천 운영 반영은 보고 뒤 결정 — 지시 A5).

받은 시각: 2026-12-21T02:54:07.184Z
