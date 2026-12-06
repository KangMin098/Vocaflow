# KNOWN_GAPS — 제출 전 클라이언트 자료 차단(#16)의 남은 경로

> 범위 결정(2026-12-06 22:22 검수 세션): 제출 전 자료 차단은 **새 과정 경로(문항 흐름 · 묶음 흐름 · 레일/문항 찾기)** 만 0으로 맞춘다.
> 옛 theater(`/csat/item/[slug]?view=full` 의 분석 극장 · 해부 · 비교 화면)는 이번 범위 밖이며, 남은 경로를 여기에 적는다.
> 정적 그래프 래칫: `apps/web/src/lib/csat/method/__tests__/ledger-client-graph.test.ts` · 기준 `ledger-client-graph.baseline.json`(목록은 늘 수 없다 · 재생성 `UPDATE_LEDGER_GRAPH=1`).

## 새 과정 경로 — 0

`/csat/item/[slug]` 진입에서 `lib/csat/method/ledger/criteria.json` · `lure-names.json` 에 닿는 클라이언트 파일 중
다음은 **하나도 없다**: `ItemFlow` · `BundleFlow` · `BundleSteps` · `Takeaway` · `LedgerProcess` · `CsatShell` · `CsatRail` · `ItemFinderDialog` · `TypeClue`.

- 판단 전: 서버가 `criteriaSliceOf(typeId)`(들머리 · 걸음 step/say · 갈래 물음)만 `PublicBundle.criteria` 로 싣는다.
- 공개 뒤: 오답 물음 · 통념 · 오답 갈래 이름표 · 가져갈 한 줄은 reveal 응답의 `reveal.ledger`(`lureBundleOf`)로만 온다.
- 묶음 둘째 문항의 「떠올리기」는 첫 문항 공개 뒤 받은 한 줄(`StudyResult.takeaway`)을 쓴다.

래칫 수치(2026-12-07): item 진입 50 → **23**, 전체 60 → 29.

## 남은 경로 — 옛 theater(?view=full) · 23개

| 묶음 | 파일 | 원장에 닿는 이유 |
|---|---|---|
| 분석 극장 | `components/csat/theater/AnalysisTheater.tsx` | `teaching-contract`(teachingModelOf) · `takeaway`(isTakeawayLine) 와 하위 패널 경유 |
| 극장 하위 | `CohesionPanel` · `ComparePairs` · `MeaningSupportPanel` · `MeaningWholeView` · `SceneDiagrams` · `StructurePredict` · `UnderstandingChecks` (`components/csat/theater/`) | `teaching-contract` · `lure-names` · `understanding-check` 경유 |
| 판단 도구 | `components/csat/judgment/` `TypeJudgment` · `GrammarTool` · `InfoMatchTool` · `IrrelevantTool` · `MoodTool` · `OrderTool` · `SummaryTool` | `getCriteria(...)` 를 모듈 수준에서 호출(예: `SummaryTool` 의 `getCriteria('R-SUMMARY')`) |
| 판단 로직 | `lib/csat/judgment/r-grammar.ts` · `r-irrelevant.ts` · `r-order.ts` | 원장 걸음 문장 참조 |
| 공용 lib | `lib/csat/method/ledger.ts` · `lure-names.ts` · `lib/csat/takeaway.ts` · `lib/csat/teaching-contract.ts` · `lib/csat/understanding-check.ts` | 위 화면들이 import 해서 클라이언트에 남는다(새 과정은 `-core` 파일만 쓴다) |

## 알려진 주의

- 문항 페이지(`app/(app)/csat/item/[slug]/page.tsx`)는 서버 컴포넌트에서 `AnalysisTheater` 와 하위 패널을 정적으로 import 한다.
  App Router 는 실제로 그린 클라이언트 컴포넌트의 청크만 내려보내므로 흐름 모드에서는 극장 청크가 실리지 않는 것이 기대값이지만,
  **실측(#10 탐침: 제출 전 page.js·묶음 응답의 오답 이름/물음/통념/한 줄 수)으로 확인해야 한다.** 남으면 `?view=full` 분기를 `next/dynamic` 으로 떼는 것이 다음 조치다.
- 다른 화면(전체 목록 `all`): admin 원문 화면 · `TrapAtlas` · `CsatWorkspace` · 진단 기록 · goal v2 판단 경로(`judgment-routes.ts` 의 `getCriteria`) · `SpaceScreen` · `RecordScreen` · `ContinuePanel` 은 목록만 유지한다(이번 범위 밖).

## 다음 조치(옛 theater · D조)

1. 판단 도구 7종이 `getCriteria` 대신 서버가 넘기는 `CriteriaSlice`(판단 전)와 reveal 응답(공개 뒤)을 쓰게 바꾼다.
2. `AnalysisTheater` 와 하위 패널의 오답 이름·한 줄·통념을 공개 뒤 자료로 옮긴다.
3. 래칫 기준의 `item` 을 `[]` 로 고정한다(`toEqual([])`).
