# 이끎 초안 드레인 (2판) — 청크 하나 채우기

정본: `docs/vocaflow-2.0/PLAY_GUIDE_PACK_CURATION_DESIGN.md` §2.1a(고리)·§2.2(쪽 주석)·§5. 계약: `apps/web/src/lib/play-factory/guide-pack.ts`(`GuideLoop`·`LOOP_RULES`·`PageNotes`). 지시: `CLAUDE_CODE_PLAY_GUIDE_PACK_V2_INSTRUCTION.md` C3·C4.

## 입력
`chunk-NN.json` 의 `items[]`:
- `input` — 허용 목록으로 조립된 책 재료(쪽별 본문·그림 설명, 섬, 섬 낱말, 주제, 활동 유형·능력 표시 후보).
- `loopGuess` — 고리 유형 판정 초안 `{ kind, signals[], reason }`.
- `template` — 그 유형의 대본 틀(세 순간 + 허용 잇기).
- `islandWords` — 섬 1~3 이면 영어에 쓸 수 있는 낱말(그 밖은 이야기 낱말 `input.islandWords` 만).

**이 입력 밖의 글(수업안·교사 안내·인터넷 글)을 읽거나 옮기지 않는다.**

## 순서 — 고리가 먼저, 세 순간은 만들지 않는다
1. **고리 유형** — `loopGuess` 를 본문·그림 설명으로 점검한다. 바꾸면 `loop.reason` 에 까닭을 적는다. 섬보다 가장 낮은 섬이 높은 유형은 쓰지 않는다(`LOOP_RULES`).
2. **질문과 근거 쪽** — `loop.question_en`(영어 한 문장, 9낱말 이하), `options`(미리 답할 보기 2~3: 수·낱말·그림 쪽), `evidence_page`(답을 손으로 확인할 쪽 — 표지·첫 쪽은 피한다), `check: { method, answer }`(method 는 그 유형에 허용된 것).
3. **쪽 주석 초안** — 근거 쪽 그림 설명에서 셀 것·모을 것·견줄 것·차례를 `page_notes: { page, items: [{ label, x, y, group? }], count?, pairs?, order? }` 로 적는다. 좌표는 0~100(그림 너비·높이의 %, hotspots 와 같은 좌표계) 어림이다. **`confirmed_by`·`confirmed_at` 은 쓰지 않는다** — 사람이 그림을 보고 확정한다(그 전에는 관문이 막는 게 정상). `why` 는 주석이 없다.
4. **세 순간은 쓰지 않는다** — import 가 `template` 에서 끌어낸다. 틀 자리를 채울 `fill: { thing, thingKo }` 만 준다(thing = 그 책의 영어 이야기 낱말). 꼭 고쳐야 할 문장만 `moments.<open|point|link>.{parentKo|parentTipKo|en|pipKo}` 로 덮을 수 있다. 순간별 `answer`(그림 고르기)는 쓰지 않는다 — 써도 걷히고 기록된다.

## 출력
같은 자리에 `chunk-NN.out.json`:

```json
{ "items": [ { "bookId": "<input.bookId>", "guide": {
  "grade": "B", "learnKo": "이 책으로 다리 수를 세어 봐요",
  "loop": { "kind": "find_count", "question_en": "How many legs?", "options": [2, 4, 6], "evidence_page": 3,
            "check": { "method": "tap_count", "answer": 4 }, "signals": ["how_many:2"], "reason": "…" },
  "page_notes": { "page": 3, "items": [ { "label": "leg", "x": 0.2, "y": 0.7 } ], "count": 4 },
  "fill": { "thing": "legs", "thingKo": "다리" },
  "linkKind": "find", "abilities": ["count"]
} } ] }
```

- `check.answer` 는 `page_notes` 와 맞아야 한다(세기 = 주석의 수, 찾기 = 주석의 label, 모으기 = group, 차례 = order).
- **섬 1~3 영어**(고리 질문·덮어쓴 `en`)는 `islandWords` 와 이야기 낱말만. 밖의 낱말이 있으면 import 가 막는다. 섬 1~3 에는 헷갈리는 생각(`misconception`)을 쓰지 않는다.
- `linkKind` 는 `template.links` 가운데 하나. 잇기에 불·칼·가위·삼킬 수 있는 작은 물건·약품을 쓰지 않는다. `together` 면 `materialsKo` 를 쓴다.
- 틀의 `banned` 표현과 죄책감·「최초」·「유일」·효과 주장 문구는 쓰지 않는다.
- `voice`·`reviews`·`producer` 는 쓰지 않는다(소리 공정과 검수가 채운다).

다 쓰면 `guide-drain-import.mjs`(기본 드라이런)로 버린 비율·고리 유형 분포·막힌 사유를 확인한다. 쪽 주석 미확정(`page_notes.unconfirmed`)은 초안 단계에서 정상이다.
