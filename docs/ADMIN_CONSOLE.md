# Admin Console

2026-12-17 교재 품질·소개 설계: [TEXTBOOK_QUALITY](./TEXTBOOK_QUALITY.md)를 적용한다. 시중의 같은 대상·목적·매체와 디자인/구성/설명/품질/학습자 가치/장점/교재·시리즈 PR을 비교하며, 기존 A1–A7 구조 지수와 교육 효과를 구분한다. 현재 A–D 시제품은 시장 비교 미실시다. 기획→샘플→독립 검수→부분 수정→상세 설명·PR의 근거를 같은 주문·개정에 연결하고, Remotion/Motion 설명은 실제 지원 기능의 시연으로 검토한다. 화면·점수 계산기·영상 구현 및 실제 비교는 이 설계 반영과 별도다.

2026-12-17 인증 로컬 연습: `/admin/csat/new/fast`의 「A–D 로컬 교재 샘플」은 `POST /api/admin/csat/local-sample`로 닫힌 교재 JSON을 검사하고 학생용·교사용 인쇄 HTML을 분리한다. 선택·원문 낱말 인출 후 해당 문항의 사전작성 해설을 비교한다. 내용 해시가 달라지면 피드백 요청을 거절한다. 활성 admin/curator·같은 Origin·JSON·600KB 제한을 유지하며 업로더의 원저작 진술을 권리·독립 검수 승인으로 승격하지 않는다. DB 쓰기·학습자 공급·숙달 기록은 없다. 기존 FAST의 명시적 `local_preview`만 `synthetic_original`과 `synthetic_demand=true` 묶음을 화면 미리보기로 처리하며(`local_export`는 거절, 파일 내보내기는 로컬 CLI), 일반 `preview|export`의 DB 현재 원천 재조회는 유지한다.

2026-12-17 교재 로컬 시제품: 공장 지도에서 새 기획·기존 1B 제작 팩·내용 검수로 바로 이동한다. `/admin/csat/new`는 시리즈/권과 함께 `wizard_step`·`units`를 주소에 보존한다(주문 등록·실행 영수증 아님). 1B import는 학생용 `sheet.html`과 별도 `teacher.html`을 출력한다. `factory-production-local.mts retry-export --packet <file> --output <base> --failed-ids <JSON 배열> --out <새파일>` 및 `retry-import --packet <file> --output <base> --retry <요청> --replacement <결과> --out <새파일>`는 반려 ID만 교체한다. 교체 결과는 `{retry_hash,items,author:{agent:<실제 세션 ID>,model,method}}`이며, 합친 `output`에 기존 검수를 재사용할 수 없다. 성공 활동 해시는 유지하고 재작성 세션은 `author.sessions`에 보존한다. 기록된 제작·편집 세션의 자기 검수는 1C/FAST에서 거절한다. 문자열 결속은 UID 인증이나 이름 위조 방지의 대체가 아니다.

`tsx --tsconfig apps/web/tsconfig.json scripts/textbook/everyen-samples.mts --out <새디렉터리>`는 실제 활성 카탈로그를 확인해 직접 작성한 합성 원문의 A(독해 2활동)·B(어휘 두 단계 각 3활동)·C(지도 연습 3활동)·D(구조 대조 2활동)를 비공개 HTML/JSON으로 만든다. C는 기존 1A/1B/FAST와 재고 해결기를 실행하지만 수요 reader·정책·자격/승인 입력은 명시적인 합성값이다. `synthetic_original`은 합성 수요에만 패킷을 만들며 1C 실등록을 차단한다. 새 디렉터리만 허용하고 기존 출력 덮어쓰기 없이 거절하므로 중단 후에는 원래 부분 산출물을 보존하고 새 경로로 재실행한다. `node scripts/textbook/everyen-sample-qa.mjs <디렉터리>`는 로컬 HTML의 키보드·좁은 화면·인쇄 영역을 검사한다. 이 샘플은 정규 권·실제 학습 실행기·수준 적합성·권리·발행·납품·교육 효과 승인이 아니다. 원문 전처리는 원본 해시와 UTF-16 좌표를 보존하며 줄바꿈만 정규화하고 중복/결함을 표시한다. 자동 삭제·공유 DB 변경은 없다.

2026-10-31 학습지도 관리: `/admin/csat/learning-map`은 학습자·진단 영역의 교육체계 / 학습 구성 / 개정·적용 / 운영 확인 네 탭이다. 현재 정의를 복사해 초안을 저장하고, 연결·기존 기록 대응 검사를 거쳐 관리자 검수 기록 후 적용한다. 저장은 검수를 해제하며 수정·적용·복귀는 낙관적 버전과 기준 적용판을 확인한다. 검수 기록은 독립 검수나 교육 효과 입증이 아니다. 영역·TASK·관계·학습자 설명·자료·묶음은 개정할 수 있고, 새 관계는 설명용이며 새 채점·추천 엔진은 코드·평가 검증이 필요하다. 기존 제작·검수·진단 화면을 재사용한다. 도움말은 `lib/admin/help/learning-map.ts`다.

학습자에게는 서버의 허용 필드 투영만 제공한다. 적용판이 있으면 단일 지도의 현재 판으로 읽고, 기존 확인·계획은 `map_legacy=1` 경로로 당시 엔진을 유지한다. `/csat/map-plan`은 새 묶음의 설명·연습 자료 계획을 기존 추가 전용 계획 저장소의 `ws.managed-*` 이름공간과 `map-<release UUID>` 기준으로 저장한다. 방문·계획 저장을 성취로 세지 않는다. 새 판 복귀 후에도 이전 계획과 판본이 남고 동일 성공 요청 재시도는 현재판 검증보다 먼저 원래 영수증을 반환한다. 학습자 화면에는 연구 검수 원장·내부 커버리지·관리 출처를 보내지 않는다. 실제 학습 효과는 미검증이다.

저장 구조는 사용자 승인 SQL `20261031111609_csat_map_management.sql`로 개발 DB에 설치했다(원문 SHA-256 `b02c719be9958bdecd867a43869e6abf37e6f34c8106a4736666a6d1ca4664eb`). 설치는 공개 콘텐츠 변경이 아니며 초기 적용판은 기본판이다. 개정안·적용 이력은 최근 50/100개, 작업 이력은 최근 100개를 조회한다. 이전 적용판은 선택해 읽기 전용으로 비교한다. 복구 SQL은 `scripts/db/csat-map-management/rollback.sql`이며 별도 승인 후 쓰기 중단·기본판 복귀만 수행하고 이력을 삭제하지 않는다.

학습지도 최종 관리 범위는 다음과 같다. 별도 연구 포털·승인 조직·중복 자료 제작기는 추가하지 않는다.

| 화면 | 관리할 내용 | 학습자에게 제공할 내용 |
|---|---|---|
| 교육체계 | 영역, TASK의 안정 식별자·수행 목표·종류·활성 상태, 관계, 근거·한계, 분할·병합 대응 | 쉬운 의미, 독해 행동, 예시, 보완 연습, 확인 범위, 공개 관계 |
| 학습 구성 | 기존 자료 주소·목적·TASK 연결, 중심/보조 TASK와 순서를 가진 묶음 | 준비된 자료와 묶음, 본인 선택에 따른 자료 계획 |
| 개정·적용 | 변경 이유, 이전판 대비 차이, 구조 검사, 검수, 적용, 이전판 복귀 | 현재 적용된 정의와 본인 계획의 당시 판본 |
| 운영 확인 | 연결 공백, 자료 등록 수, 실제 수행/계획 총수, 기존 운영 화면 진입 | 본인 수행 근거·필요한 다음 행동만 제공 |

외부 교육과정·시험 변화나 자체 연구 결과는 개정 이유와 근거에 기록한다. `적용판 복사 → 편집 → 저장 → 차이·검사 확인 → 관리자 검수 기록 → 서비스 적용`을 한 흐름으로 운영한다. 초안은 학습자에게 노출하지 않는다. 적용판은 수정하지 않고 새 판을 만든다. 동시 저장·기준판 변경은 충돌로 돌려보내며 검수 이후 저장하면 다시 검수한다. 선수·포함 관계의 순환, 끊어진 연결, 구 TASK 삭제, 근거 없는 평가 자료 승격은 적용 전에 차단한다.

문구 개선처럼 수행 목표·종류가 같은 경우에만 기존 기록 해석을 유지할 수 있다. 신규 TASK·목표 변경·분할·병합은 재확인 상태로 제공하고 과거 성취를 복제하지 않는다. 개정 대응표는 관리용이며 개인 기록을 일괄 변환하지 않는다. 추천·채점 알고리즘의 변경은 자료 편집과 별도로 검증한다. 교육적 적합성·운영 부담·버전 보존의 세 관점 검토는 설계 판단이며 실사용 학습 효과의 입증과 구분한다.

2026-10-22: 공장 DCP/창작 AI 검토·원문 교수의 승인된 7단계 DB 설치가 완료됐다(migration `20261021175340`). 아래 관련 SQL 미적용 안내는 설치 전 기록이다. 실제 입고·콘텐츠 출시·학습자 공급은 하지 않았으며 관리자 액션에서 현재 행/계보·검수·자격·별도 출시 승인을 계속 확인한다. [실제 적용 결과](implementation/learning-outcomes-20261021/06-DB-ACTIVATION-RESULT.md).

파이프라인 전체 단계 점검(2026-10-21, 진행 중): 앞선 조회·팝업 검증에 이어 격리 DB에서 생성·발행·실패·복구를 실행한다. TCP의 실패 시 자동 반복 중지와 이미 처리한 문서의 claim 종료, VCB의 보강 저장 실패·발행 시작·재발행 복구를 보완한다. [단계별 실제 실행 범위와 잔여](admin-restructure/pipeline-depth-audit.md). 공유 DB 쓰기·유료 외부 생성·실서비스 발행은 실행하지 않는다.

도서 큐의 초기 상태 조회와 폴링은 관리자 GET `/api/admin/library/curation-jobs?kind=voice|quiz|review`를 사용한다. 기존 세션/RLS·큐 조회 함수·응답 형식을 유지하며, 읽기 Server Action과 URL 선택이 겹쳐 목록·상세가 재마운트되던 경합을 제거한다. 적재·삭제 등 변경 액션은 그대로다.

3001 전수 사용성 점검(2026-10-20): 앞선 23개 목적지 수용과 별도로 89개 경로·팝업·18개 파이프라인을 PC 1440/1280에서 조사했다. 접근성 이름·긴 값 넘침·중첩 팝업의 포커스/뒤로가기 결함을 수정하고 실제 실행과 계약 검증·자료 부재·운영 차단을 구분한다. [검증 범위·수정·최종 결과](admin-restructure/usability-audit.md).

최종 수용(2026-10-20): 실제 프로덕션 실행·Supabase 인증/DB에서 소유가 분리된 합성 계정으로 주문 등록/연결/개정/철회/개인 변경과 네 상태 화면을 검증했다. 메뉴 목적지 23 URL도 실제 관리자 인증으로 모두 200이었다. 검증 계정은 권한 제거·정지했고 Workspace/주문은 종료했으며 합성 이력만 보존했다. [최종 구성·기존 대비·실행 결과](admin-restructure/final-acceptance.md).

Product Order 계보 후속(2026-10-20): 기존 개인 수요·공급 패널에 공용 주문의 현재/이전 판/철회/개인 변경 조회를 연결했다. 새 메뉴는 만들지 않는다. 등록·연결·철회는 admin 전용 서버 API, curator는 조회만 허용한다. 계보는 비소모성 계획 연결이며 생산·납품 판정이 아니다. D3는 사용자 승인 후 개발 DB에 적용했고 실제 합성 기록이 채워진 화면도 후속 검증했다. [기존 대비·계약·검증](admin-restructure/product-order-lineage.md) · [실제 적용 기록](admin-restructure/product-order-lineage-deployment.md).

공장 연습 공급 경계(2026-10-21, 2F): 학습자 요청이 연 안내 연습 주문은 위 계보 패널에 링크 없음으로 보이고, 실제 admin 이 기존 link 동작으로 잇는다(학습자 요청은 관리자 actor 를 고르지 않는다). 후보 출시 승인은 화면 없이 `POST /api/admin/csat/dcp-admission` `action:'approve'` 로만 — 자격이 등록 공장 후보와 정확히 같은지 service SELECT 로 확인한 뒤 관리자·큐레이터 세션으로 기존 `content_release_approve`(권한 계약 그대로). 미리보기·입고는 승인하지 않는다. 도움말 `csat-learner-plans` steps.
기존 DCP 재사용(2026-10-21, 04 · SQL pending): 같은 자리에 기존 practice 행이 있으면 원래 입고는 계속 거절되고, `action:'preview_reuse'|'admit_reuse'` + `reuse:[{item_id,dcp_item_id}]` 로만 재사용한다. 서버가 기존 행을 service SELECT 로 읽고(클라이언트 행 본문 거절), 검수 target 의 `existing_rows` row sha 결속이 없으면 거절. B/C/D·결론·대상을 전체 묶음에서 먼저 확인해 내용 미통과 입고 RPC는 0회다. 기존 행은 수정하지 않고 영수증만 더하며 문항마다 별도 RPC(묶음 전체 원자 아님 — 같은 본문 재요청은 replayed). 결함 있는 기존 해설 수정은 별도 SQL 승인 후 현재 행·검수 해시를 재확인한다. 미적용 수정안 검수는 현재 행에 사용할 수 없다. 준비 CLI `scripts/textbook/factory-dcp-reuse.mts`. 정본 `docs/implementation/learning-outcomes-20261021/04-EXISTING-DCP-REUSE-SPEC.md`.

FAST 빠른 학습지(2026-10-21, 3): `/admin/csat/new/fast`(새 교재 만들기에서 링크) — 1B 팩 묶음(`vf.fast-worksheet-bundle/1`)을 열어 순서·발문·선지만 편집한다(정답·근거·해설·원문·수량·주문 불가, 수량 변경은 `quantity_change_requires_new_order`). 편집은 새 출력 바이트를 만들어 옛 검수를 무효로 하고, 검수 요청을 새 AI 세션이 채운 `vf.dcp-ai-review/1` 을 가져와야 문제지·해설지·manifest 가 열린다. 원천은 API 가 현재 행을 읽어 재판정하며 has_items 만 다를 때만 재사용(두 관측 기록), 다른 결속 값이 바뀌면 거절. 1C 입고 규칙은 그대로. 출력은 로컬 검수 초안 — F(권리) unknown 이라 FQ held, 등록·출시 아님. CLI `scripts/textbook/fast-worksheet.mts --help`. 도움말 `csat-fast`.

2026-10-20 후속: 같은 학습자 ID의 수행·명시적 Workspace/계획 결속·개인 공급·저장 진단을 읽고, 제품 추적은 적용 버전별 원장을 구분한다. 수행 정오는 문항별 Reveal Gate 뒤 허용된 사용자·시도·문항에 한해 읽는다. 개인 공급의 Workspace 소유 조회는 관리자 클라이언트로, 기존 충족도 RPC는 실제 관리자 인증 세션으로 실행한다. 기출 다음 문항·도서 본문 검수의 화면 복귀에도 검증된 목록 조건을 유지한다. [최종 인계·미설치 주문 계보 조건](admin-restructure/final-delivery.md).

현재 재구조화: [v2.1 구현·지원 범위](./admin-restructure/v21-delivery.md). 7개 상위·22개 하위 공간과 89개 기존 경로를 유지하며, 선택 시리즈/단계의 조판 조회와 공용 기출·제품 적용·학습자 저장 계획을 연결한다. 대상별 수행·저장 진단 읽기는 후속 구현했다. canonical Product Order의 계획 계보는 설치했고 실제 생산/납품 기록과 그 화면 검증은 남아 있다.

관리자 재구조화: [로컬 1차 구현 기록](./admin-restructure.md)과 [하위 메뉴·파이프라인 심층 재설계 비교](./admin-submenu-redesign.md)를 구분한다. 설계안의 적용 범위와 남은 계약은 위 구현·최종 인계를 따른다.

CSAT 원문 배치 운영(2026-09-19): `/admin/csat/sources`의 캐시 재검증과 내용 판정 드레인은 별개다. `csat-sources-audit.mjs`는 A–D 작업 후보와 사유별 ID를 내보내며 `source-policy-refresh --plan`은 실제 전후 값·연결 영향을 기록한다. 내용 판정은 UUID/revision/본문 해시를 확인하는 scoped importer를 사용한다. [자산 감사·실행 결과](./reports/csat-source-batch-discovery-20260919.md), [운영 절차](./LIBRARY_PIPELINE.md).


### 원문 운영 정책 v3 (2026-09-18)

최종 판정은 `evaluateSource`. 조판에 항상 강제되며 `VOCAFLOW_SOURCE_STRICT=0`은 오류다.
아래 v2 및 2026-09-06 경고 모드 설명은 과거 기록이며 현재 허용 규칙이 아니다.

상단 수치에서 개별 원문 목록으로 이동한다. 내용·CEFR·품질·발췌·분석 큐는 겹칠 수 있다.
inspector는 본문, 사유, 발췌 후보, 문항, 교재 manifest, 시도 기록과 이력을 보여준다.
과거 manifest가 없으면 노출은 unknown이다. 원문 변경 후에는 재검증까지 사용을 차단한다.
재검증은 파생 캐시만 갱신하며 원문·정답·내용 verdict를 자동 변경하지 않는다.

원천 재고/과거 진단은 시각이 표시된 JSON 스냅샷, 개별 운영 큐는 DB 캐시다.
감사는 DB/cache/snapshot 차이를 검출한다. [정상화 기록](./reports/csat-sources-normalization-20260918.md),
[갱신·복구 절차](./LIBRARY_PIPELINE.md)를 따른다.
방법론 연구 API `GET /api/admin/methodology`(2026-09-19 추가)는 **2026-09-30 삭제** — 부르는 곳이 없었다(링크 그래프·호출부 회귀). 가져오기 원장 화면 `/admin/methodology` 는 서버 함수 `lib/methodology/server.ts` 의 `readMethodologySnapshot` 으로 직접 읽는다.

> 플랫폼 운영 영역 — `/admin/*`. 사용자 앱과 라우트/레이아웃/시각 컨텍스트 모두 분리.
> 작성 시점: 2026-06-08 (v06.34).

---

<!-- csat-sources-workspace:start -->
## 원문 관리 작업 공간 (2026-09-18)

`/admin/csat/sources`는 **원천 관리 → 적격 판정 → 처리 안내** 세 보기로 구성한다.
기본 보기는 원천 집계 목록이며 검색·문제 필터·정렬과 선택한 원천의 근거 패널을 제공한다.
검토 → 원문 검수하기는 ACP의 `stage=review&status=all&src=<원천>`으로 연결한다.
실패 건은 `status=failed` 링크로 좁힌다. 수정·보관·삭제·일괄 액션은 기존 ACP가 소유한다.

목록의 조치 순서는 실패·법적 제약·발췌 경로·학령 분석·내용 판정·상위 차단 기록이다.
각 집계는 겹칠 수 있고 적격 통과를 뜻하지 않는다. 원천별 적격 통과 수는 미측정으로 표시한다.
재고와 적격 판정의 측정 시각을 각각 표시하며, 등록 시각은 `created_at` 기준이다.
원천에 맞지 않는 배치 명령 자동 처방과 서로 다른 모집단을 빼서 미통과 수로 표시하던 계산은 제거했다.
보충 계획이 유형 재고보다 오래되면 재계산 안내를 표시한다.

화면 도움말 정본은 `lib/admin/help/textbook.ts`의 `csat-sources`이며 세 보기의 라벨과 `tabs` 키가 같다.
조사·IA 비교·브라우저 검증: [재설계 기록](./reports/csat-sources-workspace-20260918.md).
<!-- csat-sources-workspace:end -->

## 시각 컨텍스트 분리

| 요소 | 사용자 앱 | Admin Console |
|---|---|---|
| 액센트 | `var(--p)` Deep Ink `#0F2540` + 주묵 표식 | **2026-09-24 DD-82 — 레퍼런스 앱(`neon-currant.3b.dev`) 스킨**: `/admin` 이하에서는 `skins/admin-app.css` 가 토큰 값을 바꿔 `--p` · `--admin` · `--ju` 가 **먹색 `#0d0d17`**, 면은 흰 `#fff` / 캔버스 `#fbf9f7`, 선은 `rgba(13,13,23,.1)`, 서체는 Inter 다. 색은 토큰으로만 칠한다(회귀 `admin-color-tokens.test.ts`). 아래 DD-55 문장의 역할 구분(구조 `--p` · 표식 `--ju`)은 그대로이고 값만 바뀌었다. — **B 「주묵 도장」 확정**(2026-09-20 사용자 결정 · [design/DECISIONS](./design/DECISIONS.md) DD-55). 구조·액센트는 `--p` 로 통일하고, **관리자에서만** `--ju` 를 **표식(점·선)에만** 쓴다 — 헤더 도장 · 파괴적 동작 버튼 테두리 · 활성 행 왼쪽 2px. **면 금지**(주묵이 면적을 가지면 경고와 혼동된다). 관리자 구분은 그 표식 + `ShieldCheck` + 「Admin」 텍스트 셋이 함께 진다. 옛 보라 `#8B5CF6` 은 **2026-09-20 에 전량 교체됐다**(Gate 4 (i) · 라쳇 admin.ai-purple **318 → 0**). 코드모드 `scripts/design/purple-to-token.mjs` 가 정확 일치만 바꾼다 — 남은 것은 테스트 픽스처뿐이고, 학습자 표면(38)은 그 표면 작업에서 지운다. 액센트 C 「공정 띠」는 채택하지 않았고, 그 알맹이는 아래 **커버리지 규격**으로 남았다 |
| 로고 아이콘 | `V` (Plus Jakarta) | `ShieldCheck` |
| Sidebar 헤더 | "Vocaflow" | "Vocaflow" + **"Admin"** mono 배지 |
| 알림 박스 | Streak | **"관리자 모드 · 시스템 데이터 접근 중"** |
| Sidebar 하단 | 사용자 프로필 → /settings | **"사용자 앱으로 ← /hub"** |

> **커버리지 규격(한 줄 · 2026-09-20 DD-55)** — 관리자 **파이프라인 화면**은 「가장 앞선 막힌 단계」를 **첫 뷰포트에 한 줄**로 말한다. 색이 아니라 **문장 + 주묵 표식**으로 말하고, 막힌 것이 없으면 그 줄을 **비운다**(없는 것을 색으로 꾸미지 않는다). 액센트 C 「공정 띠」를 대신해 흡수한 규격이다.

---

## 라우트 구조 (route group 미사용)

평문 `/admin/*` 사용 — URL 명시성 + 단일 layout scope.

### 업무 영역 7개 (2026-10-19)

메뉴와 화면 소속 정본은 lib/admin/navigation.ts다. AdminSidebar는 7개 업무 진입점만, AdminShell은 현재 영역의 화면과 작업 도구만 보여 준다. 옛 접기 저장값은 읽지 않으므로 새 메뉴를 가리지 않는다.

| 영역 | 기본 진입 | 책임 |
|---|---|---|
| 작업 홈 | /admin | 실패·검토 대기·최근 작업과 실측 요약 |
| 콘텐츠 | /admin/curation | 도서·짧은 글·만화·주제 코퍼스 |
| 교재 제작 | /admin/csat | 제작 현황·한 권 만들기·발행 교재 |
| 어휘·사전 | /admin/vocabulary | 사전·단어장 제작·사전 보강·품질·분류 |
| 학습자·진단 | /admin/users | 사용자·영어/어휘 진단·수준 이력·활동 분석 |
| 연구·기준 | /admin/knowledge | 기존 원리 5공간·기출 분석/운영·교재 기준 |
| 운영·시스템 | /admin/quality | 콘텐츠 품질·DB 상태·홍보 영상·연결/지원 |

최신 main 기준 관리자 페이지 파일 89개(상세·생성·호환 redirect 포함)를 전수 매핑한다. /csat/diagnosis는 학습자, /csat/evidence·strategy·blueprint는 연구이며 URL 접두사만으로 교재 소속을 정하지 않는다. 공통 CSAT 제목과 연구 머리띠도 이 소속을 따른다.

호환: /admin/library→도서 목록, /admin/reports·billing→연결·지원 상태의 해당 위치, /admin/csat/explain→문항·해설 작업면의 해설 보기. 검색/선택값을 보존하고 새 API·DB·권한은 추가하지 않는다. /admin/vocab의 기존 Runs redirect는 유지하고 새 단어장 제작 메뉴는 Studio로 진입한다.

신고 배지·홈의 안내 전용 카드 및 부재 reports 집계는 종료했다. 작업 홈은 요약과 실행할 작업면으로 연결하고, 리텐션·교사 퍼널의 상세는 활동 분석에 둔다. 화면도움말은 같은 변경에서 갱신한다. [이행과 검증](./admin-restructure.md).

## /admin — 작업 홈

현재 활동 분석 상세는 `/admin/analytics`에 있다. 아래 표와 목업 화면 목록은 v06.35 당시의 과거 실측화 기록이며 현재 메뉴·화면 계약은 위의 업무 영역 7개와 이행 문서를 따른다.

`page.tsx` (RSC · `dynamic = 'force-dynamic'`) — `requireAdmin('/admin')` → `createAdminClient()`
(service_role, dev-bypass 에서도 조회 가능) → `lib/admin/dashboard-stats.ts`.

| 블록 | 출처 |
|---|---|
| KPI 4 (공개 콘텐츠 · 검수 대기 · 실패 · 오늘 학습자) | 카운트 합산 (`sum` — 하나라도 null 이면 null) |
| 파이프라인 8 큐 (LCP · ACP · 드레인 큐 · VCB · VRL · CCP · PDCP · Pending Words) | 상태별 `count: 'exact', head: true` |
| 운영·관리 10 링크 | 실측 수치 + DB 미연동 화면에 `목업` 태그 |
| 최근 파이프라인 변경 8건 | `library_books`·`library_articles`·`book_curation_jobs`·`pd_comic_issues`·`vocab_runs` 의 `updated_at` 병합 |
| 학습자 활성화·리텐션 | `lib/admin/retention.ts` — `auth.users`·`learning_records`·`scores`·`user_profiles.role`. **검증된 외부 계정만** 계산(아래) |

**학습자 리텐션의 계정 분류 (2026-10-09 · VG-L3-D1-02 · 작업 T-0006)** — `lib/admin/account-classification.ts`(순수).
분류 순서: 서버 전용 환경변수 `VOCAFLOW_INTERNAL_ACCOUNT_IDS`(내부) · `VOCAFLOW_EXTERNAL_VERIFIED_ACCOUNT_IDS`(검증된 외부, 쉼표 구분 UUID)
→ 역할 `admin`·`curator` 는 내부로만 → 나머지 **미분류**(fail-closed — 실사용 지표에서 제외). 이메일 도메인은 「내부처럼 보이는 미분류 수」 힌트만.
목록 형식 오류·중복·충돌 → `status:'unavailable'`(「계산 불가 + 사유」, 0 아님). 역할 조회 실패 → `null`(못 쟀음).
패널은 실사용·내부·미분류 **수만** 받는다(계정 ID·이메일 비노출). 실측 2026-10-09: 계정 5 = 내부 1(역할) · 미분류 4 → 실사용 0.
**범위 한계**: 퍼널(`funnel_events`)·효과 분석은 아직 이 분류를 쓰지 않는다 — VG-L3-D1-02-AC1 은 부분 충족.
회귀: `account-classification.test.ts` · `retention-classification.test.ts`(모의 DB) · `RetentionPanel.test.tsx`.

**`count ?? 0` 금지** — `head: true` 요청은 없는 테이블에도 `204 / error=null / count=null` 을
돌려준다 (404 는 non-head 에서만). 0 으로 채우면 미구현 화면이 "0건" 으로 보인다. `null` 은 화면에 `—`.

**목업 화면** (DB 를 전혀 읽지 않고 코드 상수를 렌더):
`/admin/users` · `/admin/library` · `/admin/analytics` · `/admin/reports` · `/admin/billing` · `/admin/settings`

2026-09-05 — 대시보드 링크에 붙던 `목업` 태그는 **그 화면을 거쳐 온 사람만** 봤다. 사이드바로
직행하면 한 번도 안 보였고, 그 사이 `/admin/users` 는 "총 사용자 **1,247**"(실제 3, 415배)을,
`/admin/settings` 는 "활성화 후 즉시 적용됩니다"(저장 경로 없음)를 단언했다. 조치:

- `components/admin/MockDataBanner.tsx` — 화면 상단 **상시 고지**(접히지 않음, `role="status"`).
  유일한 고지가 기본 접힘인 도움말 안이면 없는 것과 같다
- 가짜 목록·수치 제거. 실측 가능한 축(`user_profiles`·`daily_activity`)은 `getAdminDashboardStats()`
  재사용, 테이블이 없는 축(구독·결제·신고·플래그)은 수치를 지우고 "집계할 곳이 없다"
- 아무것도 저장하지 않는 토글·버튼 11개를 `disabled` + 사유 표시

회귀: `src/app/admin/__tests__/page.test.tsx` (renderToString · 5) +
`src/lib/admin/__tests__/dashboard-stats.integration.test.ts` (실 DB · 6) +
`src/app/admin/__tests__/mock-data-banner.test.tsx` — 목업 화면 목록을 선언하고 전부 배너를
렌더하는지, 그리고 **지운 상수 문자열이 설명문으로 되살아나지 않는지** 고정(실제로 두 번 잡혔다).

---

## 콘솔 공통 뼈대 (2026-09-05)

| 파일 | 없을 때 무슨 일이 났나 |
|---|---|
| `app/admin/error.tsx` | admin 어디서 throw 해도 루트 `error.tsx` 가 잡아 **사이드바까지 사라졌다** — 한 칸 실패가 콘솔 정지 |
| `app/admin/loading.tsx` | `force-dynamic` 화면이 대부분이라 집계가 끝날 때까지 **직전 화면이 얼어** 있었고, 관리자가 다시 눌러 집계가 두 번 돌았다 |
| `app/admin/not-found.tsx` | 한 글자 틀린 주소가 루트 404 로 떨어져 콘솔 밖으로 튕겼다 |
| `app/admin/layout.tsx` 의 `requireAdmin()` | `'use client'` 라 가드를 못 부르는 화면 8개의 유일한 방어가 미들웨어 한 겹이었다 |
| `lib/auth/require-admin.ts` 의 `cache()` | 화면 한 장에 `getUser()` + `user_profiles` 왕복이 **8~10회** (layout + 데이터 로더 5곳) |

`apps/web/middleware.ts` **삭제** — Next 14 는 `src/middleware.ts` 만 실행한다
(`.next/server/middleware-manifest.json` 의 `name="src/middleware"` 로 확정). 4개월 방치된
루트 사본은 curator 차단 · `?returnTo=` · 상태 게이트 부재라는 **이미 고친 버그 3종의 스냅샷**이라,
읽는 사람을 현행 정책으로 오도했다.

### 화면도움말 — 화면 단위 항목이 통째로 사문화돼 있었다

`AdminScreenHelp` 가 `const body = (tab && tabs[tab]) || screen` 으로 **둘 중 하나만** 골랐는데,
탭을 넘기는 화면은 활성 탭 라벨이 항상 정의돼 있어 `screen` 가지에 **한 번도 닿지 않았다**.
거기 든 "채움률을 품질로 읽지 마라" 같은 오조작 방지 경고가 한 번도 안 보였다.
지금은 탭 본문 아래에 화면 전체 경고를 **항상** 덧붙인다.

회귀 `src/lib/admin/__tests__/help-registry.test.ts` — 양방향 잠금:
① 정의됐으나 아무 화면도 안 부르는 고아 키 ② 화면이 부르는데 없는 키 ③ 탭 라벨 불일치.
③ 이 가장 위험하다 — 라벨만 바꾸면 그 탭 도움말이 **오류 없이 조용히** 사라진다.

### 감사 자 — `pnpm admin:audit`

`scripts/audit/admin-console.mjs`. 화면 51 × 축 8(header · help · back · nav · loading · error ·
guard · nomock) + 전역 검사. `--fail-under=<점수>` 로 게이트(`pnpm admin:audit:gate`).

| 전역 검사 | 무엇을 막는가 | 게이트 |
|---|---|---|
| 죽은 `/admin` 링크 | 없는 화면으로 가는 링크 | 점수 |
| 도움말 키 계약(양방향) | 탭 라벨만 바꿔 도움말이 조용히 사라지는 것 | 점수 |
| 정의되지 않은 CSS 변수 | 다크에서만 안 보이는 글자 | 점수 |
| 실패를 0/빈값으로 뭉개는 자리 | **못 잼**이 **없음**으로 보이는 것 | 점수 |
| **이동 깊이** | O/X 로는 안 보이는 **묻힌 화면**. 도달 불가는 점수와 별개로 exit 1 | 별도 |
| **API 가드 갈래** | 가드도 선언도 없는 라우트. `// @auth public|delegated` 로 의도를 적게 한다 | 별도 |
| **첫 줄 경로 주석** | 규칙만 있고 자가 없어 한 구역이 통째로 새는 것 | 점수 |

실측(2026-09-06): 점수 **99.5%**(406/408) · 죽은 링크 0 · 도달 불가 **0**(최대 깊이 3) ·
뭉개는 자리 **0** · 미선언 무가드 **0** · 경로 주석 누락 **0**.

⚠️ **자를 아홉 번 고쳤다** — 자가 틀리면 감사 전체가 틀린다. 동적 세그먼트를 문자열 비교해
정상 링크를 죽은 링크로 봤고, 레이아웃을 빼고 봐서 2차 내비를 놓쳐 "나갈 길이 없다" 는 오답을
냈고(→ back 은 부모 링크가 아니라 **탈출 경로**를 잰다), 도움말 키를 첫 하나만 보고 별칭
형태를 놓쳤고, `redirect()` 한 줄뿐인 화면에 제목을 요구했고, 목업 탐지가 **0** 을 잡아
빈 상태 초기화를 가짜 수치로 찍었고, `count ?? 0` 을 렌더 컴포넌트의 산술(색 농도 분모 ·
정렬 키)에까지 들이대 오탐 3건을 냈고, 이동 깊이를 라우트 디렉터리 직계 파일만 보고 재서
멀쩡한 화면 **9개를 「도달 불가」로 몰았고**(전량 오탐 — 링크가 공유 컴포넌트와 `lib/` 에
산다), 경로 주석에 완전일치를 요구해 **경로 뒤에 라우트를 덧붙인 더 친절한 주석**을 위반으로
몰아 잘못된 수리를 유발했다.

**자를 완화할 때는 무디게 만든 게 아님을 증명하고 넣는다** — 옛 위반을 되살려 여전히 잡히는지
프로브로 확인한다(`count??0` · 경로 주석), 새 게이트는 위반을 일부러 만들어 exit 1 을 확인한다
(고아 화면 · 무가드 라우트). **오탐만 내는 자는 안 잡는 자보다 나쁘다.**

---

## /admin/csat/diagnosis — 영어 진단 · 2026-10-01 신설

| 경로 | 하는 일 |
|---|---|
| `/admin/csat/diagnosis` | 학습자 수 · 최근 진단 · 시험별 태깅 완료율 · 진단 테스트 풀 역량 커버리지 |
| `/exams` | 평가원 회차 목록 · 공식 1등급 비율(+출처) · 진단 반영 켜기(45키 + 전 문항 검수일 때만, 서버 재확인) |
| `/exams/[examId]` | 문항별 역량 가중치 · 오답 선지 함정 · 공식 오답률 · EBS 연계 검수, 미완료만 보기 · 다음 미완료 이동 |
| `/pool` | 진단 테스트 풀 문항 넣기·쉬게 하기·빼기 |
| `/learners` · `/learners/[id]` | 학습자 요약 · 코드·수치 리포트 · 시험 기록 · 습관 응답 · 대리 입력(entered_by=admin) |
| `/settings` | 엔진 설정 JSON 검사 후 새 버전 활성(이전 버전 보존) |

쓰기는 `app/admin/csat/diagnosis/actions.ts`, 도움말 `lib/admin/help/csat-diagnosis.ts`(7화면). 엔진은 학습자 화면과 공유(`lib/csat/diagnosis`).
진단 반영 판정(2026-10-07): `lib/csat/diagnosis/readiness.ts` 하나 — 시험표 「검수」 칸에 검수 n/m · 남음 · 구조 문제, 「진단 반영」 버튼 아래 이유(검수 완료 후 가능 · 진단 반영 불가 — …). 켜기는 판정 통과 때만, 끄기는 언제나. 보고 `scripts/csat/diagnosis/readiness-report.mts` · DB smoke `readiness-smoke.mts`(TEST 시험 M2097, 실행 뒤 삭제).

## /admin/video — VFP (영상 공장) · 2026-09-13 신설

> **2026-09-24 — 내리기 · 교체.** 구성요소 탭 「조치」 칸과 요청 상세의 발행된 편: 교체 요청 · 내리기(이유 필수) · 되살리기.
> 내리기는 DB 기록이고, 화면 반영은 `retire:sync --commit` + manifest 커밋·배포 뒤. 파일 삭제는 터미널 `--purge` 로만(되돌릴 수 없음). 상세: VIDEO_FACTORY §2-4.

> **2026-09-24 — 요청 순환.** 「요청」 탭(맨 앞)과 상세 `/admin/video/requests/[id]` 가 생겼다. 이 화면에서
> 사람이 결정하는 곳은 둘뿐이다: 요청 만들기 · 검토(승인 · 수정 요청 · 반려). 나머지 칸은 복사할 명령이다.
> 쓰기는 Server Actions(`app/admin/video/actions.ts`) → RPC `video_request_create` · `video_request_review` ·
> `video_request_cancel` 만. 반려 · 거두기는 되돌릴 수 없다. 상세: VIDEO_FACTORY §2-3.

플랫폼 구성요소마다 PR 영상 한 편. **실행 버튼이 없는 유일한 파이프라인 콘솔**이다.

### 왜 실행이 없나

렌더는 헤드리스 크롬으로 프레임을 한 장씩 찍는다 — 186편 · 약 90분 · 177MB.
서버리스 런타임에서 돌릴 수 있는 일이 아니고, 돌릴 수 있게 만들어도 관리자가 기다릴 수 있는
시간이 아니다. 그래서 이 저장소의 다른 드레인과 같은 모양을 쓴다: **화면은 밀린 것을 보여 주고,
실행할 명령을 그대로 건넨다**(복사 버튼 포함).

### 세 곳을 겹쳐 본다

| 겹침 | 어긋나면 |
|---|---|
| ① 구성요소 (커밋된 원천) | — |
| ② manifest (커밋됨) | ①에 있고 ②에 없다 → **안 만듦**. 플랫폼은 자랐는데 영상이 안 따라왔다 |
| ③ `storage.objects` (실제 파일) | ②에 있고 ③에 없다 → **유실**. 기록은 있는데 파일이 없다 = 화면에서 깨진다 |
| | ②에 있고 ①에 없다 → **고아**. 구성요소가 사라졌다 |

**③이 가장 중요하다.** ①②만 보면 "발행했다는 기록"만 보는 것이고, 그 기록은 파일이 지워져도
그대로 남는다.

### 탭 3

| 탭 | 답하는 질문 |
|---|---|
| 현황 | 지금 볼 것이 있는가 (없으면 경보 칸을 펴지 않는다) |
| 구성요소 | 무엇이 밀렸고 **어떤 영상이 실제로 보이는가**(편별 재생 수) |
| 수치 낡음 | 영상에 박힌 수가 **지금과 얼마나 다른가** |
| 내보내기 | 무슨 명령을 돌리는가 · YouTube 업로드(사람이 해야 하는 단계 포함) |

### 수치 낡음 — 임계값을 두지 않는다

영상은 **찍은 날의 스냅샷**이다. DB 는 계속 자라므로 화면에 박힌 수는 반드시 묵는다.
"20% 넘으면 경고" 같은 수를 근거 없이 정하면 그건 판단이 아니라 짐작이라, 대신 **실제 차이를
크기순**으로 낸다 — 다시 찍을지는 사람이 정한다.

다시 셀 수 있는 것만 비교한다(사전 · 문항 · 도서 · 챕터 퀴즈 · 유형별 재고).
논문 인용이나 계산식은 건너뛴다 — 억지로 0 으로 만들지 않는다.
**실측 2026-09-13: 수치 근거 39건 중 27건이 대조된다.** 이 수가 0 이 되면 판정이 죽은 것이고,
회귀 `video-drift.integration.test.ts` 가 그것을 잡는다(조용한 0 을 막는다).

### 새 테이블이 없다

manifest(파일) · `storage.objects` · `funnel_events` 셋으로 전부 답한다.
구성요소 분모는 커밋된 원천(`lib/video/components.ts`)에서 직접 센다 — 공장의 번들은
커밋하지 않아 운영 환경에 없기 때문이다.

상세: [VIDEO_FACTORY.md](./VIDEO_FACTORY.md)


## /admin/curation — LCP

### 작업 보기 3개와 수집 방식

도서 목록 / 수집 / 검토 대기. 수집 안에서 소스 카탈로그·대량·추천 시드·Gutenberg ID·Wikibooks·Wikisource·OpenStax·StoryWeaver를 선택한다. 기존 소스별 입력과 EnqueueModal을 재사용한다.

URL: view=library|collect|review, method=sources|bulk|seed|id|wikibooks|wikisource|openstax|storyweaver. 목록의 q/source/level/status/page/selected도 URL에서 복원한다. 25행씩 표시하고 전체 선택은 현재 페이지만 대상으로 한다. 명시적으로 고른 다른 페이지의 항목은 일괄 선택 수에 남는다. 필터 변경 시 페이지를 초기화하고, 큐 추가 성공 후에는 검색 조건을 해제한 전체 목록으로 돌아간다.

### 추천 시드 › 카탈로그 보기 (2026-12-04)

`method=seed` 탭 위 전환으로 「카탈로그」를 고르면 `library_seed_catalog`(view, SE 그림자 행 제외)를 읽기 전용으로 거른다. `GET /api/admin/library/seed-catalog-browse`(requireAdminApi · service role)가 소스·`genre_norm`·대상(`value.audience_fit[대상] ≥ 0.6`)·권리(`rights.verdict`, 미판정 포함)·인기(`value.popularity.pct` 하한)·보유(`imported_to_books` 또는 `work.owned_book_id`)·제목/저자 검색을 서버에서 적용하고 30행씩 나눈다. 행에는 appeal·cautions·known_for 링크·권리 사유/근거 URL·대표/대체 판본을 보인다. 키 계약은 `lib/library/catalog/contract.ts`, 필터·정규화는 `lib/library/catalog/browse.ts`. 큐 추가 동작은 없다.

### 작업 라인 — 소싱 요청 (2026-12-04)

「작업 라인」의 세 번째 항목 **소싱 요청**(`line=sourcing`)은 말로 주문한 도서 소싱(`/book-source`) 실행 기록을 읽기 전용으로 보여 준다. 파일 기반 · 새 테이블 없음.
`GET /api/admin/library/sourcing-runs`(`requireAdminApi`)가 서버에서 `scripts/lcp/sourcing/runs/<실행>/` 의 request · candidates · selection · commit · status JSON 과 report.md 를 읽는다(최신 30개 · 디렉터리 이름은 슬러그만 허용 · 고정 파일 이름만 읽어 경로 이탈 차단 · 없는/깨진 파일은 「없는 파일」로 표시).
실행마다 요청 해석 · 소스 조회 결과 · 후보 점수와 판정 사유 · 권리 배지(미국/한국/라이선스/근거 링크) · 선정 근거 · 차점작 · 순위 뒤집기 사유 · 커밋 도서의 LCP 상태(status.json 스냅숏 + 관리자 세션으로 읽은 현재 `library_books`)를 보인다. 정규화: `lib/admin/sourcing-runs.ts`. 도움말 키 「소싱 요청」.

### 작업 라인 — 원본 도서 / 이야기 판본 (LCP Story S4 · T-0174 코드 독립 수용 완료)

화면 맨 위 「작업 라인」에서 **원본 도서**(위의 도서 목록 · 수집 · 검토 대기 그대로)와 **이야기 판본**을 고른다. 라인 전환은 URL 의 `line` 하나만 넣거나 뺀다(`line=story`, 없거나 모르는 값은 원본) —
원본 라인의 view/method/q/source/level/status/page/selected 는 그대로 남아 이야기 판본에 다녀와도 원본 화면이 정확히 되살아난다. 이야기 라인 상태는 `story_slot`(판본 자리 uuid) · `story_panel=files`(후보 파일 패널) 식별자만 URL 에 둔다 —
원문 · 파일 내용은 URL · 브라우저 저장소에 넣지 않는다. 도움말 키는 라인 라벨 「이야기 판본」(`help/curation.ts` 의 `tabs`).

목록·번들 초기 조회와 새로고침은 `GET /api/admin/library/story`를 사용한다. Next 14 읽기 Server Action과 History URL 변경의 경합으로 파일 패널·선택한 파일 상태가 초기화되는 경로를 분리한다. 실제 쿠키 `getUser()`·활성 스태프 검사와 기존 RPC는 유지하며 개발 우회나 서비스 키를 사용하지 않는다. 파일 검사·등록·검수·권리·증인·발행·철회 액션은 기존 계약을 따른다.

이야기 판본 흐름: 후보 파일 검사(원천 스냅숏 · 편집 기준 · 판본 결과물 JSON — 서버가 실제 S2 검증기 · plan 으로 다시 검사, DB 쓰기 없음) → 원천 등록 → 편집 기준 등록(판본 자리 생성) → 판본 제출 →
다른 스태프의 검수 파일 제출 → admin 권리 결정(원문 · 필요하면 번역) → 검증 증인 실행 → admin 발행 → 철회(사유 필수). 판본 자리를 고르면 원문 · 판본 단위 · 변경 기록을 나란히 비교하고 현재 판 · 검수 · 권리 · 증명 · 발행본 상태와 다음 할 일 하나를 보여 준다.

| 경계 | 동작 |
|---|---|
| 권한 | 매 액션 쿠키 세션의 실제 uid · `user_profiles.role`(admin\|curator) · `status` 정확히 `active` 로 서버가 판정하고, DB RPC 가 `auth.uid()` 로 다시 강제한다. 관리 RPC 9개는 쿠키 클라이언트로만 부른다. curator 는 권리 결정 · 발행 · 철회 RPC 를 부르지 않는다. `DEV_ADMIN_BYPASS` 는 이 라인에 아무 권한도 주지 않는다. 화면의 생산자 · 검수자 표기는 안내용이다 |
| 인증 계정 분리 | 판을 제출한 계정은 그 판을 검수할 수 없고(`story:self_review`), 발행 admin 도 제출 계정이 아니어야 한다(`story:publisher_is_producer`). 검수자와 발행 admin 은 같아도 된다 — 실제 발행에는 인증 스태프 계정이 **최소 2개** 필요하다. 2026-10-26 승인된 dev AI 제작 curator · 검수 admin 및 학습자 A/B를 정상 Auth로 구성했다. AI 독립 검수와 실제 사람 검수는 구분한다. [적용 기록](../scripts/db/lcp-story-s3/dev-accounts/README.md) |
| 검증 증인 | 활성 스태프(curator 이상)가 버튼을 눌렀을 때만 서버가 쿠키 세션 스태프 확인 → service_role 클라이언트 생성 → `story_service_validation_input` → `buildValidationAttestation` → 통과 시에만 `story_service_attest_validation`. 목록 · 번들 읽기 · 화면 진입은 증인 · 권리 · 발행 요청을 보내지 않는다. 증명 뒤 검수가 더해지면 결속이 바뀌어 다시 실행해야 한다 |
| 업로드 | 합계 900,000 바이트(Server Action 기본 1 MB 안 — 전역 Next 설정은 바꾸지 않았다). 엄격 UTF-8 · JSON. 매 등록 단계마다 올린 파일 전부를 첫 RPC 전에 다시 검증한다. `fixture_only`(합성) 사유가 있으면 hold 여도 등록하지 않는다. 자산(오디오 · 삽화)을 선언한 판본은 등록을 거부한다. 최신 판이 아닌 판의 검수는 거부한다 |
| 부분 성공 · 재개 | 원천 → 편집 기준 → 판본은 RPC 여러 번이다 — **원자적 롤백이 아니다**. 뒤 단계가 실패하면 이미 저장된 앞 단계 결과를 그대로 보여 주고, 같은 파일로 다시 등록하면 기존 행을 돌려받아(`created=false`) 이어 간다 |
| 원천 URL | 스냅숏의 `source_url` 은 다듬지 않고 그대로 RPC 에 넘긴다(정체 해시에 들어간다). 화면은 값을 바꾸지 않고 보여 주며 http/https 만 링크로 만든다 |
| 텔레메트리 | 이 라인은 계측 이벤트를 보내지 않고 서버 로그에 본문 · id · URL 을 남기지 않는다 |

검증 경계: 격리 브라우저 하네스(`apps/web/scripts/build-lcp-story-harness.mts` + `tests/e2e-isolated/lcp-story.isolated.spec.ts`)는 실제 클라이언트 컴포넌트 · 실제 앱 CSS 와, Server Action 대역 뒤의 실제 서버 로직(`lib/library/story/*`) + 메모리 가짜 DB 를 쓴다.
AdminShell 레이아웃의 requireAdmin · middleware · page.tsx RSC 로딩 · 실제 쿠키 인증 · PostgREST/RPC 실행 · 실제 Server Action 전송은 그 하네스에 없다 — 전체 live cookie/RPC E2E 가 아니다. DB 규칙 자체는 S3 격리 PostgreSQL 17 시험이 검증했다.

2026-10-26 실제 후속: 승인된 정상 제작/AI 검수 계정으로 대표1편의 등록·독립 AI 검수 제출·특정 사용자 권리 결정의 AI admin 위임 기록·서버 증인·발행·철회·새 검수 결속의 재발행을 기존 화면에서 실행했다. 실제 학습자 A1440/B1280의 본문·진도·재로그인·완료·계정 격리와 철회 접근을 별도로 검증했다. 격리 하네스와 혼동하지 않으며 실패 이력·현재 공개본·화면·실제 종료는 [S7 결과](./lcp-story/S7_PILOT.md)에 있다. 위임 기록은 원래 사람 권리 결정과 AI 업로더를 구분하고, AI 콘텐츠 검수를 사람 검수로 바꾸지 않는다(정본 §14).

### Curated Books — 테이블 + 일괄 액션 (v06.34)

13 컬럼: 제목 · 저자 · 소스 · 상태 · CEFR · V·Cent · CEFR-J · F-K · 추출 · 단어장 · 단어 · 갱신 · 상세.

**"추출" 셀 = 해석률 (v06.35 재정의)** — 이전에는 `lemma_coverage_pct`(shared_dictionary 결합률)를 그대로 보여줘, 결합돼선 안 되는 고어·외국어 원문 인용·인명/지명이 전부 "추출 실패"로 표시됐다(Les Misérables 89.5% → 실제 98.7%). 지금 배지 숫자는 `resolved_pct`(결합 + 고어/방언/외국어 해석 + 인명·지명 제외), 옆 `·N↑` 은 **어떤 자산으로도 해석 안 된 진짜 공백**(`unresolved_count`). 툴팁에 사전 결합률·타사전 해석 수·노이즈 제외 수를 함께 노출. 상태: `unresolved=0` → `✓ 완료`(success) · 해석률 ≥99% → info · 미만 → warning.

#### 필터
- 소스 필터 (composite_score 기반 9 카탈로그)
- 레벨 필터 (V-Level 0-11)
- 권리 표지 필터 (`curation_metadata.rights_review.action`: 공개 전 숨김 `hide_before_public_launch` / 요청 시 내림 `keep_takedown_on_request` / 표지 없음) — 저자 칸 아래 「권리 표지」 배지. 표지만 있고 노출·상태는 바꾸지 않는다(2026-12-04 사용자 결정 · `scripts/lcp/rights-review/mark.mjs`)
- 상태 필터 (전체 / 처리 중 / 검토 대기 / 게시됨 / 실패 / 보관됨)
- 제목/저자 검색

#### 일괄 액션 (체크박스 + Toolbar)

| 버튼 | RPC / 엔드포인트 | 효과 |
|---|---|---|
| **Dev 일괄 처리** | `/api/lcp/dev-process` (순차) | 처리중+검토대기 선택분을 로직 파이프라인으로 dev 처리 — 수집·정규화·분절·분석·추출·V-Level·**LibriVox 자동매핑**까지. 배너에 `🔊 매핑 N · ⏳ 매핑큐 M` 집계 |
| **스크립트 퀴즈 큐** (v06.114) | `enqueue_quiz_jobs(uuid[])` | ready/published+챕터 존재 선택분을 `book_curation_jobs`(`task_type='quiz_gen'` — v06.x 매핑 큐와 통합, 구 `book_quiz_jobs` DROP)로 적재. 챕터별 스토리 퀴즈(문항 수 = `quiz_target_per_chapter(book_v_level)` 곡선 3~10) 생성 큐. 실 생성=Claude Code 드레인(`scripts/lcp/generate-chapter-quiz.mjs`) → `QuizJobsBanner` 진행률(chapters_done/total·문항수) |
| **레벨 검토 큐** (v06.x Phase 1) | `enqueue_review_jobs(uuid[],'level_verify')` | ready/published 선택분을 `book_curation_jobs`(`task_type='level_verify'`)로 적재. Claude Code 드레인(`scripts/lcp/review-book.mjs`)이 본문을 읽어 CEFR/V-Level 재판정 → `result` verdict 기록 + 승인 시(`--correct`) `library_books` 교정. 저신뢰 CEFR(<0.85) 도서 품질 검토용 |
| **어휘 감사 큐** (v06.x Phase 1) | `enqueue_review_jobs(uuid[],'vocab_audit')` | **published**(발행 단어장 존재) 선택분을 `task_type='vocab_audit'`로 적재. Claude Code 드레인(`scripts/lcp/audit-vocab.mjs`)이 발행 단어장의 뜻·품사·레벨·register 를 문맥 근거로 점검 → `result.flagged[]` 기록. 실 교정은 `dict-*` 스크립트로 별도(감사=식별) |
| **소스로 되돌리기 (삭제)** | `admin_bulk_requeue_books(uuid[])` | 처리중 ∪ 검토대기 선택분 → library_books DELETE → BulkFetchTab 복귀. (구 `처리중→소스GET`+`검토대기→소스GET` 2버튼이 동일 RPC 라 1버튼으로 통합) |

> 드레인 큐 통합 (v06.x): 생성/매핑(quiz_gen·voice_map) + 검토(level_verify·vocab_audit) 를 `book_curation_jobs` 단일 큐 + `DrainQueueBanner` 단일 배너(🔊 매핑 / 📝 퀴즈 / 🔬 검토)로. 드레인 오케스트레이터 `scripts/lcp/drain.mjs`: `list`(미완 잡 대시보드) · `next [book_id]`(책별 task 실행 런북 — 4 helper 로 라우팅). 4 task 모두 Claude Code(LLM) 판단 필요라 자동 실행 X, "무엇을·어떻게" 단일 진입점.
> 통합 정리 (v06.x): 구 `검토대기 → 처리중`(draft 삭제 reclassify) 버튼은 제거 — 재처리(Dev 일괄 처리)로 대체. RPC `admin_bulk_set_books_curating` 자체는 DB 에 잔존.

**LibriVox 매핑 자동화 (v06.35)**: 이전의 수동 "매핑 큐 등록(Claude)" 버튼은 제거. `dev-process` 가 분석 직후 `autoMapLibriVoxForBook` 를 호출해 **count-gate 통과 시 즉시 `librivox_audio` 저장**. 정합 실패본만 `book_curation_jobs` 큐에 자동 등록(Claude Code 수동 정합 대상) → 리스트 행에 `JobQueueBadge` 노출. 성공/녹음없음은 큐 잡 자동 삭제.

안전 가드 (자동 스킵):
- `is_published=true` 단어장 존재 (학습자 노출)
- `texts.library_book_id` 참조 (사용자 진도)

#### 도서 처리 엔진 (통합, v06.x)

큐 전체 처리와 선택분 처리가 **단일 엔진**(`runProcess`) + **단일 진행 배너**로 통합:
- **큐 처리** — `status='queued'` 도서 ≥1 일 때 노출. **헤더 `▶ 큐 처리 (dev · N권)` 노란 배지** + "작업 순서" 가이드 콜아웃 두 곳(동일 동작). 큐 도서 전량을 순차 처리.
- **선택분 처리** — 체크박스 선택 후 Toolbar 의 `Dev 일괄 처리` (처리중 ∪ 검토대기 ∪ 실패).
- 둘 다 `/api/lcp/dev-process` 를 도서별 순차 호출 (유한 목록 → 무한 루프 불가). 진행 배너: 성공/실패/남음/경과 + `🔊 매핑 · ⏳ 매핑큐` 집계 + `중지`/`계속`. **완료 시 `검토 대기 보기 →` 액션**(목록을 처리 결과로 필터해 검수로 연결).
- **`⟳ 새로고침`** (헤더) — 상단 통계 + 목록(RSC) + 매핑/퀴즈 큐 배너 일괄 갱신 (소스 GET·큐레이션·Claude Code 드레인 후 out-of-band 변경 반영).
- (구: `dev-drain-queue` 5권/라운드 루프 → 단일 엔진으로 대체. 라우트는 2026-09-06 삭제 — 호출부 0.)

#### 도서 상태 흐름 표시

`StatusPill` (5 tone): success(게시됨) / warning(검토대기) / info(처리중) / danger(실패) / neutral(보관됨)

`ExtractionCell` (4-state):
- extracted=0 → "—"
- coverage=100% + unbound=0 → "✓ 완료"
- coverage≥95% → "{n}% · {unbound}↑" info
- coverage<95% → "{n}% · {unbound}↑" warning

### /admin/curation/preview/[bookId]

`AdminReviewClient.tsx` — 도서 본문 검수 + 챕터 nav + LibriVox 매핑 패널 + 챕터 단어장 검수 + 추출 패널 + **챕터 퀴즈 검수**.

#### 삽화 제작

본문 검수에서 두 삽화 판본이 연결된 도서의 「독서 화면 삽화」로 기본판과 영화판을 고른다. 장·쪽 수를 확인하고 적용하면 도서의 독서 화면과 첫 장 미리보기에 해당 판본이 사용된다. 선택한 판본의 검수 삽화가 없는 장은 본문만 표시한다. 영화판 인물 기준 그림을 연결한 도서는 도서 팝업에서도 같은 캐릭터를 표시한다.

새로 회화 삽화 제작을 시작하는 도서는 최근 40년 내 같은 원작을 직접 각색한 극장 영화와 OTT 영화·시리즈 등의 최초 공개일을 비교한다. 배급사·플랫폼에서 가장 최근 공개작과 시리즈의 최신 공개 시즌을 확인한다. 기존 작품의 재방영·재등록, 무대 공연 실황과 파생작은 제외한다. 작품명·매체·시즌·최초 공개일·출처 URL과 색·조명·구도·복식, 인물별 배역을 작업 기록에 남긴다. 원문의 시대·사건과 시점별 인물 참조를 기준으로 독창적인 얼굴과 장면을 설계한다. 기존 도서는 백업을 불러와 해당 판본의 화풍과 인물 기준을 이어 간다.

권리·장르·V-Level이 확인된 검토 대기 또는 발행 영어 도서에서 본문 검수의 현재 장을 사용한다. 동화·우화·그림책은 제작 대상에서 제외한다.
생성·검수 기준의 정본은 `illustration-production.ts`의 `ILLUSTRATION_QUALITY_STANDARD`다. 원문 이해는 기본이며 인물의 매력·관계·긴장·유머·분위기로 책의 매력과 재미를 더하는 것이 목표다. 실제 기준 이미지로 같은 인물임을 유지하고, 핵심 가치에 영향을 주는 문제만 보정하며 작은 색·주름·소품 차이는 수용한다. 화면의 「삽화 생성·검수 기준」과 내보내는 `qualityStandard`는 같은 기준을 사용한다. 새 검수는 독자에게 더하는 가치를 한 문장으로 기록하고 기준 버전과 함께 브라우저 작업 기록·백업 JSON에 보존한다. 이전 메모 없는 검수도 유효하며 이 기준 추가만으로 완료분을 재생성하지 않는다.
원문 문제는 기존 Standard Ebooks GET 수집기로 재수집해 판본·장·해시·구간을 대조하고 복구 방법을 찾는다. 다른 판본을 기존 원문으로 위장하거나 「소스로 되돌리기(삭제)」로 학습기록을 지우지 않으며, 기존 권리·DB 승인 절차를 유지한다. 도서별 제작 세션은 한 책의 원문·참조·검수만 다루고 묶음별 핵심 평가 후 다음 구간을 이어 간다.
인쇄 쪽은 판본·쪽 이름과 처음·끝 구절로 원문 범위를 고정하고 원래 분량을 유지한다. 쪽 표시가 없는 원문은 수준별 목표량(V0–4 240, V5–6 410, V7–8 620, V9–11 680단어)과 문단·문장 경계로 조판한다. 같은 원문 버전에서 이전 조판으로 검수한 쪽이 있으면 그 장의 이전 조판을 이어 가며, 화면과 작업 JSON에 같은 목표량·원문 범위를 사용한다.
수준은 조판 목표량과 시각 정보량을, 장르는 표현 초점을 정한다. 추리(단서·반응), 모험(행동·공간), 희곡(인물·동선), 운문(이미지·대조), 그 외 문학(관계·정서 변화)을 구분한다. 설명 글의 SVG는 역사·전기의 사건·시간, 과학·교과서의 구조·과정, 그 외 개념·근거 비교를 사용한다. `illustrationProfile`의 `rendering`은 쪽당 정적 그림 한 개와 실행 도구(회화: 내장 ImageGen, 도표: 코드 SVG)를 정하고 `genreFocus`는 근거와 표현 방향을 전달한다. 이 설정은 관리자 화면과 작업 JSON에 함께 표시되며 임의의 API 모델명이나 다른 생성 도구로 자동 대체하지 않는다. Codex 작업 JSON은 왼쪽 전면 삽화, 오른쪽 원문 계약을 유지한다.
제작 전에 원문 전권을 기준으로 시대 유지·시대 중립·현대 배경 중 하나를 정한다. 사건과 인물 관계를 성립시키는 시대의 복식·건축·소품·생활상은 유지한다. 특정 시대가 원문의 이해를 좌우하지 않는 책은 시대 중립을 우선 검토하고, 현대 공간과 복식이 전권에 모순되지 않을 때 현대 배경을 쓸 수 있다. 구도와 채색은 현대 문학 출판 삽화 기준으로 검수한다. 한 책 안에서는 설정·매체·팔레트·인물 외형을 이어 간다. 회상·성장으로 큰 나이 차이가 원문에 있는 인물은 같은 ID의 나이대별 검수 참조를 써서, 새 컷을 기준 이미지와 앞뒤 컷에 나란히 놓고 얼굴과 나이 인상을 확인한다.
쪽마다 중심 행동·반응·관계·변화의 단서와 해당 쪽의 근거 문장 하나를 고른다. 미검수 쪽 원문만 읽고 이미지 생성에는 시대·장소·중심 행동·인물 ID와 매력 표현 의도의 짧은 지시를 쓴다. 적합한 기존 컷과 인물 참조를 우선 재사용하며 새 컷은 쪽당 한 개를 기본 한 번 생성한다. 인물 동일성·원문·핵심 장면·매력 전달에 영향을 주는 문제만 보정하고 생성 횟수·실작업 시간·실제 용량을 남긴다. 그림에 해설·대사·정답을 넣지 않는다. WebP는 480px 52 KiB·720px 100 KiB를 목표로 인코딩하고 실제 표시 품질을 검수한다.

《주홍색 연구》 1장은 1891년판 13–18쪽의 첫 문장부터 장 끝까지 이어지는 원문(342·524·527·521·514·337단어)에 묶인다. 13–16쪽의 검수 그림은 재사용하고 17쪽(홈스의 반창고·약품 얼룩이 있는 손)과 18쪽(동거 약속의 악수)을 같은 인물 참조로 제작했다. 18쪽은 이 장에 속한 본문까지만 포함한다. 경계는 [17쪽](https://en.wikisource.org/wiki/Page:A_study_in_scarlet.djvu/23)·[18쪽](https://en.wikisource.org/wiki/Page:A_study_in_scarlet.djvu/24)의 인쇄 구간과 대조한다. 「그림 속 장면을 원문에서 찾기」는 해당 쪽의 준비된 근거 문장을 강조·이동하며 숙달 기록을 만들지 않는다. 다른 장의 삽화 링크도 독자가 읽는 현재 장 안에서 이어진다. 원문 해시·문장 범위·단서가 맞지 않으면 해당 삽화 쪽을 노출하지 않는다.

《주홍색 연구》의 후속 장은 Standard Ebooks 원문과 DB의 14장 해시를 대조한 전자 조판이다. 등장 인물의 실제 기준 이미지를 매 생성에 참조하고 비교 시트로 검수한 정적 삽화만 연결한다. 1장 얼굴을 유지하며 새 인물과 원문에 따른 나이·복장·수염 변화는 같은 ID의 버전으로 보존한다. 새 인물은 실제 새 그림을 별도 ID의 참조로 보존하며, 원문 불일치를 부분 보정한 컷은 검수된 버전만 연결한다. 독서 연결은 `lib/reader/scarlet/chapters.json`에 검수된 장의 해시·전체 원문 범위·근거·자산만 기록하고, `production.json`에 인물·시도·용량·완료 및 남은 장을 보존한다. 1장 6개 인쇄 구간과 2–14장 68개 전자 조판 구간을 연결해 전체 14장 74구간을 읽는다. 전자 조판을 인쇄 쪽으로 표시하지 않는다. 마지막 장의 발자국 회상 한 컷은 같은 사건을 그린 3장의 검수 자산을 재사용한다. 이미지 검수는 AI 검수이며 실제 학습자 흥미·학습 효과는 미검증이다. 책 전체 완성은 14장의 제작·검수·읽기 연결이 모두 갖춰진 때만 판정한다.

반복 인물 ID·기본 나이대·외형·복장·기준 이미지 경로, 인쇄 쪽, 검수 경로는 이 브라우저의 도서별 작업 기록에 보관한다. 나이대별 참조의 시점·원문 근거·상대 경로는 같은 인물 ID에 연결되며 백업과 새 작업 JSON에 포함된다. 기본 인물 기준이 같으면 참조 시점 추가·수정으로 기존 검수가 바뀌지 않는다. 다른 브라우저에서는 백업 JSON을 불러온다. 원문·범위·인물 버전이 같은 검수 완료 쪽은 내보내기에서 건너뛴다. 회당 최대 6쪽의 작업 파일에만 원문을 담는다. 결과 이미지는 로컬 파일로 열어 대조하며, 작업 준비와 검수 기록은 도서 발행이나 자산 업로드를 실행하지 않는다.

《빨간 머리 앤》은 `lib/reader/books/anne-of-green-gables.json`에 저장 원문 해시가 확인된 1·2장 14쪽을 연결하고 주요 인물 6명의 초상을 소개한다. 사용자가 지정한 2025 《Anne Shirley》의 작화를 참조하며, 첫 장은 레이철이 매슈의 외출을 관찰하는 장면으로 시작한다. 7장 2쪽과 7·17·32장의 본문 서명·추신 복원 자료는 `data/reading-illustrations/anne-of-green-gables`에 별도로 보존한다. 복원 장은 새 원문 해시가 DB에 반영되기 전에는 Reader 장 목록에 등록하지 않는다. 제작·검수 완료와 DB 적용·Reader 연결을 구분한다.

#### LibriVoxAudioPanel (v06.34)

`chapter_parts` + `flat` 두 모드 모두 connected 인식. legacy `mode === null + aligned === true` 도 flat 으로 자동 격상.

`POST /api/admin/library/save-librivox-audio`:
- `build_chapter_map: true` — Roman 파서 시도
- 실패 시 단권 + section_count match → 자동 `flat` 폴백
- 응답: `fallback: 'flat_from_chapter_parts'`

#### ChapterWordSetsAdminSection (v06.32)

Client 전환. 표 행 `role="button"` + Enter/Space 키보드 + `ChapterWordSetPreviewModal` (admin 전용 — 구독 CTA 없음, 단어 전수 fetch + sort_order DESC + 발음 듣기 + 추출 메타 JSONB).

#### ChapterQuizAdminSection (v06.117)

챕터별 퀴즈(`library_chapter_quiz`) 검수. 서버 `fetchBookChapterQuizzes`(authed admin 직접 read — 발행 상태 무관, 미발행 검수 가능) → 챕터별 문항수 표 + 커버리지/저문항(<3) 경고 + 생성 잡 배지(`book_quiz_jobs` done/running/failed·chapters_done/total). 행 클릭 → `ChapterQuizPreviewModal` (문항 EN+KO·4지선다 **정답 초록+아이콘**·본문 근거 snippet Lora italic — 검수용 정답·근거 노출, 학습자 플레이는 숨김). 데이터는 서버 pre-fetch → props(모달 client fetch 없음, RLS 안전).

#### BookExtractionPanel

`extract_vocabulary_for_user_v2(uuid, text[], text='auto')` 테스트 UI.
- composite scoring preview (P70/75/80)
- meta cells (적용/글/본인/gap/N)

---

## /admin/articles — ACP 큐레이션 콘솔

**`CurationConsole` (v06.87)** — 소스별 탭 → **4단계 파이프라인 + SourcePolicy 분기 단일 화면**. VOA/The Conversation 등 소스 차이는 정책 4축(supply/media/derivation/attribution)으로만 분기 — `if(source==='voa')` 하드코딩 금지(`useSourcePolicy`/`resolveSourcePolicy` 단일 출처).

| 단계 | 컴포넌트 | 내용 |
|---|---|---|
| ① 커버리지 | `CoverageMatrix` + `SourceFeedList` | register×CEFR 발행 gap(빗금)/filled · 소스/feed별 후보 현황(`listSourceFeedHealth`) |
| ② 소스 GET | `CandidateTable` (+ `BulkArticlesTab` 대량) | seed-list 6컬럼 + score 막대 + audio(policy.media) + 다중선택 → `/api/acp/enqueue` · 라이브 RSS(`VoaFeedTab`/`RssFeedTab`) 보조 |
| ③ 검수 | `ReviewPanel` (3패널) | 큐 상태 dot / 에디터·player / `computeGateItems(policy)` 동적 게이트 + 발행 |
| ④ 발행 | `CuratedArticlesTab` | published 목록 관리(보관/되돌리기/삭제) |

`PolicyBar` — 소스 선택 시 정책 4축 라이브 렌더. SourcePolicy 정의는 `@vocaflow/library-pipeline/curation-spec`(C2 공유 자산 · drift-lock vitest 18). 피드: `/api/admin/articles/{nasa|nih|voa|wikinews|the_conversation|simple_wikipedia}-feed`(arxiv 제거 v06.69) → seed_catalog/큐 → `/api/acp/dev-process`.

**딥 검수 (v06.51 · 본문·단어 편집 — ReviewPanel "딥 검수" 링크로 재사용)** — `/admin/articles/preview/[id]` (LCP 책 검수 4패널 1:1 미러):

| 패널 | 글 버전 | 책 대응 |
|---|---|---|
| 본문 리더 + 게시 게이트 | 단일 섹션 리더 + 상단바(상태/신뢰도/게시) + 푸터(지금 처리·재분석/재처리/보관) | AdminReviewClient |
| 보이스 연결 | `audio_url` 검증/미리듣기/연결·해제 (`/api/acp/set-audio`) | LibriVoxAudioPanel |
| 학습 단어 추출 | meta cells + LV 랭킹 테이블 + RegisterBadge | BookExtractionPanel |
| 검수 팝업 | 단어 전수 + 뜻 + 발음 + 첫 문장 모달 | ChapterWordSetPreviewModal |

액션 RPC: 게시 `admin_force_publish_article`(copyright_safe 강제 + media='audio' 소스 audio 게이트) / 보관 `admin_archive_article` / 재처리 `admin_requeue_article` / 처리 `dev-process`. vocab 은 service-role 로 로드(테이블 admin RLS 없음).

---

## /admin/vocab/* — VCB

| 경로 | 내용 |
|---|---|
| `/admin/vocab` | VCB 메인 |
| `/admin/vocab/studio` | **단어장 Studio** — 유형 30종(시중 26 + 고유 4) 조립 · 7지표 채점 · 발행. 채점 통과선 0.80 미달이면 발행 버튼이 잠긴다 |
| `/admin/vocab/runs` | runs 목록 |
| `/admin/vocab/runs/new` | 신규 run |
| `/admin/vocab/runs/[id]` | run 상세 |
| `/admin/vocab/runs/[id]/seed` | seed 입력 |
| `/admin/vocab/runs/[id]/seed/preview` | seed 검증 |
| `/admin/vocab/sources` | sources 목록 |
| `/admin/vocab/sources/new` | 신규 source |
| `/admin/vocab/curate/[run_id]` | curate hub |
| `/admin/vocabulary` | 사전 검색·분류 필터·선택 단어 상세 |

컴포넌트 (`components/admin/vcb/`):
- 8 step 워크플로우
- `VcbSeedFlow.tsx` / `VcbStep4LookupCard.tsx` 등
- `studio/StudioClient.tsx` + `studio/ScorecardPanel.tsx` — Studio (blueprint 갤러리 · 채점 결과 · 목차 미리보기)

Studio 는 보강(LLM)을 거치지 않고 **이미 있는 사전·코퍼스 데이터를 조합**한다. 사전에 없는 단어를
새로 채워야 하면 Runs(8-step)로 간다. 발행은 서버가 같은 레시피로 다시 조립해서 하므로
화면이 들고 있던 결과가 그대로 쓰이지 않는다(사이에 사전이 바뀌면 결과도 바뀐다).
CLI 동등물: `pnpm vcb:compose --blueprint <id> [--commit]` · 평가: `pnpm vcb:compose-eval`

---

## /admin/vrl/* — VRL (v06.28 신설)

| 경로 | 상태 | 책임 |
|---|---|---|
| `/admin/vrl` | ★ 실 구현 | Dashboard — KPI 4 (의심/진단/사용자/snapshot) + V-Level 12 진행 |
| `/admin/vrl/taxonomy` | ★ 실 구현 | 4 tab (Levels/Tracks/Domains/Skills) read-only |
| `/admin/vrl/automation` | ★ 실 구현 (v06.34) | pg_cron + V-Level 분포 + 진단 활용도 + track 분포 |
| `/admin/vrl/concerns` | 조회 구현 | `vrl_data_integrity_concerns` cleanup |
| `/admin/vrl/diagnostic` | 조회 구현 | 진단 시드/문제 편집 |
| `/admin/vrl/users` | 조회 구현 | `user_profiles.current_v_level` 분포 |
| `/admin/vrl/snapshots` | 조회 구현 | `user_level_snapshots` audit chain |

### 데이터 쿼리

`apps/web/src/lib/admin/vrl/queries.ts`:
- `fetchVrlDashboard` — revalidate 60s
- `fetchVrlTaxonomy` — revalidate 300s

### Phase 2J Automation 대시보드

5 admin RPC:
- `cron_jobs` 
- `cron_runs` (최근 10)
- `snapshot_counts` (by reason/scope)
- `v_level_distribution`
- `diagnostic_use`

Phase 2K Polish:
- middleware `/admin/*` RBAC guard (`user_profiles.role` check + redirect)
- cron alert (`pg_notify 'vrl_cron_alert'` when failed>0)
- track distribution RPC + dashboard 섹션 (3 track × L1-L10 bar)

---

## /admin/comic — CCP (Comic Curation Pipeline · 신설)

도서 → 만화 큐레이션·생성·QC·발행. AdminSidebar 사용자&콘텐츠 그룹 등재(`BookImage`).

| 탭 | 기능 |
|---|---|
| **Catalog** | 만화화 대상 도서(ready/published) + 만화 상태(없음/초안/발행)·컷수·큐 상태. 체크박스 → **만화 생성 큐**(`enqueue_comic_jobs`) |
| **Published** | 생성된 만화(초안/발행) 관리 — QC 게이트(`panels_pass`) 통과분만 **발행**(`admin_set_comic_published`) · 회수 |

- KPI 4: 대상 도서 / 초안 / 발행됨 / 큐 대기.
- 데이터: `listComicCatalog`(library_books + comic_books 헤더 + comic_gen 잡 병합). 마이그레이션 미적용 시 빈 목록 안내로 degrade.
- 생성 드레인: Claude Code `scripts/lcp/generate-comic.mjs` (drain.mjs 🎞 등록). QC 판정(`qc_verdict`: verbatim_mismatch·rule_violations)은 헤더에 지속 저장(job.result는 재적재 시 소실 → 런 로그 전용).
- 발행 강제 게이트: `admin_set_comic_published` 가 `panels_pass=true` + 컷 존재 검증 후에만 published.

상세 설계: `scripts/comic/docs/COMIC_PIPELINE_DESIGN.md`.

---

## /admin (대시보드)

```
┌──────────────────────────────────────────┐
│ [ShieldCheck]  Admin Console             │
│                대시보드                    │
├──────────────────────────────────────────┤
│ KPI ×4 — 총 사용자 / 활성 / 콘텐츠 / 신고  │
├──────────────────────────────────────────┤
│ 관리 섹션 ×7 — 카드 그리드 (3열)          │
├──────────────────────────────────────────┤
│ 최근 활동 — 타임라인 (실시간 마커)         │
└──────────────────────────────────────────┘
```

KPI 카드는 §13 StatCard 와 다른 디자인 — delta 변화율 (`▲ 12%`) 강조 + 작은 아이콘 박스. 모듈별 색상 액센트로 빠른 스캔.

---

## /admin/pending-words (v06.34 신규)

미바인딩 단어 검수 — Phase 3B 부산물.

- Server Component
- KPI 4
- 200 row read-only
- AdminSidebar 등재

---

## /admin/kice — 기출 분석 뷰 (2026-09-17 학습자 `/csat` 에서 이전)

> **집합 범위 탭(2026-10-01 · 학평 전면 적용)** — 다섯 화면(유형 지도 · 유형 리포트 · 출제 지형 · 사정권 · 한 회차 주파 계획) 머리에 「평가원 / 학평 고1·고2·고3」 탭(`components/admin/csat/ScopeTabs.tsx`, `?set=hakpyeong&grade=N`, 기본 평가원). 통계는 섞지 않는다: 학평 출제 수·지형은 그 학년 회차 전체(서비스 역할, 분석 발행 무관), 유형 리포트는 `csat_type_reports`(organizer·grade) 그 학년 행. 함정 지도·근거 자리 분포·오답 구성은 평가원 구운 값이라 학평 범위에서는 안 그린다(빈 상태 안내). 문항 목록·문항 화면은 학습자 뷰를 따라 발행된 학평만 열린다. 범위 정의 `lib/csat/scope.ts`.

학습자 `/csat` 이 「오늘의 세션」 루프 하나로 바뀌면서(docs/csat-learner-brief.md) 분석을 **읽는** 화면이 관리자
몫이 됐다. 화면 자체는 그대로 옮겼고 학습자 링크(훈련·오버레이)만 걷었다. 사이드바 「교재」 묶음의 「기출 분석 뷰」.
화면도움말 `lib/admin/help/kice.ts`(6 화면). 처분표 [csat-learner/gate0-routes.md](./csat-learner/gate0-routes.md).

| 경로 | 무엇 | 조작 |
|---|---|---|
| `/admin/kice` | 오답 분포 지도 + 유형 카드 26 + 지형·사정권·계획 링크 | 읽기 전용(칩으로 분포 재집계) |
| `/admin/kice/[typeId]` | 유형 리포트 — 첫 절차가 학습자 세션 ③ 「한 줄」의 재료 | 읽기 전용 |
| `/admin/kice/item/[slug]` | 문항 해설 전문 + 강의 재생 — **강의 검수 하네스 경로**(`gate2-play.mts` · e2e 46) | 강의 재생만 |
| `/admin/kice/map` · `/predict` · `/plan` | 출제 지형 · 사정권 · 한 회차 주파 계획 | 읽기 전용 |

⚠️ 「내 기록」 칩과 계획의 「내 약한 것 먼저」는 옛 훈련 기록(`csat_trap_attempts`)을 읽는다. 새 세션 기록은
`csat_session_attempts`(2026-09-17 적용)에 쌓이지만 **이 화면들은 아직 그 표를 읽지 않는다** — 옛 훈련이 없어진 뒤로
칩이 비어 보이는 것은 그 때문이다.

---

## /admin/csat — 교재 공장

### 소재 적격 — 원천별 작업 진행표 (2026-09-25)

`/admin/csat/sources` 첫 화면은 맨 위 수(「지금 다시 세기」) + **원천별 작업 진행표**(`sources/PipelineBoard.tsx` · 모델 `lib/textbook/source-pipeline.ts` · 회차 `lib/textbook/source-rounds.ts`)다. 행=원천 · 열=① 모음 → ② 원문 점검 → ③ 발췌 → ④ 학년 분석 → ⑤ 내용 판정 → ⑥ 실을 수 있음. 남은 일 많은 8원천만 펴고 나머지는 접는다. 칸을 누르면 표 아래 하는 법(예행 먼저 · 명령 복사 · Claude 지시문). 예전 화면(관문 7개 · 탭 3 · 표)은 「자세히 보기」 안 — 주소에 조건이 있으면 펴진다.

### 공장 지도 · 걸음 머리띠 · 용어집 (2026-09-24)

**코드에만 있으면 파이프라인이 아니다**(사용자 지적). 공정 8칸 현황판은 첫 줄부터 「게이트 · 청크 · 밴드 V2 ·
드레인」과 터미널 명령이라, 처음 온 사람이 「교재 한 권이 어떻게 만들어지는가」를 읽어 내지 못했다. 같은
실측을 **쉬운 말 층**으로 다시 편다 — 새로 재는 것은 없다.

| 자리 | 파일 | 하는 일 |
|---|---|---|
| 공장 지도 `/admin/csat` | `app/admin/csat/page.tsx` + `components/admin/factory/FactoryMap.tsx` | 맨 위 **「지금 가장 먼저 할 일」 카드 한 장**(흐름에서 가장 앞선 순조롭지 않은 걸음) → **여덟 걸음** 4×2 칸(숫자 하나 · 상태 색+모양+글자 · 누가) → **낸 뒤 살피기**(다음 주문으로 도는 고리) → **기준을 세우는 곳**(기출 · 시중 비교 · 학년 계단 — 라인을 막지 않는 옆줄) |
| 걸음 머리띠 | `components/admin/factory/StepHeader.tsx` | 모든 단계 화면 맨 위. 공장 지도 ← · 「걸음 N / 8」 · 한 줄 설명 · 들어오는 것 → 이 걸음 → 나가는 것 · 누가 · 사람이 정할 것 · 낱말 툴팁 · 「예시 보기」(전/후) · 앞뒤 걸음. `StageFrame` 이 공정 id 로 자동으로 붙인다 — 공정 이름·계약 세 줄은 「자세히 — 운영자용」으로 접었다 |
| 용어집 `/admin/csat/help` | `app/admin/csat/help/page.tsx` · 정본 `lib/csat/factory-glossary.ts` | 점선 밑줄 낱말 전부. 툴팁(`FactoryTerm`)과 이 화면이 **같은 한 곳**에서 읽는다. 「예전 말」 칸이 코드의 말(밴드 · 조판 · 드레인 …)을 쉬운 말로 잇는다 |
| 숫자로 자세히 `/admin/csat/details` | `app/admin/csat/details/page.tsx` | 옛 공정 현황판(눈금 · 실행 줄 · 자유도 · 권별 제작 단계)을 **그대로** 옮겼다. 지운 것 없음 |

**걸음 ↔ 공정** (`lib/csat/factory-plain.ts` 가 정본): ① 무엇을 만들까 `/new` · ② 글감 모으기 `/sources` · ③ 글감 고르기
`/sources?view=eligibility`(판정 스냅샷) · ④ 지문 채우기 `/sourcing`(공정 source) · ⑤ 문제 만들기 `/authoring` · ⑥ 해설 달기
`/explain` · ⑦ 확인하기 `/review` · ⑧ 책으로 내기 `/press` · ↺ 낸 뒤 살피기 `/catalog`(공정 operate).

- **글감 고르기는 안 본 글감이 있어도 「순조로움」**이다 — 실어도 되는 글감이 있으면 뒤를 막지 않는다. 안 본 몫(43,477)을
  「할 일 남음」으로 칠하면 이 칸이 맨 위 카드를 영원히 차지해 실제로 뒤를 막는 걸음을 가린다.
- **화면 위의 말에 개발 말이 없다** — `JARGON` 목록을 `factory-plain.test.tsx` 가 지도 · 머리띠 · 용어집 쉬운 칸 · 지도 도움말에서 훑는다.
  단계 화면 **본문**(머리띠 아래)에는 아직 공정의 말이 남아 있다 — 다음 걸음이다.
- 상태 배지 글자는 테마 토큰(`--success-ink` 등)이다 — 고정 hex 는 다크에서 초록 글자가 안 읽혔다.

### 공정 8칸 (운영자용 현황판 — 이제 `/admin/csat/details`)

**요청은 「파이프라인」이었는데 오래 조회 표 세 개였다.** 표는 "지금 몇 개인가" 에는 답하지만
"다음에 무엇을 돌려야 하는가" 에는 답하지 않아, 관리자는 화면을 보고도 터미널로 가
스크립트 197개(csat 131 · textbook 66)를 뒤져야 했다. 2026-09-05 에 **시중 교재 제작 공정을
그대로 8칸으로 세운 라인**으로 재설계했고, 옛 표 세 개는 공정 ①로 내려갔다.

### 레인 둘

| 레인 | 공정 | 하는 일 |
|---|---|---|
| **전략 연구소** | ① 기출 원천 · ② 기획 · ③ 설계 | 무엇을 만들지 정한다 (산출물은 규격·표·판정) |
| **생산 라인** | ④ 소재 · ⑤ 집필 · ⑥ 해설 · ⑦ 검수 · ⑧ 조판·발행 | 정한 대로 찍는다 (산출물이 학습자에게 간다) |
| **매대** | ⑨ 운영·개정 | 낸 것이 팔리는지 보고 다음 판을 정한다 (산출물은 책이 아니라 **다음 판의 근거**) |

한 줄에 섞으면 "재고가 많다" 가 "잘 만들고 있다" 처럼 읽힌다 — 연구소가 규격을 바꾸면
라인의 재고가 통째로 낡으므로 정반대다. 그래서 레인을 가른다.

### 공정 9칸 — 시중 대응과 게이트

| # | 공정 | 시중 공정 | 게이트 | 실측 눈금 |
|---|---|---|---|---|
| 1 | 기출 원천 | 출제경향 분석 | 사정권 배점을 덮은 회차 | `csat_coverage()` RPC |
| 2 | 기획 | 시장조사·경쟁교재 분석 | 구속 출판사 지수 ≥ **1.200** | `textbook-publisher-benchmark*.json` |
| 3 | 설계 | 이원목적분류표·목차 | 사다리가 선언한 유형을 라인이 만들 수 있는가 | `SERIES_SPINE` × `csat_stage_gates` |
| 4 | 소재 | 지문 섭외·저작권 | **지문으로 채우는** 밴드에 지문이 있는가 | `csat_source_snapshots` (6h 크론 · `csat_source_rollup()`) |
| 5 | 집필 | 원고 집필(문항) | 사다리 칸에 재고 0이 없는가 | `csat_dcp_items` 칸별 count |
| 6 | 해설 | 정답해설 집필 | 해설 보유율 100% | `answer_key->>explanation_ko` |
| 7 | 검수 | 초교·재교·삼교 + 감수 | **층 4개 전부** 통과 | 아래 |
| 8 | 조판·발행 | 조판·교정쇄·인쇄 | 계단마다 최신 규격 권 | `textbook_volume_renders` |
| 9 | 운영·개정 | 증쇄·개정·절판 | 나간 권마다 **사람 결재**와 **수요 신호**가 있는가 | `colophon.publish` · `user_textbook_selections` |

⚠️ **⑨ 는 2026-09-23 까지 이 표에만 있었다.** 2026-09-06 부터 이 문서는 「공정 9칸」이라 적고
⑨ 를 **진열**(구성요소 지수 ≥ 1.200)로 실어 두었는데, `FACTORY_STAGES` 에는 **여덟 칸뿐**이었다 —
아무도 그 눈금을 안 재고 있었고 현황판도 ⑧ 에서 끝났다. 그래서 여덟 칸이 통과하는 날 화면이
초록이 됐는데, 그 시점의 실측은 **나간 19권 중 발행 결재 1권 · 학습자가 고른 권 3권**이었다
(어휘·구문 12권은 찍혀서 매대에 있는데 아무도 안 집었다). DD-77 이 ⑨ 를 **운영·개정**으로 세우고
진열의 「구성요소 지수」는 그 안의 눈금으로 들였다 — 다만 값은 **「못 잼」**이다:
`apparatus-surface-probe.mjs` 가 `--out` 없이는 리포트를 안 남겨 앱이 읽을 값이 없다.
지우면 이 문서가 주장하던 축이 조용히 사라지고, 채우면 없는 수를 지어내는 것이 된다.

⚠️ **9칸은 2026-09-06 에 늘어난 것이다.** 8칸까지는 전부 **문항의 품질**을 재는데,
학습자가 교재를 고를 때 보는 것은 **책의 껍데기 전부**다(표지·머리말·목차·단원 도입·어휘·
해설·판권…). 그 축을 아무도 안 재는 동안 상세면은 시중 구성요소 14축 중 **1축**이었다 —
문항 지수 1.2 를 넘긴 채로. 기준선은 코퍼스 20종 실측(중앙값 5 · 최다 8)이고
정본은 [`textbook/apparatus.ts`](../packages/library-pipeline/src/textbook/apparatus.ts) 다.

### 한 화면에 다 펼치던 것을 걷어냈다 (2026-09-05)

「너무 복잡하다」를 먼저 **숫자로 바꿨다** — 화면마다 같은 표본으로 덩어리·글자·조작을 세는
회귀(`__tests__/density.test.tsx`)를 두고 실측했다. 현황판이 **덩어리 284 · 글자 2,171** 로
다른 공장 화면(62~143)의 **2~4배**였다. 공정 8칸의 눈금·게이트·명령을 전부 펼쳐 놓은 탓이다.

| | 전 | 후 |
|---|--:|--:|
| 현황판 덩어리 | 284 | **94** (−67%) |
| 현황판 글자 | 2,171 | **422** (−81%) |
| 현황판 조작 | 32 | **12** (−63%) |
| 기획 글자 | 1,391 | **1,123** (−19%) |

**셋을 고쳤다:**

1. **라인 도식** — 카드 8장 대신 한 줄 그림. 상태를 **색 + 모양 + 글자** 세 겹으로 적는다.
   색만 쓰지 않는 이유는 실측이다: 상태 4색을 팔레트 검증기(`dataviz`)에 넣으면
   「통과(초록)」↔「몫 남음(주황)」의 색약 분리가 **ΔE 7.8**(protan)로 경고 대역이다.
   그래서 채운 원 / 반쯤 찬 원 / 사각 / 점선 원으로 모양을 갈랐다. 병목 뒤의 연결선은
   점선으로 끊어 그린다 — 앞이 막히면 뒤로 원고가 안 넘어간다.
2. **한 번에 한 칸만 편다** — 기본 선택은 병목이라 열자마자 고칠 것이 펼쳐져 있다(철학 2).
3. **같은 8칸을 세 번 그리던 것** — 사이드바 하위 메뉴 · 공정 레일 · 라인 도식. 레일을
   지웠다(`FactoryRail.tsx` 삭제). 남긴 것은 **어디로 갈까**(사이드바)와
   **지금 어떤가**(도식) 하나씩이다.

### 좌측 메뉴 2단 (레인별)

교재 공장 하위가 한 줄로 여덟이면 어디서 성격이 바뀌는지 안 보인다. `NavItem.group` 으로
레인 머리글을 넣었다 — **전략 연구소**(①②③) / **생산 라인**(④⑤⑥⑦⑧).
⑥ 해설은 아직 화면이 없으므로 **링크가 아니라 「준비 중」 글자**다(`NavItem.pendingNote`) —
빼면 현황판 도식과 메뉴가 어긋나고, 링크로 걸면 눌러 보고 「고장」이라고 판단한다.

### 표를 그림으로

| 화면 | 전 | 후 |
|---|---|---|
| 기획 | 축마다 「우리/시장/지수」 세 숫자 | **발산형 막대** — 중립 1.000 을 가운데 두고 이김(초록)/짐(빨강), 목표 1.200 눈금 |
| 집필 | 유형×수준 숫자 표 | **히트맵** — 로그 농도(재고가 3~91,474 로 네 자릿수 차라 선형은 패턴이 안 보인다) + 범례 |
| 검수 | 카드 4장 나란히 | **층 도식** — 위에서 아래로 쌓고, 처음 걸리는 층 아래는 흐리게(원고가 거기까지 오지 않았으므로 아래 수치는 통과율이 아니다). 명령은 층마다 접힘 |
| 조판 | 「조판된 계단 N / 7」 숫자 | **사다리 띠** — 7단을 칸으로 그려 **어느 학령이 비었는지** 보이게. 옛 규격은 주황 테두리, 해설 안 붙은 권은 빨간 점. 범례는 글자 없는 기호(점)에만 — 칸 안에 이미 상태 글자가 있어 나머지는 중복이었다(밀집도 예산이 잡음) |

숫자는 지우지 않았다 — 색약·흑백 인쇄·스크린리더 때문이다. 농도는 **거들 뿐**이고,
재고 0(`—`)과 못 셈(`?`)은 색이 아니라 글자로 가른다(할 일이 정반대다).

학평 분석 export는 로컬 코퍼스와 DB 원문·발문·선지·정답을 대조한 뒤 원문·정답 해시를 붙인다. 기존 입력 청크는 결과의 출처로 보존하며 원문·정답 교정은 `--redo`로 새 입력을 만든다. 결과가 아직 없는 입력도 대체 관계에 기록하므로 늦게 끝난 옛 결과가 새 교정을 밀어내지 않는다. 교정 결과가 누락되거나 검수에 실패하면 해당 문항의 옛 예약만 해제해 복구하며 같은 청크의 다른 진행 문항은 예약을 유지한다. 진행 중 복구 입력은 옛 정상 결과의 완료 여부와 관계없이 보존하고 중복 배정하지 않는다. import는 모든 교정 필드를 비교하고 현재 원문·정답 해시와 다른 입력은 건너뛴다. 정답 해시가 없는 옛 입력도 `--redo`로 다시 분석해야 한다(기존 DB 분석에는 영향 없음). 중단된 draft 전환은 같은 청크로 재실행해 복구하며 `--chunk` 부분 적재는 유형 리포트를 덮지 않는다.

### 다층 검수 (⑦)

한 층만 통과한 것을 통과라고 부르지 않는다 — 층마다 보는 것이 다르다.

| 층 | 보는 것 | 근거 |
|---|---|---|
| L1 기계 게이트 | 인용 대조 · 정답 대조 · 순환논법 · 규칙 교정 | `analysis-drain-validate` · `proofread-report` |
| L2 3인 페르소나 | 출제자 · 오답분석가 · 현장강사 전원 pass | `csat_analysis_reviews` (DB 트리거 강제) |
| L3 교차 대조 | 정답 번호 쏠림(χ²+Cramér V) · 지문 규격 | `item-health-report` · 조판 `colophon.review` |
| L4 외부 대조 | 시중 교재 7축 우위 지수 | `market-benchmark --per-publisher` |

⚠️ L2 는 **분석 행이 아니라 문항**을 센다. 분석은 덮지 않고 버전을 올려 새 행으로 쌓이므로,
행을 세면 「2,234 / 830」이라는 270%짜리 눈금이 나온다 — 통과율이 아니라 버전 수다.

### 7축이 재지 않는 것 (기획 화면)

벤치마크 일곱 축은 **전부 종이에서도 잴 수 있는 것**이다 — 해설 보유·길이, 오답 배제, 원문 인용,
유형 수, 지문 어수, 선택지 수. 그래서 1.200 을 넘겨도 그 말의 뜻은 **「더 나은 종이책」**이다.

종이가 원리적으로 못 하는 자리는 넷(개인별 복습 일정 · 오답 재출제 · 수준 맞춤 배본 · 즉시 채점)인데
전부 **관측 위에** 선다. 그래서 화면은 「우리는 그것을 한다」고 주장하지 않고 **관측 수를 그대로
적는다** — 실측 2026-09-05 `csat_item_attempts` **1건**.

임계는 짐작이 아니다. `csat_stage_gates` 의 `item_accuracy` 가 0.65~0.70 이므로, 그 근처 비율을
95% 신뢰수준 ±0.10 으로 잡으려면 `n = 0.7×0.3×(1.96/0.10)² ≈ 81`. **필요조건이지 충분조건이
아니다** — 81회가 한 문항에 모여야 그 문항을 잴 수 있고, 흩어지면 여전히 못 잰다. 화면이 그렇게 적는다.

### 공정별 드레인 지도 (현황판 도움말)

8칸 중 **어디가 Claude Code 몫이고 어디가 결정적 스크립트인지**를 칸마다 표시한다.

| Claude Code 몫 | 결정적 (배치가 정할 일이 아니다) |
|---|---|
| ① 기출 원천 · ② 기획(자료 확보) · ⑤ 집필(원글) · ⑥ 해설 · ⑦ 검수 | ③ 설계(코드 상수) · ④ 소재(수확·프로브) · ⑧ 조판(조합·렌더) |

없어야 할 곳에 드레인을 적으면 「배치를 돌리면 된다」는 오해를 만들고, 있어야 할 곳에 없으면
관리자가 터미널에서 막힌다. `line-screens.test.tsx` 가 이 대응을 회귀로 고정한다(드레인이 내미는
`scripts/` 경로의 파일 존재까지 실측).

### 화면이 명령을 들고 있다

칸마다 **터미널 명령이 그대로 박혀 있다**(복사 버튼 · 「씀」 · 「Claude Code」 표시). 지금까지
그 절차는 화면도움말 안에만 있어 관리자가 펼쳐 읽고 손으로 옮겨 적었다. 명령이 낡으면
회귀 테스트가 잡는다 — `factory-model.test.ts` 가 `scripts/...` 경로의 **파일 존재를 실측**한다.

- 데이터: `lib/csat/factory-model.ts`(공정 정본·판정) + `lib/csat/factory.ts`(실측)
- 하위 화면 3 (레일 + 사이드바 하위 메뉴):
  - `/admin/csat/evidence` — ① 기출 원천 운영. **운영 현황 · 작업 큐 · 문항 탐색** 3개 뷰와
    URL로 복원되는 문항 검토 패널. 학습 준비는 실제 `/csat/dissect` 후보 판정을 사용하며
    원천 결함 6종과 별도로 보여 준다. 우선순위는 원문·채점 → 분석·연결 → 메타 → 보고서.
    영향 수는 중복될 수 있고 파이프라인 제외 수는 처음 막힌 단계만 센다.
    학평 범위(`?set=hakpyeong&grade=N`)에는 **검수 진행** 탭이 더 있다(평가원 범위에는 없음): 문항마다 막힌 이유 하나
    (도표 보류 → 분석 없음 → 교정 먼저 → 사전 검사 다시 → 반려·교정 대기 → 검수 대기 n/3 → 발행됨)와 펼침 안의
    검수 근거(현재 분석 판정·지금 기준 유효 여부·소견 · 사전 검사 시각·검사기 버전·오래됨) · 다음 조치 CLI 명령 ·
    배치 비용(토큰 없으면 「미기록」) · 추적 목록. 유효 승인은 발행 게이트 함수(`csat_valid_review_personas_many`),
    사전 검사는 `review-drain.mjs precheck --commit` 기록(`csat_review_prechecks`)을 읽는다 — 화면은 판정 기준을
    새로 만들지 않고, 읽기 실패는 경고만 보인다(0건으로 그리지 않음). 판정 `lib/csat/hakpyeong-review.ts` ·
    로더 `hakpyeong-review-loader.ts` · 도움말 탭 「검수 진행」. `ledger-import`는 두 JSONL 원장의 모든 행을 쓰기 전에 검사하고 오류 파일·줄을 표시한다. 유효한 날짜와 비어 있지 않은 문자열 메모만 가진 `{date, note}` 줄은 건너뛰고 수를 출력하며, 빈 객체·불완전한 메모·배치 이름 누락은 계속 거부한다. 중첩 JSON의 키·값을 포함한 NUL·짝이 없는 유니코드 서로게이트는 DB 요청 전에 거부하며 정상 이모지는 보존한다. 같은 배치·추적 키는 마지막 기록만 upsert하며 통신 중 실패 시 같은 원장으로 재실행한다.
    기존 **8축·64조합** 매트릭스는 문항 탐색의 교차 진단으로 유지한다. 고유 문항 총합과
    중복 칸 합을 구별하고 셀 클릭으로 정확한 조건을 연결한다. 같은 다중 축 교차는 AND다.
    검토 패널에는 원문 공식 링크·분석·앵커·변경 이력·수정 위치를 단계적으로 공개한다.
    선택 대상 내보내기는 문항 ID·조치 안내·미리보기 명령의 JSON이며 재분석 실행이 아니다.
    지금 재검증은 관리자 GET API로 캐시 없이 다시 읽으며 실패하면 판정을 보류한다.
    재분석·대량 수정·발행을 자동 수행하지 않는다. 전체 MD/JSON·함정 계열·유형 보고서는
    기술 상세에 보존한다. 감사 및 설계 근거: `reports/csat-evidence-operations-20260918.md`.
  - `/admin/csat/strategy` — ② 기획. 출판사별 7축 지수 · 구속점 · **천장(reachableMax)** 판정.
    천장이 목표 아래면 「증거가 막는다」 — 파이프라인을 고쳐도 안 오르니 자료를 구해야 한다
    (실측 2026-09-01: EBS 는 코퍼스에 정답해설 0건이라 해설 축 A1~A4 를 못 재고 천장 1.199)
  - `/admin/csat/blueprint` — ③ 설계. 이원목적분류표(학령 7단 × V-Level × 유형) + 계단 근거 +
    단계 게이트 임계 9. **「함수」 칸과 재고 0 칸을 색으로 가른다** — 초등 3종은 사전의 순수
    함수라 DB 에 없고, 0 으로 그리면 있지도 않은 구멍을 메우게 된다
  - `/admin/csat/sourcing` — ④ 소재. 단계 밴드별 **조판 풀** 재고 + 소스 타겟 + 등록부 대조.
    값은 6시간 크론이 떠 두는 스냅샷에서 읽고(`csat_source_rollup()` · 실측 1.4~2.6초),
    화면은 **언제 잰 값인지**와 직전 대비 증감을 함께 낸다. 조작 1개 — **「지금 다시 잰다」**
    (크론과 같은 RPC `csat_source_snapshot_take` · 재실행 안전 · 드레인 직후에 누른다)
    - ⚠️ **2026-09-15 에 분모를 고쳤다.** 여기 있던 「지문 재고 562편 · S5 0편」은 둘 다 틀렸다:
      `csat_stage_catalog` 는 뷰이고 양쪽 갈래가 `status='published'` 라 562는 **출고분**이었고
      (실측 조판 풀 87,556편 = 그 156배), S5 의 합격선은 `listening` 하나뿐이라 **지문으로는
      영영 안 차는 칸**을 「재료 없음」으로 세고 있었다. 지금은 밴드 판정을 게이트의 metric 에
      맡긴다(`source-rollup.ts` §6) — 목록이 아니라 규칙이라 게이트가 바뀌면 그날 같이 바뀐다
  - `/admin/csat/authoring` — ⑤ 집필. 유형 25 × 수준 9 재고 전량. **사다리 밖 재고**
    (어느 권에도 안 실리는 문항)가 실측 **392,566 / 655,092 = 60%** — 「공급망 비대」가
    문항 층에서 드러나는 자리다. 유형 목록은 상수이고, **유형별 합 == 표 전체 count** 로
    낡음을 잡는다(PostgREST 집계가 꺼져 있어 DISTINCT 를 못 쓴다)
  - `/admin/csat/review` — ⑦ 검수. 층 4개가 각자 **무엇을 보는지**와 함께. 권별 기록에서
    「기록 없음」(검사가 안 돌았다)과 「지적 0건」(돌았는데 깨끗했다)을 색과 글자로 가른다
  - `/admin/csat/press` — ⑧ 조판·발행. 조판된 계단 / 7 · 옛 규격 권 · 해설 안 붙은 문항 ·
    문항 없는 원글. 수치는 조판기가 찍은 값 그대로 — 화면과 손에 쥔 책이 같은 것을 말해야 한다
- 화면도움말: `lib/admin/help/csat.ts` — `csat`(현황판) · `csat-evidence`(운영 현황·작업 큐·문항 탐색)
- AdminSidebar 등재 (`사용자 & 콘텐츠` → `교재 공장`, 들어가면 하위 항목이 펼쳐진다)
- 회귀: `app/admin/csat/__tests__/factory-line.test.tsx` 9종 ·
  `lib/csat/__tests__/factory-model.test.ts` 43종 · `factory.integration.test.ts` 7종(실 DB)
- ⚠️ 첫 로딩 **11초**(실측 2026-09-05) — `csat_dcp_items` 65만 행 전수 count 둘이 대부분이다.
  PostgREST 집계 함수가 꺼져 있어(`PGRST123`) 한 방으로 접을 수 없다. 집계 RPC 를 넣으면 ~1초.
- ⚠️ 전수 count 의 **차가운 첫 호출이 `count=null` + 빈 오류로 돌아온다**(실측: 8.5초 뒤 null,
  2·3회차는 1.0초·0.5초). `headCount` 가 한 번 재시도해 삼킨다 — 안 그러면 화면이
  「해설 못 잼」이라 적고 새로고침하면 멀쩡한 **유령 결함**이 된다.

## ~~/admin/textbook — TBP (교재)~~ → 제거 (2026-09-06)

**파이프라인이 둘로 보였다.** 사이드바에 「TBP Pipeline」과 「교재 공장」이 나란히 있었고 둘 다 같은
교재를 말하는데, 한쪽은 **조회만** 하고 한쪽은 **공정**이었다. 관리자가 "교재를 만들려면 어디로
가나" 에 메뉴가 답을 못 했다. 그래서 관측판을 지우고, 그 화면에만 있던 것 셋을 **각 공정으로**
옮겼다 — 그 자리가 원래 자리다.

| TBP 에 있던 것 | 옮긴 곳 | 왜 그 자리인가 |
|---|---|---|
| 브랜드 규격 (색·서체) | ⑧ 조판 (`/admin/csat/press`) | 규격은 조판기의 **입력**이다. 따로 두면 "규격이 바뀌었는데 왜 옛 규격으로 찍혔지" 를 두 화면을 오가며 맞춰야 한다 |
| 초·중 원문 재고 | ④ 소재 (`/admin/csat/sourcing`) | 지문 수급이 곧 그 공정이다. 사다리 아래 계단은 수능 지문으로 못 채운다 |
| 평가 요소 15 | ② 기획 (`/admin/csat/strategy`) | 실측 7축이 **안 보는** 11축만 남겨 「일곱 축 밖」에 건다. 겹치는 넷은 `benchAxis` 로 걸러진다 |

**옮기지 않은 것**: 창고 단위 정답 번호 χ². ⑦ 검수가 이미 **권 단위** 쏠림을 보고 있고, 창고
단위 χ² 는 65만 행 페이징을 쓴다 — 더 약한 신호를 더 비싼 값으로 사는 셈이다.

지운 파일: `app/admin/textbook/page.tsx` · `TextbookConsoleClient.tsx` ·
`lib/textbook/console-stats.ts` · `app/admin/__tests__/textbook-console.test.tsx` ·
`lib/admin/help/textbook.ts` 의 `textbook` 항목.

⚠️ **하위 라우트도 2026-09-06 에 `/admin/csat/sources` 로 옮겼다**(아래) — 세그먼트 `app/admin/textbook` 은 이제 없다. 옛 설명: 부모 세그먼트에 페이지가 없어도
Next.js 는 자식을 그대로 서빙한다. 메뉴에서는 이미 ④ 소재 옆(`④-1 원문 적격`)으로 옮겼고,
경로 자체를 `/admin/csat/sourcing/eligibility` 로 옮기는 것은 별도 작업이다.

---

## /admin/csat/sources — 원문 적격 (2026-09-06 신설 · 같은 날 `/admin/textbook/sources` 에서 이전)

**교재 생성이 임의 판단이 되지 않게 하는 자리.** 「이 지문을 왜 골랐나」에 축·임계값·출처로 답한다.
재고를 세는 화면이 아니라 **자격을 세는 화면**이다 — 재고가 있어도 판정을 통과하지 못하면 실을 수 없다.

- Server Component + `force-dynamic` · 조립은 `lib/textbook/source-eligibility-view.ts`
- 판정 정본은 `packages/library-pipeline/src/textbook/source-eligibility.ts` 의 `judgeSource` — **화면이 다시 계산하지 않는다**
- AdminSidebar 등재 (`사용자 & 콘텐츠` → `TBP Pipeline` 하위 · 부모가 활성일 때만 펼침)

### 일곱 축 — 순서가 곧 판정 순서

되돌릴 수 없는 것부터 본다. 그래야 「고치면 되는 문제」와 「고칠 수 없는 문제」가 사유에 섞이지 않는다.

| 축 | 자의 출처 | 되돌리기 |
|---|---|---|
| 법적 안전 | `license_class` · `display_only` · `copyright_safe_in_kr` | 불가 |
| 게재 안전 | 철회 논문 제목 · 민감 소재 (`csat-format.ts`) | 불가 |
| 게시 게이트 | `scripts/csat/gate-rules.mjs` — 용도 4 · 차단 21 | 가능 |
| 학령 분석 | `process-queue` — V-Level · CEFR · register · 구문 | 가능 |
| 내용 판정 | `csat_fit.gate.verdict` — 규칙만 본 행은 미판정 | 가능 |
| 지문 규격 | `readability.PASSAGE_WORDS` 100~200어 | 가능 |
| 어휘 난도 | `curriculum.CURRICULUM_GATE` 시중 p90 | 가능 |

### 연령 × 유형별 원문 요건 (2026-09-06 추가)

재고 표가 「지금 몇 편인가」를 말한다면 이 표는 **「무엇을 갖춰야 하는가」**를 말한다.
둘이 함께 있어야 「이 지문을 왜 이 학년 이 유형에 썼나」에 답할 수 있다.

| 무엇이 정하나 | 정본 |
|---|---|
| 어느 학년에 어느 유형이 열리나 | `SERIES_SPINE` 7단 |
| 그 유형이 요구하는 창 | 계열 — 수능 짧은 지문 90~200어 · 수능 장문 260~400 · 학교 문단 40~200 · 학교 문장 6~40 · 초등 3종 지문 없음 |
| 학년이 좁히는 창 | `market-spec.json` 그 학년대 p10~p90 (시중 79종 실측) |

조립은 [`source-requirements.ts`](../packages/library-pipeline/src/textbook/source-requirements.ts) —
**새 규격을 만들지 않고** 셋을 곱해 편다. 회귀가 `window` 를 `itemWordSpec` 과 행마다 대조한다.

⚠️ **좁혀지지 않은 것을 좁혀진 척하지 않는다.** 교차가 비면 `itemWordSpec` 이 유형 창을
그대로 쓰는데(재료를 0 으로 만들지 않으려는 규칙), 화면이 그걸 「학년으로 좁힘」으로 보이면
근거가 거짓이 된다. 「유형 창 그대로」로 갈라 적는다.

**DB 를 안 본다** — 스냅샷이 낡아도 이 표는 늘 지금 규격이다.

### 등급 6 — 「다음에 무엇을 해야 하는가」로 가른다

`usable`(그대로) · `excerpt`(발췌해) · `excerpt-blind`(자를 자리 없음) · `unjudged`(내용 판정 없음) ·
`unknown`(분석 없음) · `blocked`(불가). **조판 허용은 앞 둘뿐**이고, 회귀가 그 목록을 잠근다.

「쓸 수 있다/없다」 둘로 가르지 않는 이유는 **고칠 수 있는 것과 못 고치는 것이 한 칸에 뭉치기** 때문이다 —
어수가 넘치는 글(자르면 된다)과 라이선스가 막힌 글(영영 못 쓴다)은 처방이 정반대다.

### 규격 v2 — 긴 글의 신호는 「문항 보유」다 (2026-09-06)

처음에는 `csat_fit.make.windows`(발췌창)로 「자를 수 있는가」를 판정했다. **그 열을 읽는 코드가
저장소에 하나도 없다** — `score-articles` 가 쓰고 아무도 안 읽는다. 조판(`composeUnits`)이 실제로
인쇄하는 것은 문항에 저장된 `passage_text` 이고, 그 지문은 만들 때 `itemWordSpec`(유형·학년별 시중
어수창)을 통과한다. 그래서 **문항 보유를 먼저 보고 발췌창은 보조로만** 쓴다.

⚠️ **미절단 원본은 게이트를 돌려도 판정이 안 붙는다.** `gate-rules.mjs` 의
`PURPOSE_RULE.raw.verdicts` 가 빈 집합이라 `decide()` 가 판정 전에 되돌아온다.
실측: `purpose=raw` 36,337편이 **전부** 판정자 `rule` · verdict 없음이다.
미판정 19,333편 중 **13,459편(70%)이 여기 해당**하므로 화면이 그 몫을 갈라 말한다 —
안 그러면 관리자가 돌지 않을 배치를 돌린다. 처방은 발췌 경로(`plos-extract`)다.

### 첫 실측 (2026-09-06 · 규격 v2)

조판 풀 21,839편 중 **조판 가능 2,211편(10.1%)**. 나머지는 내용 판정 없음 19,333 · 사용 불가 222
(법적 152 · 게재 안전 70) · 발췌 자리 없음 57 · 분석 없음 16.

**문항이 붙은 원문은 19,202편**이다. 조판 가능 2,211편과의 차이 **16,991편**이 곧
「판정 없이 만들어진 문항」의 분모다 — 문항은 이미 있는데 그 원문이 판정을 통과하지 못한다.

⚠️ 그중 **82편이 `restricted` + 국내 불가인데 조판 풀에 있었고, 그중 65편이 V1** 이었다 —
초등 저학년 재고 84편의 77%다. `volume-pool.mjs` 가 `display_only` 하나만 보고 있었기 때문이고,
되돌릴 수 없는 축이라 즉시 막았다(`isLegallyUsable` · 회귀 + 변이 검사로 확인).
나머지 축은 아직 조판이 걸지 않는다 — 막으면 재고가 10%로 줄어 권이 아예 안 나온다.
그 격차를 편수로 드러내는 것이 이 화면의 일이다.

### 조판이 이 판정을 실제로 쓴다 (2026-09-06)

`volume-pool.mjs` 가 권마다 `judgeSource` 를 돌려 **`원문 적격 N/M (X%)`** 을 로그에 찍고,
집계를 `loadVolume` 반환값(`sourceGate`)으로 낸다.

| 축 | 조판에서 |
|---|---|
| 법적 안전 · 게재 안전 | **무조건 차단** (`isLegallyUsable` · 철회 제목 · 민감 소재) |
| 게시 게이트 · 학령 분석 · 내용 판정 · 지문 규격 · 어휘 | **경고** — 편수만 인쇄 |

강제는 `VOCAFLOW_SOURCE_STRICT=1` 이다. 기본을 차단으로 두지 않는 이유는 지금 재고로
강제하면 V2 는 3편 · V3 는 1편만 남아 **그 학년 권이 아예 안 나오기** 때문이다 —
재고를 못 만들면서 규칙만 켜는 것은 규칙을 지키는 것이 아니라 파이프라인을 세우는 것이다.

⚠️ 조판 로그의 분모는 **문항이 붙은 원글**이라 이 화면의 분모(밴드 전량)와 다르다.
판정 열을 밴드 전체 select 에 넣었더니 V4(856편) 조판이 **statement timeout 으로 죽었다**
(jsonb 를 행마다 detoast 한다). 문항 없는 원글은 그 권에 아무것도 기여하지 않는다.

### 계기 넷 — 「자격」 다음에 오는 질문들 (2026-09-08 ~ 09-13)

적격 판정은 **「이 원문을 써도 되는가」**까지만 답한다. 그 답을 다 받고도 교재가 안 나오는
동안, 같은 화면에 네 질문이 차례로 붙었다. 각각 **스캔 하나 · 스냅샷 하나 · 표 하나**다.

| 표 | 답하는 질문 | 계기 | 스냅샷 |
|---|---|---|---|
| 유형 재고 | 시중 구성 그대로 **몇 권**까지 가는가 | `type-inventory-scan.mjs` | `type-inventory-snapshot.json` |
| 채울 몫 | **그래서 무엇부터** 쓰는가 | `item-fill-plan.mjs` | `item-fill-plan.json` |
| 쓰고도 못 싣는 것 | 이미 쓴 것 중 **지금 게이트에 막힌** 것 | `item-drain-audit.mjs` | `item-drain-audit-snapshot.json` |
| 원천 생존율 | **어느 원천을 더 수확**할 것인가 | `source-yield-scan.mjs` | `source-yield-snapshot.json` |

네 계기 모두 **읽기만 한다 — 재실행 안전**이고, 규격을 새로 정하지 않는다
(`rungMix` · `itemWordSpec` · `isPrintablePassage` · `checkDrainItem` 한 벌을 그대로 부른다).
사본을 두면 표가 조판과 다른 말을 하는 날이 온다.

**이 넷이 각각 무엇을 잡아냈는가** — 표가 없었으면 안 보였을 것들이다:

- **권수는 가장 얇은 유형이 정한다.** 결정론 유형은 이미 수천 권 분량인데(`order` 6,466권 ·
  `grammar_fix` 4,852권) 생성형 유형이 밴드당 0~2권이라 **22만 개 쌓인 `blank_word` 가 권수를
  1도 못 올린다.** 「재고가 많다」와 「권이 나온다」는 다른 말이다.
- **「재고가 있다」로 세면 안 된다.** 유형당 26개도 「있다」가 되지만 한 권이 120문항이고
  목표 14% 면 권당 17개가 필요하다 — 한 권 쓰면 바닥이다.
- **계기 자신이 틀릴 수 있다.** 재고 스캔이 V1 을 「0권」이라 말한 적이 있다 — 초등 3종은
  저장되지 않고 조판 때 사전에서 즉석 생성되는데 저장된 문항만 세고 있었다(실제 11권).
  감사는 「해설만 고치면 되는 것」을 두 배 넘게 부풀려 말했다 — 게이트가 **첫 실패에서
  반환**하므로 「사유가 해설」이 「해설이 유일한 관문」은 아니었다(142 → 실제 17).
- **편수는 공급이 아니다.** 같은 밴드·같은 규격인데 **원천이 다르면 생존율이 스무 배** 갈린다 —
  PLOS/Europe PMC 초록 **5.6%** vs Gutenberg 고전 산문 **100%**. 사인은 논문 서식과 어수 상한
  초과 둘뿐이고 지문을 고쳐서는 못 푼다. 그래서 「9만 편 있다」가 상위 밴드 독해에는 참이 아니다.

⚠️ **안 잰 것을 0 으로 칠하지 않는다.** 네 표 모두 스냅샷이 없거나 비면 `null` 을 돌려
아예 안 보인다 — 0% 로 칠하면 화면이 「전부 못 쓴다」고 말하게 된다. 회귀가 그 성질을 잠근다.

### 한계 — 실시간이 아니다

`library_articles`(91,358행)는 본문이 1.3GB 라 조건부 `count: exact` 가 **8초 statement timeout**
에 걸린다(오류 message 가 빈 문자열로 와서 원인이 안 보인다). 전수 훑기는 커서 페이징으로 9~35초 —
매 요청에 할 일이 아니다. 그래서 스캔 스냅샷(`source-eligibility-snapshot.json`)을 읽고
**언제 잰 값인지 항상 함께** 말한다. 7일이 넘으면 줄이 경고색으로 바뀐다.
제대로 된 처방은 matview + 주기 갱신 + RPC(`textbook_shelf_stats` 선례)이고 마이그레이션 승인이 필요하다.


## /admin/quality (v06.140 신규 — 품질평가 Q3)

`quality_metrics` (nightly pg_cron jobid=12, KST 03:10 `collect_quality_metrics`) 읽기 전용 대시보드.

- Server Component 단일 파일 (`admin/quality/page.tsx`), 마이그레이션 0
- 파이프라인 단계(ingest→analyze→extract→publish→deliver)별 지표 카드 — 최신값 + 전회 대비 + 스파크라인(SVG) + dims 상세
- 도서 지표는 `dims.status`(published/ready) 세그먼트 분리
- RLS read=admin — dev-bypass 브라우징은 빈 상태(정상). 데이터 분기는 `__tests__/page.test.tsx` renderToString 픽스처로 검증
- "지금 수집" 버튼 (`CollectNowButton.tsx`, v06.142) — `admin_collect_quality_metrics()` wrapper RPC(role='admin' 검사 후 `collect_quality_metrics()` 위임) 호출 → `router.refresh()`. dev-bypass(anon)에선 'admin only' 거부 → 오류 상태 노출(정상)

## /admin/quality/judge (v06.270 — 추출 품질 판정 하네스 Q3/Q5)

추출 결과의 "탁월함"(cap 40 안에 최고 가치가 들어갔는가)을 인간 blind 판정으로 축적하는 골든 라벨 하네스. 근거: `docs/AI_CONTEXT/diagnostics/ext_quality_p0_20260718.md`.

- 표본 = in-cap 상위 8 + out-of-cap 경계 8(sort_order 41–48), **서버에서 셔플·출처 은닉** (`get_judgment_sample` DEFINER, in_cap/sort_order/composite 미반환)
- **blind 보존**: 판정 중 시스템 선택을 알 수 없음. `save_extraction_judgment`(DEFINER)이 저장 시점 `select_*_vocab` 재조회로 스냅샷(in_cap·sort_order·composite·v_level) 서버-권위 기록 → 확증편향 차단, 이후 가중 변경 회귀 대조
- 모드 2종: **절대 판정**(가치 있음/애매/제외) + **쌍대 비교**(A vs B). 제출 후 reveal — precision(내 선택 ∩ in-cap)·recall + 단어별 나 vs 시스템 대조
- `extraction_judgments` 테이블(RLS `ej_admin_all` = is_admin_or_curator) · RPC 2종 anon REVOKE + authenticated GRANT
- Calm UI: 붉은 압박 없이 초록(가치)/앰버(애매) + 아이콘. 회차당 1챕터 ~16단어 5분

## /admin/db — DB 헬스 콘솔 (2026-09-06 재설계)

세 층이 한 화면에 있다. 수집(pg_cron)과 판정(`/db-health-audit`)은 여전히 밖에 있고,
이 화면은 **지금을 보여 주고 · 판정을 줄 세우고 · 거기서 조치한다.**

### 화면 순서 — 급한 것부터

| 자리 | 무엇 | 출처 |
|---|---|---|
| 상태 한 줄 | 정상 / 주의 / 장애 / 수집 멈춤 / 지금 상태를 읽지 못함 + 등급별 건수 + 스냅샷 나이 | `overallStatus()` — **가장 나쁜 신호 하나가 전체를 정한다** |
| «지금» | 신호 7타일(연결·캐시 적중·최장 쿼리·IDLE TX·잠금 대기·예약 실패·DB 용량) + 도는 세션 표 + 잠금 대기 + cron 실패 | `admin_db_health_live()` · 15초 폴링(끌 수 있음) |
| «경보» | 열린 발견 표 — 등급 칩 · 축 · 제목 · 열린 지 · 관측 · 조치. 필터(등급·축) + 줄 펼침 | `db_health_findings` |
| «조치 기록» | 실행한 조치의 감사 기록(실패 포함) + 대상 없는 일괄 조치 2종 | `db_health_action_log` |
| «추세» | 축별 스냅샷 지표 + 스파크라인(4회부터) | `db_health_metrics` |
| «이상 징후» · «용량» · «체크포인트» · «면제» | 기존과 같음 | `db_health_anomalies()` 등 |

### 조치 — 화면이 실제로 실행하는 것

| 등급 | 조치 | 어디에 붙나 |
|---|---|---|
| 안전 | 통계 갱신 (`analyze_table`) | 용량 표의 각 행 · 증거에 `table` 이 있는 경보 |
| 안전 | 낡은 통계 일괄 갱신 (`analyze_stale_tables`) | «조치 기록» 머리 · 제목에 「통계」가 있는 경보 |
| 안전 | 쿼리 취소 (`cancel_query`) | «지금» 세션 표의 각 행 |
| 안전 | 잡 재개 (`cron_enable_job`) | 꺼진 cron 잡 줄 |
| 사유 필요 | 세션 종료 (`terminate_backend`) | 세션 표 · 잠금 대기의 「막는 세션」 |
| 사유 필요 | idle-in-tx 일괄 종료 (`terminate_idle_in_tx`) | «조치 기록» 머리 · 지문에 `idle` 이 있는 경보 |
| 사유 필요 | 잡 정지 (`cron_disable_job`) | cron 실패 줄 · 증거에 `job` 이 있는 경보 |
| **실행 안 함** | `VACUUM FULL` · `DROP INDEX` · `ALTER SYSTEM` · 마이그레이션 | 줄을 펼치면 SQL + 「SQL 복사」만 |

- 사유 필요 조치는 **5자 이상**을 적어야 실행 버튼이 열린다. 사유는 감사 기록에 남는다.
- 허용 목록은 DB 함수 본문(`db_health_run_action`)에 박혀 있어 화면에서 늘릴 수 없다.
  화면 카탈로그(`lib/admin/db-health/types.ts` `ACTION_CATALOG`)와 갈리는 것을 회귀가 잡는다.
- 조치는 **재실행 안전하지 않다** — 같은 pid 를 두 번 종료하면 두 번째는 실패로 기록된다.

### 임계값의 출처

전부 이 DB 의 `pg_settings` 실측이고 `LIVE_THRESHOLDS` 한 곳에만 있다 —
연결 70/85%(`max_connections` 60) · 캐시 적중 99/95% · 최장 쿼리 60/110초(`statement_timeout` 120초) ·
IDLE TX 5/15분(`idle_in_transaction_session_timeout`=0, DB 가 스스로 안 끊는다) ·
잠금 대기 1/5 · 예약 실패 1/20. **DB 용량에는 임계값이 없다** — 디스크 상한을 모르는 채 그은 선은 짐작이다.

### 설계 제약 (회귀로 잠겨 있음)

| 규칙 | 회귀 |
|---|---|
| 가시 텍스트 ≤ 3,000자 · 화면 자체 설명문 ≤ 150자 · 한 덩어리 ≤ 200자 (실측 2,037 / 60 / 48) | `app/admin/db/__tests__/density.test.tsx` |
| 재설계 전 화면 사본과 직접 비교해 절반 미만 | 같은 파일 (사본 `__tests__/legacy/page-before-redesign.tsx`) |
| 되돌릴 수 없는 SQL 에 실행 버튼이 없다 · 「모른다」를 「정상」으로 그리지 않는다 | `app/admin/db/__tests__/page.test.tsx` |
| 화면 카탈로그 = DB 허용 목록 · 임계값에 근거 문자열이 있다 | `lib/admin/db-health/__tests__/live-signals.test.ts` |
| 44px 미만 터치 타깃 0 | `components/admin/__tests__/touch-target.test.ts` |
| 1280×900 · 390px 가로 넘침 0 · axe WCAG2 A/AA 위반 0 | `scripts/shot-admin-db.mjs` |

RLS read=admin — dev-bypass 브라우징은 「지금 상태를 읽지 못함」(정상 동작).
데이터가 있는 상태를 눈으로 보려면 `scripts/shot-admin-db-data.mjs`.


---

## 화면도움말 (v06.34 신설 — 전 화면·전 탭)

관리자가 파이프라인 화면에서 "여기서 뭘 하는 곳이고 다음에 뭘 눌러야 하는지"를 즉시 판단하게 하는 인라인 도움말. **모든 Admin 화면·탭에 존재** (37 화면 + 34 탭 = **도움말 71개**, 2026-08-10 실측).

| 항목 | 위치 |
|---|---|
| 스키마 | `apps/web/src/lib/admin/help/types.ts` — `ScreenHelp {summary · when · diagrams · steps · fields · cautions · drain · seeAlso}` |
| 데이터 | `apps/web/src/lib/admin/help/<pipeline>.ts` — 8 파일 (articles · curation · comic · pd-comics · vocab · vrl · quality · ops) |
| 병합 | `apps/web/src/lib/admin/help/index.ts` → `HELP_REGISTRY` (키 = 라우트 슬러그) |
| 렌더 | `apps/web/src/components/admin/AdminScreenHelp.tsx` — 헤더 `화면 도움말` 버튼 → 인라인 펼침 (모달 아님 · 열어 둔 채 조작 가능 · 열림 상태 화면별 localStorage 기억) |

**탭 연동** — `<AdminScreenHelp screen="curation" tab={활성탭라벨} />`. 조회 키가 **화면에 보이는 라벨 문자열** 이라 탭 라벨만 바꾸면 도움말이 조용히 사라진다 (루트 CLAUDE.md §자동화 정책 3️⃣ 참조).

**Claude Code 드레인 절차 (7 곳)** — 화면만 봐서는 다음 행동을 알 수 없는 반자동 작업이라 `drain {what · prerequisites · procedure · verify · recovery}` 로 따로 렌더 (앰버 박스). **재실행 안전 여부 명시 필수**.

| 드레인 | 위치 |
|---|---|
| 도서 큐레이션 | `curation` → Curated Books 탭 (`drain.mjs list → next`) |
| 만화 컷 생성 | `comic-drain` (`generate-comic.mjs plan → content → gen-verified → insert --commit`) |
| PD 만화 큐 | `pd-comics` → 큐 · 드레인 탭 |
| PD 만화 현대화 | `pd-comics` → 테스트 · 모니터 탭 (Claude Code 오퍼레이터 루프) |
| VCB 보강 | `vocab-run-detail` (`/vcb-batch-enrich`) |
| VCB 시드 | `vocab-run-seed` (`/vcb-seed-list`) |
| VCB 재보강 | `vocab-curate` (`/vcb-reenrich`) |

### 도식 — 산문보다 위에 그린다 (2026-09-12 신설 · 2026-09-23 확장 · DD-80)

교재 공장 11화면의 도움말은 **45,379자**였고 그중 77%가 `fields`·`drain` 산문이었다. 지우지 않고 접었고, 보이는
자리에는 그림을 둔다. 종류는 넷이고 **답해야 할 질문이 종류를 정한다**:

| 종류 | 답하는 질문 | 칸 상한 |
|---|---|---|
| `flow` | 어떤 순서로 도나 (칸마다 순번을 숫자로 낸다) | 6 |
| `lane` | 공정 어디에 있고 어디가 막혔나 (`bottleneck` 칸만 크게) | 10 |
| `io` | 이 화면은 뭘 받아 뭘 내놓나 (받는 것 / 하는 일 / 내놓는 것 + `gate`) | 3 고정 |
| `keys` | 이 기호가 무슨 뜻인가 | 6 |

- 칸 이름 20자 · 칸 설명 48자 · 칸 안 항목 24자 × 4개 — 넘치면 그건 `fields` 에 들어갈 내용이다(회귀 `help-diagram.test.ts`).
- **공정 칸의 계약은 모델에서 만든다** — `csat.ts` 의 `contractOf(id)` 가 `factory-model.ts` 의 `input`·`question`·`output`·`gate` 를 읽어 `io` 그림을 만든다. 도움말에 베껴 두면 공정이 바뀔 때 도움말만 조용히 낡는다.
- 본문의 `**굵게**` 와 `` `코드` `` 는 **렌더가 읽는다**(`richText`). 2026-09-23 전에는 별표가 글자로 찍혔다 — 교재 공장 렌더 결과에 `**` 가 1,164개 있었다. 회귀가 0을 지킨다.

---

## 권한·보안 (Phase 2~3 예정)

- `middleware.ts` `/admin/*` RBAC guard — `user_profiles.role = 'admin'` 또는 `'curator'` 검증 (Phase 2K)
- 관리자 액션 별도 `audit_logs` 테이블 기록 (예정)
- 관리자 전용 로그인 분리 검토 (`/admin/login` — 2FA · Phase 3)

`is_admin_or_curator()` SECURITY DEFINER RPC 게이트 — 모든 admin_* RPC 의 첫 분기.

---

## 접근성 / UX 원칙

- 관리자 표식은 **형태(ShieldCheck) + 텍스트("Admin")** 가 진다 — 액센트는 학습자 앱과 같은 `--p`(옛 보라는 교체 중, DD-01)
- "사용자 앱으로" 링크 항상 visible — 컨텍스트 전환 비용 최소화
- 신고 뱃지 색상 + 숫자 + `aria-label` 3중 (색맹 대응)
- 모든 stub 페이지 `components/dev/StubPage` 통일 — 일관된 검증 경험

---

## Server Action 인벤토리

### `/app/admin/curation/actions.ts`

| Action | 효과 |
|---|---|
| `deleteFailedBookAction(bookId)` | 실패 도서 영구 삭제 (admin_delete_book RPC) |
| `bulkSetBooksToInProgressAction(bookIds)` | ready → curating · draft 단어장 삭제 |
| `bulkRequeueBooksAction(bookIds)` | library_books DELETE · seed unlock (v06.34) |
| `fetchCurationJobsAction()` | 큐 상태 뷰 |

### `/app/admin/curation/story-actions.ts` (LCP Story S4)

얇은 배선 — 로직 · 권한은 `lib/library/story/{admin,witness}.ts`. 실패는 throw 하지 않고 `StoryFailure`(code · message · recovery · stage · issues · retryable · 선택 `partial`)로 돌려준다.

| Action | 최소 역할 | 효과 |
|---|---|---|
| `listStorySlotsAction()` · `loadStoryBundleAction(id)` | curator | 기존 읽기 배선 유지. 실제 클라이언트 초기 조회는 동일 서버 로직·RPC를 사용하는 `GET /api/admin/library/story`로 분리(`story_admin_list_slots` · `story_admin_get_bundle`) |
| `checkStoryCandidateAction(form)` | curator | 후보 파일 S2 재검사 · plan. DB 쓰기 없음 |
| `registerStoryCandidateAction(form)` | curator | step=source\|policy\|edition — 원천 → 편집 기준 → 판본 RPC 순서. 원자적 아님(`partial`) |
| `submitStoryReviewAction(form)` | curator | 검수 파일 제출(제출 계정 ≠ 검수 계정) |
| `recordStoryRightsAction(input)` | admin | 권리 결정 추가(confirmed 는 근거 위치 필수) |
| `attestStoryValidationAction(id)` | curator | 검증 증인 — 스태프 확인 뒤에만 service_role 로 저장값 검증 · 통과 시 증명 기록 |
| `publishStoryAction(id)` · `withdrawStoryAction(key, reason)` | admin | 발행 · 철회(쿠키 세션 RPC) |

### `/app/(main)/text/actions.ts`

| Action | 효과 |
|---|---|
| `deleteUserTextAction(textId)` | 단일 텍스트 삭제 (그룹 chapter 거부) |
| `unenrollBookAction(bookId)` | 라이브러리 도서 unenroll RPC |
| `deleteUserBookGroupAction(groupId)` | v06.34 — 사용자 책 그룹 일괄 DELETE |

## 기출 해부 배포 검사 (2026-09-17)

`/admin/csat/evidence`는 공개 문항과 최신 published 분석에서 필드 충족·준비 문항·제외 이유를 계산한다. 검토한 소재/형식/공식, 근거·오답 앵커, 보기 길이, 실제 동형 기출이 모두 있어야 학습자 후보가 된다. 목록은 읽기 전용 진단이다. 관리자 로더는 서비스 권한과 fresh 조회로 학습자용 10분 캐시를 읽거나 갱신하지 않는다. 재검증은 최신 DB를 다시 읽고, 정적 metadata·앵커는 새 배포 후 반영한다. 조회 오류·원장 범위 불일치는 정상 0건 대신 판정 보류로 표시한다. 도움말은 `lib/admin/help/csat.ts`에 동반 반영한다.

## 소스 수집 프로필 팝업 (2026-09-25)

소스 이름이 나오는 관리자 화면(`/admin/csat/sources` 원천 목록 · 파이프라인 보드 · `/admin/articles` 소스 피드 목록)에서 이름을 누르면 `SourceProfileDialog` 가 뜬다. 값은 `GET /api/admin/sources/[source]/profile`(읽기 전용 · 관리자 인증) — 전량은 head count, 어수·피드·소재 분포는 최근 500편 표본(표본 크기를 함께 표시). 골격은 정오표 6행(재고 · 판정 · 수준 · 권리 · 구성 · 최근 원문), 첫 줄은 `profileIssues` 가 고른 가장 먼저 볼 문제(없으면 비움).


## /admin/curriculum — 커리큘럼 (2026-12-05 · 작업 홈 바로 뒤)

- 공급 지도 `/admin/curriculum`: 칸(V0~V11) × 자산(도서·글·단어장·만화·교재 문항) 발행·후보 수, `curriculum_supply()` 실측, `?band=` 필터. 작업 홈 맨 위에 12칸 준비 상태 띠와 가장 모자란 칸 3개.
- 단계 정의 `/rungs`(조회 전용 — 바꾸려면 승인 SQL) · 연령 적합성 `/age-band`(age_band NULL 대기열, 자산별 탭 · 판정 기준 [AGE_BAND_CRITERIA](./curriculum/AGE_BAND_CRITERIA.md)) · 공개 미리보기 `/public`.

## /admin/users — 학습자·보호자 (2026-12-05)

- 계정 목록(구간·학년·칸·목적·진단 여부·내부/합성 표시, `?band=`·검색) · `/guardians`·`/consents`(조회 전용) · `/classes`.
- 열람은 `audit_logs` 에 남는다(`view.user_list`·`view.consents`·`view.guardians`·`view.user_record`).
- 도서·글·단어장 목록에도 같은 `?band=` 칩 — 칸은 읽히는 칸(단어장은 set_v_level), 칸 없는 항목은 「전체」에만.
