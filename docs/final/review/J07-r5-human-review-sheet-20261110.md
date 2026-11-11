# J07 R5 1팩 — 사람 검수 시트 (2026-11-10 · 원자료에서 생성)

> **상태: 사람 결정 완료(2026-11-12).** 사용자가 대화에서 평가용 6문항 Gold 와 8문항 권리를 v4.2 AI 제안값 그대로 채택했다(「8문항 전부 채택」). 앞선 Codex·Claude 검수는 ai_review 이고, 이 결정란만 human 이다.
> 생성 입력: `apps/web/src/lib/knowledge/authored/r5-central-meaning.v1.json` · 파일 SHA-256 `b16b145139ae0f2c0b770b24f1918d198d2f0a79100dab6681de92fb9533aba3` · 세트 `r5-central-meaning.v4.2` · TASK `r.central_meaning`. 문장·선택지 번호는 1부터(①~⑤), 괄호 안 raw index 는 0부터.
> 해시 규약: body/gold 는 UTF-8 JSON 키 정렬 canonical(배열 순서 유지) SHA-256 — gold packet·manifest 와 같은 규약.

## 구분

| 구분 | 문항 | 결정 |
|---|---|---|
| 교수용 2 | r5-cm-teach-1 · r5-cm-guided-1 | 권리만 |
| 평가용 6 | r5-cm-ind-1 · r5-cm-ind-2 · r5-cm-transfer-1 · r5-cm-transfer-2 · r5-cm-ind-3 · r5-cm-ind-4 | Gold + 권리 |
| 이번 팩 제외 | r5-cm-guided-2 · r5-cm-delayed-1 · r5-cm-delayed-2 | — |

## 권리 — 공통 증거(원자료 provenance)

- author: Claude Opus 5.5 (Claude Code agent, Vocaflow FINAL session)
- method: Vocaflow 자체 창작 — 기출 지문을 옮기거나 고쳐 쓰지 않았다. 평가원 문항의 '형식'(요지·제목·주제 5지선다)만 따랐다.
- derivedFrom: [] · createdAt: 2026-10-18
- 기록 시 basis `self_authored_original` · attest `human-reviewed`(사람이 직접 호출)

---

## A. 평가용 6문항 — Gold + 권리


### r5-cm-ind-1 — independent_check (평가)

- 원자료 위치 `/items/3` · 지문 그룹 `r5cm-i1` · body canonical SHA-256 `745c5faa0c4eed87757c98983a93dc75cc8c1c0c662c2d2333d57057b9361235` · gold canonical SHA-256 `e36a9becdfe6bcc199e0586958ae6215903afd6322f25a1a2a3c4023557b0bf9`

**지문**

1. Parents often rush to fill every empty moment of a child's day with activities.
2. The intention is good, but it may take away something valuable.
3. Periods of boredom push children to invent their own games, stories, and projects.
4. When nothing is provided, the mind starts to look for something to do, and that search is where creativity often begins.
5. In one study, adults who first spent fifteen minutes copying numbers from a list later listed more uses for a plastic cup than those who had not.
6. A certain amount of unplanned, even dull, time is therefore something children need rather than something to be avoided.

**발문** 다음 글의 요지로 가장 적절한 것은?

**선택지**

- ① 아이들의 하루를 다양한 활동으로 채워 주어야 한다.
- ② 지루한 반복 작업은 아이들의 집중력을 높인다.
- ③ 아이들에게는 계획되지 않은 지루한 시간이 어느 정도 필요하다.
- ④ 창의성은 지루함을 견디는 참을성에서 생겨난다.
- ⑤ 부모는 아이와 함께 놀이를 만들어야 한다.

**제안 Gold (AI 작성 · 사람 미확정)**

- 정답: ③ — 아이들에게는 계획되지 않은 지루한 시간이 어느 정도 필요하다.
- 요지: 아이에게는 계획되지 않은 지루한 시간이 어느 정도 필요하다.
- 주장 문장: 6번(raw 5) · 재진술: 없음
- 뒷받침: 3번(raw 2), 4번(raw 3), 5번(raw 4) · 뒷받침 유보(골라도·안 골라도 채점 안 함): 2번(raw 1) · 반대 견해: 1번(raw 0)
- 관계 확인: 5번(raw 4) = `example`

**오답 설계 (gold.distractors 원문)**

- ① `opposed_view` — 필자가 문제 삼는 부모의 행동(1번)을 그대로 권했다.
- ② `distorted` — 실험(5번)의 결과(쓰임새를 더 많이 떠올림)를 집중력이 높아진 것으로 바꿨다.
- ④ `distorted` — 빈 시간이 스스로 할 일을 찾게 해 창의성이 시작된다(4번)는 설명을, 지루함을 참고 견디는 태도가 창의성을 만든다는 다른 원인으로 바꿨다.
- ⑤ `off_text` — 부모가 아이와 함께 놀이를 만들어 주라는 처방은 글에 없다 — 오히려 아이가 스스로 만든다(3번).

**Gold 판정 (사람이 기입)**

| 항목 | 결정(선택 · 거절 · 보류) | 검수자 | 메모 |
|---|---|---|---|
| 정답 유일성 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 주장·뒷받침 문장 번호 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 관계 확인 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 오답 피드백 근거 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 사실 서술(실험·수치) | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

**권리 판정 (사람이 기입 · Gold 와 분리)**

| 항목 | 결정 | 검수자 | 메모 |
|---|---|---|---|
| 기존 출판물·기출과 실질적 동일성 없음 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| AI 생성물의 서비스 저작물 사용 방침 적합 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| scope: store · display · transmit · assess | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

### r5-cm-ind-2 — independent_check (평가)

- 원자료 위치 `/items/4` · 지문 그룹 `r5cm-i2` · body canonical SHA-256 `4c0bc5ffcbda9310620faf3049ed3ac0d02081bf466d7ae9777e22e950912227` · gold canonical SHA-256 `d316130ee9bc4c55322f6bc2cd0f2df62a9956b12530aaba497e92bd4d0f7b4c`

**지문**

1. Relying on turn-by-turn directions may be weakening our ability to understand the places we live in.
2. When a device tells us where to turn, we no longer need to build a mental picture of how streets connect.
3. Following these instructions can leave a driver with less knowledge of how the parts of a route fit together.
4. Some people argue that this hardly matters, since the device is always available.
5. But devices fail, batteries die, and signals disappear, and a person with no sense of direction is then truly lost.
6. Moreover, finding our own way requires us to attend to landmarks and their connections.

**발문** 다음 글의 요지로 가장 적절한 것은?

**선택지**

- ① 길 안내 기기는 운전자의 안전을 높여 준다.
- ② 스스로 길을 찾지 않으면 주변 공간을 이해하는 힘이 줄어들 수 있다.
- ③ 배터리와 신호 문제 때문에 길 안내 기기는 믿을 수 없다.
- ④ 기억력을 높이려면 지도를 직접 그려 보아야 한다.
- ⑤ 기기는 늘 쓸 수 있으므로 방향 감각은 중요하지 않다.

**제안 Gold (AI 작성 · 사람 미확정)**

- 정답: ② — 스스로 길을 찾지 않으면 주변 공간을 이해하는 힘이 줄어들 수 있다.
- 요지: 길 안내 기기에 기대면 우리가 사는 곳을 이해하는 능력이 약해질 수 있다.
- 주장 문장: 1번(raw 0) · 재진술: 없음
- 뒷받침: 2번(raw 1), 3번(raw 2), 5번(raw 4), 6번(raw 5) · 뒷받침 유보(골라도·안 골라도 채점 안 함): 없음 · 반대 견해: 4번(raw 3)
- 관계 확인: 4번(raw 3) = `opposed`

**오답 설계 (gold.distractors 원문)**

- ① `off_text` — 안전은 글에 나오지 않는다.
- ③ `distorted` — 반론을 반박하는 근거 하나(5번)만 옮기고 ‘믿을 수 없다’로 단정해 과장했다.
- ④ `off_text` — 글은 지도를 직접 그리라는 방법이나 일반 기억력 향상이라는 목표를 제시하지 않는다. 길 안내 의존과 공간 이해에 관한 논의를 글에 없는 처방으로 바꿨다.
- ⑤ `opposed_view` — 필자가 반박하는 생각(4번)이다.

**Gold 판정 (사람이 기입)**

| 항목 | 결정(선택 · 거절 · 보류) | 검수자 | 메모 |
|---|---|---|---|
| 정답 유일성 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 주장·뒷받침 문장 번호 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 관계 확인 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 오답 피드백 근거 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 사실 서술(실험·수치) | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

**권리 판정 (사람이 기입 · Gold 와 분리)**

| 항목 | 결정 | 검수자 | 메모 |
|---|---|---|---|
| 기존 출판물·기출과 실질적 동일성 없음 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| AI 생성물의 서비스 저작물 사용 방침 적합 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| scope: store · display · transmit · assess | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

### r5-cm-transfer-1 — transfer (평가)

- 원자료 위치 `/items/5` · 지문 그룹 `r5cm-x1` · body canonical SHA-256 `24a905b6c355cb047543bfc1b5666fc3c450de2463bfd81a478baadbf07f2202` · gold canonical SHA-256 `dfad2fdf7fbd7667a2e5eaafc0ea976edb5cf618ebb6c89efd04b75691268fda`

**지문**

1. Imagine a group of shoppers who trust a drink more after seeing the word "natural" on its label.
2. They treat the word as if it were a guarantee of health or safety.
3. The word alone, however, does not describe which ingredients are inside the drink.
4. Such a drink could still contain a long list of sweeteners and additives.
5. The word, in short, tells buyers far less than they believe it does.
6. Reading the list of ingredients is a much more reliable way to judge what is inside the package.

**발문** 다음 글의 제목으로 가장 적절한 것은?

**선택지**

- ① Why Shoppers Should Avoid Natural Foods
- ② The Empty Promise of the "Natural" Label
- ③ How Additives Make Drinks Sweeter
- ④ Reading Ingredients: The Key to Healthy Eating
- ⑤ Natural or Artificial: Which Food Is Safer?

**제안 Gold (AI 작성 · 사람 미확정)**

- 정답: ② — The Empty Promise of the "Natural" Label
- 요지: 'natural' 표시는 소비자가 믿는 것보다 훨씬 적은 것을 알려 준다.
- 주장 문장: 5번(raw 4) · 재진술: 없음
- 뒷받침: 3번(raw 2), 4번(raw 3) · 뒷받침 유보(골라도·안 골라도 채점 안 함): 1번(raw 0) · 반대 견해: 2번(raw 1)
- 관계 확인: 4번(raw 3) = `example`

**오답 설계 (gold.distractors 원문)**

- ① `distorted` — 표시를 믿지 말라는 글을 자연식품을 피하라는 주장으로 넘겨 확대했다.
- ③ `off_text` — 글은 가상의 음료에 감미료와 첨가물이 들어갈 수 있다고 예를 들지만, 첨가물이 음료를 달게 만드는 과정은 설명하지 않는다.
- ④ `too_narrow` — 성분표 읽기는 마지막의 후속 조언이며 글 전체의 중심인 표시의 정보 한계를 대신하지 못한다. 건강한 식사 전반의 열쇠라는 제목은 본문의 범위도 넘어선다.
- ⑤ `off_text` — 글은 자연식품과 인공식품의 안전성을 비교하지 않는다 — 표시의 의미를 따질 뿐이다(소재는 같지만 질문이 다르다).

**Gold 판정 (사람이 기입)**

| 항목 | 결정(선택 · 거절 · 보류) | 검수자 | 메모 |
|---|---|---|---|
| 정답 유일성 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 주장·뒷받침 문장 번호 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 관계 확인 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 오답 피드백 근거 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 사실 서술(실험·수치) | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

**권리 판정 (사람이 기입 · Gold 와 분리)**

| 항목 | 결정 | 검수자 | 메모 |
|---|---|---|---|
| 기존 출판물·기출과 실질적 동일성 없음 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| AI 생성물의 서비스 저작물 사용 방침 적합 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| scope: store · display · transmit · assess | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

### r5-cm-transfer-2 — transfer (평가)

- 원자료 위치 `/items/6` · 지문 그룹 `r5cm-x2` · body canonical SHA-256 `61403562d698e1efba78090e0507a9555153f51f62e62e1b0a9bcf2de1539d4c` · gold canonical SHA-256 `52f14fe88a467ee78a5b6898ad73d0caba20678f51fb2787c422e155f6f1339a`

**지문**

1. Most students study in order to pass an exam.
2. A different goal, however, may lead to deeper learning: preparing to explain the material to someone else.
3. To teach, one must organize ideas into a clear order and find the links between them.
4. Gaps in understanding become obvious when one tries to put an idea into simple words.
5. In experiments, students told they would have to teach a passage remembered more of it than students told they would be tested, even though no one actually taught.
6. The expectation of teaching, it seems, changes the way people study.

**발문** 다음 글의 주제로 가장 적절한 것은?

**선택지**

- ① why memorizing more material matters more than organizing ideas
- ② the difficulty of explaining ideas in simple words
- ③ how expecting to explain something can deepen one's own understanding
- ④ the best way for teachers to design tests
- ⑤ why exams are a poor way to measure learning

**제안 Gold (AI 작성 · 사람 미확정)**

- 정답: ③ — how expecting to explain something can deepen one's own understanding
- 요지: 남에게 설명할 준비를 하며 공부하면 더 깊이 배운다.
- 주장 문장: 2번(raw 1) · 재진술: 6번(raw 5)
- 뒷받침: 3번(raw 2), 4번(raw 3), 5번(raw 4) · 뒷받침 유보(골라도·안 골라도 채점 안 함): 없음 · 반대 견해: 없음
- 관계 확인: 5번(raw 4) = `example`

**오답 설계 (gold.distractors 원문)**

- ① `reversed` — 가르칠 준비는 생각을 순서 있게 조직하고 연결을 찾게 한다(3번)는 글을, 분량을 더 외우는 일이 조직화보다 중요하다는 반대 판단으로 뒤집었다.
- ② `distorted` — 단순한 말로 설명할 때 이해의 빈틈이 드러난다(4번)는 근거를 설명이 어렵다는 진술로 바꿨다.
- ④ `off_text` — 교사의 시험 설계는 글에 없다.
- ⑤ `distorted` — 시험 대비와 가르칠 준비를 비교한 글을 시험 자체를 비판하는 글로 바꿨다.

**Gold 판정 (사람이 기입)**

| 항목 | 결정(선택 · 거절 · 보류) | 검수자 | 메모 |
|---|---|---|---|
| 정답 유일성 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 주장·뒷받침 문장 번호 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 관계 확인 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 오답 피드백 근거 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 사실 서술(실험·수치) | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

**권리 판정 (사람이 기입 · Gold 와 분리)**

| 항목 | 결정 | 검수자 | 메모 |
|---|---|---|---|
| 기존 출판물·기출과 실질적 동일성 없음 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| AI 생성물의 서비스 저작물 사용 방침 적합 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| scope: store · display · transmit · assess | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

### r5-cm-ind-3 — independent_check (평가)

- 원자료 위치 `/items/9` · 지문 그룹 `r5cm-i3` · body canonical SHA-256 `79a3ed382361ccf5599b4853afbffebae1f570c6a42bdead7584f2fff57b0661` · gold canonical SHA-256 `12aa10c2032173c930bbe0cf2327bf26d6c0d10c049853cd987d4afae8216da5`

**지문**

1. Some people judge a good memory by how many exact details a person can reproduce.
2. Imagine a baker who memorizes the color of every bowl and the position of every spoon used to make a cake.
3. When the kitchen is rearranged, those incidental details do not tell her which mixing and baking steps to follow.
4. Remembering the order of the mixing and baking steps would still help her make the cake in the new kitchen.
5. She need not forget the bowls and spoons; she can simply leave them in the background while recalling the steps that matter.
6. Useful remembering, then, involves selecting information for the present task rather than reproducing every detail of a past scene.

**발문** 다음 글의 요지로 가장 적절한 것은?

**선택지**

- ① 좋은 기억력은 모든 세부를 정확하게 떠올리는 능력이다.
- ② 기억은 현재 과제에 필요한 정보를 골라 쓸 때 더 유용해질 수 있다.
- ③ 사람의 얼굴을 잘 기억하려면 반복해서 보아야 한다.
- ④ 작업에 필요한 도구의 위치를 외우는 것이 요리 솜씨의 핵심이다.
- ⑤ 기억을 정확하게 하려면 세부 사항에 집중해야 한다.

**제안 Gold (AI 작성 · 사람 미확정)**

- 정답: ② — 기억은 현재 과제에 필요한 정보를 골라 쓸 때 더 유용해질 수 있다.
- 요지: 유용한 기억은 과거의 모든 세부를 그대로 재현하기보다 현재 과제에 맞는 정보를 선택해 쓰는 데 달려 있다.
- 주장 문장: 6번(raw 5) · 재진술: 없음
- 뒷받침: 3번(raw 2), 4번(raw 3), 5번(raw 4) · 뒷받침 유보(골라도·안 골라도 채점 안 함): 2번(raw 1) · 반대 견해: 1번(raw 0)
- 관계 확인: 4번(raw 3) = `example`

**오답 설계 (gold.distractors 원문)**

- ① `opposed_view` — 필자가 반박하는 통념(1번)을 그대로 옮겼다.
- ③ `off_text` — 같은 얼굴을 반복해서 보라는 방법은 글에 없다. 글은 제빵사의 가상 사례로 과제에 필요한 기억을 선택하는 일을 설명한다.
- ④ `reversed` — 도구의 위치 같은 부수적 세부는 새 주방에서 도움이 안 된다(3번)고 했는데, 그것을 외우는 일을 핵심으로 뒤집었다.
- ⑤ `distorted` — 세부에 주의를 기울여 정확한 회상을 높이라는 처방은 현재 과제에 맞춰 정보를 고르는 유용성의 논점을 다른 목표로 바꾼다.

**Gold 판정 (사람이 기입)**

| 항목 | 결정(선택 · 거절 · 보류) | 검수자 | 메모 |
|---|---|---|---|
| 정답 유일성 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 주장·뒷받침 문장 번호 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 관계 확인 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 오답 피드백 근거 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 사실 서술(실험·수치) | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

**권리 판정 (사람이 기입 · Gold 와 분리)**

| 항목 | 결정 | 검수자 | 메모 |
|---|---|---|---|
| 기존 출판물·기출과 실질적 동일성 없음 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| AI 생성물의 서비스 저작물 사용 방침 적합 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| scope: store · display · transmit · assess | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

### r5-cm-ind-4 — independent_check (평가)

- 원자료 위치 `/items/10` · 지문 그룹 `r5cm-i4` · body canonical SHA-256 `a8aaa7cc808145bbcd6022c14a9781ae88bdc94f2a68523d8cab9c6adb35144e` · gold canonical SHA-256 `5bf39bdbc1fb2bd9d14d7ba43a847a8c328f59c63e987b6d463109e4121df071`

**지문**

1. A city that wants fewer traffic jams usually decides to build more roads.
2. For a short while, driving does become faster on the new lanes.
3. But the easier trips soon persuade more people to drive, and some who used to take the bus switch to their cars.
4. Within a few years the new roads are often as crowded as the old ones were.
5. Imagine a city that closes a busy highway for repairs: many drivers would simply choose other routes or other ways to travel, and overall congestion need not get worse.
6. Adding road space, then, tends to create more traffic rather than reduce it.

**발문** 다음 글의 요지로 가장 적절한 것은?

**선택지**

- ① 도로를 늘리면 교통 체증이 줄기보다 오히려 교통량이 늘어난다.
- ② 도로 공사 기간에는 운전자들이 불편을 겪는다.
- ③ 대중교통 요금을 낮추면 버스 이용자가 늘어난다.
- ④ 새 도로는 잠시 동안 운전을 빠르게 해 준다.
- ⑤ 도시는 교통 체증을 줄이기 위해 도로를 더 지어야 한다.

**제안 Gold (AI 작성 · 사람 미확정)**

- 정답: ① — 도로를 늘리면 교통 체증이 줄기보다 오히려 교통량이 늘어난다.
- 요지: 도로 공간을 늘리면 교통이 줄기보다 오히려 더 많은 교통이 생긴다.
- 주장 문장: 6번(raw 5) · 재진술: 없음
- 뒷받침: 3번(raw 2), 4번(raw 3), 5번(raw 4) · 뒷받침 유보(골라도·안 골라도 채점 안 함): 2번(raw 1) · 반대 견해: 1번(raw 0)
- 관계 확인: 3번(raw 2) = `reason`

**오답 설계 (gold.distractors 원문)**

- ② `off_text` — 공사 기간 운전자의 불편은 글이 다루지 않는다 — 글은 도로 용량이 바뀔 때 이용자가 어떻게 적응하는지를 말한다(5번).
- ③ `off_text` — 버스 요금 이야기는 글에 없다.
- ④ `too_narrow` — 잠깐 빨라진다는 부분(2번)만 떼어 내 결론처럼 만들었다.
- ⑤ `opposed_view` — 필자가 문제 삼는 도시의 선택(1번)을 그대로 권했다.

**Gold 판정 (사람이 기입)**

| 항목 | 결정(선택 · 거절 · 보류) | 검수자 | 메모 |
|---|---|---|---|
| 정답 유일성 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 주장·뒷받침 문장 번호 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 관계 확인 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 오답 피드백 근거 | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| 사실 서술(실험·수치) | 선택 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

**권리 판정 (사람이 기입 · Gold 와 분리)**

| 항목 | 결정 | 검수자 | 메모 |
|---|---|---|---|
| 기존 출판물·기출과 실질적 동일성 없음 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| AI 생성물의 서비스 저작물 사용 방침 적합 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| scope: store · display · transmit · assess | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

---

## B. 교수용 2문항 — 권리만

### r5-cm-teach-1 — model_explanation (교수)

- 원자료 위치 `/items/0` · 지문 그룹 `r5cm-t1` · body canonical SHA-256 `035f61f9f9f8629bb3799b105ec7f1834a51e6a93c54a46b8356c39e06974faf` · gold canonical SHA-256 `d4d407199b4a89c8da07786a43e6dd2acc227d1a830dc64dcfdb01f917036198`

**지문**

1. Many learners treat errors during practice as signs that they are not yet ready to perform.
2. They slow down, choose only easy tasks, and feel relieved when nothing goes wrong.
3. Yet a practice session that repeats only easy, familiar tasks without mistakes often teaches very little.
4. In fact, errors made while practicing are some of the most useful information a learner can get.
5. A mistake can show where current skill still falls short, so attention can be directed to that point instead of being spread over what is already known.
6. Researchers who study musicians, for example, describe skilled performers stopping at the exact spot where an error occurs and working on that passage until it is played correctly.
7. In other words, a mistake in practice is not a failure but a map of what to learn next.

**발문** 다음 글의 요지로 가장 적절한 것은?

**선택지**

- ① 연습 중의 실수는 다음에 배울 지점을 알려 주는 유용한 정보이다.
- ② 실수를 줄이려면 쉬운 과제부터 차근차근 연습해야 한다.
- ③ 뛰어난 음악가는 틀린 곳에서 멈추고 그 부분을 바르게 연주할 때까지 연습한다.
- ④ 연습의 양보다 실전 경험이 실력 향상에 더 중요하다.
- ⑤ 학습자는 실수를 했을 때 감정을 잘 다스려야 한다.

**교수 자료 — Gold 결정 없음(권리만)**

- 설명 요지(참고): 연습 중 실수는 실패가 아니라 다음에 배울 곳을 보여 주는 정보다.
- 설명에서 가리키는 정답(참고): ①

**권리 판정 (사람이 기입 · Gold 와 분리)**

| 항목 | 결정 | 검수자 | 메모 |
|---|---|---|---|
| 기존 출판물·기출과 실질적 동일성 없음 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| AI 생성물의 서비스 저작물 사용 방침 적합 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| scope: store · display · transmit | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |

### r5-cm-guided-1 — guided_practice (교수)

- 원자료 위치 `/items/1` · 지문 그룹 `r5cm-p1` · body canonical SHA-256 `2352795cea27ce094488eb0525e4224fc0f9a63cad82706fd568d6e9dda59316` · gold canonical SHA-256 `fd779eb465c83a3eb78f2fed06fe708e9e3ea5bb80315921f78acdd28ac92a18`

**지문**

1. On a hot summer afternoon, the air above a parking lot can be several degrees warmer than the air in a nearby park.
2. This difference is not simply a matter of shade.
3. Trees also release water vapor through their leaves, and this process uses heat from the surrounding air.
4. Trees therefore cool the air both by blocking sunlight and by using heat to evaporate water.
5. For this reason, planting trees can be a useful way for cities to cool outdoor spaces.
6. Air conditioners, by contrast, cool the inside of buildings while pushing even more heat into the streets.
7. A city that wants cooler summers should therefore think of its trees as part of its infrastructure, not as decoration.

**발문** 다음 글의 요지로 가장 적절한 것은?

**선택지**

- ① 도시의 주차장은 공원보다 기온이 높다.
- ② 나뭇잎에서 물이 증발할 때 주위 공기의 열이 쓰인다.
- ③ 도시의 나무는 도심 공간의 열을 줄이는 기반 시설로 다룰 필요가 있다.
- ④ 에어컨 사용을 줄이면 도시 전체의 에너지를 아낄 수 있다.
- ⑤ 도시의 아름다움을 위해 나무를 장식으로 활용해야 한다.

**교수 자료 — Gold 결정 없음(권리만)**

- 설명 요지(참고): 도시의 나무는 그늘과 증발에 의한 냉각을 제공하므로 장식 이상의 기반 시설로 볼 필요가 있다.
- 설명에서 가리키는 정답(참고): ③

**권리 판정 (사람이 기입 · Gold 와 분리)**

| 항목 | 결정 | 검수자 | 메모 |
|---|---|---|---|
| 기존 출판물·기출과 실질적 동일성 없음 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| AI 생성물의 서비스 저작물 사용 방침 적합 | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
| scope: store · display · transmit | 승인 | 사용자(human) | 2026-11-12 사용자 대화 승인(「8문항 전부 채택」) — AI 제안값 v4.2 채택 |
