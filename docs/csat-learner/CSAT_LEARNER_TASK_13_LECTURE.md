# 지시 13 — 강의 대본 맞춤 뒤처리 (검증 → 관문 화면 → 도장 말 통일)

> **11:20 갱신**: 실서버 로그인 흐름 확인(AUDIT §12)과 2024 · 2026 회차 정비 · 문장 전수 검토(§13)까지 끝났다. 작업 세션에 남은 것은 — ① 한국어 음성이 있는 브라우저에서 대문 「소리로 보기」 듣기 ② §13 원장 항목 둘을 PROGRESS 「결정 필요」에 올리기. **대본 파일(`items/*.json` · `bundles/*.lecture.json`)을 다시 쓰지 말 것.**
>
> **10:10 갱신**: 「조건 갈래 맺음」 3문항 · §0-5 도 끝났고, 실제 앱 미리보기(`/dev/csat-gate/flow`)에서 시작 → 관문 → 첫 문항을 1440 · 375 로 걸었다. 남은 일은 AUDIT §10 의 넷뿐 — 작업 세션은 ① ② 를 PC 실서버에서 확인하고 어긋나면 고친 뒤, ④ 를 PROGRESS 「결정 필요」에 올린다.
>
> **09:40 갱신**: ⓐ 의 `item-check.mts`(Node 20 · 27회차)와 기출분석 영역 타입 검사, 관문 흐름 테스트도 끝났다(AUDIT §8). 정말 남은 것 — PC 실서버에서 로그인한 채 관문 → 첫 문항 · 대문 「소리로 보기」 단추를 눈으로 확인 / 「조건 갈래 맺음」 3문항(R-PURPOSE 18번들) 판단 / §0-5 / AUDIT §5 원장 항목.
>
> **09:25 갱신**: ⓒ 대문 필름 소리 · ⓓ ItemFlow 관문 · ⓔ 묶음 강의 되풀이도 검수 세션이 끝냈다(AUDIT §7 · 미리보기 `/dev/csat-gate`). 남은 것은 ⓐ ⓑ 와 로그인 흐름 실화면 확인뿐이다.
>
> **09:05 갱신**: §0 의 1~4, §1(묶음 흐름 첫 판), §3 은 검수 세션이 끝냈다(AUDIT §6). 남은 일 — ⓐ PC 에서 `item-check.mts` 가 그대로 도는지 · 앱 전체 tsc · 실화면 1440 · 375 로 관문 확인(토큰 · 여백을 실제 화면에 맞춤) ⓑ §0-5 disclosure digest ⓒ §2 대문 필름 소리 ⓓ 단독 문항 흐름(ItemFlow)에도 관문 ⓔ 묶음 강의의 되풀이 문장 점검. 이미 있는 `TypeGate` 를 다시 만들지 말 것.

배경과 수치는 `docs/csat-learner/LECTURE_SCRIPT_AUDIT_1223.md`. 검수 세션이 대본 · 검사기 · 도장 말을 이미 고쳤다. **다시 쓰지 말고 검증부터.**

## 0. 먼저 검증 (막히면 고치고 PROGRESS 에 적는다)
1. `pnpm --filter web exec tsc --noEmit` — 새 파일 `lib/csat/method/gate-lectures.ts`, 고친 `lib/csat/bundles/model.ts`.
2. `vitest`: `bundles/__tests__/chart-01.test.ts` · `items/__tests__/no-stamp.test.ts` · `components/csat/bundle/__tests__/BundleFlow.test.tsx` (기대값을 도장 말로 바꿔 둠) + 강의 · 원장 테스트 전부.
3. `item-check.mts` 를 29회차에 돌린다(`trapIssues` 규칙이 바뀌었다). 새로 뜨는 오류는 회차 · 문항 · 메시지로 모아 PROGRESS 에. 「이름표 끝」 규칙(`TRAP_END_NAMES`)에 도장 말을 넣을지는 결과를 보고 정한다.
4. `python3 scripts/csat/bundle-drain/lure-say/audit.py` · `python3 scripts/csat/gate-lecture/check.py` 는 0 이어야 한다.
5. `disclosure-data.json` 의 digest 가 강의 문자열에 걸려 있으면 다시 만든다(오답 조각만 바뀌었고 `open` 은 keep 몇 곳뿐).

## 1. 관문 화면 (A2 를 이 대본으로)
`start → gate → item0`. `getGateLecture(typeId)` 큐 넷을 `FragmentPlayer` 로, `made` 뒤 `pause` 두 갈래 물음. 틀리면 `made` 한 번 더. 유형마다 기기에 한 번, 그 뒤 「관문 다시 보기」. 판단 전 누설 금지 규칙 그대로. 1440 · 375 캡처.

## 2. 대문 필름 소리
`GateFilm` 장면이 바뀔 때 `entryCueOf(phase)`. 소리 없는 판(자막)도 같은 문장.

## 3. 도장 말 통일
`trapLabel` 을 찍는 화면 9곳을 `lureSay` 로. 키(갈래 원이름)로 쓰는 곳은 건드리지 않는다 — 보이는 글자만.

## 4. 결정 필요로만 적을 것
AUDIT §5 의 원장 항목 다섯. 원장은 손으로 고치지 않는다.
