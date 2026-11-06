<!-- docs/VUDA.md -->
# VUDA local delegate

VUDA는 기존 VFC·Git을 읽고 사용자 질문, 작업 지시, 승인 요청, 알림을 하나의 Core에서 관리한다. 제품 Root나 실행 Lead를 대체하지 않는다. 실행 상태와 대화 기록은 별도 컬렉션으로 저장한다. 구현은 `scripts/vuda/`에 있으며 외부 패키지나 DB가 필요 없다.

## 실행

```powershell
node scripts/vuda/cli.mjs chat
node scripts/vuda/cli.mjs ask '현재 개발 상태 알려줘'
node scripts/vuda/cli.mjs ask '오늘 main에 통합된 기능 알려줘'
node scripts/vuda/cli.mjs ask 'T-0001 원인을 분석해'
node scripts/vuda/cli.mjs poll
node --test scripts/vuda/vuda.test.mjs
```

로컬 채팅은 15초마다 상태 변경·질문·승인 알림을 확인한다. `/command <ID>`로 지시 상태를 조회하고 `/exit`로 종료한다. `/poll`도 지원한다. 프로그램이 종료되거나 PC가 꺼지면 자동 실행·보고가 중단된다. 별도 상시 서비스는 설치하지 않는다.

현재 OS 사용자(`local:<username>`)를 로컬 사용자로 신뢰한다. 로컬 계정을 다른 사람과 공유하면 안 된다. 기본 상태 위치는 사용자 홈의 `.vocaflow/vuda/state.json`이며 대화 원문 대신 입력 해시와 응답·맥락을 보존한다. 응답에는 내부 작업 정보가 있으므로 이 디렉터리는 공개하거나 Git에 넣지 않는다. Windows에서는 OS 사용자 프로필 ACL을 사용한다. `VUDA_STATE_DIR`는 모든 채널에서 동일한 비공개 디렉터리를 가리켜야 한다. `VUDA_CONTROL_ROOT`로 기존 AI-Control 위치를 지정할 수 있다.

손상된 상태·잠긴 writer는 오류로 중단한다. writer 잠금은 자동으로 빼앗지 않는다. 장애 복구는 기존 프로세스가 종료됐는지 확인하고 마지막 온전한 상태를 복원한다. `DISPATCHING`·`UNKNOWN`은 전송 결과 조회로 해결하며 자동 재전송하지 않는다. 예외로 중단된 쓰기 잠금은 소유 프로세스 종료를 확인한 후 운영자가 복구한다.

## 실행 및 승인 계약

자연어 지시는 `analyze / prioritize / pause / resume / next / review`로 제한한다. 정확한 TASK가 없으면 질문하고, 후속 대화는 같은 사용자의 직전 TASK 맥락을 재사용한다. 임의 셸 명령이나 모델이 생성한 코드를 실행하지 않는다. 우선순위·중단·재개는 기존 실행자에게 요청하며 프로세스를 강제 종료하거나 VFC 상태를 직접 수정하지 않는다. 같은 사용자·TASK·계약·의도의 지시는 채널이 달라도 중복 실행하지 않는다. 의미가 다른 같은 의도의 재요청·수정, 충돌 지시의 자동 해소는 아직 지원하지 않는다.

`VUDA_CODEX_BIN`에 설치된 실제 `codex.exe` 경로를 설정한 경우에만 Codex 전송을 켠다. VFC의 현재 owner 세션이 Codex UUID에 결속되고 프로세스가 살아 있으며 공식 `thread/read`가 같은 UUID를 반환해야 한다. 과거 세션 이력은 연결 자격이 아니다. `codex queue`는 기존 세션에만 보낸다. 새 세션 생성·기존 writer resume·권한 응답·세션 takeover를 하지 않는다. Claude 직접 연결과 Agent Teams 작업 복원은 미지원이며 `BLOCKED`다.

전송 전 상태 예약을 원자적으로 저장한다. 큐 접수는 `QUEUED_REMOTE`이며 전달/ACK/실행 성공을 뜻하지 않는다. 기존 Agent는 전달 프롬프트의 command ID·contract digest를 포함한 JSON을 assistant 응답의 독립 줄로 반환해야 한다. 각 실제 단계 `ACKED`, `STARTED`, `VERIFIED`, `COMPLETED`를 따로 증명한다. 사용자 메시지는 실행 증거로 읽지 않는다. 실행 시작에는 VFC 시작 및 프로세스 증거가, 검증에는 VFC 근거·같은 commit이, 완료에는 VFC 완료 및 그 commit의 로컬 Git 이력 포함이 추가로 필요하다. 세션 연결 상실은 `UNKNOWN`이다. 다음 작업은 명시된 TASK가 READY이며 선행 TASK가 모두 COMPLETED일 때만 요청한다. 다음 READY의 자율 선정·연쇄 실행은 아직 미지원이다.

DB·권한·보안·배포·비용·권리·제품 목표 변경은 승인/결정 요청으로 남긴다. 반환된 승인 요청의 정확한 ID·digest·TASK·계약·위험·만료를 확인하고 로컬 채팅에서 다음 형식으로 응답한다.

```text
/decide {"commandId":"반환된 지시 ID","approvalId":"반환된 승인 ID","digest":"반환된 digest","decision":"hold"}
```

`approve / reject / hold / revise`를 구분한다. 승인은 이 요청의 검토에만 적용되며 실제 DB/배포 적용 권한을 부여하지 않는다. `approve`도 기존 공식 승인 게이트로 넘기기 전 `BLOCKED`다. SQL 원문·SHA·영향·복구를 제시하고 기존 승인 도구로 적용하는 절차는 그대로다. 자연어 "승인"에서 임의 대상이나 범위를 추론하지 않는다.

## Telegram / MCP

Telegram은 안전하게 설정한 환경변수 `TELEGRAM_BOT_TOKEN`, `VUDA_TELEGRAM_USER_ID`, `VUDA_TELEGRAM_CHAT_ID`, `VUDA_TELEGRAM_PRINCIPAL`이 모두 있어야 실행한다. principal은 정확한 `local:<username>`이다. 토큰을 명령줄·채팅·저장소에 넣지 않는다. 기존 비공개 `.env`가 있으면 Node의 `--env-file`로 로드할 수 있다.

```powershell
node scripts/vuda/cli.mjs telegram
node scripts/vuda/cli.mjs mcp
```

Telegram은 숫자 사용자 ID와 비공개 chat ID를 모두 확인한다. 표시 이름이나 그룹 채팅은 인증 수단이 아니다. 지시/알림/승인 기록은 로컬과 공유하고 원격 상태 답변에서 제목·파일·세션·상세 근거를 제외한다. 이벤트 중복 입력은 저장된 요청 ID로 방지한다. Telegram 알림 발송과 로컬 저장 사이 장애는 같은 알림을 다시 보낼 수 있지만 작업을 재실행하지 않는다. 현재는 Telegram worker 한 개만 실행한다. 외부 서비스 오류는 자동 무한 재시도하지 않고 종료한다.

MCP는 현재 **로컬 stdio 어댑터**이며 `vuda_ask`, `vuda_command`, `vuda_notifications`를 제공한다. MCP 호출자는 로컬 프로세스의 OS 신원으로 연결하고 승인 권한은 주지 않는다. ChatGPT 공식 Plugin에 필요한 원격 MCP 호스팅·인증·사용자 연결은 아직 제공하거나 활성화하지 않았다. 따라서 로컬 MCP 테스트 통과는 ChatGPT 연결 성공이 아니다. ChatGPT 대화와 API 대화를 자동 공유하거나 외부에서 웹 대화에 알림을 삽입하지 않는다. 공식 연결 계약: [MCP server](https://developers.openai.com/plugins/build/mcp-server), [Connect and test](https://developers.openai.com/plugins/deploy/connect-chatgpt), [Codex App Server](https://learn.chatgpt.com/docs/app-server).

## 선택적 API

규칙으로 해석하지 못한 입력에만 Responses API를 사용한다. 기본은 비활성이다. `VUDA_API_ENABLED=1`, `OPENAI_API_KEY`, `VUDA_MODEL`, `VUDA_API_DAILY_USD`, `VUDA_API_MONTHLY_USD`, `VUDA_API_INPUT_PER_MILLION`, `VUDA_API_OUTPUT_PER_MILLION`을 비공개 환경에 설정해야 켜진다. 새 유료 비용은 기존 사용자 승인 범위가 있어야 한다. 모델·단가는 운영자가 공식 요금과 대조해 설정하며 구독 사용량과 API 과금을 혼동하지 않는다.

외부 전송은 제한된 사용자 입력과 TASK ID·상태뿐이다. 실행 전 보수적인 비용 예약을 잠금 하에 기록하고 일·월 상한을 넘으면 중단한다. 실패 시 예약을 환불하거나 재시도하지 않는다. 실제 입력·출력·추론·캐시 토큰을 `usage`에 기록하고 설정 단가로 추정 비용을 별도 기록한다. 이는 청구서 실측 금액이 아니며 단가 설정 오류·공급자 요금 변경까지 강제할 수 없다. 출력은 고정된 의도·TASK 제안에만 사용하고 사용자 승인이나 실행 근거로 쓰지 않는다.

## 수용 상태

2026-11-06 구현 시점 기준:

| 단계 | 상태 | 확인 / 남은 조건 |
|---|---|---|
| P0 | PARTIAL | 실제 VFC·Git 로컬 질문/stdio 조회 검증. 실제 기존 Agent 지시→ACK→실행→통합은 미검증. 현재 codex-execution-lead의 current_session=null. Claude 직접 전송 미지원. |
| P1 | PARTIAL | Telegram 어댑터·인증·공유 상태·알림 모의 검증. 토큰·사용자 매핑·실제 모바일 왕복 미검증. |
| P2 | PARTIAL | 로컬 stdio MCP 프로세스 검증. 공식 ChatGPT Plugin 원격 연결·인증·승인 처리는 BLOCKED. |
| P3 | BLOCKED | 실제 Agent와 원격 채널을 포함한 전체 업무 흐름, 장시간 실환경 복구·효과 측정은 미실행. |

설치된 Codex CLI 0.166.0의 실제 App Server 초기화는 성공했다. 과거 Lead UUID의 읽기 전용 `thread/read`는 `RPC_REJECTED`였으며 지시는 전송하지 않았다. 프로세스 환경과 기존 `apps/web/.env.local`에서 API 키·Telegram 토큰·VUDA 모델·예산·Telegram 사용자 매핑 존재 여부만 확인했고 모두 미설정이었다. 비밀값은 출력하거나 복사하지 않았다.

테스트의 Agent/API/Telegram 모의 성공은 실제 서비스 성공으로 표시하지 않는다. 현재 실제 API 토큰·청구 비용·수동 중계 감소량은 미측정이다. 모든 수용 조건이 충족되기 전 VUDA 전체 완료로 보고하지 않는다.
