# 구간 가 운영 후보 17권 — 사용자 확정 자료

**확정 방법**
1. 권마다 맨 오른쪽 칸에서 「확정」 또는 「빼기」를 고른다(이 문서를 고쳐 표시하거나 번호로 답한다). 어드민이 그 목록으로 **쓰임 확정**(`play_usage` status confirmed) SQL 과 **꾸러미 승인 계획**(approved · release prod)을 sha 와 함께 따로 낸다.
2. **이 문서는 확정이 아니다** — DB·Storage 쓰기 0, 운영 발행 0. 두 AI 일치는 개발 전용이고 운영은 사용자 확정이 있어야 열린다(`usageHasUse` · `band-stock` `unmet/walkUnmet(b,'prod')`).
3. 기준 시각: DB 읽기 2026-12-24 10:30 KST(개발 DB jajenrevcbmrpaliomxv · select 만) · 후보 목록 `scripts/play/open-books/reviews/r11/prod-candidates-ga.json`(2026-12-24 04:50 KST 생성, 커밋 407d2a7dc) · 작업 가지 feat/play-method-admin @ b14b933e2.

## 한눈에

- 17권 = 그림 산책 12 + 들여온 읽어 줄 책 5. 후보 파일 48권 중 `kids_rights` 걸림이 없는 책만(자체 이야기 31권은 권리 판정이 먼저라 뺐다).
- 두 AI 쓰임 일치 **17/17**. 17권 모두 DB 쓰임 상태는 **draft**(사용자 확정 0) · 꾸러미 모두 **draft · release dev**(운영 approved 0).
- 남은 조건은 17권 모두 같다: ① 쓰임 사용자 확정 ② 운영 관문(꾸러미 approved + release prod). 낭독 조건은 읽어 줄 책 5권 모두 충족(또렷한 벌 `narration_sets ["clear"]` — 이야기 벌은 없음, 운영 조건 아님).
- **23차 권리 표기 대조(2026-12-25 · 사용자 승인 · `scripts/play/open-books/reviews/r23/band-ga-rights-fix.md`)**: **#13 Day with my doll(ASb 33035)·#17 We Play to Learn(ASb 9765)은 후보에서 뺐다** — 원 출처 페이지에 닿지 않아 작가 표기를 확인할 수 없다(다시 넣는 길은 고침안 §3·§4). #3 Dog's Day(그림 Sunando C)·#7 I Like(원 출판 자리표시 주소 뺌)는 표기를 고친다 — DB 고침 SQL `reviews/r23/rights-sql/20261225160000_play_band_ga_rights_credit_fix.sql`(sha256 `183e5a9a3b2322367bffedab2a7862d4f55bf949f4a7ce4e2a3ee1964be32089`)은 적용 승인 대기. 그래서 확정 고를 후보는 **15권**이다.
- 주의: **Day with my doll 두 권**(#2 산책 · #13 읽어 줄 책)은 쪽 그림 파일 8장 중 7장이 같다. 둘 다 낼지, 하나만 낼지 골라 달라. → 23차에 #13 을 뺐으므로 #2 만 남는다.
- 두 AI 일치지만 Claude 가 단서를 단 책: #1 ABCD(모든 그림에 큰 글자·영어 낱말이 인쇄돼 「글 없는 책」보다 알파벳 책) · #6 I know colours(「약한 동의」 — 사물이 없고 빈 공간이 큼) · #8 Josias goes shopping(「경계선」 — 크레용 그림, 1쪽 다소 모호) · #12 The Little Red String(콜라주가 붐비고 일부 연결은 추론 필요 · 5쪽 가리킬 것 없음).
- 읽는 법: 그림 번호는 0부터(쪽 글 `page_words.page` = 그림 번호 + 1). 쓰임 칸 `walk 1-2 plain` = 섬 1~2 그림 산책, `aloud 1-2` = 섬 1~2 읽어 주기. 근거 C = Claude, X = Codex(90자로 자름 — 전문은 아래 접힌 칸).

| # | 표지 | 제목 | 묶음 | 쪽 수 | 쓰임(두 AI · 일치) | 근거 한 줄 | 가리킬 낱말 / 질문 | 권리 표기 | 남은 조건 | 확정 |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/lets_read/122d6035-0d32-4899-8203-5866f29ed348/347f6aa78c179ca15bea88c25ed8a57bb2979e80efd9027538791f8566679055.jpg) | ABCD - A Nature Alphabet Book | 산책 | 27 | Claude: agree<br>Codex: agree<br>**일치** → walk 1-2 plain (DB 상태 draft) | C: p0~p25 A~Z 자연 알파벳(Ant, Bee, Cloud, Egg, Fish, Moon, Nest, Rain, Tree, Zebra…), p26 A~Z 표.…<br>X: p0 개미, p1 벌, p5 물고기, p19 나무, p25 얼룩말을 차례로 짚을 수 있다. p26에서 앞서 본 자연물을 다시 찾는다. ant, bee, fish… | 27쪽 지정: ant, bee, cloud, sun, egg, fish, grass, hill, ice, tree×2, bird×2, leaf, moon, nest, sea, puddle, porcupine, rain, star, octopus, volcano, wave, yak, zebra, letter | CC BY 4.0 · 글 Adrija Ghosh · 그림 Adrija Ghosh · 펴냄 Pratham Books · [출처](https://www.letsreadasia.org/book/122d6035-0d32-4899-8203-5866f29ed348?bookLang=4846240843956224) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r2 draft · release dev · dev_gates ["picture_walk"] → approved + release prod) | [ ] 확정 · [ ] 빼기 |
| 2 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/african_storybook/10428/bd58f071bdd1f20d6c76486b95f164820793eed77f3d279689f5665af08958ae.png) | Day with my doll | 산책 | 8 | Claude: agree<br>Codex: agree<br>**일치** → walk 1-2 plain (DB 상태 draft) | C: 소녀와 인형의 하루: p0 인형 안기, p1 빗질, p2 아침(죽·우유), p3 마당 꽃, p4 쿠션 위 인형, p5 대야에서 씻기기, p6 잠옷 입고 옷 갈아…<br>X: p1 인형 머리를 빗겨 주고 p2 밥을 먹인 뒤 p5 씻겨 주고 p7 함께 잠든다. doll, comb, feed, wash, sleep. | 8쪽 지정: doll, hair, bowl, girl, pillow, water, box, bed | CC BY 4.0 · 글 Lawrence A. Konjuro · 그림 Natalie Propa · 펴냄 African Storybook Initiative · [출처](https://www.africanstorybook.org/read/readbook.php?id=10428) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r2 draft · release dev · dev_gates ["picture_walk"] → approved + release prod)<br>같은 제목 읽어 줄 책(#13, ASb 33035)과 쪽 그림 파일 8장 중 7장이 같다 — 둘 다 낼지 고른다 | [ ] 확정 · [ ] 빼기 |
| 3 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/gdl/dogs-day/5ec398839262eb563365c93a03f9f69cd0465def4383c98e7eb13adb97c8e8d8.jpg) | Dog's Day | 산책 | 17 | Claude: agree<br>Codex: agree<br>**일치** → walk 1-2 plain (DB 상태 draft) | C: p0 로고·p1 Level 배너는 이야기 아님. p2~p16 거리 개가 문 옆에서 자다 등교하는 소년을 보고, 버스·오토릭샤를 쫓고, 고양이를 쫓고, 다른 개들…<br>X: p2 차 옆에서 자던 개가 p6 버스와 p11 고양이를 뒤쫓고 p16 아이의 얼굴을 핥는다. dog, bus, cat, run, lick. | 15쪽 지정 · 제목 쪽 0,1 제외: gate, boy×2, dog×10, bus, tree | CC-BY-4.0 · 글 Sunando C · 그림 기록 없음 · 펴냄 Pratham Books · [출처](https://content.digitallibrary.io/en/book/dogs-day/) · ⚠ 그림 작가 기록 없음 | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r2 draft · release dev · dev_gates ["picture_walk"] → approved + release prod) | [ ] 확정 · [ ] 빼기 |
| 4 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/african_storybook/10485/a900834ed927201ea1b41a2312b852cbdb64a90eb58b620e6d2280f2f2ac0b34.jpg) | I Am a Girl | 산책 | 12 | Claude: agree<br>Codex: agree<br>**일치** → walk 1-2 plain (DB 상태 draft) | C: p0 공놀이에서 빠진 소녀, p1 엄마가 달램, p2·p4 엄마와 시장, p5 신발 가게에서 운동화 고름, p3·p6~p8 밤 촛불 옆 새 신발 바라보고 신어 …<br>X: p5 가게에서 운동화를 가리킨 아이가 p7 신어 보고 p9 뛰어오른다. p10 이불을 들추자 신은 채로 누워 있다. shoes, bed, jump, blanke… | 12쪽 지정: girl×3, woman, dress, bed×2, umbrella, shoe×3, pillow | CC BY 4.0 · 글 Ursula Nafula · 그림 Rob Owen · 펴냄 African Storybook Initiative · [출처](https://www.africanstorybook.org/read/readbook.php?id=10485) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r3 draft · release dev · dev_gates ["picture_walk"] → approved + release prod) | [ ] 확정 · [ ] 빼기 |
| 5 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/lets_read/fa918224-5361-43ba-a036-42fee687fab6/5211bc77f994e578879475cee356e494fb17f39c65cfe0bd9225447ff56c6853.jpg) | I Can Dress Myself! | 산책 | 12 | Claude: agree<br>Codex: agree<br>**일치** → walk 1-2 plain (DB 상태 draft) | C: p0 시계 있는 방, p1 소녀가 깨고 엄마는 잠, p2~p7 의자 밀기·서랍·침대 밑 신발·빨랫줄 양말·빨래 바구니 뒤지기, p8~p9 타이츠·큰 셔츠 입기,…<br>X: p3~4 의자를 밀어 서랍을 뒤지고 p7 빨래 바구니에서 옷을 찾는다. p9 옷을 입고 p11 장갑과 안경까지 갖춘다. chair, basket, shirt, … | 12쪽 지정: clock, woman, girl, chair×3, shirt, bed, skirt, basket, lamp, glasses | CC BY 4.0 · 글 Bridget Krone · 그림 Heidel Dedekind · 펴냄 Book Dash · [출처](https://www.letsreadasia.org/book/fa918224-5361-43ba-a036-42fee687fab6?bookLang=4846240843956224) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r2 draft · release dev · dev_gates ["picture_walk"] → approved + release prod) | [ ] 확정 · [ ] 빼기 |
| 6 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/african_storybook/10473/e7a4d0682d85b9f40860416e196c16cabca71dcaf7ef53b60ecc356bc187bac9.jpg) | I know colours | 산책 | 6 | Claude: agree<br>Codex: agree<br>**일치** → walk 1-2 plain (DB 상태 draft) | C: 약한 동의. p0~p5 빨강·노랑·파랑·주황·초록·보라 배경에 같은 소녀가 몸짓만 바꿈 — 색 주제는 또렷(red, yellow, blue, orange, gr…<br>X: p0~5 같은 아이 뒤로 화면 가득 색이 한 가지씩 바뀐다. p1 손가락으로 가리키는 노랑과 p5 팔짱 낀 보라를 비교할 수 있다. red, yellow, bl… | 6쪽 지정: girl×4, dress×2 | CC BY 4.0 · 글 Caren Echesa · 그림 Jesse Breytenbach · 펴냄 African Storybook Initiative · [출처](https://www.africanstorybook.org/read/readbook.php?id=10473) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r2 draft · release dev · dev_gates ["picture_walk"] → approved + release prod) | [ ] 확정 · [ ] 빼기 |
| 7 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/lets_read/aad7b0a1-bb09-45fc-a378-d509969c33f8/01f9d032816da77c506a45c7673a97796353bc1844a83fac3995fe8995c3634d.jpg) | I Like | 산책 | 11 | Claude: agree<br>Codex: agree<br>**일치** → walk 1-2 plain (DB 상태 draft) | C: 소녀가 좋아하는 것들 한 주제: p0~p2 줄넘기, p3 책 읽기, p4 꽃밭 놀이, p5 설거지, p6 칠판에 abc, p7 과일, p8 달 아래 잠, p9 …<br>X: p1 줄넘기, p3 책 읽기, p7 과일 먹기 등 같은 아이가 즐기는 일을 p10 그림에서 다시 찾을 수 있다. jump, read, apple, pear. | 11쪽 지정: rope×2, girl, book, flower, pot, board, apple, bed, woman, pillow | CC BY 4.0 · 글 Ursula Nafula · 그림 Wiehan de Jager · 펴냄 African Storybook Initiative · [출처](https://www.letsreadasia.org/book/aad7b0a1-bb09-45fc-a378-d509969c33f8?bookLang=4846240843956224) · ⚠ 원 출처 URL 이 「https://africanstorybook.org/#」(책 주소 아님) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r2 draft · release dev · dev_gates ["picture_walk"] → approved + release prod)<br>비슷한 제목 읽어 줄 책 「I like」(#14)와 쪽 그림 파일 겹침 0장(다른 판) | [ ] 확정 · [ ] 빼기 |
| 8 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/african_storybook/33739/5fe49effd6cd9cacff5f85abbdd7921fe87322569c35412d578cf6218d551af0.png) | Josias goes shopping | 산책 | 5 | Claude: agree<br>Codex: agree<br>**일치** → walk 1-2 plain (DB 상태 draft) | C: 경계선. 아이 크레용 그림으로 단순함. p0 가게의 남자, p1 파란 셔츠 사람(다소 모호), p2 병 선반, p3 계산대에서 돈 내기, p4 아이스캔디 먹기 …<br>X: p2 진열대에서 빨간 병을 고른 아이가 p3 계산대에 들른 뒤 p4 병을 입에 댄다. shelf, bottle, red, drink. | 5쪽 지정: window, shirt, bottle, boy, man | CC BY 4.0 · 글 Josias M · 그림 Josias M · 펴냄 African Storybook Initiative · [출처](https://www.africanstorybook.org/read/readbook.php?id=33739) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r2 draft · release dev · dev_gates ["picture_walk"] → approved + release prod) | [ ] 확정 · [ ] 빼기 |
| 9 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/lets_read/b5acf17c-2140-44ca-aee8-8170679f4c00/5fabfdb385ee1e6069eec1562c8c595600322c16ed2bb333fe1d0df7f6fc7c66.jpg) | Lost Toy | 산책 | 14 | Claude: agree<br>Codex: agree<br>**일치** → walk 1-2 plain (DB 상태 draft) | C: p1 버스에서 기린 인형 든 소년, p2~p4 인형이 남의 바구니에 들어가 소년이 울며 찾음, p5~p7 시장 오렌지 위로 떨어짐(p6 가격표 'R 6.50' …<br>X: p1 안고 있던 기린 인형을 p3 잃어 울고 p7~9 바구니에서 튀어나온 인형이 개를 타고 p12 아이 품으로 돌아온다. giraffe, basket, dog,… | 14쪽 지정: orange×2, bag, bus×3, giraffe×4, dog×2, man, boy | CC BY 4.0 · 글 Sam Beckbessinger · 그림 Amy Slatem · 펴냄 Book Dash · [출처](https://www.letsreadasia.org/book/b5acf17c-2140-44ca-aee8-8170679f4c00?bookLang=4846240843956224) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r2 draft · release dev · dev_gates ["picture_walk"] → approved + release prod) | [ ] 확정 · [ ] 빼기 |
| 10 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/lets_read/19fbaaa8-8263-4763-8ca1-58655dca0862/4db16ce5a10f091efefd5dde47193ed7e0448f6d7642c4a91236f1e60bb72c7a.jpg) | My Little Garden | 산책 | 16 | Claude: agree<br>Codex: agree<br>**일치** → walk 1-2 plain (DB 상태 draft) | C: p0 무늬 면지, p1 상자 속 호박. p2 쓰레기 가득한 빈터의 아빠·아들, p3~p4 쓰레기 치우기·타이어 옮기기, p5~p6 흙 붓고 삽질·나무 손질, p…<br>X: p5 흙을 담고 p7~8 씨를 심은 뒤 p10 두 사람이 나란히 물을 준다. p13 싹이 p14 무성한 텃밭으로 자란다. seed, soil, water, gr… | 16쪽 지정: shovel×2, box×2, man×2, boy×2, tire×2, tree×2, cat, sun, corn, bird | CC BY 4.0 · 글 Bridget Krone · 그림 Megan Lotter · 펴냄 Book Dash · [출처](https://www.letsreadasia.org/book/19fbaaa8-8263-4763-8ca1-58655dca0862?bookLang=4846240843956224) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r2 draft · release dev · dev_gates ["picture_walk"] → approved + release prod) | [ ] 확정 · [ ] 빼기 |
| 11 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/lets_read/842ed883-318e-4e89-ba28-f57305e84f5c/f0fbbc4be298d79437fdab8fcde13109f9f02c5a14da55dab5c8a0256b307d28.jpg) | My Street | 산책 | 11 | Claude: agree<br>Codex: agree<br>**일치** → walk 1-2 plain (DB 상태 draft) | C: p0~p5 소년이 바퀴 장난감을 밀며 목수·자전거 수리·음료·재단사·과자 가게 거리를 달림, p6 장난감이 부서져 슬픔, p7~p8 이웃들이 스쿠터를 만들어 줌…<br>X: p2 막대에 달린 바퀴를 굴리다 p5~6 바퀴가 망가지고 p8 이웃들이 모여 p9~10 아이가 탈 것을 만들어 준다. wheel, tools, scooter, … | 11쪽 지정: boy×4, roof, chair, wheel, man, woman, scooter, cloud | CC BY 4.0 · 글 Sadaf Siddique · 그림 Habib Ali · 펴냄 Pratham Books · [출처](https://www.letsreadasia.org/book/842ed883-318e-4e89-ba28-f57305e84f5c?bookLang=4846240843956224) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r2 draft · release dev · dev_gates ["picture_walk"] → approved + release prod) | [ ] 확정 · [ ] 빼기 |
| 12 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/lets_read/2f10a4b0-3f14-4904-a316-c028a9d8899f/961a7da8d13074b30335e4513c32b6466ad0eb1af62956f247da13556861c87e.jpg) | The Little Red String | 산책 | 7 | Claude: agree<br>Codex: agree<br>**일치** → walk 1-2 plain (DB 상태 draft) | C: 빨간 실이 시각적 실마리. p0 할머니 뜨개질·고양이, p1 실에 엉킨 고양이, p2 실뜨기, p3 풍선 줄, p4 안경 고치기, p5 선물 포장·장식, p6 …<br>X: p0~1 고양이가 풀어 놓은 빨간 실이 p2 손가락 놀이, p3 풍선 줄, p4 안경 줄로 바뀐다. cat, string, balloon, glasses. | 6쪽 지정 · 가리킬 것 없음 5쪽: woman, cat, girl, tree, glasses, baby | CC BY 4.0 · 글 Madhumita Srivastava · 그림 Madhumita Srivastava · 펴냄 Pratham Books · [출처](https://www.letsreadasia.org/book/2f10a4b0-3f14-4904-a316-c028a9d8899f?bookLang=4846240843956224) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r3 draft · release dev · dev_gates ["picture_walk"] → approved + release prod) | [ ] 확정 · [ ] 빼기 |
| 13 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/african_storybook/33035/b56dfe450ac20ae5d816c9c6a5aa899b4661afdd07d9b3baf3289cf482eaa0c2.png) | Day with my doll | 읽어 줄 책 | 8 | Claude: aloud agree · 글그림 agree<br>Codex: aloud agree · 글그림 agree<br>**일치** → aloud 1-2 (DB 상태 draft) | C: 같은 소녀와 인형이 머리 빗기·함께 먹기·꽃 따기·목욕·잠옷·잠자기 순서로 나와 글과 맞음.<br>X: 인형의 머리를 빗기고 밥을 먹이고 씻긴 뒤 함께 잠드는 모습이 짧은 글의 순서와 맞는다. | 룽길레가 목욕하는 그림은 어느 그림일까요? → 정답 그림 5 (「It is time for Lungile to bath.」) · 보기 그림 5/2/7 | CC BY 4.0 · 글 SophyMasimula FikileLekhuleni · 그림 Natalie Propa · 펴냄 African Storybook Initiative · [출처](https://www.africanstorybook.org/read/readbook.php?id=33035) · ⚠ 글 작가 이름이 붙어 있음(원 표기 그대로 · 확인 필요) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r1 draft · release dev · dev_gates ["read_aloud"] → approved + release prod)<br>같은 제목 그림 산책(#2, ASb 10428)과 쪽 그림 파일 8장 중 7장이 같다 — 둘 다 낼지 고른다 | **빠짐(23차)** — 글 작가 표기를 원 출처로 확인 못 함 |
| 14 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/african_storybook/33047/b9a203d6719691baefa5612bf33c1ca76a69cb9b43bd40256f68c947cb763e3d.png) | I like | 읽어 줄 책 | 10 | Claude: aloud agree · 글그림 agree<br>Codex: aloud agree · 글그림 agree<br>**일치** → aloud 1-2 (DB 상태 draft) | C: 같은 소녀(룰루)가 쪽마다 줄넘기·책 읽기·설거지·글쓰기·과일 먹기·잠자기를 하는 그림이 각 문장과 맞음. 쪽당 한 문장.<br>X: 줄넘기부터 독서, 설거지, 잠자기까지 루루가 좋아하는 일을 짧은 반복문과 동작으로 보여 준다. | 룰루가 책을 읽는 그림은 어느 그림일까요? → 정답 그림 3 (「I like to read a book.」) · 보기 그림 3/5/7 | CC BY 4.0 · 글 Busisiwe Nombuso, Silindile Immaculate Mtsweni · 그림 Wiehan de Jager · 펴냄 African Storybook Initiative · [출처](https://www.africanstorybook.org/read/readbook.php?id=33047) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r1 draft · release dev · dev_gates ["read_aloud"] → approved + release prod)<br>비슷한 제목 그림 산책 「I Like」(#7)와 쪽 그림 파일 겹침 0장(다른 판) | [ ] 확정 · [ ] 빼기 |
| 15 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/african_storybook/45579/24fdfe5177d274255b19fe2562e26ac207dce4f7da9c8ab0fd0d789e417b45bf.png) | I Lost My Puppy | 읽어 줄 책 | 14 | Claude: aloud agree · 글그림 agree<br>Codex: aloud agree · 글그림 agree<br>**일치** → aloud 1-2 (DB 상태 draft) | C: 강아지를 잃은 아이와 고양이·닭·소·당나귀·오리·염소·말·돼지·토끼·양이 차례로 나오고 12~13쪽에서 갈색 강아지를 다시 찾음. 반복 문형에 쪽마다 동물 하나…<br>X: 강아지를 찾는 질문과 동물 이름이 매번 그림에 맞고, 마지막에는 올리를 찾아 다시 안아 준다. | 강아지인 줄 알았는데 오리였던 그림은 어느 그림일까요? → 정답 그림 6 (「Is that my puppy? No, it's a duck.」) · 보기 그림 6/7/9 | CC BY 4.0 · 글 Vuyiswa Kubalasa · 그림 Vuyiswa Kubalasa · 펴냄 African Storybook Initiative · [출처](https://www.africanstorybook.org/read/readbook.php?id=45579) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r1 draft · release dev · dev_gates ["read_aloud"] → approved + release prod) | [ ] 확정 · [ ] 빼기 |
| 16 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/african_storybook/49581/67975805e49cb320d28252b124aaa7894a8b3f16bb6ebb796375cc380793b0d1.png) | My school uniform | 읽어 줄 책 | 8 | Claude: aloud agree · 글그림 agree<br>Codex: aloud agree · 글그림 agree<br>**일치** → aloud 1-2 (DB 상태 draft) | C: 같은 소녀가 큰 원피스·큰 스웨터·큰 가방·작은 벨트·작은 모자·분홍 양말·새 검은 신발을 차례로 보여 주며 각 문장과 맞음.<br>X: 너무 큰 옷과 끝이 닿지 않는 허리띠, 꼭 맞는 신발까지 아이가 직접 착용해 크기 차이를 보여 준다. | 새 신발만 놓여 있는 그림은 어느 그림일까요? → 정답 그림 6 (「These are my new pair of shoes.」) · 보기 그림 6/3/4 | CC BY 4.0 · 글 African Storybook, Clare Verbeek, Thembani Dladla, Zanele Buthelezi · 그림 Mlungisi Dlamini · 펴냄 School of Education (UKZN) and African Storybook Initiative · [출처](https://www.africanstorybook.org/read/readbook.php?id=49581) | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r1 draft · release dev · dev_gates ["read_aloud"] → approved + release prod) | [ ] 확정 · [ ] 빼기 |
| 17 | ![표지](https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets/african_storybook/9765/4dabcb5c779dfd43338fc95dec6bc48019188ffadc5ed634532a449bd24280ad.jpg) | We Play to Learn | 읽어 줄 책 | 7 | Claude: aloud agree · 글그림 agree<br>Codex: aloud agree · 글그림 agree<br>**일치** → aloud 1-2 (DB 상태 draft) | C: 쪽마다 낱말 하나와 그 사물(공·줄넘기·티셔츠 입은 아이·넷볼 골대·축구 골대·시소·그네)이 맞음. 문장 없는 낱말 책.<br>X: 공과 줄, 두 종류의 골대와 놀이 기구를 짧게 하나씩 소개해 그림에서 바로 찾을 수 있다. | 아이가 그네를 타는 그림은 어느 그림일까요? → 정답 그림 6 (「Swing.」) · 보기 그림 5/6/3 | CC BY 4.0 · 글 Jacan Oyenya Ismail · 그림 Wiehan de Jager, Catherine Groenewald, Felicity Bell, Vusi Malindi · 펴냄 Arua Core Ptc · [출처](https://www.africanstorybook.org/read/readbook.php?id=9765) · ⚠ 그림 작가 목록에 「N/A」 한 칸 | 쓰임 사용자 확정(지금 draft)<br>운영 관문(꾸러미 r1 draft · release dev · dev_gates ["read_aloud"] → approved + release prod) | **빠짐(23차)** — 그림 작가 목록을 원 출처로 확인 못 함 |

## 권마다 자세히

<details><summary><b>1. ABCD - A Nature Alphabet Book</b> — 그림 산책 · 27쪽</summary>

- 책 id `3ac9dbc9-946f-4a67-836d-810606ed09bc` · 원천 lets_read `122d6035-0d32-4899-8203-5866f29ed348` · library_books.status ready · age_band kids · word_count 0
- 꾸러미 `c628f8a1-b202-414a-b1d1-0cdeeafb2bae` r2 · draft · release dev · dev_gates ["picture_walk"] · elements_sha256 `aff8588856a31ff6996486b373ad2d6677111b68aa69d74580257e2e795c6842` · 고친 시각 2026-12-22 08:10 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): walk bands 1-2 · plain · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + gpt-6 · 2026-12-21 21:39 KST
- Claude(claude-opus-5-5) agree: p0~p25 A~Z 자연 알파벳(Ant, Bee, Cloud, Egg, Fish, Moon, Nest, Rain, Tree, Zebra…), p26 A~Z 표. 주제 하나로 이어짐. 단 모든 그림에 큰 글자와 영어 낱말이 인쇄돼 있어 '글 없는 책'이라기보다 알파벳 책(word_count 0 부정확). K Kind·J Jungle·X Xenops·D Dew 는 추상적·희귀
- Codex(GPT-6) agree: p0 개미, p1 벌, p5 물고기, p19 나무, p25 얼룩말을 차례로 짚을 수 있다. p26에서 앞서 본 자연물을 다시 찾는다. ant, bee, fish, tree, zebra.
- 권리 표기 원문: ABCD - A Nature Alphabet Book (English), written by Adrija Ghosh, illustrated by Adrija Ghosh, published by Pratham Books, under a CC BY 4.0 license, via Let's Read (The Asia Foundation), https://www.letsreadasia.org/book/122d6035-0d32-4899-8203-5866f29ed348?bookLang=4846240843956224, originally published at https://storyweaver.org.in/stories/131021-abcd-a-nature-alphabet-book.
- 출처 URL 전부: https://www.letsreadasia.org/book/122d6035-0d32-4899-8203-5866f29ed348?bookLang=4846240843956224 · https://storyweaver.org.in/stories/131021-abcd-a-nature-alphabet-book

| 쪽(그림 번호) | 가리킬 낱말 |
|---|---|
| 0 | ant |
| 1 | bee |
| 2 | cloud |
| 3 | sun |
| 4 | egg |
| 5 | fish |
| 6 | grass |
| 7 | hill |
| 8 | ice |
| 9 | tree |
| 10 | bird |
| 11 | leaf |
| 12 | moon |
| 13 | nest |
| 14 | sea |
| 15 | puddle |
| 16 | porcupine |
| 17 | rain |
| 18 | star |
| 19 | tree |
| 20 | octopus |
| 21 | volcano |
| 22 | wave |
| 23 | bird |
| 24 | yak |
| 25 | zebra |
| 26 | letter |

- 가리킬 것 판정자: claude-opus-5-5 agree · GPT-6 agree
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 물고기는 어느 그림에 있나요? → 그림 5(보기 5/12/19) · 달은 어느 그림에 있나요? → 그림 12(보기 1/12/25) · 얼룩말은 어느 그림에 있나요? → 그림 25(보기 4/18/25)
- 꾸러미 낱말(`words`): bee, fish, moon, star, tree · 여는 장면(`opening`): 그림 4 egg
- `motto_questions`: 키 없음

</details>

<details><summary><b>2. Day with my doll</b> — 그림 산책 · 8쪽</summary>

- 책 id `d459db26-cf97-489d-9403-d9d99bf97ae6` · 원천 african_storybook `10428` · library_books.status ready · age_band kids · word_count 0
- 꾸러미 `24898337-62b9-4164-b353-ba69bb96f67c` r2 · draft · release dev · dev_gates ["picture_walk"] · elements_sha256 `915502374917f2a2b99c8926a244fe4c3d60d88b8bb9eab2ebe033ee064de188` · 고친 시각 2026-12-22 08:10 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): walk bands 1-2 · plain · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + gpt-6 · 2026-12-21 21:39 KST
- Claude(claude-opus-5-5) agree: 소녀와 인형의 하루: p0 인형 안기, p1 빗질, p2 아침(죽·우유), p3 마당 꽃, p4 쿠션 위 인형, p5 대야에서 씻기기, p6 잠옷 입고 옷 갈아입히기, p7 함께 잠. 일과 순서 선명 (doll, brush, bowl, milk, flower, water, pajamas, bed)
- Codex(GPT-6) agree: p1 인형 머리를 빗겨 주고 p2 밥을 먹인 뒤 p5 씻겨 주고 p7 함께 잠든다. doll, comb, feed, wash, sleep.
- 권리 표기 원문: Day with my doll, written by Lawrence A. Konjuro, adapted by Nina Orange, illustrated by Natalie Propa, language: English, © African Storybook Initiative 2014, licensed under CC BY 4.0, African Storybook (https://www.africanstorybook.org/read/readbook.php?id=10428)
- 겹침: 같은 제목 읽어 줄 책(#13, ASb 33035)과 쪽 그림 파일 8장 중 7장이 같다 — 둘 다 낼지 고른다

| 쪽(그림 번호) | 가리킬 낱말 |
|---|---|
| 0 | doll |
| 1 | hair |
| 2 | bowl |
| 3 | girl |
| 4 | pillow |
| 5 | water |
| 6 | box |
| 7 | bed |

- 가리킬 것 판정자: claude-opus-5-5 agree · GPT-6 agree
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 아이가 인형과 함께 자는 그림은 어느 것인가요? → 그림 7(보기 2/7/3) · 노란 꽃은 어느 그림에 있나요? → 그림 3(보기 3/5/1) · 인형을 물로 씻는 그림은 어느 것인가요? → 그림 5(보기 0/7/5)
- 꾸러미 낱말(`words`): doll, flower, bowl, water, bed · 여는 장면(`opening`): 그림 7 bed
- `motto_questions`: 키 없음

</details>

<details><summary><b>3. Dog's Day</b> — 그림 산책 · 17쪽</summary>

- 책 id `0a567106-bcbe-483a-b62e-4a923ff87783` · 원천 gdl `dogs-day` · library_books.status published · age_band kids · word_count 8
- 꾸러미 `8472ce5e-3ce4-4e15-8724-26bda3ff0e18` r2 · draft · release dev · dev_gates ["picture_walk"] · elements_sha256 `62c7501a40c1a06bbd4c31be319dfc7c17af82fe4efa3e6a2a5b18bf57f8ceaa` · 고친 시각 2026-12-22 08:09 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): walk bands 1-2 · plain · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + gpt-6 · 2026-12-21 21:39 KST
- Claude(claude-opus-5-5) agree: p0 로고·p1 Level 배너는 이야기 아님. p2~p16 거리 개가 문 옆에서 자다 등교하는 소년을 보고, 버스·오토릭샤를 쫓고, 고양이를 쫓고, 다른 개들과 먹고, 모래 더미에서 낮잠, 돌아온 소년을 핥는 하루가 그림만으로 이어짐 (이름 붙일 것: dog, gate, bus, car, cat, sand, boy, run, sleep, chase)
- Codex(GPT-6) agree: p2 차 옆에서 자던 개가 p6 버스와 p11 고양이를 뒤쫓고 p16 아이의 얼굴을 핥는다. dog, bus, cat, run, lick.
- 권리 표기 원문: “Dog's Day”. Publisher: Pratham Books. Other Credits:. Via Global Digital Library (https://content.digitallibrary.io/en/book/dogs-day/) — CC-BY-4.0

| 쪽(그림 번호) | 가리킬 낱말 |
|---|---|
| 0 | 제목·판권 쪽(제외) |
| 1 | 제목·판권 쪽(제외) |
| 2 | gate |
| 3 | boy |
| 4 | boy |
| 5 | dog |
| 6 | bus |
| 7 | tree |
| 8 | dog |
| 9 | dog |
| 10 | dog |
| 11 | dog |
| 12 | dog |
| 13 | dog |
| 14 | dog |
| 15 | dog |
| 16 | dog |

- 가리킬 것 판정자: claude-opus-5-5 agree · GPT-6 agree
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 노란 버스는 어느 그림에 있나요? → 그림 6(보기 6/10/14) · 고양이가 표지판 위에 있는 그림은 어느 것인가요? → 그림 10(보기 2/10/16) · 개가 모래 위에서 자는 그림은 어느 것인가요? → 그림 14(보기 3/6/14)
- 꾸러미 낱말(`words`): dog, cat, bus, car, boy, sand · 여는 장면(`opening`): 그림 2 dog
- `motto_questions`: 키 없음

</details>

<details><summary><b>4. I Am a Girl</b> — 그림 산책 · 12쪽</summary>

- 책 id `bbae8d1a-bed8-4e71-9c45-8400f6435095` · 원천 african_storybook `10485` · library_books.status ready · age_band kids · word_count 0
- 꾸러미 `3d6a8a23-eeaf-4b8b-9b4b-b825b8630cbe` r3 · draft · release dev · dev_gates ["picture_walk"] · elements_sha256 `40001f30be4a036d143052e11157580375eb99364574fef32ddb1e2e4652e947` · 고친 시각 2026-12-22 12:17 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): walk bands 1-2 · plain · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + gpt-6 · 2026-12-21 21:39 KST
- Claude(claude-opus-5-5) agree: p0 공놀이에서 빠진 소녀, p1 엄마가 달램, p2·p4 엄마와 시장, p5 신발 가게에서 운동화 고름, p3·p6~p8 밤 촛불 옆 새 신발 바라보고 신어 봄, p9 신발 신고 춤, p10~p11 신발 신은 채 잠든 걸 엄마가 발견. 감정·차례 또렷 (ball, shoes, candle, bed, market, umbrella, dance)
- Codex(GPT-6) agree: p5 가게에서 운동화를 가리킨 아이가 p7 신어 보고 p9 뛰어오른다. p10 이불을 들추자 신은 채로 누워 있다. shoes, bed, jump, blanket.
- 권리 표기 원문: I Am a Girl, written by Ursula Nafula, adapted by Ursula Nafula, illustrated by Rob Owen, language: English, © African Storybook Initiative 2015, licensed under CC BY 4.0, African Storybook (https://www.africanstorybook.org/read/readbook.php?id=10485)

| 쪽(그림 번호) | 가리킬 낱말 |
|---|---|
| 0 | girl |
| 1 | woman |
| 2 | dress |
| 3 | bed |
| 4 | umbrella |
| 5 | shoe |
| 6 | girl |
| 7 | bed |
| 8 | shoe |
| 9 | girl |
| 10 | pillow |
| 11 | shoe |

- 가리킬 것 판정자: claude-opus-5-5 agree · GPT-6 agree · 3회차 고침 0: ball → girl
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 공은 어느 그림에 있나요? → 그림 0(보기 0/5/6) · 촛불은 어느 그림에 있나요? → 그림 6(보기 2/6/0)
- 꾸러미 낱말(`words`): ball, hen, shoe, bed · 여는 장면(`opening`): 그림 5 shoe
- `motto_questions`: 키 없음

</details>

<details><summary><b>5. I Can Dress Myself!</b> — 그림 산책 · 12쪽</summary>

- 책 id `76d2bd7b-c064-4601-990c-827b716647a5` · 원천 lets_read `fa918224-5361-43ba-a036-42fee687fab6` · library_books.status ready · age_band kids · word_count 0
- 꾸러미 `c2c76683-05b0-4295-aded-69044dd1a352` r2 · draft · release dev · dev_gates ["picture_walk"] · elements_sha256 `651c6fc7edc934bad0bbee7ae66b128960328c6ce58ac5320e4307728ddefae1` · 고친 시각 2026-12-22 08:10 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): walk bands 1-2 · plain · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + gpt-6 · 2026-12-21 21:39 KST
- Claude(claude-opus-5-5) agree: p0 시계 있는 방, p1 소녀가 깨고 엄마는 잠, p2~p7 의자 밀기·서랍·침대 밑 신발·빨랫줄 양말·빨래 바구니 뒤지기, p8~p9 타이츠·큰 셔츠 입기, p10~p11 엄마 깨우고 우스운 차림으로 뿌듯 — 옷 입기 이야기 선명 (sock, shoe, shirt, chair, bed, glasses, gloves, hat)
- Codex(GPT-6) agree: p3~4 의자를 밀어 서랍을 뒤지고 p7 빨래 바구니에서 옷을 찾는다. p9 옷을 입고 p11 장갑과 안경까지 갖춘다. chair, basket, shirt, gloves.
- 권리 표기 원문: I Can Dress Myself! (English), written by Bridget Krone, illustrated by Heidel Dedekind, published by Book Dash, under a CC BY 4.0 license, via Let's Read (The Asia Foundation), https://www.letsreadasia.org/book/fa918224-5361-43ba-a036-42fee687fab6?bookLang=4846240843956224, originally published at https://bookdash.org/books/i-can-dress-myself-by-nontobeko-kunene-heidel-dedekind-and-bridget-krone/.
- 출처 URL 전부: https://www.letsreadasia.org/book/fa918224-5361-43ba-a036-42fee687fab6?bookLang=4846240843956224 · https://bookdash.org/books/i-can-dress-myself-by-nontobeko-kunene-heidel-dedekind-and-bridget-krone/

| 쪽(그림 번호) | 가리킬 낱말 |
|---|---|
| 0 | clock |
| 1 | woman |
| 2 | girl |
| 3 | chair |
| 4 | shirt |
| 5 | bed |
| 6 | skirt |
| 7 | basket |
| 8 | chair |
| 9 | chair |
| 10 | lamp |
| 11 | glasses |

- 가리킬 것 판정자: claude-opus-5-5 agree · GPT-6 agree
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 노란 의자를 미는 그림은 어느 것인가요? → 그림 3(보기 3/1) · 초록 모자는 어느 그림에 있나요? → 그림 11(보기 6/11/3)
- 꾸러미 낱말(`words`): chair, sock, bed, hat · 여는 장면(`opening`): 그림 11 hat
- `motto_questions`: 키 없음

</details>

<details><summary><b>6. I know colours</b> — 그림 산책 · 6쪽</summary>

- 책 id `6aa2bcb6-fb19-41d2-af3a-16514f8b2f58` · 원천 african_storybook `10473` · library_books.status ready · age_band kids · word_count 0
- 꾸러미 `8fa92967-2fb7-4a44-acbd-3d9eb415d25e` r2 · draft · release dev · dev_gates ["picture_walk"] · elements_sha256 `f2dab982bf2ea77325d83438218f854221e947b1d4926dfe8b3a6829361f6a88` · 고친 시각 2026-12-22 12:17 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): walk bands 1-2 · plain · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + gpt-6 · 2026-12-21 21:39 KST
- Claude(claude-opus-5-5) agree: 약한 동의. p0~p5 빨강·노랑·파랑·주황·초록·보라 배경에 같은 소녀가 몸짓만 바꿈 — 색 주제는 또렷(red, yellow, blue, orange, green, purple)하나 사물이 없고 빈 공간(글 자리로 보임)이 커 대화거리가 적음
- Codex(GPT-6) agree: p0~5 같은 아이 뒤로 화면 가득 색이 한 가지씩 바뀐다. p1 손가락으로 가리키는 노랑과 p5 팔짱 낀 보라를 비교할 수 있다. red, yellow, blue, purple.
- 권리 표기 원문: I know colours, written by Caren Echesa, adapted by Nina Orange, illustrated by Jesse Breytenbach, language: English, © African Storybook Initiative 2015, licensed under CC BY 4.0, African Storybook (https://www.africanstorybook.org/read/readbook.php?id=10473)

| 쪽(그림 번호) | 가리킬 낱말 |
|---|---|
| 0 | girl |
| 1 | girl |
| 2 | girl |
| 3 | dress |
| 4 | dress |
| 5 | girl |

- 가리킬 것 판정자: claude-opus-5-5 agree · GPT-6 agree · 3회차 고침 1: - → girl
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 파란색 그림은 어느 것인가요? → 그림 2(보기 2/0/4) · 초록색 그림은 어느 것인가요? → 그림 4(보기 1/4)
- 꾸러미 낱말(`words`): red, yellow, blue, green, purple · 여는 장면(`opening`): 그림 0 red
- `motto_questions`: 키 없음

</details>

<details><summary><b>7. I Like</b> — 그림 산책 · 11쪽</summary>

- 책 id `49b7e962-a0f7-466b-acd3-e7b909994969` · 원천 lets_read `aad7b0a1-bb09-45fc-a378-d509969c33f8` · library_books.status ready · age_band kids · word_count 0
- 꾸러미 `bce963c0-09ab-4fc1-ad04-f547dc09cfb6` r2 · draft · release dev · dev_gates ["picture_walk"] · elements_sha256 `1cd7561621bf1beaa29d28d2d7a1a6f0f57fd2a429c95dcaaff7b1d72fc382fc` · 고친 시각 2026-12-22 08:10 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): walk bands 1-2 · plain · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + gpt-6 · 2026-12-21 21:39 KST
- Claude(claude-opus-5-5) agree: 소녀가 좋아하는 것들 한 주제: p0~p2 줄넘기, p3 책 읽기, p4 꽃밭 놀이, p5 설거지, p6 칠판에 abc, p7 과일, p8 달 아래 잠, p9 엄마의 개 이야기, p10 모아 보기 (rope, book, flower, dish, apple, grapes, bed, moon)
- Codex(GPT-6) agree: p1 줄넘기, p3 책 읽기, p7 과일 먹기 등 같은 아이가 즐기는 일을 p10 그림에서 다시 찾을 수 있다. jump, read, apple, pear.
- 권리 표기 원문: I Like (English), written by Ursula Nafula, illustrated by Wiehan de Jager, published by African Storybook Initiative, under a CC BY 4.0 license, via Let's Read (The Asia Foundation), https://www.letsreadasia.org/book/aad7b0a1-bb09-45fc-a378-d509969c33f8?bookLang=4846240843956224, originally published at https://africanstorybook.org/#.
- 출처 URL 전부: https://www.letsreadasia.org/book/aad7b0a1-bb09-45fc-a378-d509969c33f8?bookLang=4846240843956224 · https://africanstorybook.org/#
- 겹침: 비슷한 제목 읽어 줄 책 「I like」(#14)와 쪽 그림 파일 겹침 0장(다른 판)

| 쪽(그림 번호) | 가리킬 낱말 |
|---|---|
| 0 | rope |
| 1 | girl |
| 2 | rope |
| 3 | book |
| 4 | flower |
| 5 | pot |
| 6 | board |
| 7 | apple |
| 8 | bed |
| 9 | woman |
| 10 | pillow |

- 가리킬 것 판정자: claude-opus-5-5 agree · GPT-6 agree
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 사과는 어느 그림에 있나요? → 그림 7(보기 7/3/8) · 개 그림이 나오는 것은 어느 것인가요? → 그림 9(보기 8/9)
- 꾸러미 낱말(`words`): book, apple, dog, bed, flower · 여는 장면(`opening`): 그림 3 book
- `motto_questions`: 키 없음

</details>

<details><summary><b>8. Josias goes shopping</b> — 그림 산책 · 5쪽</summary>

- 책 id `1531d4ca-3203-4639-b572-34fa4ee7c97a` · 원천 african_storybook `33739` · library_books.status ready · age_band kids · word_count 0
- 꾸러미 `9dc0e739-f74d-4ac9-a4a6-4e4e7212de28` r2 · draft · release dev · dev_gates ["picture_walk"] · elements_sha256 `d2d99feb8529cb0a33d6bde6fcfd4dcb39904c9912c3593931c383caea0dafe0` · 고친 시각 2026-12-22 08:09 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): walk bands 1-2 · plain · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + gpt-6 · 2026-12-21 21:39 KST
- Claude(claude-opus-5-5) agree: 경계선. 아이 크레용 그림으로 단순함. p0 가게의 남자, p1 파란 셔츠 사람(다소 모호), p2 병 선반, p3 계산대에서 돈 내기, p4 아이스캔디 먹기 — 장보기 흐름은 읽힘 (shop, shelf, bottle, money, ice pop, sun)
- Codex(GPT-6) agree: p2 진열대에서 빨간 병을 고른 아이가 p3 계산대에 들른 뒤 p4 병을 입에 댄다. shelf, bottle, red, drink.
- 권리 표기 원문: Josias goes shopping, written by Josias M, illustrated by Josias M, language: English, © African Storybook Initiative 2019, licensed under CC BY 4.0, African Storybook (https://www.africanstorybook.org/read/readbook.php?id=33739)

| 쪽(그림 번호) | 가리킬 낱말 |
|---|---|
| 0 | window |
| 1 | shirt |
| 2 | bottle |
| 3 | boy |
| 4 | man |

- 가리킬 것 판정자: claude-opus-5-5 agree · GPT-6 agree
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 돈을 내는 그림은 어느 것인가요? → 그림 3(보기 3/1/2) · 파란 윗옷을 입은 아이는 어느 그림에 있나요? → 그림 1(보기 4/1)
- 꾸러미 낱말(`words`): sun, blue, money, eat · 여는 장면(`opening`): 그림 0 sun
- `motto_questions`: 키 없음

</details>

<details><summary><b>9. Lost Toy</b> — 그림 산책 · 14쪽</summary>

- 책 id `7c659843-cb1b-4045-89f5-9d4525e93c90` · 원천 lets_read `b5acf17c-2140-44ca-aee8-8170679f4c00` · library_books.status ready · age_band kids · word_count 0
- 꾸러미 `fe092036-e7dc-49e2-899b-59d8d31c3b3f` r2 · draft · release dev · dev_gates ["picture_walk"] · elements_sha256 `91761d882f449be1685a20ded8588439ffbfc98dc9c640440b3d4ba0eea0397f` · 고친 시각 2026-12-22 12:17 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): walk bands 1-2 · plain · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + gpt-6 · 2026-12-21 21:39 KST
- Claude(claude-opus-5-5) agree: p1 버스에서 기린 인형 든 소년, p2~p4 인형이 남의 바구니에 들어가 소년이 울며 찾음, p5~p7 시장 오렌지 위로 떨어짐(p6 가격표 'R 6.50' 소량), p8~p10 개가 물고 감, p11~p12 남자가 돌려주고 소년이 안음. 잃고 찾기 흐름 또렷 (giraffe, toy, bus, orange, basket, dog, cry, hug)
- Codex(GPT-6) agree: p1 안고 있던 기린 인형을 p3 잃어 울고 p7~9 바구니에서 튀어나온 인형이 개를 타고 p12 아이 품으로 돌아온다. giraffe, basket, dog, hug.
- 권리 표기 원문: Lost Toy (English), written by Sam Beckbessinger, illustrated by Amy Slatem, published by Book Dash, under a CC BY 4.0 license, via Let's Read (The Asia Foundation), https://www.letsreadasia.org/book/b5acf17c-2140-44ca-aee8-8170679f4c00?bookLang=4846240843956224, originally published at https://bookdash.org/books/lost-toy/.
- 출처 URL 전부: https://www.letsreadasia.org/book/b5acf17c-2140-44ca-aee8-8170679f4c00?bookLang=4846240843956224 · https://bookdash.org/books/lost-toy/

| 쪽(그림 번호) | 가리킬 낱말 |
|---|---|
| 0 | orange |
| 1 | bag |
| 2 | bus |
| 3 | giraffe |
| 4 | bus |
| 5 | orange |
| 6 | bus |
| 7 | giraffe |
| 8 | dog |
| 9 | dog |
| 10 | man |
| 11 | boy |
| 12 | giraffe |
| 13 | giraffe |

- 가리킬 것 판정자: claude-opus-5-5 agree · GPT-6 agree · 3회차 고침 6: - → bus
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 강아지는 어느 그림에 있나요? → 그림 8(보기 8/1/2) · 빨간 모자를 쓴 아저씨는 어느 그림에 있나요? → 그림 2(보기 2/12/7)
- 꾸러미 낱말(`words`): giraffe, dog, orange, bag, hat, heart · 여는 장면(`opening`): 그림 8 dog
- `motto_questions`: 키 없음

</details>

<details><summary><b>10. My Little Garden</b> — 그림 산책 · 16쪽</summary>

- 책 id `db59b22b-343f-4256-a7bc-98678bc638d2` · 원천 lets_read `19fbaaa8-8263-4763-8ca1-58655dca0862` · library_books.status ready · age_band kids · word_count 0
- 꾸러미 `7bdadcf1-8305-49e9-b02e-fc353f75c21b` r2 · draft · release dev · dev_gates ["picture_walk"] · elements_sha256 `c3a615cdcb7d7af574754b0c0729186393416631aa2836fd19ffcf4e347a7167` · 고친 시각 2026-12-22 08:10 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): walk bands 1-2 · plain · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + gpt-6 · 2026-12-21 21:39 KST
- Claude(claude-opus-5-5) agree: p0 무늬 면지, p1 상자 속 호박. p2 쓰레기 가득한 빈터의 아빠·아들, p3~p4 쓰레기 치우기·타이어 옮기기, p5~p6 흙 붓고 삽질·나무 손질, p7~p9 씨 심기·묘목, p10 물주기, p11~p13 잡초 뽑기·가꾸기, p14 옥수수·호박 가득한 정원, p15 새. 정원 만들기 차례 또렷(p2 철조망은 배경일 뿐) (tire, shovel, seed, water, corn, pumpkin, cat, bird)
- Codex(GPT-6) agree: p5 흙을 담고 p7~8 씨를 심은 뒤 p10 두 사람이 나란히 물을 준다. p13 싹이 p14 무성한 텃밭으로 자란다. seed, soil, water, grow, corn.
- 권리 표기 원문: My Little Garden (English), written by Bridget Krone, illustrated by Megan Lotter, published by Book Dash, under a CC BY 4.0 license, via Let's Read (The Asia Foundation), https://www.letsreadasia.org/book/19fbaaa8-8263-4763-8ca1-58655dca0862?bookLang=4846240843956224, originally published at https://bookdash.org/books/my-little-garden/.
- 출처 URL 전부: https://www.letsreadasia.org/book/19fbaaa8-8263-4763-8ca1-58655dca0862?bookLang=4846240843956224 · https://bookdash.org/books/my-little-garden/

| 쪽(그림 번호) | 가리킬 낱말 |
|---|---|
| 0 | shovel |
| 1 | box |
| 2 | man |
| 3 | boy |
| 4 | tire |
| 5 | shovel |
| 6 | tree |
| 7 | cat |
| 8 | man |
| 9 | tire |
| 10 | sun |
| 11 | boy |
| 12 | box |
| 13 | tree |
| 14 | corn |
| 15 | bird |

- 가리킬 것 판정자: claude-opus-5-5 agree · GPT-6 agree
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 바나나는 어느 그림에 있나요? → 그림 3(보기 3/5/10) · 옥수수는 어느 그림에 있나요? → 그림 14(보기 14/4/10)
- 꾸러미 낱말(`words`): cat, banana, box, bird, water, corn · 여는 장면(`opening`): 그림 2 cat
- `motto_questions`: 키 없음

</details>

<details><summary><b>11. My Street</b> — 그림 산책 · 11쪽</summary>

- 책 id `2d649d1b-e06a-454b-b888-f00cf70b0562` · 원천 lets_read `842ed883-318e-4e89-ba28-f57305e84f5c` · library_books.status ready · age_band kids · word_count 0
- 꾸러미 `67332326-af43-44e1-b707-34da2013bd9b` r2 · draft · release dev · dev_gates ["picture_walk"] · elements_sha256 `143e2c3e35a7d8ee39152b7cb8af6c7dfae3822f60a5e8dab53e2d8abd339f53` · 고친 시각 2026-12-22 08:10 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): walk bands 1-2 · plain · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + gpt-6 · 2026-12-21 21:39 KST
- Claude(claude-opus-5-5) agree: p0~p5 소년이 바퀴 장난감을 밀며 목수·자전거 수리·음료·재단사·과자 가게 거리를 달림, p6 장난감이 부서져 슬픔, p7~p8 이웃들이 스쿠터를 만들어 줌, p9 환호, p10 고양이와 타고 감. 장면이 붐비지만 중심 행동 또렷 (cat, bicycle, watermelon, chair, scooter, wheel)
- Codex(GPT-6) agree: p2 막대에 달린 바퀴를 굴리다 p5~6 바퀴가 망가지고 p8 이웃들이 모여 p9~10 아이가 탈 것을 만들어 준다. wheel, tools, scooter, ride.
- 권리 표기 원문: My Street (English), written by Sadaf Siddique, illustrated by Habib Ali, published by Pratham Books, under a CC BY 4.0 license, via Let's Read (The Asia Foundation), https://www.letsreadasia.org/book/842ed883-318e-4e89-ba28-f57305e84f5c?bookLang=4846240843956224, originally published at https://storyweaver.org.in/stories/204325-my-street.
- 출처 URL 전부: https://www.letsreadasia.org/book/842ed883-318e-4e89-ba28-f57305e84f5c?bookLang=4846240843956224 · https://storyweaver.org.in/stories/204325-my-street

| 쪽(그림 번호) | 가리킬 낱말 |
|---|---|
| 0 | boy |
| 1 | roof |
| 2 | boy |
| 3 | chair |
| 4 | boy |
| 5 | wheel |
| 6 | boy |
| 7 | man |
| 8 | woman |
| 9 | scooter |
| 10 | cloud |

- 가리킬 것 판정자: claude-opus-5-5 agree · GPT-6 agree
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 빨간 자전거는 어느 그림에 있나요? → 그림 3(보기 3/6/9) · 분홍 하늘은 어느 그림에 있나요? → 그림 10(보기 10/0/6)
- 꾸러미 낱말(`words`): cat, bike, chair, toy, sky, happy · 여는 장면(`opening`): 그림 0 cat
- `motto_questions`: 키 없음

</details>

<details><summary><b>12. The Little Red String</b> — 그림 산책 · 7쪽</summary>

- 책 id `77f37c4b-2dc2-4e40-a7c2-a09a6dee7b40` · 원천 lets_read `2f10a4b0-3f14-4904-a316-c028a9d8899f` · library_books.status ready · age_band kids · word_count 0
- 꾸러미 `69bfa5ae-ebe2-4928-ba4b-bd2b65613b05` r3 · draft · release dev · dev_gates ["picture_walk"] · elements_sha256 `e728fd9e07c4d8ecbe3eaad490e9154618a669a69a81ad249c262db2eeb8b6dd` · 고친 시각 2026-12-22 12:17 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): walk bands 1-2 · plain · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + gpt-6 · 2026-12-21 21:39 KST
- Claude(claude-opus-5-5) agree: 빨간 실이 시각적 실마리. p0 할머니 뜨개질·고양이, p1 실에 엉킨 고양이, p2 실뜨기, p3 풍선 줄, p4 안경 고치기, p5 선물 포장·장식, p6 빨간 털모자 아기 맞이. 콜라주가 붐비고 일부 연결은 추론 필요 (string, cat, balloon, glasses, gift, baby, hat)
- Codex(GPT-6) agree: p0~1 고양이가 풀어 놓은 빨간 실이 p2 손가락 놀이, p3 풍선 줄, p4 안경 줄로 바뀐다. cat, string, balloon, glasses.
- 권리 표기 원문: The Little Red String (English), written by Madhumita Srivastava, illustrated by Madhumita Srivastava, published by Pratham Books, under a CC BY 4.0 license, via Let's Read (The Asia Foundation), https://www.letsreadasia.org/book/2f10a4b0-3f14-4904-a316-c028a9d8899f?bookLang=4846240843956224, originally published at https://storyweaver.org.in/stories/25847-the-little-red-string.
- 출처 URL 전부: https://www.letsreadasia.org/book/2f10a4b0-3f14-4904-a316-c028a9d8899f?bookLang=4846240843956224 · https://storyweaver.org.in/stories/25847-the-little-red-string

| 쪽(그림 번호) | 가리킬 낱말 |
|---|---|
| 0 | woman |
| 1 | cat |
| 2 | girl |
| 3 | tree |
| 4 | glasses |
| 5 | 가리킬 것 없음(3회차에서도 두 AI 갈림) |
| 6 | baby |

- 가리킬 것 판정자: claude-opus-5-5 agree · GPT-6 agree · 3회차 고침 3: balloon → tree / 5: balloon → 가리킬 것 없음(claude cat / codex girl)
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 아기는 어느 그림에 있나요? → 그림 6(보기 6/1/3) · 하얀 풍선은 어느 그림에 있나요? → 그림 3(보기 3/1/4)
- 꾸러미 낱말(`words`): cat, ball, baby, hat, red · 여는 장면(`opening`): 그림 0 red
- `motto_questions`: 키 없음

</details>

<details><summary><b>13. Day with my doll</b> — 읽어 줄 책 · 8쪽</summary>

- 책 id `3c3cb594-cf48-44fc-8283-1bde5e9b83e5` · 원천 african_storybook `33035` · library_books.status ready · age_band kids · word_count 41
- 꾸러미 `8d49c3f5-c910-4d78-827c-973ee18d4d9b` r1 · draft · release dev · dev_gates ["read_aloud"] · elements_sha256 `2c828dfbc921bb53e978a8cc48d22c9f1b9fa65cb5be5f214ea27bded896fef0` · 고친 시각 2026-12-22 08:09 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): aloud bands 1-2 · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + GPT-6 · 2026-12-22 07:54 KST
- Claude(claude-opus-5-5) aloud agree · 글그림 agree: 같은 소녀와 인형이 머리 빗기·함께 먹기·꽃 따기·목욕·잠옷·잠자기 순서로 나와 글과 맞음.
- Codex(GPT-6) aloud agree · 글그림 agree: 인형의 머리를 빗기고 밥을 먹이고 씻긴 뒤 함께 잠드는 모습이 짧은 글의 순서와 맞는다.
- 권리 표기 원문: Day with my doll, written by SophyMasimula FikileLekhuleni, illustrated by Natalie Propa, language: English, © African Storybook Initiative 2019, licensed under CC BY 4.0, African Storybook (https://www.africanstorybook.org/read/readbook.php?id=33035)
- 겹침: 같은 제목 그림 산책(#2, ASb 10428)과 쪽 그림 파일 8장 중 7장이 같다 — 둘 다 낼지 고른다

| 쪽 | 글(page_words) |
|---|---|
| 1 (그림 0) | This is my doll, Lungile. |
| 2 (그림 1) | I like to play with her hair. |
| 3 (그림 2) | We eat together. |
| 4 (그림 3) | Today, we pick up flowers. |
| 5 (그림 4) | Lungile loves flowers. |
| 6 (그림 5) | It is time for Lungile to bath. |
| 7 (그림 6) | We are wearing our pyjamas. |
| 8 (그림 7) | It is time to sleep, goodnight. |

- 읽어 줄 책 질문(관문용 `read_aloud.questions`): 룽길레가 목욕하는 그림은 어느 그림일까요? · 보기 그림 5/2/7 · 정답 그림 5 · 근거 text 「It is time for Lungile to bath.」 · 질문 판정 claude-opus-5-5 + GPT-6 · 글그림 판정 claude-opus-5-5 + GPT-6
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 꽃을 따는 그림은? → 그림 3(보기 3/2) · 목욕할 시간인 그림은? → 그림 5(보기 4/5/6) · 잘 시간인 그림은? → 그림 7(보기 6/7)
- 꾸러미 낱말(`words`): hair, eat, pick, sleep, play, time · 여는 장면(`opening`): 그림 1 hair
- `motto_questions`: 키 없음

</details>

<details><summary><b>14. I like</b> — 읽어 줄 책 · 10쪽</summary>

- 책 id `dfbcf2c4-00eb-4900-8ea3-7d8ee2bf5250` · 원천 african_storybook `33047` · library_books.status ready · age_band kids · word_count 62
- 꾸러미 `f059859d-3f9c-4bb2-a8ca-60f6a0114f7b` r1 · draft · release dev · dev_gates ["read_aloud"] · elements_sha256 `c588fb21266272d27e8cee38dd72b4ec3c4bd7a9b122dbaabc39520d5e32daac` · 고친 시각 2026-12-22 08:09 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): aloud bands 1-2 · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + GPT-6 · 2026-12-22 07:54 KST
- Claude(claude-opus-5-5) aloud agree · 글그림 agree: 같은 소녀(룰루)가 쪽마다 줄넘기·책 읽기·설거지·글쓰기·과일 먹기·잠자기를 하는 그림이 각 문장과 맞음. 쪽당 한 문장.
- Codex(GPT-6) aloud agree · 글그림 agree: 줄넘기부터 독서, 설거지, 잠자기까지 루루가 좋아하는 일을 짧은 반복문과 동작으로 보여 준다.
- 권리 표기 원문: I like, written by Busisiwe Nombuso, Silindile Immaculate Mtsweni, illustrated by Wiehan de Jager, language: English, © African Storybook Initiative 2019, licensed under CC BY 4.0, African Storybook (https://www.africanstorybook.org/read/readbook.php?id=33047)
- 겹침: 비슷한 제목 그림 산책 「I Like」(#7)와 쪽 그림 파일 겹침 0장(다른 판)

| 쪽 | 글(page_words) |
|---|---|
| 1 (그림 0) | hello my name is Lulu I like skipping rope. |
| 2 (그림 1) | Because it helps me to exercise my body |
| 3 (그림 2) | I like to share my things. |
| 4 (그림 3) | I like to read a book. |
| 5 (그림 4) | I like to have friends. |
| 6 (그림 5) | I like to wash dishes. |
| 7 (그림 6) | I like to write. |
| 8 (그림 7) | I like to eat fruits. |
| 9 (그림 8) | I like to sleep enough. |
| 10 (그림 9) | I like the songs my mom sing for me. |

- 읽어 줄 책 질문(관문용 `read_aloud.questions`): 룰루가 책을 읽는 그림은 어느 그림일까요? · 보기 그림 3/5/7 · 정답 그림 3 · 근거 text 「I like to read a book.」 · 질문 판정 claude-opus-5-5 + GPT-6 · 글그림 판정 claude-opus-5-5 + GPT-6
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 책을 읽는 그림은? → 그림 3(보기 3/2) · 설거지하는 그림은? → 그림 5(보기 4/5/6) · 엄마가 노래해 주는 그림은? → 그림 9(보기 8/9)
- 꾸러미 낱말(`words`): book, read, write, sleep, eat, friend · 여는 장면(`opening`): 그림 3 book
- `motto_questions`: 키 없음

</details>

<details><summary><b>15. I Lost My Puppy</b> — 읽어 줄 책 · 14쪽</summary>

- 책 id `46ea5250-0d41-4b94-ac0c-5fd7f416864f` · 원천 african_storybook `45579` · library_books.status ready · age_band kids · word_count 106
- 꾸러미 `b922f2c1-4ab0-47e5-8ee5-e43cc74309cf` r1 · draft · release dev · dev_gates ["read_aloud"] · elements_sha256 `00179018a48019b3c2916b2a5f31a741467a697ad86bfb509edc761a567943d8` · 고친 시각 2026-12-22 08:09 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): aloud bands 1-2 · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + GPT-6 · 2026-12-22 07:54 KST
- Claude(claude-opus-5-5) aloud agree · 글그림 agree: 강아지를 잃은 아이와 고양이·닭·소·당나귀·오리·염소·말·돼지·토끼·양이 차례로 나오고 12~13쪽에서 갈색 강아지를 다시 찾음. 반복 문형에 쪽마다 동물 하나가 정확히 맞음.
- Codex(GPT-6) aloud agree · 글그림 agree: 강아지를 찾는 질문과 동물 이름이 매번 그림에 맞고, 마지막에는 올리를 찾아 다시 안아 준다.
- 권리 표기 원문: I Lost My Puppy, written by Vuyiswa Kubalasa, illustrated by Vuyiswa Kubalasa, language: English, © African Storybook Initiative 2023, licensed under CC BY 4.0, African Storybook (https://www.africanstorybook.org/read/readbook.php?id=45579)

| 쪽 | 글(page_words) |
|---|---|
| 1 (그림 0) | I have a puppy. His name is Olly. |
| 2 (그림 1) | Oh no. I lost my puppy. |
| 3 (그림 2) | Is that my puppy? No, it's a cat. |
| 4 (그림 3) | Is that my puppy? No, it's a chicken. |
| 5 (그림 4) | Is that my puppy? No, it's a cow. |
| 6 (그림 5) | Is that my puppy? No, it's a donkey. |
| 7 (그림 6) | Is that my puppy? No, it's a duck. |
| 8 (그림 7) | Is that my puppy? No, it's a goat. |
| 9 (그림 8) | Is that my puppy? No, it's a horse. |
| 10 (그림 9) | Is that my puppy? No, it's a pig. |
| 11 (그림 10) | Is that my puppy? No, it's a rabbit. |
| 12 (그림 11) | Is that my puppy? No, it's a sheep. |
| 13 (그림 12) | Is that my puppy? Yes, I've found Olly. |
| 14 (그림 13) | I love my puppy. |

- 읽어 줄 책 질문(관문용 `read_aloud.questions`): 강아지인 줄 알았는데 오리였던 그림은 어느 그림일까요? · 보기 그림 6/7/9 · 정답 그림 6 · 근거 text 「Is that my puppy? No, it's a duck.」 · 질문 판정 claude-opus-5-5 + GPT-6 · 글그림 판정 claude-opus-5-5 + GPT-6
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 소가 나온 그림은? → 그림 4(보기 3/4) · 말이 나온 그림은? → 그림 8(보기 8/9/7) · 강아지를 찾은 그림은? → 그림 12(보기 11/12)
- 꾸러미 낱말(`words`): puppy, cat, cow, horse, no, yes · 여는 장면(`opening`): 그림 2 cat
- `motto_questions`: 키 없음

</details>

<details><summary><b>16. My school uniform</b> — 읽어 줄 책 · 8쪽</summary>

- 책 id `fd2d88a0-8df9-41e9-bbef-c523b15b3963` · 원천 african_storybook `49581` · library_books.status ready · age_band kids · word_count 64
- 꾸러미 `872bf1ea-8cb9-4717-b1e8-6df9b2864c04` r1 · draft · release dev · dev_gates ["read_aloud"] · elements_sha256 `bfe00ea8a864673d5f758934f6fd16f73bae22a48cf622bbb8affdfb8529da15` · 고친 시각 2026-12-22 08:09 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): aloud bands 1-2 · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + GPT-6 · 2026-12-22 07:54 KST
- Claude(claude-opus-5-5) aloud agree · 글그림 agree: 같은 소녀가 큰 원피스·큰 스웨터·큰 가방·작은 벨트·작은 모자·분홍 양말·새 검은 신발을 차례로 보여 주며 각 문장과 맞음.
- Codex(GPT-6) aloud agree · 글그림 agree: 너무 큰 옷과 끝이 닿지 않는 허리띠, 꼭 맞는 신발까지 아이가 직접 착용해 크기 차이를 보여 준다.
- 권리 표기 원문: My school uniform, written by African Storybook, Clare Verbeek, Thembani Dladla, Zanele Buthelezi, translated by Kutlwano Pascaline Mosweu, illustrated by Mlungisi Dlamini, language: English, © School of Education (UKZN) and African Storybook Initiative 2018, licensed under CC BY 4.0, African Storybook (https://www.africanstorybook.org/read/readbook.php?id=49581)

| 쪽 | 글(page_words) |
|---|---|
| 1 (그림 0) | My sister's dress is too big for me! |
| 2 (그림 1) | My brother's jersey is also too big for me. |
| 3 (그림 2) | My school bag is big. But it is not too bad! |
| 4 (그림 3) | This old belt, is very small. |
| 5 (그림 4) | This hat is literally for my doll. |
| 6 (그림 5) | My socks are a perfect fit. The only problem is the color! |
| 7 (그림 6) | These are my new pair of shoes. |
| 8 (그림 7) | They fit me perfectly. |

- 읽어 줄 책 질문(관문용 `read_aloud.questions`): 새 신발만 놓여 있는 그림은 어느 그림일까요? · 보기 그림 6/3/4 · 정답 그림 6 · 근거 text 「These are my new pair of shoes.」 · 질문 판정 claude-opus-5-5 + GPT-6 · 글그림 판정 claude-opus-5-5 + GPT-6
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 너무 작은 허리띠가 나온 그림은? → 그림 3(보기 3/2) · 새 신발이 나온 그림은? → 그림 6(보기 5/6) · 언니 원피스가 큰 그림은? → 그림 0(보기 0/1/4)
- 꾸러미 낱말(`words`): dress, bag, hat, big, small, old · 여는 장면(`opening`): 그림 2 bag
- `motto_questions`: 키 없음

</details>

<details><summary><b>17. We Play to Learn</b> — 읽어 줄 책 · 7쪽</summary>

- 책 id `655bb0f3-2072-4b2c-90f0-cd9bcd181d57` · 원천 african_storybook `9765` · library_books.status ready · age_band kids · word_count 11
- 꾸러미 `2153c9f3-bc8b-4705-b71e-4248a3cac92b` r1 · draft · release dev · dev_gates ["read_aloud"] · elements_sha256 `e29ed09b54583be5f7ddcfb8ddf871617acc0722e23562270753900a8f53590f` · 고친 시각 2026-12-22 08:09 KST
- 쓰임(DB `library_seed_catalog.curation_meta.play_usage`): aloud bands 1-2 · status **draft** · 두 AI 일치 기록 claude-opus-5-5 + GPT-6 · 2026-12-22 07:54 KST
- Claude(claude-opus-5-5) aloud agree · 글그림 agree: 쪽마다 낱말 하나와 그 사물(공·줄넘기·티셔츠 입은 아이·넷볼 골대·축구 골대·시소·그네)이 맞음. 문장 없는 낱말 책.
- Codex(GPT-6) aloud agree · 글그림 agree: 공과 줄, 두 종류의 골대와 놀이 기구를 짧게 하나씩 소개해 그림에서 바로 찾을 수 있다.
- 권리 표기 원문: We Play to Learn, written by Jacan Oyenya Ismail, illustrated by Wiehan de Jager, Catherine Groenewald, N/A, Felicity Bell, Vusi Malindi, language: English, © Arua Core Ptc 2015, licensed under CC BY 4.0, African Storybook (https://www.africanstorybook.org/read/readbook.php?id=9765)

| 쪽 | 글(page_words) |
|---|---|
| 1 (그림 0) | Ball. |
| 2 (그림 1) | Rope. |
| 3 (그림 2) | T-Shirt. |
| 4 (그림 3) | Netball goal post. |
| 5 (그림 4) | Football goal post. |
| 6 (그림 5) | See-Saw. |
| 7 (그림 6) | Swing. |

- 읽어 줄 책 질문(관문용 `read_aloud.questions`): 아이가 그네를 타는 그림은 어느 그림일까요? · 보기 그림 5/6/3 · 정답 그림 6 · 근거 text 「Swing.」 · 질문 판정 claude-opus-5-5 + GPT-6 · 글그림 판정 claude-opus-5-5 + GPT-6
- 꾸러미 이해 질문(`questions`, 그림 번호 보기): 공이 나온 그림은? → 그림 0(보기 0/1) · 줄넘기 줄이 나온 그림은? → 그림 1(보기 2/1) · 그네가 나온 그림은? → 그림 6(보기 5/6/4)
- 꾸러미 낱말(`words`): ball, rope, swing, shirt, goal · 여는 장면(`opening`): 그림 3 goal
- `motto_questions`: 키 없음

</details>

## 찾아본 곳

- 후보·남은 조건: `scripts/play/open-books/reviews/r11/prod-candidates-ga.json`(도구 `prod-candidates-r11.mts`) · 판정 코드 `apps/web/src/lib/play-factory/band-stock.ts`(`unmet`·`walkUnmet`) · `apps/web/src/lib/play-content/storyweaver-usage.ts`(`usageHasUse`·`usageAiAgreed`).
- DB(select 만): `library_books`(제목·원천·license·cover_image_url·illustrations·`curation_metadata.attribution`/`publication_attribution`) · `library_seed_catalog.curation_meta.play_usage`(17권 모두 여기 · 책 행 `curation_metadata.play_usage` 는 17권 모두 없음) · `play_book_bundles` 최신 판(edition 없음): `walk.points`/`walk.no_point` · `read_aloud.questions` · `page_words` · `questions` · `words` · `opening` · `release` · `dev_gates`.
- 그림 산책 쓰임 두 AI 답: `scripts/play/usage/answers/walk-20261221/{claude,codex}-answer-01.json`(쪽 그림을 직접 연 판정 · PROGRESS 「그림 산책 쓰임 풀림」). 가리킬 낱말 3회차: `walk-r3.mts` + 결정 파일(scratchpad `r5/decisions-r3.json`).
- 읽어 줄 책 쓰임 두 AI 답: scratchpad `r5/answers/{claude,codex}/asb.json`(열리는 책 5차 · `usage_aloud_12`·`text_picture`·`why`) — **저장소에는 사본이 없다**(DB 에는 일치 결과 `ai_agreement` 만).
- `library_books.source_url` 은 17권 모두 비어 있어 출처 URL 은 `publication_attribution.sources` 에서 가져왔다.
