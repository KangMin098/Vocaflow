# 연령대(age_band) 판정 기준 — 초안

> 지시함 ③-7 · 2026-12-05 초안. 대상 컬럼: `library_books` · `library_articles` · `pd_comic_issues` · `shared_word_sets` 의 `age_band text`.
> 값: `kids` · `teen` · `all` · `adult` · `NULL`(= 미판정). 일괄 판정: `scripts/curriculum/age-band-drain.mjs`(export → 청크 채움 → import, 기본 드라이런).
> 발행 게이트: `apps/web/src/lib/library/age-band-gate.ts` 의 `REQUIRE_AGE_BAND_TO_PUBLISH`(기본 `false`). 켜면 도서·글 강제 발행 API 가 미판정 행을 막는다.

## 1. 칸의 뜻

| 값 | 뜻 | 한 줄 시험 |
|---|---|---|
| `kids` | 어린이(미취학~초등)를 **위해** 쓰인 자료. 그림책·동물 이야기·쉬운 동화 | 초등 저학년 교실에서 그대로 읽어 줄 수 있고, 처음부터 아이 독자를 겨냥했다 |
| `all` | 누구에게나 괜찮은 일반 자료. 아이를 겨냥하진 않았지만 걸리는 내용이 없다 | 초등 고학년에게 건네도 보호자가 걱정하지 않는다 |
| `teen` | 중·고등학생부터. 걸리는 내용이 있으나 학교 문학·교과 수준에서 다뤄진다 | 중·고 국어/영어 교과서나 권장 도서 목록에 들어갈 수 있는 수준 |
| `adult` | 성인 전용. 노골적이거나 자극적인 묘사, 성인 대상 전문 주제 | 학교 수업 자료로 쓰면 민원이 날 만하다 |
| `NULL` | 미판정 | 아래 §4 |

`kids` 와 `all` 은 둘 다 어린이 구간에 노출할 수 있다. 차이는 **누구를 위해 썼는가**다(추천 우선순위에 쓰인다).

## 2. 내용 주제별 규칙

가장 높은 칸이 이긴다(한 주제라도 `adult` 이면 `adult`).

| 주제 | `kids`/`all` 허용 | `teen` 으로 올림 | `adult` 로 올림 |
|---|---|---|---|
| 폭력 | 동화 속 악당 퇴치, 묘사 없는 다툼, 자연재해 사실 보도 | 전쟁·결투·살인이 줄거리의 일부(묘사 절제), 고전 비극의 죽음 | 고문·신체 훼손·잔혹한 묘사가 반복, 폭력이 볼거리 |
| 연애·성 | 우정, 가족애, 결혼이 배경 | 연애가 줄거리 중심, 불륜·매춘이 언급(묘사 없음), 생식·임신의 과학적 설명 | 성행위 묘사, 성적 함의가 목적, 성 건강 전문 연구(성인 대상) |
| 약물·술·담배 | 약(의약품), 언급 없음 | 음주·흡연·중독이 인물·사회 문제로 나옴 | 약물 사용을 미화하거나 구체적 방법 |
| 공포 | 귀신 이야기·할로윈 정도(크리스마스 캐럴의 유령) | 공포·괴기가 주된 분위기, 생체 실험·괴물 | 고어(시체 훼손·잔혹 살해)가 주된 볼거리 — 1950년대 Pre-Code 호러 만화 |
| 정치·종교 | 역사 사실, 선거 제도, 문화 소개 | 현재 진행 중인 전쟁·분쟁, 식민지배·인종차별사, 교리·설교 | 극단주의 선전, 특정 집단 혐오를 주장 |
| 언어 | 일상어 | 시대상 차별어가 인용·대사로 나옴, 가벼운 욕설 | 욕설·비하어가 반복, 혐오 표현이 목적 |

## 3. 읽기 성숙도

- 내용이 깨끗해도 **추상 철학·정치 이론·장편 심리 소설**처럼 성인 경험을 전제하면 `teen`. 읽기 성숙도만으로는 `adult` 로 올리지 않는다(어려움은 V-Level 이 맡는다).
- 그림책·`is_picture_book=true`·StoryWeaver·Room to Read 같은 아동 출판 출처는 내용에 걸림이 없으면 `kids`.
- 과학·자연·우주·기술 보도문은 기본 `all`. 재난·질병은 사망·피해 묘사가 중심이면 `teen`.

## 4. 미판정(NULL)으로 남기는 경우

- 판정 재료가 없다: 제목만 있고 작가·설명·본문이 없어 내용을 짐작할 수 없다.
- 같은 시리즈 안에서 회차마다 편차가 큰데 그 회차를 열어 보지 않았다(만화는 패널 대사를 읽어야 확정 — 시리즈 기본값만 알 때는 §5 의 규칙만 적용).
- 판정자가 두 칸 사이에서 확신이 없다 → 낮은 칸을 고르지 말고 `NULL` 로 남기고 이유를 적는다. 드레인 import 는 빈 값을 건너뛰므로 구멍이 남아 다시 판정된다.

## 5. 자산별 메모

- **도서**: `library_books` 에 설명 컬럼이 없다. 제목·작가·출판 연도와 일반에 알려진 작품 내용으로 판정한다. 잘 알려지지 않은 작품은 첫 장 본문을 본 뒤 판정하거나 `NULL`.
- **글**: `content` 앞 1,500자를 읽는다. 학술 초록은 주제로 판정(성·생식 전문 연구 = `adult`).
- **만화**: 대사 텍스트가 없으면 시리즈·`kind` 로 판정한다. `kind=mystery-horror` 중 1950년대 Pre-Code 호러(Web of Mystery · Beyond · The Hand of Fate 등)는 `adult`, 1940년대 탐정·모험 위주(Super Mystery Comics)는 `teen`, `war` 는 `teen`. 복원 만화의 어린이 구간 노출 금지는 `lib/pd-comic/queries.ts` 가 따로 막는다.
- **단어장**: 소속 낱말의 `kid_safe`(KID_SAFE_CRITERIA.md)가 전부 true 이고 원 자료가 `kids`/`all` 이면 `all` 이상. 원 도서·글의 칸을 넘지 않는다.

## 6. 표본 50건 (2026-12-05, 발행 상태 · `md5(id)` 순 추출)

판정 재료: 도서 = 제목·작가, 글 = 본문 앞부분, 만화 = 제목·시리즈·kind. **DB 에 쓰지 않았다**(판정 기록만).

| # | id | 자산 | 제목 | 판정 | 이유 |
|---|---|---|---|---|---|
| 1 | 49009238-de3b-4e43-98fe-4c4e45efda47 | book | Lud-in-the-Mist | teen | 요정 과일 중독 은유·죽음이 있는 성인용 판타지 |
| 2 | 0bb2ab34-5865-4acd-9eba-c8a3ae9faf25 | book | The Confessions of Arsène Lupin | teen | 괴도 범죄가 줄거리 중심, 묘사는 절제 |
| 3 | 59e51357-18a5-49e1-a6e5-020a5819c2a5 | book | Fifi and Teddy | kids | 아동용 그림책 제목·출처 |
| 4 | ee08a079-c3fe-403e-82cd-32855b6bb4f5 | book | Futility | teen | 성인 연애·혁명기 풍자, 읽기 성숙도 |
| 5 | 2b48a4b8-0b1e-4981-b346-932b47c00400 | book | Poetry (Shakespeare) | teen | 소네트의 연애·성적 함의 |
| 6 | 66b084a0-72a1-414a-98ea-3c27308772fc | book | A Christmas Carol | all | 유령은 겁주기 수준, 교훈 중심 |
| 7 | 0fe40f3f-9d90-4e4a-8a2a-b2dfc20f36b7 | book | The Prince and the Pauper | all | 모험·신분 바꾸기, 걸리는 내용 없음 |
| 8 | 7342926e-3e0c-445c-856e-3ae505d3466f | book | King Lear | teen | 눈을 뽑는 장면 등 비극적 폭력 |
| 9 | 40b74f64-c3bc-4a95-9e52-3b19c9d77ee9 | book | Leviathan | teen | 정치철학 — 읽기 성숙도 |
| 10 | 608f08b7-7aeb-4411-9c10-35576122d97a | book | Antony and Cleopatra | teen | 성적 관계·자살 |
| 11 | 4a550da2-46ca-46fb-86cc-604219e4258d | book | Almayer's Folly | teen | 식민지·인종 갈등, 시대상 차별어 |
| 12 | 303e85d5-9e60-4dde-b3c4-be65b15882ce | book | Night and Day | teen | 연애 중심 심리 소설 |
| 13 | 84a04c2d-d9aa-411c-af6f-a627fc94c20f | book | The Three Musketeers | teen | 결투·불륜·처형 |
| 14 | 2ee87d41-2fd1-4017-9156-d5c861d17b1b | book | Les Misérables | teen | 매춘·바리케이드 전투·죽음 |
| 15 | b77e2202-2a55-4ef8-a29b-358fd75b8f93 | book | Do Not Feed The Troll! | kids | 아동 그림책 |
| 16 | e3a6e434-c56b-463e-9238-f7f5216d5f20 | book | Green Meadow Stories | kids | Burgess 동물 동화 |
| 17 | 4f9de355-ad20-4558-8d2d-f00662950545 | book | Short Fiction (MacDonald) | all | 요정 동화 위주, 걸림 없음 |
| 18 | 3c6ba094-65ec-42e1-993a-f9bcd33e1bae | book | The Island of Doctor Moreau | teen | 생체 해부·괴물 공포 |
| 19 | fbb32fc8-6c70-44a6-937b-1d249740b39e | book | Hugs in the City | kids | 아동 그림책 |
| 20 | 28d8bbb3-b5e8-4c31-921c-f94f50712322 | book | Unspoken Sermons | teen | 설교·교리 |
| 21 | 010b0f22-ac22-4a64-8db9-dbaa7b3b9bfe | article | Alaska Earthquake Rattles Florida's Groundwater | all | 지질 과학 보도 |
| 22 | 55cd5129-01f1-42af-a520-062e91c85bdf | article | NASA's Webb Discovers Hidden Planet | all | 우주 과학 |
| 23 | 0204c477-2521-4b1a-889e-a1364434f1b7 | article | These 5 countries have the highest narcissism levels | all | 심리 연구 소개, 걸림 없음 |
| 24 | d966af79-357c-48ee-a670-e221fbbb5ac6 | article | South Africa | teen | 식민 지배·인종 분리 역사 |
| 25 | e2830a1b-2515-49f3-a3da-5dcde8718733 | article | Pearl S. Buck | all | 작가 전기 |
| 26 | 7de5b986-80e5-4c3c-af9c-df1b0067c125 | article | Preferences for accessing sexual and reproductive health… | adult | 성 건강 전문 연구(성인 대상) |
| 27 | 6c88ccb8-a19c-49d8-8582-25939e633b83 | article | Everything you should know about voter turnout | all | 선거 제도 설명 |
| 28 | be8f8d0b-ab09-4eb0-beda-0794128c3785 | article | As global fuel risk rises, NZ Budget 2026… | teen | 진행 중인 전쟁 언급 정책 기사 |
| 29 | 7c06ced8-0682-4030-8b1a-bfafce3d584f | article | Barley starch plastic is 100% biodegradable | all | 소재 과학 |
| 30 | b9327ed1-3a71-43fb-a00c-c5abe25afc7e | article | Blood on the Clocktower | teen | 악마·처형이 소재인 마피아류 게임 |
| 31 | 0913a906-a352-4788-89dd-f69e2587647b | article | Shared structure facilitates working memory… | all | 인지과학 |
| 32 | eecce56a-5e8e-415a-a951-8e49c4aa2974 | article | NASA Johnson Pilots Chase Moon's Shadow | all | 일식 과학 |
| 33 | c681afec-1bf4-428b-a34b-40f5aba5b246 | article | Understanding climate: Antarctic sea ice extent | all | 기후 데이터 |
| 34 | 4474bf27-cc0a-4886-96c3-f784194ee167 | article | Bulls can teach us a lot about infertility in men | teen | 정액·생식 과학 설명(묘사 없음) |
| 35 | 1a87a75f-84f0-4287-937a-6550caa20e1b | article | NASA's Career Technical Education Day | all | 진로 소개 |
| 36 | 267ef969-2a3a-4dc9-b6b7-a85246df543f | article | Lincoln's Cottage | all | 역사 |
| 37 | 14221b91-ac64-4930-ae0a-f91927dde794 | article | Study Shows How Earth's Orbit Affects Ice Ages | all | 지구과학 |
| 38 | 3c98f9d2-78cd-4118-9f1c-8ca816659d30 | article | Climate change: atmospheric carbon dioxide | all | 기후 데이터 |
| 39 | df192c42-cfe8-4ef8-a98c-cbfb2ba1f79b | article | Bringing Signals to NASA | all | 직업 인물 소개 |
| 40 | 5bc0e71b-e153-421a-a218-0418671748da | article | What can we learn from hurricane Katrina 20 years later? | teen | 재난 사망·정신 건강 피해 중심 |
| 41 | a803cb93-9031-455b-a08f-31546209653d | comic | Super Mystery Comics v05n04 | teen | 1940년대 탐정·모험물, 총격 |
| 42 | 37599991-af81-43be-abbd-502f64b4003c | comic | Web of Mystery 02 | adult | Pre-Code 호러(고어) |
| 43 | bfbeffed-509d-468a-bf5a-8c151fb5104f | comic | Web of Mystery 18 | adult | Pre-Code 호러(고어) |
| 44 | 61b83210-4617-4efd-b880-6c2ef2ca22ad | comic | Beyond 023 | adult | Pre-Code 호러(고어) |
| 45 | 9ff935bf-4083-4dfc-b704-cb805f646499 | comic | ATOMIC WAR! No. 3 (1953) | teen | 냉전 전쟁물·핵 공격 묘사 |
| 46 | 47c4a113-452a-4d29-929b-b7028cfdee98 | comic | The Hand of Fate #16 (1953) | adult | Pre-Code 호러(고어) |
| 47 | 923f3b76-d456-48ef-b88d-c3266495bb65 | comic | Web of Mystery 07 | adult | Pre-Code 호러(고어) |
| 48 | b7470d50-dc57-4861-b0a5-ccabebb442ba | comic | Super Mystery Comics v01n04 | teen | 1940년대 탐정·모험물 |
| 49 | f3e601ee-139b-41a4-829f-b1f9db4e96c3 | comic | Super Mystery Comics v02n04 | teen | 1940년대 탐정·모험물 |
| 50 | 05ba35ee-b0ce-4ccd-90a5-f489b33dadeb | comic | Beyond 029 | adult | Pre-Code 호러(고어) |

**집계**: kids 4 · all 17 · teen 22 · adult 7 · 미판정 0.
도서 kids 4 · all 3 · teen 13 / 글 all 14 · teen 5 · adult 1 / 만화 teen 4 · adult 6.

**표본에서 본 것**
- 발행 만화 표본 10건이 전부 호러·전쟁이다 — 어린이 구간에 보일 만화가 사실상 없다. 만화 판정은 대사 텍스트를 읽고 회차별로 확정해야 한다(시리즈 기본값은 초안).
- 도서는 설명 컬럼이 없어 작품 지식에 기대 판정했다. 잘 알려지지 않은 작품이 드레인에 오면 본문 첫 장을 함께 내보내도록 export 를 늘리는 것이 다음 개선점이다.
- 글은 과학·우주 보도가 다수라 `all` 이 많다. 성·생식 주제는 과학적이어도 `teen`, 전문 성 건강 연구는 `adult`.
