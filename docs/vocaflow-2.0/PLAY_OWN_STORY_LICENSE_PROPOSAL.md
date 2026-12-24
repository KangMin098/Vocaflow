# 자체 이야기를 운영 권리 판정에 넣는 변경안

> 2026-12-24 · 어드민 세션 · 상태 **1안 적용(13차 · 사용자 결정 2026-12-24)** — 코드만, 데이터 쓰기 0. 남은 결정은 끝 「⑧ 남은 결정 — 권고안」.
> 처음 상태는 제안(코드·DB 변경 없음). 수치는 모두 같은 날 개발 DB `jajenrevcbmrpaliomxv` 읽기 전용 select 로 잰 값이다.
> 측정 스크립트(저장소 밖): scratchpad `r12/lic/measure.mts` · `art.mjs` · `writer.mjs`. 결과 파일 `r12/lic/measure-out.json`.
> 앞선 기록: [PLAY_ADMIN_PROGRESS ④](./PLAY_ADMIN_PROGRESS.md) 「자체 이야기 31권은 운영 권리 판정(`licenseOk`)에 자체 저작을 넣을지가 사용자·계약 결정」.

## ① 지금 `licenseOk` 가 받는 것

### 판정 함수 — [play-license.ts](../../apps/web/src/lib/play-factory/play-license.ts)

| 함수 | 줄 | 받는 것 |
|---|---|---|
| `normalizeCcBy` | [L7-L10](../../apps/web/src/lib/play-factory/play-license.ts#L7-L10) | 정규식 `^cc[\s-]+by[\s-]+v?<버전>$`(대소문자·공백·하이픈 변형) → `CC BY <버전>` |
| `playLicenseOk` | [L13-L15](../../apps/web/src/lib/play-factory/play-license.ts#L13-L15) | **CC BY 계열만**. 테스트로 고정된 통과 값은 `CC BY 4.0` · `CC-BY-4.0` · `cc-by-4.0` · `CC BY-4.0` · `CC BY 3.0` · `CC-BY-2.5`이다. 거부 값은 `CC-BY-NC-4.0` · `CC BY-NC 4.0` · `CC-BY-ND-4.0` · `CC BY-NC-SA 4.0` · `CC-BY-SA-4.0` · `CC BY-SA 3.0` · `CC0` · `Public Domain` · `All rights reserved` · 버전 없는 `CC BY` · `CC BY 4.0 NC` · 빈 값이다([play-license.test.ts L7-L27](../../apps/web/src/lib/play-factory/__tests__/play-license.test.ts#L7-L27)). |
| `OWN_WORK_LICENSE` | [L18](../../apps/web/src/lib/play-factory/play-license.ts#L18) | `'Vocaflow original (own work)'` — 자체 이야기 도구가 쓰는 정확한 문자열 |
| `openBookRightsOk(source, license)` | [L24-L26](../../apps/web/src/lib/play-factory/play-license.ts#L24-L26) | `playLicenseOk(license)` **또는** (`source === 'manual'` 이고 `license.trim() === OWN_WORK_LICENSE`) |

### 권리 판정이 쓰이는 곳

| 자리 | 줄 | 쓰는 함수 | 자체 이야기 |
|---|---|---|---|
| 재고 `StockBook.licenseOk` (운영 열림 · 개발 열림 앞단) | [band-stock-server.ts L69](../../apps/web/src/lib/play-factory/band-stock-server.ts#L69) | `playLicenseOk(b.license)` | **거부** |
| 재고 `open` (읽어 줄 책·그림 산책 관문, 계약 판 11) | [band-stock-server.ts L66](../../apps/web/src/lib/play-factory/band-stock-server.ts#L66) | `openBookRightsOk(b.source, b.license)` | 통과 |
| 개발 발행 — 읽어 줄 책·그림 산책 관문 | [dev-release-server.ts L39](../../apps/web/src/lib/play-factory/dev-release-server.ts#L39) | `openBookRightsOk` | 통과 |
| 개발 발행 — 이끎 관문 | [dev-release-server.ts L75](../../apps/web/src/lib/play-factory/dev-release-server.ts#L75) | `playLicenseOk` | 거부 |
| 운영 이끎 발행 관문 `guideGateFor` | [book-shelf-server.ts L265](../../apps/web/src/lib/play-factory/book-shelf-server.ts#L265) | `playLicenseOk` | 거부 |
| 아이용 판정 대기열 `rightsOk` | [kid-judge.ts L50-L52](../../apps/web/src/lib/play-factory/kid-judge.ts#L50-L52) | `playLicenseOk` | 거부. 대상 원천 목록 [L11](../../apps/web/src/lib/play-factory/kid-judge.ts#L11)에 `manual` 이 없어 원래 대상이 아니다. |
| 스크립트(읽기 전용 점검) | `scripts/play/today-prep/readiness.mts:141` · `20261219/clear25.mjs:78` · `scripts/kids/voice/slate-directions.mjs:23` · `curation/runs/20261219-*/pool.mjs:57`·`cand.mjs:27` | `playLicenseOk` | 거부 |
| (별개) 영상 원천 판정 `assessStarter` | [play-readiness.ts L152](../../apps/web/src/lib/play-video-sources/play-readiness.ts#L152) | 원천 정책 `policy.licenses` 목록 | **책과 무관**(영상 원천). 이번 변경 대상이 아니다. |

### 판정 순서 — [band-stock.ts](../../apps/web/src/lib/play-factory/band-stock.ts)

1. `unmet(b, env)` [L92-L100](../../apps/web/src/lib/play-factory/band-stock.ts#L92-L100):
   - 개발이고 `b.open` 이 있으면 먼저 운영 조건 `unmetLegacy(b,'prod')` 이 비었는지 본다. 비었으면 바로 열림이다([L94](../../apps/web/src/lib/play-factory/band-stock.ts#L94)).
   - 비지 않았으면 관문 판정 `open.reasons` 를 쓴다. 이 판정의 권리는 `openBookRightsOk` 이다. 그 관문으로 개발 발행된 표시(`dev_gates`)도 있어야 한다.
   - 운영은 언제나 `unmetLegacy(b,'prod')` 로 판정한다.
2. `unmetLegacy` [L102-L110](../../apps/web/src/lib/play-factory/band-stock.ts#L102-L110)은 조건 넷을 차례로 본다.
   - ① `kids_rights` = `ageBand === 'kids' && licenseOk` ([L104](../../apps/web/src/lib/play-factory/band-stock.ts#L104)).
   - ② `narration` = 또렷한 벌이 모든 문장에 있다.
   - ③ `usage` = 운영은 사용자 확정, 개발은 두 AI 일치도 받는다.
   - ④ `gate` = 운영은 꾸러미 `approved` + `release prod` 이다.
3. 그림 산책은 `walkUnmet` 으로 판정한다. ②를 뺀 셋이다([L118-L121](../../apps/web/src/lib/play-factory/band-stock.ts#L118-L121)).

**결론**: 개발 열림은 이미 자체 이야기를 받는다(계약 판 11 · [PLAY_CONTRACT_HANDOFF §31](./PLAY_CONTRACT_HANDOFF.md) 「두 관문의 ① 권리는 `openBookRightsOk` … 이끎 관문·kid-judge 의 권리(`playLicenseOk`)는 넓히지 않는다(2026-12-22 5차)」). **운영 열림만** `licenseOk = playLicenseOk` 이라 자체 이야기가 ① 에서 늘 막힌다.

### 자체 이야기 책 행의 권리 칸 — DB 실측

| 칸 | 값 (자체 이야기 87행 전부) |
|---|---|
| `source` / `source_id` | `manual` / `own-island1-*` 30 · `own-unitfit-*` 31 · `own-unitfit2-*` 26 |
| `license` | `Vocaflow original (own work)` 87 |
| `author` | `Vocaflow` 87 |
| `copyright_safe_in_kr` | **`false` 87**. 넣기 SQL 은 `true` 로 썼다(`build-books.mts:62` · `build-unit-fit.mts:75`). 그러나 트리거 `lb_compute_kr_safe` 가 이 값을 다시 계산한다(`supabase/migrations/20260605120000_copyright_gate_us_license.sql` L19-L36). 트리거는 `license` 가 `%public domain%`·`PD%`·`CC%` 일 때만 참으로 둔다. |
| `age_band` / `status` | `kids` 87 / `ready` 87(발행 아님) |
| `curation_metadata` 키 | `own_story` 87(그중 `play_usage` 도 있는 행 79). 권리·출처·저작자·AI 관련 이름의 키(`rights`·`license`·`attribution`·`credit`·`provenance`·`ai_*` 등)는 **0** |
| `own_story.review` | 87행 모두 `kind: 'ai_review'` 와 두 모델 계열(Claude 계열 + GPT/Codex 계열)이다. 글쓴이 모델을 적은 `review.writer` 는 유닛 맞춤 57행(`own-unitfit` 31 · `own-unitfit2` 26)에만 있고, `own-island1` 30행에는 없다. |
| 쪽 그림 `illustrations[]` | 629쪽 모두 `book-reader-assets/own-stories/…` 에 있다. 출처 기록이 붙은 정도는 아래와 같다. 쪽 수를 합하면 629를 넘는데, `art` 와 `words` 를 함께 가진 쪽이 있어서다. |

`illustrations[]` 출처 기록의 세부:

- `art` 기록이 있는 쪽은 72쪽이다. 값은 `{kind:'scene', source:'Vocaflow-play-papercut art-src/game/story', png_sha256}` 꼴이다.
- `words` 가 있는 쪽은 582쪽이다. 앱 낱말 그림 칸 `PLAY_WORDS picture` 를 합성한 쪽이다.
- **둘 다 없는 쪽은 42쪽**이다(`own-island1` 30 · `own-unitfit` 12). 장면 원화 아틀라스를 잘라 쓴 쪽이다. 쪽 행에는 원화 출처가 없다.

## ② 제안

### 1안(권장) — 운영 재고의 `licenseOk` 를 열리는 책 관문 권리와 같은 함수로

- [band-stock-server.ts L69](../../apps/web/src/lib/play-factory/band-stock-server.ts#L69)를 바꾼다. 지금은 `licenseOk: playLicenseOk(b.license)` 이고, 바꾼 뒤에는 `licenseOk: openBookRightsOk(b.source, b.license)` 이다.
- 자체 저작물로 인정하는 조건은 이미 정해 둔 것을 그대로 쓴다. `source = 'manual'` 이고 `license` 가 정확히 `Vocaflow original (own work)` 여야 한다. 새 라이선스 값을 만들지 않는다.
- 이끎 관문(`guideGateFor` · 개발 이끎)과 kid-judge 는 넓히지 않는다. 5차 결정을 그대로 지킨다.

근거:

1. **판정이 하나로 모인다.** 지금은 같은 책을 두고 개발 관문(L66)은 「권리 통과」, 운영 재고(L69)는 「권리 실패」로 센다. 재고 표의 운영 열(`unmet(b,'prod')`)과 개발 열이 같은 책의 권리를 서로 다르게 말하는 상태다. 1안은 이미 승인·통합된 계약 판 11의 정의(5차)를 운영 열에도 적용할 뿐이다.
2. **데이터 쓰기가 없다.** 87행 모두 이미 정확한 표기를 가지고 있다(실측). 다른 원천은 이 표기를 쓰지 않는다. 오인 통과는 `source manual` 과 정확한 문자열을 함께 요구해서 막는다. 테스트 [play-license.test.ts L30-L39](../../apps/web/src/lib/play-factory/__tests__/play-license.test.ts#L30-L39)가 이를 지킨다: `storyweaver` + 같은 문자열은 거부, `'Vocaflow original'` 은 거부.
3. **운영으로 새는 길이 없다.** 바뀌는 것은 운영 열림의 조건 ① 하나다. ③ 사용자 쓰임 확정과 ④ 꾸러미 `approved` + `release prod` 는 그대로 사람 결정으로 남는다. 그래서 이 변경만으로 운영에 열리는 책은 0권이다(③ 실측).
4. **AI 보조 사실은 이미 기록돼 있다.** `own_story.review.kind = 'ai_review'`(87행)와 `review.writer`(57행)가 있다. 기록을 추가하는 일은 2안 또는 별도 결정으로 둔다.

### 대안(2안) — 자체 저작 출처 증명을 함께 요구

1안의 조건에 더해, 책 행 `curation_metadata.own_story` 에 출처 기록이 있을 때만 통과시킨다. 기록 모양의 예:

```json
"provenance": {
  "credit": "everyEn(Vocaflow) 자체 제작",
  "text": { "ai_assisted": true, "writer": "<모델>", "review": "ai_review" },
  "art":  { "own": true, "pages_with_source": <쪽 수> }
}
```

조건은 세 가지다.

- `credit` 이 있어야 한다.
- `text.ai_assisted` 가 불리언이어야 한다.
- 뺀 쪽을 제외한 모든 쪽에 그림 출처(`illustrations[].art` 또는 `words`)가 있어야 한다.

새 함수(예: `ownWorkProvenanceOk`)를 `play-license.ts` 에 두고 `openBookRightsOk` 와 `licenseOk` 가 같이 쓴다.

- 장점: 운영 노출 전에 「누가 썼는가 · AI 보조 여부 · 그림이 자체 원화인가」를 기계가 확인한다. 외부에 공개하거나 표기를 요구받을 때 근거가 책 행에 있다.
- 단점:
  - **데이터 쓰기가 필요하다**(승인 대상). 87행에 jsonb 키 하나를 더해야 한다.
  - 출처가 없는 42쪽(`own-island1` 30 · `own-unitfit` 12)은 원화 기록(`scripts/kids/story-productions/` · `*image-prompts.json` 의 해시)과 대조하는 작업이 먼저 필요하다.
  - `openBookRightsOk` 도 좁아진다. 쓰기 전에는 지금 개발에 열린 자체 이야기 31권이 개발에서 닫힌다.
  - 계약 판 11 정의를 고쳐야 한다(앱 세션과 합의 필요).

권장은 1안이다. 2안은 운영 공개 전에 표기 의무를 계약으로 정할 때 추가한다(⑦).

`author` 를 `Vocaflow` 에서 `everyEn(Vocaflow) 자체 제작` 으로 바꾸는 일은 화면 표기 문제다. 권리 판정의 조건이 아니므로 1안에 넣지 않는다. 바꾼다면 87행 UPDATE 이고 승인 대상이다.

## ③ 바뀌는 판정 (1안 · 재고에 든 자체 이야기 79권)

재고(`loadStockBooks`)에 든 책은 원문판 꾸러미가 있는 책 681권이다. 그중 자체 이야기는 79권이다. 꾸러미가 없는 `own-island1` 8권은 재고에 없다.

| 묶음 | 권 | 꾸러미 상태 | `licenseOk` | 운영 못 채운 조건 (전 → 후) | 운영 열림 | 개발 열림 |
|---|---|---|---|---|---|---|
| `own-island1` | 16 | 개발 발행 | false → **true** | kids_rights·usage·gate → usage·gate | 0 → 0 | 16 → 16 |
| `own-island1` | 6 | 초안 | false → **true** | kids_rights·narration·usage·gate → narration·usage·gate | 0 → 0 | 0 → 0 |
| `own-unitfit` | 15 | 개발 발행 | false → **true** | kids_rights·usage·gate → usage·gate | 0 → 0 | 15 → 15 |
| `own-unitfit` | 16 | 초안 | false → **true** | kids_rights·narration·usage·gate → narration·usage·gate | 0 → 0 | 0 → 0 |
| `own-unitfit2` | 26 | 초안 | false → **true** | kids_rights·narration·usage·gate → narration·usage·gate | 0 → 0 | 0 → 0 |
| **합** | **79** | draft/dev 31 · draft/prod 48 | **79권 false→true** | `kids_rights` 79 → 0 | **0 → 0** | **31 → 31** |

- 표의 「개발 발행」은 꾸러미 `draft` + `release dev`, 「초안」은 `draft` + `release prod` 표시이며 운영 승인은 아니다.
- 여전히 막는 것 — 운영:
  - ③ 쓰임 사용자 확정: 79권 모두 없다. 두 AI 일치는 개발에서만 센다.
  - ④ 꾸러미 `approved` + `release prod`: 79권 모두 없다.
  - ② 낭독: 48권은 또렷한 벌이 모든 문장에 없다.
- 여전히 막는 것 — 운영 이끎 발행(`guideGateFor`): `playLicenseOk` 를 그대로 쓰므로 자체 이야기는 계속 거부된다. 1안이 의도한 결과다.
- 여전히 막는 것 — Play 원천 연결(`platform-sources.ts` [L59](../../apps/web/src/lib/play-factory/platform-sources.ts#L59)): 이 판정은 `copyright_safe_in_kr === true` 와 `status published` 를 요구한다. 자체 이야기는 87행 모두 `false`(트리거)이고 `ready` 다. 이 길은 `licenseOk` 와 별개라 1안으로 바뀌지 않는다.
- 개발 열림이 바뀌지 않는 까닭: 개발은 이미 `open`(`openBookRightsOk`)으로 판정한다. 운영 조건 전체를 채우는 지름길([L94](../../apps/web/src/lib/play-factory/band-stock.ts#L94))은 ④가 없어 79권 모두 타지 않는다.

## ④ 영향받는 책 수 (DB 실측)

| 항목 | 수 |
|---|---|
| `source manual` 전체 | 129 |
| 그중 자체 이야기(`source_id own-*`) | **87** (`own-island1` 30 · `own-unitfit` 31 · `own-unitfit2` 26) |
| 그중 재고에 든 것(꾸러미 있음) | **79** (`own-island1` 22 · `own-unitfit` 31 · `own-unitfit2` 26) |
| `licenseOk` false → true | **79** |
| 구간별 | 가 53(`own-island1` 22 · `own-unitfit` 31) · 나 26(`own-unitfit2`) · 다·라·열린 바다 0. 모두 읽어 줄 책이고 그림 산책은 0이다. |
| 개발 열림(전 = 후) | **31** — 전부 구간 가(`own-island1` 16 · `own-unitfit` 15) |
| 운영 열림(전 = 후) | **0** |
| 자체 이야기가 아닌 `manual` 책 | 42권(`reviewed-local:*`). 라이선스는 `CC BY-SA 3.0` 25 · `PD-US` 9 · 그 밖 PD/CC 8이다. 이 책들의 판정은 바뀌지 않는다. 정확한 자체 표기가 아니고, CC BY 판정도 이전과 같다. |
| 들여온 책(재고 중 자체 이야기 아닌 것) | 602권. `licenseOk` 바뀜 **0** · 운영 조건 바뀜 **0** · 개발 조건 바뀜 **0** · 개발 열림 17 → 17 |

[PLAY_ADMIN_PROGRESS ④](./PLAY_ADMIN_PROGRESS.md)의 「자체 이야기(유닛 맞춤 포함) 31」은 위 개발 열림 31과 같은 책이다. 오늘 잰 개발 열림 구간 가 48권 = 자체 이야기 31 + 들여온 책 17이다.

## ⑤ 바꿀 파일과 테스트 (1안 · 이번에는 바꾸지 않음)

| 파일 | 바뀔 줄 |
|---|---|
| `apps/web/src/lib/play-factory/band-stock-server.ts` | L69: `licenseOk: playLicenseOk(b.license)` → `licenseOk: openBookRightsOk(b.source, b.license)`. L8 import 에서 `playLicenseOk` 가 쓰이지 않게 되면 뺀다. |
| `apps/web/src/lib/play-factory/band-stock.ts` | 주석만 고친다. L4 「권리 통과(age_band kids · CC BY)」 → 「CC BY 또는 manual 자체 저작물(openBookRightsOk)」. L50 `licenseOk` 위에 같은 뜻의 한 줄 주석을 단다. |
| `apps/web/src/lib/play-factory/play-license.ts` | L20-L23 주석에 「운영 재고 `licenseOk` 도 이 함수」를 더한다. 함수 본문은 그대로다. |
| `apps/web/src/lib/play-factory/__tests__/play-license.test.ts` | 그대로 통과해야 한다. L40-L42 「이끎 관문 권리는 넓히지 않는다」는 계속 참이다. |
| `apps/web/src/lib/play-factory/__tests__/band-stock.test.ts` | `licenseOk` 는 입력 불리언이라 기존 기대값은 바뀌지 않는다. 계약 주석 한 줄을 추가할 수 있다. |
| `apps/web/src/lib/play-factory/__tests__/dev-open-band.test.ts` | 바뀌지 않는다(`licenseOk: true` 입력). |
| 새 테스트(권장) | `band-stock-server` 입력 매핑 테스트(가짜 client). 확인할 것은 셋이다. `manual` + `OWN_WORK_LICENSE` → `licenseOk true`. `storyweaver` + 같은 문자열 → false. `manual` + `CC BY-SA 3.0` → false. 지금은 `loadStockBooks` 를 직접 시험하는 테스트가 없다. |
| 문서 | [PLAY_CONTRACT_HANDOFF §31](./PLAY_CONTRACT_HANDOFF.md)의 ① 권리 줄에 「운영 재고 `licenseOk` 도 같은 함수」를 더한다. [PLAY_ADMIN_PROGRESS ④](./PLAY_ADMIN_PROGRESS.md) 표의 「아이용·권리」 사유를 지운다. |
| 그대로 둠 | `book-shelf-server.ts:265` · `dev-release-server.ts:75`(이끎) · `kid-judge.ts:51` · 점검 스크립트들(`readiness.mts` · `slate-directions.mjs` 등은 이끎·낭독 범위용 판정) · `play-readiness.ts`(영상) |

검증 범위(L2) — `pnpm --filter web exec vitest run src/lib/play-factory/__tests__/play-license.test.ts src/lib/play-factory/__tests__/band-stock.test.ts src/lib/play-factory/__tests__/dev-open-band.test.ts` + 새 매핑 테스트 + 바뀐 파일 tsc/eslint. 바꾼 뒤 `scripts/play/stock/band-stock.mts` 로 재고를 다시 재서 ③ 표(운영 0 · 개발 31 · `kids_rights` 0)와 맞는지 본다.

**데이터 쓰기:** 1안은 **없다**.

- 2안을 고르면 다음이 승인 대상이다(L4).
  - `library_books` 87행 `curation_metadata.own_story.provenance` 키 하나 추가(덮지 않음).
  - 42쪽 그림 출처 보충(`illustrations[].art` 키 추가).
- 표기 문구를 고르면 `author` 87행 UPDATE 가 승인 대상이다.
- `copyright_safe_in_kr` 를 자체 저작에도 참으로 하려면 트리거 `lb_compute_kr_safe` 를 바꾸는 마이그레이션이 필요하다. 이것은 별도 결정이고 L4다(⑦).

## ⑥ 되돌리기

- **코드(1안):** 그 커밋을 `git revert` 한다. L69가 `playLicenseOk(b.license)` 로 돌아가고 자체 이야기 79권이 다시 `kids_rights` 로 막힌다. 운영 열림은 전후 모두 0이라 되돌려도 아이 화면은 바뀌지 않는다.
  - 단, 되돌리기 전에 운영 발행(③·④ 충족)된 자체 이야기가 생겼다면 사정이 다르다. 되돌리면 그 책이 재고의 운영 열에서 빠진다. 앱 노출은 운영 관문(`approved`·`release prod`)이 정하므로, 해제가 필요하면 꾸러미 상태를 따로 되돌린다(승인 대상).
- **데이터(1안):** 쓰기가 없으므로 되돌릴 데이터도 없다.
- **데이터(2안):** 추가한 키만 지운다(`curation_metadata #- '{own_story,provenance}'` · `illustrations` 의 보충 `art` 키). 넣기 전에 87행의 `curation_metadata`·`illustrations` 를 scratchpad 에 백업하고 SQL·SHA 를 승인받는다.

## ⑦ 결정이 필요한 점

1. **(사용자) 자체 이야기를 운영 권리 통과로 볼 것인가.** 1안을 고르면 AI가 쓰고 두 AI가 검수한 자체 이야기가, 자체 원화와 함께 운영 권리 조건 ①을 통과한다. 그래도 운영 노출은 ③ 사용자 쓰임 확정과 ④ 꾸러미 승인이 따로 막는다.
2. **(사용자·계약) AI 보조 표기 의무.** 운영 화면이나 보호자 화면에 「AI 보조로 제작」 같은 표기가 필요한지 정해야 한다. 필요하면 2안의 `provenance.text.ai_assisted` 를 넣는다. 지금은 `own_story.review.kind = 'ai_review'` 만 있고, 글쓴이 모델은 57행에만 있다.
3. **(사용자) 저작자 표기 문구.** `author = 'Vocaflow'` 를 그대로 둘지, `everyEn(Vocaflow) 자체 제작` 으로 바꿀지 정한다. 바꾸면 87행 UPDATE 이고 승인 대상이다.
4. **(사용자·계약) 그림 출처 증명.** 42쪽은 책 행에 원화 출처가 없다. 운영 전에 출처 보충(2안)을 조건으로 둘지 정한다.
5. **(계약 — 앱 세션) 이끎 관문 권리.** 5차 결정은 이끎 관문에서 자체 이야기를 받지 않는 것이다. 이를 유지할지 정한다. 1안은 유지를 전제로 한다.
6. **(DB · L4) `copyright_safe_in_kr` 트리거.** 자체 저작물은 트리거 때문에 늘 `false` 다. 넣기 SQL 이 `true` 로 써도 다시 계산된다. 그래서 Play 원천 연결(`platform-sources.ts`)과 도서 발행 게이트에서 막힌다. 이 길도 열지는 마이그레이션이 필요한 별도 결정이다. 1안에는 들어 있지 않다.

## ⑧ 남은 결정 — 권고안 (13차) · **14차 사용자 결정: 다섯 모두 권고대로(2026-12-24)**

⑦-1 은 사용자가 1안으로 정했고 적용했다(`band-stock-server.ts` licenseOk = `openBookRightsOk(source, license)` · 시험 `__tests__/band-stock-server-rights.test.ts`). 나머지 다섯은 아래 권고대로면 「권고대로」 한 마디로 답하면 된다.

| # | 결정 | 권고안 | 까닭 한 줄 |
|---|---|---|---|
| 2 | AI 보조 표기 의무 | **보호자 화면·책 정보에만 「AI 도움으로 만든 이야기 · 두 AI 검수」 표기, 아이 화면엔 넣지 않음** — 운영 발행 전에 2안의 `provenance.text.ai_assisted` 키를 87행에 더함(승인 대상 L4) | 보호자가 알 권리는 지키고, 아이 읽기 화면은 방해하지 않는다 · 키 하나 더하기라 되돌리기 쉽다 |
| 3 | 저작자 표기 문구 | **`author = 'Vocaflow'` 그대로** | 지금 문자열로 권리 판정·화면이 이미 맞물려 있고, 바꾸면 87행 UPDATE(승인)만 늘어 얻는 것이 없다 |
| 4 | 그림 출처 증명(42쪽) | **운영 발행 조건으로 둔다** — 42쪽 출처 보충(`illustrations[].art`) 전에는 그 책을 운영에 올리지 않음 · 개발은 지금대로 | 그림 출처가 비면 운영에서 권리 질문에 답할 수 없다 · 개발 열림은 막지 않는다 |
| 5 | 이끎 관문 권리(앱 세션 계약) | **유지 — 이끎 관문은 `playLicenseOk` 그대로** | 1안이 이것을 전제로 하고, 이끎 자료는 자체 이야기에 아직 없어 넓혀도 열리는 책이 없다 |
| 6 | `copyright_safe_in_kr` 트리거(L4) | **이번에는 바꾸지 않음** — 자체 저작 도서를 일반 도서 발행 게이트에 올릴 필요가 생길 때 따로 마이그레이션 제안 | Play 열림은 이 칸을 쓰지 않고, 트리거는 모든 도서에 걸리는 공용 규칙이라 넓히는 위험이 이득보다 크다 |

**14차 결정 적용 상태(2026-12-24)**: 2·4 는 「운영 발행 전 조건」으로 둔다 — 지금 쓰기 0. 자체 이야기를 운영에 올리는 계획을 세울 때 (2) 87행+ `curation_metadata.own_story.provenance.text.ai_assisted` 키 더하기와 보호자 화면 표기, (4) 42쪽 `illustrations[].art` 출처 보충을 그 계획에 넣어 SQL·sha 승인을 받는다. 3·5·6 은 바꾸지 않는 결정이라 할 일이 없다.

