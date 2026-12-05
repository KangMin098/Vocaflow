# 문항 자료 규격 (item-v1) — 지시 10 · P1

> 이 규격은 문항 하나를 단독으로 열 때 필요한 자료(장면 · 「이번 문항」 · 강의)를 정한다. 묶음(`bundles/*.json`)은 이 자료를 가져다 쓰고, 대조 · 기준 네 칸만 더 갖는다.
> 형식은 `apps/web/src/lib/csat/bundles/model.ts` 의 `BundleItemNote` 를 그대로 따른다. 새 필드는 아래에 표시한 것뿐이다.
> 검사기: `apps/web/scripts/csat-lecture/item-check.mts`. DB 에는 쓰지 않는다. 자료는 저장소에 커밋되는 JSON 이다.

## 1. 저장 위치와 결속

- 파일: `apps/web/src/lib/csat/items/<회차>.json`. 회차는 문항 id 의 `#` 앞이다(`2026` · `M2609` …). 한 파일이 한 회차의 독해 문항을 모두 담는다.
- 작업 중 인계: `scripts/csat/bundle-drain/<회차>/`. export 하면 `input.json`(원천), 작성조는 `items.out.json`, 심사조는 `review.json` 을 둔다. 검사를 통과한 것만 위 파일로 옮긴다.
- 원천(`--source`)은 `case-line-export.mts` 형식이다(읽기 전용 DB export): 결속 · 지문 문장(0부터 k) · 선지 · 정답 · locus · choice_analysis.

```jsonc
{ "exam": "2026", "spec": "item-v1",
  "items": { "2026#18": {
    "type_id": "R-PURPOSE",
    "analysis_version": 4,          // 결속 — 최신 발행 분석 판본과 다르면 적재 거부
    "passage_sha": "1a2b3c4d5e6f",  // 결속 — sha256(passage) 앞 12자, 다르면 적재 거부
    "source_bundle": "purpose-01",  // 선택 — 묶음에서 옮겨 온 자료면 그 묶음
    "noStamp": true,                // 선택 — 함정 이름 도장 없음(아래 「도장 없는 문항」)
    "note": { /* §2 */ },
    "case_line": { "cue": "…", "evidence": [5], "quotes": [] },
    "lecture": { "spec": "v2.2", "open": {…}, "transform": {…}, "lures": { "1": { "long": {…}, "short": {…} } } }
  } } }
```

## 2. 장면 자료 `note` — 모든 유형 공통

| 필드 | 뜻 | 규칙 |
|---|---|---|
| `evidence` | 근거 단위 — 정답을 정하는 지문 문장 번호(0부터) | 분석 근거(locus 인용이 든 문장) 안. 벗어나면 `accept_evidence` 에 넣고 사유를 `lureHow` 가 아닌 리뷰에 적는다 |
| `accept_evidence` | (새 필드 · 선택) 분석 근거 밖이지만 근거로 받는 문장 | 심사조가 지문에 대고 승인한 것만 |
| `support` | 근거를 돕는 문장 | 선택 |
| `roles` | 문장마다 역할 낱말 | 장면이 문장 역할을 그리는 유형만 필수(§3) |
| `pairs.answer` | 변환 짝(정답) — `from`(지문, 영어면 6낱말 이하) → `to`(선지 말) · `k`(성분) | 1개 이상 |
| `pairs.lures[n]` | 오답 짝 — `from` · `to` · `k` · `kind`(바뀐 종류) · `keep`(그대로 간 말) | 오답마다 1개 이상, `kind` · `keep` 필수 |
| `lureSpots[n]` | 오답이 기대는 지문 문장 | 오답마다 |
| `lureHow[n]` | 오답이 어떻게 바뀌었는지 한 문장 | 오답마다. 함정 이름은 쓰지 않는다(이름은 분석에서만 온다) |
| `typeScene` | 유형 장면 추가 자료(model.ts `TypeScene`) | §3 표대로 |
| `gate` | 빈칸 관문(model.ts `BlankGate`) | 빈칸군만 |

**「이번 문항」 문장 `case_line`** — `cue` 한 문장 25~80자, 반말 서술 종결 · 감탄 없음, 정답 번호 · 정답 선지 문구(6자) 없음. `evidence` 는 0부터 센 지문 문장 번호. 줄 안의 영어는 전부 `quotes` 에 있고, 각 6낱말 이하이며 evidence 문장 안에 있다. 유형 한 줄(core/method)을 그대로 옮기지 않는다. 판단 뒤에만 보인다.

**함정 이름**은 문항 분석 `choice_analysis[n].trap` 에서만 온다. 자료에 따로 적지 않는다. **유형 한 줄**은 `takeaway.ts` 에서만 온다.

**도장 없는 문항 `noStamp`**(선택 · 2026-12-05) — 분석본 오답에 함정 이름(`trap`)이 비어 있는 문항(예: 2026#25 · 26 · 27 · 29 · 30)에만 `true` 로 켠다. 묶음의 `BundleDef.noStamp`(chart-01)와 같은 뜻이다. 켜면 ① 흐름 정의(`items/flow.ts` `itemFlowDef`)가 `noStamp` 를 싣고 공개 뒤 자료(`ItemReveal.noStamp`)를 거쳐 화면(`stampedTraps` — StudyItem · LureSet)이 함정 이름을 찍지 않는다. ② 검사기는 오답 조각에 분석 함정 이름을 요구하지 않고, 오히려 어떤 함정 이름(고정 어휘 · atlas)도 「함정」이라는 말도 금지한다. 오답 조각은 이름 대신 그 오답이 왜 맞는 진술인지(근거 값 · 성분 · 형태)를 말한다. 함정 이름이 있는 문항에는 켜지 않는다.

## 3. 유형군별 필수 필드

| 유형군 | 유형 | 장면 | 필수(공통 외) |
|---|---|---|---|
| 용건 | R-PURPOSE | 변환 장면 | `speechAct` |
| 판단 · 요지 | R-CLAIM · R-GIST · R-TOPIC · R-TITLE · X-TITLE | 변환(요지 뼈대) | `roles` · (주장) `typeScene{kind:'claim'}` |
| 함축 | R-IMPLY | 변환 | `frame` |
| 빈칸 | R-BLANK · X-BLANK · R-BLANK2 · X-BLANK2 | 빈칸 관문 | `gate` (두 칸은 칸마다 조건 — P5 장면) |
| 흐름 | R-IRRELEVANT · R-ORDER · R-INSERT · X-ORDER | 고리 장면 | `roles` · `pairs.answer[].hook`/`link` |
| 요약 | R-SUMMARY | 변환 | `pairs.answer` 칸마다(A · B) |
| 어법 | R-GRAMMAR | 변환 | `lureHow` 에 어법 포인트(고정 어휘) |
| 어휘 | R-VOCAB · X-VOCAB | 유형 장면 | `typeScene{kind:'vocab'}` |
| 일치 | R-FACT · X-FACT · R-NOTICE | 유형 장면 | `typeScene{kind:'fact'}` |
| 심경 · 지칭 · 도표 | R-MOOD · R-REFER · X-REFER · R-CHART | P5 새 장면 | (심경) `typeScene{kind:'mood'}` · (지칭) `typeScene{kind:'refer'}` · 도표는 원본 도표 미확인 시 값 없이 방법만 |

## 4. 단독 문항 강의 규격 (`lecture`)

- 화법은 `docs/csat-lecture/SPEC_V2.md` v2.2. 묶음 강의에서 **대조 조각을 뺀 꼴**이다: `open`(여는 말) · `transform`(근거 → 정답) · `lures[n].long` / `.short`(오답마다 긴 판 · 짧은 판).
- 길이(쉼 포함 초): open 25~45 · transform 50~75 · lure-long 24~60 · lure-short 5~20. 한 문장 45음절 이하.
- `transform` 의 끝 문장은 `takeaway.ts` 의 그 유형 `line` 과 글자 그대로 같다.
- 여는 말에 「여러분」(WRITER). 여는 말은 판단 전에 들리므로 정답 번호 · 정답 선지 문구를 말하지 않는다.
- 오답 조각은 분석의 함정 이름을 정확히 말하고, 다른 함정 이름은 말하지 않는다. 어법은 「함정」 대신 어법 포인트. `noStamp` 문항은 함정 이름 · 「함정」을 아예 쓰지 않는다(§2).
- **금표본 심사 뒤 보정(2026-12-05 · 탈락 4/13 = 31%)**: ① 위치를 서수(「넷째 문장」 · 「세 번째 단락」)로 말하지 않는다 — 화면이 `sentence:k` 강조로 위치를 보이므로 서수는 쓸모없고, 문장 세는 기준(대사 · 전달문 · 0/1)이 엇갈려 탈락 4건 중 3건이 서수 오류였다. 인용(However 뒤 문장)이나 내용(저울 문장 · 도서관 단락)으로 가리킨다. ② 여러 문항에 똑같이 되풀이되는 틀 문장(「정리해 볼게요」 · 「한 번 더 맞대 보세요」 · 「답은 근거와 끝까지 같은 쪽」 · 「먼저 혼자 판단해 보고」)을 쓰지 않는다. 조각마다 그 문항에서만 나오는 근거를 담는다. 다음 문항에 옮겨 쓸 방법(「다음에 ○○를 만나면 △△부터」)은 조건이 붙어 있고 그 문항 근거에서 나온 것이면 내용으로 친다. ③ 길이 하한을 낮췄다(open 30→25 · lure-long 40→24 · lure-short 12→5). 채우기 문장을 걷어 내자 오답 긴 판의 실제 내용은 25~32초, 짧은 판은 6~10초였다. 단독 문항 오답 조각에는 묶음의 대조가 없고, 짧은 판은 다시 듣기 뒤 한 줄 상기라서 묶음 하한을 그대로 두면 빈 문장을 낳는다. ④ 여는 말은 판단 전에 추론의 결론(누가 누구인지, 단락이 어떤 차례인지)을 흘리지 않는다 — 무엇을 볼지만 말한다.
- 영어 인용은 6낱말 이하, 지문과 8낱말 연속 일치 0. 실존 강사 이름 · 구호 · 금지 낱말 없음.
- **2차 심사 뒤 보정(2026-12-05 · 24문항 중 11/4 탈락)**: ⑤ 존댓말(해요체)만 쓴다 — 묶음 강의에서 옮긴 문항에 「이랬지 · 누구야? · 됐지?」 문답 반말이 남아 탈락했다. 학습자 속말은 「」 안에만. ⑥ 「이번 문항」 한 줄의 인용은 case_line.evidence 문장 안에 있어야 한다(밑줄 · 주어진 문장 · 빈칸 문장에 있으면 그 문장을 evidence 에 넣는다). ⑦ 단독 문항에 묶음 잔재(앞 문항 · 앞 글 · 두 문항 · 묶음)를 쓰지 않는다. ⑧ 같은 문장을 한 조각 안이나 같은 오답의 긴 판 · 짧은 판 사이에서 되풀이하지 않고, 회차 파일 안 두 문항 이상에 같은 문장(10자 이상, 유형 한 줄 제외)을 쓰지 않는다. ⑤~⑧ 은 검사기가 막는다.

## 5. 검사기

```
cd apps/web
npx tsx scripts/csat-lecture/item-check.mts --file src/lib/csat/items/<회차>.json --source <export input.json> [--id <문항>]
```

검사 항목: 서수 위치 · 틀 문장(회차 파일에 15자 이상 같은 문장 3번 이상) · 결속(판본 · 지문 해시 · 유형) · 근거 ⊆ 분석 근거(+accept_evidence) · 짝(정답 · 오답마다 kind/keep · lureHow) · 인용 6낱말 이하 · 지문에 있음 · 지문 8낱말 연속 일치 0 · case_line 규칙 · 끝 문장 = takeaway 한 줄 · 판단 전 누설 · 오답 긴/짧은 판과 함정 이름 일치 · 길이 · 금지 낱말 · 「여러분」. 하나라도 걸리면 그 문항은 탈락이고, exit 1.

시범(2026-12-05): purpose-01 의 3문항을 이 규격으로 옮겼다(`items/2026.json` · `M2609.json` · `M2706.json`). 2026#18 통과. M2609#18 은 여는 말에 「여러분」이 없어 탈락(묶음에서는 첫 문항만 불렀다). M2706#18 은 묶음의 전이 문항이라 강의 조각이 없어 탈락. 둘 다 단독 문항 규격으로 새로 써야 한다.

### 장문 세트의 누설 기준 (2026-12-05 금표본 심사 정리)
같은 지문을 쓰는 문항(예: 2026#41~45)의 강의에서 **다른 문항의 정답이나 판정 결론을 말하면 누설**이다(예: 제목 정답의 핵심어를 멈춤 질문의 답으로 세우기). 공유 지문 문장을 인용하거나 같은 사건을 언급하는 것은 자기 문항의 판정에 필요하면 누설이 아니다 — 세트는 지문을 함께 읽기 때문이다.
