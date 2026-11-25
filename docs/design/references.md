# 디자인 레퍼런스 인덱스

레퍼런스는 전체 화면의 복제 대상이 아니다. 무엇을 채택하고 무엇을 적용하지 않을지 적는다.
현재 저장소에 있는 근거부터 사용한다. 이미지가 오래됐으면 해당 화면을 새로 캡처한다.

2026-11-25 검수 후속 오답 왕복: `after/wrong-return-before-{1440,390}.png`와 `wrong-return-restored-{1440,390}.png`는 합성 응답지·교재에서 실제 GoalReachScreen/GoalBookDialog의 미저장 교재 선택 → 합성 문항의 명시적 지도 복귀 링크 → `/csat/goal`의 같은 약점·교재 복원을 확인한 화면이다. 문항 자체는 복귀 주소 운반용 대역이며 실제 문항 라우트 계약 검사를 별도로 사용한다. API 저장·채점은 0회다. 기존 인증으로 실제 `/csat/goal` 읽기는 PC/390 모두 확인했으나 검수 계정에 해당 약점·교재가 없어 실계정 오답 왕복은 미실행이다(`wrong-return-live-auth-*.png`). 이전 전체 범위의 유효한 검증·캡처는 재사용한다.

2026-11-25 학습지도 시스템 재설계: 로그인된 Edge의 [Connected 목록](https://stone-spinach.3b.dev/connectors/connected)을 읽기 전용으로 직접 확인했다. 목록 → 상세 → Settings/Access/Usage 탭 전환 → Access 내부 스크롤 → 닫기 → 검색어 `3B`를 유지한 목록 복귀를 보았다. Usage 데이터 본문은 로딩 이후 미확인이다. 목록 비교, 한 머리의 식별·탭·닫기, 고정 바닥 행동과 단일 내부 스크롤을 전체 입력·교재·진단 상세에 번안했다. 외부 브랜드·이미지는 가져오지 않았다. 의미 연결·인물 대조·문장 앞뒤의 그림은 Vocaflow 자체 컴포넌트이며, 공통 스킨을 유지하고 전용 지면에서 구성했다.

실제 참조 캡처는 로컬 `docs/design/shots/goal-redesign/reference/`, 전체 시스템의 전후 캡처는 `docs/design/shots/goal-system-20261125/{before,after}/`다. 전후는 동일한 고정 합성 입력과 실제 React 컴포넌트이며 API·저장·채점 응답을 대역으로 두었다. 진입/빈 기록/점수만/진단/계획/2주 점검/도달/교재 실패, 점수·응답지 팝업, 계획 교재 초안, 저장 실패·재시도, 실제 꼭지 부품의 완료·복귀, 진단/현재·기존 지도 및 자료 실행 지면을 1440/390px에서 확인한다. 첫 모바일 목표 요약의 과한 높이와 듣기 두 열의 넘침을 관찰해 각각 보정했다. 학습지도 전용 시각 골든·포트폴리오는 없어 픽셀 일치 통과로 보고하지 않는다. 기존 g1 HTML 골든 불일치는 변경 전 SHA로 재현했고, 이미 바뀐 교재 없음 문구 네 곳만 현재 정본 출력과 맞췄다. 팝업으로 바뀐 교재/지도 테스트는 새 진입·닫기·초점 흐름을 검증하도록 고쳤다.

실제 앱은 `CSAT_MAP_ENGINE=v5`, `CSAT_MAP_SCREEN_V2=1`로 실행했다. 처음 인증 만료로 확인하지 못했던 상태는 기존 유효 검수 인증을 재사용해 해결했고, 로그인한 `/csat/goal` PC/390 읽기 전용 캡처를 확보했다(`after/live-goal-*.png`). 실제 저장·채점·목표 도달의 DB 수용은 미실행이다. 실제 `/csat/diagnosis?tab=map` GET은 기존 서버 자동 계획 확정을 포함하므로 이번 읽기 전용 검수에서 호출하지 않고 합성 컴포넌트로 확인했다. 로딩·합성 화면을 실제 학습자 성취나 정상 실환경 저장 증거로 취급하지 않는다.

2026-11-01 학습지도 팝업 재설계: [Tines 3B 공개 제품 화면](https://www.tines.com/3b/)과 [IT frontend 공개 예시](https://www.tines.com/v5-assets/images/home/team-tabs/it-frontend.jpg)를 직접 확인했다. 짧은 라벨·한눈에 비교할 수 있는 구획·선택/상태의 시각 차이와, 기존 `refs/3b/access-map/spec.json`의 680×760 모달·고정 머리/바닥·단일 내부 스크롤을 적용한다. 참조의 관리용 KPI·로그·장식 삽화는 학습자에게 옮기지 않는다. 학습 장면의 두 문장/낱말과 의미 연결은 Vocaflow 교수 목적에 맞춘 번안이다. `stone-spinach.3b.dev` 내부는 이 회차에 접근하지 못했으므로 로그인한 참조 팝업을 새로 실측했다고 주장하지 않는다. 공개 이미지와 제품의 변경 전후 캡처는 로컬 `docs/design/shots/learning-map-management/`에서 확인하며 커밋하지 않는다.

2026-10-31 학습지도 관리자 스타일 보완: [Interface Design](https://github.com/Dammyjay93/interface-design/blob/main/.claude/skills/interface-design/SKILL.md)의 시각 위계·일관된 밀도·입력/미리보기 지면 구분을 참고했다(`lazyweb-apply-design-best-practices`로 원문 확인). 적용 범위는 `/admin/csat/learning-map`이다. 기존 3B 관리자 먹색·Inter·의미색 토큰을 유지하며 외부 스킬의 서체 교체·전체 관리자 재설계·새 패키지는 채택하지 않았다. 정의 선택/편집/학습자 미리보기의 세 영역과 상태/주요 행동을 구분하고 긴 검사 목록은 키보드로도 스크롤한다. 이 화면의 별도 골든 및 외부 포트폴리오 비교 기준은 없으며, 같은 인증 상태의 변경 전후 1280/1440px 캡처로 확인한다. 캡처는 `docs/design/shots/learning-map-management-before-style/`와 `docs/design/shots/learning-map-management/`의 로컬 파일이며 커밋하지 않는다.

| 근거 | 참고하는 부분 | 적용 범위 |
|---|---|---|
| [01-research](01-research.md) | 기존 조사와 시각 정체성의 근거 | 외부 사례의 현재 모습·링크는 다시 확인 |
| [02-directions](02-directions.md) | 방향 비교와 선택의 근거 | 모든 수정에 과거 시안 구조를 강제하지 않음 |
| [03-system](03-system.md) | 한글·영문 역할, 판면·괘선·근거 표식 | 현재 토큰·컴포넌트와 함께 확인 |
| [04-application](04-application.md) | 실제 화면 적용 방식 | 현재 라우트와 렌더로 재확인 |
| [CSAT 통합 경험](../csat-learner/integrated-experience.md) | 예측·대조와 읽기·듣기의 연결 | CSAT 도메인에 한정 |
| [기존 허브 캡처 도구](../../apps/web/tests/e2e/91-hub-design-capture.spec.ts) | 동일 조건의 화면과 계측 | 실행 결과는 로컬 파일로 열어 확인 |

## 3B 팝업 공개 소스 분석 (2026-11-01)

사용자 지정 [stone-spinach.3b.dev](https://stone-spinach.3b.dev/)의 공개 HTML과 실제 배포 [JavaScript](https://assets.3b.dev/assets/entry-a41e35c011a25d32f5bbef037d0a1a1223d82a92530f349807cd2bb8e123eeb6.js)를 직접 가져와 분석했다. 일반 브라우저 진입은 Tines SSO로 이동하므로 인증 후 하위 화면의 직접 조작을 검증한 것은 아니다. 공개 소스에서 확인한 구성은 사용자가 첨부한 connector Settings/Access 두 화면과 대조했다. 전체 외부 번들은 로컬 검증 산출물에만 두고 저장소에 복제하지 않는다.

| 실제 소스에서 확인한 구성 | 학습지도 적용 |
|---|---|
| `workflow` connector의 workflow-picker/exposed-routes/input 단계, 다단계일 때만 단계 제목 표시 | 계획 순서·분량과 저장 폼을 두 구획으로 구성. 저장·충돌·복원 로직은 기존 구현 유지 |
| `kV` 섹션: secondary 면, 경계, 반경12px, 안쪽24px, 간격16px; `AV` 제목/짧은 설명; `jV` 좌우 행 | `PopupSection`의 아이콘·제목·설명·우측 요약 구성 |
| `pQ` 흰 inset 목록과 `gQ`/`Efn` 아이콘·이름·보조정보·우측 동작 행 | TASK의 연결 학습 선택 목록, Workspace 목표 한 행, 보호된 기출 목록 |
| Access의 검색 결과 분류, 이름/역할 행, Personal use의 설명/조작 분리 | 기록 항목/값 표, 상태와 행동 구별. 적은 학습 목록에 불필요한 검색·권한·스위치는 이식하지 않음 |
| exposed-routes의 미선택/빈 목록 상태 구분 | 미확인 문항 수는 ‘—’, 실제0은0을 유지. 준비 상태를 학습 실패로 표시하지 않음 |

세로 학습 흐름은 위 inset 행 구성을 학습 단계에 맞춰 번안했다. 참조의 업무 권한·커넥터 설정은 학습자 데이터로 가져오지 않는다. 44px 조작부·글자 확대·고정 머리/바닥과 한 본문 스크롤은 Vocaflow 계약을 유지한다. 적용 범위는 학습지도이며 기출분석 전체 팝업은 후속이다.

새 레퍼런스를 채택할 때 출처 URL/로컬 파일, 확인 날짜, 참고할 요소(타이포·내비·정보 관계·동작),
적용하지 않을 요소, 적용 화면, 선택 이유를 결정 문서에 남긴다. 외부 원문·사용자 정보가 담긴
캡처와 Figma 산출물은 공유 범위를 확인하며 저장소에 무조건 넣지 않는다.

화면 증거는 [Visual QA](06-workflow.md)의 로컬 산출물 경로를 사용한다.
캡처 파일의 존재와 검토 완료를 구분하고, 새 피드백을 근거 없이 제품 전체 규칙으로 승격하지 않는다.

## UX 감사 추가분 (2026-09-18)

> 출처: 브랜치 `feat/ux-audit` 의 `docs/design/audit/references-additions.md`. 이 세션에서 실제로 호출·열람한 것만.

### 도구 (이 세션에서 실제로 호출한 결과)

| 도구 | 상태 | 용도 | 확인 |
|---|---|---|---|
| Supabase MCP `execute_sql` | **사용 가능** | 자산 가용성(도서 312권 레벨별 커버리지·단어 세트), 퍼널 집계(`funnel_events`) — 집계만 | 2026-09-18 질의 성공 |
| Playwright(`@playwright/test`, 저장소 의존성) | **사용 가능** — MCP 아님 | 익명/로그인 응답 · 1280/390 캡처 · 렌더 DOM 평균 신호 (`tools/capture.mjs`) | 2026-09-18 127화면 실행 |
| Figma MCP (claude.ai Figma) | **미연결** — 세션 시작 시 "인증 필요" 로 표시됨 | — | 인증 전에는 쓸 수 없다. 설치됨으로 보고하지 않는다 |
| WebFetch / WebSearch | 사용 가능 | 아래 외부 자료 확인 | 2026-09-18 |

### 외부 자료 (실제로 열어 본 것만)

| 출처 | 확인 | 참고할 요소 | 적용하지 않을 요소 | 적용 화면 |
|---|---|---|---|---|
| [NN/g — Designing Empty States in Complex Applications](https://www.nngroup.com/articles/empty-state-interface-design/) (Kaplan, 2021-09-19) | 2026-09-18 열람 | 빈 상태 3원칙: 상태를 말한다 · 로딩 중에 "없음" 이라 하지 않는다 · 직접 행동 경로를 준다 — 우리 D5 와 같은 방향 | 설명 문구로 빈 칸을 채우는 것까지 — 우리는 렌즈 4(빈 상태 = 실측 예시 전시장)가 더 강하다 | 모든 카드의 "빈" 상태 판정 |
| [NN/g — Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/) (Nielsen, 2006-12-03) | 2026-09-18 열람 | 처음엔 핵심 몇 개만 · 고급은 명확한 라벨로 · **공개 단계는 2단까지** | — | 철학 2 판정, 필터가 많은 매대·설정 |
| [Laws of UX](https://lawsofux.com/) | 2026-09-18 열람(공개, 30개 법칙) | Hick · Cognitive Load · Goal-Gradient · Peak-End · Zeigarnik · Von Restorff — 학습과학 7원칙과 겹치는 것만 인용 | 법칙 이름을 근거 없이 나열하는 것 | 브리프의 "제약" 칸 |
| [Baymard — 2 Key Design Principles for Product Listing Information](https://baymard.com/blog/list-item-design-ecommerce) (2023-08-22) | 2026-09-18 열람 | 목록 항목 속성의 일관성 · 항목 요소의 시각적 구별 | 전자상거래 구매 전환 관점 — 우리 매대의 1차 목적은 "내 수준의 책 찾기" | `/library/*` 매대 |
| [Baymard — Product List UX (benchmark)](https://baymard.com/blog/current-state-product-list-and-filtering) | 2026-09-18 검색 결과 요지 | 데스크톱 58% · 모바일 78% 가 "mediocre 이하" — **목록·필터는 업계 전체가 평균에 머무는 자리**라는 근거 | 수치를 우리 화면 판정에 그대로 쓰지 않는다 | `/library/*` · `/wordvault/browse` |
| [Mobbin](https://mobbin.com/) | **접근 불가**(HTTP 403) | — | — | 대체: 위 NN/g · Baymard |
| [Page Flows](https://pageflows.com/) | 열람했으나 **라이브러리는 유료**(3일 체험 필요) — Duolingo 온보딩 흐름 수록 확인 | 사람이 체험 가입 후 Duolingo 온보딩 흐름을 볼 때 비교 기준으로 | 결제가 필요해 이번 감사에서는 흐름을 보지 않았다 | 여정 ② 가입→첫 학습 |

### "무엇이 평균인가" — 교육 제품의 기준선 (공개 페이지 기준)

| 제품 | 공개 페이지가 보여주는 형태 | 우리 자산이 그들이 못 그리는 형태를 만드는 자리 |
|---|---|---|
| [LingQ](https://www.lingq.com/en/) (2026-09-18 열람) | 모르는 단어 **강조**(이진) · "Words learned" **누적 숫자** · 다음 레벨까지의 통계 | 이진 강조가 아니라 **R(t) 로 흐려지는 단어**(밑줄 두께 3/2/1px) — 아는 단어가 시간이 지나면 다시 모르는 쪽으로 간다는 것을 지문 위에서 보여준다(`/text/[id]`) |
| [Readlang](https://readlang.com/) (2026-09-18 열람) | 클릭하면 번역 → 저장 → **플래시카드** 복습 | 번역을 누르기 **전에** 이 글에서 내가 아는 비율을 칠해서 보여준다(커버리지 × V-Level, `/` · `/fit`) — 읽기 전 판단 |
| Anki (일반 지식 — 이번에 열람하지 않음, 추정) | 카드 한 장 + 4단 평가 버튼 | 카드 뒤에 **망각 곡선**(S1) — 이 카드를 오늘 안 보면 언제 무엇을 잃는가 |

