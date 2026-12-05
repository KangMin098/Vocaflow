# kid_core 독립 목록 — 보충 판정 1~5 측정 (읽기 전용 · 2026-12-05)

> DB 쓰기 없음(SELECT·RPC `textfit_resolve_levels` 만). `dictionary_kid_core` 의 `picture_book_audit` 행은 순환이라 쓰지 않았다. 목록: [kid-core.candidates.json](./kid-core.candidates.json).

## 결론
| 점검 | 기준 | 결과 | 판정 |
|---|---|---|---|
| 1 독립 근거 | 재는 책에서 뽑지 않음 | Dolch(공공 도메인) 303어 + 7쪽 분산 빈도 152어 → 합 371어 | 통과 |
| 2 7:3 분리 | 3쪽+4권으로만 보고 | 3쪽 7권 + 지정 4권 | 통과 |
| 3 두 층 | 0~2 | 0층 289 · 1층 23 · 2층 59 | 통과 |
| 4a 시험 요구선 | 0.3%p 이하 | V6 최대 +0.01%p, V7 +0.01%p (읽히는 칸·편한 칸 전부 불변) | **통과** |
| 4b 일반 문학 30권 | 한 칸 이하 | 30권 모두 0칸 이동 | **통과** |
| 5 상식 점검 | 아래 표 | 그림책 7권 V7~V9 그대로(기대 V1~V3) | **실패** |
| 효과 | 그림책 칸이 내려가는가 | 3쪽 7권·지정 4권 **모두 0칸 이동** | 효과 없음 |

**판정**: 목록은 어른 글을 흔들지 않지만(줄일 필요 없음) 그림책 칸도 전혀 못 움직인다. 이 목록만으로는 재계산(⑨-4)의 근거가 되지 못한다 — 쓰기 조건(판정 「읽히는 칸 다시 계산」 ②)의 5번 점검을 통과하지 못했다.

## 1. 목록 (근거 · 건수)
- (a) **Dolch 기초 낱말** — 220 service words + 95 nouns(공공 도메인). 굴절형은 표제어로(going→go, ate→eat, ran→run, came→come, went→go, said→say, found→find, made→make, children→child, men→man, feet→foot), don't · Christmas · Santa Claus 제외 → 고유 303어. 사전(`v_level` 있음)에 없는 14어(대명사 their·your·him·us·my·her·our·me·its·these·his·them·those 와 got)는 빠짐 → 289어.
- (b) **분산 빈도** — 그림책 말뭉치 = `library_books.source in (storyweaver, book_dash)` 25권 중 지정 3권(Tinku·Akku·Leela)을 뺀 22권. `md5(id)` 순 앞 15권 = 만드는 쪽, 뒤 7권 = 재는 쪽. 15권 중 2권 이상(≥10%)에 나오는 표제어 152어(사전 조인 · 고유명사는 사전에 없어 자연 제외).
- 층: 0 = Dolch(≈300) · 1 = 분산만, 3권 이상(≥20%) · 2 = 분산만, 2권. 사전 `v_level` 은 그대로, 커버리지용 칸 = min(v_level, 층).
- 실제로 커버리지를 바꾸는 낱말(v_level > max(층,1)) **76어**(0층 55 · 1층 8 · 2층 13). 나머지는 이미 V1 이라 칸 1부터 세는 자에서 변화 없음(0층 낱말도 g=1 에서 셈).

## 2. 재는 쪽 + 지정 4권 — 읽히는 칸 전후
| 묶음 | 책 | 토큰 | 전 | 후 | V1 % 전→후 | V3 % 전→후 |
|---|---|---|---|---|---|---|
| 3쪽 | Ammachi's Amazing Machines | 54 | V7 | V7 | 51.9→51.9 | 64.8→66.7 |
| 3쪽 | Get Down, Rocky! | 64 | V9 | V9 | 42.2→45.3 | 57.8→62.5 |
| 3쪽 | Let's have an inside day! | 44 | V7 | V7 | 70.5→72.7 | 75.0→77.3 |
| 3쪽 | Lost and Found | 52 | V9 | V9 | 53.8→65.4 | 73.1→78.8 |
| 3쪽 | The Case of the Missing Water | 414 | V7 | V7 | 55.6→58.7 | 73.7→74.4 |
| 3쪽 | The Night the Moon Went Missing | 337 | V9 | V9 | 51.9→54.6 | 72.1→72.4 |
| 3쪽 | When Will Amma Be Back? | 153 | V8 | V8 | 68.0→68.6 | 76.5→76.5 |
| 지정 | Angry Akku | 177 | V6 | V6 | 69.5→74.6 | 80.8→81.9 |
| 지정 | Goodnight, Tinku! | 167 | V6 | V6 | 62.3→67.7 | 83.2→84.4 |
| 지정 | Leela Learns to Ride! | 25 | V6 | V6 | 64.0→68.0 | 84.0→84.0 |
| 지정 | Winnie-the-Pooh | 6,258 | V6 | V6 | 63.8→68.3 | 81.6→82.7 |

왜 안 움직이나(실측): 95% 를 막는 것은 책마다 다른 구체 명사·의성어다 — tick V8×18(Amma) · tank V5×17·tanker V9×3·goatherd V9×3(Missing Water) · plankton V10×7·squid V9×9·glow V9×10(Moon) · hen V9·rooster V8·bleat V9(Rocky) · frock V10·cot V9·dangle V9(Lost) · bat V6×3·firefly V8×2·tummy V8(Tinku) · buttermilk V10×2·crayon V9(Akku). 여러 책에 퍼지지 않으니 분산 빈도로 잡히지 않고 Dolch 에도 없다. 책이 25~418 토큰이라 낱말 하나가 1~5%p 다.

## 3. 어른 글 점검 (규칙 4)
### 3a. 시험 요구선 (자 A · 찾은 낱말 분모, `csat_items.passage` 3,714편 — `docs/V_LEVEL_KR_BASELINES.md` 표 1 과 같은 자, 전 값 재현 ±0.1)
| 시험 | 토큰 | V5 전→후 | V6 전→후 | V7 전→후 | 95% 칸 | 98% 칸 | 칸별 최대 변화 |
|---|---|---|---|---|---|---|---|
| 학평 고1 | 144,682 | 94.38→94.39 | **97.19→97.19** | 98.51→98.52 | V6→V6 | V7→V7 | V1 +1.48 |
| 학평 고2 | 158,140 | 92.94→92.94 | 96.07→96.08 | 97.91→97.92 | V6→V6 | V8→V8 | V1 +1.55 |
| 학평 고3 | 161,216 | 91.75→91.75 | 95.36→95.36 | 97.30→97.30 | V6→V6 | V8→V8 | V1 +1.65 |
| 모평 고3 | 71,168 | 92.16→92.17 | 95.69→95.70 | 97.42→97.43 | V6→V6 | V8→V8 | V1 +1.64 |
| 수능 | 64,245 | 92.60→92.60 | 96.09→96.09 | 98.05→98.05 | V6→V6 | V7→V7 | V1 +1.55 |

요구선(V6·V7) 변화 ≤0.01%p → **통과**. 변화는 V1~V3 에 몰린다(V1 +1.5~1.7 · V2 +0.3 · V3 +0.15) — as(V2)·may·upon(V5) 등 Dolch 의 기능어성 낱말 때문. 요구선에는 무관하나 낮은 칸 비교에 쓰면 알아 둘 것. 재현: 표면형 → `textfit_resolve_levels` headword → 층 대조(스크립트는 세션 임시 폴더, 저장소 밖).

### 3b. 일반 문학 30권 (`standard_ebooks` · published · Winnie 제외 · `md5(id)` 순 30권)
30권 모두 전후 같은 칸: V8 3권(Green Meadow Stories · The Magic City · The Princess and the Goblin) · V9 22권 · V10 5권(Antony and Cleopatra · King Lear · Poetry · Richard III · The Prince and the Pauper). V1 커버리지는 +1.4~4.3%p, V3 은 +0.1~1.0%p. **최대 이동 0칸 → 통과.**

## 4. 상식 점검표 (규칙 5 · 보정 후)
| 기대 | 책 | 보정 후 | 성립 | 이유 |
|---|---|---|---|---|
| 한 줄 그림책 V0~V1 | 재는 쪽에 해당 책 없음(한 줄짜리는 The Race 21토큰 V3 · The Mango Tree V4 — 둘 다 만드는 쪽이라 보고 제외) | — | 판정 불가 | 자가 g=1 부터라 V0 은 원리상 안 나옴 |
| 짧은 이야기 그림책 V1~V3 | 재는 쪽 7권 | V7~V9 | ✗ (7/7) | 책마다 다른 구체 명사·의성어(위 2절)가 V5~V11 에 찍혀 있음 |
| 짧은 이야기 그림책 V1~V3 | Tinku · Akku · Leela | V6 | ✗ (3/3) | firefly·tummy·bat / buttermilk·crayon·sip / thud·pedal(25토큰에서 한 낱말 = 4%p) |
| 《Winnie-the-Pooh》 V4~V6 | Winnie-the-Pooh | V6 | ✓ | |
| 챕터북 V3~V5 | 해당 분류 표본 없음(참고: 성인 표본에 섞인 The Princess and the Goblin V8 · Ozma of Oz V9 · Green Meadow Stories V8) | — | 판정 불가 / 참고 값은 ✗ | 19세기 어휘(고전 문체)가 높은 칸 |

## 5. 다음에 필요한 것 (측정 근거만)
- 목록을 줄일 이유는 없다(어른 점검 통과). 늘려도 Dolch·분산 빈도 계열로는 그림책 꼬리(책 고유 명사)를 못 잡는다 — 2절의 막는 낱말은 3쪽 7권에서 2권 이상 겹치는 것이 적다(shout·jump·giggle·coconut·hug·seller·yell·glow 정도 — jump·giggle·hug 는 이미 목록에 있어 내려갔는데도 칸이 그대로였다).
- 그림책 칸을 바로 세우려면 (i) 습득 연령 목록처럼 구체 명사를 넓게 담은 독립 근거(라이선스 확인 필요 — 이 작업에서는 확인하지 않아 쓰지 않음)가 필요하거나 (ii) 짧은 글의 95% 판정 방식(토큰 수가 작을 때 낱말 하나의 무게) 자체를 따로 정해야 한다. 어느 쪽도 이 측정의 범위 밖 — 검수 세션 결정 사항.
- 그때까지 `readable_from_v` 재계산(⑨-4)은 이 목록으로는 진행 조건 미충족.
