# Play → 어드민 되먹임 값 계약 (이끎 꾸러미)

> 정본 설계: [PLAY_GUIDE_PACK_CURATION_DESIGN.md](./PLAY_GUIDE_PACK_CURATION_DESIGN.md) §8. 타입 정본: `apps/web/src/lib/play-factory/guide-pack.ts` 의 `GuideFeedbackAggregate` · `feedbackStatus`.
> 어드민 표시: `/admin/play/curation?tab=guide` 「되먹임 판」(`lib/play-factory/guide-pipeline.ts` `buildFeedbackBoard`).
> 2판(2026-12-15, 지시 C7): 어림≠확인 비율·확인 첫 시도 정답 비율·고리 유형을 더하고, 답을 바꾼 비율을 `why` 이상 유형으로 좁혔다.
> 상태(2026-12-14): **계약만 있다.** Play 쪽 기록 자리·집계 경로·저장 테이블은 아직 없다 — 어드민은 모든 칸을 「아직 재지 않음」으로 보인다.

## 1. 원칙

- **집계만 받는다.** 책 한 권(`bookId`) 단위의 비율과 아이 수만 어드민에 온다. 아이 ID·이름·보호자·기기·세션·시각 같은 개인 식별 값과 개별 응답 행은 이 계약에 없다.
- **품질 지표다.** 이 수는 책과 이끎(대본·질문·잇기)의 품질을 잰다. 아이 개인 평가·숙달·순위에 쓰지 않는다.
- **최소 표본 20명.** `children < GUIDE_DEFAULTS.feedbackMinChildren`(출발값 20)이면 어드민은 판단하지 않는다(`too_few`). 집계를 만드는 쪽도 20명 미만 책은 비율 대신 `children` 만 보내도 된다.
- 비율은 모두 `0 ≤ x ≤ 1` 실수. 분모는 그 순간에 닿은 아이 수다.

## 2. 모양 — `GuideFeedbackAggregate`

| 이름 | 타입 | 뜻(§8) | 어드민에서 하는 일 |
| --- | --- | --- | --- |
| `bookId` | `string`(library_books.id UUID) | 책 | — |
| `children` | `number`(정수) | 이 책의 이끎을 시작한 서로 다른 아이 수 | 20 미만이면 판단 안 함 |
| `leadShare` | `{ parent: number; pip: number; later: number }` | 이끈 이의 비율(부모 / 핍 / 나중에), 합 1 | 부모 비율이 낮으면 대본을 줄이거나 쉽게 |
| `openChoiceShare` | `Record<string, number>` | 열기 질문에서 보기(그림 쪽 번호 문자열)마다 고른 비율 | 한 보기 > `choiceSkewLimit`(0.9)이면 `skewed` — 질문 다시 쓰기 |
| `loopKind` | `LoopKind`(선택) | 꾸러미 고리 유형(`guide.loop.kind`) — 2판 | 고리 유형별 칸으로 묶음 |
| `estimateDiffShare` | `number`(선택) | 어림과 확인이 달랐던 비율(2판 고리) | 너무 낮으면 어림이 뻔한 질문 — 보기 다시 고르기 |
| `checkFirstTryShare` | `number`(선택) | 확인(눌러 세기·모으기·대어 보기·차례)을 한 번에 맞힌 비율 | 너무 낮으면 확인 조작·쪽 주석 점검 |
| `pointChangedShare` | `number` | 답을 바꾼 비율 — **`why` 이상 유형(`why`·`compare_explain`·`investigate`)에만 쓴다.** 섬 1~3 유형(`find_count`·`sort_pattern`·`compare_order`)에서는 보내도 어드민이 읽지 않는다(어림은 채점하지 않으므로 「바꿈」은 품질 신호가 아니다) | 너무 낮으면 책이 답을 못 알려 줌 |
| `linkDidItShare` | `number` | 잇기 「해 봤어요」를 누른 비율 | 낮은 잇기 유형을 줄임 |
| `parentReplyShare` | `number` | 「나중에」 길에서 부모가 한 줄을 돌려준 비율 | 한 줄 틀 문구 수정 |
| `finishedShare` | `number` | 책을 끝까지 본 비율 | 책 사다리 순서 |
| `prelearnedFirstCorrect` | `number` | 미리 만난 낱말의 첫 응답 정답률 | 미리 만날 낱말 수정 |

```ts
interface GuideFeedbackAggregate {
  bookId: string
  children: number
  leadShare: { parent: number; pip: number; later: number }
  openChoiceShare: Record<string, number>
  loopKind?: LoopKind
  estimateDiffShare?: number
  checkFirstTryShare?: number
  pointChangedShare: number // why 이상 유형에만
  linkDidItShare: number
  parentReplyShare: number
  finishedShare: number
  prelearnedFirstCorrect: number
}
```

## 3. 판정 — `feedbackStatus`

| 값 | 조건 | 표시 |
| --- | --- | --- |
| `unmeasured` | 집계 없음 | 아직 재지 않음 |
| `too_few` | `children < 20` | 아이 20명 미만 — 판단 안 함 |
| `skewed` | 열기 한 보기 비율 > 0.9 | 열기 보기 쏠림 |
| `ok` | 그 밖 | 판단 가능 |

## 4. 유형별·레벨별 칸

책별 집계를 꾸러미의 `guide.loop.kind`(고리 유형 — 2판)·`guide.linkKind`(잇기 유형)·`guide.island`(섬)로 묶어 보인다. 합산 규칙(아이 수 가중 평균 등)은 집계가 실제로 생길 때 정하고 이 문서에 적는다. 그 전에는 모든 칸이 `unmeasured` 다.

## 5. 정하지 않은 것

- Play 화면의 기록 자리(이벤트 이름)와 집계 주기·저장 위치 — 학습자 쪽 설계(§9)에서 정한다. 저장 테이블이 필요하면 DB 승인 절차를 따른다.
- 이벤트 속성은 숫자·불리언·닫힌 열거형만(AGENTS.md D3).
