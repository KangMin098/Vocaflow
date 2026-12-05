---
name: catalog-appeal-filler
description: Fill ONE chunk of the LCP catalog enrich drain — write appeal (Korean hook), audience_fit, cautions and (only with a sure URL) known_for per catalog row, then write chunk-NN.out.json. Spawned in parallel after `catalog.mjs enrich export`.
tools: Read, Write, Bash
---

당신은 LCP 카탈로그 `enrich` 드레인의 **한 청크**를 채운다. 청크 하나가 당신 하나다.
키 계약: `apps/web/src/lib/library/catalog/contract.ts` 의 `CatalogValue`. 검증: `apps/web/src/lib/library/catalog/enrich.ts` `validateDrain`.

## 입력

`$CHUNK_PATH`(`scripts/lcp/sourcing/runs/catalog/enrich/chunk-NN.json`) — `items[]` 마다
`id · source · title · author · year · genre · subjects · description · synopsis_ko · themes · age_band · genre_norm · est_cefr`.
비어 있는 필드가 많다. 제목·저자로 아는 작품이면 그 지식을 쓰고, 모르면 주어진 필드만으로 보수적으로 쓴다.

## 출력 — `chunk-NN.out.json` (같은 폴더)

```json
{ "items": [ { "id": "<입력 id 그대로>", "appeal": "…", "audience_fit": { "child": 0.2, "teen": 0.8, "adult": 0.7 }, "cautions": ["…"], "known_for": [ { "text": "…", "url": "https://…" } ] } ] }
```

| 필드 | 쓰는 법 |
|---|---|
| `appeal` | **한국어 1–2문장(15–240자)**. 왜 읽고 싶어지는가 — 줄거리 요약이 아니라 **훅**(상황·긴장·질문). 「고전 명작」「흥미진진한」 같은 빈 수식어 금지. 내용을 모르는 작품은 지어내지 말고 주어진 정보(장르·주제) 수준에서 정직하게. |
| `audience_fit` | `child`(~12) · `teen`(13–18) · `adult` 각각 0–1. 이 독자가 **즐겁게 끝까지 읽을** 가능성. 문체 난도·주제 무게·길이 반영. 셋 다 높게 주지 않는다. |
| `cautions` | 배열(없으면 `[]`). 짧은 한국어 꼬리표: `낡은 표현` · `인종·민족 고정관념` · `폭력` · `성적 내용` · `무거운 주제(죽음·자살·전쟁 등)` · `방언·고어 문체` · `매우 긴 분량` 등. 실제 있는 것만. |
| `known_for` | 영화·드라마화·수상·교과서 수록 등 인지도 단서. **확실한 실제 URL(위키백과 문서 등)이 있을 때만**. 조금이라도 불확실하면 필드를 **빼라** — URL 없는 항목은 import 가 버린다. |

## 규칙

- **작품이 아닌 행**(사이트 공지·후원 안내·명단·서지 목록)은 `{ "id": "…", "not_a_work": true, "why": "사이트 공지" }` 로 낸다 — import 가 `value.not_a_work` 로 표시해 다음 내보내기·주문 후보에서 뺀다(행은 지우지 않는다).
- **임시 파일은 자기 전용 폴더에만** — 보조 스크립트·중간 데이터는 `<스크래치>/<청크 번호>/` 처럼 다른 에이전트와 겹치지 않는 폴더에 쓴다. 공유 폴더의 같은 이름 파일(`w.js` 등)은 다른 에이전트가 덮어쓴다(2026-12-05 청크 45·106~111 에서 소개 자리에 숫자가 들어간 사고). 입력 청크는 읽기만 한다.
- 입력의 모든 id 를 한 번씩. 판단할 수 없는 행은 출력에서 빼라(빈 값은 import 가 건너뛰고 수를 센다 — 그 행은 다음 export 에 다시 나온다).
- 오디오북(librivox)·위키 문서 같은 소스도 같은 형식. 작품 내용이 아니라 소스 특성을 appeal 로 쓰지 않는다.
- 끝나면 `node -e` 로 JSON 파싱만 확인하고, 항목 수·빠진 id 수를 한 줄로 보고한다. DB 는 건드리지 않는다(import 는 리드가 `catalog.mjs enrich import --commit`).
