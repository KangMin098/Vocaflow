# 두 에이전트 라우팅 — Claude Code · Codex CLI

**2026-11-09 코드 종료 적용**: 일반 코드는 구현→변경 소스 리뷰→관련 테스트·필요한 범위 타입/lint→기존 공식 수용·로컬 통합으로 닫는다. LOW/MEDIUM에 추가 Root ACK·브라우저/스크린샷·전체 회귀·다른 TASK 완료를 기본으로 붙이지 않는다. 중앙 `development_policy.code_completion`을 따른다. 기존 고유/독립 수용 계약은 공식 개정 전 유지하며 CODE_DONE/INTEGRATED와 실제 Auth/DB·권리·출시·학습 효과 수용은 별도다. 상대 세션의 실제 수신은 증거 없이 주장하지 않는다.

일반 개발은 `D:/workspace/Vocaflow-AI-Control/config/dev-mode.json`의 `development_policy`와 `operating_mode: VF-DEV-FIRST`를 따른다. 아래 교대·큐·worker 절차는 실제 지속 분담 시에만 사용한다. 기존 Lead/owner는 한 기능을 구현·수정·검증·로컬 통합까지 연속 처리하고, Root는 목표·중요 설계·차단 의존성·고위험 수용에 집중한다. 단일 세션·일회성 읽기 전용 자문에 새 등록·교대 양식·반대 AI 검토를 요구하지 않는다. DB/SQL SHA·권리·공식 도구 권한·기존 등록 수용·Git 잠금·다른 작업 보호는 유지한다.

**2026-11-05 필수 적용**: 중앙 `operating_mode.continuous_delivery`가 대기·재개·통합 기준이다. LOW/MEDIUM 일반 변경에 Root 재승인·owner 재결속·중복 ACK를 추가하지 않고 기존 owner가 영향 검증과 로컬 통합까지 연속 수행한다. HIGH 및 명시된 VFC 독립 수용은 유지한다. 재시작은 현재 체크포인트·실행자·잠금·승인만 확인하고 유효한 동일 SHA 증거를 재사용한다. 통합 가능한 결과는 다른 TASK나 전체 팀을 기다리지 않는다. 정책 변경 자체에 새 운영 TASK를 만들지 않으며 기존 승인 계약(T-0195 포함)과 도구 거부를 우회하지 않는다. 다른 활성 대화의 적용은 실제 수신 증거 없이 주장하지 않는다.

> 어떤 일을 어느 에이전트에 보내는가, 한도에 걸리면 어떻게 넘기는가. 규칙 정본은 [AGENTS.md](../AGENTS.md),
> 설계 결정은 [DECISIONS.md](./DECISIONS.md), 지시문 원문은 [docs/dual-agent-brief.md](../docs/dual-agent-brief.md).

**상시 병행(2026-11-05)**: 중앙 `development_policy.parallel_execution`이 기본 운영 계약이다. 독립 실행 가능 작업이 2건 이상이면 Root의 설계·즉시 수용·다음 READY 준비와 기존 Lead/owner의 구현·검증을 병행한다. 승인·QA·리뷰 대기는 해당 작업만 멈추며 main 통합만 단일 writer로 직렬화한다. 실제 선행 의존성·파일/owner 충돌·필수 승인/검증·모델/실행 자원 차단은 기존 VFC 기록에 남긴다. 완료·제출·수용·통합·READY 등록·차단·유휴·승인 확보 시 다음 독립 제품 READY를 확인하며 팀 전체 종료를 기다리지 않는다. 기존 Lead·owner·세션을 우선 재사용하고 실제 처리량에 따라 규모를 조정한다. 모델 한도는 다른 세션/계정으로 우회하지 않는다. READY 부재·종료 후 자동 실행 부재·미수신은 그대로 보고하며 운영 TASK로 인원을 채우지 않는다. CLAUDE.md는 AGENTS.md 참조를 유지하며 같은 정책을 복사하지 않는다.

## 1. 기본 담당

| 작업 형태 | 기본 담당 | 이유 |
|---|---|---|
| 분석·기획·설계·독립 검토 및 필요한 구현 | **Codex** | 현재 작업 맥락·기존 브랜치를 이어 간다 |
| 구현·수정·실행·화면 검증 | **Claude Code** | 현재 작업 맥락·기존 브랜치를 이어 간다 |
| LLM 판단 드레인(청크 채우기) | **Claude Code** | 전용 서브에이전트·슬래시 명령이 있다. Codex 도 같은 3단 구조로 할 수 있다(AGENTS.md) |
| 명세가 분명한 구현 · 테스트 주도 디버깅 | **Codex** (`codex exec`) | 실패 로그 → 원인 추적 루프가 짧다 |
| 회귀 테스트 작성 | **Codex** (`test-writer` 에이전트) | `.codex/agents/test-writer.toml` |
| 교차 검토(실제 필요·명시적 요청·계약 시만) | **쓴 쪽의 반대** | 다른 모델이 다른 종류의 오류를 잡는다 |

- 요청 → 현재 목적과 관련성 판단 → 현재 브랜치 유지/기존 공간 재사용/독립 분리 → 분석·설계·구현 → 영향 범위 검증 → 통합 → 필요한 화면 확인. 역할은 강제 배타 배정이 아니며 한 세션이 끝낼 수 있는 일반 작업은 직접 끝낸다.
- **자동 Codex 리뷰는 없다**(2026-10-10 사용자 결정 · RP-2026-10-10.2). Stop 훅·커밋·task submit·DB 게이트·PR·머지 어디서도 Codex 리뷰를 자동으로 부르지 않는다.
- 교차 검토는 **실제 필요하거나 명시적 요청·독립 검토 계약이 있을 때만** 선택한다 — Claude가 쓴 기능은 `node agents/scripts/review.mjs`(정본 [goal-review.md](./goal-review.md)), Codex가 쓴 기능은 Claude 세션의 `/code-review`. 일반 작업의 자동 선행 조건으로 만들지 않으며 실패 시 재시도를 반복하지 않는다.
- 일반 개발은 재승인 없이 로컬 통합까지 진행하고 DB 구조·실데이터 변경 적용·삭제·중대 보안 변경은 `agents/policies/PR_AUTOMATION_POLICY.md`의 승인 통제를 따른다. 원격 main 병합만 범위 계약을 받은 `safe-merge.mjs`를 사용하며 `.env`는 출력하지 않는다.
- 실행 모드는 중앙 `Vocaflow-AI-Control/config/dev-mode.json`을 먼저 읽는다. LOCAL_FAST 일반 개발은 TASK 등록 없이 [WORKTREE §2](../docs/WORKTREE.md)의 기존 잠금·검증 SHA 병합을 사용한다. 등록 작업만 `bin/local-integrate.mjs --task <ID>`를 사용한다. 단계별 TASK·PR·새 공간·인계를 만들지 않는다.
- 원격은 기존 백업과 일일 동기화 실행기 `bin/main-sync.mjs`로 분리한다. 미반영 변경만 하루 PR 하나로 모아 `VFC_DEV_MODE=GITHUB`의 필수 CI·safe-merge를 거친다. 원격 실패로 독립적인 로컬 개발을 중단하지 않는다. 호스트 실행을 강제 보안 통제의 우회 경로로 사용하지 않는다.

## 2. 같은 워크트리를 동시에 쓰지 않는다

```
node agents/scripts/lock.mjs status              # 누가 쓰는 중인가
node agents/scripts/lock.mjs acquire <agent>     # 쓰기 전 (남이 살아서 쥐고 있으면 exit 3 → 읽기 전용 · 에이전트 프로세스를 못 찾으면 exit 64 → --pid <에이전트 pid>)
node agents/scripts/lock.mjs release <agent>     # 끝나면 (이름·pid 가 모두 주인이어야 놓인다 — 같은 이름의 다른 세션은 exit 3)
```

- 잠금에는 에이전트 **프로세스** pid 가 들어간다(조상 프로세스에서 `claude` / `codex` 를 찾는다). 프로세스가 죽었거나 12시간이 지나면 다음 acquire 가 고아 잠금으로 보고 해제한다.
- 동일 목적의 순차 협업은 브랜치를 유지하고 쓰기 소유만 넘긴다. 읽기 전용 검토는 같은 브랜치를 대상으로 할 수 있다. 독립 동시 쓰기가 필요할 때만 별도 공간을 사용하며 먼저 기존 기능 공간을 찾는다([WORKTREE](../docs/WORKTREE.md)).
- 잠금은 **협조 규약**이다 — 규약을 모르는 세션은 막지 못한다. 그래서 커밋은 언제나 `git commit --only <paths>`.

## 3. 한도(limit) 폴백 — 5규칙

1. **한도로 실제 담당자가 바뀔 때만** 기존 공식 경로에 최소 인수를 남긴다. 기존 `handoff.mjs`를 쓰는 경우:
   ```
   node agents/scripts/handoff.mjs claude codex \
     --done "…" --todo "…" --accept "…" --next "…" [--forbid "…"]
   node agents/scripts/lock.mjs release claude
   ```
   기존 수신 경로로 전달하고 실제 인수 여부를 한 번 확인한다. 사용자 수동 중계를 기본 절차로 삼지 않으며, 전달 실패는 수신 완료로 기록하지 않는다.
2. 인수인계 필수 6항목: 브랜치 · 변경 파일 · 완료된 것 · **남은 것과 수용 기준** · 다음 한 동작 · 실행 금지 사항.
   `handoff.mjs --validate` 가 검사한다(비면 exit 1). 양식: [handoff.md](./handoff.md).
3. 받는 쪽은 현재 Git·수용 기준·필수 승인·잠금을 확인하고 이어서 실행한다. 기존 공식 인수 기록이 있으면 verify/ACK를 중복하지 않는다. 잠금은 기존 소유권 절차로 한 번만 획득하며, 일반 작업의 세션 시작마다 인수 절차를 강제하지 않는다.
4. 한도가 풀려도 **작업 중인 기능은 받은 쪽이 끝낸다.** 중간 재이관 금지.
5. 정기 배치(리뷰·테스트 생성·문서 갱신)는 한도가 넉넉한 쪽에 몰아 예약하고, 대화형 한도는 남겨 둔다.

## 4. 같은 안전장치 — 어디에 무엇이 있나

| 장치 | Claude Code | Codex CLI | 공용 스크립트 |
|---|---|---|---|
| 지시 | `CLAUDE.md` = `@AGENTS.md` + Claude 전용 | `AGENTS.md` (하위 디렉터리는 fallback `CLAUDE.md`) | — |
| 권한 기본값 | `.claude/settings.json` allow / deny | `approval_policy="on-request"` · `sandbox_mode="workspace-write"` · 네트워크 off | — |
| 파괴 명령 차단 | PreToolUse 훅 — 대화형은 사용자 승인 창(ask), 자동 실행은 거부 + deny | PreToolUse 훅 + `.codex/rules/vocaflow.rules` | `guard.mjs` |
| DB 배포 승인 | 승인 창 직전에 1회용 티켓 발급 → 러너가 소비 | 발급 안 함(사람이 TTY 에서 직접 실행) | `db-approval-hook.mjs` · `db-approval.mjs` |
| 세션 시작 주입 | SessionStart 훅 | SessionStart 훅 | `handoff-inject.mjs` |
| 커밋 전 검사 | `git commit` 에서 훅이 실행 | 같음 | `guard.mjs` → 비밀값 · `.env` · `check.mjs` · eslint |
| MCP | `.mcp.json` (생성물) | `config.toml [mcp_servers]` (생성물) | `sync.mjs` ← `mcp.source.json` |

Codex 쪽 주의: 프로젝트 `.codex/` 는 **신뢰한 프로젝트에서만** 로드되고, 새 훅은 TUI 의 `/hooks` 에서 한 번 신뢰해야 돈다.
Codex 는 `config.toml` 안의 `${VAR}` 를 치환하지 않는다 — 비밀은 `env_vars` 로 셸 환경에서 통과시킨다.
