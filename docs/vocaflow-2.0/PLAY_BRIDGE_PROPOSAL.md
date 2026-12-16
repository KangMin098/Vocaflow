# Play 다리(bridge) 기준 — 채택 (2026-12-16)

> 상태: **채택**(2026-12-16, 사용자 상시 지시 「권장안 자동 채택」 — §3 권고 ①②③ 적용, ④는 §5 계획만). 적용 결과는 §4.
> 아래 §1~§3 은 제안 당시 기록(손 분류 실측)이다. 근거 문서: `PLAY_STORYWEAVER_STEM_DESIGN.md` 「보완 (2026-12-16 실측 반영)」 낱말 · `PLAY_SCOPE_KR_DESIGN.md`.
> 채택 전 규칙(`premeet-split.ts` · `usage-draft.ts`): 가르치는 낱말 8개 밖의 **만나는 낱말 수(종류) / 본문 낱말 수(토큰) > 5%** 이면 다리 책 필요.
> (그 설계 문서는 아직 git 에 올라 있지 않아 이 제안을 따로 둔다.)

## 1. 실측 — 개발 발행 12권

자료: premeet 드라이런(12권 · 책마다 가르치는 낱말 ≤8, 만나는 낱말 4~184). 분류는 이 제안을 위해 손으로 나눈 것이다(기능어 목록 · 소리말/잘린 조각 · 이름 · 그림으로 보이는 낱말 · 나머지).

| 책 | 토큰 | 만남 | 지금 % | 기능어 | 조각·소리말 | 이름 | 그림 가능 | 그림 불가 | ①정리 후 % | ②그림 불가만 % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Cube Cat, Cone Cat | 113 | 46 | 40.7 | 8 | 14 | 0 | 20 | 4 | 21.2 | 3.5 |
| Sleepy Mr Sloth | 222 | 69 | 31.1 | 36 | 0 | 1 | 8 | 24 | 14.4 | 10.8 |
| Ammachi's Amazing Machines | 182 | 99 | 54.4 | 37 | 16 | 3 | 15 | 28 | 23.6 | 15.4 |
| How Do You Sleep? | 114 | 31 | 27.2 | 10 | 0 | 1 | 11 | 9 | 17.5 | 7.9 |
| How Many? | 105 | 24 | 22.9 | 4 | 1 | 0 | 7 | 12 | 18.1 | 11.4 |
| Angry Akku | 572 | 184 | 32.2 | 72 | 7 | 5 | 34 | 66 | 17.5 | 11.5 |
| How Do You Eat? | 172 | 73 | 42.4 | 21 | 1 | 1 | 23 | 27 | 29.1 | 15.7 |
| Gappu Can't Dance | 154 | 66 | 42.9 | 26 | 11 | 4 | 3 | 22 | 16.2 | 14.3 |
| Let's Count Legs | 36 | 4 | 11.1 | 2 | 0 | 0 | 2 | 0 | 5.6 | 0 |
| The Mango Tree | 73 | 27 | 37.0 | 17 | 0 | 0 | 4 | 6 | 13.7 | 8.2 |
| Hugs in the City | 160 | 64 | 40.0 | 25 | 1 | 7 | 11 | 20 | 19.4 | 12.5 |
| Can We Count Our Cats? | 128 | 16 | 12.5 | 8 | 0 | 1 | 4 | 3 | 5.5 | 2.3 |
| **합계** | | **703** | | **266** | **51** | **23** | **142** | **221** | | |

읽는 법:
- **5% 규칙이 뜻하는 것**: 이 책들의 길이(36~572토큰)에서 허용되는 만나는 낱말은 1~28개, 중간값 약 7개다. 실제는 중간값 50개 안팎 — 12권 모두 4~11배 넘는다. 5%는 「모르는 낱말이 20토큰에 하나」라는 혼자 읽기 기준(§8.3 95%)을 **종류 수**에 그대로 건 것이라, 첫 책들에서는 사실상 통과가 불가능하다.
- 만나는 낱말 703개 가운데 **38%(266)는 기능어**(in · to · was · said · my …), 7%(51)는 `gry`·`ing`·`h` 같은 토막과 `brrr`·`whooosh` 같은 소리말, 3%(23)는 이름이다. 셋 다 낱말 관문에서 따로 다뤄야지 「모르는 내용 낱말」로 세면 안 된다 — **집계 결함**에 가깝다.
- 남는 내용 낱말 363개 중 그림으로 보일 수 있는 것이 142(39%), 그림으로 안 되는 것(동사·형용사·추상)이 221(61%). 그림 불가 쪽에도 `hug/hugged/hugs`, `look/looks` 같은 굴절형이 섞여 있어 원형으로 묶으면 더 준다(세지 않았다).

## 2. 선택지와 12권 결과

| 안 | 내용 | 통과(≤기준) | 다리 필요 | 비고 |
|---|---|---|---|---|
| 0 지금 | 만남 종류/토큰 ≤5% | **0/12** | 12 | 열린 바다 S4: 2~3단계 10권 중 다리 없는 책 0 |
| 0' 기준만 완화 | 같은 셈 ≤15% · ≤20% | 2/12 · 2/12 | 10 | 숫자만 올려서는 안 풀린다 |
| ① 정리 후 셈 | 기능어·조각·소리말·이름 제외 | ≤5%: 0 · ≤10%: 2 · ≤15%: 4 · ≤20%: 9 | 3~10 | 집계 결함 수정. 기능어는 뼈대 낱말·소리 반복으로 따로 |
| ② 그림 불가만 셈 | ①에서 그림으로 보이는 낱말도 제외(그림 낱말장으로 만남) | ≤5%: 3 · ≤10%: 5 · **≤15%: 10** | 2~9 | 그림 낱말장 = 책 장면 잘라 쓰기(§3.3), 아이 화면에 그림 142장 필요 |
| ③ 단계별 기준 | ②의 셈에 단계 눈금: 1단계 10% · 2단계 15% · 3단계 20% | 1단계 기준으로도 5/12, 15%면 10/12 | | 단계 정보가 premeet 결과에 없어 단계별 분리는 아직 못 함 |
| ④ 다리 미니북 | ②의 초과분을 미니북(한 권에 가르치는 낱말 8)으로 미리 가르침 | — | 9권에 미니북 **20권** (책당 0~5) | Angry Akku 5권 · Ammachi·How Do You Eat? 3권씩. 제작량이 커서 단독으로는 비추천 |

## 3. 권고(제안)

1. **①을 먼저 고친다(결함 수정)**: 만나는 낱말 집계에서 기능어·토막·소리말·이름을 뺀다. 토막(`gry`, `ing`)은 토큰화 오류이므로 분석 단계에서 원인을 고친다.
2. **②+③ 조합을 기준으로 삼는다**: 그림 낱말장으로 만나는 그림 가능 낱말은 세지 않고, 그림 불가 낱말만 단계별 기준(1단계 10% · 2~3단계 15%)으로 본다. 12권 기준 15%면 10권 통과, 남는 2권(Ammachi 15.4% · How Do You Eat? 15.7%)은 문턱 바로 위.
3. **④는 남는 책에만**: 위 2권에 미니북 3권씩(또는 가르치는 낱말 8개를 그림 불가 낱말 위주로 다시 골라 문턱 아래로) — 미니북 총량 20권 → 약 6권.
4. 바꾸기 전 확인: 그림 가능/불가 분류는 이번 손 분류이고 정확도를 재지 않았다. 적용 전 사전 품사·`kid_safe`·그림 유무로 자동 분류해 이 표와 맞춰 본다. 기준값(`USAGE_DEFAULTS.contextMaxPct`)은 이 제안이 승인된 뒤에 바꾼다.

측정 스크립트·결과(작업 공간): `bridge-measure.cjs` · `bridge-measure.json`.

## 4. 채택 — 코드와 실측 (2026-12-16)

코드(`apps/web/src/lib/play-factory/premeet-split.ts`):
- `countedMetWords(met, { names, picturable, inDictionary })` — 판정 순서 이름 → 토막·소리말 → 기능어 → 그림 가능, 남은 것만 센다.
  - 기능어: `book-workbench.ts` 의 `FUNCTION_WORDS`(내보냄) + `MET_FUNCTION_EXTRA`(said · went · about …) + 어퍼스트로피 줄임말.
  - 토막·소리말: 한두 글자 · 같은 글자 셋 이상(brrr · whooosh) · `MET_SOUND_WORDS` · `MET_TOKEN_FRAGMENTS`(gry · ing · hun · shi · ver · eady — 토큰화 원인 수정 전까지).
  - 이름: `premeet.names` + `guideNameTokens(guide)` + `capitalizedNameWords(pages, inDictionary)`(대문자로만 나오고 사전에 없는 낱말 · 문장 중간 대문자 전용 낱말).
  - 그림 가능: 기존 신호가 없다(`shared_dictionary.image_url` 0행 · `dictionary_kid_core.evidence` 에 그림성 키 없음 · 품사는 그림성과 다름). 그래서 **두 AI 일치 목록** `bridge-picturable-ai-20261216.json` 을 만들었다 — 12권 만나는 낱말 합집합 513개를 Claude(제작)와 Codex(`codex exec`, 독립 검수)가 따로 분류: 일치 94.5% · Cohen κ **0.846** · 둘 다 그림 가능 104개만 쓴다(한쪽만 고른 28개는 그림 불가로 센다, `ai_review` 기록, AI_INDEPENDENT_REVIEWED).
- 단계 기준 `MET_BRIDGE_PCT_BY_STAGE` = 1단계 10 · 2~3단계 15, 모르면 `MET_BRIDGE_PCT` 10(엄격). 단계는 `library_seed_catalog.curation_meta.storyweaver.level`(`catalogStage`) — 12권 중 5권만 있다(1단계 3 · 2단계 2), 7권은 모름 → 10%.
- `metNeedsBridge(count, tokens, stage)` · `premeetBridge()` → 꾸러미 `elements.premeet.bridge = { needed, words, tokens, stage, limit_pct, pct, over, basis }`.
- 기준값 상수는 `premeet-split.ts` 에 둔다(`USAGE_DEFAULTS.contextMaxPct` 5 는 카탈로그 단위 `usage-draft` 판정용으로 그대로 — `play-content` 는 이 작업 범위 밖).

개발 발행 12권 재계산(조건부 `elements_sha256` 갱신 12/12 성공 · 저장 뒤 해시 재확인 12/12 · `devGateFor` 12/12 OK 유지):

| 책 | 단계 | 토큰 | 만남 | 기능어 | 토막·소리말 | 이름 | 그림 가능 | **셈** | % | 기준 | 다리 전→후 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Cube Cat, Cone Cat | ? | 113 | 46 | 5 | 13 | 4 | 17 | 7 | 6.2 | 10 | 필요 → 통과 |
| Sleepy Mr Sloth | ? | 222 | 69 | 30 | 6 | 1 | 4 | 28 | 12.6 | 10 | 필요 → **필요**(+6) |
| Ammachi's Amazing Machines | 2 | 182 | 99 | 26 | 21 | 8 | 11 | 33 | 18.1 | 15 | 필요 → **필요**(+6) |
| How Do You Sleep? | ? | 114 | 31 | 4 | 6 | 0 | 10 | 11 | 9.6 | 10 | 필요 → 통과 |
| How Many? | 1 | 105 | 24 | 3 | 2 | 0 | 5 | 14 | 13.3 | 10 | 필요 → **필요**(+4) |
| Angry Akku | 2 | 572 | 184 | 57 | 16 | 10 | 26 | 75 | 13.1 | 15 | 필요 → 통과 |
| How Do You Eat? | ? | 172 | 73 | 14 | 8 | 1 | 18 | 32 | 18.6 | 10 | 필요 → **필요**(+15) |
| Gappu Can't Dance | 1 | 154 | 66 | 19 | 15 | 5 | 1 | 26 | 16.9 | 10 | 필요 → **필요**(+11) |
| Let's Count Legs | ? | 36 | 4 | 2 | 0 | 0 | 2 | 0 | 0 | 10 | 필요 → 통과 |
| The Mango Tree | 1 | 73 | 27 | 11 | 6 | 0 | 4 | 6 | 8.2 | 10 | 필요 → 통과 |
| Hugs in the City | ? | 160 | 64 | 16 | 11 | 3 | 10 | 24 | 15.0 | 10 | 필요 → **필요**(+8) |
| Can We Count Our Cats? | ? | 128 | 16 | 6 | 2 | 1 | 2 | 5 | 3.9 | 10 | 필요 → 통과 |

(+n = 기준 안 최대 수를 넘친 낱말 수 `over`.) **다리 필요 12 → 6권.**

제안(§3-2)의 「남는 2권」과 다른 이유:
- 제안 표는 12권 모두 15%로 셌다. 채택 규칙은 단계를 모르는 7권과 1단계 3권에 10%를 건다 — 그래서 Sleepy Mr Sloth(12.6) · Hugs in the City(15.0) · How Many?(13.3) · Gappu(16.9)가 남는다. 모름 7권에 15%를 걸면 다리 필요는 4권(Ammachi · How Do You Eat? · How Many? · Gappu).
- 그림 가능은 손 분류 142개 → 두 AI 일치 104개로 줄었다(crow · grass · leaves · roof · paper · slide 등은 한쪽만 그림 가능) — Ammachi 15.4 → 18.1, How Do You Eat? 15.7 → 18.6.
- 남은 이름 누락: dhimi · dina · pula · baba · amma · tubby · ginger · mrs · mommy 는 사전에 있거나 문장 첫머리에만 나와 자동 이름 판정에 안 걸려 셈에 남았다. `guide.names` 에 적으면 빠진다(위 6권 판정은 이것들을 빼도 그대로).
- 단계 정보 보강(카탈로그 level 이 없는 7권)이 가장 큰 남은 변수다.

## 5. 다리 미니북 계획(초안 — 음성·그림 생성 안 함)

원칙: 한 권 = 그림 불가 내용 낱말 8개를 짧은 장면 문장으로 미리 가르친다. 원형으로 묶어 한 낱말로 친다. 본책의 넘친 수(`over`)만큼만 만든다.

**Ammachi's Amazing Machines**(2단계 · 33/182 = 18.1%, 기준 안 27 → 넘침 6, 미니북 1권)
- 다리 1 「Kitchen Work」: pick · pour · cut · crack · toss · wait · watch · work (부엌에서 하는 손동작 — 본책 기계 장면 앞에 둔다)
- 남는 셈 낱말(본책 문맥으로): process · ingredients · inclined · identify · simple · easier · ripe · neat · cool · smells · giggled · shouted · replied · used/using · making · kinds · like
- 대안: 가르치는 낱말 8개 중 그림 가능한 것을 pour · crack · cut 등으로 바꾸면 미니북 없이 문턱 아래(넘침 6 ≤ 교체 가능 수).

**How Do You Eat?**(단계 모름 → 10% · 32/172 = 18.6%, 기준 안 17 → 넘침 15, 미니북 2권 · 2단계로 확인되면 넘침 7 → 1권)
- 다리 1 「Mouth Moves」: chew · lick · munch · swallow · grab · stretch · roll · stomp
- 다리 2 「Sticky and Prickly」: sticky · prickly · wet · hard · busy · break · bounces · sound
- 남는 셈 낱말: bits · chat · find · highest · ride · sing · snack · supper · way · earwax · secretary · tickbird · ticks · food · grass · leaves(앞의 넷은 한 AI만 그림 가능)

나머지 4권(Gappu +11 · Hugs +8 · Sloth +6 · How Many? +4)은 단계 확인이 먼저다 — 1단계 확정인 Gappu · How Many? 는 미니북 각 1~2권 또는 가르치는 낱말 교체로, Sloth · Hugs 는 단계가 2~3이면 통과(12.6 · 15.0)라 단계 확인 뒤 결정한다.

자료: 작업 공간 `n2/`(재계산 스크립트 `bridge-recompute.script.ts` · `dry-run.json` · `apply-result.json` + `.sha256` · 두 AI 분류 원문).
