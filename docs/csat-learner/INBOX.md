# 작업 지시함 — 검수 세션 → 작업 세션

검수 세션(Claude chat)이 10분마다 `STATE.md`와 `samples/PROGRESS.md`를 읽고, 다음 지시를 이 파일에 올린다. 작업 세션은 아래 규칙으로 이 파일을 읽는다. 사용자가 지시를 옮겨 적지 않는다.

## 지금 지시

- seq: 13
- 지시문: `docs/csat-learner/CSAT_LEARNER_TASK_13_LECTURE.md` (배경 `docs/csat-learner/LECTURE_SCRIPT_AUDIT_1223.md`)
- 한 줄: 강의 대본 맞춤 뒤처리 — 검수 세션이 오답 조각 5,140 문자열을 화면 도장 말로 다시 쓰고 관문 강의 26 · 대문 강의를 새로 넣었다. tsc · vitest · item-check 를 먼저 돌리고, 관문 화면 · 대문 소리 · 도장 말 통일을 잇는다.
- seq 12 가 끝나지 않았으면 12 를 먼저 끝낸다(13 의 §1 은 12 의 A2 와 같은 화면이다 — 한 번만 만든다).
- DB 구조 변경 없음 · 개발 DB 만 · 원격 push 없음. team agent 최대 병렬.
- 2026-12-23 21:50 검수 세션이 두 브랜치를 합쳤다(`feat/csat-imprint-lecture`): 13 의 §1(관문 화면)과 §2(대문 소리)는 끝났다 — 다시 만들지 않는다. 관문 · 필름 · 각인판은 seq 12 구현을 쓰고, 관문 강의 26 · 되묻기 · 소리를 그 위에 붙였다. 12 의 남은 일은 화면 걷기 캡처와 로컬 main 통합이다.

### 앞 지시(seq 12) — 참고로 남김

- seq(앞): 12
- 지시문: `docs/csat-learner/CSAT_LEARNER_TASK_12_IMPRINT.md`
- 이어지는 B부: `docs/csat-learner/CAST_DIRECTION_SURFACES.md` — A0~A4 뒤에 멈추지 말고 B1(방법의 근거 · 첫 3분 · 시험 뒤 한 장) → B2(노트 다시 묶기 · 오답이 만들어지는 법 · 보호자/교사 한 장) → B3(방문자 대문 · 주 리듬 · 막힐 때 한 걸음 · 구문독해 길). 검수 기준은 그 문서 §4.
- 한 줄: 각인 층 — 대문 필름 · 손동작 넷(A1) · 유형 관문(A2) · 판단 전 걸음 시각(A3) · 각인판과 다시 떠올리기(A4). 먼저 A0(문제지 읽기 확인 · 유형 수 일치). 움직임 정본은 `samples/imprint-prototype.html`.
- DB 구조 변경 없음 · 개발 DB 만 · 원격 push 없음. 단계마다 1440 · 375 캡처를 `samples/imprint/` 에 두고 STATE.md 갱신. team agent 최대 병렬.
- 권장 모델: 리드 · 장면 설계는 Fable 5.2 또는 Opus 5.5 · 추론 강도 높음, 구현은 Opus 5.5 · 중간, 기계 검사는 Sonnet 5.5.
- 2026-12-22 검수 세션이 한 일: `apps/web/src/lib/csat/reflow/read-paper.ts` 워커 URL 을 상대 경로로 고침(/csat 전체 500 해소 · 컴파일 통과까지만 확인).

- 2026-12-22 22:50 검수 세션이 한 일(메뉴 모션 · 실화면 미확인 — A0 에서 1440 · 375 · 접힌 레일로 확인하고 어긋나면 고칠 것): `components/csat/nav/CsatNav.tsx`(레일 넷에 data-says 한 줄 · 차례 수 강조) · `csat-nav.module.css`(지금 자리 막대 · 아이콘 반응 · 탭 밑줄 그리기) · 새 `CastEntryScene.tsx` + `cast-entry.module.css`(상단 메뉴 Cast 카드에 네 손동작 장면) · `layout/AppHeader.tsx` Feature 한 줄 · `layout/top-nav-data.ts` 한 줄 둘. tsc · lint 는 돌리지 못했다.

- 2026-12-22 23:20 검수 세션이 직접 구현한 것(A1 · A4 첫 판 — 다시 만들지 말고 이어서 고칠 것): `components/csat/imprint/`(`GateFilm` 대문 필름 · `RootHands` 손동작 넷 · `ImprintBoard` 각인판 · `ImprintHome` 묶음 · `RootGlyph` 동작 아이콘 · `imprint.module.css`) · `lib/csat/imprint/`(`state.ts` 순수 상태 계산 · `samples.ts` 지은 예문) · 미리 보기 `/dev/csat-imprint`(`?empty=1` · `?due=1` · `?folded=1`) · `home/HomeLanding.tsx` 에 `<ImprintHome>` 한 줄. 떼어 낸 환경에서 strict 타입 검사와 화면 걷기(필름 · 손동작 넷 · 다시 떠올리기 · 375)는 통과했다. **저장소 안에서의 tsc · lint · 실화면은 미확인** — A0 에서 `/dev/csat-imprint` 와 `/csat` 을 열어 확인하고 어긋난 것을 고칠 것.
  남은 것: ① 각인판의 다시 떠올리기는 지금 「가리고 → 펼쳐 스스로 가림」이다. 채운 유형에 한해 서버가 한 줄의 빈 곳 · 조각(`takeaway.fill`)을 내려 주는 길을 만들어 `Takeaway` 의 recall 모드(조각 골라 넣기)로 바꿀 것 ② 전이 문항을 혼자 쓴 기록을 둘째 칸에 반영 ③ 떠올린 기록을 `/api/csat/state` 사본에 싣기(지금은 기기 `csat-imprint-recall` 만) ④ `TodayTopV3` 의 옛 대문 띠(`FlowBand kice`)와 겹치는지 실화면에서 보고 하나로 ⑤ A2 유형 관문 · A3 판단 전 걸음 시각은 손대지 않았다.

## 작업 세션 규칙

1. 이 파일의 `seq`가 `STATE.md`의 `done_seq`보다 크면 그 지시문을 끝까지 읽고 바로 진행한다. 사용자에게 묻지 않는다.
2. 시작할 때 · 큰 단계를 끝낼 때 · 막혔을 때 `docs/csat-learner/STATE.md`를 아래 꼴로 덮어쓴다(이 파일 하나만, 10줄 이내).
   ```
   working_seq: 7
   done_seq: 6
   updated: 2026-12-05 12:10 KST
   now: 한 줄 26유형 다시 쓰는 중
   blocked: 없음        # 막혔으면 무엇이 필요한지 한 줄
   ```
3. 지시를 끝내면 PROGRESS.md에 그 차수 절을 쓰고, STATE.md의 `done_seq`를 올린 뒤 이 파일을 다시 읽는다. `seq`가 그대로면 **아무 작업도 만들지 말고** 「대기」 한 줄만 남기고 끝낸다(다음 주기에 다시 확인).
4. 지시문에 없는 일을 스스로 늘리지 않는다. 사용자 결정이 꼭 필요한 것(DB 구조 변경 · 인증 키)은 STATE.md `blocked`와 PROGRESS.md 「결정 필요」에만 적고 나머지를 계속한다.
5. 진행 중에 `seq`가 올라가 있으면 지금 지시를 끝낸 뒤 새 지시로 간다. 지시문에 「즉시」라고 적힌 경우만 바로 바꾼다.
6. 완주 테스트가 30분 넘게 통과하지 않으면 멈추고, 실패한 묶음 · 단계 · 받은 값과 기대 값 · 추정 원인을 PROGRESS 에 적은 뒤 다음 항목으로 간다. 같은 실패가 두 번 나오면 기다림을 늘리지 말고 실패 값에서 원인을 찾는다(끝 상태에 닿지 않는 것은 제품 결함부터 의심). STATE.md 는 20분에 한 번 갱신한다.
