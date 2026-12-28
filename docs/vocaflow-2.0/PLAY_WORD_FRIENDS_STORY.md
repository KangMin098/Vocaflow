# everyEn Play — 말벗 세계 이야기 대본 (말이 사라진 바다)

> 2026-12-29 · 1판(38차) · 초안 · 발행 없음
> 바탕: [PLAY_WORD_FRIENDS_WORLD_DESIGN.md](./PLAY_WORD_FRIENDS_WORLD_DESIGN.md) 「지금 하는 범위」와 §2 「말이 사라진 바다」 여섯 장.
> 이 대본은 §2 에서 **맞수와 대회와 겨루기를 모두 뺐다.** 이야기를 끄는 것은 섬마다 한 명의 **등대지기**와 **「고요」의 수수께끼**다. 등대지기는 아이를 시험하지 않는다. 등대에 불을 켜는 일을 아이와 함께 한다.
> 이름은 모두 가칭이다. 레벨마다 만나는 말벗 이름은 PLAY_WORD_FRIENDS_ROSTER.json 에서 채웠다(37차 · 섬 6 등대지기는 섬 1 친구 Dov 와 겹쳐 Pem 으로 바꿈 · Nim 은 Nim's Island 와 겹쳐 뺌). 이미 정한 셋만 이름을 쓴다: Pip(i1-l1) · Bix(i4-l1) · Ren(i6-l1). 아이가 고른 주인공은 `{hero}` 자리다.
> 매직 잠자리채의 잡기 판은 뒤로 미룬 일이라, 이 대본에서는 등대지기가 주는 **작은 등불**이 그 자리를 맡는다(아이가 배운 만큼 빛난다). 잠자리채를 넣을 때 등불이 잠자리채의 테로 바뀌면 된다.

## 0. 대본의 약속

| # | 약속 | 어떻게 |
|---|---|---|
| S1 | 맞수 · 대회 · 겨루기 · 싸움이 없다 | 갈등은 「사라진 것을 찾는 일」과 「고요가 왜 그러는지 아는 일」뿐이다. 고요를 물리치지 않는다. 이해하고 말을 걸어 준다 |
| S2 | 섬 1~2 는 글이 없다 | 그림 · 몸짓 · 효과음 · 음악으로만. 아래 대본에 대사가 없다 |
| S3 | 섬 3 부터 영어 대사는 그 자리까지 배운 낱말만 | `[EN <자리>]` 표시가 붙은 줄을 `word-friends-line-check-r38.mjs` 가 모두 검사한다(§4) |
| S4 | 무섭지 않게 | 고요는 끝까지 작고 외로운 그림자다. 어둠 · 큰 소리 · 놀래기 · 다치는 장면이 없다. 말벗은 사라지지 않고 흐려졌다가 돌아온다 |
| S5 | 길이 | 섬 여는 장면 · 마침 장면은 30~45초, 레벨 만남 장면은 15~20초. 대사는 한 장면에 셋까지 |
| S6 | 주인공은 아이가 고른 사람 | 성별을 정하는 말(he · she · boy · girl)을 주인공에게 쓰지 않는다. 대사의 주인공은 `{hero}` 자리 |

**자리 표시** — `[EN i3-l2]` = 섬 3 의 레벨 2 를 마친 아이가 듣는 대사. `i3-open` = 섬 2 를 마친 아이(섬 3 여는 장면), `i3-close` = 섬 3 을 마친 아이(마침 장면). 레벨 만남 장면은 그 레벨을 마친 뒤에 나오므로 그 레벨의 자리로 검사한다.

**등대지기 여섯** (모두 사람이 아닌 애니풍 존재 · 이름은 소리대로 읽히는 세 글자 낱말)

| 섬 | 이름 | 모습 | 하는 일 |
|---|---|---|---|
| 1 | **Tam** | 등에 꺼진 등불을 진 늙은 바다거북 같은 존재. 눈이 반달처럼 웃는다. 느리다 | 아이에게 작은 등불을 건넨다. 섬마다 등대에 불을 켜는 법을 처음 보여 준다 |
| 2 | **Gus** | 깃털 하나하나가 글자인 둥근 부엉이 같은 존재. 깃털 몇 개가 비어 있다 | 흩어진 글자를 아이와 함께 제자리에 꽂는다 |
| 3 | **Wen** | 꼬리 끝에 작은 종이 달린 조개빛 해마 같은 존재. 처음엔 종이 울리지 않는다 | 소리를 되찾은 말벗에게 종을 울려 준다 |
| 4 | **Lok** | 이끼 덮인 작은 바위 거인. 등에 첫 말벗들의 이름이 새겨져 있다 | 아이가 이름을 불러 찾은 말벗의 이름을 다시 새긴다 |
| 5 | **Zin** | 꼬리 두 갈래로 빛실을 잣는 여우 같은 존재 | 아이가 만든 문장을 실로 이어 말벗 둘의 손을 잇는다 |
| 6 | **Pem** | 지느러미가 책장처럼 펼쳐지는 큰 하늘고래. 가장 오래된 등대지기 | 이야기의 성을 지킨다. 고요를 처음부터 알고 있었다 |

**고요의 단서 사슬** (섬마다 하나 · 섬 6 에서 풀린다)

| 섬 | 단서 | 아이가 짐작하게 되는 것 |
|---|---|---|
| 1 | 색이 빠진 자리마다 **아주 작은 발자국**이 있다. 바다 쪽으로 나 있고, 마지막 발자국 옆에 물방울 하나 | 고요는 큰 괴물이 아니다. 작고, 울고 있었다 |
| 2 | 사라진 글자 하나가 바위 밑에서 **잎에 곱게 싸인 채** 나온다 | 고요는 말을 부수지 않는다. 가져가서 아낀다 |
| 3 | 처음 본 고요의 그림자가 Wen 의 종소리를 **따라 하려다 멈추고** 제 입을 만진다 | 고요도 소리를 내고 싶다. 그런데 못 한다 |
| 4 | Lok 의 등에 새긴 첫 말벗들의 이름 가운데 **하나만 닳아 지워져** 있다. 그 둘레에 작은 발자국 | 고요에게도 이름이 있었다. 그 이름이 잊혔다 |
| 5 | 고요의 둥지에서 가져간 색 · 글자 · 소리 · 이름이 **선물처럼 가지런히** 놓여 있고, 벽에 **말풍선이 빈 제 그림** | 고요는 말을 걸어 줄 누군가를 기다렸다 |
| 6 | Pem 이 들려준다: 고요는 **첫 이야기에서 태어난 가장 오래된 말벗 Hum** 이다. 아무도 그 이야기를 들려주지 않자 말을 잊었고, 잊은 말을 찾으려고 남의 말을 모았다 | 아이가 이야기를 들려주면 고요가 제 이름을 떠올린다 |

---

## 1. 이야기 대본

### 섬 1 — 잿빛 섬 (색과 첫 낱말 · 글 없음)

**여는 장면 · 40초**

| 초 | 그림 · 움직임 | 소리 |
|---|---|---|
| 0–6 | 잔잔한 바다. 작은 배 한 척이 잿빛 섬 모래에 닿는다. 섬은 하늘 · 나무 · 모래가 모두 회색이다 | 파도 소리만. 음악 없음 |
| 6–13 | `{hero}`(귀여움 단계)가 배에서 내려 두리번거린다. 회색 꽃을 만져 보고 고개를 갸웃한다 | 작은 발소리 |
| 13–22 | 바위인 줄 알았던 것이 천천히 고개를 든다 — 등에 꺼진 등불을 진 바다거북 Tam. 반달 눈으로 웃으며 고개를 꾸벅 | 낮고 둥근 피리 음 하나 |
| 22–32 | Tam 이 등에서 작은 등불을 떼어 `{hero}` 손에 쥐여 준다. 등불은 아직 희미하다. Tam 이 멀리 꺼진 등대를 가리키고, 등불을 가리키고, 두 손을 활짝 편다(「이걸 밝히면 저기도 켜진다」) | 등불이 깜빡이는 작은 방울 소리 |
| 32–40 | `{hero}` 가 고개를 끄덕인다. 발밑 회색 모래에 아주 작은 발자국이 바다 쪽으로 나 있다(단서 1의 첫 모습 · 화면 구석에 잠깐) | 음악이 부드럽게 시작 |

**레벨 만남 장면** (레벨을 마친 뒤 · 18초 안팎)

| 레벨 | 만남 |
|---|---|
| i1-l1 · Pip | 0–4초 하늘이 다시 파랗게 번진다 · 4–9초 해 모양 구름 뒤에서 Pip 이 빼꼼 얼굴을 내민다 · 9–14초 Pip 이 `{hero}` 의 등불 둘레를 한 바퀴 날고, 등불이 한 칸 밝아진다 · 14–18초 둘이 마주 보고 웃는다. Pip 이 어깨에 앉는다 |
| i1-l2 · `Tug` | 0–5초 회색 꽃밭에 빨강 · 노랑이 차례로 번진다 · 5–11초 꽃잎 사이에서 말벗이 기지개를 켜며 나온다 · 11–16초 Pip 과 코를 맞대고 인사 · 16–19초 등불이 한 칸 밝아진다 |
| i1-l3 · `Mip` | 0–5초 바닷가 조약돌이 하나씩 빛난다(셀 수 있게 차례로) · 5–11초 마지막 조약돌이 몸을 굴려 말벗이 된다 · 11–16초 말벗이 조약돌로 탑을 쌓아 보이고 `{hero}` 가 박수 · 16–18초 등불이 밝아진다 |
| i1-l4 · `Tav` | 0–5초 회색 덤불이 초록으로 돌아온다 · 5–11초 덤불 속에서 동물 울음 흉내를 내는 말벗이 튀어나온다 · 11–16초 `{hero}` 가 따라서 흉내 내자 말벗이 데굴데굴 웃는다 · 16–19초 등불이 밝아진다. 덤불 옆에 작은 발자국 |
| i1-l5 · `Dov` | 0–5초 Tam 의 집 문이 색을 되찾는다 · 5–11초 문 안 상자에서 말벗이 졸린 얼굴로 나온다 · 11–16초 말벗이 `{hero}` 의 손을 잡고 등대 쪽으로 끈다 · 16–20초 등불이 가득 밝아진다 |

**마침 장면 · 40초**

| 초 | 그림 · 움직임 | 소리 |
|---|---|---|
| 0–8 | `{hero}` 와 다섯 말벗이 Tam 을 따라 등대 계단을 오른다. 계단 벽이 지나가며 색을 되찾는다 | 발소리에 맞춘 작은 실로폰 |
| 8–18 | 꼭대기. Tam 이 큰 등을 가리킨다. `{hero}` 가 작은 등불을 큰 등에 갖다 댄다 → 큰 등이 켜지고 빛이 섬 전체를 훑는다. 섬이 완전히 색을 찾는다 | 음악이 활짝 열린다 |
| 18–30 | 빛줄기가 바닷가를 비추자 작은 발자국 줄이 드러난다. 발자국 끝, 물가에 동그란 물방울 하나가 반짝인다. Tam 이 물방울 옆에 조개 하나를 놓아 둔다(화난 얼굴이 아니라 걱정하는 얼굴) | 음악이 잠깐 작아진다 |
| 30–40 | Tam 이 바다 너머 희미한 섬을 가리킨다. 그 섬의 표지판들이 하얗게 비어 있다. Pip 이 `{hero}` 의 소매를 당긴다 | 배 출발 음 |

---

### 섬 2 — 빈 표지판 섬 (글자 · 글 없음)

**여는 장면 · 35초**

| 초 | 그림 · 움직임 | 소리 |
|---|---|---|
| 0–7 | 배가 닿는다. 섬은 색이 있지만 표지판 · 가게 간판 · 우체통이 모두 비어 있다 | 바람 소리 |
| 7–15 | 말벗들이 표지판 앞에서 길을 몰라 빙글빙글 돈다 | 엉킨 발소리 |
| 15–25 | 둥근 부엉이 Gus 가 내려앉는다. 날개를 펴 보이자 깃털이 글자 모양인데 군데군데 비어 있다. Gus 가 빈자리를 가리키고 어깨를 으쓱 | 깃털 스치는 소리 |
| 25–35 | Gus 가 깃털 하나(글자 하나)를 뽑아 `{hero}` 에게 주고, 빈 표지판을 가리킨다. `{hero}` 가 표지판에 꽂자 그 칸이 채워진다 | 딸깍 소리와 함께 음악 시작 |

**레벨 만남 장면**

| 레벨 | 만남 |
|---|---|
| i2-l1 · `Fen` | 0–5초 모래사장 위 「s」 모양 물결이 반짝인다 · 5–11초 물결에서 말벗이 미끄러지듯 나온다 · 11–16초 말벗이 몸으로 글자 모양을 만들어 보인다 · 16–18초 표지판 한 칸이 채워진다 |
| i2-l2 · `Gub` | 0–5초 빈 가게 간판에 글자들이 날아와 붙는다 · 5–11초 간판 뒤에서 말벗이 열쇠를 들고 나온다 · 11–16초 가게 문을 열어 주고 꾸벅 · 16–19초 Gus 의 깃털 하나가 돌아온다 |
| i2-l3 · `Mub` | 0–5초 텃밭 팻말이 채워진다 · 5–11초 팻말 사이 흙에서 말벗이 쏙 나온다 · 11–16초 바위 밑을 가리킨다 — 잎에 곱게 싸인 글자 하나(단서 2) · 16–20초 `{hero}` 가 잎을 조심스레 펼친다. 글자가 상하지 않았다 |
| i2-l4 · `Rup` | 0–5초 우체통에 글자가 돌아온다 · 5–11초 우체통 입구에서 말벗이 편지를 물고 나온다 · 11–16초 편지를 `{hero}` 에게 건넨다(그림 편지) · 16–18초 깃털이 돌아온다 |
| i2-l5 · `Nok` | 0–5초 가장 높은 표지판의 마지막 칸이 빈다 · 5–11초 `{hero}` 가 세 글자를 이어 꽂자 낱말 하나가 완성된다 · 11–16초 그 낱말의 그림에서 말벗이 뛰어나온다 · 16–19초 Gus 의 날개가 모두 채워진다 |

**마침 장면 · 40초**

| 초 | 그림 · 움직임 | 소리 |
|---|---|---|
| 0–10 | 섬의 모든 표지판이 차례로 채워지며 말벗들이 제 길을 찾아 흩어진다 | 딸깍 소리가 이어져 음악이 된다 |
| 10–20 | Gus 와 등대에 오른다. `{hero}` 의 등불을 큰 등에 대자 불이 켜진다 | 음악 활짝 |
| 20–32 | Gus 가 잎에 싸였던 글자를 날개 밑에 고이 넣는다. 그리고 `{hero}` 를 보며 잎을 접는 몸짓을 천천히 따라 해 보인다(「누가 이걸 아껴서 싸 두었어」) | 음악 작아짐 |
| 32–40 | 바다 건너 섬. 표지판이 있는데 이번에는 말벗들이 입을 벙긋거려도 소리가 안 난다. 화살표 하나만 그 섬을 가리킨다 | 배 출발 음 |

---

### 섬 3 — 소리 없는 섬 (소리와 글자 · 영어 대사 시작)

여기서부터 대사가 있다. 섬 2 까지 배운 낱말(sea · sky · bell · big · sad…)과 섬 3 에서 그 레벨까지 배운 낱말, 읽어 주기 기능어(the · a · you · my · see…)만 쓴다. 문장은 짧게(8 낱말 이하).

**여는 장면 · 40초**

| 초 | 그림 · 움직임 | 소리 · 대사 |
|---|---|---|
| 0–8 | 배가 닿는다. 파도가 치는데 소리가 없다. `{hero}` 가 귀를 만져 본다 | 무음 |
| 8–16 | 말벗들이 반가워 입을 크게 벌리지만 소리가 나지 않는다. Pip 도 마찬가지 | 무음 |
| 16–26 | 조개빛 해마 Wen 이 물에서 떠오른다. 꼬리의 종을 흔들지만 울리지 않는다 | 무음 |
| 26–34 | `{hero}` 가 Wen 의 종을 가리키며 처음으로 말한다 | `[EN i3-open] {hero}: "A bell."` |
| 34–40 | 그 한마디에 종이 아주 작게 울린다. Wen 의 눈이 동그래진다 | `[EN i3-open] {hero}: "My bell is red. See?"` 종소리 하나 |

**레벨 만남 장면**

| 레벨 | 만남 |
|---|---|
| i3-l1 · `Zig` | 0–5초 바닷가 배 위에서 말벗이 입만 벙긋한다 · 5–10초 `{hero}` 가 「쉬」 소리를 내 보이자 말벗이 따라 한다 · 10–16초 말벗의 첫 소리 `[EN i3-l1] Zig: "Ship! A ship!"` · 16–19초 Wen 의 종이 한 번 울린다 |
| i3-l2 · `Fub` | 0–5초 봄꽃 덤불이 소리 없이 흔들린다 · 5–11초 말벗이 날개를 펴고 날아오르며 첫 노래 `[EN i3-l2] Fub: "I can sing! I can fly!"` · 11–16초 Pip 이 박수, `[EN i3-l2] Pip: "Friend! Thank you."` · 16–19초 종이 울린다 |
| i3-l3 · `Bim` | 0–5초 언덕 위에서 처음으로 고요의 그림자가 보인다 — 작고 몸을 웅크렸다 · 5–11초 Wen 이 종을 울리자 그림자가 고개를 들고 입을 벌려 따라 하려다 멈춘다. 제 입을 만지고 숨는다(단서 3) · 11–16초 그 자리에서 말벗이 깨어난다 `[EN i3-l3] Bim: "My name is…"` 그리고 웃으며 제 이름을 말한다 · 16–20초 `{hero}` 가 그림자가 숨은 쪽을 오래 본다 |
| i3-l4 · `Teb` | 0–5초 바닷가에 비가 그치고 꽃이 핀다 · 5–11초 꽃 속에서 말벗이 하품 `[EN i3-l4] Teb: "Good day! See the cloud?"` · 11–16초 구름 사이로 해가 나온다 · 16–18초 종이 울린다 |
| i3-l5 · `Vun` | 0–5초 어두운 숲 길(무섭지 않게 별빛) · 5–11초 나무 뒤에서 말벗이 손전등처럼 꼬리를 밝힌다 `[EN i3-l5] Vun: "Far? Come, I know the way."` · 11–16초 숲 끝에 등대가 보인다 · 16–19초 종이 울린다 |

**마침 장면 · 45초**

| 초 | 그림 · 움직임 | 소리 · 대사 |
|---|---|---|
| 0–10 | 등대 꼭대기. `{hero}` 가 등불을 대자 불이 켜지고, 섬 전체에 파도 소리 · 새소리가 돌아온다 | 소리가 한꺼번에 돌아온다 |
| 10–20 | Pip 이 `{hero}` 앞에 서서 처음으로 또렷하게 | `[EN i3-close] Pip: "I am Pip. You are my friend."` |
| 20–30 | 빛이 `{hero}` 를 감싸고, 귀여움에서 **씩씩함**으로 자란다(키 · 눈빛 · 옷의 작은 변화. 성별 표시 없이) | `[EN i3-close] {hero}: "Come, Pip. We can go far."` |
| 30–45 | Wen 이 바다 쪽을 본다. 물가에 고요의 그림자가 서 있다가 종소리를 듣고 고개를 기울인다. 그리고 다음 섬 쪽으로 사라진다 | `[EN i3-close] Wen: "It is sad. It is alone."` |

---

### 섬 4 — 이름을 잊은 섬 (낱말)

자주 보는 말(this · that · what · who · where…)과 여럿 -s, 물음표 문장, -ing · -ed 를 이 섬에서 배운다. 대사도 그 차례를 따른다.

**여는 장면 · 40초**

| 초 | 그림 · 움직임 | 소리 · 대사 |
|---|---|---|
| 0–8 | 배가 닿는다. 말벗들이 서로를 보고 손을 흔들다가 멈칫한다 — 이름이 떠오르지 않는다 | 갸웃하는 효과음 |
| 8–18 | Pip 이 다른 말벗을 부르려다 입을 다문다 | `[EN i4-open] Pip: "You are… you are…?"` |
| 18–30 | 이끼 덮인 바위 거인 Lok 이 몸을 일으킨다. 등에 이름들이 새겨져 있는데 흐릿하다 | `[EN i4-open] Lok: "Names. Find the names."` |
| 30–40 | Lok 이 `{hero}` 의 등불을 가리킨다. 등불 빛에 이름 하나가 또렷해진다 | 음악 시작 |

**레벨 만남 장면**

| 레벨 | 만남 |
|---|---|
| i4-l1 · Bix | 0–5초 바위 틈에서 상자 같은 몸의 Bix 가 두리번거린다 · 5–11초 `{hero}` 가 Lok 의 등에서 이름을 읽고 부른다 `[EN i4-l1] {hero}: "Bix! This is you!"` · 11–16초 Bix 가 펄쩍 뛰며 `[EN i4-l1] Bix: "Bix! I am Bix!"` · 16–19초 Lok 이 그 이름을 다시 새긴다 |
| i4-l2 · `Rok` | 0–5초 둥지 둘레를 맴도는 말벗 · 5–11초 `[EN i4-l2] Rok: "Who am I? What is my name?"` · 11–16초 `{hero}` 가 둥지 밑에 새겨진 이름을 찾아 불러 준다. 말벗이 빙글 돌며 웃는다 · 16–19초 Lok 이 새긴다 |
| i4-l3 · `Hev` | 0–5초 비 갠 언덕, 말벗이 혼자 앉아 있다 · 5–11초 Bix 가 다가가 `[EN i4-l3] Bix: "Are you sad? We can help."` · 11–16초 `{hero}` 가 이름을 부르자 말벗 둘레에 작은 불빛이 켜진다 · 16–20초 셋이 함께 언덕을 내려온다 |
| i4-l4 · `Lod` | 0–5초 밤, 바닷가. 고요의 그림자가 지나간 자리에서 말벗 하나가 흐려지기 시작한다(아프지 않고 안개처럼) · 5–12초 `{hero}` 가 이름을 크게 불러 준다. 말벗이 다시 또렷해진다 · 12–17초 `[EN i4-l4] Lod: "You called my name. Thank you."` · 17–20초 멀리서 그림자가 그 장면을 돌아본다 |
| i4-l5 · `Mox` | 0–5초 마을 축제 준비(겨루기 아님 · 모두 함께 등 달기) · 5–11초 말벗이 등을 들고 와 `[EN i4-l5] Mox: "I can help, too. I can do it."` · 11–16초 말벗들이 서로 이름을 부르며 등을 건다 · 16–19초 Lok 의 등이 모두 또렷해진다 |

**마침 장면 · 45초**

| 초 | 그림 · 움직임 | 소리 · 대사 |
|---|---|---|
| 0–10 | 등대에 불이 켜진다. 섬 말벗들이 서로의 이름을 부르며 손을 흔든다 | 이름을 부르는 목소리들이 겹친다 |
| 10–25 | Lok 이 등을 돌려 보인다. 첫 말벗들의 이름 가운데 하나만 닳아 비었고, 둘레에 작은 발자국이 가득하다(단서 4) | `[EN i4-close] Lok: "One name is not here. It was the first."` |
| 25–35 | `{hero}` 가 빈자리를 손가락으로 따라 그려 본다 | `[EN i4-close] {hero}: "Who was it? Where is that friend now?"` |
| 35–45 | 바다 너머, 다음 섬에서 짧은 낱말을 외치는 소리가 메아리친다 | `[EN i4-close] Bix: "Listen! Over there. We can go."` |

---

### 섬 5 — 외치는 섬 (문장)

섬 5 는 문형을 하나씩 배운다(I like ~. · I have ~. · This is ~. · I can ~. · Can you ~? · I want ~. · Where is ~? · I am ~. · Let's ~. · I'm ~ing. · I will ~.). 대사는 그 레벨까지 배운 문형만 쓴다.

**여는 장면 · 40초**

| 초 | 그림 · 움직임 | 소리 · 대사 |
|---|---|---|
| 0–10 | 배가 닿는다. 말벗들이 저마다 낱말 하나만 외친다. 다리 놓기 · 그물 걷기를 하려는데 손발이 안 맞아 자꾸 엎어진다(웃기게) | 「Rope!」「Pull!」 같은 외침이 겹친다(효과음으로만 · 대사 검사 밖) |
| 10–22 | 두 갈래 꼬리의 여우 Zin 이 빛실을 잣는다. 실이 자꾸 끊어진다 | `[EN i5-open] Zin: "One word is not enough."` |
| 22–32 | Zin 이 `{hero}` 의 등불을 실 끝에 묶는다 | `[EN i5-open] Zin: "Say it all, and they can work together."` |
| 32–40 | `{hero}` 가 고개를 끄덕인다. 실이 은은하게 빛난다 | 음악 시작 |

**레벨 만남 장면**

| 레벨 | 만남 |
|---|---|
| i5-l1 · `Kol` | 0–5초 큰 열매 나무 아래, 말벗 둘이 서로 다른 열매를 외친다 · 5–11초 `{hero}` 가 문장으로 말한다 `[EN i5-l1] {hero}: "I like this one. I can help you."` · 11–16초 Zin 의 실이 두 말벗의 손을 잇고, 둘이 함께 열매를 딴다. 새 말벗이 나뭇가지에서 내려온다 · 16–19초 `[EN i5-l1] Kol: "Hello! I like you."` |
| i5-l2 · `Jot` | 0–5초 시냇가, 돌다리가 하나 모자란다 · 5–11초 `[EN i5-l2] Jot: "Can you help me? I want to go there."` · 11–16초 `{hero}` 와 Bix 가 문장을 주고받으며 돌을 함께 놓는다 · 16–19초 말벗이 건너와 꾸벅 |
| i5-l3 · `Zun` | 0–5초 말벗들이 무언가를 찾아 헤맨다 · 5–11초 `[EN i5-l3] Zun: "Where is my hat? I am sad."` · 11–16초 `{hero}` 가 나뭇가지 위를 가리키고, 둘이 힘을 합쳐 모자를 내린다 · 16–20초 `[EN i5-l3] Zun: "I am happy now. Let's play!"` |
| i5-l4 · `Tob` | 0–5초 비 오는 날, 말벗들이 큰 잎 아래 모인다 · 5–11초 `[EN i5-l4] Tob: "How is the weather? It is raining."` · 11–16초 `{hero}` 가 웃으며 `[EN i5-l4] {hero}: "I'm making a boat. Come!"` · 16–19초 함께 잎 배를 띄운다 |
| i5-l5 · `Wem` | 0–5초 Zin 이 동굴 하나를 가리킨다 · 5–12초 동굴 안: 가져간 색 · 글자 · 소리 · 이름이 선물처럼 가지런히 놓여 있고, 벽에 말풍선이 빈 고요의 제 그림(단서 5) · 12–16초 그 자리를 지키던 말벗이 다가온다 `[EN i5-l5] Wem: "No one talks to it. No one."` · 16–20초 `[EN i5-l5] {hero}: "I will talk to it."` |

**마침 장면 · 45초**

| 초 | 그림 · 움직임 | 소리 · 대사 |
|---|---|---|
| 0–10 | 등대 꼭대기. 섬 말벗들이 둘씩 손을 잡고 문장을 주고받는다. 등불을 대자 등대가 켜진다 | 문장들이 화음처럼 겹친다 |
| 10–22 | 빛이 `{hero}` 와 Pip 을 감싼다. `{hero}` 가 **멋짐** 단계로 자란다. Pip 도 한 단계 자란 모습 | `[EN i5-close] Pip: "Look at you! You are so cool."` |
| 22–34 | Zin 이 빛실을 바다 위로 길게 던진다. 실 끝에 구름 위의 성이 떠오른다 — 성의 책장들이 하얗게 비었다 | `[EN i5-close] Zin: "It is there. In the castle of stories."` |
| 34–45 | `{hero}` 가 등불을 높이 든다 | `[EN i5-close] {hero}: "We will find it. We will talk to it."` |

---

### 섬 6 — 이야기의 성 (이야기 · 다시 말하기 · 다시 쓰기)

섬 6 의 활동은 이야기 읽기와 **다시 말하기 · 다시 쓰기**(인물 · 배경 · 차례 · 마음 · 까닭 · 편지 · 시 · 다른 결말 · 나를 소개하는 글)다. 이 장의 끝은 그 활동에서 **아이가 직접 만든 이야기**로 닫힌다.

**여는 장면 · 45초**

| 초 | 그림 · 움직임 | 소리 · 대사 |
|---|---|---|
| 0–10 | 구름 위의 성. 책장으로 된 벽 · 계단 · 탑이 모두 하얗게 비었다 | 넘어가는 빈 책장 소리 |
| 10–22 | 지느러미가 책장처럼 펼쳐지는 하늘고래 Pem 이 성 둘레를 천천히 돈다 | `[EN i6-open] Pem: "The stories are not here. No one tells stories now."` |
| 22–34 | Pem 이 `{hero}` 앞에 내려앉는다 | `[EN i6-open] Pem: "You can tell the stories."` |
| 34–45 | 성 깊은 곳, 빈 책장 사이로 고요의 그림자가 웅크려 있다. 그림자가 `{hero}` 를 보고 숨지 않는다. 처음으로 | 음악 시작 |

**레벨 만남 장면**

| 레벨 | 만남 |
|---|---|
| i6-l1 · Ren | 0–5초 빈 책 한 권에서 깃펜 꼬리의 Ren 이 몸을 일으킨다 · 5–11초 `[EN i6-l1] Ren: "Who is in this story? Where are we?"` · 11–16초 `{hero}` 가 지난 섬들을 떠올리며 인물과 곳을 말하자 책장에 그림이 돌아온다 · 16–20초 `[EN i6-l1] Ren: "Tell me what happened first."` |
| i6-l2 · `Lum` | 0–5초 비어 있는 큰 그림책 · 5–11초 `{hero}` 가 섬 4 의 일을 떠올린다 — 흐려지던 말벗의 이름을 불러 준 일 · 11–16초 말벗이 책장에서 나오며 `[EN i6-l2] Lum: "You called my name, so I am here."` · 16–19초 책장에 색이 돈다 |
| i6-l3 · `Vox` | 0–5초 Pem 이 성의 가장 오래된 방으로 이끈다 · 5–12초 벽화: 첫 이야기에서 태어난 작은 말벗 하나와, 둘레에서 이야기를 들려주는 많은 이들. 시간이 흘러 이들이 떠나고, 작은 말벗만 남는다(그림으로) · 12–17초 `[EN i6-l3] Pem: "That is Hum. Hum was the first friend."` · 17–20초 새 말벗이 벽화 옆에서 조용히 나타나 `{hero}` 곁에 선다 |
| i6-l4 · `Wim` | 0–5초 Pem 이 이어 말한다 · 5–11초 `[EN i6-l4] Pem: "No one talked to Hum. Hum could not remember its words."` · 11–16초 `[EN i6-l4] Pem: "Hum wanted other words. But words do not stay in a box."` · 16–20초 편지를 든 말벗이 다가와 `{hero}` 손에 빈 편지지를 쥐여 준다 |
| i6-l5 · `Gav` | 0–5초 탑 꼭대기로 가는 마지막 계단 · 5–11초 말벗이 `{hero}` 와 함께 섬마다의 일을 짧은 글로 정리한다 `[EN i6-l5] Gav: "Write it. Your story can wake the sea."` · 11–16초 `{hero}` 가 고개를 끄덕이고 문을 연다 · 16–19초 탑 안, 고요가 기다리고 있다 |

**마침 장면 · 마지막 · 60초** (이 장면만 길다. 가운데 20초는 아이의 글이 채운다)

| 초 | 그림 · 움직임 | 소리 · 대사 |
|---|---|---|
| 0–8 | 탑 꼭대기. 작은 고요가 빈 말풍선 그림을 안고 앉아 있다. 둘레에 모아 둔 색 · 글자 · 소리 · 이름이 가지런하다 | 바람 소리만 |
| 8–14 | `{hero}` 가 고요 앞에 앉는다. 싸우지 않는다. 말을 건다 | `[EN i6-close] {hero}: "Hello. May I tell you a story?"` |
| 14–34 | **아이가 섬 6 의 다시 말하기 · 다시 쓰기 활동에서 만든 이야기**가 등불 빛 글자로 탑 벽에 한 줄씩 떠오르고, 아이 목소리 녹음(있으면) 또는 읽어 주기 목소리로 들린다. 줄이 떠오를 때마다 고요의 둘레에 모아 둔 것이 하나씩 바다로 날아가 제자리로 돌아간다(색 → 글자 → 소리 → 이름). 아이가 고친 결말이 있으면 마지막 줄로 쓴다 | 아이의 이야기(검사 대상 아님 · 아이가 쓴 글) |
| 34–42 | 고요가 빈 말풍선을 내려다본다. 말풍선이 처음으로 채워진다 | `[EN i6-close] Hum: "Hum. My name is Hum."` |
| 42–50 | Lok 의 등에서 닳았던 이름 자리가 멀리서 빛난다(섬 4 장면을 짧게 되비춤). 고요 — Hum 이 작은 말벗의 모습으로 또렷해진다 | `[EN i6-close] Hum: "Thank you for the story. Will you be my friend?"` |
| 50–56 | 여섯 섬의 등대가 차례로 켜지고, 바다가 깨어난다 — 파도에 노래가 실리고, 물결마다 글자가 반짝인다 | 음악 가장 크게 |
| 56–60 | `{hero}` · Pip · Bix · Ren · Hum 이 배에 오른다. 앞은 지도에 없는 열린 바다 | `[EN i6-close] {hero}: "Yes. Let's go. The sea is open."` |

> 아이의 이야기가 아직 없을 때(활동을 건너뛰었거나 글이 짧을 때)는 앱이 그 아이가 지나온 섬 기록(만난 말벗 이름 · 마친 섬)으로 다섯 줄 이야기를 엮어 띄운다. 그 다섯 줄은 섬 6 아는 낱말 검사를 지난 틀 문장만 쓴다(예: `[EN i6-close] 틀: "First, we arrived at the gray island."` · `[EN i6-close] 틀: "We called Pip, and the sky turned blue."` · `[EN i6-close] 틀: "We called the names, and the friends returned."`). 장면이 아이 글이 없다고 막히지 않는다.

---

## 2. 보호자용 줄거리

> 보호자 화면 글감(줄거리 · 「주인공이 왜 자라나요」 · 「친구는 어떻게 만나나요」)은 [PLAY_GUARDIAN_COPY_R40.json](./PLAY_GUARDIAN_COPY_R40.json) (40차). 장면 콘티는 [PLAY_WORD_FRIENDS_STORYBOARD.json](./PLAY_WORD_FRIENDS_STORYBOARD.json).

**전체** — 말이 사라진 바다에서 아이는 섬 여섯을 건너며 색 · 글자 · 소리 · 이름 · 문장 · 이야기를 되찾습니다. 섬마다 등대지기가 한 명 있어 아이가 배운 만큼 빛나는 등불로 등대를 함께 켭니다. 말을 가져간 「고요」는 무찌를 적이 아니라, 아무도 이야기를 들려주지 않아 제 말과 이름을 잊은 가장 오래된 말벗입니다. 마지막 섬에서 아이가 직접 다시 말하고 다시 쓴 이야기를 들려주면 고요는 제 이름 「Hum」을 떠올리고, 모아 두었던 말을 바다에 돌려줍니다. 겨루기 · 대회 · 싸움은 없습니다. 배운 말로 누군가에게 말을 걸어 주는 이야기입니다.

| 섬 | 줄거리 |
|---|---|
| 1 잿빛 섬 | 모든 것이 회색인 섬에 아이가 닿습니다. 바다거북 등대지기 Tam 이 작은 등불을 건넵니다. 아이가 색 낱말을 배울 때마다 섬에 색이 돌아오고 첫 말벗 Pip 과 친구들이 나타납니다. 등대에 불이 켜지자 바다 쪽으로 난 작은 발자국과 물방울 하나가 보입니다. 글 없이 그림으로만 보여 줍니다. |
| 2 빈 표지판 섬 | 표지판의 글자가 모두 사라져 말벗들이 길을 잃었습니다. 글자 깃털을 가진 부엉이 Gus 와 함께 글자를 제자리에 꽂습니다. 바위 밑에서 잎에 곱게 싸인 글자 하나가 나옵니다 — 고요는 말을 부수지 않고 아껴 두었던 것입니다. 이 섬도 그림으로만 보여 줍니다. |
| 3 소리 없는 섬 | 말벗들이 소리를 내지 못합니다. 아이가 소리를 되찾아 주자 말벗들이 처음으로 제 이름을 말합니다. 이 섬부터 영어 대사가 나오며, 아이가 그때까지 배운 낱말만 씁니다. 고요의 그림자를 처음 보는데, 종소리를 따라 하려다 멈춥니다. 섬을 마치며 아이의 주인공이 씩씩한 모습으로 자랍니다. |
| 4 이름을 잊은 섬 | 모두가 서로의 이름을 잊었습니다. 바위 거인 Lok 의 등에 새겨진 이름을 읽고 불러 주며 말벗(Bix 등)을 찾습니다. 흐려지던 말벗도 이름을 불러 주자 돌아옵니다. Lok 의 등에서 단 하나, 첫 말벗의 이름만 닳아 지워진 것을 발견합니다. |
| 5 외치는 섬 | 말벗들이 낱말 하나씩만 외쳐 함께 일을 못 합니다. 여우 Zin 과 함께 문장으로 말하면 말벗 둘이 손을 잡고 힘을 모읍니다. 고요의 동굴에서 가져간 것들이 선물처럼 놓여 있고, 말풍선이 빈 고요의 그림을 봅니다. 「아무도 고요에게 말을 걸지 않았다」는 것을 알게 되고, 주인공이 멋진 모습으로 자랍니다. |
| 6 이야기의 성 | 이야기가 모두 사라진 성에서 하늘고래 Pem 이 고요의 정체를 알려 줍니다. 아이는 이야기 읽기와 다시 말하기 · 다시 쓰기를 배우며 지나온 여행을 이야기로 엮습니다. 마지막에 아이가 쓴 이야기를 고요에게 들려주면 고요가 이름 「Hum」을 되찾고 친구가 되며, 바다가 깨어나 열린 바다로 나아갑니다. |

---

## 3. 네 주인공 (사람 · 일본 애니풍 · 성별은 묻지 않음)

네 주인공은 성격과 말투만 다르다. 이야기 줄거리는 같다. 이름은 가칭이며 아이가 고를 때 바꿀 수 있다. 주인공 대사에는 성별을 정하는 말을 쓰지 않는다.
단계마다 대사를 검사한 자리: 귀여움 = 섬 3 을 마친 아이(`i3-close` · 섬 1~2 는 글이 없어 귀여움 단계의 대사는 섬 3 에서 처음 들린다), 씩씩함 = 섬 4 를 마친 아이(`i4-close`), 멋짐 = 섬 5 를 마친 아이(`i6-open` · 섬 6 과 열린 바다).

| 가칭 | 자리 | 한 줄 성격 |
|---|---|---|
| **Kit** | `{hero:1}` | 궁금한 것을 못 참고 먼저 달려가 보는 탐험가. 넘어져도 웃으며 일어난다 |
| **Jun** | `{hero:2}` | 힘이 세서 먼저 달려가 붙잡아 주는 돌봄이. 다친 말벗을 먼저 알아본다 (그림 hero-2 씩씩함 · 39차) |
| **Ari** | `{hero:3}` | 장난과 농담으로 모두를 웃게 하는 웃음꾼. 어려울 때 더 밝아진다 |
| **Mo** | `{hero:4}` | 말수가 적고 오래 지켜본 뒤 꼭 필요한 한마디를 하는 생각쟁이 |

### Kit (탐험가)

| 단계 | 말투 | 대사 다섯 |
|---|---|---|
| 귀여움 | 짧은 외침, 감탄 | `[EN i3-close] Kit: "A ship! A big ship!"` · `[EN i3-close] Kit: "Come, come! Fast!"` · `[EN i3-close] Kit: "See the cloud? I want to go!"` · `[EN i3-close] Kit: "Open the door, Pip!"` · `[EN i3-close] Kit: "Far, far! I like it!"` |
| 씩씩함 | 앞장서는 말, 물음 | `[EN i4-close] Kit: "What is over there? I want to see."` · `[EN i4-close] Kit: "I will go first. Come with me."` · `[EN i4-close] Kit: "Where is the road? We can find it."` · `[EN i4-close] Kit: "This way! I can do it."` · `[EN i4-close] Kit: "No problem. Try again!"` |
| 멋짐 | 차분한 앞장, 짧고 단단하게 | `[EN i6-open] Kit: "Let's go. The sea is waiting."` · `[EN i6-open] Kit: "I am not afraid. I am ready."` · `[EN i6-open] Kit: "There is always a way. Follow me."` · `[EN i6-open] Kit: "We walked this far together."` · `[EN i6-open] Kit: "I learned a lot on every island."` |

### Jun (돌봄이)

| 단계 | 말투 | 대사 다섯 |
|---|---|---|
| 귀여움 | 걱정하고 달래는 말 | `[EN i3-close] Jun: "Sad? Come here."` · `[EN i3-close] Jun: "You are cold. Take my hat."` · `[EN i3-close] Jun: "Slow, slow. I can hold you."` · `[EN i3-close] Jun: "Good. You are safe."` · `[EN i3-close] Jun: "Sleep, Pip. Sleep."` |
| 씩씩함 | 먼저 다가가 돕는 말 | `[EN i4-close] Jun: "Are you all right? I can help."` · `[EN i4-close] Jun: "Give me your hand."` · `[EN i4-close] Jun: "Do not cry. We are here."` · `[EN i4-close] Jun: "Who is alone? We can find that friend."` · `[EN i4-close] Jun: "Good job. Thank you."` |
| 멋짐 | 단단한 다정함 | `[EN i6-open] Jun: "I will stay with you."` · `[EN i6-open] Jun: "We all need a friend."` · `[EN i6-open] Jun: "Let's listen first. Then we can help."` · `[EN i6-open] Jun: "You are not alone anymore."` · `[EN i6-open] Jun: "I understand. It is OK to be afraid."` |

### Ari (웃음꾼)

| 단계 | 말투 | 대사 다섯 |
|---|---|---|
| 귀여움 | 장난, 소리놀이 | `[EN i3-close] Ari: "Pip, Pip, Pip! Pip is pink!"` · `[EN i3-close] Ari: "My hat is on my foot!"` · `[EN i3-close] Ari: "See me? I am a big fish!"` · `[EN i3-close] Ari: "Swim, swim, swim!"` · `[EN i3-close] Ari: "Cake! Cake! I like cake!"` |
| 씩씩함 | 농담으로 기운 북돋기 | `[EN i4-close] Ari: "Is that a rock? No, it is Lok!"` · `[EN i4-close] Ari: "Do not be sad. Look at my funny face!"` · `[EN i4-close] Ari: "We can do it. It will be fun!"` · `[EN i4-close] Ari: "Bix, you are a box with legs!"` · `[EN i4-close] Ari: "Again? Yes! Again and again!"` |
| 멋짐 | 여유 있는 웃음 | `[EN i6-open] Ari: "Trouble? I like a little trouble."` · `[EN i6-open] Ari: "Smile. The good part is next."` · `[EN i6-open] Ari: "Don't worry. I have a plan."` · `[EN i6-open] Ari: "Every story needs a funny friend."` · `[EN i6-open] Ari: "Let's make this a happy ending."` |

### Mo (생각쟁이)

| 단계 | 말투 | 대사 다섯 |
|---|---|---|
| 귀여움 | 작게, 하나씩 | `[EN i3-close] Mo: "See. A small foot."` · `[EN i3-close] Mo: "Quiet. Wait."` · `[EN i3-close] Mo: "It is sad, I think."` · `[EN i3-close] Mo: "Look. The sea is quiet."` · `[EN i3-close] Mo: "One star. Two stars."` |
| 씩씩함 | 조용한 물음과 짐작 | `[EN i4-close] Mo: "Why is it here? I want to know."` · `[EN i4-close] Mo: "Look at this. What is it?"` · `[EN i4-close] Mo: "That name is not here. Why?"` · `[EN i4-close] Mo: "I think it is not bad. It is alone."` · `[EN i4-close] Mo: "Wait. Listen. What is that?"` |
| 멋짐 | 짧고 깊게 | `[EN i6-open] Mo: "Every sign is part of a story."` · `[EN i6-open] Mo: "It wanted words because it was alone."` · `[EN i6-open] Mo: "Let's not fight. Let's talk."` · `[EN i6-open] Mo: "I remember every friend on every island."` · `[EN i6-open] Mo: "Maybe a story can help."` |

---

## 4. 검사

`scripts/play/own-stories/word-friends-line-check-r38.mjs` (읽기만 · 재실행 안전 · DB·네트워크 없음)

- 이 문서에서 `[EN <자리>] 말하는 이: "영어"` 줄을 모두 찾아 그 자리의 아는 낱말로 잰다.
- 아는 낱말 = 그 자리 유닛까지의 `learned_through`(섬 2~3 `unit-fit-steps-isl23.json` · 섬 4 `unit-fit-steps-isl4.json` · 섬 5~6 `unit-fit-steps-isl5-6.json`) ∪ `unit-fit-steps-isl1-6.json` 의 같은 유닛 누적(섬 4~6 의 자주 보는 말) ∪ 읽어 주기 기능어 40(`read-aloud-function-words.json` · 섬 3 검사와 같은 규칙) ∪ 이름(Pip · Bix · Ren · 등대지기 여섯 · Hum · `{…}` 자리).
- 굴절: -s/-es 는 늘 허용 · -ing/-ed 는 섬 4 레벨 2(-ing · -ed 를 배우는 레벨) 뒤부터 · 비교 -er 는 섬 6 레벨 3 뒤부터. 줄임말(I'm · don't · let's · it's…)은 풀어서 본다.
- 문장 길이: 섬 3~4 문장당 8 낱말 · 섬 5 10 · 섬 6 12.
- 실행: `node scripts/play/own-stories/word-friends-line-check-r38.mjs` (실패가 있으면 종료 코드 1)

결과(2026-12-29 · 38차):

| 차례 | 검사한 줄 | 통과 | 실패 | 섬별(섬 3 · 4 · 5 · 6 자리) |
|---|---|---|---|---|
| 첫 실행 | 112 | 74 | 38 | 31 · 31 · 14 · 36 |
| 고친 뒤 | 112 | 112 | 0 | 31 · 31 · 14 · 36 |

고친 것(38줄): 아직 안 배운 불규칙 과거(told · forgot · took · kept · came · found · did · met · taught)를 배운 낱말이나 규칙 -ed(talked · arrived · turned · returned · walked)로, 섬 4 에서 아직 안 배운 let · us · ok · path · hear 를 바꿈(Let me → I want to / We can · OK → all right · path → road), 섬 3 의 for · will · night · ha · splash · shh 를 섬 3 낱말로(I like cake · I can hold you · Quiet), gone · them · were · everyone · something · best · feet · clue · has 를 아는 낱말로 바꿈. 검사기 쪽에서는 let's 를 섬 5 문형 「Let's ~.」(i5-l23-u4)로 가르치므로 let 하나로 보게 하고, -ies 복수(stories)를 허용했다. 문장 길이 초과는 없었다.
검사 밖: 섬 1~2 장면(대사 없음), 섬 5 여는 장면의 외침 효과음, 섬 6 마침 장면 가운데 아이가 쓴 글.


## 친구들의 이야기 — 섬 이야기책 정리 (2026-12-29)

> 정본 자료: `docs/vocaflow-2.0/PLAY_WORD_FRIENDS_BOOKS.json` (책마다 말하는 이·주인공·수정 여부, 카메오 30). DB·Storage 미반영.

### 셈

- 이야기책 208권(섬 1: 61 · 섬 2~6: 각 30·27·30·30·30)
- 본문 수정: 없음 206 · 작게 2 · 크게 0
- 카메오: 30/30 (모두 제 섬의 책)

### 말하는 이 규칙

- 기본: 섬 1~3 = Pip(과 친구들) · 섬 4~5 = Bix · 섬 6 = Ren. 이야기 결에 맞으면 그 섬 말벗이 말한다 — 머리카락·기분 → Mip, 팔·다리·몸 → Tav, 동물 → Dov, 핍이 3인칭으로 나오는 두 권 → Tug, 「I Am a Bee」 → Mub, 「I Want a Chameleon」 → Jot(카멜레온 Kol 을 바라는 말이 되도록).
- 가족·학교·나이 표현은 너그럽게 둔다. 고치는 곳은 말벗을 부모로 만들거나 다른 존재라고 밝히는 문장뿐이다.
- 3인칭 이야기(소녀·아이·왕 등)는 말벗이 들려주는 이야기로 두고 본문은 그대로다.

### 고칠 문장

| 책 | 쪽 | 지금 | 바꿀 말 |
|---|---|---|---|
| The Sea and the Snow (`own-unitfit2-i2-l06-u1`) | 1 | This is my son. He is happy! | This is my friend. He is happy! |
| The Sea and the Snow (`own-unitfit2-i2-l06-u1`) | 9 | I see my son and the snow. He is happy! | I see my friend and the snow. He is happy! |
| I Am a Bee (`own-unitfit2-i2-l08-u5`) | title | I Am a Bee | I Am Mub |
| I Am a Bee (`own-unitfit2-i2-l08-u5`) | 1 | I am a bee. I am small. | I am Mub. I am small. |
| I Am a Bee (`own-unitfit2-i2-l08-u5`) | 10 | I see a boy and a bee. The bee is me! | I see a boy and a bee. The bee is my friend! |

### 말벗 카메오 (본문은 그대로, 쪽 그림 요청에만 더함)

| 말벗 | 책 | 쪽 | 그 쪽의 말벗 낱말 | 그림 요청에 더할 말 |
|---|---|---|---|---|
| Pip (섬 1) | Colors | 1 | red, blue | Pip (axolotl) is in the picture, splashing happily in a puddle that shines red and blue. |
| Tug (섬 1) | Big Small | 3 | big, tree | Tug (ram) is in the picture, sitting small under the big tree, looking up at it. |
| Mip (섬 1) | Opposite Play | 7 | hot, cold | Mip (little cloud fluff) is in the picture, floating over the hot cup, its fluff turning warm pink from the steam. |
| Tav (섬 1) | Look Listen | 6 | eye, ear | Tav (six-armed starfish fairy) is in the picture, waving two of its six arms beside the face, touching its own eyes and ears. |
| Dov (섬 1) | Count Picnic | 6 | one, two, three, four | Dov (echo seashell) is in the picture, sitting on the picnic blanket, counting the family one to four with tiny sound marks. |
| Fen (섬 2) | My Aunt and Her Album | 6 | sand, sea | Fen (deer) is in the picture, standing at the edge of the sea, one hoof in the sand. |
| Gub (섬 2) | Is the Ring Here? | 2 | monkey, room | Gub (moss-ball fairy) is in the picture, peeking out of a corner of the room beside the monkey. |
| Mub (섬 2) | The Girl and the Gold | 2 | gold, garden | Mub (round beehive fairy) is in the picture, hovering over the garden, sniffing for the gold. |
| Rup (섬 2) | The Queen and the Fox | 9 | fox, queen, quiet | Rup (paper-flag fox) is in the picture, fluttering behind the queen's fox, a finger-flag to its mouth for quiet. |
| Nok (섬 2) | The Kid Can Win | 8 | pig, win | Nok (three-block caterpillar) is in the picture, cheering next to the pink pig, its three blocks bending in a happy arch. |
| Zig (섬 3) | Show Me a Ship! | 1 | ship | Zig (armadillo) is in the picture, rolled into a ball on the shore, watching a ship far away. |
| Fub (섬 3) | Stop and Smile! | 2 | smile, stop | Fub (bell-vine fairy) is in the picture, swinging from a vine above the cat, its bells smiling. |
| Bim (섬 3) | Is the Puppy Home Alone? | 2 | home, phone | Bim (firefly fairy) is in the picture, glowing softly beside the phone like a small lamp. |
| Teb (섬 3) | A Gray Day | 7 | paint, wait | Teb (twin-shell fairy) is in the picture, holding a paintbrush between its two shells, waiting beside the cat. |
| Vun (섬 3) | Is the Market Far? | 5 | dark, far, market | Vun (drum-back forest turtle) is in the picture, walking on the dark road with the moon above, tapping its back drum. |
| Bix (섬 4) | Help Me Find a Crayon | 6 | help, crayon | Bix (tapir) is in the picture, helping to lift the box lid to find the crayon. |
| Rok (섬 4) | Big and Small | 7 | nest, leaf | Rok (badger) is in the picture, peeking from behind the tree trunk at the bird's nest and the leaf. |
| Hev (섬 4) | A Light in the Night | 2 | night, light | Hev (pebble-block creature) is in the picture, clicking its two halves together under the night light by the window. |
| Lod (섬 4) | Winter and Summer | 3 | dish, pot | Lod (round drawer-jar fairy) is in the picture, opening one of its drawers to hand over a dish beside the hot pot. |
| Mox (섬 4) | Play in the Field | 5 | bubble, basket | Mox (crowned bubble jellyfish) is in the picture, floating above the basket, blowing a bubble. |
| Kol (섬 5) | This Is My Village | 5 | village, cottage | Kol (chameleon) is in the picture, changing color on the cottage roof on the village map. |
| Jot (섬 5) | Can You Do It? | 1 | ride | Jot (flying squirrel) is in the picture, gliding above the bike rider. |
| Zun (섬 5) | How Many for Granny? | 8 | year | Zun (little sea-otter star sprite) is in the picture, sitting on its sundial stone next to Granny's birthday cake. |
| Tob (섬 5) | My Little Plant | 4 | plant, path | Tob (acorn-cart fairy) is in the picture, rolling along the path between the growing plants. |
| Wem (섬 5) | She Is My Aunt | 5 | root | Wem (silver hedgehog gatekeeper) is in the picture, standing by the carrot, pointing its silver quills at the orange root. |
| Ren (섬 6) | My Story Map | 3 | valley, float | Ren (snow leopard) is in the picture, sitting at the front of the boat, floating down the river in the valley. |
| Lum (섬 6) | The Boy and the Fog | 3 | bloom, fog | Lum (moth) is in the picture, fluttering through the fog near the rose bud. |
| Vox (섬 6) | How I Make a Toy Train | 5 | stretch, engine | Vox (dragon) is in the picture, stretching its neck over the toy train engine, curious. |
| Wim (섬 6) | Hop, Frog, Hop! | 3 | stream | Wim (hare) is in the picture, leaping across the little stream by the river. |
| Gav (섬 6) | Come and See Our Town | 2 | bounce | Gav (little whale calf) is in the picture, bouncing the red ball on its blowhole spray in the park pond. |

### 책별 표

| 섬 | 유닛 | 제목 | 말하는 이 | 주인공 | 수정 |
|---|---|---|---|---|---|
| 1 | animals | Animals | Dov | Dov | none |
| 1 | colors | Colors | Pip | Pip | none |
| 1 | numbers | Numbers | Pip | Pip | none |
| 1 | sky-things | Things | Pip | Pip | none |
| 1 | animal-homes | Animal Homes | Pip | Pip | none |
| 1 | animal-sounds | Animal Sounds | Dov | Dov | none |
| 1 | big-small | Big Small | Pip | Pip | none |
| 1 | body-friends | Body Friends | Tav | Tav | none |
| 1 | breakfast | Breakfast | Pip | Pip | none |
| 1 | color-room | Color Room | Pip | Pip | none |
| 1 | count-picnic | Count Picnic | Pip | Pip | none |
| 1 | dress-up | Dress Up | Mip | Mip | none |
| 1 | everyday-review | Everyday Review | Pip | Pip | none |
| 1 | family-trip | Family Trip | Pip | Pip | none |
| 1 | feelings | Feelings | Pip | Pip | none |
| 1 | feet-go | Feet Go | Pip | Pip | none |
| 1 | first-picnic | First Picnic | Pip | Pip | none |
| 1 | garden-trip | Garden Trip | Pip | Pip | none |
| 1 | hands-help | Hands Help | Pip | Pip | none |
| 1 | island-review | Island Review | Pip | Pip | none |
| 1 | look-listen | Look Listen | Mip | Mip | none |
| 1 | move-together | Move Together | Pip | Pip | none |
| 1 | my-family | My Family | Pip | Pip | none |
| 1 | my-room | My Room | Pip | Pip | none |
| 1 | opposite-play | Opposite Play | Pip | Pip | none |
| 1 | outside-review | Outside Review | Pip | Pip | none |
| 1 | snack-party | Snack Party | Pip | Pip | none |
| 1 | together-review | Together Review | Pip | Pip | none |
| 1 | warm-cold | Warm Cold | Pip | Pip | none |
| 1 | snack-party | Pip Snack | Pip | Pip | none |
| 1 | animal-homes | I See a Mouse and My Shoe | Pip | Pip | none |
| 1 | animal-sounds | My Ear | Dov | Dov | none |
| 1 | animals | Is It a Bird? | Dov | Dov | none |
| 1 | big-small | A Horse and a Mouse | Pip | Pip | none |
| 1 | body-friends | This Is My Head | Tav | Tav | none |
| 1 | breakfast | Here Is My Bread | Pip | Pip | none |
| 1 | color-room | My Yellow Shoe | Pip | Pip | none |
| 1 | colors | Pip Is Pink | Tug | Pip | none |
| 1 | colors-race-01 | I Can Run | Pip | Pip | none |
| 1 | count-picnic | One, Two, Three | Pip | Pip | none |
| 1 | dress-up | My Hat and My Shoe | Mip | Mip | none |
| 1 | everyday-review | The Sun and the Moon | Pip | Pip | none |
| 1 | family-trip | My Family and Our Car | Pip | Pip | none |
| 1 | feelings | Rain or Sun, I Am Happy | Mip | Mip | none |
| 1 | feet-go | My Leg and Me | Tav | Tav | none |
| 1 | first-picnic | Pip and the Yellow Bag | Tug | Pip | none |
| 1 | garden-trip | My Yellow Shoe | Pip | Pip | none |
| 1 | hands-help | This Is My Arm | Tav | Tav | none |
| 1 | island-review | The Sun and the Moon | Pip | Pip | none |
| 1 | look-listen | Is This My Leg? | Tav | Tav | none |
| 1 | move-together | I Run and I Sit | Pip | Pip | none |
| 1 | my-family | We Are a Family | Pip | Pip | none |
| 1 | my-room | Here Is My Box | Pip | Pip | none |
| 1 | night-day | The Sun and the Moon | Pip | Pip | none |
| 1 | numbers | One, Two, Three | Pip | Pip | none |
| 1 | opposite-play | Big and Small | Mip | Mip | none |
| 1 | outside-review | Sun, Rain, and Me | Pip | Pip | none |
| 1 | sky-things | The Sun, the Moon, and My Egg | Pip | Pip | none |
| 1 | snack-party | Bread and Milk | Pip | Pip | none |
| 1 | together-review | My Happy Family | Pip | Pip | none |
| 1 | warm-cold | A Hot Cup | Pip | Pip | none |
| 2 | i2-l06-u1 | The Sea and the Snow | Pip | Pip | small |
| 2 | i2-l06-u2 | My Aunt and Her Album | Pip | Pip | none |
| 2 | i2-l06-u3 | Is It a Toy? | Pip | Pip | none |
| 2 | i2-l06-u4 | My Pencil and My Page | Pip | Pip | none |
| 2 | i2-l06-u5 | A Nose Inside the Box | Pip | Pip | none |
| 2 | i2-l06-u6 | Is a Toy Inside? | Pip | Pip | none |
| 2 | i2-l07-u1 | The King and the Camp | Pip | Pip | none |
| 2 | i2-l07-u2 | The Elephant and Me | Pip | the elephant | none |
| 2 | i2-l07-u3 | Is a Hero Here? | Pip | the hero | none |
| 2 | i2-l07-u4 | Mail Is Here! | Pip | Pip | none |
| 2 | i2-l07-u5 | The Daughter Can Dance | Pip | the daughter (girl) | none |
| 2 | i2-l07-u6 | Is the Ring Here? | Pip | the monkey | none |
| 2 | i2-l08-u1 | The Girl and the Gold | Pip | the girl | none |
| 2 | i2-l08-u2 | Is It My Hobby? | Pip | Pip | none |
| 2 | i2-l08-u3 | My Uncle and a Puppy | Pip | Pip | none |
| 2 | i2-l08-u4 | The Lion and the Letter | Pip | Pip | none |
| 2 | i2-l08-u5 | I Am a Bee | Mub | Mub | small |
| 2 | i2-l08-u6 | Uncle and the Puppy | Pip | Pip | none |
| 2 | i2-l09-u1 | Jump at the Zoo | Pip | Pip | none |
| 2 | i2-l09-u2 | The Woman at the Window | Pip | Pip | none |
| 2 | i2-l09-u3 | The Queen and the Fox | Pip | the queen and her fox | none |
| 2 | i2-l09-u4 | Up the Mountain | Pip | Pip | none |
| 2 | i2-l09-u5 | The Robot and the Soup | Pip | Pip | none |
| 2 | i2-l09-u6 | A Big Zoo | Pip | Pip | none |
| 2 | i2-l10-u1 | The Man and the Map | Pip | the man | none |
| 2 | i2-l10-u2 | The Kid Can Win | Pip | the kid | none |
| 2 | i2-l10-u3 | Is It My Sock? | Pip | Pip | none |
| 2 | i2-l10-u4 | The Yellow Bus | Pip | Pip | none |
| 2 | i2-l10-u5 | Sell, Sell, Sell! | Pip | Pip | none |
| 2 | i2-l10-u6 | I Am Mad | Pip | Pip | none |
| 3 | i3-l11-u1 | Show Me a Ship! | Pip | Pip | none |
| 3 | i3-l11-u2 | Can I Choose My Lunch? | Pip | Pip | none |
| 3 | i3-l11-u4 | Morning! Can You Sing? | Pip | Pip | none |
| 3 | i3-l11-u5 | Come and Kick! | Pip | Pip | none |
| 3 | i3-l11-u6 | Can I Pick the Gold? | Pip | Pip | none |
| 3 | i3-l12-u1 | The Evening Song | Pip | Pip | none |
| 3 | i3-l12-u2 | A Clean Place to Play | Pip | Pip | none |
| 3 | i3-l12-u3 | Can I Draw It? | Pip | Pip | none |
| 3 | i3-l12-u4 | Stop and Smile! | Pip | Pip | none |
| 3 | i3-l12-u5 | I Want a Kind Friend | Pip | Pip | none |
| 3 | i3-l12-u6 | We Plan to Travel | Pip | Pip | none |
| 3 | i3-l13-u1 | We Make a Cake | Pip | Pip | none |
| 3 | i3-l13-u2 | It Is Time to Hike | Pip | Pip | none |
| 3 | i3-l13-u3 | Is the Puppy Home Alone? | Pip | Pip | none |
| 3 | i3-l13-u4 | I Introduce My Robot | Pip | Pip | none |
| 3 | i3-l13-u5 | I Want to Play a Game | Pip | Pip | none |
| 3 | i3-l13-u6 | A Nice Place to Skate | Pip | Pip | none |
| 3 | i3-l14-u1 | A Gray Day | Pip | Pip | none |
| 3 | i3-l14-u2 | Lunch at the Beach | Pip | Pip | none |
| 3 | i3-l14-u4 | I Want Good Soup | Pip | Pip | none |
| 3 | i3-l14-u6 | My Good Day | Pip | Pip | none |
| 3 | i3-l15-u1 | Is the Market Far? | Pip | Pip | none |
| 3 | i3-l15-u2 | My Sport at the Store | Pip | Pip | none |
| 3 | i3-l15-u3 | Hurry, Hurry! | Pip | Pip | none |
| 3 | i3-l15-u4 | I Want to Draw Autumn | Pip | Pip | none |
| 3 | i3-l15-u5 | Party Day | Pip | Pip | none |
| 3 | i3-l15-u6 | An Autumn Party | Pip | Pip | none |
| 4 | i4-l16-u1 | Help Me Find a Crayon | Bix | Bix | none |
| 4 | i4-l16-u2 | Is It Delicious? | Bix | Bix | none |
| 4 | i4-l16-u3 | A Lovely Day | Bix | Bix | none |
| 4 | i4-l16-u4 | This and That | Bix | Bix | none |
| 4 | i4-l16-u5 | Listen! | Bix | Bix | none |
| 4 | i4-l16-u6 | Baba, Help Me | Bix | Bix | none |
| 4 | i4-l17-u1 | Whose Ribbon | Bix | Bix | none |
| 4 | i4-l17-u2 | My Jungle Pet | Bix | Bix | none |
| 4 | i4-l17-u3 | I Hope I See | Bix | Bix | none |
| 4 | i4-l17-u4 | Big and Small | Bix | Bix | none |
| 4 | i4-l17-u5 | The Picnic | Bix | Bix | none |
| 4 | i4-l17-u6 | My Pet Frog | Bix | Bix | none |
| 4 | i4-l18-u1 | The Treasure Box | Bix | Bix | none |
| 4 | i4-l18-u2 | A Present for Bear | Bix | Bix | none |
| 4 | i4-l18-u3 | A Light in the Night | Bix | Bix | none |
| 4 | i4-l18-u4 | The Prince and the Race | Bix | Bix | none |
| 4 | i4-l18-u5 | Aunty and the House | Bix | Bix | none |
| 4 | i4-l18-u6 | I Need a Scarf | Bix | Bix | none |
| 4 | i4-l19-u1 | Winter and Summer | Bix | Bix | none |
| 4 | i4-l19-u2 | Hey, Everybody! | Bix | Bix | none |
| 4 | i4-l19-u3 | The Rocket Is Somewhere | Bix | Bix | none |
| 4 | i4-l19-u4 | The Villager and the Gift | Bix | Bix | none |
| 4 | i4-l19-u5 | Mum's Desk | Bix | Bix | none |
| 4 | i4-l19-u6 | Everybody Makes a Wish | Bix | Bix | none |
| 4 | i4-l20-u1 | The Naughty Ghost | Bix | Bix | none |
| 4 | i4-l20-u2 | A Picture of the Palace | Bix | Bix | none |
| 4 | i4-l20-u3 | Breakfast Time | Bix | Bix | none |
| 4 | i4-l20-u4 | Play in the Field | Bix | Bix | none |
| 4 | i4-l20-u5 | Time to Celebrate | Bix | Bix | none |
| 4 | i4-l20-u6 | Back to the Tower | Bix | Bix | none |
| 5 | i5-l21-u1 | Things I Like | Bix | Bix | none |
| 5 | i5-l21-u2 | I Have a Gold Medal | Bix | Bix | none |
| 5 | i5-l21-u3 | This Is My Village | Bix | Bix | none |
| 5 | i5-l21-u4 | It Is OK, Mamma! | Bix | Bix | none |
| 5 | i5-l21-u5 | I Can Go Anywhere | Bix | Bix | none |
| 5 | i5-l21-u6 | I Have Energy! | Bix | Bix | none |
| 5 | i5-l22-u1 | Can You Do It? | Bix | Bix | none |
| 5 | i5-l22-u2 | I Want a Chameleon | Jot | Jot | none |
| 5 | i5-l22-u3 | There Is a Rainbow | Bix | Bix | none |
| 5 | i5-l22-u4 | Where Is My Cookie? | Bix | Bix | none |
| 5 | i5-l22-u5 | What Is This Object? | Bix | Bix | none |
| 5 | i5-l22-u6 | Can I Add It? | Bix | Bix | none |
| 5 | i5-l23-u1 | How Many for Granny? | Bix | Bix | none |
| 5 | i5-l23-u2 | I Am Happy Again | Bix | Bix | none |
| 5 | i5-l23-u3 | Do You Like This Quiz? | Bix | Bix | none |
| 5 | i5-l23-u4 | We Can Act! | Bix | Bix | none |
| 5 | i5-l23-u5 | Beep, Beep Again! | Bix | Bix | none |
| 5 | i5-l23-u6 | A Gift for Granny | Bix | Bix | none |
| 5 | i5-l24-u1 | What Day Is It in the Garden? | Bix | Bix | none |
| 5 | i5-l24-u2 | How Is the Weather in Our Town? | Bix | Bix | none |
| 5 | i5-l24-u3 | A Juicy Mix | Bix | Bix | none |
| 5 | i5-l24-u4 | An Entire Day at the Beach | Bix | Bix | none |
| 5 | i5-l24-u5 | What Do You Do? | Bix | Bix | none |
| 5 | i5-l24-u6 | My Little Plant | Bix | Bix | none |
| 5 | i5-l25-u1 | She Is My Aunt | Bix | Bix | none |
| 5 | i5-l25-u2 | My Empty Basket | Bix | Bix | none |
| 5 | i5-l25-u3 | Knock, Knock, Get Up! | Bix | Bix | none |
| 5 | i5-l25-u4 | Don't Stop Now | Bix | the girl | none |
| 5 | i5-l25-u5 | I Will Have a Party | Bix | Bix | none |
| 5 | i5-l25-u6 | A Day at the Farm | Bix | Bix | none |
| 6 | i6-l26-u1 | Who Is in My Story? | Ren | the girl (in the narrator's story) | none |
| 6 | i6-l26-u2 | Where Is the Chest? | Ren | Ren | none |
| 6 | i6-l26-u3 | First the Beach | Ren | Ren | none |
| 6 | i6-l26-u4 | Our Captain Was Not a Fan | Ren | Ren | none |
| 6 | i6-l26-u5 | Tell It Again | Ren | Ren | none |
| 6 | i6-l26-u6 | My Story Map | Ren | Ren | none |
| 6 | i6-l27-u1 | The Boy and the Fog | Ren | the boy | none |
| 6 | i6-l27-u2 | A Card Without Glue | Ren | Ren | none |
| 6 | i6-l27-u3 | Rain at the Window | Ren | Ren | none |
| 6 | i6-l27-u4 | Is It Smooth? | Ren | Ren | none |
| 6 | i6-l27-u5 | My Diary Day | Ren | Ren | none |
| 6 | i6-l27-u6 | Why Am I Glad? | Ren | Ren | none |
| 6 | i6-l28-u1 | Who Can Balance? | Ren | Ren | none |
| 6 | i6-l28-u2 | What Can the Wind Lift? | Ren | Ren | none |
| 6 | i6-l28-u3 | The Switch Is Too High | Ren | Ren | none |
| 6 | i6-l28-u4 | How I Make a Toy Train | Ren | narrator and little brother | none |
| 6 | i6-l28-u5 | Come to My Disc Party! | Ren | Ren | none |
| 6 | i6-l28-u6 | How Things Help Us | Ren | Ren | none |
| 6 | i6-l29-u1 | A Letter for Dad | Ren | Ren | none |
| 6 | i6-l29-u2 | Hop, Frog, Hop! | Ren | Ren | none |
| 6 | i6-l29-u3 | The King Wants a Laboratory | Ren | the king, scientist and twin princes | none |
| 6 | i6-l29-u4 | What I See, What I Think | Ren | Ren | none |
| 6 | i6-l29-u5 | A New End for the Cat | Ren | the cat and the mouse | none |
| 6 | i6-l29-u6 | A Day in the Laboratory | Ren | Ren | none |
| 6 | i6-l30-u1 | Who Can Do This Job? | Ren | Ren | none |
| 6 | i6-l30-u2 | Come and See Our Town | Ren | Ren | none |
| 6 | i6-l30-u3 | Away We Go! | Ren | Ren | none |
| 6 | i6-l30-u4 | Where Does Rain Go? | Ren | Ren | none |
| 6 | i6-l30-u5 | This Is Me | Ren | Ren | none |
| 6 | i6-l30-u6 | My Diary Day | Ren | Ren | none |

book_id 는 JSON 의 `stories[].book_id` 에 있다.

## 판정 (Claude 한 번 · 2026-12-29)

- 범위: 겨루기 · 대회 · 도감 · 잡기 판 · 열매가 없다. 학습 층은 바꾸지 않는다(이야기 책 글을 바꾸는 곳은 둘). 통과.
- 대사: 112줄 모두 그 자리까지 배운 낱말 안이다(검사기). 섬 1~2 는 몸짓만이다. 통과.
- 끝: 섬 6 의 다시 말하기 · 다시 쓰기가 Hum 의 이름을 되찾게 하고 바다를 깨운다. 아이가 쓴 글이 없으면 아이의 기록으로 다섯 줄을 만든다. 통과.
- 고친 것: 섬 6 등대지기 Dov 가 섬 1 친구 Dov 와 겹쳐 Pem 으로 바꿨다(Nim 은 Nim's Island 와 겹쳐 뺐다).
- 남은 것:
  - 이름이 비슷한 짝(Tam · Tav · Tug, Lok · Rok · Lod)은 화면에서 함께 나올 때 헷갈릴 수 있다. 그림으로 먼저 가르면 된다.
  - 마침 장면 60초(섬 6)는 길이 약속(45초)을 넘는다. 아이 글이 가운데 20초라서 둔다.
  - 「등불」은 잡기 판이 들어오면 잠자리채 테가 된다는 안이다. 사용자가 정한다.
  - Zig · Lum 이름은 알려진 작품과 겹친다(ROSTER name_check). 사용자가 정한다.
