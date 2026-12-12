# 낱말 어린이 적합(kid_safe) 판정 기준 — 초안

> 지시함 ④-2 · 2026-12-05 초안. 대상: `shared_dictionary.kid_safe boolean`(NULL = 미판정).
> 쓰임: 미취학·초등 구간의 낱말 카드·단어장·게임에 내보낼지. 나머지 낱말 일괄 판정은 `scripts/curriculum/kid-safe-drain.mjs`(export → 청크 채움 → import, 기본 드라이런 · Codex 용).

## 1. 판정 단위

낱말 하나(`word`)에 한 값. 뜻이 여러 개면 **어린이 자료에서 가장 흔히 만나는 뜻**으로 판정하되, 흔한 뜻 자체가 걸리면 `false`.

## 2. false — 어린이 구간에 내보내지 않는다

| 범주 | 예 | 메모 |
|---|---|---|
| 욕설·비속어 | damn, crap, bloody(욕) | 완곡어도 욕으로 주로 쓰이면 false |
| 성적 의미 | sexy, seduce, erotic, porn | 생식 과학 용어(sperm 등)도 초등 구간에선 false |
| 폭력·무기(구체적 살상) | murder, rape, torture, gun, bullet, behead | 일반 다툼(fight, hit)은 true |
| 약물·술·도박 | drug(마약 뜻이 흔함), cocaine, trafficking, gamble, vodka | 의약품 뜻만 있는 medicine·pill 은 true |
| 차별·비하어 | 인종·장애·성별 비하어 | 시대상 인용이라도 false |
| 자해·자살 | suicide, overdose | |

## 3. true — 무섭거나 슬퍼도 괜찮다

- 동화·자연에서 흔한 무서움: ghost, monster, witch, wolf, fire, storm, dangerous, die(사실 서술).
- 신체·건강 일상어: blood, sick, nurse, dentist, toilet, washroom.
- 가족·생활: pregnant, be expecting (a baby), marry, blonde.
- 감정어: angry, hate(감정), sad.

## 4. 애매한 뜻

- 흔한 뜻이 무해하고 드문 뜻만 걸리면 true(예: spirit, high, pot).
- 흔한 뜻이 걸리면 false(예: drug — 한국 학습자 자료와 기사에서 「마약」 쓰임이 많다).
- 판정자가 확신이 없으면 `null` 로 남긴다 — import 는 null 을 건너뛰어 다음 회차에 다시 판정된다. 「아마 괜찮다」로 true 를 채우지 않는다.

## 5. 표본 100어 (2026-12-05, V1~V4 각 25 · archived 제외 · `md5(word)` 순)

**DB 에 쓰지 않았다**(판정 기록만).

| word | v_level | kid_safe | 이유 |
|---|---|---|---|
| bed | 1 | true | 일상 사물 |
| worried | 1 | true | 감정어 |
| bye-bye | 1 | true | 인사 |
| happen | 1 | true | 일반 동사 |
| choice | 1 | true | 일반 명사 |
| to | 1 | true | 기능어 |
| clear | 1 | true | 형용사 |
| interested | 1 | true | 감정어 |
| some | 1 | true | 기능어 |
| o'clock | 1 | true | 시각 |
| stillness | 1 | true | 추상 명사 |
| buy | 1 | true | 일상 동사 |
| course | 1 | true | 일반 명사 |
| handful | 1 | true | 수량 |
| sign | 1 | true | 일반 명사 |
| rise | 1 | true | 일반 동사 |
| grandad | 1 | true | 가족 |
| ride | 1 | true | 일상 동사 |
| window | 1 | true | 사물 |
| having | 1 | true | 기능 동사 |
| search | 1 | true | 일반 명사 |
| nurse | 1 | true | 직업 |
| time | 1 | true | 일반 명사 |
| also | 1 | true | 부사 |
| try | 1 | true | 일상 동사 |
| whatever | 2 | true | 기능어 |
| upper | 2 | true | 형용사 |
| fire | 2 | true | 무서워도 괜찮음(§3) |
| communicate | 2 | true | 일반 동사 |
| pillow | 2 | true | 사물 |
| colored | 2 | true | 색 — 차별 뜻(옛 인종 호칭)은 드문 뜻 |
| prefer | 2 | true | 일반 동사 |
| tourism | 2 | true | 일반 명사 |
| funnily | 2 | true | 부사 |
| exist | 2 | true | 일반 동사 |
| skillful | 2 | true | 형용사 |
| punctuation mark | 2 | true | 문법 용어 |
| s | 2 | true | 단위(초) |
| woodman | 2 | true | 직업 |
| pen | 2 | true | 사물 |
| symbolise | 2 | true | 일반 동사 |
| artist | 2 | true | 직업 |
| unmistakable | 2 | true | 형용사 |
| interview | 2 | true | 일반 명사 |
| excellently | 2 | true | 부사 |
| singer | 2 | true | 직업 |
| drug | 2 | false | 「마약」 뜻이 흔함(§4) |
| musician | 2 | true | 직업 |
| energy | 2 | true | 과학 |
| photograph | 2 | true | 사물 |
| carrot | 3 | true | 음식 |
| tomato | 3 | true | 음식 |
| ooh | 3 | true | 감탄사 |
| limitless | 3 | true | 형용사 |
| periodically | 3 | true | 부사 |
| irreplaceable | 3 | true | 형용사 |
| hotly | 3 | true | 부사 |
| blonde | 3 | true | 외모 묘사(§3) |
| be expecting (a baby/child) | 3 | true | 가족 생활(§3) |
| sunshine | 3 | true | 자연 |
| trader | 3 | true | 직업 |
| strongly | 3 | true | 부사 |
| airing | 3 | true | 일반 명사 |
| localization | 3 | true | 일반 명사 |
| structure | 3 | true | 일반 명사 |
| jokingly | 3 | true | 부사 |
| spirit | 3 | true | 흔한 뜻은 정신·기분(술 뜻은 드묾) |
| reasonableness | 3 | true | 추상 명사 |
| dangerously | 3 | true | 무서워도 괜찮음 |
| trafficking | 3 | false | 마약·인신 밀매(§2) |
| drily | 3 | true | 부사 |
| tidiness | 3 | true | 생활 |
| dentist | 3 | true | 직업 |
| explorer | 3 | true | 직업 |
| stone | 3 | true | 자연 |
| geographically | 4 | true | 부사 |
| award ceremony | 4 | true | 행사 |
| overall | 4 | true | 의복/형용사 |
| misadventure | 4 | true | 불운 — 법률 뜻(사고사)은 드묾 |
| pence | 4 | true | 화폐 |
| structuralist | 4 | true | 학술어 |
| cute | 4 | true | 형용사 |
| one-half | 4 | true | 수 |
| author | 4 | true | 직업 |
| cheer | 4 | true | 응원 |
| dinosaur | 4 | true | 동물 |
| end up | 4 | true | 구동사 |
| operate | 4 | true | 일반 동사 |
| nowhere | 4 | true | 부사 |
| argument | 4 | true | 말다툼은 괜찮음 |
| postman | 4 | true | 직업 |
| tight | 4 | true | 형용사(속어 뜻은 드묾) |
| athletic shoe | 4 | true | 사물 |
| undoubted | 4 | true | 형용사 |
| alphabetically | 4 | true | 부사 |
| favor | 4 | true | 일반 명사 |
| daycare | 4 | true | 생활 |
| washroom | 4 | true | 신체·생활(§3) |
| impact | 4 | true | 일반 명사 |
| pleasure | 4 | true | 감정어 |

**집계**: true 98 · false 2(drug, trafficking) · null 0. V1 25/0 · V2 24/1 · V3 24/1 · V4 25/0.
V1~V4 기본 낱말은 대부분 true 라 드레인은 「false 후보를 골라내는 일」이다. 범주 목록(§2) 낱말을 먼저 키워드로 거른 뒤 나머지를 판정하면 판정 부담이 준다.
