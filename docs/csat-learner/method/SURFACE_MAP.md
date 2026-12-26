# 표면 지도 — 손으로 적은 방법 문장 → 원장 키

> M5 표면 정리 틀(INBOX 2026-12-06 15:45 §4). 작성 2026-12-06. **자리만 만든다 — 원장 문장으로 바꾸는 일은 M4b 관문 뒤.**
> 범주 정리는 `SURFACE_INVENTORY.md`(행 단위 · 약 79곳). 이 파일은 그 행을 **파일:줄** 로 펼친 것이다.
> 원장 참조 모듈: `apps/web/src/lib/csat/method/ledger.ts :: getCriteria(typeId)` — 아직 화면 연결 없음.

## 원장 위치

- 빌드가 읽을 자리: `apps/web/src/lib/csat/method/ledger/criteria.json` (`LEDGER_BUILD_PATH`). **관문 통과본만** 둔다.
- docs 작업본(`criteria-v2.x.json`)은 복사하지 않는다. 관문 통과 뒤 승격 때 키 꼴(`types.<type_id>.{essence,entry,method,conditions,lure_questions,myths}`)을 `parseLedger` 로 검사한다.
- 지금은 파일 없음 → `ACTIVE_LEDGER = null` → `getCriteria` 는 null, 화면은 기존 글자. 테스트는 `__tests__/fixtures/criteria-mini.json` 고정 픽스처만.

## 세는 법과 수

- 대상: `components/csat/**` · `lib/csat/{takeaway,teaching-contract,understanding-check,bundles/model}.ts` · `lib/csat/{lecture,judgment}/**` (테스트 · `admin` · `*.generated.ts` · `app/**` 페이지 소개문 제외).
- 한 줄 = 한글 문자열 상수 안에 방법 낱말(먼저 · 단서 · 근거 · 함정 · 지시어 · 연결어 · 주제문 · 선지 · 맞대 · 거르 · 본질 · 성분 · 재진술 · 대조 · 오답 …)이 든 코드 줄. 주석 · import · 빈칸 낱말(`holes`) 줄 제외.
- **실측: 397줄 · 96파일.** 그중 유형 원천 두 곳 = `teaching-contract.ts` 41 · `takeaway.ts` 33(합 74). 나머지 323줄은 화면 · 강의 · 판단 도구의 하드코딩 문구(라벨성 문구 포함 — 바꿀 때 하나씩 판정).
- 검수가 말한 79는 `SURFACE_INVENTORY.md` 의 행(범주) 수에 가깝다. 줄 단위로는 약 5배.
- 원장 키의 `<type>` 은 그 문구가 유형을 모르는 곳 — 호출부가 `typeId` 를 넘겨야 바꿀 수 있다. 칸 배정은 낱말 기준 1차 배정(관문 뒤 교체할 때 다시 본다): teaching-contract `relation→essence` · `answerDesign→method` · `pitfalls→myths`, takeaway `two(core,method,but)→essence+method+conditions` · `decoys.why→myths`.

## 위치 목록

### `apps/web/src/app/(app)/csat/browse/page.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 14 | 수능·모의평가 기출을 유형·회차·목적으로 골라 근거와 오답 설계를 봅니다. | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/app/(app)/csat/item/[slug]/page.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 69 | 근거가 지문의 어디에 있고 오답이 어떻게 만들어졌는지 차례로 봅니다. | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/app/(app)/csat/listening/page.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 18 | 듣기 근거 추적 — 기출 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/app/(app)/csat/page.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 65 | 기출분석공간 — 유형 ${head.types} · 함정 ${head.traps} | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 66 | 평가원 기출의 유형과 오답 제조법을 한 판에 놓고 고르고, 멈춘 자리에서 이어 갑니다. | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/app/(app)/csat/patterns/page.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 21 | 내 오답 패턴 — 기출분석공간 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/app/(app)/csat/practice/[slug]/page.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 27 | 주장과 근거 — 기출 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/app/api/csat/authored/supply/route.ts` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 40 | 학습계획을 먼저 확정해 주세요 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/app/api/csat/factory/request/route.ts` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 45 | 학습계획을 먼저 확정해 주세요 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/PassageMap.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 192 |  — 고른 근거 문장이에요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 194 |  — 이 선지로 끌어당기는 자리가 여기예요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 195 |  — 지금 보는 근거가 여기 있어요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/TrapAtlas.tsx` (4)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 184 | 평가원은 오답을 ${cover.kinds}가지 방법으로 만듭니다 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 261 | 유형을 가로지르는 함정 / 몇몇 유형에만 나오는 함정 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 368 |  오른쪽 배수는 전체 기출의 오답 분포와 견준 값입니다 — ×가 클수록 이 유형에서 유난한 함정입니다. | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 394 | 전체 기출의 오답 분포와 견준 값 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/authored/AuthoredRunner.tsx` (10)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 66 | 막히면 단서를 열어도 돼요. 단서를 연 풀이는 「도움 받은 연습」으로 남고, 혼자 확인으로 세지 않아요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 67 | 처음 보는 글이에요. 단서 · 해설 없이 혼자 풀어요. 이 첫 풀이가 지도에 「혼자 확인」 근거로 돌아가요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 68 | 앞에서 배운 방법을 다른 종류의 질문에 적용해요. 단서 · 해설 없이 혼자 풀어요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 69 | 며칠 지난 뒤 새 글로 다시 확인해요. 단서 · 해설 없이 혼자 풀어요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 259 | 중심 다시 말하기 | `criteria.<type>.essence` · 판정: 라벨 — 제외 |
| 266 | 내가 고른 근거 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 281 | ① 중심 문장(글쓴이가 끝내 말하려는 문장 — 같은 뜻을 다시 말한 문장도 돼요)을 먼저 누르고, ② 그 문장을 떠받치는 문장 | `criteria.<type>.essence` · 판정: 라벨 — 제외 |
| 549 | 중심을 다시 말한 문장을 골랐어요 — 같은 뜻이라 맞음으로 봐요 | `criteria.<type>.essence` · 판정: 라벨 — 제외 |
| 563 | 결정 근거를 찾았어요 / 결정 근거는 문장 ${num(rv.decisive)}이에요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 587 | } — 단서 「{x.cue}」{g && Array.isArray(g.pairOk) ? ((g.pairOk as boolean[ | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/browse/CsatWorkspace.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 159 | 근거 문장 찾기 — 지문 지도가 있는 문항 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 216 | 근거 문장 찾기 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/browse/ItemFinderDialog.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 446 | 근거 문장 찾기 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 611 | 정답 근거 자리 표시 있음 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/browse/TypeClue.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 9 | 사례를 걷어 내도 남는 주장을 찾고, 선지가 그 범위까지 말하는지 견주어 보세요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 10 | 앞 단락을 요구하는 단서 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 12 | 발문의 요구와 근거 / 발문이 요구하는 것을 확인하고, 고른 선지를 뒷받침하는 지문 속 근거를 짚어 보세요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |

### `apps/web/src/components/csat/bundle/BlankOrderScenes.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 45 | ${slot.label} 칸 조건 — ${slot.cond}. 남은 선지 ${left.map(circled).join(' ') | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/bundle/BundleSteps.tsx` (8)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 248 | 근거 → 정답 설명 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 318 | 정답 근거는 실선 막대예요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 338 | 정답 근거는 실선 막대예요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 379 | 근거 → 정답으로 / 다른 오답도 보기 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 584 | 묶음 대조 강의 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 670 | 기준이 이 문항에서도 통했어요. 짚은 근거와 고른 답이 같은 자리에서 이어졌어요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 671 | 답은 이어졌어요. 근거로 짚은 문장은 실선 막대와 달랐어요 — 실선이 근거 문장이에요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 672 | 이 문항에서는 판단이 다른 자리로 갔어요. 실선 막대가 근거 문장이고, 그 문장을 옮긴 선지가 정답이에요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/bundle/ChartNoticeScenes.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 31 | 선지마다 ${what}의 어느 범주에 가서 계산하는지 봅니다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 33 | 선지 ${scene.rows.length}개가 ${scene.rows.map((r) => r.cat).join(' · ')}  | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 43 | 선지 조건을 ${what}의 범주 · 단위 · 값에 가서 계산하는 장면 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/bundle/ItemFlow.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 38 | }>{recheck ? '다시 확인 · 한 줄은 가려 두었어요. 답과 근거부터 고르세요' :  | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/bundle/MoodReferScenes.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 36 | 앞쪽 근거가 「${scene.before.feel}」을 가리킨다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 38 | 「${scene.turn}」에서 바뀐다 — 뒤쪽 근거가 「${scene.after.feel}」을 가리킨다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 41 | 전환점 앞뒤로 감정 근거가 갈리는 장면 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/bundle/Scenes.tsx` (7)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 246 | 선지 조각이 빈칸의 틀을 지나는 장면 / 선지 ${circled(choice)}가 틀에서 튕기는 장면 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 378 | ${open + 1}번째 문장 — 여기가 ${words.ask}. 이 조각들이 선지로 건너갑니다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 386 | 근거가 정답이 되는 장면 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 476 | 선지 ${circled(choice)}가 지문에서 무엇을 가져왔는지 봅니다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 482 | 「${lp.from}」가 선지에선 「${lp.to}」로 바뀌었다 — ${lp.kind}. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 507 | 이 선지가 지문에서 가져온 것 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 555 | 선지 ${circled(choice)}가 어긋난 장면 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/bundle/SentenceMap.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 42 | 근거 · ${roleLabels[roles[i]] ?? ''} | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/bundle/Takeaway.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 33 | 시작 전에, 지난 문항에서 들고 나온 한 줄. 빈 곳을 먼저 떠올려 골라 봐요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/bundle/TypeScenes.tsx` (8)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 51 | 문맥 단서가 「${scene.need}」 쪽을 요구한다. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 56 | 문맥의 방향과 밑줄 낱말의 방향을 맞대는 장면 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 100 | 선지의 누가 · 무엇 · 언제 · 얼마를 지문의 같은 자리에 맞댑니다. (2026-12-06 「성분」→ 쉬운 말) | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 102 | 선지 성분 ${scene.rows.length}개가 지문 자리에 놓였다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 105 | ${off?.k ?? '성분'} 하나가 어긋난다 — ${scene.content}. ${scene.pick}. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 107 | 선지 성분을 지문 성분에 맞대는 장면 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 158 | 그 방향이 선지로 건너간다 — 정답 ${circled(answer)}. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 160 | 필자의 판단 방향이 선지로 건너가는 장면 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/DiagnosisBoard.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 77 | ) && <header className={s.journeyHead}><div><span className={s.eyebrow | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 300 | 끌린 오답이 아직 없어요 / 오답 선지의 설계가 분석된 문항에서 틀리면, 어떤 함정에 끌렸는지 여기에 모여요. | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/RecordDetailModal.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 297 | }>{entry && entry.length ? '무엇부터 볼지 정했어요 — 놓친 곳을 따라가 볼 수 있는 문항이 먼저, 그다 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 301 | 번호 · 유형 · 함정으로 찾기 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/WrongPatternsView.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 108 | ${typeName(t.typeId)} 오답 ${t.wrong}개 — 이 유형의 문항 다시 보기 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 122 | 판단한 ${evidence.unpicked}문항 모두 근거 문장을 고르지 않고 답만 냈어요. 다음 판단에서 답을 정한 문장 하 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 123 | 근거 문장을 짚어 판단한 문항이 아직 없어요. 문항에서 근거 문장을 짚고 답을 고르면 여기에 쌓여요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/map/AuthoredSupplyCard.tsx` (4)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 48 | 풀었어요 · 근거 여부를 지금 읽지 못했어요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 49 | 풀었어요 · 지도 근거 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 126 | 학습계획을 먼저 확정하면 자료를 받을 수 있어요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 153 | 학습계획을 먼저 확정해 주세요 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/map/EvidenceClaims.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 36 | 보류(근거 확인 필요) | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/map/FactoryDcpCard.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 66 | 학습계획을 먼저 확정해 주세요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/map/GoalPlanSummary.tsx` (4)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 30 | 아직 근거 없음 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 32 | 근거가 아직 적어요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 34 | 기출 기록에서 관찰(간접) · 확인 먼저 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 126 | 이 묶음 계획을 먼저 확정해요 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/map/GoalRecordBar.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 49 | 목표를 정하면 먼저 볼 학습 항목이 정해져요 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 50 | 기출 기록이 없어 근거가 부족해요 — 약점으로 정한 것은 없어요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 193 | 시간 지나 다시 확인은 아직 근거 없음 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/map/LearningDetailDialog.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 47 | 근거 · 학습 경로 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/map/PlanSection.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 420 | 다른 곳(다른 기기 · 다른 탭)에서 계획이 먼저 바뀌었어요. 내 화면은 저장하지 않았어요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 472 | 계획은 저장 버전으로 남고 다른 기기에서도 같게 보여요. 조정해도 확인 결과와 근거는 바뀌지 않아요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 475 | 순서 · 계획량 조정은 이 기기에만 기억돼요. 계획 확정 · 변경 기록 저장은 곧 열려요. 조정해도 확인 결과와 근거는 바뀌지 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/map/SkillPrescription.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 64 | 이 단계의 혼자 풀어 볼 문항을 준비하고 있어요. 그 전에는 아래 확인 활동으로 어디서 막혔는지 먼저 살펴봐요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 65 | 이 단계의 혼자 풀어 볼 문항이 곧 열려요. 그 전에는 아래 확인 활동을 먼저 해 봐요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/map/StepSheet.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 114 | 최근 기출 기록에서 이 단계를 먼저 확인할 필요가 보였어요. 아직 약점으로 확정된 것은 아니에요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/map/TaskInspector.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 54 | 관찰 근거 부족 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 306 |  — 근거가 아직 부족해 약점으로 확정하지 않았어요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/diagnosis/map/UnifiedLearningMap.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 68 | 기출 기록에서 먼저 확인할 후보로 보인 영역이에요. 약점으로 정한 것은 아니에요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/factory/FactoryDcpRunner.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 117 | ${correct > 0 ? '이번에는 맞혔어요' : '이번에는 정답을 확인했어요'}. 이 결과는 연습 기록이라 목표 달성이나 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/factory/SourceLessonPanel.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 43 | 앞 단계 설명을 먼저 저장해야 해요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 211 | 근거가 판단을 어떻게 받치나요(관계)? | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 214 | 시범을 불러오면 고른 문장과 시범 문장을 맞대어 보여 줘요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/flows/platform/library.ts` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 103 | 너무 쉽지도 어렵지도 않은 책이 먼저 앞으로 나와요 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/flows/platform/wordvault.ts` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 87 | 흩어진 단어를 실제 출제 빈도로 줄 세워, 먼저 알아야 할 것부터 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/goal/BankLessonRunner.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 143 | &&training&&<section className="mt-4 rounded-xl border border-[var(--b | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/goal/GoalReachScreen.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 184 | 어떤 시험을 볼지 먼저 골라요 — 고르면 목표와 남은 거리가 여기에 그려져요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 342 | ]}><section className={box} data-testid="workspace-needs-input"><h2 cl | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 847 | 수능 · 모의평가 · 고3 학력평가를 먼저, 최근 학년도부터 골랐어요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/goal/flow/scenes.ts` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 57 | 먼저 볼 칸: ${f.name}. ${rows.map((r, i) =>  | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/goal/v2/GoalEvidenceGraph.tsx` (4)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 55 | 추가 근거 대기 / 다음 근거 확인 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 89 | 근거부터 짚는 방법 검토 / 가중 점검 뒤 다음 근거 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 98 | 응답지 근거 확인 전 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 105 | 근거부터 짚는 방법 / 가중 점검 뒤 다음 근거 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/goal/v2/GoalEvidencePathV2.tsx` (4)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 55 | 점수만으로 부족한 능력을 정하지 않아요. 기준·목표·응답지를 먼저 연결해요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 60 | 추가 근거부터 확인해요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 62 | 자료가 부족해 어떤 판단이 막혔는지 아직 정하지 않아요. 적격 응답지에서 답과 근거를 더 확인해요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 68 | ?<a href="#chk-h">근거부터 짚는 방법으로 계획 검토</a>:m.route=== | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/goal/v2/GoalFocusV2.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 19 | ${gap.step}등급에 필요한데 아직 안정 전이에요. 오답이 모인 자리를 먼저 연습해요. | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 25 | 내 오답과 약점 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/goal/v2/GoalHeroV2.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 89 | 먼저 연습할 자리의 이유를 확인하고 교재를 골라요. 고른 교재의 다음 꼭지로 이어져요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/goal/v2/InsertLessonTraining.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 39 | 먼저 내 위치를 고르고, 제출 뒤 확인된 정답 위치를 시범과 나란히 봐요. / 풀이 순서 도움을 접었어요. 실제 글을 읽고 먼 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 59 | 고른 위치와 확인된 정답 위치를 대조해요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/goal/v2/InsertPositionContrast.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 30 | 이번 대조에서는 확인된 위치를 골랐어요. | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/goal/v2/InsertTrainingV2.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 24 | 오답 화면의 낱말·문장 뜻 확인을 먼저 살펴요. 삽입 오답만으로 해석 문제라고 단정하지 않아요. / 「${blocked}」를  | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 36 | 이 문항의 답·근거 일치 / 답은 맞음 · 근거는 추가 확인 필요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/goal/v2/judgment-routes.ts` (30)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 23 | 단수·복수뿐 아니라 누가 무엇을 하는지 대조해요. 가까운 명사라는 이유만으로 정하지 않아요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 30 | 문단의 받는 단서 | `criteria.<type>.entry` · 판정: 원장 읽기(완료) |
| 34 | 각 문단의 지시어·연결어가 앞에서 필요한 내용을 찾아 연결해요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 44 | 반복되는 대상과 대조되는 내용을 찾아요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 53 | 다른 지칭과 대조 | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 56 | 인물이 바뀌거나 대화가 시작되는 곳을 먼저 찾아요. 같은 대명사도 장면이 바뀌면 가리키는 사람이 달라질 수 있어요. | `criteria.<type>.entry` · 판정: 원장 읽기(완료) |
| 64 | 주어진 문장의 단서 | `criteria.<type>.entry` · 판정: 원장 읽기(완료) |
| 67 | 먼저 주어진 문장의 지시어·연결어와 새 정보를 찾아요. 무엇이 앞에서 소개되어야 하는지 생각해요. | `criteria.<type>.entry` · 판정: 원장 읽기(완료) |
| 68 | 후보 자리의 앞 문장이 그 단서의 대상을 제공하는지 확인해요. 연결어 하나만 맞는 자리는 아직 후보예요. | `criteria.<type>.entry` · 판정: 원장 읽기(완료) |
| 69 | 넣은 문장 다음의 지시어와 논리도 이어지는지 확인해요. 앞뒤 연결이 함께 성립하는 자리를 골라요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 77 | 앞뒤 근거 모으기 / 선지를 넣어 대조 | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 81 | 반복되거나 대조되는 의미를 앞뒤에서 찾아, 필요한 내용을 먼저 생각해요. | `criteria.<type>.entry` · 판정: 원장 읽기(완료) |
| 82 | 선지를 대입해 문맥과 일치하는지 확인해요. 같은 낱말이 있다는 이유만으로 고르지 않아요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 87 | 문맥의 대조·상황 | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 91 | 앞뒤의 대조나 사례가 어떤 상황을 말하는지 연결해요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 92 | 그 상황에서 의도한 뜻을 풀어 말한 선지와 대조해요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 113 | 상대가 읽고 무엇을 하기를 바라는지 선지와 비교해요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 118 | 감정 단서 찾기 | `criteria.<type>.entry` · 판정: 원장 읽기(완료) |
| 122 | 인물의 말·행동·평가에서 감정 단서를 찾아요. | `criteria.<type>.entry` · 판정: 원장 읽기(완료) |
| 123 | 한 단어만 보지 말고 심경의 변화 방향을 선지와 비교해요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 129 | 선지의 조건 나누기 / 본문 근거 연결 / 수치·주체 대조 | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 132 | 선지의 인물·시점·수치·행동을 나눠요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 155 | 너무 넓거나 예시 하나에만 맞는 선지를 빼고 핵심 관계를 압축해요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 160 | 대조·문제 구조 / 제목의 범위 대조 | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 163 | 글의 대상과 핵심 판단을 먼저 한 줄로 잡아요. | `criteria.<type>.entry` · 판정: 원장 읽기(완료) |
| 164 | 질문·역설·대조가 어떻게 핵심을 드러내는지 봐요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 170 | 본문 핵심 대조 | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 173 | 요약문에서 원인·결과·대조 중 어떤 관계가 빠졌는지 읽어요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 180 | 다른 표현으로 대조 | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 194 | 밑줄이 서술어·수식어·연결어 중 어떤 역할인지 정해요. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |

### `apps/web/src/components/csat/goal/v2/noBook.ts` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 24 | 교재 준비 중 · 비슷한 교재 「${bookTitle(near.title)}」 로 먼저 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/home/CsatRail.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 35 | 오답 선지 설계 보기 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 36 | 근거 문장 찾기 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 48 | 연습 · 주장과 근거 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/home/HomeLanding.tsx` (4)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 135 | 문항에서 고른 근거를 풀이 기준으로 바꾸고, 새 문항에 적용해 봐요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 264 | 먼저 목표 점수를 정하면 지도가 지금 근거로 먼저 확인할 것을 골라요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 266 | 지도가 지금 근거로 먼저 확인할 것 하나를 골라 두었어요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 270 | 지도에서 지금 근거와 다음 단계(자료 · 대기 이유 포함)를 확인하세요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/home/RecheckPanel.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 15 | 맞혔지만 근거가 달랐던 문항 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 16 | 맞히고 근거도 맞은 문항 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/home/RecordScreen.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 131 | 해부 끝이나 문항 대조에서 「내 기준에 담기」를 고르면 여기에 쌓여요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/home/TodayPanel.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 20 | 틀린 문항 대조하기 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 69 | 쉬운 문항부터 어려운 문항까지 섞었어요. 해설을 보기 전에 답과 근거 문장을 먼저 골라 보세요 — 그 기록으로 지도에 내 상태 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/judgment/InfoMatchTool.tsx` (10)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 53 | 안내문 정보 대조 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 67 | 먼저 오른쪽에서 성분 하나를 고른 뒤 원문 문장을 누른다. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 70 | 「${activeComp.text}」 ${had ? '연결 풀림' : '근거 연결'} · ${unitN(unitId)}번 문장 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 91 | 발문은 원문과 일치하지 않는 선지를 묻는다. / 발문은 원문과 일치하는 선지를 묻는다. / 발문의 방향을 원문에서 확인한다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 125 | ${tk.text} · 성분으로 묶을 말${sel ? ' · 고름' : ''} | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 131 | 고른 말을 성분으로 묶었다. 이제 원문 문장을 눌러 근거를 연결한다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 151 | 왼쪽 원문 문장을 눌러 근거를 연결한다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 171 |  · 일치로 표시했다면 이 조건까지 선지와 같은지 확인한다. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 216 |  · 함정: ${cmp.trap} | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 240 | 원문 — 성분을 고른 뒤 문장을 눌러 근거로 연결 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/judgment/IrrelevantTool.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 115 | 원문 — 문장을 눌러 중심 화제 근거로 고정 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/judgment/MoodTool.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 48 | ${SIDE_LABEL[w.side]}에 신호가 없다. 한 칸만 보고 선지를 고르면 「한 칸만 맞는 선지」 에 걸린다. | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 235 | 전환점을 정하지 않았다. 아래 해설 근거 문장으로 칸을 나눠 볼 수 있다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 254 | 오답${c.trap ?  | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/judgment/OrderTool.tsx` (8)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 74 | 단서 선택을 풀었다 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 77 | 단서 '${c.text}' — ${CUE_INFO[c.kind].presupposes}. 원문에서 전제 대상 문장을 고른다 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 80 | ${unitN(unitId)}번 문장을 가리킴. 연결하려면 먼저 단서를 고른다 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 99 | 단서: ${active.text} | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 198 | >선지</th><th scope= | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 256 |  — 함정: ${n.analysis.trap} | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 288 | 글의 순서 · 이음매 단서 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 290 | 원문 — 단서의 전제 대상을 고른다 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/judgment/SummaryTool.tsx` (9)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 29 | 반대 극성의 두 후보가 같은 문장을 근거로 쓴다. 그 문장의 결과(did better / did worse 같은)가 요약문 주 | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 34 | 지지 근거가 한 문장뿐이다. 일부 실험 결과·한 사례를 요약문 전체 주장으로 넓히고 있지 않은지, 다른 문장도 같은 쪽을 가리 | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 39 | 이 후보어(또는 같은 어간)가 원문에 그대로 나온다. 같은 낱말이라는 사실은 근거가 아니다 — 그 문장에서 그 낱말이 누구에  | `criteria.<type>.method` · 판정: 원장 읽기(완료) |
| 40 | 요약문은 보통 원문을 바꿔 말한다. 그렇다고 그대로 나온 낱말이 늘 함정인 것도 아니다. | `criteria.<type>.lure_questions` · 판정: 원장 읽기(완료) |
| 93 | 원문 — 근거 문장 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 186 | (A) ${st.pick.A} · (B) ${st.pick.B} = ${CIRCLED[combo - 1]}번 선지 / (A)  | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 232 |  ? ` — ${f.other} 와 같은 근거` :  | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 273 | 오답${c.trap ?  | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 327 | >후보어 · 근거</th><th scope= | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/judgment/useReveal.ts` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 99 | 해설 판본이 이 원문 판본과 달라 근거 연결을 보여 주지 않는다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/listening/ListeningTracer.tsx` (4)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 371 | 대본에서 나온 이유 후보 — 공식 선지가 아니다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 425 | ② 근거 발화를 짚고 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 466 | L4 로 올리면 분석과 맞대어 볼 수 있다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 517 |  위 재구성 행의 결과는 공식 선지 번호와 무관하다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/listening/distractor/DistractorSplitter.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 28 | 시점·순서 함정 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외(규칙 데이터 · 원장 없는 듣기 유형 포함) |
| 29 | 수치·계산 함정 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외(규칙 데이터 · 원장 없는 듣기 유형 포함) |
| 212 |  (이 유형 교수 설계 밖의 함정) | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/session/AnalysisWorkbench.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 20 | 오답 유인 표현 / 오답 배제 근거 / 오답 관련 문장 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 31 | ━━ 정답 근거 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/session/ItemScreen.tsx` (6)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 65 | 정답 근거는 어느 문장에 심었을까요? / 이 오답은 어떤 제조법일까요? | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 74 | 근거 예측 · 대조 / 오답 예측 · 대조 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 113 | ) && <p className={styles.promptTarget}>들여다볼 오답 <strong>{CIRC[item.dis | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 114 | 함정 계열 하나를 고르세요 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 117 | 근거를 연결하는 방식이 달랐어요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 124 | 이 예측으로 대조하기 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/session/QuestionArchitecture.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 24 | ${item.exam_id} ${item.no}번 문장 구조. 근거 ${evidence.map(n => n + 1).join( | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/session/SessionRunner.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 129 | 같은 유형에서도 근거를 연결하는 방식은 달랐어요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/space/SpaceScreen.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 263 | 오답이 만들어지는 방식 / 유형과 오답 설계를 비교하고, 연결된 기출에서 근거를 직접 확인하세요. | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/AnalysisTheater.tsx` (9)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 788 | 이미 정답을 확인한 문항이에요. 「건너뛰고 대조 보기」 로 넘어가 주세요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 1401 | 「정답 직접 안내 전까지」 를 골라 정답 · 오답을 정하는 내용은 아직 감춰 두었어요. / 정답 · 오답을 정하는 내용이라 정 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 1689 | 고른 근거 없음 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 1711 | 이 회차는 현재 먼저 풀기 채점이 열려 있지 않아요. 원문과 분석은 살펴볼 수 있어요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 1830 | 내 판단과 대조 열기 / 정답·해설 열고 대조 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 2080 | 내 판단과 대조 다시 보기 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 2097 | 짚은 문장이 정답 근거와 같아요 / 짚은 문장은 정답 근거와 달라요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 2203 | 지도에서 문장을 골라 실제 의미와 범위를 확인하세요. 역할 라벨은 의미를 대조하는 도구이고, 문장 길이는 위치를 보여 줄 뿐  | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 2288 | 이 문항에서 얻은 것 먼저 보기 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/ApplyCriterion.tsx` (4)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 32 | 답은 맞았지만 짚은 문장은 근거와 달라요 — 대조에서 근거 문장을 확인해 보세요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 40 | 어디서 갈렸나 — 기준을 댄 문장이 정답 근거와 달라요. 대조에서 근거 문장부터 보세요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 42 | 어디서 갈렸나 — 근거 문장은 맞게 짚었는데 선지로 옮기는 데서 갈렸어요. 대조에서 내가 고른 선지를 보세요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 43 | 어디서 갈렸나 — 대조에서 내가 고른 선지와 정답 근거를 나란히 보세요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/CauseProbe.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 174 | 이제 선지를 다시 골라 보세요 / 단서 ${step - 1}을 보고 다시 골라 보세요 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 199 | 단서 없이 다시 골라 정답에 닿았어요. 이제 근거와 대조해 보세요. / 단서 ${retries - 1}개를 본 뒤 정답에 닿았 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 224 | 정답 근거와 대조 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/CohesionPanel.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 105 | 단서를 따라 단락을 바르게 이었어요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 107 | 가리키는 문장을 다시 보세요. 단서와 같은 말이나 같은 일을 먼저 말한 문장이에요 | `criteria.<type>.entry` · 판정: 원장 읽기(완료) |
| 109 | 단서가 가리키는 문장이 들어 있는 단락이 먼저 와요 | `criteria.<type>.entry` · 판정: 원장 읽기(완료) |

### `apps/web/src/components/csat/theater/ComparePairs.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 32 | 오답이 같은 방식으로 만들어진 다른 문항이에요. 두 오답을 나란히 놓고 무엇이 같고 무엇이 다른지 확인해 보세요. | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 33 | 함정 이름은 같지만 판단을 가르는 조건이 다른 문항이에요. 같은 요령이 어디서 통하고 어디서 안 통하는지 확인해 보세요. | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/ContrastPanel.tsx` (17)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 30 | 내가 고른 선지 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 32 | 내가 짚은 문장과 정답 근거 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 33 | 많이 고른 선지 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 113 | 근거 문장은 짚지 않았어요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 115 | ${outcome.evidenceSentence + 1}번째 문장을 짚었어요. 이 문항은 정답 근거의 위치를 찾지 못해 견줄  | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 117 | ${outcome.evidenceSentence + 1}번째 문장을 짚었고, 정답 근거도 그 문장이에요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 118 | ${outcome.evidenceSentence + 1}번째 문장을 짚었는데, 정답 근거는 ${where ?  | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 125 | 어떻게 걸러내나 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 154 | 지문에서 자리를 찾지 못한 선지예요 / 왼쪽에서 이 선지의 자리 보기 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 189 | ${role === 'mine' ? '내가 고른 선지' : '정답 선지'} ${CIRCLED[n]} — ${can ? '지문에 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 190 | 내가 고른 선지 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 205 | ) ? <Gist label="걸러내는 법" text={firstOf(n,  | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 208 | 이 문항은 정답 근거 설명이 아직 없어요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 232 | 근거 문장은 짚지 않았어요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 245 | 답도 근거 문장도 맞았어요. / 답은 맞았어요. 짚은 문장과 정답 근거를 견주어 보세요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 254 | 나머지 선지 접기 / 나머지 선지 ${rest.map((n) => CIRCLED[n]).join(' ')} 보기 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 277 | 나머지 선지 접기 / 나머지 선지 ${order.folded.map((n) => CIRCLED[n]).join(' ')} 보기 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/InquiryV3Panels.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 112 | 등록된 의미에서 두 명제를 대조해요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 177 | 이 의미가 받치는 설계 근거를 대조해요 / 이 의미가 받치는 설계 근거는 등록되어 있지 않아요 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 187 | 이 의미가 받치는 설계 근거 ${focus.claims.length}개를 표시했어요 / 이 의미가 받치는 설계 근거는 검수 기 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/JudgeFirst.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 47 | 먼저 판단해 보세요 | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/LoopRail.tsx` (13)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 56 | 답과 근거를 직접 고른 뒤 서버에 판단을 남겨요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 57 | 오답을 남겼을 때 준비된 후속 확인 물음이 있으면 열려요. 모든 답안에 필요한 단계는 아니에요. | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 58 | 정답·해설을 직접 연 뒤 내 선택과 정답의 근거를 대조할 수 있어요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 62 | 이번 문항에서 남긴 판단·근거·기준·다음 행동을 모아 봐요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 64 | 이 문항은 이 화면의 먼저 풀기 채점 대상이 아니에요. 준비된 원문과 분석을 살펴볼 수 있어요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 66 | 이 문항에 저장된 내 판단이 있어요. 정답 자료를 다시 열어 그 판단과 대조할 수 있어요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 68 | 먼저 풀기를 건너뛰고 해설을 본 문항이에요. 독립 수행으로 세지 않고 정답 근거부터 대조해요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 70 | 이번 화면에서 준비된 후속 물음이나 단서로 다시 확인했어요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 71 | 후속 확인을 건너뛰고 대조를 열었어요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 72 | 현재 열린 후속 확인 물음이 없어요. 정답 근거 대조로 이어가세요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 76 | 이 문항의 풀이 기준 자료가 아직 준비되지 않았어요. 대조를 이어 보거나 다른 문항을 찾아보세요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 78 | 다른 문항에 적용한 판단 기록이 있어요. 대조에서 근거가 맞는지 확인해요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 83 | 이 문항의 해설을 먼저 보았어요. 현재 단계의 독립 수행으로 세지 않고 정답 근거부터 대조해요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/LoopSummaryCard.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 25 | 오답 목록의 다음 문항으로 → | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 61 | — 오답이었어요 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/MeaningSupportPanel.tsx` (6)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 33 |  : ''}. 잘못된 자리를 비추지 않도록 구절 표시와 지도 강조를 껐어요. 같은 회차 문제지를 다시 놓으면 다시 대조해요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 36 | 기기의 문제지와 문장 · 구절을 대조했어요. 구절을 누르면 문제지와 지도에 그 자리가 표시돼요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 37 | 문제지를 여는 중이에요 — 열리면 구절을 원문과 대조해요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 39 | 이 문항은 문제지에서 글자를 뽑지 못해 원문 대조를 못 했어요. 지도는 문장 수 · 길이 대조로만 비춰요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 40 | 이 기기에 문제지 원문이 없어 글자 대조를 못 했어요. 영어는 기존 공개 표현만 보이고, 지도는 문장 수 · 길이 대조로만 비 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 349 |  (근거 ${bridge.claims.length}개) | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/PrinciplePanel.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 119 | 주장과 근거를 정확히 연결했어요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 120 | 고른 문장은 주장을 다시 말한 문장이에요. 주장이 처음 드러난 문장을 찾아보세요 | `criteria.<type>.essence` · 판정: 원장 읽기(완료) |

### `apps/web/src/components/csat/theater/SessionDone.tsx` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 67 | 근거 문장 예측 ${result.sentenceHit ? '맞음' : '어긋남'} | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 69 | 정답 근거와 오답 설계를 끝까지 봤어요 | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/StructurePredict.tsx` (1)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 59 | 다르게 읽었어요 — 아래 도식에서 주제문을 확인해 보세요 | `criteria.<type>.essence` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/SystemLearningSummary.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 85 | 근거에서 판단으로 연결 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 92 | 이 문항의 검수된 오답 설명을 준비 중이에요. 준비된 원리는 조건 비교에서 살펴볼 수 있어요. / 오답 설명은 정답을 정하는  | `criteria.<type>.lure_questions` · 판정: 라벨 — 제외 |
| 127 |  ? <><b>준비된 확인 과제 {checks.count}개</b><p>정답 · 근거 · 피드백이 갖춰진 과제로 이어가요.</ | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/components/csat/theater/UnderstandingChecks.tsx` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 150 | 정답을 확정하는 근거 문장은 몇 번인가요? (근거가 여럿이면 그중 하나) | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 151 | ${CIRCLED[check.choice] ?? check.choice} 선지는 지문에서 무엇을 바꿨나요? | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 223 |  지도에 ${referenceCurrent.k + 1}번 문장을 표시했어요 — 등록된 근거의 위치예요. | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/lib/csat/judgment/info-match.ts` (7)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 164 | 원문 문장을 먼저 이 성분에 연결해야 일치·어긋남을 표시할 수 있다. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 234 | 아직 성분이 없다. 선지의 어절을 골라 성분으로 묶는다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 235 | 성분 ${t.total}개 중 표시한 것이 없다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 236 | 성분 ${t.total}개 중 ${t.marked}개 표시 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 241 |  — 일치만 표시했지만 남은 성분·말이 있어 선지 전체가 일치한다고 아직 말할 수 없다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 277 | 해설은 이 선지를 원문과 일치로 본다. 어긋남·언급 없음으로 표시한 성분의 근거를 다시 대 본다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 278 | 해설은 이 선지가 원문과 어긋난다고 본다. 모든 성분을 일치로 표시했으니 바뀐 성분을 해설 근거에서 찾는다. | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/lib/csat/judgment/r-grammar.ts` (4)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 103 | 관계사 생략, the way how 불가 같은 관용은 성분 세기로 닫히지 않는다. 선행사의 뜻(장소·시간)만으로 where 를 | `criteria.R-GRAMMAR.method` · 판정: 라벨 — 제외(규칙 데이터 · 원장 없는 듣기 유형 포함) |
| 174 | ${w} 대신 다른 품사·형태(이 자리에 필요한 것을 먼저 정한다) | `criteria.R-GRAMMAR.entry` · 판정: 라벨 — 제외 |
| 210 | 관계사 낱말 하나만으로는 완전/불완전을 말할 수 없다. 기호 뒤 절의 주어·정동사를 먼저 표시해 성분을 센다. | `criteria.R-GRAMMAR.entry` · 판정: 원장 읽기(완료) |
| 213 | 수 일치는 주어를 정해야 판단된다. 이 동사의 주어 낱말을 먼저 표시한다. | `criteria.R-GRAMMAR.entry` · 판정: 원장 읽기(완료) |

### `apps/web/src/lib/csat/judgment/r-irrelevant.ts` (2)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 133 | 연결사만 근거로 댔다. However·Similarly 같은 표지는 방향을 약속할 뿐이다 — 뒤 내용이 그 약속을 지키는지 논 | `criteria.R-IRRELEVANT.method` · 판정: 원장 읽기(완료) |
| 135 | 판단만 있고 근거 종류가 없다. 무엇으로 이어지거나 끊기는지 하나 이상 골라라. | `criteria.R-IRRELEVANT.method` · 판정: 라벨 — 제외 |

### `apps/web/src/lib/csat/judgment/r-order.ts` (6)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 52 | 같은 문장 앞쪽에 선행사가 있으면 단락 순서와 무관하다 — 먼저 같은 문장 안에서 찾는다 | `criteria.R-ORDER.entry` · 판정: 라벨 — 제외(규칙 데이터 · 원장 없는 듣기 유형 포함) |
| 54 | 다른 단락에도 같은 낱말이 있다 — 방향을 정하지 않는다 | `criteria.R-ORDER.method` · 판정: 라벨 — 제외(규칙 데이터 · 원장 없는 듣기 유형 포함) |
| 118 | '${cue.text}' 는 같은 단락 안에서 해소된다 — 맞는 읽기일 수 있지만 단락 순서를 정하는 근거는 아니다. | `criteria.R-ORDER.method` · 판정: 원장 읽기(완료) |
| 180 | '${l.cueText}' 는 다른 단락에도 나올 뿐 무엇이 먼저인지 말하지 않는다. 같은 낱말 반복만으로는 잇지 못한다 —  | `criteria.R-ORDER.entry` · 판정: 라벨 — 제외(규칙 데이터 · 원장 없는 듣기 유형 포함) |
| 181 | '${l.cueText}' 의 정관사는 앞선 소개를 시사할 뿐, 일반 지식으로도 쓰인다. 정관사 하나로 순서를 단정하지 않는다 | `criteria.R-ORDER.entry` · 판정: 라벨 — 제외(규칙 데이터 · 원장 없는 듣기 유형 포함) |
| 183 | '${l.cueText}' 와 '${back.cueText}' 가 서로를 전제한다 — 두 연결이 동시에 닫힐 수 없다. 단서가 | `criteria.R-ORDER.entry` · 판정: 라벨 — 제외(규칙 데이터 · 원장 없는 듣기 유형 포함) |

### `apps/web/src/lib/csat/lecture/disclosure-copy.ts` (3)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 9 | 멈추기 전 구간에서 이미 정답을 사실상 정할 수 있는 단서가 나와요. 정답을 스스로 찾고 싶다면 원문부터 보세요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 10 | 멈추기 전 구간에도 정답을 좁히는 단서가 있고, 그 단서로 정답이 정해지는지 아직 다 확인하지 못했어요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |
| 11 | 멈추기 전 구간에도 정답을 좁히는 단서가 있어요. 정답 번호를 직접 말하기 직전에 멈춰요. | `criteria.<type>.entry` · 판정: 라벨 — 제외 |

### `apps/web/src/lib/csat/lecture/validate.ts` (5)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 170 | 「여기 ${n}번째 문장」이라 말하는데 주대상 · 근거 문장에 없다 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 232 | ${n}번 선지를 지우는 큐가 없다 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 233 | ${n}번 선지를 지우는 큐가 ${k}개 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 260 | 지시어(「여기 보세요」 류)가 없다 | `criteria.<type>.method` · 판정: 라벨 — 제외 |
| 261 | 무근거 난이도 판정 | `criteria.<type>.method` · 판정: 라벨 — 제외 |

### `apps/web/src/lib/csat/takeaway.ts` (33)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 37 | 빈칸은 지문에 이미 있는 말을 다시 말한 자리. | `criteria.R-BLANK.method` · 판정: 라벨 — 제외(옛 기록 호환 · LEGACY_V1_LINES 얼린 표) |
| 39 | 빈칸 문장에 부정 · 양보가 있으면, 그 틀이 뜻을 뒤집는지 먼저 정한다. | `criteria.R-BLANK.method` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 43 | 빈칸이 늘 주제문 자리는 아니에요. 세부를 다시 말하는 빈칸도 있어요 — 지문 어디에 이미 있는 말인지 찾아요. | `criteria.R-BLANK.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 44 | 많이 나온 낱말은 반대쪽에서도 나와요. 선지 낱말이 지문에 있는지가 아니라 뜻이 같은지를 봐요. | `criteria.R-BLANK.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 49 | 한 칸이 먼저 확정돼도 끝내지 않고, 다른 칸의 조건을 그 쌍에 대 본다. | `criteria.R-BLANK2.essence+method+conditions` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 50 | 문맥이 낱말이 가야 할 방향을 정한다. | `criteria.R-VOCAB.essence+method+conditions` · 판정: 라벨 — 제외(옛 기록 호환 · LEGACY_V1_LINES 얼린 표) |
| 53 | 사전 뜻이 맞아도 문맥이 요구하는 쪽과 거꾸로면 틀린 낱말이에요. 문맥의 방향을 먼저 봐요. | `criteria.R-VOCAB.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 55 | 부정적인 말이 문맥과 같은 방향이면 바르게 쓰인 거예요. 방향을 맞대요. | `criteria.R-VOCAB.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 59 | 선지는 지문 진술의 한 성분을 바꾼다. | `criteria.R-FACT.essence+method+conditions` · 판정: 라벨 — 제외(옛 기록 호환 · LEGACY_V1_LINES 얼린 표) |
| 62 | 전체 인상으로 읽으면 바뀐 성분 하나를 놓쳐요. 성분을 따로 맞대요. | `criteria.R-FACT.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 64 | 선지는 지문 순서대로 나와요. 자리가 아니라 그 선지가 가리키는 문장을 찾아요. | `criteria.R-FACT.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 72 | 낱말 하나가 겹친다고 맞는 선지가 아니에요. 주체 · 주장 · 범위를 다 맞대요. | `criteria.R-FACT.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 79 | 선지에서는 동사 하나, 목적어 하나. / 결론 연결어가 사정에도 붙어 있으면, 받는 사람에게 새로 일어날 일인지 묻는다. | `criteria.R-PURPOSE.essence+method+conditions` · 판정: 라벨 — 제외(옛 기록 호환 · LEGACY_V1_LINES 얼린 표) |
| 84 | 소재는 선지 여럿에 다 들어 있어요. 동사와 그 대상이 둘 다 맞아야 해요. | `criteria.R-PURPOSE.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 87 | 선지는 그 판단의 방향까지 맞댄다. | `criteria.R-CLAIM.essence+method+conditions` · 판정: 라벨 — 제외(옛 기록 호환 · LEGACY_V1_LINES 얼린 표) |
| 95 | 선지는 주체 · 주장 · 범위, 셋 다 맞아야. | `criteria.R-GIST.essence+method+conditions` · 판정: 라벨 — 제외(옛 기록 호환 · LEGACY_V1_LINES 얼린 표) |
| 96 | 선지는 대상 · 관점 · 범위를 다 맞댄다. | `criteria.R-TOPIC.essence+method+conditions` · 판정: 라벨 — 제외(옛 기록 호환 · LEGACY_V1_LINES 얼린 표) |
| 98 | 장문은 단락마다 화제가 바뀌어 보여도, 끝 단락의 결론과 맞대 본다. | `criteria.X-TITLE.essence+method+conditions` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 100 | 비유를 걷어 낸 뜻과 같은 선지. / 밑줄 바로 뒤에 풀이가 없으면, 앞쪽이나 글 전체의 대조에서 찾는다. | `criteria.R-IMPLY.essence+method+conditions` · 판정: 라벨 — 제외(옛 기록 호환 · LEGACY_V1_LINES 얼린 표) |
| 112 | 밑줄 자리가 요구하는 형태를 먼저 정한다. | `criteria.R-GRAMMAR.essence+method+conditions` · 판정: 라벨 — 제외(옛 기록 호환 · LEGACY_V1_LINES 얼린 표) |
| 115 | 뜻은 우리말로 옮기면 거의 다 통해요. 그 자리가 어떤 형태를 받는지가 먼저예요. | `criteria.R-GRAMMAR.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 127 | 시간 순서는 단서 중 하나일 뿐이에요. 단락 머리가 무엇을 받는지가 먼저예요. | `criteria.R-ORDER.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 128 | 연결어가 없는 단락도 있어요. 그땐 앞 단락이 남긴 내용을 받는 쪽을 찾아요. | `criteria.R-ORDER.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 129 | 첫 단어만 보면 내용 이음매를 놓쳐요. 앞 단락 끝과 이 단락 머리를 맞대요. | `criteria.R-ORDER.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 133 | 지시어가 받을 대상이 앞에 둘 이상이면, 넣고 읽어 앞 → 주어진 문장 → 뒤가 이어지는지 본다. | `criteria.R-INSERT.essence+method+conditions` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 136 | 낱말이 겹치는 건 단서가 아닐 때가 많아요. 지시어 · 연결어가 받는 말을 봐요. | `criteria.R-INSERT.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 137 | 같은 표지가 여러 자리에 있으면 연결어 하나로는 못 정해요. 앞과 뒤가 다 걸려야 해요. | `criteria.R-INSERT.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 145 | 길이는 단서가 아니에요. 앞 문장이 넘긴 말을 받는지를 봐요. | `criteria.R-IRRELEVANT.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 149 | 칸마다 원문 말의 방향을 맞댄다. | `criteria.R-SUMMARY.essence+method+conditions` · 판정: 라벨 — 제외(옛 기록 호환 · LEGACY_V1_LINES 얼린 표) |
| 153 | 같은 낱말이어도 좋은 쪽 · 나쁜 쪽이 바뀌면 다른 말이에요. 방향을 맞대요. | `criteria.R-SUMMARY.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 154 | 예시는 결론을 받치는 재료예요. 칸에 들어가는 건 예시가 아니라 결론의 성분이에요. | `criteria.R-SUMMARY.myths` · 판정: 원장 읽기(완료 — takeaway 가 원장 한 줄을 읽음, #1) |
| 157 | 선지 항목을 안내문 항목에 하나씩 맞댄다. | `criteria.R-NOTICE.essence+method+conditions` · 판정: 라벨 — 제외(옛 기록 호환 · LEGACY_V1_LINES 얼린 표) |
| 160 | 선지는 도표 값을 비교 · 순위로 말한다. | `criteria.R-CHART.essence+method+conditions` · 판정: 라벨 — 제외(옛 기록 호환 · LEGACY_V1_LINES 얼린 표) |

### `apps/web/src/lib/csat/teaching-contract.ts` (41)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 41 | 중심 명제(범위 · 관점)가 선지에서 어떻게 추상화 · 압축되는가 | `criteria.<type>.essence` |
| 42 | 중심 명제의 성분(주체 · 주장 · 범위)과 선지 성분의 대응 · 표현 변환(추상화 · 환언) | `criteria.<type>.method` |
| 47 | 「주제문은 첫 문장/마지막 문장」 — 통념 반박 · 사례 선행 구조에서 깨진다 | `criteria.<type>.myths` |
| 55 | 배경 → 요청/행동 요구 문장이 글의 목적을 정하고, 선지가 그 화행을 어떤 동사로 옮기는가 | `criteria.R-PURPOSE.essence` |
| 56 | 요청 문장의 주체 · 동사 · 목적어와 선지 동사(요청하다 · 안내하다 · 항의하다)의 대응 | `criteria.R-PURPOSE.method` |
| 66 | 당위 · 판단 표현(should · must · 평가어)이 주장을 만들고, 선지가 그 판단을 어떻게 옮기는가 | `criteria.R-CLAIM.essence` |
| 67 | 당위 문장의 주체 · 행위 · 근거와 선지의 대응 | `criteria.R-CLAIM.method` |
| 81 | 사건 전환점을 기준으로 앞뒤 감정 근거 표현이 어떻게 바뀌는가 | `criteria.R-MOOD.essence` |
| 82 | 전환 사건 · 전/후 감정 근거 표현 · 강도와 시점의 대응 | `criteria.R-MOOD.method` |
| 98 | 「밑줄 바로 뒤가 풀이」 — 앞에서 풀거나 글 전체 대조로 풀리는 경우가 있다 | `criteria.R-IMPLY.myths` |
| 103 | 빈칸 문장이 요구하는 논리 조건(무엇의 재진술인가)과 그 조건을 채우는 앞뒤 근거 | `criteria.R-BLANK.essence` |
| 104 | 빈칸의 논리 요구 · 재진술 근거 문장 · 정답 표현으로의 변환 | `criteria.R-BLANK.method` |
| 109 | 「빈칸 문장 = 주제문」 — 세부 재진술 빈칸이 있다 / 「예시 사이면 일반 진술」 — 대조 · 양보 구조에서 깨진다 | `criteria.R-BLANK.myths` |
| 114 | 두 빈칸이 각각 독립 제약을 갖고, 선지 쌍이 그 교집합에서만 성립한다 | `criteria.R-BLANK2.essence` |
| 115 | 칸마다의 논리 요구와 근거 · 두 제약의 교차 | `criteria.R-BLANK2.method` |
| 126 | 단락 요지 → 빈칸 요구 · 재진술 근거 | `criteria.X-BLANK.method` |
| 131 | 「빈칸 단락만 읽으면 된다」 — 다른 단락의 대조가 조건을 정하는 경우 | `criteria.X-BLANK.myths` |
| 137 | 칸마다 단락 근거 · 교차 | `criteria.X-BLANK2.method` |
| 149 | 형태가 낯설지만 구조상 맞는 자리 — 왜 맞는지(선지 내용은 참) | `criteria.R-GRAMMAR.method` |
| 159 | 문맥 방향 근거 · 낱말 극성 · 바른 낱말(수정 전/후) | `criteria.R-VOCAB.method` |
| 160 | 낯설지만 문맥과 맞는 낱말 — 맞는 이유(선지 내용은 참) | `criteria.R-VOCAB.method` |
| 170 | 단락 방향 근거 · 극성 · 수정 전/후 | `criteria.X-VOCAB.method` |
| 181 | 대상 목록 · 각 밑줄의 연결 근거 · 다른 하나가 가리키는 대상 | `criteria.R-REFER.method` |
| 202 | 각 단락이 앞에 요구하는 선행 조건(지시어 · 연결어 · 관사 · 시제)의 사슬 | `criteria.R-ORDER.essence` |
| 203 | 단락별 머리 단서 → 앞 단락 꼬리와의 연결 · 후보 순열 배제 | `criteria.R-ORDER.method` |
| 208 | 「연결어만 보면 된다」 — 관사 · 지시 대상이 결정하는 문항이 있다 | `criteria.R-ORDER.myths` |
| 230 | 「주어진 문장 바로 다음이 근거」 — 앞 문장이 결정하는 경우가 있다 | `criteria.R-INSERT.myths` |
| 246 | 원문 명제의 성분이 요약문 각 칸(의미 · 극성 · 한정)으로 어떻게 압축되는가 | `criteria.R-SUMMARY.essence` |
| 257 | 선지 항목과 안내문 항목의 주체 · 행동 · 수치 · 시점 · 허용/금지 조건 대조 | `criteria.R-NOTICE.essence` |
| 258 | 어긋난 항목과 바뀐 성분 | `criteria.R-NOTICE.method` |
| 259 | 맞는 선지의 대응 항목(선지 내용은 참) | `criteria.R-NOTICE.method` |
| 263 | 「숫자만 대조」 — 대상 · 조건(예약 필수 · 무료 대상)이 바뀐 선지 | `criteria.R-NOTICE.myths` |
| 268 | 선지 진술과 지문 진술의 성분별 대조(주체 · 행동 · 시점 · 수치) | `criteria.R-FACT.essence` |
| 269 | 불일치 선지의 바뀐 성분 · 대응 문장 | `criteria.R-FACT.method` |
| 270 | 맞는 선지의 대응 문장(선지 내용은 참) | `criteria.R-FACT.method` |
| 279 | 이야기 단락의 사실과 선지 진술의 성분별 대조 | `criteria.X-FACT.essence` |
| 280 | 불일치 선지의 바뀐 성분 · 대응 위치 | `criteria.X-FACT.method` |
| 281 | 맞는 선지의 대응 위치 | `criteria.X-FACT.method` |
| 290 | 선지의 비교 · 배수 · 순위 · 전칭 조건을 실제 도표의 범주 · 단위 · 값으로 계산해 대조 | `criteria.R-CHART.essence` |
| 291 | 어긋난 선지의 조건과 해당 범주 · 값(원본 시각 확인 시에만 수치 확정) | `criteria.R-CHART.method` |
| 292 | 맞는 선지의 계산 과정 — 값은 원본 확인 시에만 | `criteria.R-CHART.method` |

### `apps/web/src/lib/csat/understanding-check.ts` (6)

| 줄 | 지금 문구 요약 | 바꿀 원장 키 |
|---|---|---|
| 17 | 지시어 선행사 절단 / 지시어 선행사 앞당김 | `criteria.<type>.method` |
| 29 | 지문에 없는 상식을 근거로 삼는다 | `criteria.<type>.method` |
| 33 | 지시어 선행사 절단 / 지시어가 받을 말과 떨어진다 | `criteria.<type>.method` |
| 34 | 지시어 선행사 앞당김 / 받을 말보다 지시어가 먼저 온다 | `criteria.<type>.entry` |
| 35 | 연결어의 방향과 앞뒤 내용이 어긋난다 | `criteria.<type>.method` |
| 40 | 겹치는 낱말이 단서가 아니라 미끼다 | `criteria.<type>.entry` |

## 각인 층 새 표면(seq 12 A2 · A3 · 2026-12-22) — 손으로 쓴 방법 문장 0

새 표면의 방법 글자는 모두 원장에서 읽는다(손으로 쓴 방법 문장 추가 0). 화면 꼬리표 · 조작 안내만 코드에 있다.

| 표면 | 화면 글자 | 원장 키 | 판단 전/뒤 |
|---|---|---|---|
| `components/csat/imprint/TypeGate.tsx` 자막 1박 | 유형 꼬리표 · 뿌리 이름 | `roots.json roots[].name` (꼬리표 `lib/csat/imprint/roots.ts TYPE_NAME`) | 전 |
| 〃 자막 2박 | 뿌리 동작 한 문장 | `roots.json roots[].act` | 전 |
| 〃 자막 끝 박 | 유형 본질 | `criteria.<type>.essence` (판단 전 조각 `CriteriaSlice.essence`) | 전 |
| 〃 걸음 조각 | 걸음 이름(기본 갈래 차례) | `criteria.<type>.method[].say` · `entry.otherwise.then_method_index` | 전 |
| 〃 잠금 조각 | 「오답이 만들어지는 법 · 가져갈 한 줄은 … 판단한 뒤에 열려요」 | 라벨 — 제외(방법 문장 아님) | 전 |
| 〃 무대 예문 | 지은 영어 문장 | `lib/csat/imprint/samples.ts GATE` (원장 아님 · 기출 원문 아님) | 전 |
| `components/csat/theater/LedgerProcess.tsx` 걸음 띠 | 걸음 이름 | `criteria.<type>.method[].say` | 전 |
| `components/csat/theater/ProcessReveal.tsx` 줄 그림 | 「내가 짚은 곳」 · 「근거 자리」 · 기기 문제지 원문 | 라벨 — 제외 · 원문은 학습자 기기에서만(D15) | 뒤 |

판단 전 조각(`sliceOfCriteria`)에 `essence` 를 더했다 — 유형 수준 문장이라 문항 정답이 아니다. 오답 물음 · 통념 · 조건 · 한 줄은 그대로 공개 뒤(`lureBundleOf`)에만 실린다(`chunk-leak.mjs` 로 확인).
