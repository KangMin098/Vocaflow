# 교재 브랜드 포트폴리오 v2 — 미취학부터, 한국 학습자 실제 수준 기준 (2026-12-05)

> v1(같은 날 오전안)을 **대체한다.** v1 은 옛 학령 라벨(V3=중1-2 · V5=고1 …)에 브랜드를 묶었다. 사용자 지시 「한국 학생 수준에 맞게(상향 평준화) · 미취학부터」에 따라, 수준 기준을 `vocaflow_levels` 의 **`kr_reality_line`(기본 경로) · `kr_advanced_line`(영어유치원·선행 경로)** 로 바꿨다.
> 실행 지시는 `WORKORDER.md`, 기계가 읽는 정의는 `portfolio.json`(version 2)이다. 재고는 2026-12-05 `textbook_shelf_inventory()` 실측.

## 1. 수준 기준 — 같은 책, 두 경로

| 수준 | 기본 경로 | 선행 경로(영어유치원) | 시험 요구선 | 옛 라벨(v1 이 쓴 것) |
|---|---|---|---|---|
| V1 | 7세~초1 | 6세 | — | 초등 저학년 |
| V2 | 초2~3 | 7세 | — | 초등 고학년 |
| V3 | 초4~5 | 초1~2 | 지문 낱말의 81~85% | 중학 1-2학년 |
| V4 | 초6~중1 | 초3~4 | 87~90% | 중학 3학년 |
| V5 | 중2~3 | 초5~6 | 92~94% | 고1 |
| V6 | 고1 | 초6~중1 | 95~97% — 읽히는 칸 | 고2 |
| V7 | 고2~3 | 중2~3 | 98%+ — 편한 칸 | 고3 / 수능 상위 |
| V8 | 고3 상위 | 고1 | 98.6~99.3% | 대학생 |

v1 과 달라진 것 세 가지.

1. **학교급마다 한두 칸씩 올렸다.** 초등 브랜드는 V1~V4 가 본선이고 V5~V6 까지 잇는다(v1 은 V1~V2 에서 끝났다). 중등은 V4~V7, 고등은 V6~V8, 수능은 V7~V8.
2. **구간에 상한을 두지 않았다.** 시리즈가 학교급의 기본 범위를 넘어 위로 이어진다 — 초5~6 선행 학습자는 같은 `Kite Grammar` 의 5·6권(V5·V6)으로 간다. 브랜드를 갈아타지 않는다.
3. **권마다 「기본 경로 대상 · 선행 경로 대상」을 함께 찍는다.** 같은 V3 권이 초4~5 에게는 제 학년 책이고 영어유치원 경로 초1~2 에게도 제 책이다. 표지에 학년 하나만 찍으면 둘 중 하나를 잃는다.

덕분에 v1 의 한계 「한 학령에 한 권」이 크게 풀렸다 — 시리즈가 수준을 따라 길어져 **39권 → 76권**이 됐다(초등 문법 6권 · 초등 리딩 5권).

## 2. 포트폴리오 — 15 브랜드 · 28 시리즈 · 76 권

| 구간 | 브랜드 | 약속 | 시리즈(권 수) |
|---|---|---|---|
| 미취학 | **Dot** | 소리와 철자 | Phonics(1) · Spelling(2) |
| 미취학 | **Sprout** | 첫 낱말 | Words(2) |
| 미취학 | **Nest** | 첫 문장 | Sentence(2) |
| 초등 | **Pebble** | 낱말에서 글로 | Reading(5) · Bridge(1) |
| 초등 | **Kite** | 문법과 문장 쓰기 | Grammar(6) · Writing(3) |
| 초등 | **Acorn** | 초등 어휘 | Voca(5) · Voca Recall(3) |
| 중등 | **Compass** | 독해와 수능 유형 선행 | Reading(3) · Prep(3) |
| 중등 | **Keystone** | 내신 문법과 서술형 | Grammar(3) · Writing(3) |
| 중등 | **Anchor** | 중등 어휘 | Voca(4) · Voca Recall(3) |
| 고등 | **Summit** | 학평 유형 독해와 논리 | Reading(2) · Logic(3) |
| 고등 | **Axis** | 구문과 어법 | Syntax(3) · Grammar(3) |
| 고등 | **Prime** | 고등 어휘 | Voca(3) · Voca Recall(3) |
| 수능 | **Apex** | 수능 유형 정복 | Reading(1) · Logic(2) |
| 수능 | **Zenith** | 수능 어법·어휘 | Grammar(2) · Voca(2) |
| 수능 | **Sprint** | 매일 실전 | Mini(1) · Peak(2) |

이름은 전부 새로 지었다(시중 상표·가칭 「Vocaflow」와 무관). 상표 등록 여부는 확인하지 않았다. 시중 조사와 출처는 4·5절.
아래 표의 「문항(해설)」은 그 권이 선언한 유형의 재고 합이고 **76권 전부 한 권 몫(60문항)을 넘는다.** 「+ 생성형」은 DB 에 저장되지 않는 사전 함수 유형(`rhyme`·`word_meaning`·`spell_blank`)이 더 있다는 뜻이다(`Dot Phonics` 는 생성형만 쓴다 — `elementary.ts` 로 재야 한다).

### 미취학 · **Dot**(닷) — 소리와 철자 — 파닉스에서 첫 철자까지

수준 범위: V1 (영어유치원 경로 V2) · 참고한 시중 자리: 기적의 파닉스(길벗스쿨) · Smart Phonics(이퓨쳐) · Phonics Monster(에이리스트)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Dot Phonics (`dot-phonics`) | 1 | V1 | 7세~초1 | 6세 | rhyme, spell_blank, word_meaning | 0 (0) + 생성형 |
| Dot Spelling (`dot-spelling`) | 1 | V1 | 7세~초1 | 6세 | spell_blank, blank_word | 74 (74) + 생성형 |
| Dot Spelling (`dot-spelling`) | 2 | V2 | 초2~3 | 7세 | spell_blank, blank_word | 513 (513) + 생성형 |

### 미취학 · **Sprout**(스프라우트) — 첫 낱말 — 뜻과 쓰임

수준 범위: V1 (영어유치원 경로 V2) · 참고한 시중 자리: 능률VOCA 초등 기본(NE능률) · Bricks Vocabulary(브릭스)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Sprout Words (`sprout-words`) | 1 | V1 | 7세~초1 | 6세 | word_meaning, vocab_choice, unit_vocab | 112 (112) + 생성형 |
| Sprout Words (`sprout-words`) | 2 | V2 | 초2~3 | 7세 | word_meaning, vocab_choice, unit_vocab | 647 (647) + 생성형 |

### 미취학 · **Nest**(네스트) — 첫 문장 — 낱말을 이어 문장으로

수준 범위: V1 (영어유치원 경로 V2) · 참고한 시중 자리: 초등 천일문(쎄듀) · 초등영어 된다 시리즈(NE능률)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Nest Sentence (`nest-sentence`) | 1 | V1 | 7세~초1 | 6세 | word_order, grammar_choice | 101 (101) |
| Nest Sentence (`nest-sentence`) | 2 | V2 | 초2~3 | 7세 | word_order, grammar_choice | 385 (385) |

### 초등 · **Pebble**(페블) — 낱말에서 글로 — 초등 리딩

수준 범위: V1~V4 (선행 V5~V6) · 참고한 시중 자리: Bricks Reading(브릭스) · 리딩튜터 Starter(NE능률) · 달곰한 Literacy Reading(NE능률)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Pebble Reading (`pebble-reading`) | 1 | V2 | 초2~3 | 7세 | title, topic, blank, irrelevant | 310 (310) |
| Pebble Reading (`pebble-reading`) | 2 | V3 | 초4~5 | 초1~2 | title, topic, blank, content_match, main_point, claim, purpose, summary, implication, irrelevant | 383 (383) |
| Pebble Reading (`pebble-reading`) | 3 | V4 | 초6~중1 | 초3~4 | title, topic, blank, main_point, mood, long_reference, irrelevant | 634 (634) |
| Pebble Reading (`pebble-reading`) | 4 | V5 | 중2~3 | 초5~6 | title, topic, blank, content_match, main_point, claim, purpose, mood, summary, implication, long_reference, irrelevant | 3,694 (3,694) |
| Pebble Reading (`pebble-reading`) | 5 | V6 | 고1 | 초6~중1 | title, topic, blank, content_match, main_point, claim, purpose, mood, summary, implication, long_reference, irrelevant | 6,726 (6,726) |
| Pebble Bridge (`pebble-bridge`) | 1 | V4 | 초6~중1 | 초3~4 | title, topic, blank, unit_vocab, unit_grammar, word_order | 4,934 (4,934) |

### 초등 · **Kite**(카이트) — 규칙을 알고 문장을 쓴다 — 초등 문법·쓰기

수준 범위: V1~V4 (선행 V5~V6) · 참고한 시중 자리: 초등 Grammar Inside 1~6(NE능률) · Bricks ELT Grammar(브릭스)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Kite Grammar (`kite-grammar`) | 1 | V1 | 7세~초1 | 6세 | grammar_choice, unit_grammar, grammar_fix | 139 (139) |
| Kite Grammar (`kite-grammar`) | 2 | V2 | 초2~3 | 7세 | grammar_choice, unit_grammar, grammar_fix | 876 (876) |
| Kite Grammar (`kite-grammar`) | 3 | V3 | 초4~5 | 초1~2 | grammar_choice, unit_grammar, grammar_fix | 940 (940) |
| Kite Grammar (`kite-grammar`) | 4 | V4 | 초6~중1 | 초3~4 | grammar_choice, unit_grammar, grammar_fix | 3,947 (3,947) |
| Kite Grammar (`kite-grammar`) | 5 | V5 | 중2~3 | 초5~6 | grammar_choice, unit_grammar, grammar_fix | 35,340 (34,656) |
| Kite Grammar (`kite-grammar`) | 6 | V6 | 고1 | 초6~중1 | grammar_choice, unit_grammar, grammar_fix | 62,872 (62,872) |
| Kite Writing (`kite-writing`) | 1 | V2 | 초2~3 | 7세 | word_order, blank_word, grammar_fix | 1,215 (1,215) |
| Kite Writing (`kite-writing`) | 2 | V3 | 초4~5 | 초1~2 | word_order, blank_word, grammar_fix | 1,413 (1,413) |
| Kite Writing (`kite-writing`) | 3 | V4 | 초6~중1 | 초3~4 | word_order, blank_word, grammar_fix | 8,282 (8,282) |

### 초등 · **Acorn**(에이콘) — 낱말을 쌓는다 — 초등 어휘

수준 범위: V1~V4 (선행 V5~V6) · 참고한 시중 자리: 능률VOCA 초등 필수(NE능률) · Bricks Vocabulary(브릭스) · 워드마스터 초등(이투스북)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Acorn Voca (`acorn-voca`) | 1 | V2 | 초2~3 | 7세 | vocab_choice, unit_vocab | 647 (647) |
| Acorn Voca (`acorn-voca`) | 2 | V3 | 초4~5 | 초1~2 | vocab_choice, unit_vocab | 657 (657) |
| Acorn Voca (`acorn-voca`) | 3 | V4 | 초6~중1 | 초3~4 | vocab_choice, unit_vocab | 3,423 (3,423) |
| Acorn Voca (`acorn-voca`) | 4 | V5 | 중2~3 | 초5~6 | vocab_choice, unit_vocab | 36,750 (33,632) |
| Acorn Voca (`acorn-voca`) | 5 | V6 | 고1 | 초6~중1 | vocab_choice, unit_vocab | 55,750 (55,750) |
| Acorn Voca Recall (`acorn-voca-recall`) | 1 | V2 | 초2~3 | 7세 | blank_word | 513 (513) |
| Acorn Voca Recall (`acorn-voca-recall`) | 2 | V3 | 초4~5 | 초1~2 | blank_word | 552 (552) |
| Acorn Voca Recall (`acorn-voca-recall`) | 3 | V4 | 초6~중1 | 초3~4 | blank_word | 4,358 (4,358) |

### 중등 · **Compass**(컴퍼스) — 글의 방향을 읽는다 — 중등 독해와 수능 유형 선행

수준 범위: V4~V5 (선행 V6~V7) · 참고한 시중 자리: 리딩튜터 Junior(NE능률) · 1316 Reading(NE능률) · 미리 수능 영어(쎄듀) · 첫단추(쎄듀)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Compass Reading (`compass-reading`) | 1 | V4 | 초6~중1 | 초3~4 | title, topic, blank, main_point, mood, long_reference, irrelevant | 634 (634) |
| Compass Reading (`compass-reading`) | 2 | V5 | 중2~3 | 초5~6 | title, topic, blank, content_match, main_point, claim, purpose, mood, summary, implication, long_reference, irrelevant | 3,694 (3,694) |
| Compass Reading (`compass-reading`) | 3 | V6 | 고1 | 초6~중1 | title, topic, blank, content_match, main_point, claim, purpose, mood, summary, implication, long_reference, irrelevant | 6,726 (6,726) |
| Compass Prep (`compass-prep`) | 1 | V5 | 중2~3 | 초5~6 | order, insert, irrelevant, blank, summary, implication | 14,068 (14,068) |
| Compass Prep (`compass-prep`) | 2 | V6 | 고1 | 초6~중1 | order, insert, irrelevant, blank, summary, implication | 163,248 (163,202) |
| Compass Prep (`compass-prep`) | 3 | V7 | 고2~3 | 중2~3 | order, insert, irrelevant, blank, summary | 46,991 (46,975) |

### 중등 · **Keystone**(키스톤) — 내신의 쐐기돌 — 중등 문법과 서술형

수준 범위: V4~V5 (선행 V6~V7) · 참고한 시중 자리: Grammar Inside(NE능률, 2026 개정) · Grammar Zone 중등(NE능률) · 천일문 중등 GRAMMAR / WRITING(쎄듀) · 마더텅 중학영문법 3800제

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Keystone Grammar (`keystone-grammar`) | 1 | V4 | 초6~중1 | 초3~4 | grammar_choice, unit_grammar, grammar_fix | 3,947 (3,947) |
| Keystone Grammar (`keystone-grammar`) | 2 | V5 | 중2~3 | 초5~6 | grammar_choice, unit_grammar, grammar_fix | 35,340 (34,656) |
| Keystone Grammar (`keystone-grammar`) | 3 | V6 | 고1 | 초6~중1 | grammar_choice, unit_grammar, grammar_fix | 62,872 (62,872) |
| Keystone Writing (`keystone-writing`) | 1 | V4 | 초6~중1 | 초3~4 | word_order, blank_word, grammar_fix | 8,282 (8,282) |
| Keystone Writing (`keystone-writing`) | 2 | V5 | 중2~3 | 초5~6 | word_order, blank_word, grammar_fix | 78,053 (78,053) |
| Keystone Writing (`keystone-writing`) | 3 | V6 | 고1 | 초6~중1 | word_order, blank_word, grammar_fix | 131,434 (131,434) |

### 중등 · **Anchor**(앵커) — 낱말을 붙들어 맨다 — 중등 어휘

수준 범위: V4~V5 (선행 V6~V7) · 참고한 시중 자리: 능률VOCA 중등(NE능률, 2025 개정) · 어휘끝 중학(쎄듀, 2025 개정) · 워드마스터 중등(이투스북)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Anchor Voca (`anchor-voca`) | 1 | V4 | 초6~중1 | 초3~4 | vocab_choice, unit_vocab | 3,423 (3,423) |
| Anchor Voca (`anchor-voca`) | 2 | V5 | 중2~3 | 초5~6 | vocab_choice, unit_vocab | 36,750 (33,632) |
| Anchor Voca (`anchor-voca`) | 3 | V6 | 고1 | 초6~중1 | vocab_choice, unit_vocab | 55,750 (55,750) |
| Anchor Voca (`anchor-voca`) | 4 | V7 | 고2~3 | 중2~3 | vocab_choice, unit_vocab | 75,772 (75,772) |
| Anchor Voca Recall (`anchor-voca-recall`) | 1 | V4 | 초6~중1 | 초3~4 | blank_word | 4,358 (4,358) |
| Anchor Voca Recall (`anchor-voca-recall`) | 2 | V5 | 중2~3 | 초5~6 | blank_word | 44,242 (44,242) |
| Anchor Voca Recall (`anchor-voca-recall`) | 3 | V6 | 고1 | 초6~중1 | blank_word | 72,437 (72,437) |

### 고등 · **Summit**(서밋) — 학평 지문을 오른다 — 고등 유형 독해와 논리 흐름

수준 범위: V6~V7 (최상위 V8) · 참고한 시중 자리: 리딩튜터(NE능률) · 빠른독해 바른독해(NE능률) · 올림포스(EBS) · 첫단추 독해유형/독해실전(쎄듀)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Summit Reading (`summit-reading`) | 1 | V6 | 고1 | 초6~중1 | title, topic, blank, content_match, main_point, claim, purpose, mood, summary, implication, long_reference | 1,362 (1,362) |
| Summit Reading (`summit-reading`) | 2 | V7 | 고2~3 | 중2~3 | title, topic, blank, content_match, main_point, claim, purpose, summary | 337 (337) |
| Summit Logic (`summit-logic`) | 1 | V6 | 고1 | 초6~중1 | order, insert, irrelevant | 162,616 (162,570) |
| Summit Logic (`summit-logic`) | 2 | V7 | 고2~3 | 중2~3 | order, insert, irrelevant | 46,905 (46,889) |
| Summit Logic (`summit-logic`) | 3 | V8 | 고3 상위 | 고1 | order, insert, irrelevant | 542 (542) |

### 고등 · **Axis**(액시스) — 문장의 축을 세운다 — 고등 구문과 어법

수준 범위: V6~V7 (최상위 V8) · 참고한 시중 자리: 천일문 입문/기본(쎄듀) · 천일문 고등 GRAMMAR(쎄듀) · Grammar Zone(NE능률) · RANK 77(쎄듀)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Axis Syntax (`axis-syntax`) | 1 | V6 | 고1 | 초6~중1 | word_order, grammar_fix | 58,997 (58,997) |
| Axis Syntax (`axis-syntax`) | 2 | V7 | 고2~3 | 중2~3 | word_order, grammar_fix | 74,592 (74,592) |
| Axis Syntax (`axis-syntax`) | 3 | V8 | 고3 상위 | 고1 | word_order, grammar_fix | 136 (136) |
| Axis Grammar (`axis-grammar`) | 1 | V6 | 고1 | 초6~중1 | grammar_choice, unit_grammar | 18,019 (18,019) |
| Axis Grammar (`axis-grammar`) | 2 | V7 | 고2~3 | 중2~3 | grammar_choice, unit_grammar | 15,442 (15,442) |
| Axis Grammar (`axis-grammar`) | 3 | V8 | 고3 상위 | 고1 | grammar_choice, unit_grammar | 79 (79) |

### 고등 · **Prime**(프라임) — 학평·내신 어휘의 기본기 — 고등 어휘

수준 범위: V6~V7 (최상위 V8) · 참고한 시중 자리: 어휘끝 고교기본(쎄듀, 2026 개정) · 능률VOCA 고교필수(NE능률) · 워드마스터 고등 Basic(이투스북)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Prime Voca (`prime-voca`) | 1 | V6 | 고1 | 초6~중1 | vocab_choice, unit_vocab | 55,750 (55,750) |
| Prime Voca (`prime-voca`) | 2 | V7 | 고2~3 | 중2~3 | vocab_choice, unit_vocab | 75,772 (75,772) |
| Prime Voca (`prime-voca`) | 3 | V8 | 고3 상위 | 고1 | vocab_choice, unit_vocab | 181 (181) |
| Prime Voca Recall (`prime-voca-recall`) | 1 | V6 | 고1 | 초6~중1 | blank_word | 72,437 (72,437) |
| Prime Voca Recall (`prime-voca-recall`) | 2 | V7 | 고2~3 | 중2~3 | blank_word | 92,287 (92,287) |
| Prime Voca Recall (`prime-voca-recall`) | 3 | V8 | 고3 상위 | 고1 | blank_word | 117 (117) |

### 수능 · **Apex**(에이펙스) — 수능 유형 정복 — 유형 독해와 간접쓰기

수준 범위: V7 (1등급 V8) · 참고한 시중 자리: 자이스토리 영어 독해(수경출판사) · 수능특강 영어(EBS) · 수능 SYNC 기본/실전(NE능률) · 마더텅 수능기출문제집

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Apex Reading (`apex-reading`) | 1 | V7 | 고2~3 | 중2~3 | title, topic, blank, content_match, main_point, claim, purpose, summary | 337 (337) |
| Apex Logic (`apex-logic`) | 1 | V7 | 고2~3 | 중2~3 | order, insert, irrelevant | 46,905 (46,889) |
| Apex Logic (`apex-logic`) | 2 | V8 | 고3 상위 | 고1 | order, insert, irrelevant | 542 (542) |

### 수능 · **Zenith**(제니스) — 수능 어법·어휘의 끝

수준 범위: V7 (1등급 V8) · 참고한 시중 자리: 어법끝(쎄듀) · 어휘끝 수능(쎄듀, 2026 개정) · 워드마스터 수능 2000(이투스북)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Zenith Grammar (`zenith-grammar`) | 1 | V7 | 고2~3 | 중2~3 | grammar_choice, unit_grammar, grammar_fix | 71,438 (71,438) |
| Zenith Grammar (`zenith-grammar`) | 2 | V8 | 고3 상위 | 고1 | grammar_choice, unit_grammar, grammar_fix | 181 (181) |
| Zenith Voca (`zenith-voca`) | 1 | V7 | 고2~3 | 중2~3 | vocab_choice, unit_vocab, blank_word | 168,059 (168,059) |
| Zenith Voca (`zenith-voca`) | 2 | V8 | 고3 상위 | 고1 | vocab_choice, unit_vocab, blank_word | 298 (298) |

### 수능 · **Sprint**(스프린트) — 매일 실전 — 미니 모의와 고난도

수준 범위: V7 (1등급 V8) · 참고한 시중 자리: 수능 SYNC MINI(NE능률) · 마더텅 20분 미니모의고사 · 자이스토리 고난도 영어 독해(수경출판사) · 수능완성(EBS)

| 시리즈 (id) | 권 | 수준 | 기본 경로 대상 | 선행 경로 대상 | 유형 | 문항(해설) |
|---|---|---|---|---|---|---|
| Sprint Mini (`sprint-mini`) | 1 | V7 | 고2~3 | 중2~3 | title, topic, blank, content_match, main_point, claim, purpose, summary, order, insert, irrelevant, vocab_choice, grammar_fix, word_order, grammar_choice, blank_word | 242,477 (242,461) |
| Sprint Peak (`sprint-peak`) | 1 | V7 | 고2~3 | 중2~3 | blank, order, insert, summary | 39,947 (39,931) |
| Sprint Peak (`sprint-peak`) | 2 | V8 | 고3 상위 | 고1 | order, insert | 512 (512) |

## 3. 모자란 자리 (지어내지 않고 적는다)

- **미취학의 맨 아래(V0 · 5~6세)는 재료가 없다.** 사전 V0 낱말이 0개이고 저장 문항도 없다. 미취학 세 브랜드는 V1(7세 · 선행 6세)에서 시작한다. 알파벳·소리 듣기·그림 낱말 같은 **V0 전용 유형을 새로 만들어야** 5~6세 책이 선다. 미취학 브랜드가 얇은(브랜드당 1~2 시리즈) 이유다.
- **미취학에 「지문 읽기」가 없다.** V1 은 지문이 없는 칸이다(낱말·문장 단위). 그림책·읽어 주기는 교재가 아니라 도서 서가(「함께 읽기」 칸)가 맡는다.
- **V8(고3 상위)은 독해 유형이 0이다.** 순서·삽입(512)·어휘(298)·어법(181)만 있어 `Summit Reading`·`Apex Reading` 은 V7 에서 끝난다. 1등급용 유형 독해는 집필이 먼저다.
- **V7 유형 독해가 얇다**(337문항). `Apex Reading`·`Summit Reading` 7단·`Sprint Mini` 가 같은 풀을 쓴다.
- **V8 권은 한 권 몫을 간신히 넘는 것이 있다**(`Axis Grammar` 79 · `Prime Voca Recall` 117).
- **듣기 브랜드는 없다**(저장 유형에 듣기 0종). 미취학·초등에서 특히 큰 빈칸이다.
- **같은 재고를 여러 시리즈가 쓴다.** 예) V6 어휘 풀을 `Acorn Voca` 5권 · `Anchor Voca` 3권 · `Prime Voca` 1권이 함께 쓴다. 수준은 같아도 대상 나이가 다르므로(초6 선행 vs 고1) **소재·지문 주제는 달라야 맞다** — 지금 조판은 그것을 가르지 않는다. 다음 설계 대상이다.
- 내신은 여전히 시리즈로 세우지 않는다(`SCHOOL_SERIES_BLOCKED`).

## 4. 시중이 브랜드를 짜는 방식 (조사 요약)

| 구간 | 시장이 가르는 축 | 대표 사례 |
|---|---|---|
| 미취학·초등 | 영역별 입문(파닉스/리딩/문법/어휘/쓰기), Level 1~6 으로 길게. 원서형 ELT 가 섞인다 | Smart Phonics · Hand in Hand Starter~6(이퓨쳐) · Bricks Reading/Vocabulary/ELT Grammar(브릭스) · 초등 Grammar Inside 1~6 · 리딩튜터 Starter · 달곰한 Literacy · 능률VOCA 초등(NE능률) · 초등 천일문(쎄듀) |
| 중등 | 내신 문법이 축, 옆에 독해·어휘·서술형. 「수능 유형 미리」가 별도 라인 | Grammar Inside(2026 개정) · Grammar Zone · 리딩튜터 Junior · 능률VOCA 중등(NE능률) · 천일문 중등 GRAMMAR/WRITING · 어휘끝 중학 · 미리 수능 영어(쎄듀) · 중학영문법 3800제(마더텅) |
| 고등 | 영역별 기본서 — 독해 유형/구문/어법/어휘/서술형 | 리딩튜터 · 빠른독해 바른독해(NE능률) · 천일문 · 첫단추 · 어휘끝 고교기본 · RANK 77(쎄듀) · 올림포스(EBS) · 자이스토리 전국연합(수경) |
| 수능 | 쓰는 때와 난도 — 유형 기본 → 기출 → 고난도 → 미니/실전 모의 | 수능특강 · 수능완성(EBS) · 자이스토리 독해/고난도(수경) · 마더텅 수능기출 · 20분 미니모의고사 · 수능 SYNC 기본/실전/MINI(NE능률) · 어법끝 · 어휘끝 수능(쎄듀) |

## 5. 출처 (2026-12-05 확인)

- 수준 기준: 저장소 `docs/V_LEVEL_KR_BASELINES.md` · DB `vocaflow_levels`(kr_reality_line · kr_advanced_line · kr_exam_line)
- NE능률 https://www.neungyule.com/pages/ko/brand/ · https://m.nebooks.co.kr/pages/customer/notice/view.asp?c=1184
- 쎄듀 https://www.cedubook.com/ · EBS https://www.ebsi.co.kr/ · 수경출판사 https://www.book-sk.co.kr/ · 마더텅 https://www.toptutor.co.kr/
- 이퓨쳐 Hand in Hand 2nd Edition https://www.mt.co.kr/policy/2026/04/02/2026040210392293900 · 브릭스 판매 목록 https://www.wendybook.com/event/3539
- 워드마스터(이투스북)·기적의 파닉스(길벗스쿨)·Phonics Monster 는 이번에 공식 페이지를 다시 열지 않았다.
