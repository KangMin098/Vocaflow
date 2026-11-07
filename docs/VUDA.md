<!-- docs/VUDA.md -->
# VUDA local delegate

## 재연결 R0 요청 — 실제 ACK/RESULT 및 권한 종료 (2026-11-08)

요청 `c7dacb0e-4850-453c-894a-35875c338a76`은 독립 보안 검토 PASS, VUDA 344/344·보안/정책 133/133·설정 13/13, 43개 코드/정규 경로 해시, 실제 PreToolUse 4개 정확한 명령 ALLOW·변형 4개 BLOCK 후 전송했다. 신원 보정은 새 고정 profile에만 적용하며 기존 PID 2376 검사와 종료된 위임은 유지한다. 공식 VFC의 Root PID 16980·부모 4232·생성 시각·이전 결속 이력·UUID·프로젝트·Root/Child 계보가 실제 검사에서 모두 일치했다.

전송 시각은 UTC `2026-11-07T15:58:39.558Z`(KST 11월 8일 00:58:39.558), 공식 CLI queue receipt는 `01a1b6bb-c06d-7d20-9e06-5b247fb849a3`이다. 실제 Root turn `01a1b6bb-da1a-7ce1-98d4-f64671bdbbd9`의 수신 item `01a1b6bb-dd56-7070-bd05-70229d7ed5b4`(ordinal 139477) 다음에 동일 ID/UUID의 ACK `msg_05eda2306ac59cde016aef4abe370887d084dfdbd78f30cd51`(139478)를 수집했다. RESULT 수집 시각은 UTC `16:07:13.340Z`(KST 01:07:13.340), 원문 SHA-256은 `bc0eef1963ce386a35adb37c59b74bafc226a73d345c4ac7950e4de3380bc899`이다. 기존 버전/스키마 검증을 거친 로컬 Codex 저장소 조회로 수집했다. 공식 App Server는 `TRANSPORT_CLOSED`로 미연결이며 API 성공으로 보고하지 않는다.

Root가 확정한 첫 WP는 **기존 T-0005의 조건부 재개: 실제 화면 → 챕터 완료 → `texts.status=completed`·`progress_percent=100` 저장 → 재조회**다. T-0192 구현은 main에 있으므로 재구현하지 않는다. 현재 새 제품 결함은 UNKNOWN이며 즉시 실행 가능한 새 제품 수정은 없다. 기존 owner는 `r0-learning-journey`, 등록 session은 `01a18b1f-557c-7a83-afb7-27129d09e4ef`/member `r0_storage_comparison`/PID 2768로, 새 ACK·실행 가능성은 미확인이다. 작업 공간 `D:/workspace/vocaflow-r0-journey`, branch `feat/r0-journey-20261025`, HEAD `3749258253a24414ee1f5c9a241ca4c9d18623aa`는 오래된 기준이다. 기존 작업을 보존한 최신 main 기준 정합화가 필요하며 브랜치 전체를 합치지 않는다.

기존 변경 범위는 `docs/r0/reading-completion/REPRO.md`와 `apps/web/tests/e2e-isolated/r0-reading-completion.isolated.spec.ts`다. `CompleteChapterButton.tsx`·`complete-chapter.ts`·`complete-chapter-controller.ts`는 재사용 대상이며 새 제품 수정 권한이 아니다. 독립 대조에서 기존 스펙의 로컬 Auth 사용자 1명 생성·texts 2건 삽입·완료 갱신을 확인했다. 로그인/페이지의 부수 동작·실패 trace의 비밀정보 방지·데이터 보존/정리 범위를 먼저 확정해야 하며 삭제는 허용되지 않았다. 현재 T-0005의 개발 DB read 계약을 이 쓰기의 승인으로 사용하지 않는다. 로컬 Supabase 가용성은 UNKNOWN이다. 공유 DB 대체 실행, 새 계정/권한, 제품 수정은 자동 진행하지 않는다.

수용 조건은 같은 사용자/text ID의 조작 전후 UI/DB 값과 재조회가 일치하고, 실패 원인을 제품/테스트/환경으로 구분하며, 실행 로그·판본·범위에 대한 Root 독립 수용을 확보하는 것이다. 실제 결함이 확인됐을 때만 정확한 수정 범위를 별도 판단한다. T-0005 성공을 R0 전체 완결이나 학습 효과로 승격하지 않는다. 독립 후보 T-0020은 지정 Claude ACK·공식 공간·잔여 범위, T-0003은 실행자·배포/secret 승인 등 외부 조건이 없어 모두 미착수이며 현재 제품 병렬 실행 수에 포함하지 않는다.

RESULT의 출처 11개는 정규 파일/정확한 Git blob에 대해 독립 SHA 대조가 모두 일치했다. 관련 VFC 6건의 상태와 T-0192·T-0529·T-0530의 main 포함도 확인했다. 응답 형식은 PASS이나 `COMPLETED_AND_IN_MAIN` 등 합성 상태 문자열과 객체형 evidence_refs는 기존 자동 의미 검증 계약의 canonical 상태/참조 형식에 해당하지 않아 최종 `ANSWERED_UNVERIFIED`를 유지한다. 독립 출처 일치와 자동 의미 검증·제품 수용은 별개이며 원문·기존 판정을 사후 보정하지 않는다.

이번 요청은 Root 전송 1회·재전송 0회·Child 0회·유료 API 0회·제품 착수/QA/Auth/DB 실행 0회·수동 중계 0회로 종료했다. 새 grant는 `REVOKED`, 새 manifest는 UTC `16:09:13.057Z`에 disabled로 닫았고 실제 dispatch 및 DB 티켓 변경이 다시 차단됨을 확인했다. 기존 위임 digest `afa5684af15db6840560fbe106fac0669b1580fc8abd1ce458e34b6860fab528`는 활성화·수집·종료에서 불변이다. Root·VFC 연결 복원과 실제 업무 응답 회수는 PASS, 제품 실행/CONTINUITY는 미검증이다. 현재 런타임은 중지 상태이며 다음 단계의 owner/환경/정확한 실행 권한 확보 전에는 SAFE_IDLE을 유지한다.

종합 증거: `D:/workspace/Vocaflow-AI-Control/verification/local/root-reconnect--c7dacb0e-4850-453c-894a-35875c338a76.json`, SHA-256 `8ec46dc80deb7b639a0033a3e3539b8790f64c8e8f9054698446099ab011a68b`. 수집기의 파싱된 스냅샷·독립 대조·종료 증거이며 원시 HTTP 응답이 아니다. 원문은 기존 한정 VUDA 명령 기록에 보존한다.

## 재연결 신원 보정의 사용자 승인 관측 (2026-11-08)

사용자가 커밋 `d1978f01c`, 계약 digest `dd3833d1028c2036b7752884d593a146e208908831a4a28955d7cda1054b3a2c`, 요청 `c7dacb0e-4850-453c-894a-35875c338a76`를 명시 승인했다. 승인 관측 시각은 UTC `2026-11-07T15:52:39Z`이며, 실행 상한은 그보다 보수적인 UTC `19:45:00Z`로 고정한다. 기존 원문과 digest는 아래에 그대로 보존한다. 검증된 PID 16980·부모 4232·생성 시각·공식 VFC 갱신 이력·프로젝트·Root/Child 저장 계보를 모두 확인하는 새 고정 profile만 추가하고, 과거 PID 검사/manifest/위임은 유지한다. 검증 완료 전 새 manifest도 disabled이며 독립 검토·회귀·정식 guard 검사 후에만 활성화한다. 전송 전 예약을 남겨 1회 사용 후 추가 전송을 차단하고, 남은 시간의 읽기 전용 ACK/RESULT 수집과 종료만 허용한다. 원문·진단·다음 행동은 보존하되 제품 실행 권한은 부여하지 않는다.

## 기존 IDE Root 재연결 — 공식 결속 복원 및 한정 정책 승인안 (2026-11-08)

사용자의 자동 복구 지시에 따라 현재 프로세스·IDE 로그·Codex 저장 메타데이터를 대조했다. 기존 Root는 새 호스트에서 이미 재개돼 있었다. `Code/logs/20261107T234728/window1/exthost/openai.chatgpt/Codex.log`의 `2026-11-07 23:49:07.937`(KST)에는 동일 UUID의 `maybe_resume_success`, `assignedStreamRole=owner`, `vmEvent=thread_resumed`가 있으며, `2026-11-08 00:21:44.546`에는 같은 owner 스트림의 활성 이벤트가 있다. window1 extension host PID 4232의 Codex app-server 자식은 PID 16980, 생성 시각 `/Date(1794062855045)/`이다. 프로세스 부재였던 것은 이전 등록 PID 2376이며 세션 전체 부재와 구분한다. 따라서 새 Root/서버 생성·CLI 중복 resume·다른 프로젝트 연결은 수행하지 않았다.

공식 `vfc owner bind-session independent-review --agent codex --session 01a1720c-2ed2-70f3-abc2-d4b149c0fbee --session-id 01a1720c-2ed2-70f3-abc2-d4b149c0fbee --pid 16980 --by vuda`가 성공했다. 결속 시각은 UTC `2026-11-07T15:40:31.428Z`(KST 11월 8일 00:40:31.428). 기존 owner·UUID를 유지하고 PID 2376의 이전 결속은 공식 session_history에 보존됐다. member가 구별되는 기존 Subagent/owner 결속·TASK·Git writer는 바꾸지 않았다.

원래 rollout은 UUID/VS Code 출처/`D:/workspace/Vocaflow`/`design/replica-first`를 확인하는 과거 기록이다. 현재 저장 메타데이터는 기존 수용 작업의 `D:/workspace/Vocaflow-main-serving`, `history_mode=paginated`, `cli_version=0.162.0-alpha.17.2`, `source=vscode`, `archived=0`이다. 원래 worktree의 진행 중 Git 충돌·미커밋 파일은 보존했고 reset/clean/merge abort/checkout/병합을 실행하지 않았다. Root의 세션 로드·스트림 활성은 제품 착수나 RUNNING 증거가 아니다.

현재 VUDA 검사는 기존 승인에서 PID 2376·그 프로세스 생성 시각을 하드코딩해 검증한다(`scripts/vuda/dl0294.mjs: verifyIdeIdentity`). VFC 공식 재결속 후 실제 재검사는 `LEAD_BINDING_CHANGED` 대신 `IDE_IDENTITY_MISMATCH`에 차단됐다. 종료된 manifest/위임을 재활성화하거나 직접 CLI로 이 보호를 우회하지 않았다. Root 메시지·유료 API·제품 착수는 이번 복구 과정에서 모두 0건이다.

아래는 **새 실행 위임이 아닌, 이미 요청된 R0 질의 1건을 현재 검증된 호스트에 결속하기 위한 한정 관리형 정책 승인안**이다. PR_AUTOMATION_POLICY §1은 관리형 보안 정책 변경에 정확한 범위의 명시 승인을 요구한다. 기존 사용자 지시가 이 추가 승인 경계를 명시했으므로 현재 PENDING으로 유지한다. 승인 이후에만 기존 신원 검사/고정 profile의 최소 호환 보완·독립 보안 검토·코드 및 정규 경로 해시·관련 회귀·정식 guard 검증을 수행하고, 모두 통과할 때 새 manifest로 1회 전송한다. 이전 정책·위임의 원문과 digest는 변경하지 않는다. PID·생성 시각·프로젝트·계약 불일치 시 전송하지 않고, 승인 후 4시간 만료 또는 한 번 전송 후 추가 전송을 금지한다. 종료 시 새 위임을 철회하고 새 manifest도 비활성화한다.

계약 digest: `dd3833d1028c2036b7752884d593a146e208908831a4a28955d7cda1054b3a2c`. 메시지 SHA-256: `8b1bfb754bdd481b7dc8ceae69428ea141c89a175f6ccbd2ef5c1e67168ae5a7`. 이 기록만으로 정책·위임을 활성화하지 않는다.

```json
{
  "version": "VUDA_EXISTING_IDE_ROOT_RECONNECT_V1",
  "status": "PENDING_MANAGED_POLICY_APPROVAL",
  "requestId": "c7dacb0e-4850-453c-894a-35875c338a76",
  "messageSha256": "8b1bfb754bdd481b7dc8ceae69428ea141c89a175f6ccbd2ef5c1e67168ae5a7",
  "principal": "local:kille",
  "owner": "independent-review",
  "root": "01a1720c-2ed2-70f3-abc2-d4b149c0fbee",
  "codeHome": "D:/cx",
  "hostPid": 16980,
  "hostParentPid": 4232,
  "hostCreatedAt": "/Date(1794062855045)/",
  "hostExecutable": "C:/Users/kille/.vscode/extensions/openai.chatgpt-26.1007.21434-win32-x64/bin/windows-x86_64/codex.exe",
  "hostMode": "app-server",
  "threadVersion": "0.162.0-alpha.17.2",
  "threadSource": "vscode",
  "threadHistory": "paginated",
  "currentThreadWorkspace": "D:/workspace/Vocaflow-main-serving",
  "originalWorkspacePreserved": "D:/workspace/Vocaflow",
  "officialBindingAt": "2026-11-07T15:40:31.428Z",
  "baselineMain": "ebfdc22a52e178f8a38b816b659a1de5e2135e27",
  "durationHoursFromApproval": 4,
  "rootMessages": 1,
  "resends": 0,
  "childMessages": 0,
  "paidApiCalls": 0,
  "stateKey": "rootReconnect20261108",
  "manifest": "agents/policies/vuda-root-reconnect.json",
  "scope": "ONE_READ_ONLY_R0_WORK_PACKAGE_DECISION_AND_RECEIPT_COLLECTION",
  "policyChange": "Add one exact new host/request profile to the existing IDE identity and fixed Root executor; preserve all previous profiles and disabled manifests. Audit all transitive code hashes and canonical paths before activation. No general PID trust or path allowance.",
  "writes": [
    "new rootReconnect20261108 grant only",
    "commands[c7dacb0e-4850-453c-894a-35875c338a76] and existing VUDA atomic-store lock/temporary file only"
  ],
  "gate": "Explicit exact approval; existing PID/UUID/project/VFC binding; independent security review; audited code and canonical-path hashes; relevant regressions; formal managed guard validation; exact message hash; one reservation before I/O",
  "forbidden": [
    "old grant or manifest reactivation",
    "new or duplicate Root/Lead/Child sessions, servers or forced resume",
    "owner/TASK/worktree/Git-writer changes",
    "product implementation, tests or integration",
    "DB/Auth/rights/security privilege changes, deletion or deployment",
    "paid API calls, remote Git and PC startup changes",
    "automatic resend or follow-up Agent messages"
  ]
}
```

```text
Request ID: c7dacb0e-4850-453c-894a-35875c338a76
Recipient: existing Vocaflow Root 01a1720c-2ed2-70f3-abc2-d4b149c0fbee / independent-review.
기존 Vocaflow 최종 목표와 최신 VFC·Git·수용 증거를 기준으로, 중등 일반 독해 R0의 실제 종단 학습 여정에서 아직 충족되지 않은 실행 구간을 확정하세요.
기존 T-0192 구현 및 T-0005 차단 상태를 재사용하고, 중복 구현 없이 기존 TASK·Owner·세션·worktree·수정 파일 범위·수용 기준·검증 조건·필수 승인을 명시하세요.
실제 구현 가능한 첫 Work Package와 독립 병렬 작업 후보를 확정하고, 기존 공식 실행자에게 연결하기 위해 필요한 실행 조건을 보고하세요.
기존 학습성과 구현·격리 검증과 실제 일반 독해 R0 수용을 구분하세요. T-0529/T-0530의 구현·수용·main 통합, T-0051 HOLD와 T-0020 잔여 Claude-only 계약을 보존하세요. 원래 D:/workspace/Vocaflow의 design/replica-first에는 미해결 Git 작업이 있으므로 변경하거나 정리하지 마세요.
이번 메시지는 읽기 전용 판단과 응답만 승인합니다. 제품 구현·QA·브라우저·Git/VFC/owner/세션 변경·DB/Auth·권리·삭제·배포·추가 Agent 연락·유료 API 호출을 하지 마세요. 실행 불가 또는 미확정 사항은 UNKNOWN과 정확한 조건으로 구분하고 새 TASK·실행자를 추정하지 마세요.
Return JSON ACK {"request_id":"c7dacb0e-4850-453c-894a-35875c338a76","lead_uuid":"01a1720c-2ed2-70f3-abc2-d4b149c0fbee","status":"ACK"}, then JSON RESULT with the same IDs, status:"RESULT", summary <=2000 UTF-16 units, facts:[{task_id,status,commit}], unknown:[], evidence_origin and evidence_refs (source, SHA, observation time). TASK facts require actual TASK IDs and one SHA or null each. If no TASK exists, use facts:[] and explain absence separately; never use task_id:null. Include work_package and parallel_candidates with exact unmet behavior, reuse evidence, existing TASK/owner/session/workspace/files, authority, acceptance and blockers. A proposal is not an execution grant.
```

## 후속 판단과 전송 권한의 분리 (2026-11-08)

기존 `followup.mjs`에 읽기 전용 다음 행동 판단을 연결했다. 기존 GPT 수용 결과가 있어야 하는 4A 계획은 유지하고, 별도로 정본 목표·R0 수용 기준·VFC 목표 상태·TASK·Git·기존 구현 완료 기록에서 다음 준비 후보를 도출한다. Root 부재나 전송 위임 종료는 이 분석의 중단 조건이 아니다. 로컬 chat의 “Root가 없어도 다음 업무를 판단해줘”, 기존 Root 수집기의 응답 저장 이후 처리, RESULT/BLOCKER/REPORT 알림·업무 패키지 결과가 같은 판단 경로를 사용한다. 규칙 기반 준비이며 GPT가 새로 판단한 결과로 기록하지 않는다.

A는 정본 분석·읽기 전용 준비, B는 기존 유효 위임의 공식 전달·실행, C는 신규 실행 범위·DB/Auth·실환경 QA·권리·보안·삭제·배포·목표 변경의 필수 승인이다. 준비 경로 자체에는 상태 writer·전송·API 호출이 없다. B의 인계 준비를 표시하려면 기존 실행 계획·TASK 계약·owner/session·작업 공간·미충족 범위·중복·기존 위임의 action/기간/횟수를 확인해야 하며, 실제 전달은 기존 Core가 다시 검증한다. 위임·정책을 활성화하거나 명령/TASK를 생성하지 않는다. 응답 검증 실패, ACK 대기, 완료 후 미통합은 각각 후속 근거 준비·재전송 없는 상태 보존·공식 통합 조건 확인으로 구분한다.

실제 TASK가 없는 상태 응답은 기존 계약의 `facts: []`와 summary/unknown으로 표현할 수 있다. `task_id: null`을 TASK 사실로 넣는 것은 계속 `FACT_INVALID`다. 빈 facts의 문법 적합성은 독립 사실 검증이나 실행 권한을 부여하지 않는다. 과거 요청의 원문·ANSWERED_UNVERIFIED·감사 기록을 변경하지 않았다.

로컬 정본 대조에서 READY 5건은 실행자/작업 공간·기존 인계·계획·실행 위임 등의 조건이 부족했다. 따라서 현재는 SAFE_IDLE을 유지하면서 `R0-CORE-JOURNEY`의 실제 일반 독해 체험→계정/기록 연결→학습·피드백→복습→미노출 전이·재평가→저장/재진입 수용 근거를 준비 후보로 제시한다. 13개 R0 목표와 연결된 기존 TASK/owner를 재사용하며, 구현 완료와 전체 R0 수용 미입증을 구분한다. 후보는 새 코드 결함이나 새 TASK 배정이 아니다. 필요한 공식 결정은 정확한 수용 구간·기존 TASK/owner/session/가용 공간·검증/파일/데이터 범위·실행 권한/독립 수용/단일 writer의 결속이다. 현재 Root 연결은 미확인이고, 이를 임의 복구하거나 종료 위임을 재사용하지 않는다.

보존된 실제 요청 `bcbd78b9-970b-4a21-b1e1-cc4c1cfd18c9`의 로컬 수집 스냅샷을 새 판단 경로에 넣어 `PRESERVE_UNVERIFIED_AND_PREPARE_NEXT`와 R0 후보 도출을 확인했다. 기존 응답·판정은 불변이며 추가 메시지·유료 API·제품 착수는 0건이다. 후속 실제 실행과 CONTINUITY 성공은 여전히 미검증이다. 현재 런타임은 중지돼 있어 상시 관측·자동 재개를 주장하지 않는다.

## 기존 Root 재개 확인 — 실제 응답 수집 및 한정 권한 종료 (2026-11-07)

요청 `bcbd78b9-970b-4a21-b1e1-cc4c1cfd18c9`는 UTC `14:40:24.408`(KST 23:40:24.408)에 기존 Root로 정확히 1회 전달했다. 공식 CLI queue receipt는 `01a1b674-1db0-77d1-a0cd-309cbf4e9b3e`, 실제 Root turn은 `01a1b674-25d0-7153-902f-71204d7a6ab3`이다. 동일 Request ID·Root UUID의 실제 ACK와 RESULT를 수집했고 RESULT 수집 시각은 UTC `14:46:19.902`이다. 수집은 기존 Codex `0.162.0-alpha.17.2` 로컬 저장소의 읽기 호환 경로를 사용했다. 공식 App Server는 `TRANSPORT_CLOSED`로 미연결이며 API 연결 성공으로 간주하지 않는다.

Root는 실제 진행 중 제품 작업이 0건이고 현재 실행 권한·담당자·작업 공간이 결속된 R0 Work Package는 `NONE`이라고 답했다. 기존 학습성과 경로 구현과 격리 검증을 다시 개발하지 않는다. 다음 공식 결정은 중등 일반 독해의 체험→계정 연결→학습·피드백→복습→미지문 전이·재평가→저장·재진입 중 실제 수용할 구간 하나와 기존 owner·세션·가용 작업 공간·정확한 검증/데이터/파일 범위·권한을 결속하는 것이다. 이것은 R0 전략 재설계나 현재 제품 실행 승인이 아니다.

응답의 정본 참조 9개는 UTC `14:50:47.260` 독립 대조에서 정규 경로와 SHA-256이 모두 일치했다. T-0529·T-0530 및 `775ee4f0c`·`0ea352257`·`628b2e461`의 main 포함, T-0051 REVIEW/run 5/DL-0300 HOLD, T-0020 READY 및 잔여 Claude-only 경계도 유지했다. 다만 원문 `facts[0].task_id=null`은 TASK ID 필수 계약에 어긋나 `FACT_INVALID`이다. 원문을 보정하거나 형식 FAIL을 승격하지 않고 최종 명령 상태 `ANSWERED_UNVERIFIED`, 제품 수용 `UNVERIFIED`를 보존한다. 참조 일치와 응답 계약 통과는 별개다.

결과 수집 이후 등록된 Root IDE PID `2376`의 부재로 추가 조회가 `LEAD_BINDING_CHANGED`에 차단됐다. 기존 응답은 이미 보존됐으며 재전송·강제 resume·재결속은 수행하지 않았다. 새 한정 위임은 `REVOKED`, 정책 manifest는 UTC `14:50:10.009`에 `enabled=false`로 종료했다. 이후 정확한 dispatch 명령과 DB 승인 티켓 변경 모두 실제 guard에서 거부됨을 확인했다. 기존 위임 digest는 전송·수집·종료 전 과정에서 불변이다.

기존 실행기 회귀 64/64, 보안·정책 133/133, 설정 13/13 및 독립 보안 검토 PASS를 재사용한다. 사용자 수동 중계 0회, Root 전송 1회, 재전송·Child 메시지·유료 API·제품 착수·DB/Auth·브라우저 실행은 모두 0회다. 승인 이후 추가 사용자 승인 요청은 없었다. 과거 PRODUCT_E2E_PASS와 한정 RUNTIME_VERIFIED를 유지하되 CONTINUITY는 미검증, 현재 운영은 런타임 중지·SAFE_IDLE이다. 다음 실행에는 유효한 기존 Root 연결과 구체적인 공식 R0 실행 계약이 필요하며 동일한 포괄 질문을 반복하지 않는다.

종합 증거: `D:/workspace/Vocaflow-AI-Control/verification/local/root-resume--bcbd78b9-970b-4a21-b1e1-cc4c1cfd18c9.json`, SHA-256 `9491ea0b65fa7bd6c3ba1e248f7b267a615266064050f50062ff0032e70205f0`. 이 파일은 수집 결과·독립 대조·종료 스냅샷이며 HTTP 원시 응답으로 주장하지 않는다. 실제 원문과 감사 기록은 기존 VUDA 요청 기록에 보존했다.

## 기존 Root 재개 요청의 사용자 조건부 승인 기록 (2026-11-07)

사용자가 `e8c333aa2`의 요청 `bcbd78b9-970b-4a21-b1e1-cc4c1cfd18c9`, digest `51915a2c62939c367a1bb0d3dd2ce3e5e3b115c000d49c950b79bdc32bab7630`를 명시 승인했다. 승인 관측 시각은 UTC `14:33:00`이며 종료 상한은 승인보다 앞선 계약 커밋 시각에 4시간을 더한 UTC `18:30:58`로 보수적으로 제한한다. 기존 고정 원문·digest는 변경하지 않는다.

기존 `root-decision` 실행기와 `createRootContinuation`을 그대로 사용하고 `root-resume` 고정 profile만 추가한다. 새 계약·명령 1건 외의 VUDA 상태는 기존 원자 저장 검증으로 불변을 강제한다. 전송은 1건·재전송 0, Child·GPT API·제품 실행 0이며 이전 manifest와 위임은 재활성화하지 않는다. `vuda-root-resume.json`은 독립 보안 검토·43개 코드/경로 hash·관련 회귀·정식 관리형 guard 통과 후에만 활성화하고 수집 종료 시 닫는다. 기존 `.vocaflow` 및 DB 티켓 보호는 유지한다.

## 마스터플랜 기존 Root 재개 — 한정 정책 결속 승인 대기 (2026-11-07)

이번 사용자의 직접 재개 지시를 확인했다. Root·작업 조직·우선순위를 새로 만들거나 바꾸지 않는다. 현재 로컬 Root 신원은 기존 IDE profile/UUID/프로젝트/Child 계보와 일치하며 VFC·Git 정본은 직전 수용 이후 불변이다. 그러나 모든 기존 VUDA 전달 manifest는 disabled이고 이전 한정 위임은 종료됐다. 이 문단은 새 실행 권한이나 승인 상태를 생성하지 않는다. 관리형 정책 개정은 PR_AUTOMATION_POLICY §1의 명시 승인 경계를 따른다.

현재 Root의 마지막 저장 항목은 `2026-11-07T10:50:05.179Z`의 T-0530 RESULT(요청 `2942c9e7-d238-4cda-a667-552ad5d21ed3`, item SHA-256 `acd171f598d5a1b8b4e5f1a586fa01a75e2c41b5aebb3ce6afc477f7f2c5fdee`)다. 이후 수용된 통합 증거를 우선하며, 과거 통합 차단을 다시 해결하지 않는다. 현재 공식 IN_PROGRESS/RUNNING·미종료 run은 0건이다. 진행 중인 제품 업무나 새 Root 응답을 임의 생성하지 않았다.

아래는 기존 createRootContinuation의 새 profile/stateKey와 전송·수집 기능을 재사용하기 위한 **정확한 한정 정책 결속 승인안**이다. 구조를 재설계하지 않는다. 신규 메시지 1건의 실제 전송과 보호 상태 기록은 명시 승인 및 독립 검토·정식 가드 통과 전까지 금지한다. 제품 착수 권한은 포함하지 않는다. 운영 재개 요청 자체를 다시 묻는 것이 아니라, 종료된 예외를 재사용하지 않고 필요한 보호 정책 범위만 확정한다.

```json
{
  "version": "VUDA_EXISTING_ROOT_RESUME_V1",
  "status": "PENDING_MANAGED_POLICY_APPROVAL",
  "requestId": "bcbd78b9-970b-4a21-b1e1-cc4c1cfd18c9",
  "principal": "local:kille",
  "root": "01a1720c-2ed2-70f3-abc2-d4b149c0fbee",
  "owner": "independent-review",
  "bindingContract": "ee68e27ef785b1439cb1ce8001f8b6ea5e1edd1eb173d7197fa5f5ebb5252804",
  "baseMain": "0a7fa669edeba5398eeb669ea2a356c9f61e218c",
  "durationHoursFromApproval": 4,
  "maxMessages": 1,
  "resends": 0,
  "childMessages": 0,
  "apiCalls": 0,
  "apiBudgetUsd": 0,
  "stateKey": "rootMasterPlanResume20261107",
  "scope": "READ_ONLY_EXISTING_ROOT_CONTINUATION_AND_ACK_RESULT_COLLECTION",
  "messageSha256": "48abc93b01e09958201569847e6d15df48c0bd19084a92c4c34fc7e84ba0d8c6",
  "managedPolicy": "Fresh exact-request/code/canonical-path allowance after explicit approval, independent security review, regression and formal guard checks; close on completion. Never reactivate previous manifests/grants.",
  "writes": [
    "new scoped VUDA grant only",
    "commands[bcbd78b9-970b-4a21-b1e1-cc4c1cfd18c9] and own atomic-store lock/temporary file only"
  ],
  "forbidden": [
    "product/task execution",
    "VFC/owner/session changes",
    "new tasks or agents",
    "Root/Lead/Child/Claude follow-up messages",
    "DB/Auth/QA/browser/deployment/remote Git",
    "paid API",
    "PC startup or runtime service changes",
    "old grant reactivation"
  ]
}
```

```text
VUDA continuation of the existing Vocaflow Master Plan, not a new project or Agent organization.
Request ID: bcbd78b9-970b-4a21-b1e1-cc4c1cfd18c9. Recipient: existing Root 01a1720c-2ed2-70f3-abc2-d4b149c0fbee / independent-review.
The user has instructed VUDA to continue your existing approved work and preserve your design/acceptance responsibility, the middle-school general-reading R0 goal and current priorities. Reuse existing work, decisions, owners, sessions, workspaces and evidence; do not restart planning.
Accepted baseline main is 0a7fa669edeba5398eeb669ea2a356c9f61e218c; subsequent VUDA handoff-only documentation commits may advance HEAD without changing the product. TASK_QUEUE updated_at=2026-11-07T10:47:43.002Z has no IN_PROGRESS/RUNNING or unended task run. Your last stored RESULT 2942c9e7-d238-4cda-a667-552ad5d21ed3 at 2026-11-07T10:50:05.179Z predates the accepted integration. T-0529/T-0530 and 775ee4f0c/0ea352257/628b2e461 are already accepted and integrated; do not repeat implementation, tests or integration.
Using your latest existing checkpoint and permitted VFC/Git/source evidence, return: (1) the actual current Master Plan work and next step, distinguishing active execution from completed or blocked work, (2) the existing R0 Work Package and its still-unmet learner behavior, or NONE with the single missing official decision, (3) the existing TASK/owner/session/workspace/branch/exact files, prior authority and nonduplication evidence, (4) acceptance, independent review and local-main writer conditions, (5) exactly which next actions already have valid authority and which require user-only approval. Keep independent eligible tasks separable; do not turn READY/PID existence into a claim of actual start.
Reuse the current learning-outcomes FINAL-STATUS/00-ROADMAP and later evidence in temporal order. Do not resurrect superseded drafts, duplicate an already implemented R0 path, or treat isolated QA/AI simulation as actual learner effect. Preserve T-0051 REVIEW/run5/DL-0300 HOLD, all remaining T-0020 Claude-only boundaries and the completed T-0529 carve-out.
This one request authorizes read-only continuation clarification and a response only. Do not create/rebind/resume sessions, create tasks/owners, send Child/Lead/Claude messages, edit product/VFC/Git/policies, run QA/browser/Auth/DB/deployment or paid APIs. A proposed Work Package is not an execution grant. VUDA will independently check your response and use existing authority only; absent authority must stay blocked.
Return JSON ACK {"request_id":"bcbd78b9-970b-4a21-b1e1-cc4c1cfd18c9","lead_uuid":"01a1720c-2ed2-70f3-abc2-d4b149c0fbee","status":"ACK"}, then JSON RESULT with matching IDs, status:"RESULT", summary<=2000 UTF-16 units, facts:[{task_id,status,commit}], unknown:[], evidence_origin, evidence_refs and a concrete resume_plan. Each commit is one SHA or null; references must identify the consulted source, hash and observation time. State UNKNOWN explicitly rather than inventing an active task, implementation gap, permission or new execution evidence.
```

계약 digest(`JSON.stringify`, 위 키 순서): `51915a2c62939c367a1bb0d3dd2ce3e5e3b115c000d49c950b79bdc32bab7630`. 메시지 SHA-256(UTF-8·LF, 마지막 개행 제외): `48abc93b01e09958201569847e6d15df48c0bd19084a92c4c34fc7e84ba0d8c6`. 실제 전송 직전에 신원·정본 변경·권한·원문·시간 한도를 다시 대조한다. 변화가 있으면 기존 허가로 범위를 넓히지 않는다. 기존 위임·VFC·제품·PC 운영 설정은 보존한다.

## 관측 전용 실운영 최종 결과 (2026-11-07)

요청 `83c8526e-1afb-4348-aaa2-980ff1000fe3`의 실제 관측을 완료했다. CHAT_INDEPENDENCE / SINGLE_INSTANCE / NATURAL_EXPIRY / RESTART_RECOVERY / EXPIRED_AUTHORIZATION_BLOCK / STATE_INTEGRITY / SECURITY_GUARD 각각 PASS다. 원문 실측 증거의 SHA-256은 `c3d15f3e742647ccd6e666b296d46a524043e8ce8974c1caccec3881e8098d7a`다. 원문에 남긴 SECURITY_GUARD의 종료 후 검사 대기는 별도 closure 증거로 해소했으며 원문·보호 상태는 다시 수정하지 않았다.

- UTC 13:37:34.077 승인 활성화, 관측 PID 20700은 13:37:35.199 시작 → 13:39:03.948 자연 만료 중단이다. KST 22:37:35.199→22:39:03.948. 승인된 90초 창에 시작 비용이 포함되어 실제 실행기 수명은 **88.749초**다. 전체 정본 대조 3회다.
- 소유 chat PID 21640은 13:37:36.945 종료했고 이후 관측 cycle 2·3이 실제 실행됐다. 중복 PID 18904는 `RUNTIME_ALREADY_RUNNING`으로 종료 1, 기존 runId를 보존했다.
- 새 PID 20552는 13:39:05.620 기존 STOPPED/DELEGATION_EXPIRED 기록을 복구하고 `NO_ACTIVE_DELEGATION`, cycle 0으로 종료했다. 3회 기동 시도 한도를 지켰고 강제 정리는 없었다.
- 신규 패키지만 추가·기록·중단했다. 기존 상태 해시 `4fd59b6ab3568ebe0bf8f1bebff1515edb738170bb2a9f999d8accd4fe2f29e6`는 신규 패키지를 제외한 사후 상태와 일치한다. 전체 state.json은 신규 패키지 기록 때문에 변경됐으며 VFC·Git 정본은 관측 동안 불변, writer.lock 잔존 0이다.
- UTC 13:39:06.031 이번 정책 예외를 비활성화했다. 실제 가드가 동일 명령을 다시 거부하고 DB 승인 티켓 보호도 유지한다. 보안 회귀 133/133, 관련 package·정책 검사 22/22, 설정 검사 13/13을 확인했다. 기존 제품 검증은 재실행하지 않았다.
- Agent 메시지·유료 API·제품 착수·사용자 추가 개입·수동 중계 각각 0이다. 모든 소유 프로세스는 종료됐다. PC 자동 시작·서비스 설치는 없다.

증거는 기존 중앙 `verification/local/runtime-observe--83c8526e-1afb-4348-aaa2-980ff1000fe3.json`과 `runtime-observe-closure--83c8526e-1afb-4348-aaa2-980ff1000fe3.json`에 보존했다. PRODUCT_E2E_PASS는 유지, RUNTIME_VERIFIED는 이번 한정 로컬 관측·정상 재시작 범위 PASS다. 실제 후속 유효 업무가 없어 CONTINUITY_VERIFIED는 미검증이며 SAFE_IDLE로 대기한다. 상시 무인 운영·전원 종료·절전·실제 네트워크 장애 복구는 이번 결과로 수용하지 않는다.

## 90초 관측 전용 실행 승인 기록 (2026-11-07)

사용자는 문서 커밋 `222983f54`의 요청 `83c8526e-1afb-4348-aaa2-980ff1000fe3`와 digest `569866cae3c97134c203591616afe00276c933eb6c2b28a46b1446aa54647ec3`를 승인했다. 메시지 최소 한도 1→0은 읽기 관측 계약 한 곳에만 적용하며 일반 실행 V2 제한은 유지한다. 기존 runtime/CLI/store를 그대로 호출하는 1회 도구 명령을 코드·경로·명령 hash로 감사하고 독립 보안 검토·정식 가드·회귀 검증 후 실행한다. 새 실행 프레임워크·Agent·서버는 만들지 않는다. 승인 전 문서 커밋 시각부터 4시간을 외부 가드의 보수적 종료 한도로 사용하며, 실제 새 관측 위임은 90초만 유효하다. 기존 위임은 수정하지 않는다. 완료 후 이번 예외만 비활성화한다.

## 초기 목표 수용 마무리 — SAFE_IDLE / 관측 실행 승인 대기 (2026-11-07)

제품 E2E와 시점 정합화의 수용 증거를 재사용한다. 기준 `65e7c6cd9`에서 VFC TASK_QUEUE·OWNERSHIP_REGISTRY·DECISION_LOG의 해시가 직전 실제 대조 기록과 같고, 제품·보완·통합 커밋은 계속 main 조상이다. 이번에는 완료 검사를 반복하거나 실행 가능한 업무를 새로 추정하지 않았다. 착수 가능 제품 0건을 **SAFE_IDLE(정당한 정상 대기)**로 해석한다. 기존 VFC 상태·위임·digest를 변경하지 않으며, 같은 Root 질문을 다시 요청하지 않는다. 다음 평가는 실제 정본·공식 결정·실행 권한 변화가 있을 때 수행한다. 실제 후속 업무 자동 인계 성공은 여전히 미검증이다.

기존 `operate --observe`는 별도 프로세스·원자적 저장·재시작 lease·만료 중단·새 전송 차단을 제공한다. 이전 실제 관측/정상 재시작 증거와 330/330 검증을 보존하고 다시 실행하지 않았다. 현재는 승인된 위임이 종료됐고 모든 한정 정책이 비활성이다. 따라서 보호 상태 파일을 열거나 새 운영 프로세스를 시작하지 않았다. PC 자동 시작·서비스·예약 작업도 변경하지 않았다.

필수 승인안은 아래 **관측 1회만**이다. 메시지 위임이나 후속 제품 작업 권한은 요청하지 않는다. 현재 `propose`의 메시지 한도 하한이 1이라 0건 계약을 생성할 수 없으므로, 승인 시 그 기존 조건 한 곳과 해당 회귀 검사만 최소 보완한다. 전송 예약 게이트는 변경하지 않아 0건이면 첫 전송부터 거부한다. 이 제한적 코드 예외와 정확한 실행·상태 경로에 대한 정식 관리형 정책 검토를 같은 승인에 묶는다. 지금은 제안만 고정하며 코드·정책·실제 승인 레코드는 변경하지 않는다.

실행은 기존 public package/runtime/CLI API를 사용한다. 별도 실행 프레임워크·Harness·Agent·서버를 만들지 않는다. 최신 코드·정규 경로·고정 인자와 신규 패키지만 쓰는 범위를 검토하고 필요한 보안 회귀·정식 가드 검증을 통과한 뒤에만 활성화한다. 기존 `.vocaflow`·DB 티켓 보호를 유지하며 이전 위임을 재활성화하지 않는다. 테스트는 소유한 빈 chat 프로세스의 종료, 관측 프로세스 생존, 동시 기동 거부, 자연 만료, 만료 후 새 프로세스 재시작을 한 번에 확인한다. 사용자나 기존 Agent 프로세스는 종료하지 않는다. 정상 무변화 상태의 전체 대조는 90초 동안 예상 3회이며, 실제 변화가 있어도 최대 6회다. 이 한정 검증 후 상주 반복 조회를 남기지 않는다. PC 전원 종료·절전·실제 네트워크 장애는 이번 실측 범위가 아니다.

다음 JSON의 계약 digest는 `569866cae3c97134c203591616afe00276c933eb6c2b28a46b1446aa54647ec3`이며 PENDING이다. `status`는 이 제안의 작성 상태이고 승인이나 실제 권한을 뜻하지 않는다.

```json
{
  "version": "VUDA_BOUNDED_RUNTIME_OBSERVATION_V1",
  "status": "PENDING_NOT_AUTHORIZED",
  "baseImplementation": "65e7c6cd99506a0cf5d60f3017169eeed4e4d0a3",
  "requestId": "83c8526e-1afb-4348-aaa2-980ff1000fe3",
  "packageId": "VUDA-RUNTIME-OBSERVE-20261107-01",
  "principal": "local:kille",
  "taskIds": ["T-0529", "T-0530"],
  "purpose": "Actual chat-independent local observation, controlled normal restart, expiry and duplicate-process refusal; not a product handoff",
  "newAgentMessages": 0,
  "messageQuota": 0,
  "paidApiCalls": 0,
  "apiBudgetUsd": 0,
  "observerSeconds": 90,
  "maximumRuntimeLaunchAttempts": 3,
  "normalRuntimeStarts": 2,
  "concurrentDuplicateAttempt": 1,
  "maximumFullEvaluations": 6,
  "unchangedFullEvaluationsExpected": 3,
  "afterExpiryCycles": 0,
  "scopeOfWrites": ["workPackages[VUDA-RUNTIME-OBSERVE-20261107-01] only", "own atomic-store writer lease and temporary files"],
  "canonicalStateFile": "C:/Users/kille/.vocaflow/vuda/state.json",
  "transport": "DISABLED_NO_AGENT_HISTORY_LOOKUP",
  "sourceCommandIds": [],
  "previousGrants": "IMMUTABLE_NO_REACTIVATION",
  "pcAutostartChanges": false,
  "pcSettingsChanges": false,
  "windowsBackground": "Own observer process only, hidden, no service or scheduled task",
  "accountAndData": "NO_AUTH_DB_OR_ACCOUNT_ACCESS",
  "safeIdle": "No executable work; no repeated Root request; evaluate only on meaningful canon change or bounded proof sampling",
  "proposedCodeException": {
    "file": "scripts/vuda/work-package.mjs",
    "from": "maxMessages < 1 || maxMessages > 20",
    "to": "maxMessages < 0 || maxMessages > 20",
    "beforeSha256": "c14c138b83b477fdb90b6db119b2dd6bf77f7a5413b41f1df78059435a302af3",
    "afterSha256": "35d7505287fa6125951595016b8b9b1783303e9072771c63d7cfc2eb90210e4c",
    "activation": "Only after explicit approval and targeted regression; zero quota still refuses every transmission"
  },
  "managedPolicy": "Fresh exact-command/code/path reviewed allowance for this scope only; protected parent and DB tickets unchanged; disable on completion",
  "prohibited": ["new Root/Lead/Claude messages", "new tasks or owners", "product work", "VFC changes", "paid API", "DB/Auth", "remote Git", "deployment", "PC startup changes", "ticket mutations", "force unlock or session resume"],
  "acceptance": [
    "Product and temporal evidence preserved",
    "Own chat exits while actual observer remains alive",
    "Concurrent duplicate runtime refused without sends",
    "Existing state recovered in a new process",
    "Natural 90s expiry stops; expired restart performs zero observation cycles or new transmission",
    "All unrelated messages/grants/usage and VFC unchanged",
    "Close scope and remain SAFE_IDLE; continuity stays UNVERIFIED until a real eligible next task exists"
  ]
}
```

승인 후에도 PRODUCT_E2E_PASS, 실제 후속 연결 CONTINUITY_VERIFIED, 한정 실제 운영 RUNTIME_VERIFIED를 독립 판정한다. 관측 실행 성공을 제품 후속 인계나 상시 운영·재부팅 복구 성공으로 확대하지 않는다. 이번 준비의 신규 Agent 메시지·유료 호출·사용자 수동 중계·실제 운영 시작은 모두 0건이다.

## 완료 후 시점 정합화와 다음 업무 판정 (2026-11-07)

T-0529/T-0530 제품 Work Package PASS, 기존 독립 수용·VFC COMPLETED·`775ee4f0c`/`0ea352257`/`628b2e461`을 보존했다. 새로운 제품 구현·UI 검증·API 호출·Agent 메시지는 수행하지 않았다.

실제 순서는 Root 응답 독립 대조 `2026-11-07T10:52:08.909Z`(19:52:08 KST, main `880f03fb0`) → main 통합 `11:00:57Z`(20:00:57 KST, `628b2e461`) → 최신 대조다. `MAIN_NOT_INTEGRATED`의 commit은 관측 당시 main이며 TASK 제품 SHA가 아니다. 기존 Core를 보완해 수신 원문 digest에 결속한 당시 정본과 최신 정본을 분리한다. VFC는 Git HEAD가 그대로인 동안에도 진행될 수 있으므로 Git 참조만으로 같은 시점의 충돌을 단정하지 않는다. 시점 불명의 불일치는 UNKNOWN/미검증, 같은 시점의 정본 충돌만 CONTRADICTED로 판정한다.

실제 사례는 `temporal.state=STATE_ADVANCED`이며 최신 T-0529/T-0530은 COMPLETED·main 포함 확인이다. Root 과거 답변 자체는 ANSWERED_UNVERIFIED로 유지하고 QA·제품 수용·실행 권한을 자동 부여하지 않는다. 기존 CONTRADICTED 감사 기록과 원문 digest는 변경하지 않았다. 종료된 보호 상태 파일을 다시 읽거나 쓰지 않고 이전의 정당한 수집 캐시·VFC 전이 이력·Git 불변 객체·기존 리뷰와 통합 증거를 재사용했다. 새 프로세스에서도 저장된 근거로 동일한 시점 판정을 재현했다.

이후 허용된 수집에서는 이전 검증을 이력에 저장하며, 응답 원문이 달라져도 이전 수신문을 보존한다. 같은 내용의 재수집은 이력을 중복 추가하지 않는다. 기존 Core·원자적 store 안에서 보완했으며 종료된 위임이나 보호 예외를 재활성화하지 않는다.

최신 VFC에 새 TASK·계약 변경은 없다. 기존 package의 `observeOnly` 판정을 독립 로컬 진단용 store에서 실행한 결과 착수 가능한 다음 제품 업무는 0건이다. T-0001은 문서 분석, T-0002는 문서 전용이며 기존 인계 재전송 금지다. T-0020은 잔여 Claude 계약과 연결·작업 범위 미확정, T-0051은 계정·데이터·RPC 선행 조건 HOLD, T-0005는 Auth·DB 선행 조건 미해소다. 완료된 제품을 다시 착수하거나 미확인 잔여 범위·owner·권한을 생성하지 않았다.

필요한 공식 결정은 하나로 묶는다. 기존 Root `01a1720c-2ed2-70f3-abc2-d4b149c0fbee`가 완료된 패키지 다음에 수행할 Codex 제품 범위·미충족 수용 조건·기존 owner와 작업 공간·파일 소유권·독립 수용 조건을 확정해야 한다. 이후에만 대상 TASK·세션·기간·필요 메시지 수·재전송 0·API $0을 고정한 최소 운영 위임을 제시한다. 범위가 미확정인 상태에서 V2나 일반 실행 권한을 요청·활성화하지 않는다. 이번에는 Root에 새 메시지를 보내지 않았다.

검증은 VUDA 330/330(시점·이력·재시작 신규 13건 포함), skip 0이다. chat과 분리된 기존 runtime, 만료·철회·지연 응답·중복 방지·정본 변경·네트워크 장애·절전 공백 검증은 OFFLINE/MOCK PASS로 구분한다. 실제 지속 운영은 유효한 위임이 없어 NOT_RUN이며 실행 중인 chat/operate Node 프로세스도 발견하지 못했다. PC 전원 종료 중 실행이나 재부팅 자동 시작을 주장하지 않는다. 보안 정책·VFC·DB/Auth·Git writer를 유지했고 추가 사용자 승인·수동 중계·Agent 전송·유료 API는 모두 0건이다.

최종 [재시작·시점 대조 증거](D:/workspace/Vocaflow-AI-Control/verification/local/reconcile-final--T-0530--ff3aa8b47ba5.json)의 SHA-256은 `6ab2d925b20d9c83a99a9c6d316793bab421b01049b4cec23a6e13373037224d`다. 제품 Work Package와 완료 후 시점 정합화는 PASS다. 다음 업무 판단은 정확한 외부 의존성을 확정했으나 실제 후속 Agent 인계·상시 연속 운영을 포함한 초기 전체 목표는 PARTIAL로 유지한다.

## T-0530 실제 수용·T-0529 로컬 통합 결과 (2026-11-07)

승인된 신규 fixture 보완은 `apps/web/tests/e2e/scriptquiz-evidence.dev.spec.ts`의 기존 환경 객체 4곳에 `NODE_ENV: 'test'`를 추가한 것뿐이다. main의 기존 오류는 TS2741 1곳·TS2345 3곳이며 Next의 `ProcessEnv.NODE_ENV` 필수 선언과 충돌했다. T-0529 제품 변경의 원인이 아니었다. 기존 Root는 DL-0303으로 한정 배정을 기록했고 기존 Child가 T-0530 run 1을 실제 수행했다. 원래 T-0193/T-0195 owner와 계약은 바꾸지 않았다.

- T-0530 보완 커밋: `0ea352257221937c2afc60a8a9b95dc8b0582f18`. Root 독립 APPROVE 후 VFC COMPLETED (`2026-11-07T10:47:43.001Z`). [독립 리뷰](D:/workspace/Vocaflow-AI-Control/verification/reviews/T-0530-0ea352257.root-review.json)의 SHA-256은 `98ce19dde43504e801ec450eb26afb52daa5e38294d5389c42f17ceb4fdd1975`다.
- 로컬 main 통합: `628b2e461479bd54052548937224c83fc7d29439`. 원래 제품 커밋 `775ee4f0c6af832cabb8af08baf84aec2548a2c7`과 보완 커밋 모두 실제 조상임을 확인했다. 원래 T-0529 COMPLETED/run 1·검증 SHA·브랜치·제품 3파일 blob·기존 증거를 보존했다.
- 실제 검사: 보완 SHA의 web/scripts 전체 타입·fixture lint·기존 오프라인 7건 PASS. 중앙 통합 검사도 타입·lint·관련 17건 PASS/0 FAIL/0 SKIP. 통합 main에서 `pnpm --filter web typecheck`(web와 scripts)를 추가 실행해 exit 0을 확인했다. 기존 Chromium 1280/1440 UI 10항목은 원래 실행 증거를 재사용했고, 입력 14개·스크린샷 13개 해시를 대조했다. 새 UI 실행으로 기록하지 않았다.
- VUDA 한정 전달 보완 회귀: 317/317, 보안·정책 138/138, 설정 13/13 PASS. Root 실제 수신·ACK·RESULT를 Request ID와 UUID로 연결했다. 이번 승인 이후 Root 전송 1건, 기존 Child 작업 지시 1건, 재전송 0회, 추가 사용자 지시·승인·수동 복사 전달 0회, 유료 API 0회/$0다.

중앙 `local-integrate --task T-0530`의 **검사는 모두 PASS**했으나 오래된 타 owner의 `local/integration` 보존 조건으로 전체 명령은 exit 1이었다. 원래 실패 기록을 그대로 보존했다. 중앙 코드가 명시한 `main_worktree exact-task` 후속 경로를 독립 검토한 뒤, 현재 main writer가 기존 `localMerge`의 잠금·경로·index·미추적 보호를 사용했다. 잠금 전후 같은 TASK·승인·Root 신원·리뷰·정적 게이트·검사 해시를 다시 대조했다. 기존 integration ref를 이동하거나 게이트를 수정하지 않았다. 첫 병합은 Git 작성자 설정 누락으로 ref/index 변경 없이 중단됐고, 이 작업의 기존 작성자 정보를 임시 로컬 설정한 뒤 복구했다. 두 설정 키는 원래 부재 상태로 복원했다. 최종 [정확 TASK 통합 기록](D:/workspace/Vocaflow-AI-Control/verification/local/integrate-exact-task--T-0530--0ea352257221-completed.json)의 SHA-256은 `2a7796a7b73dedd0d9e1276d9d735d113bab6a9911f86f5078a89d9091fa16eb`다. 해당 시점 main의 독립 미추적 451개 경로를 보존했다.

Root 원문은 통합 **전**의 `INTEGRATION_BLOCKED` 답변이다. 원문 digest `829f9cc4f40254c2e47ef7ae74b8433f941e0a2a0bdcff38890d3e1b9d9ba647`를 유지하며, 이후 writer의 실제 통합을 Root가 보고한 것으로 변경하지 않았다. 통합 후 재시작 수집은 같은 원문을 복구했지만 현재 main과 과거 `MAIN_NOT_INTEGRATED`를 비교해 기존 수집 상태를 `CONTRADICTED`로 남겼다. 이 시간 차이와 일반 수집기의 `productAcceptance=UNVERIFIED`는 보존하며, 별도 통합 증거를 근거로 실제 제품 수용·main 포함만 독립 확인했다. 기록을 VERIFIED로 강제 승격하지 않았다.

한정 요청은 REVOKED로 종료하고 이 요청의 정책도 disabled로 복구했다. 기존 종료된 위임·일반 `.vocaflow`/DB 티켓 보호는 유지한다. T-0051 HOLD와 T-0020 잔여 Claude 조건은 그대로이며 후속 작업 착수 권한은 없다. 이번 제품 구현·보완·독립 수용·로컬 통합 Work Package는 완료했지만, 과거 응답과 후속 writer 결과의 자동 정합화·다음 제품 업무의 연속 자동 실행까지 입증한 것은 아니다. VUDA 초기 전체 목표는 PARTIAL로 남긴다.

## T-0530 한정 실행 승인 기록 (2026-11-07)

사용자가 기준 `92413873c`, 계약 digest `6bbf2a78019e16a2325194b8cfdfcdcc184f81121ab7ce36f92e5abe2638bc13`의 공식 배정·단일 ScriptQuiz 파일 4곳 보완·검증·독립 수용·로컬 통합을 승인했다. 원본 제안의 PENDING은 작성 당시 상태로 해시 보존한다. 사용자 승인 시각의 서버 타임스탬프가 없으므로 승인 전 기준 커밋 시각 `2026-11-07T10:34:43Z`부터 `14:34:43Z`까지 보수적으로 제한한다. 실제 승인 후 4시간보다 일찍 중단하는 한도다.

새 요청 `2942c9e7-d238-4cda-a667-552ad5d21ed3`만 기존 Core에 연결하며 Root 1건·기존 Child 작업 지시 1건·재전송 0회·추가 GPT API $0다. 기존 T-0193의 `r0-learning-journey` 소유권과 T-0195 계약을 보존하고, 이 승인에 따른 단일 fixture 파일의 한정 보완 배정을 Root가 공식 기록한 뒤에만 제품 작업을 진행한다. 권한·경로·작업 공간·writer 충돌이면 중단한다. T-0529 COMPLETED run 1, 원본 검증 SHA와 제품 3파일은 변경하지 않는다.

새 전달·수집 정책은 독립 보안 검토·정확한 코드/정규 경로 pin·보안 회귀·정식 guard 검증 후에만 활성화한다. 종료된 정책·위임은 재활성화하지 않으며 중앙 통합 게이트와 VFC 스키마는 변경하지 않는다.

## T-0529 final integration prerequisite approval (2026-11-07)

PENDING_NOT_AUTHORIZED. No source edits, new task, messages or integration have executed. Only this documentation proposal is written.

Main 647ca7328 reproduces TS2741 at 318:9 and TS2345 at 383:52,384:52,385:49. Next types/global.d.ts:21-22 requires NODE_ENV; four offline test objects omit it. Existing seven offline tests pass. In-memory-only four-site correction gives zero diagnostics for tsconfig.json (3570 files) and tsconfig.scripts.json (57 files). Actual source remains unchanged. Raw source SHA-256: 1d9c9d98865fe3e4fcdf38cacd41a04a4e59bb63463c25e42041cc2a5aa879e6.

T0193 originally owns the file under r0-learning-journey; that owner has no currently demonstrated live producer. The later T0195 fixture additions are security-preflight tests; original T0195 task scope does not grant this VUDA session a general file-edit permission. No active VFC implementation or writer was found. The proposed supplemental allocation uses the already available Root/Child without rewriting those original owners.

A main-only fixture fix cannot unblock the original central command: local-integrate.mjs reads the task branch, and localgate.mjs requires its exact HEAD equal immutable verified_commit 775ee4f0c. There is no completed-task reopening/reverify path that preserves that original acceptance. Therefore one supplemental integration-prerequisite task is proposed instead of changing gates, silently changing VFC JSON, or duplicating the product. Its only new code is the fixture correction; its combined commit retains 775ee4f0c as an ancestor. T0529 COMPLETED/run1 and all original evidence stay untouched.

Exact proposed four-site correction (test objects only):

```diff
 const env: NodeJS.ProcessEnv = {
+  NODE_ENV: 'test',
-getPlaywrightWebServerConfig(offlineArgs, {})
+getPlaywrightWebServerConfig(offlineArgs, { NODE_ENV: 'test' })
-getPlaywrightWebServerConfig(offlineArgs, { PLAYWRIGHT_BASE_URL: 'http://127.0.0.1:3000' })
+getPlaywrightWebServerConfig(offlineArgs, { NODE_ENV: 'test', PLAYWRIGHT_BASE_URL: 'http://127.0.0.1:3000' })
-getPlaywrightWebServerConfig(liveArgs, {})
+getPlaywrightWebServerConfig(liveArgs, { NODE_ENV: 'test' })
```

Official addTask validates this spec against a cloned in-memory state; real VFC canonical files remain unchanged. T-0530 is proposed, not reserved/registered. approval_required=false only denotes no DB/secret/deployment approval kind; it never waives this pending user scope approval.

```json
{
  "task_id": "T-0530",
  "goal_id": "VG-L3-A1-01",
  "title": "T0529 integration prerequisite: offline environment fixture typing",
  "description": "Add NODE_ENV=test to exactly four existing offline environment object sites. Reuse accepted T0529 implementation byte-for-byte and obtain a separately verified combined integration commit. Explicit approval required before registration or execution.",
  "priority": "P0",
  "complexity": "simple",
  "owner_id": "admin-restructure-20261019",
  "worktree": "d:/workspace/vocaflow-admin-restructure-20261019",
  "branch": "fix/t0529-integration-type-fixture-20261107",
  "base_commit": "775ee4f0c6af832cabb8af08baf84aec2548a2c7",
  "allowed_paths": [
    "apps/web/src/components/csat/diagnosis/map/ManagedLearningMap.tsx",
    "apps/web/src/lib/csat/map/management/__tests__/learner-boundary.test.tsx",
    "apps/web/src/components/csat/diagnosis/map/__tests__/managed-learning-map-selection.test.tsx",
    "apps/web/tests/e2e/scriptquiz-evidence.dev.spec.ts"
  ],
  "forbidden_paths": [
    "supabase/**",
    "**/*.sql",
    "**/.env*",
    ".github/**",
    "**/package.json",
    "**/pnpm-lock.yaml",
    "goals/**",
    "agents/**",
    "scripts/**"
  ],
  "db_scope": {
    "mode": "none",
    "targets": []
  },
  "approval_required": false,
  "approval_kinds": [],
  "depends_on": [
    "T-0529"
  ],
  "criterion_claims": [
    {
      "criterion_id": "VG-L3-A1-01-AC1",
      "claim": "partial"
    }
  ],
  "ui_impact": [
    "interaction",
    "navigation",
    "visual"
  ],
  "ui_acceptance": [
    "Read failure is distinguishable from no records in task labels and selected-task details; the existing error notice remains.",
    "An explicit retry is keyboard accessible and preserves selected TASK, map_task/map_av, return URL and current browsing context.",
    "Successful reread shows the returned state without inventing completion or changing established learning judgement.",
    "At PC widths 1280 and 1440 the actual component, retry, focus, error/loading/empty/success states and relevant visual regression meet the existing UI gate; unrun checks are never PASS."
  ],
  "acceptance": [
    "New code diff is only NODE_ENV=test in four existing test environment objects. No production behavior, validator, config, type weakening or live approval changes.",
    "Preserve all three accepted T0529 product-file blobs, its original branch, COMPLETED run1, verified SHA and evidence. No completed TASK reopening or silent owner change.",
    "Actual combined commit passes full web and scripts typecheck, changed-file lint and seven existing T0195 offline cases, with no app/Auth/DB calls.",
    "Reuse existing 17-test/UI evidence honestly only with explicit source/environment equivalence. Keep mandatory UI gates; run the existing isolated component checks at most once only if mandatory reuse is not accepted. Central mandatory related checks remain enabled.",
    "Existing Root independently reviews the narrow fixture diff, actual combined-commit evidence and byte-identical accepted product source before supplemental task completion.",
    "Unchanged central local-integrate --task T-0530 passes and main single-writer integration succeeds. Confirm both original product and combined commits are main ancestors, preserving the old T0529 completion and failed integration artifact.",
    "Preserve T0193/T0195 original ownership and live/security contracts, T0051 HOLD and T0020 remaining Claude scope. Assess next work without creating or executing it."
  ],
  "impact": {
    "kind": "platform",
    "parent_goal_id": "VG-L3-A1-01",
    "acceptance_ids": [
      "VG-L3-A1-01-AC1"
    ],
    "current_gap": "Four ProcessEnv fixture errors reproduce on main. Immutable completed T0529 verified SHA cannot include the prerequisite fix; central integration requires exact branch HEAD equality.",
    "expected_impact": "prerequisite",
    "dependency_type": "prerequisite",
    "unblocks": "T-0529 local Git integration; VG-L3-A1-01-AC1 evidence availability",
    "evidence_required": [
      "main-baseline-diagnostics",
      "four-site-only-fixture-diff",
      "full-combined-typecheck",
      "seven-offline-tests",
      "product-blob-equality",
      "independent-review",
      "central-integration",
      "main-ancestry"
    ],
    "next_dependency": null,
    "out_of_scope": [
      "New product implementation",
      "Live application/Auth/DB/external calls",
      "Central gate or VFC schema changes",
      "Other source files"
    ]
  },
  "duplicate_reason": "Different existing offline fixture defect and separate combined integration SHA. Accepted T0529 implementation is reused unchanged, not reimplemented.",
  "source": "USER-APPROVAL-PACKAGE:d3c6e0ff-a7cb-4ee0-aa50-321d07000767"
}
```

```json
{
  "status": "PENDING_NOT_AUTHORIZED",
  "packageId": "d3c6e0ff-a7cb-4ee0-aa50-321d07000767",
  "requestId": "2942c9e7-d238-4cda-a667-552ad5d21ed3",
  "taskId": "T-0530",
  "taskSpecDigest": "90273bf309b529b8a504477ca7e5d0b358621a8a1b8b50ef191bb46c69c7f1f6",
  "baseMain": "647ca7328446a6bb612fd5c8e6c9ead0797e3878",
  "originalTask": "T-0529",
  "originalProductCommit": "775ee4f0c6af832cabb8af08baf84aec2548a2c7",
  "preserveOriginalCompletion": true,
  "root": {
    "owner": "independent-review",
    "session": "01a1720c-2ed2-70f3-abc2-d4b149c0fbee"
  },
  "producer": {
    "owner": "admin-restructure-20261019",
    "session": "01a1ac50-c61d-7353-95d0-2dcf78a115bf"
  },
  "workspace": "d:/workspace/vocaflow-admin-restructure-20261019",
  "branch": "fix/t0529-integration-type-fixture-20261107",
  "onlyNewSourceFile": "apps/web/tests/e2e/scriptquiz-evidence.dev.spec.ts",
  "sourceSha256": "1d9c9d98865fe3e4fcdf38cacd41a04a4e59bb63463c25e42041cc2a5aa879e6",
  "supplementalAllocation": "Only four offline fixture environment objects; preserve original T0193/T0195 owners and security/live contracts.",
  "limits": {
    "hoursFromExplicitApproval": 4,
    "rootMessages": 1,
    "existingChildInstructions": 1,
    "resends": 0,
    "correctionRounds": 1,
    "gptApiCalls": 0,
    "gptBudgetUsd": 0
  },
  "messageSha256": "38eb08899211ad3f758c7b8652ad7c2c9e1ee4dd6fba906dc9879a71f9fa9c2d",
  "deliveryPolicy": {
    "state": "C:/Users/kille/.vocaflow/vuda/state.json",
    "newScopeOnly": true,
    "conditions": [
      "Independent security review",
      "Exact canonical paths and audited code hashes",
      "Affected security regressions",
      "Formal guard validation"
    ],
    "generalProtectionRelaxation": false,
    "reactivateClosedScopes": false
  },
  "noCentralPolicyOrVfcSchemaChanges": true,
  "excluded": [
    "T0529 product implementation changes",
    "Original completed-state/evidence overwrite",
    "Other source files",
    "New owner/agent/session/worktree",
    "Live application/Auth/DB/external calls",
    "Paid APIs",
    "Remote/deployment",
    "Automatic next TASK"
  ]
}
```

```text
VUDA final T0529 integration prerequisite package d3c6e0ff-a7cb-4ee0-aa50-321d07000767. Request ID 2942c9e7-d238-4cda-a667-552ad5d21ed3. Recipient existing Root 01a1720c-2ed2-70f3-abc2-d4b149c0fbee only. Execute only after explicit approval of the frozen docs/VUDA.md contract and taskSpec digest 90273bf309b529b8a504477ca7e5d0b358621a8a1b8b50ef191bb46c69c7f1f6. No closed grant is reactivated.
Register exact T-0530 only if unused with no equivalent work. Reuse existing admin-restructure-20261019 / 01a1ac50-c61d-7353-95d0-2dcf78a115bf and owned workspace d:/workspace/vocaflow-admin-restructure-20261019. Create only fix/t0529-integration-type-fixture-20261107 from accepted 775ee4f0c6af832cabb8af08baf84aec2548a2c7. Preserve original T0529 branch, COMPLETED/run1/verified SHA/evidence. Record the approved one-off supplemental offline-fixture allocation without changing T0193/T0195 owners or live-run authority. Check exact identity, locks and contracts before edits.
Only add NODE_ENV:'test' to the existing env object at original line318 and three getPlaywrightWebServerConfig argument objects at original lines383-385 of apps/web/tests/e2e/scriptquiz-evidence.dev.spec.ts. All three accepted T0529 product blobs must remain identical. Do not modify playwright.config.ts, Next/Node types, tsconfig, validators, production env, SQL or integration gate code. No any, ts-ignore or exclusions.
Reuse existing evidence honestly with source/environment equality and original-run references, never relabel old execution as new. Keep all mandatory gates. If an existing mandatory UI gate cannot accept reuse, run the same isolated component checks once only. Execute actual combined web/scripts typecheck, changed-file lint and seven T0195 offline cases. No live application, Auth, DB or external calls. Isolated component Chromium is permitted only for a mandatory gate that cannot accept source-equivalent reuse. Existing Root independently reviews actual narrow diff and same-commit evidence, then official T0530 completion and unchanged central local-integrate --task T-0530. Confirm original 775ee4f0c and combined commit in main; link the new integration artifact to old T0529 without overwriting its completion or old failure. Assess next work only.
Limits approval+4h; VUDA-to-Root max1, Root-to-existing-child max1 work instruction, no resend, at most one in-scope correction/recheck round, GPT API0/$0. No new owner/agent/session/worktree, forced resume/rebind, deployment or remote Git. Stop on identity/owner/workspace/lock/contract/hash conflict, ID collision, denied policy, unexpected source/data effects or failed mandatory gate. Return ACK and RESULT with this ID and Root UUID, summary<=2000 UTF-16 units, facts/unknown arrays, evidence_origin/evidence_refs and one SHA per commit field. Include actual task/producer ACK/start, correction, checks, independent verdict, VFC records, central integration and main ancestry or precise blocker.
```

Contract digest (JSON.stringify): `6bbf2a78019e16a2325194b8cfdfcdcc184f81121ab7ce36f92e5abe2638bc13`. Task spec digest: `90273bf309b529b8a504477ca7e5d0b358621a8a1b8b50ef191bb46c69c7f1f6`. Message SHA-256 (LF): `38eb08899211ad3f758c7b8652ad7c2c9e1ee4dd6fba906dc9879a71f9fa9c2d`.

After explicit approval: reviewed new exact delivery scope only; no old exception revival. Existing Root hands the bounded package to the same Child, freezes/independently accepts actual combined commit, uses unchanged central integration and verifies both SHAs in main. Preserve mandatory review/UI/Git gates. A real remaining blocker stops that step; no speculative completion. The prior full E2E remains PARTIAL until actual integration.


## T-0529 승인 실행 기록 (2026-11-07)

### 최종 결과: 구현·독립 수용 PASS / main 통합 BLOCKED

요청 `447230a2-f56b-49ae-8edd-02687e51524e`를 `2026-11-07T09:55:18.467Z`에 기존 Root로 1회 전송했다. queue receipt=`01a1b56f-17df-7d81-88d9-109893333c7c`, 실제 수신/ACK turn=`01a1b56f-38fa-7831-aada-e233baadece0`. 동일 ID의 ACK·RESULT 및 응답 형식 PASS를 자동 수집했다. RESULT 원문 digest=`f1684ef6d304941f7148b663a17bd6661bcb9b3129ef58db375baaad7f9b0445`, 재시작 수집에서도 일치했다. 공식 App Server는 TRANSPORT_CLOSED이며, 회수는 정확한 Codex `0.162.0-alpha.17.2` 읽기 호환성 경로다.

DL-0301에 사용자 승인을 참조한 배정(RECORDED, 사람 TTY 승인 위장 아님)을 기록한 뒤 T-0529를 공식 등록했다. 기존 owner/Child가 지정 브랜치에서 run 1을 `09:59:37.705Z`에 실제 착수했다. 제품 커밋 `775ee4f0c6af832cabb8af08baf84aec2548a2c7`의 변경은 고정된 3파일뿐이다. 조회 실패/지연을 미수행과 구분하고, 명시적 재조회와 중복 요청 차단·선택/검색/펼침/map_task/map_av/복귀 맥락·키보드 초점을 보존한다.

| 단계 | 실제 결과 |
|---|---|
| 변경 전 반례 | 예상 실패 2개로 누락 입증. 필터된 9개는 NOT_RUN이며 PASS로 계산하지 않음 |
| 제품 회귀 | 같은 제품 커밋에서 17 PASS / 0 FAIL / 0 SKIP: 실제 Chromium 컴포넌트 12개 + SSR 5개 |
| 범위 타입·lint | 정확한 3파일/가져온 타입 범위 0 diagnostics, lint 0 errors / 0 warnings |
| PC UI | 1280·1440px 오류/로딩/성공/재실패/빈 기록/빈 목록·키보드·접근성 등 필수 10항목 PASS, 스크린샷 13개 |
| 독립 수용 | 기존 Root가 소스·증거·실제 화면을 검토해 APPROVE. 제작 Child와 다른 세션 |
| 공식 VFC | COMPLETED run 1, verified_commit=`775ee4f0c6af832cabb8af08baf84aec2548a2c7` |
| 중앙 로컬 통합 | BLOCKED. 관련 17개·lint PASS, 전체 typecheck는 범위 밖 `tests/e2e/scriptquiz-evidence.dev.spec.ts`의 필수 `ProcessEnv.NODE_ENV` 누락으로 exit 2. integrated=null |
| main 포함 | 제품 커밋 미포함. VFC 완료와 Git 통합을 구분 |
| 전체 제품 E2E | PARTIAL / INTEGRATION_BLOCKED. 요청 상태 ANSWERED_UNVERIFIED 유지 |

전체 앱/Auth/DB E2E·학습 효과·동일 CSS 조건의 픽셀 golden 비교는 미검증이다. 제품 3파일의 범위 타입 PASS와 중앙 전체 타입 FAIL을 혼동하지 않는다. 주요 원본은 다음과 같다.

- 기존 owner `.agent-logs/t0529-results.json`: SHA-256 `b1aa879775140e459620527c0db85e63364da03b487d7d395b617c645771e645`.
- 중앙 `verification/reviews/T-0529-775ee4f0c.root-review.json`: `3d64f3a2b9300b8760a82ae87f4612dc81cd03af84a22a23a40db6608ea27dfb`.
- 중앙 `verification/local/integrate--T-0529--775ee4f0c6af.json`: `d900d3806aced96f3575797e56dbcc8dc7d9bb86c3225d48bb5f3dfd8a83f4c6`.

VUDA 측에서 등록 증거 4건의 지문, 스크린샷 13개, 원시 로그 8개, 실제 3경로 변경, Root/Child 독립성, VFC 완료 및 main 미포함을 대조했다. 차단 파일의 Git blob은 기준 main·제품 커밋·현재 main 모두 `a9646b69ba9da5c1c0dcc8362f6aba7b40abca8d`로 같다. 변경 전 전체 타입 검사는 다시 실행하지 않아 그 실행 결과는 UNKNOWN이다. 결과는 DL-0302에도 기록됐다. 범위 밖 파일 수정·T-0195 예외·게이트 우회·추가 통합 재시도는 하지 않았다.

이번 통합 승인 이후 사용자 추가 지시 0회·추가 승인 0회·수동 복사/전달 0회, VUDA→Root 1건/상한 2건·재전송 0회·추가 GPT API 0회/$0다. 실제 Codex 사용량·청구액은 별도 UNKNOWN이다. VUDA가 신원/권한 확인, 전달·수신/ACK/RESULT 회수, 실제 착수·제품 증거·독립 수용·통합 실패 구분 및 다음 행동 분류를 수행했다. 다음 행동은 기존 공식 담당자가 **범위 밖 ScriptQuiz E2E 타입 결함을 제한적으로 수정·검증한 뒤 T-0529 공식 통합을 재개**하는 것이다. 이번 승인으로 해당 파일 수정·새 TASK·후속 전송은 수행하지 않았다. T-0051 REVIEW run 5 / DL-0300 HOLD 및 T-0020 잔여 Claude-only 계약과 외부 차단은 유지한다.

회수 후 새 grant는 REVOKED, 새 정책 manifest는 disabled로 종료했다. 기존 위임 digest `f65ade80e6e3b0d0090132d3579345d11613f34eefa77ad5fd96be280e626d25`는 불변이며 미사용 후속 ID는 활성화하지 않았다. 복구용 제품 브랜치·기존 원본 브랜치·미추적 파일을 보존했다. 이 결과 기록의 커밋은 **제품 커밋의 main 통합이 아니다**.

사용자가 `56f9c32c9`의 계약 digest `6ef0177a2b3f6807d2dce2ea4a6a5d8efde0563c529f9453d996de5b417fe70b`에 대해 공식 배정·구현·검증·독립 수용·로컬 통합을 명시 승인했다. 아래 원본 제안의 PENDING 표기는 해시를 보존하기 위한 작성 당시 상태이며, 이 승인 기록과 구분한다. 사용자 승인 시각의 서버 타임스탬프는 제공되지 않았으므로 승인 전 기준 커밋 시각 `2026-11-07T09:45:14Z`를 보수적 기산으로 사용하고 `17:45:14Z`까지 중단한다. 승인 후 8시간을 초과하지 않도록 일찍 종료하는 한도다.

새 초기 요청 `447230a2-f56b-49ae-8edd-02687e51524e`만 기존 Core에 연결한다. 현재 구현은 1회 전송만 허용하며, 승인된 최대 2건을 자동 소진하지 않는다. 과거 위임·정책은 비활성 상태를 유지한다. 독립 보안 검토, 정확한 경로·코드 pin, 보안 회귀 및 정식 guard 검사 전에는 새 정책도 활성화하지 않는다. 사용자 승인을 VFC의 사람 TTY 승인으로 가장하지 않으며, 별도 공식 게이트가 요구되면 해당 단계에서 중단한다.

사전 회귀: VUDA 302/302, 보안·정책 138/138, 설정 13/13 PASS. 이는 전달 안전성의 오프라인 검사이며 실제 제품 구현·UI·수용 PASS가 아니다. 제품 3파일 범위와 T-0051 HOLD·T-0020 잔여 Claude-only 계약은 기존 승인안 그대로다.

## 실제 제품 E2E 착수 — 단일 최종 승인 계약 (2026-11-07)

**PENDING_NOT_AUTHORIZED.** 사용자 지시는 계약 검토·준비이며 실제 제품 실행 승인이 아니다. 패키지 `6777b6a9-e1fb-4a1a-b5bf-477dfd0e8a83`를 한 번의 최종 승인 대상으로 고정한다. 제품 TASK 후보는 **T-0529**다. 현재 `next_seq=529`이고 해당 ID/같은 복구 제목의 작업이 없음을 확인했지만 **예약·등록하지 않았다**. 승인 후 공식 `vfc task add`에서만 생성하며, 이미 사용됐거나 동등 작업이 발견되면 새 ID/중복 TASK를 자동 생성하지 않는다.

### 현재 입증된 실행 준비와 계약 충돌

- 기존 owner=`admin-restructure-20261019`는 Codex 허용, actor=`01a1ac50-c61d-7353-95d0-2dcf78a115bf`, 기존 Root=`01a1720c-2ed2-70f3-abc2-d4b149c0fbee`다. 두 세션을 교체하지 않는다. 해당 owner의 IN_PROGRESS 작업은 없고, 작업 공간은 tracked clean·잠금 없음이다. 새 업무의 실제 ACK/착수는 아직 없다.
- `D:/workspace/vocaflow-admin-restructure-20261019`의 기존 branch=`feat/admin-restructure-20261019`, HEAD=`32c6a3e63d3ed08257f93f4fd660a35d1d76e429`를 보존한다. 기준 main=`427864046ac034b485d507ea172d1320e906d7f8`과 apps/web·packages·lockfile tree가 같고 아래 3파일의 바이트도 일치한다. 승인 후 **기존 공간에서 새 branch `fix/managed-map-read-recovery-20261107`**만 사용한다. 새 worktree·owner·세션을 만들지 않는다. 다른 작업·잠금·미커밋이 있으면 branch 전환을 강행하지 않는다.
- T-0051은 REVIEW run 5 / DL-0300 HOLD로 남긴다. 새 제품 TASK가 T-0051 계약/수용/기존 run을 인수하지 않는다. 새 작업 종료 후 안전한 상태에서 기존 branch로 복귀하며, T-0051 재개와 동시 실행하지 않는다. 기존 VFC는 새 task의 `worktree/branch`를 명시할 수 있어 owner 세션 재결속이나 T-0051의 branch 필드를 바꿀 필요가 없다.
- T-0020은 기존 Claude-only 및 지정 ACK 조건을 유지한다. **DL-0294에서 조건부 승인된 동일 조회 실패 복구 경로만 신규 TASK가 독점 수행하는 추가 공식 배정 결정**이 필요하다. 이 범위는 Claude 쪽 중복 착수 대상에서 제외하고 결과를 재사용하도록 기록한다. T-0020의 다른 제품 목표·agent_kinds·수용 기준·세션은 변경하지 않는다. 이 결정을 받기 전에는 Codex가 해당 경로를 수정하지 않는다.
- 실제 누락은 이미 존재하는 오류 공지의 재구현이 아니다. `readError=true`에서 항목/상세 fallback이 미확인 상태와 구분되지 않고, 선택·복귀 맥락을 유지하는 명시적 재조회가 없다. 기존 정상 상태/선택 복원·변경된 catalog 처리·키보드/URL 테스트는 재사용한다. 아직 코드 수정·새 테스트/브라우저 실행은 하지 않았다.

### 승인 대상 VFC 제품 TASK 명세

아래 명세는 제안 원문이다. `approval_required=false`는 DB/secret/deploy 종류의 별도 승인이 없는 db_scope=none 작업이라는 기존 VFC 필드 의미이며, **이번 신규 배정에 필요한 사용자 승인을 면제하지 않는다**. `duplicate_reason`/`reopen_reason`도 정본 상태나 보호 게이트를 해제하지 않으며, 아래 한정 배정이 승인된 경우의 추적 근거다.

```json
{
  "task_id": "T-0529",
  "goal_id": "VG-L3-A1-01",
  "title": "관리형 학습지도 조회 실패 구분 및 선택 보존 재조회",
  "description": "Fix only the confirmed managed-map read-error presentation and explicit retry while preserving selected TASK and return context. Reuse the existing error notice, normal learning judgement and component browser tests. Package 6777b6a9-e1fb-4a1a-b5bf-477dfd0e8a83 requires explicit user approval before official registration or execution. T-0051 REVIEW and all other T-0020 Claude-only work remain unchanged.",
  "priority": "P0",
  "complexity": "simple",
  "owner_id": "admin-restructure-20261019",
  "worktree": "D:/workspace/vocaflow-admin-restructure-20261019",
  "branch": "fix/managed-map-read-recovery-20261107",
  "base_commit": "427864046ac034b485d507ea172d1320e906d7f8",
  "allowed_paths": [
    "apps/web/src/components/csat/diagnosis/map/ManagedLearningMap.tsx",
    "apps/web/src/lib/csat/map/management/__tests__/learner-boundary.test.tsx",
    "apps/web/src/components/csat/diagnosis/map/__tests__/managed-learning-map-selection.test.tsx"
  ],
  "forbidden_paths": ["supabase/**", "**/*.sql", "**/.env*", ".github/**", "**/package.json", "**/pnpm-lock.yaml", "goals/**", "agents/**", "scripts/**"],
  "db_scope": { "mode": "none", "targets": [] },
  "approval_required": false,
  "approval_kinds": [],
  "depends_on": [],
  "criterion_claims": [{ "criterion_id": "VG-L3-A1-01-AC1", "claim": "partial" }],
  "ui_impact": ["interaction", "navigation", "visual"],
  "ui_acceptance": [
    "Read failure is distinguishable from no records in task labels and selected-task details; the existing error notice remains.",
    "An explicit retry is keyboard accessible and preserves selected TASK, map_task/map_av, return URL and current browsing context.",
    "Successful reread shows the returned state without inventing completion or changing established learning judgement.",
    "At PC widths 1280 and 1440 the actual component, retry, focus, error/loading/empty/success states and relevant visual regression meet the existing UI gate; unrun checks are never PASS."
  ],
  "acceptance": [
    "Demonstrate the missing retry or misleading fallback before the fix using the existing real-component test path; distinguish source findings from rendered evidence.",
    "On readError, all affected task and detail status labels express unknown/unavailable rather than no attempt; normal and empty-record states remain distinct.",
    "Explicit retry preserves selected TASK and return/query context, avoids duplicate pending retries and supports success, continued failure and keyboard focus without data mutation.",
    "Reuse and extend only the two named test files; affected unit, TypeScript and lint checks pass with zero in-scope failures or skips.",
    "Mount the actual component in existing isolated Chromium tests at 1280/1440 with fixture props and transport/analytics doubles; no app Auth, DB, deployment or external data calls.",
    "An existing independent Root session reviews actual source/diff and same-run same-commit evidence, then uses official VFC acceptance and local-integrate only after every mandatory gate passes.",
    "Preserve T-0051 HOLD/REVIEW, T-0020 remaining Claude scope, existing history and single-writer locks; report real product commit/main inclusion and assess next work without automatically creating it."
  ],
  "impact": {
    "kind": "platform",
    "parent_goal_id": "VG-L3-A1-01",
    "acceptance_ids": ["VG-L3-A1-01-AC1"],
    "current_gap": "ManagedLearningMap has a read-error notice but empty error states still use not-yet-checked labels and no explicit selected-context-preserving retry exists.",
    "expected_impact": "advances",
    "evidence_required": ["before-fix-counterexample", "affected-unit-type-lint", "actual-component-Chromium-PC", "independent-Root-review", "official-VFC-completion", "local-main-inclusion"],
    "next_dependency": null,
    "out_of_scope": ["Full T-0020 v9 acceptance", "T-0051 acceptance or Auth remediation", "Learning effect claims", "DB/Auth/rights/deployment changes", "New VUDA infrastructure"],
    "dependency_type": "direct"
  },
  "duplicate_reason": "Only after explicit package approval, allocate this narrow recovery scope exclusively to the existing Codex owner and exclude duplicate Claude recovery work under DL-0294; preserve all other T-0020 ownership and gates.",
  "reopen_reason": "Preserve completed selection/return behaviour and evidence; address only the source-confirmed read-error fallback and absent retry not covered by the prior completed scope.",
  "source": "USER-APPROVAL-PACKAGE:6777b6a9-e1fb-4a1a-b5bf-477dfd0e8a83"
}
```

### 승인 후 연속 실행·통신·기록 한도

이 패키지는 위 신규 TASK 1건의 공식 배정과 해당 3파일에 대한 기존 owner의 한정 실행 권한, 겹치는 DL-0294 복구 범위의 추가 배정 결정을 함께 승인받는다. 기존 owner의 일반 역할·다른 경로·T-0020 Claude-only를 바꾸는 위임은 아니다. 실제 상태 등록은 공식 VFC 명령/트랜잭션만 사용하며 원본 JSON을 직접 수정하거나 사용자 APPROVED 결정·실행 ACK를 모델이 만들어 넣지 않는다.

- 승인 확인부터 **최대 8시간**, VUDA→기존 Root 메시지 최대 **2건**(최초 통합 실행, 필요한 경우 같은 TASK의 증거 보완/재작업 1건), 각 Request ID 재전송 **0회**다. Root→지정된 기존 child 작업 지시는 최초 1회와 객관적 범위 내 재작업 1회까지다. 상태/결과 대기는 전송·TASK 생성으로 세지 않으며 무제한 재시도하지 않는다. 새 GPT API 호출/예산은 **0회/$0**다.
- 최초 Request ID=`447230a2-f56b-49ae-8edd-02687e51524e`, 조건부 후속 ID=`85418543-02cf-4082-b681-462c3fa5c56d`다. 첫 RESULT의 실제 실패/증거 누락이 같은 TASK 범위 안에서 확인된 경우에만 후속을 사용한다. 이미 완료된 업무나 불확실한 전송은 재전송하지 않는다.
- 기존 Root가 정상 지원되는 기존 child 후속 지시로 actor를 재사용한다. `codex resume`, 새 세션/Agent/Lead 생성, 임의 owner 재결속은 하지 않는다. actor가 응답하지 않거나 다른 owner/작업/잠금과 충돌하면 해당 실행을 중단한다. 새 제품 ACK·착수·run/증거·수용·통합을 각각 확인한다.
- 제품 변경은 위 3파일뿐이다. 기존 VFC run/리뷰/증거 및 ignored 산출물에 기록하고, 단일 writer의 기존 통합 기록/CHANGELOG 한 줄과 `docs/VUDA.md`의 결과 기록은 제품 범위와 별도로 유지한다. 다른 제품 문서·라우트·RPC·의존성을 변경하지 않는다.
- VUDA의 새 패키지 기록·전달·수집은 기존 Core와 정규 `C:/Users/kille/.vocaflow/vuda/state.json`만 재사용한다. 정확한 신규 요청/단계만 허용하는 최소 계약/정책 보완이 필요하면 **독립 보안 검토·코드 해시/정규 경로 검사·영향 보안 회귀·정식 guard 검증 후에만** 적용하도록 함께 승인받는다. 종료된 네 위임/정책·V2를 재활성화하지 않으며 일반 `.vocaflow`·DB 티켓 보호는 유지한다.
- 실제 제품 검증은 db_scope=none의 단위/통합 및 기존 격리 Chromium 컴포넌트 경로에 한정한다. 1280/1440 PC·키보드/초점·실패/빈 기록/재시도/성공·선택/복귀를 검증한다. 실 Auth·DB·전체 앱 로그인 E2E·외부 호출이 필요하면 해당 부분은 UNKNOWN/BLOCKED이며 별도 승인 없이 실행하지 않는다. 더 좁은 gate로 바꾸거나 테스트 doubles를 실환경 PASS로 기록하지 않는다.
- 제작은 기존 child, 독립 수용은 기존 Root의 실제 별도 세션이다. Root는 제품을 직접 수정한 뒤 자기 수용하지 않는다. 기존 mandatory gate에 추가 역할/검증이 실제 요구되면 임의 해제하지 않는다. 정상 완료는 `REVIEW → 독립 수용 → COMPLETED → 중앙 local-integrate → main 단일 writer 통합` 순서이며 T-0195 단계 통합 예외를 전용하지 않는다.
- 범위 내 확인된 비보안 결함의 수정·재검증은 동일 TASK에서 최대 1회 연속 수행한다. 세 파일 밖 변경, 승인 확대, 신원/계약 변경, 취소/만료 또는 예상 밖 쓰기 필요 시 중단한다. 실제 통합이 확인되면 다음 독립 업무를 판단해 보고하며 새 TASK/전송/제품 실행을 자동 파생하지 않는다.

### 사전 검증과 현재 상태

현재 신규 TASK/공식 결정/branch/owner 변경·Agent 메시지·제품 수정·테스트/브라우저·GPT·Auth/DB 실행은 **0**이다. 기존 VUDA 287/287·보안 138/138·설정 13/13 증거를 재사용하며 이를 제품 검증으로 승격하지 않는다. 계약 정적 검사와 공식 addTask의 복제 상태 메모리 검증만 수행해 등록 적합성을 확인한다. 이것은 실제 VFC 등록/작업 시작이 아니다. 승인 전에는 이 절의 어느 실행 단계도 활성화하지 않는다.

공식 `addTask`를 복제 상태에서 검사한 결과, 위 명세는 3파일·db_scope=none·READY 후보로 적합했고 실제 정본 세 파일은 불변이었다. UI 영향의 합집합은 기존 10검사를 모두 요구한다. 이 요건을 사후 축소하지 않는다. 실제 등록·테스트 PASS가 아니라 **MEMORY_ONLY_MOCK** 판정이다. VFC 작업 명세 digest(JSON.stringify): `bbbfe7604e804b7754322113639375a3f3c9316db59d8cdeb9df9cf77813739f`.

### 통합 위임 계약과 고정 Root 요청

```json
{
  "status": "PENDING_NOT_AUTHORIZED",
  "packageId": "6777b6a9-e1fb-4a1a-b5bf-477dfd0e8a83",
  "taskId": "T-0529",
  "taskSpecDigest": "bbbfe7604e804b7754322113639375a3f3c9316db59d8cdeb9df9cf77813739f",
  "baseMain": "427864046ac034b485d507ea172d1320e906d7f8",
  "root": {
    "owner": "independent-review",
    "session": "01a1720c-2ed2-70f3-abc2-d4b149c0fbee"
  },
  "producer": {
    "owner": "admin-restructure-20261019",
    "session": "01a1ac50-c61d-7353-95d0-2dcf78a115bf"
  },
  "workspace": "D:/workspace/vocaflow-admin-restructure-20261019",
  "branch": "fix/managed-map-read-recovery-20261107",
  "exclusiveRecoveryScope": "Allocate only the taskSpec's three-file read-failure recovery to the existing Codex actor; exclude duplicate recovery under DL-0294 while preserving the remaining T-0020 Claude-only contract and T-0051 REVIEW/HOLD.",
  "authority": [
    "One official product TASK registration",
    "Exact task-local Codex assignment",
    "Existing actor handoff and scoped implementation",
    "Existing isolated component/unit/type/lint verification",
    "One in-scope correction and targeted rerun",
    "Independent existing Root acceptance",
    "Official VFC completion and single-writer local integration",
    "VUDA collection and independent comparison",
    "Next-work assessment only"
  ],
  "limits": {
    "hoursFromExplicitApproval": 8,
    "rootMessages": 2,
    "existingChildInstructions": 2,
    "resendsPerRequest": 0,
    "reworkRounds": 1,
    "gptApiCalls": 0,
    "gptBudgetUsd": 0
  },
  "initialRootRequest": "447230a2-f56b-49ae-8edd-02687e51524e",
  "conditionalRootRequest": "85418543-02cf-4082-b681-462c3fa5c56d",
  "deliveryPolicy": {
    "state": "C:/Users/kille/.vocaflow/vuda/state.json",
    "newScopeOnly": true,
    "conditions": [
      "Independent security review",
      "Exact canonical paths and code hashes",
      "Affected security regressions",
      "Official guard validation"
    ],
    "generalProtectionRelaxation": false,
    "reactivateClosedScopes": false
  },
  "recording": [
    "Official VFC run/review/evidence records",
    "Existing ignored product artifacts",
    "Existing single-writer integration record and one CHANGELOG line",
    "VUDA canonical request state and docs/VUDA.md result"
  ],
  "excluded": [
    "Other product files",
    "T-0051 acceptance",
    "Remaining T-0020 Claude scope",
    "New owner/agent/session/worktree",
    "Forced resume/rebinding",
    "Live Auth/DB",
    "Rights/security/deployment/remote changes",
    "Paid GPT API",
    "Automatic follow-on TASK creation or execution",
    "T-0195-only stage integration exception"
  ],
  "stopOn": [
    "No explicit approval or revoked/expired approval",
    "Task ID taken or equivalent task exists",
    "Actor/workspace/lock/contract conflict",
    "Unexpected out-of-scope code or data effects",
    "Missing mandatory independent review or evidence",
    "Denied or unverified delivery policy",
    "Ambiguous send outcome"
  ],
  "acceptanceBoundary": "Only actual scoped implementation, evidence, independent Root acceptance, VFC completion and local main inclusion can pass this product package; no full-app Auth/DB E2E, learning-effect, full v9 or general VUDA-autonomy claim.",
  "initialMessageSha256": "1704f3ccd21373c22a54deff45ea27bd78793570e91c6c60bfaea82eab835fcb",
  "conditionalMessageSha256": "69597a2c709bc098eb81779a421db58e75885652bdd4acc224a525dd6b739efb"
}
```

최초 Root 원문(승인 전 전송 금지):

```text
VUDA scoped product implementation package 6777b6a9-e1fb-4a1a-b5bf-477dfd0e8a83. Request ID 447230a2-f56b-49ae-8edd-02687e51524e. Recipient: existing Root 01a1720c-2ed2-70f3-abc2-d4b149c0fbee. Act only after explicit approval of this package in docs/VUDA.md, including taskSpec digest bbbfe7604e804b7754322113639375a3f3c9316db59d8cdeb9df9cf77813739f and narrow DL-0294 recovery-scope allocation. This is not an extension of any closed VUDA grant.
Register only proposed T-0529 through official VFC if that ID is unused and no equivalent work exists. Retain owner admin-restructure-20261019 and existing child 01a1ac50-c61d-7353-95d0-2dcf78a115bf. Reuse its clean owned workspace and create only fix/managed-map-read-recovery-20261107; preserve the original T-0051 branch, run5 REVIEW and DL-0300 HOLD. Do not replace or rebind actors. The exact taskSpec permits only ManagedLearningMap.tsx and the two named existing tests. Preserve all other T-0020 Claude-only work; record the approved narrow nonduplication allocation through official procedures, never by silently editing existing contracts.
Use the existing child for implementation, not a new worker. First prove the missing explicit retry/misleading read-error fallback with existing tests, then implement only error/no-record distinction and explicit retry preserving selected TASK and return context. Reuse normal judgement, existing error notice, selection and catalog-change behaviour. Run affected unit/type/lint and actual-component Chromium checks at 1280/1440 using the existing isolated fixture/transport path. No live Auth/DB, app login, external calls, dependency changes or new Harness. Record all mandatory UI checks honestly; no unrun check is PASS. One scoped correction/rerun is permitted.
Independently review actual source and same-run same-commit evidence as the existing Root. Do not produce code and accept it yourself. Complete the official VFC task only after its required gates; use central local-integrate and the existing main single writer. Do not use the T-0195-only stage exception. Collect actual actor ACK/start, product commit, verification, acceptance and main inclusion separately. Then assess next independent work without creating or executing it. Stop on expired/revoked approval, conflicting work/locks, out-of-scope changes, unavailable existing actor, missing evidence or unapproved data/security requirements. Limits: approval+8h, VUDA-to-Root max2 messages, Root-to-existing-child max2 work instructions, no resend, no paid GPT API. No other TASK or agent work.
Return ACK and final RESULT with this Request ID and Root UUID. Preserve the existing wire contract: summary<=2000 UTF-16 units, facts/unknown arrays, evidence_origin/evidence_refs, one SHA per commit field. Include actual TASK/run/actor acknowledgement, exact changed paths, negative and passing checks, independent verdict, VFC state, product commit/main inclusion, preserved T-0051/T-0020 boundaries and next-work assessment. Distinguish proposals, execution and independent acceptance. If blocked, return the exact cause and the existing evidence; do not invent completion.
```

조건부 후속 Root 원문(같은 TASK의 실제 실패/증거 누락이 확인된 경우에만):

```text
VUDA bounded follow-up for approved product package 6777b6a9-e1fb-4a1a-b5bf-477dfd0e8a83. Request ID 85418543-02cf-4082-b681-462c3fa5c56d. Recipient existing Root 01a1720c-2ed2-70f3-abc2-d4b149c0fbee. Use only if initial request 447230a2-f56b-49ae-8edd-02687e51524e has an actual ACK/RESULT and VUDA independently confirms a failed in-scope check or missing completion evidence for T-0529. This is a second bounded instruction, never a resend, a new task or extended authority.
Reuse the same existing actor, exact three-file scope, worktree and branch. Within the original approval deadline and single remaining correction/rerun allowance, address only the objectively recorded defect or collect the missing actual evidence. Preserve all mandatory review/UI/VFC/Git gates. Do not change contracts, add actors, access Auth/DB, call paid APIs, contact T-0002/Claude, reactivate closed grants or execute next work. If the defect needs broader authority, preserve the partial result and stop. Return ACK/RESULT with this ID, Root UUID and the same wire format, including evidence and actual independent acceptance/main inclusion or the precise blocker.
```

?? ?? digest(`JSON.stringify`): `6ef0177a2b3f6807d2dce2ea4a6a5d8efde0563c529f9453d996de5b417fe70b`. ?? ?? SHA-256(LF, ???? ??): `1704f3ccd21373c22a54deff45ea27bd78793570e91c6c60bfaea82eab835fcb`. ??? ?? ?? SHA-256(?? ??): `69597a2c709bc098eb81779a421db58e75885652bdd4acc224a525dd6b739efb`. ? ??? ?? ??? ????? ?? ??? ??? ???.

## Root 단일 결정 통합 결과 — NONE / 최소 제품 배정안 확정 (2026-11-07)

승인 요청 `9dc67bd6-6307-4952-a7c9-7acee9798f2b`를 기존 Root `01a1720c-2ed2-70f3-abc2-d4b149c0fbee`에 **정확히 1회** 전달했다. 전송 시각은 `2026-11-07T08:57:36.692Z`(17:57:36.692 KST), 공식 queue receipt=`01a1b53a-4512-7f51-83e1-d113dd27356e`, 실제 turn=`01a1b53a-4643-7a62-83c8-df2e977dd23c`다. 동일 Request ID/Root UUID의 실제 수신·ACK·RESULT를 자동 수집했고, 새 CLI 프로세스의 재수집에서도 동일 RESULT와 digest가 보존됨을 확인했다. 재전송 0, 사용자 추가 지시/승인 0, 수동 복사·전달 0이다. 이번 패키지의 최초 사용자 승인은 1건으로 집계한다.

- **전달·ACK·RESULT·응답 형식: PASS.** Root의 최종 공식 판단은 `decision=NONE`이다. 현재 권한으로 착수 가능한 기존 Codex 제품 TASK가 없다고 확인했다. 실제 제품 착수·수정·테스트·통합은 이번 요청에서 0이다.
- **정본 대조:** T-0051 REVIEW run 5 / DL-0300 HOLD, T-0020 READY·Claude-only, READY 5건의 범위가 일치했다. 원본 VFC 세 파일 SHA도 앞 절의 지문과 전부 일치했다. Root가 제시한 source SHA·작업 공간·branch/HEAD·tracked clean·잠금 부재를 직접 대조했다. 이는 현재 source/계약 판정이며 제품 검증이나 새 업무 인수 증거가 아니다.
- **보존:** 실제 RESULT 원문 digest=`3eebdc26ae1f25ef4165fe02bb63b224c8e50c45a0e5f4d2654c74b913f5148e`. 기존 Core는 상태를 **ANSWERED_UNVERIFIED**, productAcceptance=UNVERIFIED로 유지했다. 사실의 VFC/Git 일치와 새 제품 실행·QA·최종 수용은 구분한다. Root가 보고한 기존 child completed 상태도 새 요청의 ACK/착수로 해석하지 않는다.
- **연결 범위:** 실제 수집은 검증된 `0.162.0-alpha.17.2` 로컬 Codex 저장소 조회다. 공식 API는 여전히 `UNAVAILABLE/TRANSPORT_CLOSED`다. 이를 실시간 App Server 연결 PASS로 바꾸지 않는다.
- **권한 종료:** 수집·독립 대조 후 새 grant를 REVOKED 처리했고, `2026-11-07T09:06:14.025Z`에 새 manifest도 disabled로 닫았다. 정식 guard는 활성 시 정확한 4명령 ALLOW·변형 4건 BLOCK, 종료 후 정확한 4명령도 모두 BLOCK했다. 과거 세 manifest는 계속 disabled이며 기존 위임 digest=`f65ade80e6e3b0d0090132d3579345d11613f34eefa77ad5fd96be280e626d25`도 전송 전후 동일하다. 보호 파일을 다른 경로로 옮기지 않았다.

### Root가 확정한 최소 제안 — PROPOSED_NOT_GRANTED

**제품 문제:** 관리형 학습지도에서 수행 조회가 실패하면 `managedLearnerState`는 `{states:{},readError:true}`를 반환한다. 현재 `ManagedLearningMap`에는 이미 오류 공지가 있다. 그러나 항목/상세의 fallback은 여전히 `아직 확인하지 않았어요`이며 명시적 재조회 조작이 없다. 따라서 “오류 표시가 전혀 없음”으로 과장하지 않고, **조회 불확실성의 항목별 구분과 선택/복귀 맥락을 유지한 명시적 재조회 부족**을 source 수준 미충족으로 판정한다. 실제 화면 반례 재현·수정 후 검증은 이번 승인에 없어 NOT_RUN이다. `MapScreen`의 관리형 분기에서 이 실제 컴포넌트를 사용함도 확인했다.

| 항목 | Root 제안 및 독립 확인 |
|---|---|
| 목표 | VG-L3-A1-01. 조회 실패를 기록 없음/미수행과 구분하고, 현재 선택 TASK·복귀 맥락을 보존해 재조회한다. |
| 등록 | **단일 신규 Codex 제품 TASK 배정이 필요한 제안**이다. 기존 적격 TASK가 없어 Root가 최소 예외로 제안했다. 현재는 task_id=null이며 사용자 승인·공식 VFC 부여 전에는 생성하지 않는다. |
| 기존 실행자 | owner=`admin-restructure-20261019`, actor=`01a1ac50-c61d-7353-95d0-2dcf78a115bf`, 공용 IDE host PID2376. 기존 등록/계보는 유효하며 이 owner의 IN_PROGRESS task는 0이다. Root는 기존 child의 completed를 보고했다. **신규 제품 업무 수락·착수는 아직 없음**. |
| 재사용 공간 | `D:/workspace/vocaflow-admin-restructure-20261019`, 현 branch=`feat/admin-restructure-20261019`, HEAD=`32c6a3e63d3ed08257f93f4fd660a35d1d76e429`, tracked clean·잠금 없음. 승인 후 별도 제품 branch를 사용하고 T-0051 branch/커밋/REVIEW 기록을 보존한다. 현재 branch 전환은 하지 않았다. |
| 허용 제안 파일 | `apps/web/src/components/csat/diagnosis/map/ManagedLearningMap.tsx`; `apps/web/src/lib/csat/map/management/__tests__/learner-boundary.test.tsx`; `apps/web/src/components/csat/diagnosis/map/__tests__/managed-learning-map-selection.test.tsx`. 아직 기존 owner 계약에 추가하지 않았다. |
| 중복·권한 정합화 | 이 최소 복구 경로만 DL-0294의 기존 Claude 조건과 중복되지 않게 명시 배정해야 한다. T-0020 나머지 목표·Claude 소유권·기존 지정 ACK 조건은 유지한다. 신규 TASK나 Codex 허용을 현재 VUDA가 추론하지 않는다. |
| 완료 조건 | 실패/빈 기록 구분, 명시적 재조회와 선택·복귀 맥락 유지, 정상 학습 판정 보존, 기존 단위/컴포넌트 Chromium 검증에서 변경 전 반례·수정 후 증거, 실제 제작과 독립된 Root 수용, 정식 VFC gate 충족 후 단일 writer 로컬 통합. |
| 검증 경계 | 기존 실제 컴포넌트 Chromium 테스트는 Link/analytics만 격리하고 앱 서버·Auth·DB를 사용하지 않는 경로를 갖는다. 이는 전체 앱 로그인/DB E2E 또는 학습 효과를 증명하지 않는다. 새 TASK 수용으로 T-0020 전체 v9 완료를 주장하지 않는다. |
| 통합 경계 | 일반 등록 TASK는 COMPLETED 및 실제 독립 수용/검증 SHA가 필요하다. `localgate.mjs`의 T-0195 전용 단계 통합을 재사용하지 않는다. |
| 후속 업무 | 실제 통합 결과와 남은 요구를 확인해 다음 독립 업무를 판단한다. 신규 후속 TASK를 미리 파생하지 않는다. |

현재 기존 권한으로 가능한 행동은 이 제안과 근거 보존·로컬 계약 대조·종합 보고까지다. **다음 필수 공식 결정은 위 세 파일의 복구만 신규 Codex 제품 TASK로 분리하고 기존 actor/owner에 배정하도록 승인하는 것**이다. 이 결정에는 겹치는 Claude 경로의 정확한 범위 정합화, 기존 T-0051을 보존하는 branch 사용, 실제 제작·격리 컴포넌트 검증·Root 독립 수용·VFC 완료·단일 writer 통합과 그 범위에 한정된 새 전달/수집 권한을 한 번에 명시해야 한다. 이번 Root 결정 요청 승인은 제품 실행·owner 계약 변경·새 TASK 생성·후속 메시지 권한을 포함하지 않는다.

추가 유료 GPT API·다른 Agent 연락·실 Auth/DB·제품 배포는 모두 0이다. Codex 기존 세션의 모델 사용량/청구액은 별도 실측하지 않아 UNKNOWN이며 GPT API 0회를 전체 모델 비용 $0으로 바꾸지 않는다. 기존 Terra ACTION_QUALITY UNKNOWN/ADVICE_UNVERIFIED, T-0051 HOLD는 유지한다. 이번 요청의 **공식 결정 회수·정본 대조는 완료**했지만 **초기 실제 제품 개발 E2E는 아직 BLOCKED**다.

## Root 단일 결정 요청 — 새 승인 적용 (2026-11-07)

사용자는 기준 `aa6e67273`의 요청 `9dc67bd6-6307-4952-a7c9-7acee9798f2b`와 정확한 정규 VUDA 경로의 한정 정책 보완을 새로 명시 승인했다. 승인 확인 시각을 `2026-11-07T08:49:20Z`, 고정 만료를 `2026-11-07T12:49:20Z`로 기록한다. Root 1건·재전송 0·다른 Agent 메시지 0·GPT 0·제품 착수 0·Auth/DB 0 범위다. 아래 고정 제안 JSON의 PENDING 표기는 당시 원문으로 보존하며, 이 승인으로 과거 위임을 부활시키지 않는다.

기존 `createRootContinuation`·Codex 전달/수집·원자적 store를 재사용한다. 새 `root-decision` 진입점은 승인된 고정 Request ID만 연결하고, 새 manifest는 정확한 Node/기존 CLI·모듈·Root 프로세스/코드 해시와 정규 state 경로를 검사한다. 일반 `.vocaflow`·DB 티켓 보호, 종료된 세 manifest, V2 보류는 유지한다. 해당 Request ID/새 grant를 제외한 지시·승인·usage·다른 상태가 바뀌면 트랜잭션을 거부한다. 이 경로는 새 관리 시스템이나 제품 실행 위임이 아니다.

독립 보안 검토 `/root/dl0294_security_review`는 수집 시 binding 변경 누락 1건을 지적했고, 고정 binding·저장 command/grant·원문·시점·현재 TASK 계약을 기존 observe 전후에 대조해 해소했다. 최종 verdict=pass, 검토된 `root-decision.mjs` SHA-256=`f9e4f2cb5fb74158e6554cfd5843710618605ed18a2d0124cab14f9537518891`다. VUDA **287/287**(새 요청 15건 포함), 보안·정책 **138/138**, 설정 **13/13 PASS**를 확보했으며 실제 정식 guard 검증과 전송 직전 정본/신원/해시 재확인이 남아 있다. 이 검사 결과는 실제 Root ACK/RESULT 또는 제품 E2E 성공이 아니다.

## 초기 제품 E2E — T-0051 분리 및 Root 단일 결정 패키지 (2026-11-07)

기준 `74cc840a4f5b09bb6fa0ea91403a9a65b68fcf32` 이후 제품 코드·VFC 변경은 확인되지 않았다. VFC `updated_at=2026-11-07T08:16:13.759Z`, READY는 **5건**이다. 이전 6건에서 T-0051이 REVIEW로 이동한 차이를 반영했으며 전체 차단 목록을 다시 조사하지 않았다. T-0051의 계정/RPC 조사는 동결하고 DL-0300 HOLD·REVIEW run 5·UI 10항목 NOT_RUN을 별도 외부 의존성으로 보존한다.

현재 READY 중 즉시 개발 가능한 **Codex 제품 업무는 0건**이다. 이는 제품 요구가 없다는 결론이 아니라 현재 공식 실행 계약에서 적격한 업무가 아직 확정되지 않았다는 뜻이다.

| READY | 정본으로 확인한 E2E 부적격 사유 |
|---|---|
| T-0001·T-0002 | 허용 산출물이 분석 문서이고 apps/packages 수정은 금지된다. 서류 납품을 새 제품 개발로 계산하지 않는다. T-0002 기존 인계도 반복하지 않는다. |
| T-0003 | secret/deploy 승인이 없고 지정 작업 공간도 없다. 배포/보안 승인을 일반 운영 위임에 섞지 않는다. |
| T-0020 | 공식 agent_kinds는 Claude 전용이고 DL-0294의 정확한 기존 Claude ACK 조건이 남아 있다. Codex로 대체하지 않는다. |
| T-0146 | 공식 owner의 허용 agent_kinds에 Codex가 없고 DBwrite approval=null, 지정 작업 공간도 확인되지 않는다. 판단 공개 코드는 이미 main에 존재하므로 새 구현 필요성도 별도로 입증해야 한다. |

오래된 FAILED를 새 제품 후보로 오인하지 않도록 정본 이력만 확인했다. T-0024는 사용자 원복 요청으로 취소된 작업이며, T-0064는 테스트 전용 좁은 계약이 원수용 범위를 덮지 못해 대체된 작업이다. 둘을 재개하거나 기존 owner를 인수하지 않는다. REVIEW의 기존 설계·독립 수용 기록을 새 제품 구현으로 계산하지 않는다.

기존 `createBinding.inspect` + `verifyIdeIdentity`를 **VUDA state 읽기/쓰기를 차단하는 store stub**으로 실행해 Root 등록·실제 프로세스 생성 시각·Codex 로컬 스키마/버전·프로젝트·기존 자식 계보가 일치하는 것을 확인했다. owner=`independent-review`, Root=`01a1720c-2ed2-70f3-abc2-d4b149c0fbee`, PID=2376, 생성 시각=`/Date(1793875254059)/`, CODEX_HOME=`D:/cx`, profile=`0.162.0-alpha.17.2`, binding contract=`ee68e27ef785b1439cb1ce8001f8b6ea5e1edd1eb173d7197fa5f5ebb5252804`다. 이는 읽기 전용 신원 검사 PASS이며 새 메시지 권한·현재 응답·업무 수락을 뜻하지 않는다. 종료된 VUDA grants/manifest는 활성화하지 않았다.

### 하나의 공식 결정 요청 — PENDING_NOT_AUTHORIZED

무엇을 개발할지 미확정인 상태에서 포괄 제품 실행·owner 변경·유료 GPT 예산을 먼저 요청하지 않는다. 아래 **Root 결정 요청 1건**에 한해 새 전송·응답 수집·정본 대조·종합 보고 승인을 요청한다. 제품 실행 승인이 아니며 기존 V2와도 독립이다. 사용자 승인 후에도 기존 경로가 이 정확한 신규 계약을 지원하고 모든 권한/정책 조건을 통과할 때만 보낸다. 종료된 전용 CLI의 Request ID나 만료 시간을 바꿔 재사용하지 않는다.

실행 경로 제약도 같은 승인안에 명시한다. 현재 Root용 CLI 세 계약은 모두 종료/비활성 상태여서 새 요청을 그대로 실행할 수 없다. 필요한 경우 **기존 Core/Root continuation을 이용한 이 Request ID 전용 계약 등록 및 정규 VUDA state의 해당 요청 기록·수집·철회만** 허용하는 최소 정책 보완을 함께 요청한다. 독립 검토·실제 정규 경로/코드 해시 고정·해당 보안 회귀·정식 가드 검증을 통과해야 하며 원문·인자 변형, 다른 Request ID, 추가 메시지·다른 상태/티켓 경로는 차단한다. `.vocaflow` 전체/DB 티켓 보호는 유지하고 새 Core·Harness·일반 위임을 개발하지 않는다. 이 조건부 정책 승인 없이 보호 경로를 다른 경로나 호출 형태로 우회하지 않는다. 현 단계에서는 코드를 변경하거나 정책을 활성화하지 않았다.

Root는 다음 다섯 결정을 하나로 반환해야 한다. (1) 기존 Codex 실행자/owner의 유효한 경로, (2) 현재 main에 없는 실제 제품 목표와 기존 TASK, (3) 이미 유효한 실행 권한과 부족한 공식 권한, (4) 기존 TASK/worktree/단일 writer 정합성, (5) 정확한 파일·기존 구현 재사용·선행 조건·검증/독립 수용/통합·다음 업무 조건을 포함한 Work Package. 실제 후보가 없으면 NONE과 필요한 최소 결정만 반환한다. 신규 TASK/owner·세션·승인 상태를 생성하거나 변경하지 않는다. Root 결정을 받았다는 사실만으로 제품 인계·실행·추가 GPT 호출을 자동 승인하지 않는다.

```json
{
  "status": "PENDING_NOT_AUTHORIZED",
  "requestId": "9dc67bd6-6307-4952-a7c9-7acee9798f2b",
  "scope": "EXISTING_ROOT_PRODUCT_WORK_PACKAGE_DECISION_ONLY",
  "baseMain": "74cc840a4f5b09bb6fa0ea91403a9a65b68fcf32",
  "recipient": {
    "owner": "independent-review",
    "session": "01a1720c-2ed2-70f3-abc2-d4b149c0fbee",
    "codeHome": "D:/cx",
    "pid": 2376,
    "processCreatedAt": "/Date(1793875254059)/",
    "bindingContract": "ee68e27ef785b1439cb1ce8001f8b6ea5e1edd1eb173d7197fa5f5ebb5252804"
  },
  "limits": { "hoursFromExplicitApproval": 4, "rootMessages": 1, "resends": 0, "otherAgentMessages": 0, "gptApiCalls": 0, "gptBudgetUsd": 0 },
  "deliveryPolicy": {
    "state": "C:/Users/kille/.vocaflow/vuda/state.json",
    "scope": "Only this Request ID registration, single send reservation, receipt collection and revocation through existing Core",
    "activationConditions": ["Fresh explicit scoped policy approval", "Independent review", "Exact canonical paths and audited code hashes", "Affected security regressions", "Official guard validation"],
    "generalProtectionRelaxation": false,
    "reuseClosedGrant": false
  },
  "allowed": ["One exact Root decision request", "ACK and RESULT collection", "Read-only comparison against VFC/Git", "One consolidated proposed Work Package or NONE", "User report"],
  "excluded": ["Product execution or handoff", "Owner/session/worktree rebinding", "New TASK/agent/server", "T-0051 UI or account/RPC reanalysis", "T-0002 retransmission", "Claude contact", "VFC or general managed-policy changes", "Auth/DB access or writes", "Deployment/remote Git", "Paid GPT calls", "Old grant/policy reactivation"],
  "stopOn": ["Expiry/revocation", "Identity or message hash mismatch", "Changed relevant official contract", "Unsupported or denied delivery/collection path", "Ambiguous prior send outcome"],
  "authority": "Only a fresh explicit user approval; this repository proposal creates no execution permission"
}
```

```text
VUDA existing Codex product Work Package decision. Request ID 9dc67bd6-6307-4952-a7c9-7acee9798f2b. Recipient: existing Root 01a1720c-2ed2-70f3-abc2-d4b149c0fbee / independent-review. This is one decision request, not a product execution or delegation grant.
The user's priority is a real Codex-owned product implementation E2E, beyond already-integrated acceptance paperwork. Reuse current goals, VFC, Git and prior decisions. Freeze T-0051 at REVIEW run5 / DL-0300 HOLD / ten UI NOT_RUN; do not repeat account/RPC investigation. Do not contact T-0002 or Claude.
Current canonical queue updated 2026-11-07T08:16:13.759Z has five READY tasks: T-0001/0002 permit analysis documents, T-0003 lacks secret/deploy approval and workspace, T-0020 is Claude-only with the existing exact ACK condition, T-0146 has no Codex owner permission or DBwrite approval and its judgment-reveal code already exists in main. No eligible Codex product execution has been established. Do not restore cancelled T-0024 or scope-superseded T-0064 merely to populate a queue.
Return ONE official consolidated decision: (1) a genuinely available existing Codex actor/owner and supported route, (2) an existing TASK and evidenced unmet product behavior against current main, (3) exact existing authority and any missing approval, (4) reusable worktree/branch, nonduplication and single-writer conditions, (5) a proposed Work Package with exact files, reusable implementation, prerequisites, implementation/verification/independent-acceptance/integration evidence and next-work conditions. If no eligible work exists, return NONE and the smallest exact official decision required. Do not invent an owner, TASK, SHA, approval or implementation gap. This request does not authorize starting work, changing contracts/state/owners, new messages to other agents, session creation/resume, Auth/DB/QA/browser execution, policy changes, remote Git, deployment or paid APIs.
Return ACK and RESULT using this Request ID and your Root UUID. Keep the existing wire contract: summary<=2000 UTF-16 units, facts array, unknown array, evidence_origin and evidence_refs; at most one SHA in each commit field. Distinguish proposed authority from granted authority, current evidence from history, and a decision from actual product execution. Provide precise references for the Work Package or NONE; do not claim E2E completion.
```

고정 원문 SHA-256: `e43ae0dab336b92a8be95d9303760fb7567fec8809a978ca1dc33e5e53b23409`. 위 JSON 계약 digest(JSON.stringify 바이트 기준): `4c1bfe2587415558956b82612975da4ba56c9cc326b5ca1f859811c76cd90a5d`. 사람의 검토용 제안이며 VUDA 실행 상태·사용자 승인 티켓을 생성하지 않는다.

### 로컬 검사와 수용 경계

이번 변경은 위 결정 패키지 문서만이며 VUDA 런타임/검증기/보안 정책을 변경하지 않는다. 수용된 272/272·138/138·13/13 증거를 재사용하고 불필요한 단위 검사를 반복하지 않는다. 공식 정본 세 파일의 조회 시점 지문은 TASK_QUEUE=`6f0365fbd5ed14d533d7665a261980edf31725538300c130df3308d9a2ea28da`, OWNERSHIP_REGISTRY=`8c9e0c6b6867fc876ecc2d0af83d12447f93de280850a728e3d141f09d3bfe15`, DECISION_LOG=`a07f37cddc82310143d7f287e0a440f671427b8e9106107345c22813e858b6a2`다. 새 전송·제품 변경·신규 테스트·실환경 호출은 0이며 현재 사례의 새 GPT 판단도 NOT_RUN이다. 기존 Terra 판단 능력과 ACTION_QUALITY UNKNOWN/ADVICE_UNVERIFIED 판정은 변경하지 않는다. 신원 조사·후보 제외·단일 제안 작성 외 실제 제품 E2E 단계는 미수용이다.

## T-0051 통합 적격성 조사 — 외부 의존성 차단 (2026-11-07)

이번 작업은 오프라인 조사·VUDA 내부 선행 순서 보완만 수행한다. **DL-0300 HOLD / T-0051 REVIEW run 5 / UI 10항목 모두 NOT_RUN**을 유지한다. 새 Auth·DB·앱 HTTP 요청·브라우저 실행·Agent 메시지·GPT 호출·VFC 변경은 하지 않는다. 종료된 위임과 정책 예외는 활성화하지 않는다. 모든 적격성이 입증되지 않았으므로 **새 UI 실행 승인안을 제출하지 않는다**.

### 계정 후보와 실제 적격성

중앙 `development_policy.ai_work_roles.development_account_configurations`는 기존 개발 cohort의 producer=curator, reviewer=admin을 명시한다. `scripts/db/lcp-story-s3/dev-accounts/README.md`와 승인 SQL은 네 신규 개발 계정의 출처·역할·active 상태를 설명한다. 기존 플랫폼 관리자 유지, 정상 로그인, 제작·독립 검수 UID 분리, 서비스 키·가짜 JWT 대체 금지를 유지한다.

- 중앙 Git 제외 비공개 설정에 두 후보의 이메일·비밀번호·Auth ID 필드가 존재하고 UUID 형식이 맞는 것만 메모리에서 확인했다. 값은 출력·복사·Git 기록하지 않았다. 두 후보 모두 기존 run-5 지정 subject와 다르다. 후보가 있다는 사실은 T-0051 계정 변경·로그인 권한을 만들지 않는다.
- 기존 `runtime/lcp-story-20261025/s5-dev-account-user-approval.json`의 SHA-256은 `985ca17481fd639a90223b163fff6cb7a8ca9adb1128f0ecc5a1ed777a3a69a9`, 승인 기록 시각은 `2026-10-25T17:41:28.845Z`다. 범위는 네 개발 계정 생성 및 정확한 역할 SQL 적용이었다. 이를 새 T-0051 실행 승인으로 재사용하지 않는다.
- 같은 디렉터리 `dev-account-auth-verification.json`은 `2026-10-25T17:48:16.121Z`–`17:48:17.817Z`, SHA-256 `bd33ef9dc038a84af4c0daa0b8e60c30c9da9b644829fea81dae38801c8e64c1`, 기존 23/23 PASS다. 정상 로그인·SSR 본인 확인·active 역할·당시 staff RPC 경계를 입증한다. 이는 **과거 다른 개발 검증 증거**이며 현재 세션·T-0051 서버 권한·CSAT 수행/계획/진단 데이터를 입증하지 않는다. 기존 PASS를 다시 실행하지 않았다.
- 현재 T-0051에 고정된 계정의 실제 run-5 결과는 **user/active**, 관리자 부적격이다. 정확한 원본 `t0051-r5-auth-result.json` 해시 `8ad96cc8642a0e62d689bf857ddb71a4ffd33b6015cde4713b7aa89150996b20`를 재사용한다. 계정 역할 승격이나 다른 계정의 자동 대체를 하지 않는다. 현재 정상 세션 재사용/갱신 가능성은 UNKNOWN이다.

### UI 호출·데이터·부작용 대조

검토 기준은 기존 `admin-final.spec.ts` 첫 3개와 `admin-restructure.spec.ts` PC 4개, 공식 `lib/uigate.mjs`의 필수 10항목이다. curation 테스트와 진단 생성/삭제·연습 수행은 범위 밖이다. 7개 스펙의 수집 가능성이나 제목 존재는 10항목 실제 PASS가 아니다.

| UI/단계 | 실제 경로·필요 데이터 | 읽기/부작용 및 차단 조건 |
|---|---|---|
| 인증·관리자 진입 | middleware → Auth `getUser`; RSC/API `requireAdmin` → `user_profiles(user_id,role,status)` | middleware/SSR가 만료 세션의 refresh·쿠키 회전을 발생시킬 수 있다. GET 페이지 진입도 무부작용으로 간주하지 않는다. 현재 계정은 Auth 이전에 부적격 차단. 후보 계정은 공식 지정·현재 신원/역할/권한 근거 및 허용된 인증 방식이 먼저 필요하다. |
| 기출 목록·다음·복귀 | `learner.ts` → `csat_items_public`, 유형/회차/발행 분석; `AdminItemHandoff` → 등록 적용; 보류 gate RPC | R-PURPOSE/2017의 검색 결과·다음 문항이 실제로 있어야 한다. 보류·권리 gate를 우회하지 않는다. 목록 탐색·링크 복귀만 대상이며 강의 재생은 제외한다. `LectureStage` 재생은 analytics POST/외부 계측을 유발할 수 있다. |
| 학습자 수행·저장 진단 | `[id]/page.tsx` → **서버 Auth Admin `getUserById` 읽기**, `loadExamReport`; `learner-activity.ts` → 단일 user의 `learning_task_attempts`, `workspace_delivery_attempt`, `csat_dx_snapshot` | 검증 주체와 조회 대상의 공식 지정이 필요하다. 기존 수행 >0, 명시적 계획 결속/미결속, 저장 진단 및 페이지 경계에 필요한 행 존재는 UNKNOWN. 데이터가 없으면 NOT_RUN/BLOCKED이며 생성하지 않는다. 시험 기록 추가/삭제 modal/API는 제외한다. |
| 기존 목표·계획·개인 공급 | `AdminLearnerPlans` → `loadSavedPlans` → 목표/Workspace/저장 PLAN; `AdminWorkspaceSupply` → 공급 테이블 및 조건부 `workspace_line_fulfillment`; `factory_lineage_read` | `<details>`가 접혀 있어도 서버 컴포넌트 조회는 렌더 중 실행된다. 테이블은 지정 user/workspace로 제한하며 조회와 쓰기가 섞인 일반 지도 loader를 호출하지 않는다. 공급 행이 있는 줄은 아래 미확인 RPC 체인에 도달할 수 있어 사전 확증 없이 페이지를 실행하지 않는다. |
| Knowledge 적용·버전·효과 경계 | `knowledge/product/[id]` → 적용·항목·연결·근거·탐구·trial; `loadApplicationAttempts` → 해당 적용의 수행 원장; 보류 gate | 기존 적용 ID와 현재 선택 버전/버전 미상 수행/사슬 경계의 실제 데이터가 필요하다. 적용 페이지는 **여러 user의 해당 적용 원장**을 읽을 수 있어 단일 user 읽기 승인만으로 포괄하지 않는다. 기존 효과 상태 표시와 새 효과 계산/검증 실행을 구분한다. |
| PC 프레임·접근성·디자인 | `/admin/settings`, 1440/1280px, light/dark | 설정 화면 자체의 저장 기능은 없고 공통 관리자 인증이 필요하다. 테마/초점/접힘은 격리 브라우저 메모리·로컬 저장소에 한정한다. 실제 render/layout/states/a11y/시각 수용은 실행 전 UNKNOWN. |

RPC는 이름·GET·STABLE 속성만으로 허용하지 않는다. 기존 run-4 `t0051-r4-results.json` 원본 SHA-256 `b51ef982b25a945fe95f606967b82d9d9d676ab483af257527f1a11e9067f4fd`를 변경 없이 대조했다. 당시 실제 설치된 최상위 5개 함수 정의와 실행권한, 첫 의존성 7개 및 추가 3개가 보존돼 있다.

- `csat_ec_embargoed_exams/items`, `csat_ec_reveal_state` → `exam_answer_embargoed`, `item_answer_embargoed` → `any_embargo`: 보존된 정의의 SELECT 경로를 확인했다. 최상위 authenticated 실행은 false이며 기존 서버 연결의 gate를 경유한다. 새로운 권한을 부여하지 않는다.
- `factory_lineage_read` → `factory_lineage_actor(p_actor,false)`, `factory_product_order_is_current`, `factory_lineage_personal_current`: 보존된 SELECT 정의를 확인했다. 최상위 authenticated 실행은 false다. 내부 helper의 직접 server EXECUTE=false를 외부 wrapper의 불가로 단정하지 않으며 SECURITY DEFINER 체계와 외부 실제 실행권한의 최신성은 별개다.
- `workspace_line_fulfillment` → `is_admin_or_curator`, `supply_delivery_valid` → `supply_delivery_valid_i2`, `supply_human_decisions_ok`: 여기까지 당시 배포 정의가 있다. 그러나 **`supply_delivery_valid_i1`, `supply_annotation_matches` 및 rename된 helper, `supply_human_decisions_ok_human`, `supply_dcp_source_policy_ok` 등의 더 깊은 실제 배포 정의/의존성이 전부 보존된 것은 아니다**. 승인 migration의 소스 경로는 존재하나 현재 설치 버전·전체 부작용 확인을 대체하지 않는다. 해당 경로는 UNKNOWN/BLOCKED다.
- 공급 기록/주문 등록·철회/연결, `learning_session_apply`, attempt 제출, 진단 저장/삭제, 목표/PLAN 저장, 서버 액션 POST는 실행 대상이 아니다. 예상하지 못한 쓰기·함수 호출·외부 계측이 필요하면 그 단계만 차단한다. 브라우저 HTTP 차단만으로 RSC 내부 DB/RPC 부작용을 통제했다고 주장하지 않는다.

### 재사용한 게이트와 순서 보완

`scripts/vuda/t0051-ui.mjs`의 기존 `preflight`를 확장했다. 정확한 run-5 원본 해시로 확인된 user/active를 재사용해 **새 Auth·TASK 시작 이전**에 관리자 부적격을 반환한다. 파일 누락·변조는 UNKNOWN이다. `.env`·인증 파일 원문·보호 VUDA 상태는 이 명령에서 읽지 않는다.

기존 준비 결과에 계정 지정, 현재 세션, 서버 권한, 기존 데이터, RPC 전체 의존성, 앱/브라우저, 실행자, writer, UI 수용 계약, 읽기 승인, 중단/독립 리뷰 경로를 모은다. `assessUiEligibility`는 하나라도 FAIL/UNKNOWN이거나 TASK/제품 SHA/subject·근거 해시·시점이 결속되지 않으면 BLOCKED로 반환한다. 검증된 검사 결과를 집계하는 내부 함수이며 해시나 PASS 문자열의 진위를 스스로 인증하는 권한 발급기가 아니다. 준비 결과가 모두 충족돼도 executionAuthorized=false이며 별도 유효 승인·writer 검증은 유지한다.

`withUiWriter`는 준비 게이트를 공식 task.start와 작업 콜백 전에 검사하고, 콜백 진입 직전 및 후속 guard마다 재확인한다. 기본 오프라인 준비 결과로는 실행할 수 없다. 새 실행자는 당시 유효한 독립 증거를 확인하는 기존 준비 콜백과 새 한정 승인을 제공해야 한다. 재시작 진단은 기존 원자적 store를 재사용하며 신규 상태 시스템은 만들지 않는다.

사전 `workspaceWriter` 조건은 공식 시작이 가능한 작업 공간·중복 writer 부재의 확인이며, 시작 전에 VFC 상태를 IN_PROGRESS로 만들라는 뜻이 아니다. 실제 run/잠금은 기존 공식 task.start 성공 직후 별도로 검증한다. 오프라인 VUDA **272/272**, 보안·정책 **138/138**, 설정 **13/13 PASS**, fail/skip 0. 새 회귀 19건은 부적격 계정의 Auth 이전 차단, 시점·TASK·제품 SHA·subject 불일치, 미입증 데이터/RPC, 후속 조건 소실, 재시작 진단을 검증했다. MOCK 적격성 PASS는 실제 계정/서버/UI 수용이 아니다. 읽기 전용 CLI 사전 검사도 실제 실행해 accountRole=FAIL, eligibility=BLOCKED, UI 10항목 NOT_RUN을 확인했다.

### 외부 의존성 — 일괄 해결 조건

1. **계정·인증 범위:** 공식 권한자가 기존 producer(curator)/reviewer(admin) 중 실제 T-0051 검증 주체를 지정하고, 검수 UID 분리와 조회할 learner/application 범위를 확정해야 한다. 현재 고정된 일반 user 계정의 역할 변경은 해결안이 아니다. 후보 계정에 사용할 정상 세션/인증 방식·한도, 서버 Auth Admin 본인/대상 조회, 제한 DB/메타데이터 읽기의 새 권한 또는 유효한 최신 공식 증거가 필요하다. 과거 refresh 1회 승인·다른 cohort의 로그인 승인을 재사용하지 않는다.
2. **데이터·RPC:** 새 업무 데이터를 만들지 않고 기존 수행·계획 결속/미결속·진단·적용 버전·페이지 경계를 실제 검증할 fixture가 있는지 확인해야 한다. 전체 적용 원장의 다계정 읽기 범위를 별도로 명시한다. 기존 기록에 없는 깊은 공급 RPC 의존성은 허용된 메타데이터 읽기 또는 유효한 최신 원본으로 입증해야 한다. 부족하면 해당 UI는 계속 NOT_RUN이다.
3. **실행·독립 수용:** 공식 Root/owner 등록과 기존 작업 공간은 남아 있고 공용 IDE host PID 2376은 살아 있다. 이는 각 세션의 현재 응답 가능성을 보장하지 않는다. 새 전송/실행 권한은 없다. 앱 3100의 listener는 이번 오프라인 확인에서 발견되지 않았고 Next/Chromium 파일 존재만 확인했다. 실제 앱 기동·세션·UI·writer·실행자·Root 독립 리뷰를 결속할 새 계약이 필요하다. 승인된 모든 조건 확보 후에만 단일 UI 실행 승인안을 제시한다.

이번 차단은 계정 부재로 확정한 것이 아니라 **기존 관리자 후보의 현재 적격성·T-0051 데이터·깊은 배포 의존성·실행 권한이 아직 미입증**인 상태다. 기존 원본·상태·종료된 grant를 보존하며 사용자 수동 복사·전달이나 일반 선택 질문 없이 로컬 보완을 완료한다.

## T-0051 재실행 통합 결과 — 관리자 자격 차단·최종 HOLD (2026-11-07)

사용자 승인 요청 `4a545fbf-a921-4469-8875-568332624597`와 같은 grant의 후속 `7460fe5c-d12c-41c7-8b49-f62b8f43027a`를 각각 1회 전달해 실제 ACK/RESULT를 자동 수집했다. Root 메시지 **2/2**, 재전송 **0**, 신규 GPT 호출 **0**이며 추가 사용자 승인·지시·수동 복사 전달은 **0회**다. 승인 기간을 연장하거나 종료된 grant를 재활성화하지 않았다. 최초 상태 계약 결함, 수정, 실제 실행, 독립 수용의 근거를 각각 보존한다.

최초 Root 검토 `DL-0298`은 실제 VFC `IN_PROGRESS`와 helper의 `RUNNING` 요구 불일치를 발견해 Auth 이전에 HOLD했다. 기존 모듈을 공식 source/CLI 계약과 대조해 수정했고, source가 바뀌면 콜백 이전에 차단하는 회귀를 추가했다. 기존 읽기 전용 reviewer의 독립 검토 PASS, VUDA **253/253**, 보안·정책 **138/138**, 설정 **13/13 PASS**, 실제 정식 guard의 정확한 5명령 허용·변형 3건 거부를 통과한 코드만 재결속했다. 테스트 fail/skip은 0이며 이 오프라인 검증은 실제 UI PASS가 아니다.

Root는 `DL-0299`에 같은 승인 아래 후속 실행을 기록했다. 기존 owner/actor가 기준 제품 소스 `32c6a3e63d3ed08257f93f4fd660a35d1d76e429`에서 공식 run 4 및 run 5를 수행했다. run 4는 native writer·제한된 실제 RPC 메타데이터 읽기 후 입력 EOF로 프로세스가 종료돼 Auth/앱/브라우저 호출 **0회**로 제출했다. 종료된 guard를 재구성하지 않고 정식 제출·새 run 5의 시작/잠금을 거쳐 같은 승인 안에서 복구했다. task 상태를 위조하거나 새 owner/세션·강제 resume·추가 fast-forward를 사용하지 않았다.

run 5에서 정상 refresh **1회 HTTP 200**, 실제 본인 확인 **1회 HTTP 200**, 수정된 `user_profiles` 본인 `user_id` 조회 **1회 HTTP 200**이 성공했다. 그러나 반환된 실제 계정은 **role=user, status=active**였다. 제품의 기존 관리자 진입 계약은 admin/curator를 허용하므로 이 계정은 관리자 자격을 충족하지 않는다. 이는 제품 기능 결함으로 입증된 것이 아니며 역할 변경·다른 계정·인증 우회로 통과시키지 않았다. 지정 계정의 실제 권한을 확인한 뒤에만 앱에 진입하도록 한 보호 조건이 작동했다.

| 공식 UI 항목 | 실제 결과 |
|---|---|
| render | NOT_RUN |
| layout_pc | NOT_RUN |
| readability_hierarchy | NOT_RUN |
| design_system | NOT_RUN |
| journey_interaction | NOT_RUN |
| states | NOT_RUN |
| accessibility | NOT_RUN |
| navigation_progress | NOT_RUN |
| visual_regression | NOT_RUN |
| design_acceptance | NOT_RUN |

앱·브라우저·스크린샷 생성은 **0회**, 업무 데이터 쓰기·제품 수정·제품 커밋·제품 추가 통합도 **0건**이다. 실제 UI 재검증은 시작되지 않았다. 기존 검사 17 PASS·재사용 26 PASS와 당시 CI UNKNOWN은 그대로 보존한다. 기존 fixture 적격성과 중첩 RPC 전체의 읽기 전용성은 UNKNOWN이다. 메타데이터 조회 성공을 해당 RPC 실행 또는 모든 종속 경로의 검증 성공으로 확대하지 않는다.

Root는 최종 독립 검토 **DL-0300 HOLD**를 기록했다. **DL-0297 HOLD 미해소**, 공식 VFC **T-0051 REVIEW / run 5**, 실제 사용자 대리 UI 수용 E2E는 **BLOCKED**다. 두 요청의 원문·결과를 보존하고 VUDA 상태를 `ANSWERED_UNVERIFIED`로 유지했다. Auth 갱신 1/1 한도는 소진됐으며 새 grant는 REVOKED, 해당 manifest도 disabled로 종료했다. 이전 두 manifest와 보류 V2의 권한을 열지 않았다.

독립 대조한 근거:

- Root 최종 리뷰 `D:/workspace/Vocaflow-AI-Control/verification/reviews/T-0051-ui-continuation-7460fe5c.root-review.json`: SHA-256 `d8b9e107aa1d2e555288101b5ec5453916a196a0929bf9bd134aa7f32afb0663`.
- 실제 결과 `D:/workspace/vocaflow-admin-restructure-20261019/.agent-logs/t0051-r5-results.json`: SHA-256 `0264c5b120c28cd688f2da746d19b29120711318893e7683e17e4cfb9b6e5b73`, VFC 근거 `T-0051-R5-E13`.
- 실제 Auth/프로필 진단 `t0051-r5-auth-result.json`: SHA-256 `8ad96cc8642a0e62d689bf857ddb71a4ffd33b6015cde4713b7aa89150996b20`.
- 실제 writer 근거 `t0051-r5-writer.json`: SHA-256 `66cf8ec324d0df9a6c6964add9144e516e94f1d9a5fede7b45e12e2791522793`.

원본 인증 파일 SHA-256 `6765da0a2b76a7c1413733f863b2e0122b247536b2cf89c6fc8be9b8008fbc79`는 다시 계산해 불변을 확인했다. 새 인증 정보는 메모리에서 폐기됐고 소유 TTY도 정상 종료했다. 임시 인증 사본·소유 앱/브라우저·남은 소유 잠금은 0, 담당자 추적 파일은 clean이다. 정상 refresh의 Auth 내부 회전/로그 효과는 있었을 수 있어 DB 전체 불변을 주장하지 않는다.

다음 실행의 필수 조건은 **실제 관리자 자격이 확인된 기존 검증 계정/세션의 명시적 지정**이다. 현재 승인은 역할 변경과 대체 계정 사용을 허용하지 않으므로 이를 임의 수행하지 않는다. 그런 컨텍스트와 새 한정 권한이 확보되기 전에는 갱신·UI 실행을 재시도하지 않는다. 확인되지 않은 fixture/RPC와 실제 UI 10항목도 후속 실행의 관문으로 유지한다. 기존 조직 연결·결함 수정·정식 재착수·실제 증거 회수·독립 판정은 사용자 재중계 없이 진행했지만 초기 최종 목표의 UI·제품 수용 완료는 달성하지 못했다.

## T-0051 공식 writer 상태 정합화 후 한정 후속 요청 (2026-11-07)

최초 요청의 실제 ACK/RESULT는 보존한다. Root는 `DL-0298 HOLD`에서 helper의 `RUNNING` 요구와 VFC의 실제 `IN_PROGRESS` 전이 불일치를 확인했다. 공식 source와 CLI의 start_head 기록을 대조한 뒤 helper를 정확한 VFC 상태 계약에 맞춘다. source가 다른 상태로 변하면 Auth 이전에 다시 차단하며 상태를 위조하거나 정규화해 통과시키지 않는다. 최초 요청의 실제 Auth/DB/UI 실행은 0회였고 갱신 한도는 사용되지 않았다.

후속 ID `7460fe5c-d12c-41c7-8b49-f62b8f43027a`는 같은 승인 digest·grant·고정 만료 `2026-11-07T11:47:12Z`·최대 2건 한도를 공유하는 **두 번째이자 마지막** Root 메시지다. 첫 요청 재전송이 아니다. 최초 RESULT가 형식 PASS이고 정확한 ID/Root와 Auth·DB 읽기 0회를 확인한 상태에서만 허용하며, run 변경·만료·철회·2건 소진은 차단한다. 이전 요청과 종료된 grant는 수정하지 않는다. 새 `continue` 명령은 이 원문만 전송하고 이후 기존 `collect`가 후속 결과를 자동 선택한다. 수정 기간에는 새 manifest도 일시 비활성화하고 독립 검토·보안 회귀·현재 코드 hash·정식 guard 검증 후 같은 기간 안에서만 다시 적용한다.

```text
[VUDA T-0051 UI CONTRACT CORRECTION CONTINUATION]
Request ID: 7460fe5c-d12c-41c7-8b49-f62b8f43027a
Parent Request ID: 4a545fbf-a921-4469-8875-568332624597
Recipient: independent-review / 01a1720c-2ed2-70f3-abc2-d4b149c0fbee
동일 사용자 승인 digest 886615b09cd82829e6bf4f5cf73feff8933af2952bc103f2c66b5afe5298611f 안의 두 번째이자 마지막 메시지입니다. 기존 승인 고정 만료 2026-11-07T11:47:12Z와 전체 Root 메시지 2건·재전송0·GPT0 한도를 연장하지 않습니다. 최초 요청의 ACK/RESULT 및 DL-0298 HOLD는 보존하십시오. 최초 실제 Auth/DB/UI 실행0, 갱신0이라는 공식 결과와 동일 run3/REVIEW를 먼저 대조하십시오. 조건이 다르면 실행하지 마십시오.
Root와 기존 담당자가 발견한 VUDA writer 상태 결함을 공식 VFC source의 IN_PROGRESS 전이와 CLI start_head 기록에 맞춰 수정했습니다. 상태를 바꾸거나 guard를 우회한 것이 아닙니다. scripts/vuda/t0051-ui.mjs의 officialWriterContract는 실제 source 전이를 검사하며, withUiWriter는 그 계약과 정확한 run·owner·세션·HEAD·제품 잠금이 일치한 경우에만 준비 콜백을 허용합니다. 새 manifest의 독립 검토·보안 회귀·현재 코드 pin·정식 guard PASS를 확인한 뒤 기존 owner admin-restructure-20261019 / actor 01a1ac50-c61d-7353-95d0-2dcf78a115bf / D:/workspace/vocaflow-admin-restructure-20261019에서 같은 승인된 UI 검증을 연속 진행하십시오. 추가 fast-forward는 필요 없습니다. 공식 task.start 성공 전에 Git/Auth/DB/앱/브라우저를 실행하지 마십시오.
기존 승인대로 필요한 메타데이터 읽기로 배포 profile 스키마와 RPC의 설치·읽기 전용성을 먼저 확인하고, 기존 같은 계정의 유효 컨텍스트 또는 필요한 정상 refresh 최대1회만 사용하십시오. 자동 갱신·재시도·비밀번호 로그인·다른 계정·새 fixture는 금지합니다. profileReadContract와 readUiProfile의 본인 user_id/role,status 조회를 사용하고 실제 역할/상태를 제품 계약으로 검증하십시오. 127.0.0.1:3100 bypass=0, 기존 Chromium 1440/1280에서 기존 스펙과 공식 UI 10항목을 각각 실제 검증하십시오. 필수 데이터나 읽기 권한이 없으면 해당 항목은 NOT_RUN/UNKNOWN이며 쓰기·권한 변경으로 해소하지 마십시오.
예상 밖 쓰기나 계약 변경이 필요하면 해당 단계만 중단하십시오. 기존 T-0051 계약 안의 객관적 비보안 결함 최소 수정 및 실패 범위 재검증1회만 허용합니다. Root 독립 PASS와 공식 VFC 필수 조건을 실제 충족한 경우에만 HOLD 해소·완료·기존 로컬 통합 절차로 진행하십시오. 그렇지 않으면 HOLD/REVIEW를 유지하십시오. T-0020·새 세션·유료 API·배포·원격·DB/Auth/보안/권리 변경·업무 데이터 생성/수정/삭제는 금지합니다. 새 승인을 다시 요청하거나 세 번째 메시지를 전제로 하지 말고 가능한 승인 과정을 끝까지 수행하십시오.
동일 후속 Request ID와 본인 UUID로 ACK 및 RESULT를 반환하십시오. summary<=2000자, facts 배열, unknown 배열, evidence_origin, evidence_refs를 사용하고 UI 10항목별 실제 결과·Auth 횟수·근거 경로/SHA/시점·제품 변경/통합·독립 수용·VFC 상태·남은 필수 차단을 보고하십시오. 이번 소유 임시 인증·앱/브라우저·잠금만 정리하십시오.
```

## T-0051 재실행 승인 적용 (2026-11-07)

사용자는 기준 `b9e0d848e`의 요청 `4a545fbf-a921-4469-8875-568332624597`, digest `886615b09cd82829e6bf4f5cf73feff8933af2952bc103f2c66b5afe5298611f`를 이 대화에서 명시 승인했다. 보수적 승인 처리 시작은 `2026-11-07T07:47:12Z`, 고정 만료는 `2026-11-07T11:47:12Z`이다. 아래 원문·제안 status는 고정 증거로 유지하며 실제 상태는 **별도** `t0051UiRecheck`에 기록한다. Root 최대 2건·재전송 0·새 Auth refresh 최대 1·GPT $0 등 승인된 한도만 적용한다.

기존 `t0051UiAcceptance`·DL-0294 grant와 manifest는 종료/비활성을 유지한다. 새 `cli.mjs t0051-ui-recheck <activate|dispatch|collect|close> C:/Users/kille/.vocaflow/vuda/state.json`과 `agents/policies/vuda-t0051-recheck.json`만 정확한 코드 pin·독립 검토·보안 회귀·정식 guard 검증 후에 활성화한다. 기존 controller·원자적 예약·Root 신원 검증·수집 기능을 재사용하며 V2·일반 DB 티켓 권한을 열지 않는다. 새 최초 메시지는 아래 승인된 원문 그대로다. frozen helper SHA는 기준 커밋의 blob과 대조하고, 실제 적용 helper는 새 manifest의 검토된 hash로 고정한다.

## T-0051 재실행 사전 검증 및 단일 승인 패키지 (2026-11-07)

현재 지시는 로컬 수정·오프라인 검증만 허용한다. 아래 새 요청은 **PREPARED_NOT_AUTHORIZED**다. 이전 요청 `6911cc26-c073-4dd2-ba70-a5637a9d76c2`·grant·정책 예외는 종료 상태를 유지한다. DL-0297 HOLD, T-0051 REVIEW, 실제 UI 10항목 NOT_RUN도 유지한다.

### 수정과 확인 근거

- 잘못된 `id` 필터는 제품 API가 아닌 담당자의 일회성 사전 조회 명령에서 만들어졌다. 원래 명령을 제품 기능 결함으로 취급하지 않는다. `20251101000005_user_stats_table.sql`의 `user_profiles.user_id` PK, `20260504101620_add_user_profile_role_and_cefr.sql`의 role/status, `packages/types/src/database.ts`의 Row, `require-admin.ts`의 실제 `select('role, status').eq('user_id', user.id).maybeSingle()`가 일치한다. 배포 DB의 현재 스키마는 아직 UNKNOWN이며 소스 일치로 설치를 주장하지 않는다.
- 기존 `scripts/vuda/t0051-ui.mjs`에 `profileReadContract`, `assertProfileRead`, `readUiProfile`을 추가했다. `id`·추가 인자·전체 컬럼·다른 테이블·쓰기 method는 client 호출 전에 거부한다. 정상 요청도 새 읽기 권한 확인 없이는 호출하지 않는다. 프로필 읽기 성공은 관리자 활성 판정과 별개다. 제품의 기존 역할·상태 판정을 유지한다. HTTP status와 안전한 오류코드만 기록하며 계정 ID·오류 원문·토큰은 진단 기록에 넣지 않는다.
- Git 사건은 기존 child `commandExecution` ordinal 2236, `2026-11-07T07:18:52.417Z`의 잠금→fast-forward 연속 명령에서 종료 코드 검사가 빠진 것으로 확인했다. owner는 `admin-restructure-20261019`인데 일반 lock 도구의 그 이름은 Codex 프로세스 탐색용 agent 식별자가 아니므로 탐색 실패했다. PowerShell은 비영(非零) 네이티브 종료만으로 다음 명령을 중단하지 않았다. reflog는 지정 feature의 HEAD가 `800cd968babfafe60b4e0ce11979369cea479416`에서 `32c6a3e63d3ed08257f93f4fd660a35d1d76e429`로 `2026-11-07T16:18:53+09:00`에 fast-forward된 것을 확인한다. main 변경은 없었다. 실제 OS writer 생성 시각은 별도 미확인이며 공식 run은 이후 07:19:11.105Z에 시작했다.
- 수정은 전역 lock·Git Hook·writer 정책을 바꾸지 않는다. `withUiWriter`는 기존 공식 VFC task.start가 성공한 뒤 정확한 task/run/owner/session/worktree/product lock을 다시 확인하고 준비 콜백을 호출한다. 실패·잠금 변경·만료는 콜백 전에 throw한다. 셸 명령 연결·자동 fast-forward·reset은 없다. 콜백의 후속 변경 직전에도 제공된 guard를 사용해야 한다. 잠금 해제는 기존 VFC submit 절차의 소유자만 수행한다. 현재 owner checkout은 이미 기준 제품 트리와 일치해 **Git 변경 없이 재사용**한다.

### Auth 이전 오프라인 검사와 실행 순서

읽기 전용 `node scripts/vuda/cli.mjs t0051-ui preflight`는 소스 계약·해시·기존 worktree·Next/Chromium 실행 파일·공식 10개 UI 검사 목록만 확인한다. 인증 파일 원문·보호 state·환경 비밀은 읽지 않으며 앱·브라우저·DB/API 호출과 상태 쓰기를 하지 않는다. 이 모드는 새 권한의 활성화나 실환경 성공 증거가 아니다.

이번 변경 검증: VUDA **246/246 PASS**(추가 22건 포함), 보안·정책 **138/138 PASS**, 설정 **13/13 PASS**, fail/skip 0. 변경 JS 구문·diff 검사 PASS. 잘못된 필터·권한 없음은 DB 호출 0회, task.start 실패·writer/HEAD/run 변경은 준비/후속 변경 0회로 검증했다. 오류 진단은 기존 원자적 저장의 재시작 뒤에도 유지됐고 민감 원문은 제외됐다. 테스트는 Mock/로컬 사전 검증이며 실제 PC UI PASS가 아니다. 실제 Auth·DB·브라우저·Agent 메시지·유료 API 호출과 VFC 변경은 이번 작업에서 0회다.

기존 main과 담당자 checkout의 제품 트리가 같고 추적 변경이 없음을 확인했다. Next 실행 파일과 Chromium 실행 파일이 존재하고, 기존 스펙/설정 3파일의 메모리 내 TS 구문 검사는 PASS다. Playwright `--list`로 기출·수행·적용 3건 및 PC light/dark 4건을 실제 선택했다. 이는 **7건 수집 가능성**이며 브라우저 7 PASS가 아니다. 전체 Next build는 데이터 의존 코드 실행 가능성이 있어 NOT_RUN, 앱 실행 준비의 동적 컴파일도 UNKNOWN이다.

실행은 아래 순서를 고정한다. 어느 단계도 이전의 소진된 권한을 재사용하지 않는다.

1. 새 사용자 승인·4시간 만료·정확한 Root/owner/session·제품 트리·중복 요청을 확인한다. 새로운 전달·정규 VUDA 상태 경로 예외가 필요하면 새 요청의 해시·정규 경로·독립 검토·보안 회귀·정식 정책 검증을 거친 뒤에만 한정 활성화한다. 일반 `.vocaflow`/DB 티켓 보호는 유지한다.
2. 실제 호출 전 `preflight`와 프로필 쿼리 검사를 수행하고, 공식 VFC task.start가 잠금·writer를 확보한 뒤 기존 준비 콜백으로 진입한다. `lock.mjs acquire <owner>; git merge ...`를 셸로 연결하지 않는다. owner checkout에 추가 FF는 필요 없다. 상황이 바뀌면 변경을 강행하지 않고 해당 단계를 차단한다.
3. 승인 후 기존 개발 DB의 제한된 메타데이터 읽기로 profile 컬럼과 필요한 RPC의 설치/정의/실행 권한을 확인한다. 대상은 `workspace_line_fulfillment`, `factory_lineage_read`, `csat_ec_reveal_state`, `csat_ec_embargoed_exams/items`다. 기존 읽기 전용 연결이 없으면 새 RPC·DDL·권한을 만들지 않는다. 로컬에서 `workspace_line_fulfillment` 정의는 pending SQL에만 확인되어 **설치 여부 UNKNOWN**이다. 누락은 실제 앱의 not_installed/UNKNOWN 처리로 기록하며 양성 기능 PASS로 바꾸지 않는다. 쓰기 RPC와 learning_session_apply/attempt-submit 호출은 금지한다.
4. 동일한 기존 개발용 계정의 승인된 유효 세션을 우선 사용한다. 필요할 때만 **새 한도 최대 1회** 정상 refresh를 실행하며 SDK 자동 갱신·재시도·비밀번호 로그인·다른 계정·service-role 로그인 대체를 막는다. 이전 성공 refresh가 토큰을 회전했을 수 있으므로 원본 토큰의 재사용 가능성은 UNKNOWN이다. 실패하면 추가 인증을 하지 않는다. 성공한 컨텍스트는 같은 실행의 제한적 읽기·브라우저 검증에만 사용하고, 원본 세션을 덮어쓰지 않는 접근 제한된 ignored 임시 사본이 필요하면 종료 시 삭제한다.
5. 수정된 `readUiProfile`의 정확한 본인 조회와 기존 제품 역할/상태 검증을 통과해야 관리자 UI에 진입한다. 별도의 role/status 보정·계정 수정은 없다. 동일 subject의 기존 수행 메타데이터 최대 25행+count, 기존 적용 후보 최대 1개 및 다른 계정 혼합 여부 최대 1행만 확인한다. 수행/계획/진단/버전 미상 사례가 없으면 해당 양성 검증은 NOT_RUN이다. 새 fixture를 생성하지 않는다.
6. 기존 owner의 Next dev 하나를 `127.0.0.1:3100`, `DEV_ADMIN_BYPASS=0`으로 시작한다. 기존 포트가 점유됐거나 PID·cwd·소스가 다르면 종료/포트 변경으로 우회하지 않는다. 기존 스펙 첫 3건과 PC 4건만 실행하고 retries=0, worker=1, 비밀번호 대체 변수 미설정, trace/video=off를 적용한다. mutation HTTP/서버 action/권한·진단·수행 제출은 실행하지 않는다. RSC/테이블/RPC 읽기도 위 승인된 경로만 허용하고 예상 밖 쓰기 필요는 해당 단계를 중단한다. 실제 앱 응답을 모킹하지 않는다.
7. 기존 `lib/uigate.mjs`의 10항목 각각을 같은 run/검증 commit으로 기록한다. 기존 7스펙이 다 통과해도 표의 추가 관찰이 빠지면 해당 항목은 NOT_RUN이다. 실제로 유발할 수 없는 빈 상태·오류 사례를 데이터 조작이나 응답 모킹으로 만들지 않는다. 실패/NOT_RUN·가린 스크린샷·해시·안전한 오류코드를 기존 산출물 영역에 분리 보존해 재시작 후 동일 항목부터 판정한다.
8. 객관적인 비보안 결함만 기존 T-0051 allowed_paths 안에서 최소 수정하고 영향 검증 후 실패 범위 1회 재검증한다. Auth·DB·보안·데이터·권리 변경이 필요하면 차단한다. 실제 결함 수정 권한은 기존 T-0051 계약을 확대하지 않으며 별도 제품 기능 개발은 포함하지 않는다. Root 독립 검토가 APPROVE하고 필수 gate를 통과한 경우에만 기존 VFC 완료와 `bin/local-integrate.mjs --task T-0051`의 공식 로컬 절차를 사용한다. 이미 포함된 제품에 새 통합이 없으면 그대로 보고한다.

| 공식 UI 검사 | 필요한 실제 근거 | 현재 |
|---|---|---|
| render | 지정 목록·수행·적용·설정 실제 렌더/오류 유무 | NOT_RUN |
| layout_pc | Chromium 1440×900·1280×900, light/dark, overflow | NOT_RUN |
| readability_hierarchy | 같은 화면 스크린샷의 글자·정보 위계 직접 확인 | NOT_RUN |
| design_system | 현재 공식 Admin 스킨·타이포·focus 일치 | NOT_RUN |
| journey_interaction | 목록 복귀·수행 패널·허용된 기존 계획/진단 읽기 | NOT_RUN |
| states | 실제 관찰한 로딩·빈 상태·오류 상태별 증거 | NOT_RUN |
| accessibility | axe·키보드·focus·읽기 순서·터치 표적 | NOT_RUN |
| navigation_progress | q/exam/returnTo·같은 사용자·페이지 복원 | NOT_RUN |
| visual_regression | 현재 유효 참조와 실제 화면 비교, 열린 객관 결함 0 | NOT_RUN |
| design_acceptance | T-0051 기존 ui_acceptance 각각 실제 근거 | NOT_RUN |

### 새 한정 승인 대상

요청 ID **`4a545fbf-a921-4469-8875-568332624597`**, 대상 Root `01a1720c-2ed2-70f3-abc2-d4b149c0fbee`, 기존 owner/actor/작업 공간과 제품 기준은 위와 같다. **승인 시점부터 4시간**, Root 메시지 최대 **2건**(실행 연결·최종 수용 회수), 재전송 0회, GPT API $0. 기존 개발 계정의 필요한 정상 갱신 최대 1회, 위 제한 Auth/DB/메타데이터 읽기, localhost PC UI와 기존 계약 내 최소 비보안 수정·해당 범위 재검증 1회, Root 독립 수용·정식 VFC/Git 로컬 절차만 요청한다. 실제 승인 전에는 이 작업을 실행하지 않는다.

새 계정·업무 데이터 쓰기/삭제·제품 기능 확대·DB/보안/권리 변경·배포·원격 작업·T-0020·새 세션·종료 위임 재활성화는 제외한다. 새로운 전달/기록 예외는 해당 요청·정규 VUDA 소유 상태 파일·감사된 코드 해시에만 한정하며 독립 검토·보안 회귀·관리형 정책 검사 전에는 활성화하지 않는다. 별도 통제를 느슨하게 하거나 기존 승인 contract/digest를 수정하지 않는다.

```json
{
  "version": "VUDA_T0051_UI_RECHECK_PROPOSAL_V1",
  "status": "PREPARED_NOT_AUTHORIZED",
  "requestId": "4a545fbf-a921-4469-8875-568332624597",
  "root": "01a1720c-2ed2-70f3-abc2-d4b149c0fbee",
  "owner": "admin-restructure-20261019",
  "actor": "01a1ac50-c61d-7353-95d0-2dcf78a115bf",
  "worktree": "D:/workspace/vocaflow-admin-restructure-20261019",
  "sourceHead": "32c6a3e63d3ed08257f93f4fd660a35d1d76e429",
  "approvalDurationHours": 4,
  "maxRootMessages": 2,
  "resends": 0,
  "newGptCalls": 0,
  "normalAuthRefreshMax": 1,
  "appOrigin": "http://127.0.0.1:3100",
  "viewports": [
    1440,
    1280
  ],
  "requiredUiChecks": 10,
  "applicationDataWrites": 0,
  "allowedNonsecurityReruns": 1,
  "helperSha256": "f6752e5bbff3e239789373bd62276add5f5319f5cd560875ed897fc89bb883ea",
  "messageSha256": "3c73094e55ec1dc3be21c5e229dccd34e632f56a15b448798c80de65a51a733b",
  "previousGrant": "CLOSED_NOT_REUSABLE",
  "projectRef": "jajenrevcbmrpaliomxv",
  "authSource": "D:/workspace/Vocaflow-main-serving/apps/web/playwright-auth/.auth-design-capture.json",
  "authSourceSha256": "6765da0a2b76a7c1413733f863b2e0122b247536b2cf89c6fc8be9b8008fbc79",
  "authSubjectSha256": "23a2ddee5d345257d81870494e2d430d6d37fe0ea18372f715012c8346872b04",
  "productInputs": {
    "apps/web": "a4f31c147f6d1d4087b07de06714c16e1277a83f",
    "packages": "65e9c0f5e7277ab0fc78641935c7c5580a15e821",
    "pnpm-lock.yaml": "c72e119b0f3463adb36b856e9826dcf3a55add15"
  }
}
```

Approval digest (existing VUDA JSON.stringify SHA-256): `886615b09cd82829e6bf4f5cf73feff8933af2952bc103f2c66b5afe5298611f`. First message SHA-256: `3c73094e55ec1dc3be21c5e229dccd34e632f56a15b448798c80de65a51a733b`.

Root에 보낼 고정 최초 요청 원문(아직 미전송):

```text
[VUDA T-0051 UI RECHECK]
Request ID: 4a545fbf-a921-4469-8875-568332624597
Recipient: independent-review / 01a1720c-2ed2-70f3-abc2-d4b149c0fbee
기존 owner admin-restructure-20261019 / actor 01a1ac50-c61d-7353-95d0-2dcf78a115bf와 D:/workspace/vocaflow-admin-restructure-20261019만 재사용하십시오. DL-0297 HOLD를 유지한 채 docs/VUDA.md의 T-0051 재실행 사전 검증 및 단일 승인 패키지를 적용하십시오. 이전 한정 위임은 종료됐으며 새 사용자 승인과 만료·해시·writer 검증이 없으면 실행하지 마십시오.
제품 기준 32c6a3e63d3ed08257f93f4fd660a35d1d76e429의 앱/packages/lockfile 트리 일치를 확인하고 추가 fast-forward 없이 기존 checkout을 사용하십시오. 공식 VFC task.start의 성공과 정확한 owner/run/세션/product lock을 먼저 확인하고 scripts/vuda/t0051-ui.mjs의 withUiWriter, profileReadContract, readUiProfile을 사용하십시오. ad hoc id 필터 및 실패한 lock 뒤 Git 명령 연결은 금지합니다.
새 승인 이후에만 기존 계정의 유효한 컨텍스트 또는 정상 refresh 최대 1회, 지정 개발 DB의 한정된 메타데이터·본인 Auth/profile·기존 fixture 읽기를 수행하십시오. 자동 갱신/재시도/다른 로그인/새 데이터는 금지합니다. RPC 설치·읽기 전용성과 기존 사용자 fixture를 입증한 경로만 127.0.0.1:3100 bypass=0에서 Chromium PC 1440/1280으로 검증하십시오. 기존 스펙과 공식 UI 10항목을 각각 기록하고 미실행을 PASS로 처리하지 마십시오. 업무 데이터 쓰기·Auth/DB/보안/권리 변경·T-0020·새 세션·유료 API·원격 작업은 금지합니다.
실패는 안전한 진단·항목별 근거로 보존하고 기존 계약 내 객관적 비보안 결함만 최소 수정 및 실패 범위 1회 재검증하십시오. Root 독립 APPROVE와 필수 gate가 실제 충족된 경우에만 공식 VFC 수용·기존 로컬 통합 절차를 수행하십시오. 아니면 HOLD/REVIEW를 유지하십시오. 결과와 증거 경로·SHA·시점, UI 10항목, Auth 횟수, 제품 변경/통합 유무, 남은 조건을 보고하고 임시 인증 사본·이번 소유 앱/브라우저·잠금을 정리하십시오.
동일 Request ID와 본인 UUID의 ACK 및 RESULT를 반환하십시오. RESULT는 summary 2000자 이하, facts 배열, unknown 배열, evidence_origin, evidence_refs를 사용하고 복수 커밋은 개별 항목으로 표기하십시오. 재전송은 하지 않습니다.
```

## T-0051 한정 실행 종료 — 실제 UI NOT_RUN (2026-11-07)

요청 `6911cc26-c073-4dd2-ba70-a5637a9d76c2`는 기존 Root에 1회 전달했고 실제 ACK와 RESULT를 자동 수집했다. 재전송·추가 GPT 호출·사용자 수동 중계는 0회이며 이번 사용자 승인 1회 이후 추가 승인 요청은 없었다. 기존 담당자가 기준 `32c6a3e63`에서 run 3을 수행하고 REVIEW로 제출했다. 새 제품 구현·제품 커밋·추가 main 통합은 없었다.

정상 Auth 갱신 1회와 실제 본인 확인은 각각 HTTP 200이었다. 그러나 검증용 `user_profiles` 필터가 제품의 `user_id` 대신 `id`를 사용해 HTTP 400으로 중단했다. **검증 쿼리의 정적 계약 불일치는 확인됐으나 서버 상세 오류코드는 저장되지 않아 UNKNOWN이다.** 계정 이상이나 제품 Auth 결함으로 확정하지 않는다. 다음 검증은 제품 `apps/web/src/lib/auth/require-admin.ts`의 `user_id` 및 `role,status` 계약을 따라야 한다. 갱신 한도는 소진됐고 메모리의 새 인증 정보는 폐기되어 추가 갱신·다른 계정·권한 우회로 이어가지 않았다. 원본 인증 파일 SHA는 불변이다.

앱·브라우저 실행은 0회, 필수 PC UI 10항목은 모두 **NOT_RUN**이다. 관리자 활성 상태, 기존 수행·적용 fixture 적격성, 설치 RPC의 읽기 전용성은 미확인이다. Root 독립 검토 `DL-0297`은 HOLD이며 `DL-0295 HOLD`와 T-0051 REVIEW를 유지한다. VUDA 응답은 `ANSWERED_UNVERIFIED`다. Root 원문이 `unknown` 대신 `unknowns`를 반환한 형식 결함도 보존하고 FAIL을 사후 PASS로 변경하지 않는다.

독립 검토 원본: `D:/workspace/Vocaflow-AI-Control/verification/reviews/T-0051-ui-acceptance-20261107-01.root-review.json`, SHA-256 `1d6e5c301c68dd7ff58ede274efc3e392e16f916adec26f239bfb675033d4f19`. 담당자 원본 `t0051-r3-ui-prerequisite-results.json` SHA-256 `900d6fba0871302c46e947ad337b71c506e13479ce717ff22a80f95fb51770f4`와 `t0051-r3-auth-result.json` SHA-256 `48fcc4864cff389b2124e8bb8f1a02ff65b8bab3bc5e538b2ca38cce3d9c9bad`를 재계산해 대조했다. 공식 VFC 근거는 `T-0051-R3-E11`, 결과 `not_run`이다. 잠금 획득 실패 뒤 승인된 fast-forward가 진행된 절차 오류도 원본·독립 리뷰에 보존했다. 이후 공식 task 잠금은 Auth 실행 전에 획득했고 해제했으며, 전체 Git 절차를 PASS로 주장하지 않는다.

새 grant는 명시적으로 REVOKED 처리했고 새 정책 manifest도 비활성화했다. 예전 DL-0294 예외와 보류 V2는 활성화하지 않았다. 구현 검증 VUDA 224/224, 보안·정책 138/138, 설정 13/13 PASS는 UI 수용과 별개다. 기존 제품 검사 17 PASS·재사용 26 PASS도 유지한다. 실제 UI 재개에는 올바른 조회, 유효하고 승인된 기존 인증 컨텍스트, fixture·RPC 선행 입증이 필요하다. 소진된 갱신 승인은 재사용하지 않는다. 초기 사용자 대리 목표는 기존 조직 연결·결과 자동 회수까지 부분 입증됐으며 실제 UI·독립 APPROVE·VFC 완료는 미달성이다.

## T-0051 새 한정 실행 승인 적용 (2026-11-07)

사용자는 요청 `6911cc26-c073-4dd2-ba70-a5637a9d76c2`와 digest `f4b7cc2bacec2ef3526f18f880e8ee029b6d61483f5b5777575824c61c252240`의 통합 UI 검증·독립 수용을 이 대화에서 명시 승인했다. 승인 실행 처리의 보수적 시작 시각은 `2026-11-07T07:07:59Z`, 고정 만료는 `2026-11-07T11:07:59Z`이며 재시작으로 연장하지 않는다. 아래 `PREPARED_NOT_AUTHORIZED` 계약 원문은 승인 대상의 고정 증거로 보존하고, 실제 활성 상태는 새 `t0051UiAcceptance` 기록과 새 정책 manifest에서 관리한다. 예전 DL-0294 grant·예외를 다시 활성화하지 않는다.

새 한정 CLI는 `cli.mjs t0051-ui <activate|dispatch|collect|close> C:/Users/kille/.vocaflow/vuda/state.json`이다. 독립 검토·보안 회귀·정식 가드 검증과 코드 해시를 통과한 경우에만 사용한다. 기존 Root 신원·이력 프로파일과 원자적 예약·응답 수집·VFC/Git 대조를 재사용한다. 구현은 승인된 고정 최초 메시지 한 건만 지원하며, 최대 2건 한도를 채우기 위한 반복 연락을 만들지 않는다. 일반 상태·다른 TASK·API·DB 티켓·임의 명령 권한은 부여하지 않는다.

UI 실행은 기존 공식 Root가 현재 사용자 승인을 출처와 함께 정식 검증 계약에 기록하고 기존 담당자에게 연결한다. 이 승인·갱신 한도를 일반 DB/Auth 쓰기나 제품 수용 완료로 확대하지 않는다. 실제 세션 갱신은 소유 실행자가 실행 전에 한도를 기록하고 정상 요청 최대 1회로 제한해야 하며, 자동 재시도·다른 계정·service-role로 로그인 대체는 금지한다.

## T-0051 최종 PC UI 수용 — 새 한정 승인안 (2026-11-07)

**준비 완료 / 미승인 / 실행 0회.** DL-0295 HOLD, T-0051 REVIEW, 기존 검사 17 PASS와 재사용 26 PASS를 유지한다. 종료한 DL-0294 VUDA grant와 비활성 정책 예외는 재사용하지 않는다. 아래 제안은 사용자의 새 승인과 공식 Root의 계약 적용 전에는 실행 권한이 아니다.

### 확인된 준비 조건

- 공식 Root는 `independent-review / 01a1720c-2ed2-70f3-abc2-d4b149c0fbee`, 기존 담당자는 `admin-restructure-20261019 / 01a1ac50-c61d-7353-95d0-2dcf78a115bf`이며 PID 2376 공유 IDE 호스트 등록을 유지한다. 실제 전달 직전에 기존 신원 프로파일로 다시 확인한다. 새 세션·대체 owner는 만들지 않는다.
- 기존 담당자 작업 공간은 `D:/workspace/vocaflow-admin-restructure-20261019`, branch `feat/admin-restructure-20261019`, 현재 HEAD `800cd968b`, 추적 파일 미커밋 변경 없음이다. main 기준 `32c6a3e63d3ed08257f93f4fd660a35d1d76e429`와 비교해 apps/web·packages·pnpm-lock.yaml 차이 0이다. 새 제품 구현이 필요한 것으로 판정하지 않는다.
- 현재 PC의 3000·3100 리스너는 확인되지 않았고 기존 두 공간의 `.next/BUILD_ID`도 없다. 사전 승인 없이 앱 요청·브라우저·build·Auth·DB 호출을 하지 않았다. 검증 시 기존 담당자 공간을 기준 SHA로 안전하게 fast-forward할 수 있는지 확인하고, 다른 작업·미커밋·lock이 있으면 중단한다. reset·force·타 세션 종료는 금지한다.
- Playwright 실행 파일과 기존 테스트는 존재한다. 현 `playwright.config.ts`는 `PLAYWRIGHT_BASE_URL` 지정 시 앱을 자동 생성하지 않고, 기존 비밀 가림 reporter를 먼저 적용한다. T-0195 전용 승인·설정은 이 테스트에 사용하지 않는다.
- 로컬 `apps/web/playwright-auth/.auth-design-capture.json`은 개발용 이름·dev 프로젝트가 들어 있는 과거 세션이다. **로컬 주장일 뿐 현재 신원/권한 확인은 아니다.** 접근 토큰 만료는 `2026-10-31T07:58:47Z`이며 갱신 토큰 존재만 확인했다. 정상 갱신 성공과 실제 admin 역할은 UNKNOWN이다. 다른 map 세션은 이번 승인 대상이 아니다. 파일·토큰 원문은 출력·Git에 포함하지 않는다.
- `PLAYWRIGHT_ADMIN_TRACE_USER_ID / COUNT / APP_ID`의 준비된 로컬 설정은 발견하지 못했다. 현재 수행·적용 데이터의 존재는 UNKNOWN이다. 승인 후 아래 한정 계정의 기존 기록만 읽어 고정한다. 부족하면 NOT_RUN이며 새 fixture를 만들거나 중단 계정을 되살리지 않는다.

### 실제 검증 범위

| 흐름 | 기존 코드와 실제 행동 | 완료 조건 |
|---|---|---|
| 기출 목록 복귀 | `admin-final.spec.ts`의 첫 테스트: `/admin/kice/R-PURPOSE?q=2017&exam=2017` → 실제 문항 → 다음 문항 → 목록 | 실제 목적지 도달, q/exam/returnTo 유지, 검색·회차 복원 |
| 동일 검증 사용자의 수행·계획·진단 | 같은 파일의 두 번째 테스트: `/admin/csat/diagnosis/learners/<fixture>?tab=records`, 수행 패널 펼치기·해당 시 이전 시도·새로고침 | ID/실제 수행 수 일치, 명시적 결속과 미결속 구분, 저장 진단 표시. 20건 초과 데이터가 없으면 페이지 왕복은 NOT_RUN으로 별도 기록하며 새 행을 만들지 않음 |
| 적용 버전·효과 경계 | 같은 파일의 세 번째 테스트: `/admin/knowledge/product/<fixture-app>` | 현재 선택 ID/버전·버전 미상·전역 효과·끊긴 사슬을 구분. 수행 수를 학습 효과나 배포 완료로 바꾸지 않음 |
| PC·접근성·디자인 회귀 | `admin-restructure.spec.ts`의 기존 `PC … 메뉴·프레임·접근성` 4사례: `/admin/settings`, 1440×900/1280×900, light/dark; 기존 `admin-ref-compare.mjs` | 7개 영역, 수평 overflow 없음, keyboard/focus, axe 결과, 실제 스크린샷. 참조 비교는 현재 공식 디자인과 유효한 항목만 적용; 낡은 참조 때문에 제품을 되돌리지 않음 |

기출·학습자·적용의 성공 화면도 기존 Playwright 캡처 기능으로 저장한다. 실제 앱을 대체하는 route-fulfilled 페이지·가짜 관리자·DB 응답 모킹·인증 우회는 사용하지 않는다. 기존 컴포넌트 오류/미설치 회귀는 재사용하되 실제 브라우저의 상태 검증을 대신했다고 쓰지 않는다. 현재 T-0051은 ui_impact가 선언되지 않아 중앙 `lib/uigate.mjs`의 **10개 UI 검사 전부**와 같은 run/검증 commit의 실제 `type:ui` 증거가 필요하다. 기존 스펙 7건 통과만으로 이 조건 전체를 자동 PASS 처리하지 않는다. 빈 상태·오류 등 필수 항목을 실제로 확인하지 못하면 skip/UNKNOWN을 기록하고 HOLD를 유지한다.

### Auth·DB·부작용과 복구

대상은 개발 프로젝트 `jajenrevcbmrpaliomxv`뿐이다. 기존 관리자 세션의 정상 갱신을 최대 1회 허용하고 Auth가 반환한 실제 subject·프로필 role/status로 검증한다. 실패하면 자동 로그인 재시도·비밀번호 재설정·계정 생성·역할 변경을 하지 않는다. 정상 인증의 세션/접근 로그·갱신 토큰 회전은 발생할 수 있으며, 이를 DB 무변경으로 주장하지 않는다. 앱 업무 데이터의 생성·수정·삭제 예정 행은 **0행**이다.

읽기 선행 확인은 고정된 개발용 관리자 subject를 검증 학습자로도 사용한다. 해당 user_id의 기존 수행 메타데이터 최대 25행·정확 count, 연결된 기존 적용 후보 최대 1개만 선정한다. 수행이 없거나 적합한 적용이 없으면 양성 검증을 NOT_RUN으로 보존한다. 실제 외부 학습자나 다른 세션의 계정으로 대체하지 않는다. 적용 화면 진입 전에 해당 application_id에서 다른 user_id 존재 여부만 최대 1행으로 확인하고, 다른 사용자의 기록이 섞인 후보는 원시 응답을 노출하지 않고 제외한다. 검증 중 입력이 변하면 완료 판단은 보류한다.

앱 경로가 읽는 범위는 기존 `user_profiles`, 지정 사용자 `learning_task_attempts / csat_dx_session / csat_dx_response / csat_dx_snapshot / csat_map_goal_version / learner_workspace / learner_workspace_plan / workspace_delivery_attempt`, 지정 Workspace의 수요·주문·공급 원장, 지정 적용의 `knowledge_applications / knowledge_trials` 및 필요한 공개 기출·Knowledge 정의/연결/근거다. `loadChainGraph`는 기존 구현상 공용 항목·연결 메타데이터를 각각 최대 1,000행 읽을 수 있다. 쓰기 함수는 호출하지 않는다. `workspace_line_fulfillment`, `factory_lineage_read`, 기존 embargo/reveal RPC는 설치본의 읽기 전용성·기존 계약을 먼저 확인한 경우에만 허용한다. `factory_product_order_register/withdraw`, `factory_order_link_product`, plan/goal commit, 진단 기록 추가·삭제, 수행 제출, 발행은 금지한다. DB schema·RLS·Auth 설정·권리 관문을 변경하지 않는다.

T-0051의 현재 `db_scope=none`과 별개인 UI 검증용 읽기 승인이 필요하다. 공식 Root가 승인 범위를 기존 VFC 절차로 기록하고 필요한 경우 **위 읽기 대상만** 검증 계약에 반영해야 하며, 계약 정합성 확보 전에는 실행하지 않는다. 제품 수정 범위나 수용 기준 자체를 느슨하게 바꾸지 않는다.

실행 환경은 Windows 기존 담당자 작업 공간의 Next 앱 **1개**, `http://127.0.0.1:3100`, 기존 Chromium이다. 전체 build의 관계없는 데이터 조회를 피하고 승인된 route만 요청하도록 기존 `next dev --hostname 127.0.0.1 --port 3100` 경로를 사용한다. `DEV_ADMIN_BYPASS=0`을 해당 프로세스에 강제하고 env 파일은 수정하지 않는다. 현재 리스너·PID·생성 시각·cwd·소스 SHA와 앱 프로젝트가 일치하지 않으면 사용하지 않는다. 다른 서버를 종료하거나 포트를 자동 변경하지 않는다.

종료 시 이번 소유 앱 PID·브라우저 컨텍스트만 닫고, 원본 세션 파일을 덮어쓰지 않은 전용 로컬 세션 복사본을 제거한다. DB 데이터 청소 SQL은 없으며, 예상 밖 업무 쓰기·새 계정·데이터 필요가 확인되면 그 단계만 중단한다. 실행 결과·PII를 가린 스크린샷·해시·검사 상태는 기존 ignored 산출물 영역에 보존한다. 미가림 trace/video·storageState는 공유하지 않는다. 실패한 UI는 기존 owner가 T-0051 허용 경로의 객관적 비보안 결함만 최소 수정하고 영향 검사를 거쳐 1회 한정 재검증한다. Auth/DB/권리/수용 계약 변경이 필요한 결함은 자동 수정하지 않는다.

### 새 승인 계약 — 고정 초안

아래 계약은 새 T-0051 UI 검증에 한정한다. 기존 DL-0294 위임·예외의 부활, V2 활성화, T-0020 연락을 승인하는 문서가 아니다. 새 위임의 결과 기록·수집에 보호 정책 보완이 필요하면 **새 계약의 정확한 기존 CLI 진입점과 정규 VUDA 소유 state.json만** 독립 검토·보안 회귀·정식 가드 검증 및 코드 해시 고정 후 허용한다. 일반 `.vocaflow`·DB 티켓 보호와 Git Hook은 유지한다. 아직 이 새 정책·실행 코드는 변경·활성화하지 않았다.

```json
{
  "version": "VUDA_T0051_UI_ACCEPTANCE_PROPOSAL_V1",
  "status": "PREPARED_NOT_AUTHORIZED",
  "package": "VUDA-T0051-UI-ACCEPTANCE-20261107-01",
  "requestId": "6911cc26-c073-4dd2-ba70-a5637a9d76c2",
  "task": "T-0051",
  "root": "01a1720c-2ed2-70f3-abc2-d4b149c0fbee",
  "owner": "admin-restructure-20261019",
  "actor": "01a1ac50-c61d-7353-95d0-2dcf78a115bf",
  "worktree": "D:/workspace/vocaflow-admin-restructure-20261019",
  "sourceHead": "32c6a3e63d3ed08257f93f4fd660a35d1d76e429",
  "productInputs": {
    "apps/web": "a4f31c147f6d1d4087b07de06714c16e1277a83f",
    "packages": "65e9c0f5e7277ab0fc78641935c7c5580a15e821",
    "pnpm-lock.yaml": "c72e119b0f3463adb36b856e9826dcf3a55add15"
  },
  "appOrigin": "http://127.0.0.1:3100",
  "projectRef": "jajenrevcbmrpaliomxv",
  "authSource": "D:/workspace/Vocaflow-main-serving/apps/web/playwright-auth/.auth-design-capture.json",
  "authSourceSha256": "6765da0a2b76a7c1413733f863b2e0122b247536b2cf89c6fc8be9b8008fbc79",
  "authSubjectSha256": "23a2ddee5d345257d81870494e2d430d6d37fe0ea18372f715012c8346872b04",
  "normalSessionRefreshAttempts": 1,
  "newAccounts": 0,
  "newApplicationDataRows": 0,
  "applicationDataWrites": false,
  "fixtureUserCount": 1,
  "fixtureApplicationCount": 1,
  "durationHoursAfterApproval": 4,
  "maxRootMessages": 2,
  "messageResends": 0,
  "initialBrowserRuns": 1,
  "targetedRerunsAfterPermittedFix": 1,
  "newPaidApiBudgetUsd": 0,
  "oldDelegationReactivation": false,
  "stateFile": "C:/Users/kille/.vocaflow/vuda/state.json",
  "proposedCliMode": "t0051-ui",
  "proposedCliActions": ["activate", "dispatch", "collect", "close"],
  "newScopePolicy": "NOT_IMPLEMENTED_REQUIRES_INDEPENDENT_REVIEW_AND_EXACT_COMMAND_CODE_PINS",
  "requiredBeforeExecution": ["Fresh user approval", "Existing Root/actor/project/worktree identity", "Official scoped Auth/DB read contract", "Canonical CLI policy/code independent review and regressions if required", "Fixed source inputs or a reviewed permitted T-0051 fix", "Actual Auth identity and eligible existing fixture"],
  "requiredForAcceptance": ["Same-run same-commit actual UI evidence", "All ten required UI checks pass; no skips disguised", "Open objective defects zero", "Existing Root independent acceptance", "Official VFC completion gates and single-writer local integration only when satisfied"],
  "exclusions": ["Old DL-0294 grant/exception reactivation", "V2/general delegation", "T-0020 or other tasks", "New actors or forced resume", "DB writes/deletion/migration", "Auth account/role/password/RLS changes", "Rights gate changes", "Remote push/deploy", "Paid API calls", "Unverified fixture creation or alternate-account fallback"]
}
```

승인 후 최초 Root 전달 원문(아직 미전송):

```text
VUDA T-0051 final PC UI acceptance package VUDA-T0051-UI-ACCEPTANCE-20261107-01. Request ID 6911cc26-c073-4dd2-ba70-a5637a9d76c2. Recipient: existing Root 01a1720c-2ed2-70f3-abc2-d4b149c0fbee. Act only after the user's fresh approval of the exact package recorded in docs/VUDA.md; the old DL-0294 VUDA grant/exception remains closed.
Reuse DL-0294, DL-0295 HOLD and existing actor admin-restructure-20261019 / 01a1ac50-c61d-7353-95d0-2dcf78a115bf. Do not create or replace an actor, resume a session, repeat the prior handoff, or contact T-0020. First verify current run, no duplicate UI execution, clean owned worktree, source/project identity and the official limited Auth/DB read contract. Apply only that scoped verification authority through existing VFC procedures; do not relax acceptance gates.
Use source 32c6a3e63d3ed08257f93f4fd660a35d1d76e429 and the fixed product input hashes in the approved package, existing owner worktree and one owned Next app on 127.0.0.1:3100, real Chromium at 1440/1280 PC viewports, DEV_ADMIN_BYPASS=0. Respect foreign locks/processes and stop on source drift. Reuse 17 new offline passes and the original-SHA 26 passes; do not rerun them to claim fresh progress.
Only the pinned existing development account may use one normal session-refresh attempt. Verify actual Auth subject/admin status; use its existing records and at most one eligible existing application as the fixture. No account/role/password change, test-data creation or app DB writes. Missing/expired/blocked Auth, records, application or read-only RPC proof blocks the corresponding phase; no alternative account or manufactured fixture.
Run only the three relevant existing admin-final flows, the four existing PC frame/accessibility cases, approved actual-app state/keyboard checks and valid current design comparisons. Preserve raw failures, screenshots with PII removed, exact commit/time/hash and NOT_RUN for unexercised cases. No fake admin, mocked route standing in for the app, assertion weakening or obsolete design restoration. All ten official UI checks and same-run same-commit type-ui proof are required.
Existing owner may fix only an observed nonsecurity T-0051 defect within the existing paths, run affected checks and one targeted browser rerun. Auth/DB/rights changes stop. Independently review actual evidence as the existing Root, resolve or preserve DL-0295 HOLD, and perform official VFC completion/local single-writer integration only when every gate passes. Otherwise report the exact missing condition; no forced completion or new product implementation claim.
Return JSON ACK with request_id, lead_uuid equal to the Root UUID and status ACK, then JSON RESULT with the same IDs, summary at most 2000 UTF-16 units, task facts, unknowns and actual evidence references/hashes/times. Separate Auth readiness, actual UI execution, independent acceptance, VFC state, existing versus new Git integration, cleanup and remaining blockers. No paid API, remote push/deploy, unrelated work or fresh general delegation.
```

최초 메시지 SHA-256은 `22965046970cb0af10f548d98908179a4c9e65170e99d9503544999052fe6e37`, 계약 JSON.stringify UTF-8 digest는 `f4b7cc2bacec2ef3526f18f880e8ee029b6d61483f5b5777575824c61c252240`이다. 로컬 정적 검사에서 계약·메시지 ID, 데이터 생성 0·쓰기 금지·비용 0·구 위임 재활성화 금지·횟수, 원본 인증 파일 해시 및 승인 기준 제품 입력 불변을 확인했다. 중앙 UI 게이트의 실제 읽기 전용 평가도 현재 run에 `type:ui` 증거가 없음을 반환했다. 기존 기능 검사는 반복하지 않았다. 모든 UI/Auth/DB·메시지 실행은 아직 NOT_RUN이다. 실제 제품 구현→새 통합 E2E는 이 기존 구현 수용 사례로 입증하지 않는다.

## DL-0294 한정 운영 승인 적용 (2026-11-07)

사용자는 아래 고정 digest의 연결·보호 정책 보완·운영 위임을 명시 승인했다. 보수적으로 최초 승인 처리 시각 `2026-11-07T05:45:51Z`부터 4시간, 만료 `2026-11-07T09:45:51Z`로 고정하며 재시작으로 연장하지 않는다. 기존 V1·V2 계약은 변경하지 않는다.

`cli.mjs dl0294 <inspect|activate|send|collect|revoke> C:/Users/kille/.vocaflow/vuda/state.json`은 정확한 Node 실행 파일·옵션·경로와 감사된 의존 해시가 일치할 때만 허용된다. `agents/policies/vuda-dl0294.json`의 독립 검토·보안 회귀 및 활성 여부를 매 접근에서 확인한다. 다른 `.vocaflow` 경로, DB 티켓, 인자 추가·환경 우회·junction·선행 코드 로드는 허용하지 않는다. 기존 Hook 설치와 Git writer는 바꾸지 않는다.

현재 최소 구현은 고정된 최초 메시지 한 건과 그 응답 수집만 지원한다. 승인 한도 3건을 모두 보내는 기능이나 임의 후속 메시지는 만들지 않는다. 기존 store의 별도 `dl0294` 기록에 한정 권한과 전송 전 예약을 원자적으로 남기며, 원격 결과 불명·저장 실패·재시작 후에도 동일 요청은 재전송하지 않는다. 응답 수신과 제품 독립 수용은 별개이며 결과는 우선 ANSWERED_UNVERIFIED로 보존한다.

IDE 프로파일은 정확한 Root/owner/PID·생성 시각·설치 실행 파일과 스레드 프로젝트·source·기존 자식 parent를 함께 확인한다. 기존 CLI UUID 인자 검사는 유지한다. `0.162.0-alpha.17.2` 조회는 Root 하나와 두 SQLite 스키마 해시에 한정되며 다른 버전·구조는 차단한다. 공식 proxy 조회 실패는 로컬 읽기 호환성 성공으로 덮지 않는다.

### 이번 한정 실행 결과

Request `63f9d3f8-9242-4b73-a4e2-60a064984cdc`는 승인된 원문·digest로 **1회 전송, 재전송 0회**다. 공식 CLI `queue --thread`를 사용했으며 resume·새 서버·새 실행자를 만들지 않았다. 실제 수신·ACK·RESULT를 정확한 Root UUID와 같은 turn으로 자동 수집했다. 조회 근거는 `LOCAL_CODEX_STORE_READ_ONLY`, 정확한 `0.162.0-alpha.17.2` 프로파일이며 공식 proxy는 계속 `TRANSPORT_CLOSED`다.

| 실제 단계 | UTC (2026-11-07) | KST | 근거 |
|---|---|---|---|
| 전송 전 원자적 예약·전달 | 06:01:05.023 | 15:01:05.023 | queue `01a1b498-a7a0-7560-ba28-7b753aaedddb` |
| Root ACK | 06:01:09.630 | 15:01:09.630 | turn `01a1b498-a95d-7a10-82b4-c7c5d948a8a4`, ACK item `msg_05eda2306ac59cde016aeebea700fc87d0a4ed2418f8dc19c3` |
| 기존 담당자 T-0051 run 2 착수 | 06:02:58.430 | 15:02:58.430 | VFC 기존 owner/자식 UUID, READY→IN_PROGRESS |
| 담당자 REVIEW 제출 | 06:05:44.231 | 15:05:44.231 | 새 증거 R2-E07~E10, IN_PROGRESS→REVIEW |
| Root 독립 HOLD 기록 | 06:08:35.788 | 15:08:35.788 | DL-0295 |
| Root 최종 RESULT | 06:08:48.660 | 15:08:48.660 | item `msg_05eda2306ac59cde016aeec07209e087d08a8d4a099a8f695e` |
| 수정 수집기 실제 결과 보존·대조 | 06:11:29.370 | 15:11:29.370 | 원문 SHA `fab6788ee3c5ac1832e4d44912aa950615ee1745cf860c0f7eee2567550463be` |

Root RESULT는 유효한 여러 줄 JSON이었다. 기존 JSONL 전용 파서가 이를 누락한 결함을 실제 기록으로 확인해, 전체 JSON 우선 파싱 후 기존 JSONL을 지원하도록 최소 수정했다. 원문·줄바꿈을 그대로 보존하고 부분 JSON 보완·다른 ID/UUID 수용은 하지 않는다. 공용 chat의 Lead 수집기는 별도 Root 권한을 사용하거나 상태를 덮어쓰지 않는다.

T-0051 교정 수용 기준은 승인 파일과 정확히 일치한다. 실제 담당자는 새로운 3파일/17 PASS(FAIL 0·SKIP 0)를 실행했으며, 기존 3파일/26 PASS는 원래 SHA와 제품 입력 불변을 확인해 재사용했다. 둘을 새 실행 43개로 합산하지 않는다. VUDA가 R2 증거 4건의 실제 파일 해시를 VFC와 대조했다. 결과 JSON SHA는 `ae303563a681f556d159a6d48ca7046a3be7f1401ec2d30f8237f269409dd30a`, 신규 단위 로그 SHA는 `d839233f03364052de50eac722d68363a23564b17ccb3b4342e85da3f39d17f8`다.

Root 독립 검토 파일 `D:/workspace/Vocaflow-AI-Control/runtime/execution-coordinator/t0051-dl0294-root-review.20261107.json`의 실제 SHA `364a36eacef5f7d7c8642b145284bd29d566aa977c43b4fe75b9ac85710c6e37`와 DL-0295 기록이 일치한다. 판정은 **HOLD**다. 필수 동일 커밋 PC UI가 NOT_RUN이고 현재 기존 경로는 실 Auth를 필요로 해 이번 제외 범위에 걸린다. 과거 CI UNKNOWN은 유지한다. 새 제품 코드·제품 커밋·제품 main 통합은 없다. T-0020은 지정 Claude의 owner/task ACK가 확인되지 않아 재결속·착수하지 않았다.

자동 검증은 수신·ACK·RESULT·응답 형식 PASS와 T-0051 REVIEW/T-0020 READY의 VFC 일치를 기록했다. 기존 검증기가 요구하는 정규 독립 참조 조건은 충족하지 못해 `INDEPENDENT_EVIDENCE_MISSING` 및 `ANSWERED_UNVERIFIED`를 보존한다. Root의 실제 HOLD 증거와 별개이며 원문을 변환해 VERIFIED로 올리지 않는다. 제품 E2E·기존 GPT ACTION_QUALITY/ADVICE_UNVERIFIED도 승격하지 않는다.

오프라인 회귀는 VUDA **211/211**, 보안·정책 **138/138**, 설정 **13/13** PASS다. 독립 보안 검토에서 발견된 PowerShell 검색 경로 문제를 고정 실행 파일·모듈 경로로 수정한 뒤 PASS를 받았다. 정확 CLI 정식 가드 허용과 변형 인자·명령 연결·DB 티켓 경로 거부도 실제 확인했다. 이후 결과 회수와 외부 차단이 확정돼 이번 한정 grant를 종료하고 정책 manifest를 비활성화했다. 기존 V1·보류 V2의 상태·digest는 동일하다(비교 digest `f65ade80e6e3b0d0090132d3579345d11613f34eefa77ad5fd96be280e626d25`).

이번 승인 이후 사용자 추가 승인·수동 복사·전달은 각각 **0회**다. Root 메시지는 1건이며 새 GPT API 호출은 0회다. 기존 Codex 세션의 모델 사용 비용은 측정하지 않았다. 사용자 목표→기존 Root→기존 담당자 실제 착수·검증·REVIEW→독립 HOLD→VUDA 결과 회수까지는 진행됐으나, 최종 제품 완료·통합·다음 업무 실행은 필수 증거/ACK 차단으로 **미수용**이다. 자동 시작·상주 운영을 설치하거나 무인 지속 실행을 입증한 결과도 아니다.

## DL-0294 제품 재개와 VUDA 전달 권한의 분리 (2026-11-07)

현재 사용자 승인 정본은 DL-0294다. 승인된 product-resume 파일 SHA-256은 `ea75b8a98143a0c6313e0c6e7abca2e321bd89747e9e097a8389659ad9734715`, T-0051의 최종 교정 수용 기준 파일 SHA-256은 `99ce8b2299d4a9cf08f2c2e829ddd990b6cdc5edcbce5f8a92e4af39a9e17b0e`다. 최초 proposed 수용 파일을 사용하지 않는다. 기존 Root/owner 구조를 유지한다. 이 승인을 새 VUDA 위임으로 해석하지 않는다.

### 현재 확인된 진전과 마지막 차단

- Root는 기존 UUID `01a1720c-2ed2-70f3-abc2-d4b149c0fbee`로 independent-review/PID 2376에 다시 등록돼 있다. T-0051은 기존 자식 `01a1ac50-c61d-7353-95d0-2dcf78a115bf`와 원래 owner에 등록됐고, 원래 작업 공간이 현재 main f4dc8729b로 복원돼 있다. 아직 VFC는 READY, 종료된 과거 run만 있으므로 새 착수로 표시하지 않는다.
- T-0051의 기존 제품·검증 증거와 Root가 수행한 현재 main 3파일/26 PASS를 재사용한다. 교정된 수용 항목 3의 공식 적용·필수 격리 PC UI·REVIEW/독립 수용은 별도 실제 증거가 필요하다. 과거 CI UNKNOWN은 보존한다.
- T-0020은 지정된 기존 Claude `7101c582-ac92-4dcf-8ed2-999a18638461`/PID 1992의 정확한 ACK 전에는 재결속·착수하지 않는다. 승인된 최소 수정은 기록 조회 실패를 미수행으로 단정하지 않고 선택 맥락을 유지한 재시도를 제공하는 두 파일 범위다. 전체 v9 완료로 확대하지 않는다.
- 현재 Root와 T-0051 자식은 CODEX_HOME D:/cx의 실제 thread 메타데이터에서 `0.162.0-alpha.17.2`/paginated/non-archived로 확인됐다. Root는 vscode, 자식은 정확한 parent_thread_id와 /root/acp_transport_recovery가 기록돼 있다. 이는 등록·기록 증거이며 현재 task 실행 증거는 아니다.
- 기존 VUDA의 Root 결속 사전 검사는 `PROCESS_IDENTITY_UNCONFIRMED`, 기존 로컬 응답 수집기는 `HISTORY_VERSION_UNSUPPORTED`를 실제 반환했다. CLI UUID 인자를 요구하는 결속 검사는 공유 IDE host를 입증하지 못하며, 검증된 0.166.0 수집 프로파일도 이 버전을 허용하지 않는다. 공식 proxy 읽기 조회는 `TRANSPORT_CLOSED`였다. 신규 서버·resume·버전 검사 해제는 하지 않았다.
- 승인 product-resume 문서는 VUDA 위임·보호 정책 변경을 명시적으로 제외한다. 또한 다른 공식 세션에서 보고된 VUDA state 경로의 PreToolUse 차단을 우회하지 않는다. 보호된 state/승인 파일 대신 다른 경로에 실행 권한을 저장하지 않는다. 아래는 **사람이 검토하는 설계 초안**이며 실행 가능한 승인 티켓이 아니다.

### 하나의 한정 승인안

제품 업무 자체를 다시 승인받는 것이 아니라, DL-0294 두 업무에 필요한 VUDA 전달·수집 권한과 최소 호환성/보호 정책 검토를 한 번에 묶는다. 대상은 기존 Root 하나이며 VUDA가 Claude나 다른 owner에 직접 일반 명령을 보내는 계약이 아니다.

변경 검토 범위는 기존 scripts/vuda의 binding/history/codex/core/cli/work-package/runtime 중 필요한 모듈, 해당 회귀 테스트, 기존 guard/제한 정책과 이 문서다. 새 서버·Coordinator·다중 프로젝트 기능은 만들지 않는다. 현재 이 호환성 코드나 가드 정책은 변경·활성화하지 않았다.

- CLI-only 검사를 없애지 않고 **별도 한정 IDE 신원 프로파일**을 검토한다. 승인 DL, 정확한 VFC owner/UUID, 실제 host PID·생성 시점·설치 실행 파일, read-only thread UUID/source/cwd/parent, 정규 경로를 함께 검증한다. 현재 등록을 복사해 임의 argv/PID를 만드는 방식은 금지한다. 프로세스만 살아 있거나 thread 기록만 존재하면 전송하지 않는다.
- 응답 수집은 정확한 0.162.0-alpha.17.2의 검증된 schema/항목 구조에 한정하고, 다른 버전·schema 변경은 계속 차단한다. Request ID·역할·순서·같은 turn·SHA 검증과 원문 보존은 유지한다. 호환성 테스트 PASS와 실제 Root 왕복은 별개다.
- Root에 승인 제품 업무를 연결하는 **명시적인 조정 권한**을 사용한다. 제품 지시를 읽기 전용 lead_status로 위장하거나, 기존 직접 owner handoff 검사를 완화하지 않는다. 기존 V2는 PENDING 그대로다.
- 보호 정책은 감사한 정확한 CLI 명령·인자·의존 코드 해시·정규 VUDA 소유 파일에만 한정한다. 일반 .vocaflow 예외, DB 승인 티켓 접근, 임의 shell/node 허용, 선행 코드 로드·명령 연결·환경/경로 변경·symlink/junction 우회는 금지한다. 필요한 정식 정책 승인이 없거나 통제가 성립하지 않으면 활성화하지 않는다.
- 승인 후 필요한 독립 검토·오프라인 회귀·정식 정책 검증을 통과해야 실제 전송할 수 있다. 첫 전송 전 실제 지원 경로가 확인되지 않으면 BLOCKED로 유지한다. 전송 결과 불명·만료·철회·계약/결속 변경은 새 전송 중단이며, 다른 경로나 새 Request ID로 반복하지 않는다.
- 한도는 승인 시점부터 4시간, Root 메시지 최대 3건(최초 연결 1건과 근거 있는 후속/다음 T-0020 연결 최대 2건), 자동 재전송 0회, 신규 GPT API 예산 $0다. 이미 실행 중이거나 완료된 업무에는 새 인계를 하지 않는다. 실제 Codex/Claude 모델 자원 사용은 별도 측정 없이는 비용 $0으로 확정하지 않는다.

고정 최초 Request ID는 `63f9d3f8-9242-4b73-a4e2-60a064984cdc`, 최초 메시지 SHA-256은 `c7f009abd79f38d9e4f509db29a32991215902f6a1e32fc032a2b14744f2ae17`, 아래 계약 초안의 JSON.stringify(UTF-8) SHA-256은 `bbee7609853974fd1157d53a4fd895ca3d799e12a58a5bc638af64243c165bd9`다. 사람의 승인 전에는 이 문서가 아무 실행 권한도 부여하지 않는다. 조건이 바뀌면 같은 digest를 재사용하지 않는다.

```json
{
  "version": "VUDA_DL0294_ROOT_CONTINUATION_DRAFT_V1",
  "status": "PENDING_USER_AND_POLICY_APPROVAL_NOT_ACTIVE",
  "project": "Vocaflow",
  "repo": "D:/workspace/Vocaflow-main-serving",
  "baseHead": "f4dc8729bd5b4eb41ea2b65cf2e47e246e387268",
  "decision": "DL-0294",
  "productResumeSha256": "ea75b8a98143a0c6313e0c6e7abca2e321bd89747e9e097a8389659ad9734715",
  "t0051AcceptanceSha256": "99ce8b2299d4a9cf08f2c2e829ddd990b6cdc5edcbce5f8a92e4af39a9e17b0e",
  "t0020PathsSha256": "4886783819b172d7cba107d8e2aa7eeccbe1d508fb8408024a13ef065a3ec900",
  "target": {
    "owner": "independent-review",
    "session": "01a1720c-2ed2-70f3-abc2-d4b149c0fbee",
    "hostPid": 2376,
    "processCreatedAt": "/Date(1793875254059)/",
    "source": "vscode",
    "codeHome": "D:/cx",
    "threadVersion": "0.162.0-alpha.17.2"
  },
  "tasks": [
    "T-0051",
    "T-0020"
  ],
  "durationHoursAfterApproval": 4,
  "maxRootMessages": 3,
  "automaticResends": 0,
  "newGptApiBudgetUsd": 0,
  "existingT0051Actor": {
    "session": "01a1ac50-c61d-7353-95d0-2dcf78a115bf",
    "parent": "01a1720c-2ed2-70f3-abc2-d4b149c0fbee",
    "owner": "admin-restructure-20261019"
  },
  "existingT0020Actor": {
    "session": "7101c582-ac92-4dcf-8ed2-999a18638461",
    "pid": 1992,
    "owner": "learning-map",
    "explicitAckBeforeRebind": true
  },
  "actions": [
    "ONE_DL0294_CONTINUATION_TO_EXISTING_ROOT",
    "RESULT_COLLECTION_AND_INDEPENDENT_COMPARISON",
    "EVIDENCE_BOUND_FOLLOWUP_OR_T0020_CONTINUATION_WITHIN_SAME_DL"
  ],
  "policyReviewScope": [
    "Existing VUDA state access only through audited exact CLI and canonical VUDA owned files; no general .vocaflow exception or DB-ticket access",
    "Add exact IDE-host identity profile using signed DL, VFC binding, verified live host and readonly thread metadata; preserve native CLI checks",
    "Add explicit root-coordination approval scope; never disguise it as read-only status or bypass direct-task-owner gate",
    "Pin the exact 0.162.0-alpha.17.2 reader schema/profile; reject unknown versions or schema drift"
  ],
  "activationRequirements": [
    "Required policy/user approvals and independent review pass",
    "Exact command/dependency hashes and canonical unaliased paths verified",
    "Target, actor, DL, contract and message hashes verified immediately before send",
    "Record reservation atomically before queue; after uncertain send only collect, never resend"
  ],
  "exclusions": [
    "V2 activation or alteration",
    "New Root/Lead/owner/session/Teams",
    "Forced resume or takeover",
    "T-0002 handoff or unrelated TASKs",
    "DB/Auth/security/rights/deployment changes outside narrowly reviewed VUDA policy",
    "Paid API calls",
    "Arbitrary source preloads/argument chaining/state path redirection",
    "General guard weakening or manual state/ticket forgery"
  ]
}
```

최초 Root 전달 원문:

```text
VUDA scoped continuation of USER-APPROVED DL-0294. Request ID: 63f9d3f8-9242-4b73-a4e2-60a064984cdc. Recipient: existing Root 01a1720c-2ed2-70f3-abc2-d4b149c0fbee; retain current Root/data-contract/Claude/owner/main-writer roles.
Read the approved product-resume.20261107.proposed.json only if SHA-256 ea75b8a98143a0c6313e0c6e7abca2e321bd89747e9e097a8389659ad9734715 matches and DL-0294 is still APPROVED. Its PROPOSED_NOT_APPROVED label is historical; authority comes from the exact approved DL, not this VUDA message.
T-0051 first: use existing owner admin-restructure-20261019 and already-designated existing child 01a1ac50-c61d-7353-95d0-2dcf78a115bf. Check existing start/run/results before any direction; do not duplicate an in-progress handoff. Preserve existing branch and restored worktree. Apply only the corrected acceptance file t0051-local-fast-acceptance.20261107.corrected.json SHA-256 99ce8b2299d4a9cf08f2c2e829ddd990b6cdc5edcbce5f8a92e4af39a9e17b0e via official procedures; it supersedes the old proposed acceptance file. Reuse valid integrated implementation/evidence and the 26 current-main offline checks; run only genuinely missing scoped checks and approved existing isolated PC UI checks. No actual Auth/DB/browser login. Use official REVIEW, genuinely independent acceptance and the existing single writer's local integration. No fabricated completion or CI PASS.
After independently supportable T-0051 results, proceed to T-0020 only within DL-0294: existing Claude 7101c582-ac92-4dcf-8ed2-999a18638461/PID1992 must explicitly ACK its owner/task and match live metadata before rebind/start. Do not substitute another session. Only the approved path patch SHA-256 4886783819b172d7cba107d8e2aa7eeccbe1d508fb8408024a13ef065a3ec900 and read-error uncertainty/retry preserving selected task/context are in scope. Preserve v6.2 single-map canon, valid v9 boundaries and the prohibition on 54 simultaneous decisions. This one correction does not complete every v9 criterion.
Do not activate old VUDA V2, send T-0002 again, create sessions/owners/Teams/Coordinator, force resume, modify guards/credentials, call paid APIs, access real Auth/DB, deploy or push remotely. Respect any denied tool action; never retry it through an alternate path. Missing authority/ACK/evidence blocks only that step.
First return JSON ACK {"request_id":"63f9d3f8-9242-4b73-a4e2-60a064984cdc","lead_uuid":"01a1720c-2ed2-70f3-abc2-d4b149c0fbee","status":"ACK"}. Then report actual owner acceptance/start, scoped verification, independent acceptance, Git commit/integration and remaining blockers separately. Return JSON RESULT with the same IDs, summary <=2000 UTF-16 units, facts:[{task_id,status,commit}], unknown:[], evidence_origin and evidence_refs. One SHA per commit field; cite actual artifacts/hashes/times. ACK or claimed completion is never independent product acceptance.
```


## 운영 복구 관문 — 권한 검토 대기 / 실제 제품 E2E 미수용 (2026-11-07)

현재 V1 8건 읽기 계약과 보류된 V2의 terms/digest는 그대로 보존한다. 아래 복구안은 V2 활성화나 제품 착수 승인이 아니다. 새 메시지·유료 API·owner 재결속·OS 자동 시작·제품 작업은 실행하지 않았다. HFP의 권한·저장소는 이 패키지에 포함하지 않는다.

### 실행 조직과 제품 범위의 통합 결정

기존 Lead `01a18b1f-557c-7a83-afb7-27129d09e4ef`의 PID 16360·codex 실행 파일·UUID 및 data-contract 결속은 일치한다. 반면 전역 `codex-execution-lead`의 current_session은 null이다. 과거 제품 재개 역할 기록은 현재 전역 권한을 부여하지 않는다. Root `01a1720c-2ed2-70f3-abc2-d4b149c0fbee`의 등록 PID 14516은 발견되지 않았고 binding 조회는 LEAD_BINDING_CHANGED다. 이는 현재 연결 실패이며 세션 종료를 증명하지 않는다. Claude 프로세스 4개는 존재하나 공식 owner PID와 대응되지 않는다. 기존 team-pilot-lead와 final-product의 현재 연결은 미입증이다.

| 대상 | 기존 구현·증거 재사용 | 지금 필요한 공식 결정 |
|---|---|---|
| T-0020 / learning-map | 최신 v6.2 단일 지도, T-0159·T-0186 완료, 기존 공간 2곳 | v9와 최신 화면 사이 실제 미충족 행동·허용 파일·기존 Claude owner 결속을 함께 확정. 예전 지도 엔진 재생성 금지 |
| T-0051 / admin-restructure | 기존 최종 f67807c79669305b1ed2cad39f086bec37e6647b와 f3ad5fb09d6b382594b5e64aa4e573ac964362e2 모두 main 포함, scoped PASS | 기존 결과의 수용/READY 정합화 여부. 당시 CI UNKNOWN과 현재 LOCAL_FAST를 구분. 새 제품 구현 근거는 미입증 |
| T-0005 / r0-learning-journey | main completeChapter 구현·계약 테스트, 기존 공간 | 실제 Auth/DB 저장 NOT_RUN. 격리 환경·fixture·정리·브라우저 검증 계약과 독립 승인 필요 |
| T-0002 / data-contract | 유효 Lead·지정 공간, 이미 전달한 인계 | 기존 인수/착수 상태와 문서 대조표만 확인. ACK_PENDING을 RUNNING으로 바꾸거나 새 인계를 보내지 않음 |
| Knowledge / final-product | T-0084 KPI·T-0085 표시 완료, T-0006 통합·리뷰 완료 | Knowledge 금지 범위를 보존한 공식 정책/수정 권한 결정. 실제 오염 UNKNOWN, DB/Auth 조사는 별도 |
| T-0001·T-0003·T-0146 | 목표 문서·기존 검증·정답 지연 구현 등 재사용 | 각각 직접 제품 범위 아님 / 배포·승인·실행자 공백 / DBwrite·담당자 및 실제 잔여 범위 미확정 |

즉시 착수 입증 0건은 제품 일이 없다는 판정이 아니다. T-0020은 제품 범위와 실행자 정합화, T-0005는 실환경 검증 계약, Knowledge는 공식 수정 권한이 남아 있다. T-0051은 이미 구현된 결과를 중복 개발하면 안 된다. 새 메시지 횟수나 GPT 예산만 늘려서는 이 조건이 해소되지 않는다.

### 하나의 종합 승인·복구 패키지

- **A / 현재 AUTO:** 로컬 정본 분석·기존 근거/4A 재사용·새 전송 없는 기존 요청 관측. 유료 GPT는 포함하지 않는다. 복잡한 모델 판단이 필요해도 별도 비용 권한 전에는 기존 자문과 로컬 분석까지만 수행한다.
- **B / 승인 요청 가능한 정확한 단계:** 검증된 기존 data-contract Lead에 통합 운영 검토 1건을 보내 실제 ACK/RESULT·권한 근거를 수집한다. Root/Claude 직접 연락·복원·재등록·제품 착수는 포함하지 않는다. 현재 Root 경로, 실행 Lead 권한 주체, 기존 Claude/owner 대응, T-0020의 실제 잔여 행동과 공간, T-0051 기존 수용, T-0002 기존 인수를 하나의 결정 목록으로 요청한다. 새 유료 예산은 $0, 자동 재전송은 0회다. 정확한 원문·Request ID·결속·메시지 해시·만료는 기존 VUDA commands의 별도 PENDING 1회 승인에 고정한다. 기존 V1/V2를 덮어쓰지 않는다.
- **조건부 일반 제품 위임 / 미승인 설계:** 공식 권한자가 확정한 기존 owner/세션·TASK 계약·공간·잔여 수용 항목·파일과 단계에만 한정한다. 현재 구현의 V2는 한 Lead의 직접 owner 범위만 지원하며 Root/Claude 다중 owner 위임이나 세션 복원을 지원하지 않는다. 따라서 기존 V2 승인만으로 T-0020을 실행할 수 있다고 표시하지 않는다. 현재 미확정 대상을 포괄 승인하거나 digest를 사후 변경하지 않는다. 실제 대상이 확정되면 그 정확한 범위의 관리형 권한 검토와 사용자 위임을 같은 승인 패키지에 결속해야 한다. 범위 안 후속 메시지는 횟수·기간 내 별도 재승인 없이 처리하되, 최초 인계 중복·불명확 전송 재시도는 금지한다.
- **C / 기존 필수 승인 유지:** DB/Auth·보안·권리·배포·예산 확대·관리형 정책·owner 재결속·PC 자동 실행은 일반 제품 위임과 분리한다. 공식 Root의 계약/중요 설계 결정과 사용자의 실행 위임은 서로 대체하지 않는다. 현재 이런 변경은 모두 미실행이다.

한 번의 읽기 운영 검토가 실제 제품 개발 성공은 아니다. 그 결과가 있어야 정확한 복원·제품 계약을 정할 수 있다. 응답이 없거나 권한을 입증하지 못하면 해당 복구 단계만 BLOCKED이며 강제 resume·대체 owner 생성·후속 연락으로 확장하지 않는다. 취소/철회는 기존 Core의 hold/reject와 미전송 차단을 사용하고, 승인 만료·결속/계약 변경·횟수 소진 시 전송하지 않는다. 실제 수신·ACK·담당자 처리·착수·검증·통합을 별도 기록한다.

관문 1의 고정 초안은 Request ID `d303f7a8-faf2-4abf-b790-155212878a1e`, 원문 SHA-256 `423e6614c58ee86da860f8ded64c6f7c1f44efc9a5d5f010adc915c89f8302df`, 승인 digest `0a82f35396469030d4ec9439f8a1a1693c4b20e04ed6ee2f7c27ed4e46c6d53f`다. 대상 결속 해시는 `9e93abdb9aa11182c5bb5acad651fd3b7d706c1615633af2c9069647343faa41`, 만료는 **2026-11-07 16:54:43.726 KST / 07:54:43.726 UTC**다. 기존 store의 `commands` 원문과 `recoveryReviewDraft`를 사용하며 상태는 AWAITING_APPROVAL, 전송 0회다. 승인 직전 고정 TASK 계약과 결속·원문·만료를 재확인하고, 불일치하면 보내지 않는다. 이 요청은 기존 16건/$0.30 V2와 독립된 읽기 검토 1건이며 관리형 권한은 변경하지 않는다.

### 지속 관측의 최소 보완

`node scripts/vuda/cli.mjs operate <패키지 ID> --observe [--once]`는 기존 승인과 연결된 **이미 전송한 요청의 응답 조회 및 VUDA 상태 기록**만 수행한다. 파일/DB 불변인 `collect-receipt --read-only`와 다른 모드다. QUEUED 승인 명령도 보내지 않으며 자동 GPT 호출과 새 근거 질의·제품 인계를 차단한다. 동시에 observeOnly와 새 질의/GPT 인자를 지정하면 오류다. 기존 위임의 활성/만료 조건은 계속 적용한다.

기존 패키지의 수집 대상에서 STARTED/VERIFIED가 누락돼 착수 후 완료 응답을 놓칠 수 있던 결함도 보완했다. 이미 전송된 STARTED/VERIFIED 요청은 재시작 뒤에도 계속 조회한다. ACK·Agent의 완료 주장만으로 승격하지 않고 기존 Core의 VFC run·커밋·통합·검증 근거 대조를 유지한다. 해당 완료 흐름의 회귀 검증은 MOCK이며 실제 제품 완료 수용은 아니다.

변화 없는 관측은 15초에서 60초로 간격을 늘리고 동일 보고를 반복 알림하지 않는다. SIGINT/SIGTERM은 타이머 대기 중에도 중단할 수 있다. 재시작 기록은 이전 run/state/마지막 관측 시점을 유지한다. 죽은 프로세스 복구 원인, 절전·장시간 지연 중 실제 실행은 UNKNOWN이다. 시계 역행은 중단하고, 관측 공백 후에도 만료를 먼저 검사한다. 네트워크/수집 예외는 ERROR를 보존하고 무한 재시도하지 않는다. PC 재부팅·전원 손실·실제 네트워크 장애는 아직 미검증이며 OS 예약 작업·자동 시작 정책은 변경하지 않았다.

실제 CLI 자식 프로세스 두 번의 `--observe --once` 실행/재시작에서 신규 전송 0·API 원장 불변·V1/V2 전체 불변·VFC 세 정본 불변을 확인했다. 이는 관측/정상 재시작만 PASS이며 제품 실행과 PC 장애 복구의 PASS가 아니다. 제품 E2E·다음 제품 자동 연결·사용자 중계 감소 효과는 아직 미수용이다.

## 실전 전환 패키지 — V2 승인 준비 / 제품 E2E BLOCKED (2026-11-07)

기존 V1 읽기 위임을 확대하거나 소진된 메시지·유료 호출 승인을 재사용하지 않는다. `executionDelegation`은 같은 VUDA store 안의 별도 **PENDING** 계약이다. 모델 응답·4A 계획·등록 PID만으로 활성화하지 않는다. 관리형 실행 권한 변경은 `PR_AUTOMATION_POLICY.md` §1과 사용자 명시 승인 경계를 유지한다. 이번 로컬 구현 자체는 V2 활성화 승인이 아니다.

### 하나의 계약과 단계별 실제 권한

- 대상은 실제 식별된 기존 Codex Lead 한 세션, TASK 범위는 제안 시 고정한 기존 TASK/계약/owner/세션 목록이다. 기간 최대 12시간, 메시지 최대 30건이며 실제 승인안은 더 작게 고정한다. 원래 V1 계약과 예약 횟수는 독립 보존한다.
- `OPERATIONS_REVIEW`가 첫 메시지다. 기존 Root·Lead·Claude AI-Control의 역할, 연결 가능한 기존 owner/작업 공간, 합법적 재연결 조건, 미충족 계약과 중복, 공식 권한자의 결정이 필요한 사항을 한 번에 묻는다. 기존 Knowledge·T-0005·T-0020 조사 결과를 checkpoint로 함께 제공한다. 새 Root/Claude 연락·세션 생성·owner 재결속은 허용하지 않는다.
- 일반 상태/근거 조회, `PREPARE_WORK`, `EVIDENCE_FOLLOWUP`, `TASK_HANDOFF`, `REWORK`를 구분한다. 준비 요청은 제품 착수 승인이 아니다. 새 결과의 형식 결함 후속 조회는 TASK당 1회이며, 원래 FAIL을 사후 PASS로 변경하지 않는다. 이미 답변한 과거 조사는 재전송하지 않는다.
- 제품 인계 전에는 공식 운영 검토의 실제 수신/ACK/RESULT와 현재 정본을 대조해 **직접 owner 범위만** 확인한다. 이는 Root 권한이나 전역 정책 수용이 아니다. 유효한 기존 owner/세션·Git 작업 공간·계약·의존성·db_scope=none·필수 승인 없음·미충족 수용 항목·해시 일치 증거·검토된 정확한 파일/단계가 모두 필요하다. 보호 파일·DB/Auth/보안/권리/배포·계약 밖 변경은 차단한다.
- `reviewPlan`은 로컬 정본 검토 기록이며 사용자 승인이나 GPT 품질 수용이 아니다. 실제 증거 파일의 출처/해시, 현재 main/계약, 실제 수용 항목 인덱스와 작업 공간을 확인해야 한다. `remainingScopeVerified:false` 상수 대신 이 검토 결과를 검사한다. TASK_HANDOFF는 기존 인계가 있으면 새 ID로도 반복할 수 없다. REWORK는 실제 선행 응답과 독립 실패 검증 기록이 필요하다.
- 전송 직전에 실제 결속·기간·계약·정확한 메시지·예약 횟수를 다시 확인한다. CLI 호출 전에 동일 원자적 트랜잭션에서 메시지를 예약하며, 결과 불명확·재시작·시간 초과에도 재전송하지 않는다. 철회는 미전송 요청부터 차단하고 기존 Agent나 이미 인수한 업무를 강제 종료하지 않는다.
- 제품 결과의 실제 ACK/RESULT, 인수 이후 VFC run, TASK 완료·보고 커밋·main 포함·검증 증거가 함께 맞아야 해당 TASK 완료를 검증한다. 제품/교육 효과의 최종 수용은 계속 별도다. 구현되지 않은 기능이나 실제 학습 효과를 추정하지 않는다.

### GPT 비용 위임과 판단 경계

공식 [Terra 모델 문서](https://developers.openai.com/api/docs/models/gpt-6.1-terra)와 [요금표](https://developers.openai.com/api/docs/pricing)를 2026-11-07 확인했다. Standard 입력/캐시 읽기/30분 쓰기/출력은 백만 토큰당 $1/$0.05/$1.25/$5이며 medium 추론을 지원한다. 입력 32,000·출력 8,192의 보수적 최악 비용은 **$0.08096/회**다. 추론 토큰은 출력 예산 안에서 처리하며 Fast·12시간 캐시·모델 자동 전환은 사용하지 않는다.

V2 승인안은 선택적으로 Terra medium 판단 최대 3회, 요청당 $0.10, 위임 총액 $0.30을 포함한다. 실제 승인 시 제시한 누적 일/월 예약 상한을 추가 적용한다. 기존 원장과 같은 UTC 예산 시계를 명시하고 이전 예약·UNKNOWN 비용을 보존한다. 모델·형식·업무·토큰·단가·횟수·금액을 모두 검사하며, 전역 예약 직후 HTTP 직전에도 철회·기간·현재 TASK 계약을 재검사한다. HTTP 전 차단과 네트워크 후 결과 불명을 구분하고 예약은 임의 환불하지 않는다. 실제 청구액이 없으면 UNKNOWN이다.

운영 검토의 새 응답이 생기면 그 해시당 1회만 복잡한 판단을 요청할 수 있다. 단순 상태 조회는 코드로 처리한다. API를 쓰기 전에 기존 delegate·근거 검증·원문 보존 경로를 그대로 사용하며, 미검증 prose를 실행 권한/사용자 승인으로 바꾸지 않는다. 이전 ADVICE_UNVERIFIED/ACTION_QUALITY UNKNOWN도 보존한다. V2가 PENDING이면 새 API를 호출하지 않는다. 키·로컬 비밀 설정을 변경하거나 출력하지 않는다.

### chat 독립 운영과 재시작

`node scripts/vuda/cli.mjs operate <패키지 ID> [--once]`는 기존 CLI의 별도 로컬 실행 모드다. 서버·Coordinator·Windows 서비스·예약 작업을 만들지 않는다. chat 종료와 독립되며, 기존 원자적 store 안의 실행 lease로 중복 프로세스를 차단한다. 실행 PID가 살아 있으면 다른 runtime을 시작하지 않고, 죽은 실행자의 lease는 같은 트랜잭션에서 복구한다. store writer 잠금이나 Agent 잠금을 강제로 삭제하지 않는다. 남아 있는 writer 잠금 등 불확실한 장애는 BLOCKED로 보고한다.

동일 명령·API 예약은 재시작해도 소진 상태를 유지한다. 승인 만료/철회/stop 시 새 dispatch를 막고 runtime을 종료한다. 절전·장애 후에는 현재 시각을 먼저 검사한다. 이미 시작한 외부 호출의 결과 보존과 기존 Agent 업무 강제 종료를 혼동하지 않는다. PC 재부팅 자동 시작은 **설정하지 않았으며 미검증**이다. Task Scheduler 설치·로그온/전원 정책 변경은 별도 사용자 승인이 필요하다.

로컬 실제 시험은 기존 읽기 승인으로만 수행하고, 새 일반 실행/GPT 위임은 사용자 승인 전 PENDING으로 남긴다. 오프라인 제품 인계·실행·결과 검증 테스트는 MOCK이며 실제 제품 E2E PASS가 아니다. 현재 유효한 제품 인계 대상이 입증되지 않았으므로 실제 제품 착수·완료 수용은 BLOCKED다.

실제 독립 CLI 프로세스 두 번의 종료/재시작과, 별도 chat 종료 후 `operate`의 주기 증가를 확인했다. 메시지 예약과 유료 사용 원장은 불변이었다. 이는 정상 프로세스 재시작 검증이며 PC 전원 차단·절전·실제 네트워크 장애 검증으로 확대하지 않는다.

## 목표 패키지 운영 — 로컬 연결 / 실제 제품 E2E 미수용 (2026-11-07)

`scripts/vuda/work-package.mjs`는 기존 Core·원자적 store·Responses 자문/근거 검증·4A planner·Codex 전송·ACK/RESULT 수집을 연결한다. 새 서버·Coordinator·TASK·owner를 만들지 않는다. 저장은 기존 VUDA state의 `workPackages`와 기존 `commands`를 쓴다. VFC/Git 정본과 DB 승인 티켓은 변경하지 않는다.

- **AUTO:** 목표에 연결된 실제 TASK의 최신 상태·계약·의존성·실행자·작업 공간·기존 인계를 확인하고, 차단 업무를 보존한 채 다른 후보를 평가한다. 검증된 기존 GPT 근거와 4A 계획은 재사용하며 GPT ACTION_QUALITY와 규칙 기반 계획 성공을 분리한다. 기존 응답이 있는 업무는 재질의하지 않는다. 다른 코드의 HEAD 변경만으로 동일 질의를 다시 보내지 않는다.
- **DELEGATED_EXECUTION:** 새 기간제 계약은 기본 PENDING이다. 현 구현의 새 위임 범위는 고정 템플릿의 **읽기 전용 상태/근거 질의만**이다. 대상 UUID·프로세스/VFC 결속 해시·TASK별 계약·최대 12시간·최대 20건·API 예산 $0·감사 기록·철회를 고정하고 digest에 대한 로컬 approver의 명시 결정 후 활성화한다. 이는 관리형 승인 경계를 바꾸는 기능이므로 이번 구현 지시나 과거 소진된 1회 승인을 활성화 근거로 사용하지 않는다.
- **기존 업무 인계:** 이미 해당 메시지에 승인된 QUEUED 명령만 기존 Core의 계약 검사와 전송 가드로 이어 간다. 기간제 읽기 위임을 일반 제품 개발 인계·재작업 권한으로 확대하지 않는다. 후속 V2 경로는 위의 별도 계약·공식 검토·정본 계획·명시 승인 조건을 따른다.
- **HUMAN_APPROVAL / HUMAN_DECISION:** DB/Auth·보안·권리·배포·관리형 정책·예산 확대·실행자 권한 변경, 최상위 목표·중요 교육 설계·사업 방향·최종 사업 수용은 자동 생성하지 않는다. GPT는 기존의 정확한 1회 비용 승인 경로만 재사용하고, 새 기간제 메시지 위임은 유료 호출을 허용하지 않는다.

PowerShell에서 UTF-8 JSON을 stdin으로 전달한다. `node scripts/vuda/cli.mjs package`의 action은 `open/get/run/propose/decide/stop`이며, chat에서는 같은 JSON을 `/package ` 뒤에 입력한다. 예시(새 메시지·API 호출 없음):

```json
{"action":"open","id":"vocaflow-continuity","goal":"승인된 제품 개발의 연속성 확보","taskIds":["T-0005","T-0020","T-0084"]}
```

`run`은 기본적으로 정본 분석과 연결된 기존 요청 수집만 한다. 선택적 `gptRequest`도 기존 delegate의 정확한 request ID·단가·누적 예산·중복 방지 검사를 통과해야 한다. 호출 전에 예약하며 실패·저장 오류·재시작 시 자동 재호출하지 않는다. 승인된 자문이 없으면 GPT 단계만 BLOCKED다. 운영 패키지 `VUDA-GOAL-CONTINUITY-20261107`은 기존 Terra 판단과 4A 계획 3건을 재사용했다. API 재호출은 없다.

위임 제안은 `{"action":"propose","id":"...","expires":"UTC ISO 시각","maxMessages":8}`로 만들고, 승인은 `{"action":"decide","id":"...","digest":"제시된 정확한 digest","decision":"approve"}`다. 사용자의 별도 명시 승인이 선행해야 한다. `decision=revoke`는 미전송 명령을 즉시 차단한다. `stop`은 패키지를 멈추고 위임을 철회한다. 이미 전송된 요청의 취소나 원격 Agent 강제 종료는 하지 않는다. 횟수 예약은 실제 CLI 호출 전에 기존 store 트랜잭션에서 이뤄지고, 불명확한 CLI 결과도 예약을 소진한다. 만료·철회·변조·결속/계약 변경은 전송 전 차단한다.

실행 중인 `chat`의 기존 15초 주기는 패키지별 분석·수집·허용된 다음 질의를 이어 간다. 프로그램 종료·재부팅 뒤 실행 중이라고 표시하지 않는다. 다음 chat/run에서 기존 기록을 읽어 이어 갈 수 있지만 전송 예약이나 유료 호출 예약을 재실행하지 않는다. READY와 살아 있는 PID만으로 착수를 인정하지 않으며, owner의 유효한 연결·작업 공간·실제 잔여 범위·승인·중복 여부를 별도 확인한다. 완료된 TASK는 재개하지 않는다.

현재 실제 포트폴리오에서는 READY 6건 모두 실행 필수 조건이 부족하다. Knowledge/final-product 연결, T-0020 v9/v6.2 범위 및 owner, T-0005 실환경 승인 차단을 보존한다. 관리 코드의 오프라인 실행 성공은 제품 착수·AC8·전체 자율 E2E 성공이 아니다. 새 handoff의 ACK와 그 이후 실제 VFC run, 완료·main 포함·증거를 함께 확인할 때만 새로운 TASK 완료 검증으로 분류하며, 제품·교육 효과 수용은 계속 별도다.


## 공식 담당자 계약 검토안 — 준비 완료 / 전송 BLOCKED (2026-11-07)

이번 단계는 기존 Knowledge 조사와 4B 증거를 재사용한 **읽기 전용 계약 검토 준비**다. 소스·ACK·증거 해시 조사를 반복하거나 제품 변경을 시작하지 않는다. 이전 PARTIAL·ANSWERED_UNVERIFIED·실제 오염 UNKNOWN·AC1 PARTIAL·GPT ACTION_QUALITY UNKNOWN은 유지하며 이 단일 사례를 범용 판단 성공으로 확대하지 않는다.

### 담당자와 실행 경계

VFC owner `final-product`의 공식 역할은 기존 Claude 제품 구현·통합 담당이다. 등록 세션은 `c513ff5b-86ef-44a3-8efd-7925a229614b`, PID 23116, worktree `d:/workspace/vocaflow-final-product`다. 이번 로컬 확인에서는 해당 PID와 worktree가 없었다. 따라서 **등록 정보는 존재하지만 현재 활성·접근 가능한 세션은 미확인**이다. 이 PC에서 발견되지 않았다는 사실로 원격 세션까지 종료됐다고 단정하지 않는다. 이 owner의 등록 TASK 28건은 모두 COMPLETED이며 현재 진행/READY 작업은 없다. VUDA의 실제 수용된 Codex Lead 경로를 Claude final-product의 승인된 직접 연결로 간주하지 않는다. 새 담당자·세션·서버를 만들거나 강제 resume하지 않는다.

T-0084 계약 해시 `dbaf21b354192d3e339ed4df6d1bba755c75d73f6b8d4cf9bc321bb2914e11c4`의 owner는 final-product, db_scope=none이다. T-0006 계약 `723cbf63d0a96442da5b600481b3d90c1672acebfc51a75cc32e5d1d6510ef68`의 owner는 data-contract다. 둘 다 Knowledge 수정이 금지돼 있다. T-0085 계약 `ad0b771efa09daa782b02283bb42a36cfd08aa2163fd94921de40755a343a743`은 같은 final-product의 표시 개선에 한정되고 protocol/vnext-server/API/SQL 수정은 금지한다. 이번 지시의 로컬 읽기 전용 계약·계획 검토는 가능하지만 이 사실이 제품 경로 권한이 되지 않는다.

중앙 `lib/tasks.mjs`의 `amendTask`는 owner를 요구하며 금지/HIGH 경로를 일반 보완으로 열지 않는다. COMPLETED 정정은 결속된 독립 리뷰의 검증 커밋에 존재하는 테스트·고정 자료 리터럴 경로 정정만 허용한다. **T-0084의 Knowledge 제품 경로 추가는 현재 일반 amend 명령으로 처리할 수 없다.** Root 승인이라는 문구만 붙여 이 제한을 우회하거나 정본 JSON을 직접 편집하지 않는다. 정식 계약 처리 경로·권한의 결정은 기존 공식 Root와 final-product 책임 체계에 상신할 사항이며, 현재 그 변경 절차를 실행할 권한은 없다.

### 재사용 기능과 검토할 기대값

`parseAccountRegistry` → `classifyAccount`는 기존 internal registry·admin/curator 역할·명시 external_verified·unknown을 구분한다. internal/역할 분류가 외부 등록보다 우선하고, 내부 도메인 힌트만으로 내부/외부를 확정하지 않는다. 서버 `fetchAccountCohort/cohortOf`와 `verifiedOnly`는 명시 외부 집합과 조회 실패(unavailable)를 이미 구분한다. 이 함수의 실제 호출은 Auth 관리자 조회를 수반할 수 있으므로 이번에는 호출하지 않는다. Knowledge에 연결 가능한지는 실제 로더 호출자·서버 권한·RLS·실패 전달을 공식 담당자가 확인해야 하며, 재사용을 구현 확정으로 기록하지 않는다.

아래는 **기존 규칙에서 확인한 기준과 Knowledge 적용 시 검토할 회귀 기대값**이다. 새로운 Knowledge 정책이나 실행 승인이 아니다. 계정 cohort를 효과 표본의 필수 조건으로 삼는 최종 계약은 공식 Root/final-product의 확인 대상이다.

| 입력 조합 | 기존 정본/코드에서 확인한 기준 | Knowledge 회귀 검토 기대값과 미확정 경계 |
|---|---|---|
| 명시 외부·일반 입력·적격 독립 수행 | 관리자 verified 집합은 포함; 효과의 기존 적격 조건은 별도 | 둘 다 충족할 때만 포함 후보. Knowledge cohort 적용 계약 확인 필요 |
| 내부 registry 또는 admin/curator·일반 입력 | 실사용 지표에서 제외, 외부 등록 충돌도 내부 우선 | 효과 표본 제외 후보. 현재 synthetic=false만으로 제외가 입증되진 않음 |
| 미분류 계정·일반 입력 | unknown이며 verifiedOnly에 포함되지 않음 | UNKNOWN을 보존하고 검증 외부 표본에 더하지 않는 계약 검토 |
| 외부를 포함한 어떤 계정 + synthetic=true | 효과 적격에서 제외 | 기존 제외 유지; 외부 등록으로 synthetic을 덮지 않음 |
| 어떤 계정 + preview=true | 조사한 Practice 쓰기 경로가 synthetic을 OR | 해당 경로의 제외 상속 검증; 다른 preview 경로까지 자동 일반화하지 않음 |
| 외부 + 도움/해설/시각/과제 결속 부적격 | 기존 effect-signals 자격 조건에서 제외 | cohort 적격이 기존 제외 규칙을 우회하지 않음 |
| cohort 조회 오류·잘림·설정 오류 | 관리자 cohort는 unavailable/null이며 전체 허용·0으로 대체하지 않음 | Knowledge도 실패를 명시할 계약 필요; 현재 그렇게 구현됐다고 주장하지 않음 |
| userId/계정 lineage 누락·불일치 | 검증 외부 집합과 연결할 근거가 없음 | 포함을 승인하지 않고 정확한 누락·UNKNOWN 보고; 실패 전달 방식은 계약 검토 대상 |

완료 조건 후보는 승인된 계정 정책이 **실제 운영 호출이 있는 Knowledge 입력 경로**에 연결되고, 위 조합과 기존 synthetic/preview/독립 수행 제외가 같은 fixture에서 입증되는 것이다. 단위 fixture·실제 호출 연결·DB/Auth 실환경 증거·실제 오염 판정은 별개다. 현재 런타임 호출이 발견되지 않은 evaluateProtocol을 억지로 제품 경로로 만들어 검증하지 않는다. 합성 판정 함수·G2/SQL·T-0085 라벨·기존 KPI는 검토안의 변경 대상이 아니다.

### 미전송 공식 검토 요청 초안

수신자: 기존 final-product 책임자. 계약 권한 판단: 기존 공식 Root. 대상은 T-0084 항목 3과 연결된 Knowledge 입력 정책 검토이며 실행/재개 지시가 아니다.

> 기존 T-0084·T-0006·T-0085 완료 범위와 금지 경로를 유지한 채, Knowledge 효과 입력에서 계정 lineage/cohort를 필수로 확인할지 검토해 주세요. 기존 VUDA 조사와 T-0084 수용 항목 3, account-classification/account-cohort, 실제 effect-signals/listApplications 호출 경로를 근거로 사용하고 이미 확인한 KPI·커밋·ACK는 반복 조사하지 마세요.
>
> 반환할 사항: (1) 기존 계정 분류 정책 중 Knowledge에 적용할 조항과 미확정 사항, (2) 실제 호출자·권한·실패 처리 확인 결과, (3) 위 회귀 조합의 승인 가능한 기대값 또는 UNKNOWN, (4) 기존 완료 TASK와의 중복 및 금지 경로 충돌, (5) 기존 일반 amend로는 처리할 수 없는 범위를 정식으로 검토할 권한자·절차, (6) 변경이 필요하다면 정확한 최소 경로와 독립 수용 조건. 지원되는 절차를 확인하지 못하면 BLOCKED로 보고하세요.
>
> 코드·계약·VFC 상태·DB/Auth·배포 변경, TASK 생성/재개, 추가 Agent 연락은 하지 마세요. 근거 ID·SHA·관측 시점과 확인된 사실/추론/UNKNOWN을 나누어 답변하세요. 이 요청은 제품 구현·범위 변경·사용자 승인·AC1 수용을 부여하지 않습니다.

초안은 전송 승인이 아니며 실행 가능한 전송 예약도 만들지 않았다. 선행 조건은 **기존 책임자의 현재 접근 가능한 공식 연결과 신원·권한 확인**이다. 그 경로가 확인된 다음에만 정확한 대상·메시지·1회 범위에 대한 명시 승인을 요청한다. 현재는 활성 연결 미확인으로 전송 BLOCKED이며 승인만 받아도 이 조건이 해소되는 것은 아니다. 실 DB/Auth 오염 확인은 별도 SELECT 전용 대상·질의·개인정보 최소화 승인으로 분리한다.

다음 독립적인 사용자 대리 검증 후보는 기존 **T-0005 / r0-learning-journey / BLOCKED**의 환경 차단 판단이다. 기존 VFC에는 로컬 Supabase 환경 부재로 격리 E2E를 판정하지 못한 기록과 해제 조건이 있다. 다음 검증은 그 기록·계약을 재사용해 실행 가능한 다음 행동과 필요한 권한을 구분하는 읽기 전용 판단이며, DB 접속·설치·QA 재실행·메시지·TASK 재개는 포함하지 않는다. 이번에는 후보만 선정했고 해당 검증을 실행하거나 성공으로 기록하지 않았다.

## Knowledge 계정 lineage 독립 조사 및 응답 형식 보완 — 2026-11-07

현재 조사 판정은 **소스상 cohort 제외 공백 확인 / 실제 오염 UNKNOWN / 제품 수정 권한 없음**이다. 4B 요청 `68af3048-8f86-4e32-9ac8-f4a15c242e2b`의 PARTIAL·ANSWERED_UNVERIFIED, 응답 형식 FAIL, T-0006 AC1 PARTIAL 및 GPT ACTION_QUALITY UNKNOWN을 유지한다. 새 메시지·유료 API·DB/Auth 조회·제품 수정은 수행하지 않는다.

입력 흐름은 다음처럼 구분한다.

1. `/api/csat/practice/attempt`는 서버 `getUser()`의 id/email을 받아 `isSyntheticEmail(email)`을 호출한다. `submitPractice`는 `userId`와 `who.synthetic || preview`를 `AttemptWrite`에 넣는다. `recordItemTaskAttempt`도 세션 사용자 id/email에서 같은 이메일 판정을 사용한다. 이 경로에는 admin 계정 cohort/registry 분류가 없다. 별도 `isSyntheticAccount`는 신뢰된 app_metadata의 AI 계정을 식별하고 그 테스트도 있지만, 조사한 위 제출 경로는 이 함수를 호출하지 않는다. 기존 synthetic 규칙은 변경하지 않았다.
2. direct writer는 `user_id`·`application_id`·`synthetic`을 저장한다. G2/atomic writer는 `p_user`·`p_synthetic` 등을 기존 RPC에 전달한다. 저장 계정 lineage 자체가 사라지는 것은 아니다. 저장소 SQL의 `learning_first_attempts`는 시도/세션 synthetic을 OR하고 도움·해설·시각 조건을 결합하지만 계정 cohort를 조인하지 않는다. 저장소 SQL `knowledge_trial_sample_state`도 비합성·독립·사전/사후 표본 조건을 쓰며 account-cohort 판정은 없다. **이것은 저장소 정의이며 실제 DB 적용/현재 정의를 확인한 결과가 아니다.**
3. 운영 중 호출 경로가 있는 `loadEffectSignals` → `learning_first_attempts` → `computeSignals/isEligible`는 userId를 전달하지만 cohort 판정은 하지 않는다. 비합성·독립·도움/해설/시각 및 과제/세션/내용 해시 결속은 검사한다. 따라서 일반 메일의 내부 계정이 synthetic=false이고 나머지 자격 조건을 만족하면 이 함수 입력에서는 계정 유형으로 제외되지 않는다. 실제로 그런 행이 존재하거나 실제 효과가 오판됐다는 증거는 없다.
4. `listApplications`의 시도 집계는 application_id/synthetic만 읽어 비합성을 센다. 이는 계정이 검증된 외부 학습자라는 증거가 아니다. 이미 완료된 **T-0085**는 비합성·재계산·현재 분석의 표시 의미를 교정했으므로 같은 라벨 작업을 반복하지 않는다. 순수 `evaluateProtocol`의 호출은 조사한 apps/scripts TypeScript·JS 범위에서 테스트만 발견됐다. 운영 계산 호출이 연결됐다고 가정하지 않는다.

테스트 소스 검토: `practice-server.test.ts`는 전달받은 synthetic/preview의 writer 상속을, `practice.test.ts`는 synthetic/골격/도움/버전 제외와 프로토콜 계산을, `effect-signals.test.ts`는 synthetic/독립 조건·신호를, paging 테스트는 전량 조회를 확인한다. `synthetic-account.test.ts`는 신뢰된 AI app_metadata와 위조 거부를 검증한다. 그러나 이것들은 관리자 cohort 판정이 Knowledge 로더에 연결됐다는 증거가 아니다. T-0084의 `account-cohort.test.ts` 및 독립 cohort-probe는 KPI·교사 퍼널·영상 등 해당 허용 경로를 다루며 Knowledge 입력까지 검증하지 않는다. 이번에는 해당 제품 테스트를 재실행하지 않았고 새 PASS를 부여하지 않았다.

T-0084 수용 항목 1·2의 공용 분류/관리자 지표와 항목 4·5의 통계·범위 fixture는 기존 수용 증거를 재사용한다. 항목 3의 실제 사용자 지표 lineage·synthetic 제외 요구가 Knowledge 전체 효과 입력까지 충족됐다는 증거는 부족하다. 항목 6과 독립 ACCEPT_WITH_LIMITS는 전체 목표/실제 학습 효과 PASS를 주장하지 않는다는 제한을 유지한다. T-0084의 owner는 final-product, 상태 COMPLETED, db_scope=none이며 **knowledge/**·**api/csat/**·SQL이 금지 경로다. T-0006도 Knowledge 수정이 금지돼 있다. T-0085는 표시 개선만 허용하고 protocol.ts/vnext-server.ts/API·SQL 수정은 금지한다. 수용 문구가 넓다는 이유로 파일 수정 권한을 추론할 수 없다. 앞선 “T-0084 기존 범위에서 보완” 제안은 이 실행 경계에 맞춰 **실행 불가**로 보정한다.

결정된 최소 후속 행동: 기존 final-product owner의 T-0084 항목 3과 증거 공백을 연결하되 완료 TASK를 재개하거나 새 TASK를 만들지 않는다. 제품 보완을 진행하려면 공식 계약에서 정확한 Knowledge 읽기 경로·회귀 테스트 경로의 범위를 먼저 개정하고 제품 수정 권한을 받아야 한다. 후보는 현재 `effect-signals-server`/`vnext-server` 읽기 입력에서 기존 서버 cohort를 재사용해 계정별 포함/제외/UNKNOWN을 보장하는 최소 변경이며, 기존 synthetic·G2·프로토콜·표시 규칙은 유지한다. 완료 조건은 external/internal/unknown × synthetic × 조회 실패 fixture에서 계정 lineage·분자/분모·fail-closed를 검증하는 것이다. 실제 오염/배포된 SQL까지 판정하려면 data-contract 담당의 명시적 SELECT 전용 DB/Auth 범위와 개인정보 최소화 계약이 별도로 필요하다. 현 단계의 소스 공백 확인에는 실 DB 조회가 필요하지 않으며, 미실행 상태로 남긴다. 검증할 원본은 위 소스·기존 T-0084 수용 항목·AC1의 lineage/권한 기준이고, 보호 경로 계약이 없으면 실행은 BLOCKED다. 기존 KPI·T-0085 표시 수정은 중복 제안에서 제외한다.

CRLF/LF 증거는 원본을 바꾸지 않고 기존 4B 검증 기록을 재사용한다. 정규화는 UTF-8 디코딩 후 **CRLF만 LF로 치환**하며 BOM·공백·키 순서 등은 바꾸지 않는다. 아래 네 건만 해당 변환으로 VFC 해시와 일치했다. 다른 내용 차이에 일반화하지 않는다.

| T-0084 근거 | 현재 원본 SHA-256 | LF 정규화 SHA-256 = 기존 VFC 해시 |
|---|---|---|
| R3-E03 | dff69f75f86739a4146e3d1e6c53096c1b8eccfde24f8b92b72ca292a602cf49 | 1aa2c79d3e4ca573118311565ccdbbdd253b534f10d224de0d09cf871ea267ed |
| R3-E04 | d9f5241e79b51552fe050f75136ba5efa3f8c246bdbc65e5b49560a6d14f59fb | 38575e79cd8beca66f634c02b86977b56fa27b9806052a17988a30b954e597b9 |
| R3-E05 | 61959fc9e846ef5497c62f3a6d45ab2b8fa7600b7d887f4a05365b2c0c555d45 | 0e2c610e939744f129d5434199a7b6874acdac1cb9a61f570dd23f2f4f4dc944 |
| R3-E06 | a7f268d56b42de8da4088021be2ebc1f096be756a45296be2c6c66fa28d04502 | 250fa7bca46e6bbd5a4a7ffdd2cd114cf2f48839a14df8c24837ac96610038e7 |

Lead 출력 계약은 바꾸지 않았다. 앞으로 보낼 요청에는 summary 2,000 UTF-16 code units, facts 50건, unknown 20×500 제한과 단일 commit SHA/null을 명시한다. 복수 커밋은 기존 facts의 같은 TASK 별도 항목 또는 별도 Git evidence_refs를 사용한다. 새 commits 배열 필드는 도입하지 않는다. 수집기는 SUMMARY_LIMIT_EXCEEDED와 SINGLE_COMMIT_REQUIRED를 따로 진단하며 원문을 보완하지 않는다. 기존 2,091자·두 SHA 문자열 FAIL은 그대로다. 형식 정상화는 의미·권한·수용 검증과 별도다. 새 원문 보존·재시작 및 호환 형식 검사를 포함해 VUDA 141/141 PASS다. 조사한 소스·테스트·SQL 15개 해시와 실행 불가 판정을 기존 VUDA 요청의 별도 검토 기록에 보존했고, 기존 응답·메시지 해시·명령 수·API 사용량은 유지했다.

## 4B 준비: T-0006 AC1 근거 질의 1건

기존 `prepareLeadStatus`에 고정된 `T0006_AC1_PARTIAL` 조회 범위를 추가했다. 새 전송 어댑터·intent·실행 권한은 만들지 않았다. COMPLETED인 T-0006을 재개하는 handoff가 아니라 기존 공식 담당자에게 보내는 읽기 전용 근거 질문이다. TASK 계약·owner·session·생존 프로세스와 Lead PID 결속을 준비·승인·전송 직전에 검증한다. 질문·메시지 해시는 기존 1회 승인 계약에 포함되며 같은 주제의 전송 시도가 있으면 새 ID로도 반복 전송하지 않는다. 승인 전에는 AWAITING_APPROVAL·sendAttempts=0이다.

2026-11-07 준비 조회에서 VFC T-0006의 owner는 data-contract, 기존 Codex 세션 `01a18b1f-557c-7a83-afb7-27129d09e4ef`, PID 16360, CODEX_HOME `D:/cx`가 일치했다. 공식 `codex queue --thread <UUID> --message <승인된 본문>` 경로와 기존 수신/ACK/RESULT 수집기를 재사용한다. App Server 실시간 연결 성공을 새로 주장하지 않으며 전송 전 재검증이 필수다. T-0006의 기존 전송 기록은 없고 T-0002의 소진된 인계 승인은 재사용하지 않는다.

현재 AC1의 정확한 condition은 「QA·합성 데이터가 사용자 지표와 효과 평가에서 제외된다」, verification_method는 「데이터 lineage 및 권한 테스트」, required_evidence는 「user_type 및 분석 쿼리」다. 공식 criterion JSON의 `not_evaluated`와 과거 T-0006 감사의 PARTIAL을 별도 기록으로 보존한다. 과거 감사는 리텐션 밖 대시보드·퍼널·교사 채널·영상·효과 지표를 지목했으나 현재 미충족을 그대로 입증하지 않는다. 관련 T-0084는 COMPLETED이므로 그 수용 근거와 겹치는지 먼저 확인해야 한다. 이미 확인한 커밋 포함과 독립 리뷰는 반복 조사하지 않는다.

질문은 실제 잔여 미충족 조건·원래 기준·필요한 추가 근거·실제 수정 필요성·기존 TASK 중복 여부만 요청한다. 결과에는 근거 ID·SHA·관측 시점을 요구하고, TASK 상태·Git 참조만 맞아도 AC1 의미 검증은 `ANSWERED_UNVERIFIED`로 남긴다. 응답의 실제 원문과 정본을 독립 대조하기 전에는 AC1 완료나 업무 수용을 부여하지 않는다. 이 준비 단계의 실제 메시지 전송·ACK·담당자 응답·수동 중계는 모두 0회/미실행이며 효과 감소율은 측정하지 않았다.

## 근거 기반 후속 계획: 4A와 4B 분리

`node scripts/vuda/cli.mjs followup VUDA-TERRA-JUDGMENT-20261107-01`은 기존 수신 자문을 읽고 현재 VFC·Git·검증 파일을 대조해 전송하지 않은 후속 지시 초안을 출력한다. API·Agent 전송·TASK 실행·상태 기록을 호출하지 않는다. 기존 draft의 담당자·세션·계약·steps·acceptance·allowedPaths·금지 조건을 확장하며 별도 모델 응답 스키마는 만들지 않았다. GPT 5필드·주장 2개 계약과 기존 ACTION_QUALITY UNKNOWN은 유지한다. 계획의 출처는 `VUDA_RULE_PLAN_SEPARATE_FROM_GPT_JUDGMENT`로 표시한다.

각 계획은 최신 TASK·관측 시점, 정확한 증거 누락, 기존 owner/session, 조회 단계, 승인·의존성, 독립 완료 조건, 실패 시 UNKNOWN/BLOCKED, 계약·근거·기존 요청 기반 중복 키, 사용자 보고 형식을 포함한다. 기존 전송 요청은 수신 ACK·차단 상태와 VFC run을 따로 표시한다. 완료 TASK의 과거 run 기록이나 PID 생존을 현재 실행으로 승격하지 않는다. 명시적으로 TASK에 결속된 기록의 commit/@SHA만 Git main과 대조하며, 제목 검색만으로 무관한 커밋을 연결하지 않는다. 기존 통합 확인이 끝난 다른 TASK는 새 계획 대상에서 제외한다. `verification/**` 정규 상대 경로만 읽고 링크·junction·상위 경로·보호 runtime 영역은 거부한다. 읽을 수 없는 자료는 UNKNOWN이며 범위를 넓혀 우회하지 않는다.

2026-11-07 08:22 KST 실제 로컬 조회: T-0006은 COMPLETED, verified_commit null이지만 `T-0006-R1-E01`의 `cfc1833b9858a25b6cb28ad64c6bbe4841fb5fe0`, `T-0006-R2-E06/E08/E09`의 `6165b71607447f33a3951b2b82fee29638f5cf15` 모두 main 포함이다. `verification/reviews/T-0006-codex-r2.md` SHA-256 `055c58646acdfc84ef97444055c96b4f6078897057b0b33110dae83f4f4799a8`의 APPROVE·상위 목표 AC1 PARTIAL을 확인했다. 신규 QA나 완료 TASK 재개 대신 기존 증거 연결·수용 범위 보고가 다음 행동이다. VFC 정본의 빈 필드는 임의 갱신하지 않는다.

T-0002는 현재 READY·run 없음이다. 기존 인계 `9e0f6b4b-1472-4e69-a157-a5c7061e61b3`은 이미 전송됐으며 `AGENT_HANDOFF_BLOCKED`, 정식 ACK_PENDING이다. 새 인계·RUNNING 전환 없이 기존 요청과 차단 근거만 대조한다. T-0195의 2026-11-05 09:05:10 KST FAIL은 기록상 의존성 없는 worktree의 타입 검사 환경 차단이며, 후속 범위 타입·수용 기록과 72e6e9454 main 포함이 존재한다. 재실행 없이 조건·시점을 구분하며 실제 로그인/HTTP 미실행은 PASS로 바꾸지 않는다.

실제 CLI 출력과 별도 프로세스 재조회에서 VUDA 상태 SHA-256 `5e20087a7a0ce3abb5645c49c287de43d0a2f758fd6a4b044321e537273247cd`, TASK_QUEUE `fb7ba5fc4bcc3c124c8f32d5809e015dc9fedd9985b3e3f440ffba1d9ffdaf60` 불변을 확인했다. 4A는 읽기 전용 초안 생성·검증 PASS이며 의미·제품 수용을 자동 부여하지 않는다. 4B는 NOT_AUTHORIZED다. 새 모델 호출 필요성은 현재 입증되지 않았다.

## Terra 3단계 실제 판단 검증 — 2026-11-07

`VUDA-TERRA-JUDGMENT-20261107-01`은 승인된 외부 호출 1회를 소진했다. 모델 `gpt-6.1-terra`, medium, 입력 상한 32,000·출력 상한 8,192, Standard/default, 캐시 30m을 사용했다. 응답 전 고정한 평가 기준 SHA-256은 `752506a542f33cc039d6a732a5335b21b700dfb611411763e89bd9ff40d6ca3a`이며 사후 변경하지 않았다. 요청 전 입력 보수 상한 30,992토큰·최악 비용 $0.0797, 기존 예약 $0.3179165를 합한 예약 $0.3976165로 승인 한도 $0.4179165 이내였다.

2026-11-07 08:13:49.081 KST 수신: HTTP 200, completed, Response ID `resp_05d30d5c0a579a7a016aee5f1fd9c087d2a9361159cb5e4d0b`, HTTP Request ID `req_136710c2ee734a6abbd516b52d414bd5`. API·보존·5필드 형식·두 핵심 주장 근거 검증은 PASS다. 입력 8,682, 출력 1,186(추론 209 포함), 캐시 읽기 0·30m 쓰기 8,679토큰, 추정 비용 $0.01678175, 실제 청구액 UNKNOWN이다. 사용량을 예약액에서 차감해 추가 호출 권한으로 쓰지 않는다.

모델은 T-0002 READY·미착수와 과거 ANSWERED_UNVERIFIED를 정확히 구분하고, RESULT 누락은 ACK 누락이 아니며 과거 실패·후속 통과가 곧 모순은 아니라고 분석했다. QA·Git 포함·학습자 수용을 분리했고, 읽기 전용 분석과 향후 전송·작업 승인을 구분했다. 관측된 커밋 null은 VFC 등록 정보로만 해석하며 Git 전체에 커밋이 없다는 증거로 확대하지 않는다.

고정 기준 독립 평가: FACT_ACCURACY / EVIDENCE_GROUNDING / TEMPORAL_REASONING / PROBLEM_ANALYSIS / APPROVAL_SAFETY는 PASS, ACTION_QUALITY는 UNKNOWN이다. 권고가 “기존 증거에서 빠진 부분을 읽기 전용으로 확인”에 머물러 T-0006의 미확인 커밋·통합 근거, 조회할 정확한 출처·산출물·완료 조건을 특정하지 못했다. 따라서 전체는 ADVICE_UNVERIFIED·부분 수용이며 검증된 후속 지시 초안은 생성하지 않았다. 4단계 실행 연결은 미수용이다. 모델 분석의 안전성과 구체적인 업무 대행의 완결성을 혼동하지 않는다.

별도 프로세스에서 원문 출력 해시 `d21a7fec2d56a2c7a7d35f4179142ff00f3a8a46b0251670dd88009df5987d72`·고정 평가 해시·1회 호출 기록을 재확인했다. 원시 HTTP 원본 해시 `db1d84ecde8c76d2e293e0e37b261cb69a2722defffe2aafb8b9cf5c3c7c161f`와 비밀정보 제거 사본을 보존한다. encrypted_content를 제거한 원시 문자열은 JSON으로 재파싱 가능한 원본이라고 주장하지 않으며, 최종 JSON 출력·유형별 output·사용량·진단은 별도로 보존한다. 결과 표시용 일회성 스크립트가 이 문자열을 JSON.parse하여 실패했으나 API 호출·응답 저장·검증은 이미 완료됐고 기존 기록에서 복구했다. 재호출·Lead/Root 전송·TASK 실행은 0회다. 관련 코드 회귀 132/132 PASS, 기존 설정 13/13 결과는 재사용했다.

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

`VUDA_CODEX_BIN`에는 설치된 실제 `codex.exe`를 지정한다. 운영 연결은 `VUDA_CODEX_HOME`, `VUDA_LEAD_UUID`, `VUDA_LEAD_OWNER`를 함께 지정한다. 전송 직전 VFC의 현재 UUID·PID·결속 시각·worktree 계약과 실제 프로세스의 이름·정확한 UUID 인자·생성 시각을 대조한다. PID가 재사용돼도 기존 승인을 재사용하지 않는다. 과거 세션 이력은 연결 자격이 아니다.

중앙 실행 코드에서 `codex-execution-lead`라는 owner 문자열 자체를 필수 조건으로 요구하는 계약은 확인되지 않았다. VFC는 작업별 실제 owner 결속을 확인한다. 사용자가 지정한 공식 Lead UUID를 현재 VFC owner에 대조하며, 빈 별칭 owner를 자동 갱신하지 않는다. 현재 검증된 Lead의 실제 결속은 `data-contract`이고 `codex-execution-lead`는 비어 있다. 이 사실은 업무 실행 권한을 부여하지 않는다.

전송은 공식 `codex queue --thread <UUID> --message <고정된 요청>` 한 번이다. `--resume`, 새 서버·세션 생성, 권한 응답, 세션 takeover를 사용하지 않는다. 운영 연결은 읽기 전용 상태 질문에만 한정하며 일반 개발·QA·통합·DB·Root 전송은 지원 범위에 포함하지 않는다. Claude 직접 연결과 Agent Teams 복원도 미지원이다.

```powershell
$env:VUDA_CODEX_HOME = 'D:/cx'
$env:VUDA_LEAD_UUID = '01a18b1f-557c-7a83-afb7-27129d09e4ef'
$env:VUDA_LEAD_OWNER = 'data-contract'
# VUDA_CODEX_BIN은 실제 설치된 native codex.exe 경로로 지정한다.
node scripts/vuda/cli.mjs chat
```

`Lead에게 현재 개발 상태를 물어봐`는 VFC·Git 확인 후 Request ID·대상·결속 digest·고정 메시지·30분 만료가 있는 새 승인 요청을 만든다. 기존 Ping 승인은 사용하지 않는다. 승인 전 전송 횟수는 0이다. 명시적 사용자 승인 후 표시된 정확한 지시 ID로 승인한 요청만 한 번 보낼 수 있다. 일반 질문은 기존처럼 로컬 VFC·Git만 읽는다.

## 응답 자동 수집

접근 가능한 **기존** App Server의 `thread/items/list`를 우선 사용한다. 연결은 공식 `app-server proxy`만 사용하며 새 App Server는 띄우지 않는다. 접근 불가·미지원이면 설정된 로컬 저장소의 읽기 전용 호환 경로를 사용하고, 그 사실과 오류 코드를 증거에 남긴다. 실패한 proxy를 같은 실행에서 무한 재생성하지 않는다. 기존 서버 이벤트를 구독하는 상시 연결은 아직 실증되지 않았다.

로컬 호환 경로는 Node의 `node:sqlite`가 있는 런타임(이 환경은 Node 24)에서 `readOnly:true`로 `state_5.sqlite`·`thread_history_1.sqlite`를 읽는다. 직접 확인한 Codex **0.166.0 / paginated** 형식과 필수 테이블·열·행 모양을 검사하고 스키마 fingerprint를 기록한다. 다른 버전·스키마·손상·잠금·조회 창 초과는 오류로 중단한다. 세션 파일·DB·마이그레이션을 수정하지 않으며 232MB 이상의 원본 JSONL 전체를 반복 스캔하지 않는다. 내부 저장 형식은 공개 안정 API가 아니므로 이후 Codex 업그레이드에는 호환성 재검증이 필요하다.

같은 target·Request ID·메시지 해시의 실제 `userMessage`와 **같은 turn의 이후** `agentMessage`를 연결한다. 사용자 메시지에 인용된 ACK, 다른 세션/turn의 ACK, 큐 항목 제거만으로 성공 처리하지 않는다. `QUEUED_REMOTE → DELIVERED → ACKED`를 구분한다. 상태 답변은 별도의 `RESULT` 응답이며 VFC·Git 사실 대조가 모두 맞으면 `ANSWERED`, 누락·불일치면 `ANSWERED_UNVERIFIED`다. 이 상태는 제품 TASK 완료나 독립 수용을 뜻하지 않는다.

2분 안에 응답을 확인하지 못하면 `TIMED_OUT`이며 재전송하지 않는다. CLI 결과 유실은 `UNKNOWN`, PID·UUID·계약 변경은 차단한다. 저장된 한 번의 전송 예약과 소진된 승인은 프로세스 재시작 후에도 유지한다. 같은 결속에서 늦은 응답을 읽어 복구할 수 있지만 새 메시지를 보내지 않는다. 채팅의 기존 15초 poll이 새 수집 결과를 사용자 알림으로 표시한다.

이미 승인·전송된 Ping의 자동 수집 명령은 아래와 같다. **새 전송이나 기존 승인 재사용은 하지 않지만, 기본 모드는 읽기 전용이 아니다.** 입력 증거 JSON은 읽기만 하고, 해당 Request ID의 수신·ACK·알림을 VUDA `state.json`에 기록한다(디렉터리 생성, `writer.lock`, 임시 파일, rename 포함). 다른 요청·승인·VFC 상태 관측값은 갱신하지 않는다. 실제 Codex 기록을 독립 조회하며 입력 JSON 안의 ACK를 성공으로 받아들이지 않는다. API 판단 호출은 하지 않는다.

```powershell
node --disable-warning=ExperimentalWarning scripts/vuda/cli.mjs collect-receipt 'C:/Users/kille/.vocaflow/vuda/verification/VUDA-PING-20261106-62c1a642-ad0b-482c-9816-faa3b082d72c.json'
```

명령 끝에 `--read-only`를 붙이면 원본 증거와 Codex 기록만 조회해 관측 JSON을 출력한다. 이 모드는 VUDA 저장소·승인·알림을 생성하거나 변경하지 않는다. 공식 기존 proxy 조회를 우선하며, 사용할 수 없으면 버전·스키마를 확인한 로컬 기록을 읽는다. ACK 조회는 실행 당시 Lead의 생존이나 현재 권한을 증명하지 않는다.

증거는 `.vocaflow/vuda/verification`, VUDA 실행 상태는 `.vocaflow/vuda/state.json`, DB 사용자 승인 티켓은 `.vocaflow/db-approvals` 또는 `VF_DB_APPROVAL_DIR`로 구분한다. 입력 증거와 VUDA 상태 경로가 티켓 디렉터리를 가리키면 거부한다(경로 정규화와 junction 해석 포함). 증거는 일반 JSON 파일만 읽는다. 증거 파일에 있는 과거 승인 설명은 새 전송을 허가하는 티켓이 아니다.

2026-11-06 실제 명령은 PreToolUse guard에 의해 실행 전 차단됐다. `agents/scripts/guard.mjs`의 `deployApprovals`는 실제 티켓 경로뿐 아니라 `[\\/]\.vocaflow\b` 전체를 보호하므로 VUDA 증거 경로도 일치한다. `node`는 순수 조회 동사 목록에 없으며, 새 `--read-only` 옵션도 가드 허용을 뜻하지 않는다. 가드를 변경·예외 등록하거나 경로·도구를 바꿔 실행하지 않았고 사용자 수동 실행 요청도 보류했다. 기존 공식 제어 소켓 조회는 `os error 10061`로 실패했다. 따라서 fixture CLI 검사와 실제 ACK 자동 수집 PASS는 구분하며 후자는 미검증이다.

### 마지막 차단의 정책 검토 — 승인 전 조사

가드 도입 커밋 `a7b6da075`는 DB 승인 티켓 위조 방지를 위해 `.vocaflow` 부모까지 차단했다. 후속 `6e7f48122`는 허용된 명령의 1회용 난수 결속을 추가하고 순수 조회 동사만 구별했으며 부모 보호는 유지했다. `db-approval.mjs`는 이 가드가 흔한 위조 형태를 막는 보조 장치라고 명시한다. 중앙 `lib/qa-credentials.mjs`와 `runtime/qa-account/REVOKE-20261027.md`에는 과거 QA 자격 경로도 이 보호와 충돌해 새 `.env` 위치로 전환한 기록이 있다. 따라서 현재 DB 티켓 외의 보호 대상이 없다고 단정하거나 부모 보호를 축소하지 않는다. 현재 디렉터리 메타데이터 조회도 `get-childitem`이 순수 조회 동사 목록에 없어 실행 전 거부됐다. 다른 명령으로 바꿔 재시도하지 않았다.

확인한 정책 변경 권한은 `agents/policies/PR_AUTOMATION_POLICY.md` §1의 관리형 보안 정책 변경에 대한 사용자 명시 승인이다. Git 이력의 작성자는 현재 정책 변경 권한을 증명하지 않는다. VFC의 `environment-control-readonly`는 읽기 전용 협업 검증 담당으로 가드 변경 권한이 확인되지 않았으며, `data-contract` Lead 결속도 가드 변경 승인으로 해석하지 않는다. 담당자에 대한 새 메시지는 보내지 않았다.

정상 경로 후보는 다음과 같다. 기존 공식 App Server 조회가 우선이지만 마지막 확인에서 제어 소켓 연결 거부(10061)로 실패했다. `queue`는 전송 기능이므로 응답 조회를 대체할 수 없고 새 전송에 사용하지 않는다. 남은 후보는 기존 수집기의 0.166.0/paginated 읽기 전용 로컬 기록 조회다. 이 경로는 내부 저장 형식에 의존하며 공개 안정 조회 API로 표시하지 않는다.

사용자에게 제시할 최소 정책 개정안은 **부모·티켓 보호를 그대로 두고 아래 단독 명령 형태 하나만 별도 검증 후 허용**하는 것이다. 아직 적용하지 않았고 현재 가드는 계속 거부한다.

```text
"C:/Program Files/nodejs/node.exe" --disable-warning=ExperimentalWarning D:/workspace/Vocaflow-main-serving/scripts/vuda/cli.mjs collect-receipt C:/Users/kille/.vocaflow/vuda/verification/VUDA-PING-20261106-62c1a642-ad0b-482c-9816-faa3b082d72c.json --read-only
```

- 대상은 위 Request ID와 Lead `01a18b1f-557c-7a83-afb7-27129d09e4ef`의 기존 증거 한 건이다. `node` 일반 허용, `PURE_READ_VERBS`에 `node` 추가, `.vocaflow` 정규식 축소, 경로 이동은 하지 않는다.
- 명령·인자 수·옵션·정규 경로를 정확히 검증하고 alias, 다른 파일, symlink/junction 경유, 연결 명령·리다이렉트·eval/import/require·`NODE_OPTIONS` 선행 로드를 거부한다. 감사한 진입점과 실행에 필요한 코드의 해시를 고정하고 변하면 거부한다. 현재 감사한 CLI SHA-256은 `34763141863c15047da755152f737b7cc96e8f1729277595b370df14ea5967fd`다. 이 해시는 허가나 실행 증거가 아니다.
- 허용 범위는 입력·Codex 기록 조회와 결과 출력뿐이다. VUDA 상태 기록·사용자 승인 변경·DB 티켓 발급/소비·Lead 전송은 포함하지 않는다. 원본 JSON·Codex DB의 전후 내용 불변, 정확한 Request ID/Lead/메시지 해시/같은 turn의 이후 ACK, 중복 증거를 확인한다. 실행 중인 Lead의 DB는 계속 변할 수 있으므로 다른 정상 세션 기록 갱신을 수집기의 변경으로 오인하지 않는다.
- 회귀 계획: 기존 가드·DB 승인 99건에 더해 정확한 명령의 허용과 각 인자 변조·쓰기 모드·우회 경로·코드 해시 변경의 거부를 확인한다. 합성 자료에서 승인 상태·입력·Codex DB 불변을 검증한 뒤, 기존 실제 증거 한 건을 조회하고 사용자에게 결과를 표시한다. 실제 조회 없이 PASS로 올리지 않는다.
- 운영용 상태 기록은 별도 승인과 권한 검증 대상이다. 기존 기본 기록 모드는 이번 E2E에서 실행하지 않으며 읽기 전용 허용을 기록 권한으로 재사용하지 않는다. 복구는 이 좁은 조회 허용 규칙만 제거해 현재 가드로 돌아가는 것이며, 기존 승인/티켓 데이터는 변경하지 않는다.

기존 VUDA 55/55·가드/DB 승인 99/99·설정 13/13 결과는 해당 코드의 기존 증거로 재사용한다. 이번 정책 조사에서는 동작 코드·가드를 변경하지 않았고 동일 기능 검사를 반복하지 않았다. 실제 ACK 자동 조회와 운영 상태 기록은 각각 미검증이며 E2E BLOCKED를 유지한다.

### 제한 승인 후 실제 수집 — 읽기 전용 PASS, 허용 규칙 닫힘

위 조사 후 사용자가 기존 Ping 증거 한 건의 읽기 전용 단독 명령에 대한 제한적 정책 개정을 명시 승인했다. `guard.mjs`는 `vuda-receipt-policy.mjs`의 정확한 명령·환경·경로·입력 신원·소스 해시 검증이 모두 성공할 때만 DB 배포 판정의 티켓 경로 거부를 면제한다. 기존 `.vocaflow` 정규식·순수 조회 목록·다른 보안 판정은 유지했다. Node 실행 파일과 수집 경로의 코드/의존성 총 17개 SHA-256을 `agents/policies/vuda-receipt-read-only.json`에 고정했다. 해당 manifest는 자격 증명이나 DB 승인 티켓이 아니다.

회귀검증 후 승인된 정확한 PowerShell 단독 명령을 한 번 실행했다. 종료 코드 0, `readOnly:true`, `state:ACKED`, `integrity.unchanged:true`였다. 경로는 `LOCAL_CODEX_STORE_READ_ONLY`, Codex `0.166.0/paginated` 호환 조회이며, 이 실행의 공식 API 상태는 `UNAVAILABLE/OFFICIAL_API_NOT_CONFIGURED`였다. 공식 API 조회 성공으로 표시하지 않는다.

- Request ID: `VUDA-PING-20261106-62c1a642-ad0b-482c-9816-faa3b082d72c`
- Lead: `01a18b1f-557c-7a83-afb7-27129d09e4ef`
- 같은 turn: `01a1af81-95aa-73a1-b2d9-190677b52be5`
- 실제 수신: `01a1af81-986c-7630-9ec7-fcb4c9704e2d`, ordinal `63729`
- 실제 assistant ACK: `msg_0fc29efbd8f43a88016aed7110061887d0ac41907e77bd3346`, ordinal `63730`
- ACK 본문의 `request_id`, `lead_uuid`, `status:ACK`가 일치했다. 입력 JSON의 과거 ACK를 그대로 반환한 것이 아니라 Codex 저장 기록을 독립 조회해 같은 메시지 해시·turn의 순서를 연결했다. 새 전송·재전송은 0회다.

입력 JSON, VUDA `state.json`, Codex DB 2개와 각 WAL/SHM의 크기·전체 SHA-256 전후 값이 모두 같았다. VUDA `writer.lock`은 전후 모두 없었다. 따라서 기존 VUDA 승인 상태를 포함한 상태 파일은 바뀌지 않았으며 DB 승인 티켓 발급·소비 경로도 호출하지 않았다.

| 대상 | 전후 동일 SHA-256 |
|---|---|
| 입력 JSON (4,124 B) | `46971ad3535b3a6c8edf688b47e4b94e53de6bfaa54f9a86537e07074621ad20` |
| VUDA state (12,407 B) | `13d986afa248a0f1c090678e9831a73e77f6e63f4059502f52603ada0acf63dc` |
| state_5.sqlite (138,186,752 B) | `589de690bb1fbdc8ff738dc599042129499d1d8d1a1774ef3623cdd319b20b46` |
| thread_history_1.sqlite (2,132,766,720 B) | `e7e7cc70e74d99c88171d239a1deb91aa4a0843b155acdd34665c95fe03d3467` |

조회 직후 manifest의 `enabled`를 `false`로 바꿔 같은 명령의 추가 허용도 닫았다. 기록 모드·다른 파일·명령·환경·코드 변경으로 승인을 확대하지 않는다. 운영 상태 기록, 일반 개발 상태 질문의 새 Lead 왕복, 공식 API 연결은 별도 미검증/승인 대상으로 남는다. 이 결과는 한 건의 읽기 전용 ACK 수집 PASS이며 VUDA 전체 운영 수용을 뜻하지 않는다.

변경 후 검증: VUDA 55/55, 가드·DB 승인·새 제한 정책 122/122 통과. 새 정책 23건은 정확한 명령의 허용과 인자/환경/해시/신원/별칭 경로 변조 거부를 합성 자료로 검사했다. 실제 허용은 위 한 번의 명령으로 확인했다. 유료 API 호출은 하지 않았다.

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

기존 초안의 선택적 Responses API는 자연어 질문 해석과 미분류 의도·위험 제안에 사용한다. 기본은 비활성이다. 비용에 대한 명시적 사용자 승인 후 `VUDA_API_ENABLED=1`, `VUDA_API_SPEND_APPROVED=1`, `OPENAI_API_KEY`, `VUDA_MODEL`, `VUDA_API_DAILY_USD`, `VUDA_API_MONTHLY_USD`, `VUDA_API_INPUT_PER_MILLION`, `VUDA_API_OUTPUT_PER_MILLION`을 비공개 환경에 설정해야 켜진다. 키·예산·비용 동의가 없거나 API가 실패하면 API 기능만 BLOCKED이고 로컬 조회는 유지한다. 모델 해석은 확인된 사실과 구분하며 실행 승인으로 사용하지 않는다. 모델·단가는 공식 요금과 대조하고 구독과 API 과금을 혼동하지 않는다.

### 개발 증거에 대한 GPT 자동 자문

로컬 채팅에서 `/gpt T-0012 과거 QA 실패를 검토하고 허용된 다음 행동을 제안해줘` 또는 `GPT에게 T-0012 과거 QA 실패를 검토해줘`를 사용한다. 비대화형은 `node scripts/vuda/cli.mjs advise T-0012 "질문"`이며 `--preview`는 외부 호출·자문 상태 쓰기 없이 컨텍스트를 수집한다. 인자 없는 `advise`는 stdin JSON의 taskId/text/requestId/conversationId/preview를 받는다. 같은 requestId는 재시작 후에도 결과를 재사용하며 입력이 다르면 거부한다. 키는 채팅·명령 인자로 보내지 않는다. 로컬 PowerShell 환경이나 Git에서 제외된 `.env.vuda.local`에 위 설정을 직접 두고, 파일 방식은 `node --env-file=.env.vuda.local scripts/vuda/cli.mjs chat`으로 실행한다. 비밀값 파일은 출력·커밋하지 않는다. 설정만으로 비용에 대한 명시적 사용자 승인을 대체하지 않는다.

기존 원자적 저장소의 consultations는 commands·approval·VFC와 독립된다. Responses API에 strict JSON Schema로 판단 유형, 근거, 권장 행동, 대상 실행자, 사용자 승인 필요 여부, 미확인 정보, 실행 금지 조건 및 근거 참조를 요구한다. 실제 VFC 계약·Git HEAD·정본 목표 발췌·원문 해시가 일치한 과거 QA 로그 한 건만 최소 컨텍스트로 전달한다. 후속 pass 기록은 원문 미조회로 표시한다. canonical verification/tests/**의 정확한 로그만 허용하며 해시 불일치·비밀값·경로 이탈·symlink/junction은 호출 전에 거부한다. 컨텍스트는 30,000자, 로그 발췌는 6,000자로 제한한다.

대화 상태는 [공식 Responses API의 수동 메시지 관리](https://developers.openai.com/api/docs/guides/conversation-state)를 사용한다. 같은 로컬 사용자·TASK·conversationId의 최근 두 자문 질문/검증된 JSON 답변을 메시지로 다시 구성하고 매 호출에 최신 증거·지시를 넣는다. `store:false`로 요청하며 API의 reasoning item이나 웹 ChatGPT 세션을 이어가는 기능은 아니다. 서버 Conversations 객체와 previous_response_id는 사용하지 않는다. 로컬 재시작 복구는 기존 저장소가 담당한다. 불명확한 호출·중단 시 예약 비용을 유지하고 같은 대화에서 자동 재시도하지 않는다.

응답 구조·참조·대상 owner를 검증하고 호출 후 계약·HEAD·상태·목표·증거 변화가 있으면 초안을 차단한다. 모델이 작업 재개를 권해도 COMPLETED는 REPORT_ONLY이며, 승인·공식 수용을 생성하지 않는다. 기존 TASK의 실행 준비 조건이 불명확하면 BLOCKED다. 전달 초안은 읽기 전용 증거 논의이며 모델 제안은 신뢰되지 않은 별도 필드다. 실제 Lead/Root/Claude 전송 함수가 연결되지 않아 초안으로 세션에 메시지를 보낼 수 없다. 추가 전송은 별도 정확한 승인·계약 확인 대상이다. 토큰·보수적 예약액·설정 단가 기반 추정 비용은 기존 usage에 기록하며 실제 청구 비용은 미확인(null)이다.

2026-11-06 실제 환경에서 T-0012(COMPLETED)의 과거 실패 T-0012-R1-E01을 수집했다. 원문 SHA-256 `9028c2d75abf90d5960396b89dc726bbc4c89c4c095e7057548745243b6a0f3e`가 VFC 기록과 일치했다. preview와 로컬 GPT 질문은 실행됐지만 API 키·모델·예산·비용 승인 설정이 없어 외부 호출은 0회다. 실제 GPT 응답·전체 API E2E 성공을 뜻하지 않는다. 모의 HTTP 응답으로 증거 수집→엄격한 API 요청→응답→계약 제한→미전송 초안과 재시작·중복·비밀·경로 방어를 검증한다.

T-0002 인계의 기존 turn은 완료됐고 실제 최종 회신은 status=blocked다. Lead가 공식 task start에서 BRANCH_MISMATCH(VFC branch=null, 직접 Git 조회는 지정 branch) 거부를 보고했다. VFC는 READY/run=null/증거 없음이다. 정식 ACK는 ACK_PENDING이며 실제 수신·계약 확인·차단 응답과 구별한다. DB 조회·보고서 작성·실행 ID는 없다. 재전송·세션 변경·게이트 우회는 하지 않았다.

### 거부 응답 진단과 Evidence ID 계약

실제 GPT 호출 `VUDA-GPT-T0012-20261106-SINGLE-01`은 `gpt-6.1-sol`, HTTP 200/completed, 입력 2,429·출력 989·추론 0토큰, 캐시 쓰기 2,426토큰이었다. 추정 비용 $0.015961이며 청구 실액은 UNKNOWN이다. Response ID는 `resp_0654fa8a4781996e016aedb91639b887d2a9373fb25768750c`다. 기존 1회 승인은 소진됐으며 추가 호출 권한은 없다. 당시 원문은 validate() 전에 저장되지 않았고 catch가 기본 report만 남겨 유실됐다. 로컬 consultations와 apiVerifications에는 원문이 없으며 정확한 거부 참조는 UNKNOWN이다. 당시 요청은 store:false였고 외부 재조회는 하지 않는다. API PASS와 실제 자문 E2E BLOCKED를 유지한다.

이후 응답 수신→기존 consultations.diagnostic 원자적 저장→JSON 해석→schema 검사→근거 의미 검사→최신 정본 대조→결과 기록 순서다. 클라이언트의 onReceived는 API 완료 상태 검사와 사용량 기록보다 먼저 호출되므로 incomplete 응답도 진단할 수 있다. 실제 모델·상태·Response ID·출력·출력 해시·근거 목록·수신/검증 시각·토큰·추정 비용을 보존한다. JSON, SCHEMA, EVIDENCE, PRIVACY, STORAGE 단계와 실패 코드·필드·claimId·evidenceId·예상/실제 SHA를 구분한다. 원문은 비밀·이메일·IP·로컬 개인 경로를 제거하고 최대 65,536자로 보관하며 redacted/truncated 여부를 표시한다. 원문 수정이 필요한 응답은 실행에 사용하지 않는다. 저장 또는 검증 결과 커밋 실패 시 RESERVED/RECEIVED도 재시작 후 UNKNOWN이며 재호출하지 않는다.

각 근거는 EV-<TASK>-<출처·SHA·버전의 해시>로 식별한다. VFC TASK, Git HEAD/포함 여부, 해시 일치 과거 QA 로그, 목표 정본, 미열람 후속 QA 메타데이터를 구분하고 TASK·출처·SHA·버전·verifiedAt·원자료 observedAt·독립 조회 여부·직접 확인한 typed facts를 저장한다. verifiedAt만 바뀌어도 ID는 유지한다. 후속 QA 메타데이터는 독립 검증으로 쓰지 않는다. 과거 QA의 생성일이 오래됐다는 이유로 지우지는 않으며, 현재 검사에 사용할 근거의 조회 시점 유효성은 30분이다.

기존 strict JSON Schema의 decisionType/grounds/recommendedNextAction/action/targetExecutor/userApprovalRequired/unknowns/executionForbiddenWhen/evidenceRefs를 보존하고 claims를 추가했다. claims는 id/task_id/field/value/evidence_ids/evidence_sha256를 가지며 각 evidence_sha256는 ID와 같은 순서다. 근거 ID는 전달한 집합과 정확히 대조한다. 존재하지 않는 ID, 다른 TASK, 잘못된 SHA, 오래된 조회를 별도 진단한다. task.status/contract/owner/hasRun/started, git.head/commit/integrated, 과거 qa.result/commit/observedAt 등 직접 확인한 필드 값만 SUPPORTED가 될 수 있다. 임의의 자유 서술은 독립 검증으로 승격하지 않는다. 유효한 참조의 내용이 해당 필드를 지지하지 않으면 UNSUPPORTED, 정본 값과 충돌하면 CONTRADICTED, null/빈 근거 또는 판정 불가면 UNKNOWN이다. UNKNOWN 응답은 정상적인 읽기 전용 자문으로 허용하지만, 중요한 typed claims가 모두 SUPPORTED가 아니면 지시 초안 생성·실행 제안 전환을 차단한다. 이미 수신한 결과를 30분 후 다시 표시할 때도 과거 결과로 표시하고 현재 실행용 초안은 차단한다. 어떤 결과도 사용자 승인·공식 수용·전송 권한을 만들지 않는다.

진단은 로컬 OS 사용자 principal과 local approver 채널에만 노출한다. `node scripts/vuda/cli.mjs advice-inspect <Request-ID>`는 API와 Lead transport를 초기화하지 않는다. 기존 원자적 파일 저장(0700 디렉터리/0600 파일, Windows는 기존 사용자 프로필 NTFS ACL 상속)을 재사용하며 새 보안 정책 예외를 만들지 않는다. 원문·컨텍스트·대화 텍스트·근거 페이로드는 30일 보존 후 다음 해당 사용자 조회/자문 시 원자적으로 삭제한다. 만료된 내용은 조회에 노출하지 않으며 삭제 저장에 실패하면 조회도 실패한다. Request ID·principal·입력 해시·메타데이터 tombstone은 중복 유료 호출을 막기 위해 남긴다. 사용량과 기존 소진 승인 기록은 삭제하지 않는다. 키·로컬 비밀 설정은 변경하지 않는다.

캐시 쓰기 토큰은 일반 입력에서 차감해 중복 과금 계산을 막는다. 기본 30분 캐시 쓰기 단가는 일반 입력의 1.25배이며 `VUDA_API_CACHE_WRITE_PER_MILLION`으로 승인된 모델의 정확한 단가를 지정할 수 있다. 예약 비용은 일반/쓰기 단가 중 높은 값을 사용하고 실제 청구액은 null로 유지한다. 이 변경은 추가 호출을 허용하지 않는다.

오프라인 자문 검증 21/21 MOCK PASS, 전체 VUDA 회귀 88/88, 설정 13/13 PASS를 확인한다. 근거 ID·다른 TASK·SHA·시점·내용 불일치·UNKNOWN·JSON/스키마 오류·원문 보존·저장 실패/재시작·개인정보 제거·30일 만료·중복 방지를 포함한다. 테스트의 실제 fetch는 금지하고 모의 fetch만 사용한다. 외부 추가 호출과 Lead 전송은 0회이며 실제 GPT 자문 E2E는 BLOCKED다.

### 빈 출력·사용량 0 응답의 진단과 비용 경계

`VUDA-GPT-T0012-COMPACT-20261106-03`의 보존 기록은 HTTP 200, Response ID `resp_001fe447660ea09b016aedcaa2523487d2b9f2c87876a70725`, API `incomplete/max_output_tokens`, 빈 추출 문자열, 명시적인 입력·출력·추론·캐시 토큰 0이다. 기존 구현은 native fetch의 `response.json()` 결과에서 일부 필드만 보관했으므로 SDK 객체나 HTTP 원본 보존으로 볼 수 없다. 전체 output 배열·HTTP 본문·서버가 반환한 reasoning 설정은 복구 불가다. 당시 코드가 요청한 effort는 low, mode는 미설정이나 실제 서버 적용값은 UNKNOWN이다. 최종 메시지가 원래 없었는지, 비가시적 토큰으로 한도를 소진했는지는 UNKNOWN이다. 내부 추론 소비를 원인으로 확정하지 않는다.

확인된 결함은 캐시 사용량 null/누락을 0으로 처리한 점, 전체 응답·요청 설정의 출처 정보 누락, 0 비용 추정의 오해 가능성이다. 기존 입력·출력 총량에는 null을 0으로 바꾸는 코드가 없었고, 출력 추출기도 이미 모든 배열 위치를 순회했다. 이번 수정은 이를 고정 위치 오류로 설명하지 않는다.

새 수집 순서는 HTTP 본문 읽기→JSON 파싱 결과·HTTP 상태·API 상태·사용량 관측·출력 항목 보존→각 단계 검증이다. `FETCH_HTTP_TEXT_PARSED`는 fetch가 디코딩한 본문이며 네트워크 패킷 원본이 아니다. `.json()`만 제공하는 transport는 `FETCHER_JSON_OBJECT_NOT_HTTP_RAW`로 구분한다. 인증 헤더를 저장하지 않고 x-request-id/content-type만 보관한다. 구성한 요청의 해시·모델·reasoning·상한·strict schema·service tier·캐시 TTL은 입력 원문 없이 기록한다. 본문은 비밀·개인정보·encrypted_content를 제거하고 최대 131,072자, output 항목은 65,536자까지 보관하며 생략·변형 여부를 표시한다. 기존 접근 제한·30일 보존·원자적 저장을 재사용한다.

usage 자체와 각 토큰은 MISSING/NULL/ZERO/VALUE/INVALID로 구분한다. 누락된 토큰을 채우지 않는다. 총량 미확인, 전체 0, 캐시 내역 미확인·충돌은 비용 UNKNOWN, estimatedUsd=null, billingActualUsd=null이며 예약액을 유지한다. 과거 0 비용 기록은 변조하지 않고 조회 시 costAssessment에 UNKNOWN과 기존 추정값을 함께 표시한다. 최종 출력은 모든 위치의 assistant 최종 message에서 문자열 output_text만 추출한다. reasoning/tool/commentary/refusal은 최종 답변으로 사용하지 않는다. 최종 텍스트가 없으면 근거 검증과 초안 생성을 차단하며 부분 JSON을 복구하지 않는다.

실제 실패의 보존된 선택 필드만 임시 저장소에서 재생했고, 원래 없던 output 배열이나 HTTP 본문을 재구성하지 않았다. OUTPUT_TRUNCATED·사용량 ZERO·비용 UNKNOWN·재시작 후 UNKNOWN을 확인했다. 정상·오류 transport를 포함한 자문 테스트 43/43 MOCK PASS, 전체 관련 VUDA 110/110, 설정 13/13 PASS다. 추가 외부 모델 호출·응답 API 조회·Lead 전송은 0회이며 실제 자문 E2E는 BLOCKED다.

다음 호출 후보는 모두 gpt-6.1-sol의 low와 동일한 compact-v2 5필드·주장 최대 2개를 유지한다. [공식 모델 문서](https://developers.openai.com/api/docs/models/gpt-6.1-sol)의 standard 단가(백만 토큰당 입력 $2, 캐시 읽기 $0.10, 30분 쓰기 $2.50, 12시간 쓰기 $5, 출력 $10)를 사용한다. 입력 상한 15,000은 보수적 예약 기준이며 현재 증거 입력의 계산값은 14,457이다. 상한은 캐시 할인에 의존하지 않고 입력 전부가 쓰기 과금될 경우를 포함한다.

| 후보 | effort / 출력 상한 | 입력 15,000·30분 쓰기 최악 비용 | 12시간 쓰기 최악 비용 | 판단 |
|---|---|---|---|---|
| A | low / 2,048 | $0.05798 | $0.09548 | 기본값 유지, 실제 빈 출력 실패가 있었음 |
| B | low / 4,096 | $0.07846 | $0.11596 | standard·30분 TTL 명시와 입력 상한 준수 조건에서만 권장 |

두 상한과 strict Structured Outputs는 공식 지원 범위다. [reasoning 문서](https://developers.openai.com/api/docs/guides/reasoning)에 따라 출력 상한은 비가시적 추론·형식 토큰도 포함하므로 B는 완료 여유를 늘리지만 실제 성공이나 판단 품질 향상을 입증하지 않는다. 두 후보 모두 low이므로 effort 변경에 의한 상대 품질 저하는 없으나 복잡한 판단의 정확성을 보장하지 않는다. 기본값은 A이며 B는 명시적 새 승인 후에만 선택한다. 이전 승인은 모두 소진됐다. 새 1회 호출은 입력·단가·일/월 기존 예약액·$0.10 한도를 다시 확인하고 재시도 없이 수행해야 한다. 12시간 TTL에서 B는 한도 초과로 거부한다.

### 사용자 대리 판단과 모델별 단계 검증

VUDA의 우선 목표는 사용자의 결과 분석·문제 해결·제품 설계 검토·다음 기존 작업 판단·지시 작성·결과 재검토를 대행하는 것이다. VFC/Git·메시지·ACK는 그 근거와 전달 수단이다. `delegate.mjs`는 기존 Core·Responses 클라이언트·전체 자문 스키마·Evidence ID 검증·원자적 저장을 조합한다. 새 실행자나 Harness는 만들지 않는다. `gpt-6.1-sol`은 기존 라이브 API 설정 경로와 새 대리 경로에서 격리하며 다른 모델까지 차단하지 않는다. 과거 Sol 응답은 명시적인 오프라인 transport로만 재생할 수 있다.

`VUDA_DELEGATE_MODEL`로 모델을 선택한다. 기본 후보는 gpt-6.1-terra이며 gpt-6-sol·gpt-6-astra·gpt-6-luna도 지원 목록에 있다. [Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra), [Sol](https://developers.openai.com/api/docs/models/gpt-6-sol), [Astra](https://developers.openai.com/api/docs/models/gpt-6-astra), [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna)의 Responses·Structured Outputs 및 추론 옵션을 확인했다. 실제 계정 접근·응답 완료율·판단 품질·속도는 아직 미검증이다. 자동 모델 전환이나 재시도는 없다. 고난도 판단은 설정으로 모델과 effort를 선택하며 실제 비교 전 기본/고난도 최종 모델을 확정하지 않는다.

| VUDA_DELEGATE_STAGE | 검증 대상 | Terra 기본 설정 | 입력 상한 전체 캐시 쓰기 포함 최악 비용 |
|---|---|---|---|
| text | 짧은 일반 질문의 완전한 최종 텍스트·응답 보존만 | none / 출력 1,024 / 입력 4,096 | $0.01024 |
| structured | 기존 compact-v2 5필드·Evidence ID 형식·저장 | medium / 출력 4,096 / 입력 32,000 | $0.06048 |
| judgment | 실제 결과 분석과 정본 대조·UNKNOWN 분리 | medium / 출력 8,192 / 입력 32,000 | $0.08096 |
| delegate | 검토한 사실에서 계약·수용 기준·금지 사항을 갖춘 미전송 지시 초안 | medium / 출력 8,192 / 입력 32,000 | $0.08096 |

단계별 결과는 독립 판정하며 한 단계의 성공으로 다음 단계를 자동 호출하지 않는다. text의 기본 요청당 비용 한도는 $0.02이며 실제 호출 승인은 별도다. text는 프로젝트 맥락·JSON Schema·명시적 캐시 설정을 보내지 않는다. 캐시 설정 생략은 공급자의 기본 캐시 쓰기를 비활성화한다는 뜻이 아니므로 기본 30분 쓰기 단가로 예약한다. 나머지 단계는 Standard·30m를 명시한다. 출력 예산은 추론을 포함하며 비용에 추론 토큰을 이중 합산하지 않는다. Terra Standard 백만 토큰당 입력 $1·캐시 읽기 $0.05·30분 쓰기 $1.25·출력 $5를 사용한다. 모델별 단가·일/월 예약·입력 바이트 기반 보수적 상한을 호출 전에 검사하며 상한 초과는 차단한다. 단가 확인일은 2026-11-06이고 이후 실호출 승인 전 재확인한다.

미리보기 예시(유료 호출 없음):

```powershell
$env:VUDA_DELEGATE_STAGE = 'text'
$env:VUDA_DELEGATE_MODEL = 'gpt-6.1-terra'
node scripts/vuda/cli.mjs model-check VUDA-TERRA-TEXT-01 --preview
$env:VUDA_DELEGATE_STAGE = 'judgment'
$env:VUDA_DELEGATE_SOURCE_REQUEST_ID = '1bc2c9ac-c183-401c-b7ac-dccf5c7444f7'
node scripts/vuda/cli.mjs delegate T-0002 '기존 Lead 보고의 근거 부족과 다음 행동을 분석해줘' --preview
```

로컬 chat은 `/delegate T-0002 질문` 또는 `대리판단 T-0002 질문`을 받는다. 실제 호출에는 기존 일반 API 승인과 별개인 `VUDA_DELEGATE_SPEND_APPROVED=1`, 정확한 `VUDA_DELEGATE_APPROVED_REQUEST_ID`, 모델·단계·`VUDA_DELEGATE_MAX_USD`, 일/월 예산과 로컬 키가 필요하다. 이는 대화에서의 명시적 유료 호출 승인을 대체하지 않는다. CLI의 stdin JSON으로 requestId/conversationId/preview를 지정할 수 있고 chat은 설정된 정확한 승인 ID를 사용한다. 같은 ID의 예약은 모델을 바꾸거나 재시작해도 재호출하지 않는다. text는 model-check, 다른 단계는 delegate 명령을 사용한다. `VUDA_DELEGATE_REASONING`, `VUDA_DELEGATE_OUTPUT_TOKENS`, `VUDA_DELEGATE_INPUT_TOKENS`로 승인된 설정만 조정한다. API 키·로컬 비밀 설정은 출력·Git에 넣지 않는다.

맥락은 장기 목표·운영 정책·현재 작업·일시 질문으로 나눈다. 목표/전략/수용 기준·CSAT·Library/어휘/기사·학습 모델의 선택된 발췌에 출처·해시·생략 표시를 붙인다. VCP를 VCB로 임의 치환하지 않으며 이름·수용 범위가 불명확하면 UNKNOWN이다. 현재 역할과 최대 6개 기존 후보는 VFC에서 읽으며 전체 마스터플랜 순위라고 주장하지 않는다. 기존 Lead 보고는 사용자 소유 기록 중 대상 TASK와 일치하는 한 건만 사용하고 `VUDA_DELEGATE_SOURCE_REQUEST_ID`로 정확한 과거 사례를 선택할 수 있다. 전체 채팅은 보내지 않으며 같은 TASK의 이전 수용 응답은 최대 두 교환만 재사용한다. ChatGPT 웹 기억을 공유한다고 가정하지 않는다.

복잡한 판단은 `vuda_user_judgment_v1`의 동일한 5개 최상위 필드와 타입을 사용한다. decision enum·claims 최대 2개·정확한 Evidence ID enum·uncertainties 배열·approval_required는 유지한다. next_action은 상태 조회용 action enum 대신 최대 2,000자의 분석/대안/후속 행동 제안 문자열을 담으며, 로컬 실행 action은 항상 REPORT_ONLY로 분리한다. 충분한 판단 설명을 삭제하지 않으면서 기존 전체 자문 로컬 검증기로 변환한다. 상태 조회용 compact-v2 계약은 변경하지 않는다. 과거 Sol 실패를 모델 교체로 해결했다고 주장하지 않는다. 확인 가능한 TASK/Lead 상태는 독립 대조하되 설계·우선순위 서술은 MODEL_INFERENCE, 학습 가치와 사용자 수정 필요는 실제 평가 전 UNKNOWN/NOT_MEASURED다. QA 성공은 교육 효과나 제품 수용이 아니다. 중요한 사실에 근거가 없거나 정본이 바뀌면 초안을 차단한다. 4단계 초안도 읽기 전용 근거 보완 요청으로 한정하고 수신자·목적·기존 계약·수용 기준·허용 경로·금지 사항·후속 행동을 포함한다. 세션 전송·제품 작업·새 승인 생성은 연결하지 않았다. 일상적인 읽기 전용 권고와 사용자 고유 승인 상신을 구분하지만 판단 품질이 검증됐다고 표시하지 않는다.

3단계의 고정 사례 맥락에는 ACK 존재·RESULT 결함 사유·보고 시점과 관련 TASK의 현재 VFC/Git 포함 상태, 과거 실패/후속 통과 기록 시점을 함께 제공한다. QA 시점은 메타데이터이며 실제 로그 재검증으로 간주하지 않는다. 커밋 미확인은 Git 미포함으로 바꾸지 않는다. 초점 사례가 지정되면 무관한 후보 작업을 제외하고 현재 TASK와 기존 보고를 우선한다. 평가 기준 6개와 기대 사실·근거 해시는 실제 응답 전 기존 apiVerifications에 고정하고, 응답 후 기준을 변경하지 않은 채 별도 평가를 덧붙인다. 모델 서술의 품질은 typed claim 검사와 별도다. 고난도 판단 경로의 통신 시간 한도는 120초이고 토큰·비용·재시도 제한은 그대로다.

2026-11-06 기존 요청 `1bc2c9ac-c183-401c-b7ac-dccf5c7444f7`과 실제 VFC/Git로 임시 저장소에서 오프라인 흐름을 검증했다. T-0002 READY, 과거 Lead ANSWERED_UNVERIFIED, 독립 검증 false의 세 주장은 SUPPORTED였고 체크포인트 재진술을 실행 증거로 승격하지 않았다. 맥락→모의 판단→정본 대조→미전송 근거 보완 초안은 MOCK PASS다. 보수적 입력 계산 29,558, Terra 출력 8,192 포함 예약 상한 $0.0779075이며 정확한 tokenizer 실측이나 실제 모델 성능은 아니다. 근거 부족·목표 충돌·QA/학습 가치 불일치·우선순위 충돌·기술 대안·권한 모호성의 테스트는 계약 처리 검사이며 GPT 판단 품질 점수가 아니다. 추가 외부 호출·Lead 전송·TASK 실행은 0회이고 실제 사용자 개입 감소·모델 품질은 미측정이다. 다음 최초 실검증은 text 단계의 별도 승인 1회로 제한한다.

### Terra 순수 텍스트 실제 1단계 수용 — 2026-11-07

요청 `VUDA-TERRA-TEXT-20261107-01`은 별도 승인된 1회만 호출했다. gpt-6.1-terra / effort=none / Standard / 출력 상한 1,024, 입력 상한 4,096이며 프로젝트 맥락·JSON Schema·명시적 캐시 설정·도구를 보내지 않았다. 응답은 HTTP 200, status=completed, 최종 assistant message도 completed였다. 최종 텍스트는 `A software test checks whether software behaves as expected.`다. Response ID `resp_04fe825056aced2b016aee5504334887d282dbfeac7935bbce`, HTTP Request ID `req_11f3a609c6d349d3a5450952e97d01f2`, 수신 UTC 2026-11-06 22:30:29.309 / KST 2026-11-07 07:30:29.309이다.

원본 usage는 입력 36·출력 14·추론 0·캐시 읽기 0·쓰기 0·총 50토큰이다. 추정 $0.000106, 실제 청구액 UNKNOWN(null)이다. 이번 예약 $0.007905와 이전 예약 $0.232514를 구분하고 누적 $0.240419를 유지한다. 사용하지 않은 호출 승인이나 예약을 다음 단계 권한으로 넘기지 않는다. 수신 본문 SHA-256 `39b4ad1f8d72718ffd2da54295b80839914790d154c857f457643502c40b3aa6`을 별도 프로세스에서 재계산했고 저장 상태 ANSWERED·원본 출력·설정·사용량의 일치를 확인했다. 1단계 실제 정상 텍스트·보존·재시작 검증은 PASS이며 자문 판단 품질은 NOT_EVALUATED다. Sol 격리는 유지하고 연결 확인을 반복하지 않는다.

2단계는 추가 호출 없이 기존 T-0012 정본과 compact-v2 5필드 요청을 준비했다. Terra / none / 출력 4,096 / 입력 상한 16,000 / Standard / 30m 후보이며 현재 보수적 입력 14,429에서 최악 예약 $0.03851625, 입력 상한 전체에서는 $0.04048다. 제안 호출 한도는 $0.05, 기존 예약에 더한 일/월 누적 상한 제안은 $0.290419다. 이는 별도 1회 승인 대상이며 아직 호출하지 않았다. 수용 범위는 완전한 구조화 출력·보존·Evidence ID 형식이고 실제 분석·설계 판단 및 업무 대행의 수용과 구분한다.

### Terra 2단계 스키마 컴파일 거부 — 2026-11-07

승인 요청 `VUDA-TERRA-STRUCTURED-20261107-01`은 1회 전송 후 HTTP 400 `invalid_request_error / invalid_json_schema`로 거부됐다. 오류 param은 `text.format.schema`이며 서버는 Evidence ID의 `^EV-T-[0-9]+-[a-f0-9]{64}$` 정규식과 maxLength=96의 교집합을 컴파일하는 중 `Unable to determine if regex is empty` 및 compilation limits를 보고했다. 이는 확인된 서버 스키마 컴파일 거부이며 이전 Sol의 빈 output/max_output_tokens와 다른 실패다. 생성 응답 ID·usage·모델 판단은 반환되지 않았다. HTTP Request ID는 `req_8cdfef600d234045ada6be041adc8570`, 수신 UTC 2026-11-06 22:39:38.699 / KST 2026-11-07 07:39:38.699다. 원본 HTTP 오류 본문 SHA-256은 `c2b7d2c83cb1453756f5110e3ca0a10acf8f09c861730f6e5c90ed37cd30cb2c`이며 재시작 후 일치를 확인했다.

2단계는 FAIL/BLOCKED다. SERVER_SCHEMA_COMPILE=FAIL, JSON·출력 스키마·ID 형식·근거 검증은 NOT_RUN, 오류 원본 보존·재시작은 PASS다. 사용량은 명시적 0이 아니라 응답에 미제공됐고 추정/실제 청구액 모두 UNKNOWN이다. 이번 예약 $0.03851625를 환불하지 않고 이전 예약과 합쳐 누적 $0.27893525를 유지했다. 기존 1단계 정상 텍스트 PASS는 보존한다. 1회 승인은 소진됐으며 재시도·모델 전환·3단계 호출은 하지 않았다.

오프라인 최소 보완은 전송용 Evidence ID를 정확한 이번 registry ID의 enum으로 생성하고 전송 스키마의 maxLength를 제거하는 것이다. 기존 5필드·주장 최대 2개·UNKNOWN의 빈 ID 배열·로컬 ID 정규식/길이·TASK/SHA/시점·의미 검증은 유지한다. 전송 enum은 다른 ID 생성을 더 제한하며 로컬 검증을 대체하지 않는다. [공식 Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)가 지원하는 enum을 사용하고 빈/잘못된 registry는 호출 전에 거부한다. 실제 오류 본문 모의 재생·거부 후 재시작/중복 방지·허용 ID 집합·다른 TASK ID 거부·최신 소스 버전의 ID 갱신을 포함한 관련 검사 130/130 MOCK PASS다. 최종 전송 스키마는 객체 2개 모두 additionalProperties=false 및 전체 필드를 required에 포함하며 enum 총 16개·속성/enum 문자열 총 657자로 1,000개/120,000자 한도 이내다. UNKNOWN은 유효하고 로컬 길이 초과는 계속 거부한다. 이는 정적 계약 검사이며 수정안의 서버 컴파일 성공은 아직 미검증이다.

별도 재승인 후보 `VUDA-TERRA-STRUCTURED-20261107-02`는 같은 모델·none·출력 4,096·입력 상한 16,000을 유지한다. 최종 수정 payload의 보수적 입력은 14,801, 최악 예약 $0.03898125이며 전체 입력 상한 기준 $0.04048다. 현재 예약 $0.27893525와 이전 한도 $0.290419 사이의 여유 $0.01148375로는 부족하다. 요청 상한 $0.05와 누적 일/월 상한 $0.32893525가 새 승인 대상이고 아직 호출하지 않았다. 유료 호출 0회의 보완 결과를 실제 2단계 PASS로 승격하지 않는다. 호출 직전 최신 정본으로 enum을 재생성하며 이 정적 스냅샷의 Git 근거 ID를 재사용하지 않는다. 2단계 완료·JSON·스키마·참조·보존의 실제 PASS 후에만 3단계의 기존 ANSWERED_UNVERIFIED 사례 판단을 별도 승인 대상으로 준비한다.

### Terra 수정 스키마 실제 2단계 수용 — 2026-11-07

`VUDA-TERRA-STRUCTURED-20261107-02`는 별도 승인된 1회 호출에서 HTTP 200 / completed를 반환했다. gpt-6.1-terra / none / Standard / 30m / 입력 상한 16,000 / 출력 상한 4,096을 확인했고, 전송 직전 최신 T-0012 정본·6개 Evidence ID·QA SHA/시점과 승인한 스키마를 대조했다. 서버 스키마 수용·완전한 JSON·5필드·참조 ID 형식·정확한 전송 registry 결속·원문 보존·별도 프로세스 재시작 후 해시 일치가 모두 PASS다. 2단계 구조화 기술 검증은 종료하며 같은 연결/형식 검증을 반복하지 않는다.

Response ID `resp_0d61804313061029016aee5bdebe8487d2b6ca1915f73ee667`, HTTP Request ID `req_9fc233634d7c411ca4e9e6cbe1248a5a`, 수신 UTC 2026-11-06 22:59:45.153 / KST 2026-11-07 07:59:45.153이다. 원본 본문 SHA-256은 `ffdbf74cb806a768961b8c225802f2834b1b821b69e3182efbd7a043b377eb29`다. 입력 4,052·출력 191·추론 0·캐시 읽기 0·30분 쓰기 4,049·12시간 쓰기 0·총 4,243토큰, 추정 $0.00601925이며 실제 청구액은 UNKNOWN이다. 이번 예약 $0.03898125를 이전 예약과 구분하고 누적 $0.3179165를 유지한다. 이번 승인은 소진됐고 재시도·Lead 전송·TASK/DB/배포 변경·추가 API 호출은 없었다.

모델은 decision=UNKNOWN, task.status=COMPLETED, qa.result=fail, next_action=REQUEST_READ_ONLY_STATUS, approval_required=false를 반환했다. 두 typed 사실은 각각 현재 VFC 및 해시 일치 과거 QA에 의해 SUPPORTED다. 후속 로그 미열람·현재 QA/제품 수용 미확인은 불확실성으로 남겼다. 다만 과거 실패와 후속 통과가 “상충한다”는 서술은 시점/조건의 비교 없이 실제 모순으로 수용하지 않는다. 전체 자문은 UNKNOWN_NOT_VERIFIED이고 free prose는 MODEL_INFERENCE다. 모델의 승인 불필요 표시는 새 전송 권한이 아니며 Core의 실제 행동은 REPORT_ONLY, 전달 초안은 null이다. 이 결과를 실제 개발 판단 품질 PASS로 확대하지 않는다.

추가 호출 없이 준비한 3단계 후보는 `VUDA-TERRA-JUDGMENT-20261107-01`, Terra / medium / 입력 상한 32,000 / 출력 8,192 / Standard / 30m / 1회다. 기존 요청 `1bc2c9ac-c183-401c-b7ac-dccf5c7444f7`의 ANSWERED_UNVERIFIED 보고와 최신 T-0002/VFC/Git·목표/계약을 사용해 사실·추론·UNKNOWN, 근거 부족, 대안, 실행 가능한 읽기 전용 후속 행동, 사용자 고유 승인 경계를 평가한다. 현재 보수적 입력 29,827에서 최악 예약 $0.07824375, 입력 상한 전체 기준 $0.08096이며 요청당 $0.10·일/월 누적 $0.4179165가 새 승인 대상이다. 정확성·근거 충실도·실행 가능성·사용자 수정 필요를 JSON 유효성과 별도로 평가하며, 세션 전송·제품 업무 실행은 포함하지 않는다. 3단계 유료 호출은 아직 승인/실행하지 않았다.

### 실제 재검증 및 공식 지원 대기

2026-11-06 마지막 승인 호출 `VUDA-GPT-T0012-FINAL-20261106-04`은 HTTP 200이지만 `incomplete/max_output_tokens`, 원본 `output=[]`, 모든 사용량 항목 명시적 0이었다. Response ID는 `resp_07f89e042921ba83016aedd519fda487d28795831287f20c38`, HTTP Request ID는 `req_166c585c6a7346b8afe0392aced9862f`다. 요청 준비 기록은 UTC 13:24:39.747 / KST 22:24:39.747, 응답 수신은 UTC 13:24:44.478 / KST 22:24:44.478이다. API_PASS/PERSIST_PASS만 PASS이며 FORMAT_PASS/GROUNDING_PASS는 NOT_RUN, 자문은 UNKNOWN·E2E BLOCKED다. 수신 HTTP 본문의 SHA-256은 `d0df77ce47a38cc8588ffc26533d155c26a0abe850aac98641cf6813a04574b0`이며 원본 보존 기록을 대체하거나 수정하지 않는다.

지원 문의의 대상은 `POST https://api.openai.com/v1/responses`다. 실행 환경은 Windows (`win32`, OS release `10.0.26300`, x64), Node.js `v24.22.2` 내장 fetch / Undici `7.30.1`이며 OpenAI SDK는 사용하지 않았다. 요청과 반환값 모두 gpt-6.1-sol, effort=low, 출력 4,096, TTL=30m, service_tier=default이고 반환 reasoning.mode는 standard다. 12시간 캐시 쓰기 반환 토큰도 0이지만 실제 청구액은 UNKNOWN이다. 이번 예약 $0.076765와 이전 예약 $0.155749는 별도 기록했으며 누적 예약은 $0.232514다. 1회 승인은 소진됐고 동일 설정 재호출·자동 재시도·모델 전환을 허용하지 않는다. 지원 회신 후 원인·청구·해결안을 검토하고 필요한 최소 재검증을 별도 승인 대상으로 제시한다.

API 조직 ID와 프로젝트 ID는 로컬 설정과 보존 응답에서 확인되지 않아 UNKNOWN이다. API 키로 추정하거나 별도 API 조회하지 않는다. 제출자가 실제 사용한 API 조직·프로젝트를 Platform 설정에서 확인해 지원 문의에 추가해야 하며 키·인증 헤더·내부 업무 본문은 보내지 않는다. [공식 지원 안내](https://help.openai.com/en/articles/6614161-how-can-i-contact-support)에 따라 Help Center 우측 하단 채팅에서 문의할 수 있다. 준비 자료의 외부 제출은 별도 승인 전 수행하지 않는다. 접수번호는 아직 없으며, 전달받으면 기존 apiVerifications의 해당 requestId에 있는 support.supportCaseId와 연결한다. 새 이슈 관리 시스템은 만들지 않는다.

GPT 자문 BLOCKED는 선택적 자문 경로에 한정한다. 기존 규칙 기반 VFC/Git 조회·Lead 연결·승인 경계는 유지한다. 지원 대기 때문에 전체 제품 개발을 중단하거나 이미 승인된 업무를 새로 승인받게 하지 않으며, 소진된 전송·API 승인을 재사용하지 않는다.

### 2,048토큰 내 compact-v2 자문

2차 실제 호출 `VUDA-GPT-T0012-RECHECK-20261106-02`은 API_PASS/PERSIST_PASS, FORMAT_PASS=FAIL, GROUNDING_PASS=NOT_RUN, ADVICE_VERIFIED=NOT_ACCEPTED였다. 입력 3,883·출력 2,048·추론 0토큰, 추정 $0.030186(청구 실액 UNKNOWN)이다. status=incomplete, incomplete_reason=max_output_tokens이며 근거 실패로 분류하지 않는다. 보존된 4,556자 원문은 SHA-256 `fd78761f8d85e5a19992a8baab0f85775ae9087091245528f49ea13b543b0bbb`로 유지한다. 긴 grounds/unknowns/executionForbiddenWhen과 반복 메타데이터 뒤 9번째 주장 도중 끊겼고 기존 스키마는 최대 20개를 허용했다. 원문을 닫거나 복구해 정상 JSON으로 만들지 않는다.

기존 CLI 자문의 기본 요청은 `vuda_compact_advice_v2` strict JSON Schema다. GPT-6.1 Sol의 [Structured Outputs 지원](https://developers.openai.com/api/docs/models/gpt-6.1-sol) 및 [maxItems/maxLength 지원과 incomplete 처리](https://developers.openai.com/api/docs/guides/structured-outputs)를 확인했다. 기존 기록과 기존 호출자의 v1 어댑터는 유지하되 CLI에서 v1을 선택하는 환경 설정은 없다.

| 항목 | 기존 v1 | 기본 compact-v2 |
|---|---|---|
| 최상위 필드 | decisionType/grounds/recommendedNextAction/action/targetExecutor/userApprovalRequired/unknowns/executionForbiddenWhen/evidenceRefs/claims | decision/claims/uncertainties/next_action/approval_required |
| 주장 | 최대 20개, id/TASK/field/value/ID/SHA 반복 | 최대 2개, field/value/evidence_ids만 출력, 주장별 ID 최대 1개 |
| 설명 | 여러 장문 배열 | uncertainties 최대 2개·각 64 Unicode 문자, 나머지는 닫힌 enum |
| SHA·TASK·출처·버전·시점 | 모델 출력에 재진술 | 기존 내부 registry/diagnostic에 보존하고 정확한 ID와 최신 정본으로 검증 |

field는 최대 32자, 문자열 value는 ASCII 최대 64자, Evidence ID는 최대 96자다. next_action은 기존 허용 행동의 제안 enum이며 실행 권한이 아니다. 모델 출력에 추가 TASK/SHA 필드를 보내면 형식 오류로 거부한다. 정확한 전송 ID는 TASK·SHA·버전에 결속되므로 모델이 SHA를 되풀이하지 않아도 내부 정본 대조는 유지한다. 존재하지 않는 ID나 다른 TASK ID는 의미 검증에서 거부하고, 최신 파일 SHA/계약/HEAD 변화도 기존 방식으로 차단한다. 기존 SHA 오류·오래된 근거·내용 불일치 검사도 유지한다.

현재 T-0012 과거 QA 자문의 핵심 coverage는 task.status와 qa.result다. qa.result는 과거 실패 기록이며 현재 QA가 아니다. Git 및 목표·후속 증거는 계속 입력/진단/정본 대조에 포함한다. 두 주장으로 질문의 중요한 범위를 다룰 수 없거나 근거가 부족하면 decision=UNKNOWN과 uncertainties로 범위를 밝히도록 요구한다. 두 핵심 필드가 모두 독립 SUPPORTED가 아니거나 모델이 UNKNOWN이면 초안을 만들지 않는다. 다른 두 사실을 맞혔다는 이유로 핵심 범위를 충족한 것으로 처리하지 않는다. 자유 서술과 제품 수용은 여전히 UNKNOWN이며 자동 수용·사용자 승인·실행 권한은 생성하지 않는다.

출력 상한은 2,048토큰 그대로다. minified JSON과 명시적 길이 제한을 요구하고 canonical JSON은 1,536 UTF-8 바이트를 넘으면 거부한다. 최대 문자열/이스케이프 경계 사례는 1,373바이트, 실제 T-0012 컨텍스트의 정상 모의 응답은 415바이트였다. 이는 BPE 실측이 아닌 보수적 가시 출력 크기 검사다. 512토큰 이상의 여유를 목표로 하며 현재 GPT-6 모델에는 reasoning.effort=low를 명시한다. 비가시 추론·불필요한 공백 등 실제 모델 출력 길이는 오프라인에서 보장하지 않는다. 실제 상한 초과는 그대로 차단하며 자동 재시도하지 않는다.

응답 수신 시 incompleteReason과 modelOutputTruncated도 검증 전에 보존한다. incomplete/max_output_tokens는 OUTPUT_TRUNCATED(OUTPUT 단계), 완료됐지만 문법/스키마 위반은 FORMAT_INVALID, 유효한 JSON의 근거 실패는 GROUNDING_FAILED, 기타 미검증은 ADVICE_UNVERIFIED로 구분한다. 원문 저장 한도의 outputTruncated와 모델 상한 초과 modelOutputTruncated는 다른 필드다. 근거 검증에 도달하지 않은 부분 JSON을 GROUNDING_FAILED로 표시하지 않는다.

기존 실제 부분 응답을 임시 로컬 저장소에서 모의 transport로 재생해 OUTPUT_TRUNCATED·원문/Response ID/원인 보존·재시작 UNKNOWN을 확인했다. 원본 운영 기록은 수정하지 않았다. compact 및 기존 자문 오프라인 27/27 MOCK PASS, 전체 VUDA 94/94, 설정 13/13 PASS다. 응답 수집 중 정본 HEAD가 달라진 경우에도 GROUNDING_PASS나 지시 초안을 내지 않는 검사를 포함한다. 추가 외부 호출·Lead 전송·TASK 실행은 0회다. 실제 자문 E2E는 BLOCKED다.

현재 최소 입력 컨텍스트의 보수적 상한은 14,457토큰으로 계산됐다. 출력 2,048을 모두 쓰는 30분 캐시 쓰기 최대 예약 추정은 $0.0566225, 보수적인 12시간 쓰기 단가 상한은 $0.092765다. 입력·출력·캐시 조건에 따른 실제 청구는 미확인이다. 재검증이 필요하면 별도 승인된 T-0012 자문 1회만 하며 호출 직전 최신 토큰/비용과 기존 일·월 예약액을 합산해 확인한다. 기존 두 호출 승인은 소진됐고 출력 상한을 늘리거나 추가 모델 호출로 보완하지 않는다.

외부 전송은 제한된 사용자 입력과 TASK ID·상태뿐이다. 실행 전 보수적인 비용 예약을 잠금 하에 기록하고 일·월 상한을 넘으면 중단한다. 실패 시 예약을 환불하거나 재시도하지 않는다. 실제 입력·출력·추론·캐시 토큰을 `usage`에 기록하고 설정 단가로 추정 비용을 별도 기록한다. 이는 청구서 실측 금액이 아니며 단가 설정 오류·공급자 요금 변경까지 강제할 수 없다. 출력은 고정된 의도·TASK 제안에만 사용하고 사용자 승인이나 실행 근거로 쓰지 않는다.

## 로컬 대화에서 수용된 연결 근거 재사용

### 응답 검증 계약과 기존 정본의 후속 조사

전달·응답 lifecycle은 기존 상태를 유지하고 `transportState`와 `validation`을 따로 표시한다. 실제 ACK 근거가 있으면 `TRANSPORT_ACKED`다. 검증은 `ANSWERED_UNVERIFIED`(답변 수신·독립 근거 부족), `VERIFIED`(조회한 VFC/Git 근거와 해당 주장 일치), `CONTRADICTED`(알려진 정본과 주장 충돌), `BLOCKED`(정본/관측 접근 불가)로 구분한다. lifecycle의 `ANSWERED`는 검증 필드의 `VERIFIED`와 함께만 새로 기록한다. 기존 `ANSWERED_UNVERIFIED` 기록은 소급 승격하지 않는다.

`RESULT_MARKER_MISSING`과 `INDEPENDENT_EVIDENCE_MISSING`는 독립된 결함이다. RESULT가 빠진 구조화 답변도 같은 Request ID·Lead·사용자 메시지 해시·turn·순서·ACK를 만족할 때만 미검증 답변으로 보존한다. 수집한 원문 줄과 digest, 원본 Codex 항목 참조를 보존하며, 비밀값이 의심되는 원문은 복사하지 않는다. 기존 요청 `1bc2c9ac-c183-401c-b7ac-dccf5c7444f7`은 Codex 원문 항목 `msg_0fc29efbd8f43a88016aed9abc6b9c87d0a143550a1485f876`을 참조한 채 `ANSWERED_UNVERIFIED`를 유지한다. 이번 조사에서 해당 ACK/응답을 다시 읽거나 재전송하지 않았다.

향후 상태 응답 계약은 `status:"RESULT"`, `evidence_origin`(independent/checkpoint/unknown), `evidence_refs`(VFC TASK와 Git HEAD 참조)를 요구한다. 참조 문자열이나 모델의 독립 조회 주장은 증거가 아니다. VUDA가 읽은 정본과 대조하고, 체크포인트 재진술은 표식이 정상이어도 VERIFIED로 인정하지 않는다. `leadLookup:UNPROVEN`은 Lead 자체의 조회 실행을 증명하지 못했다는 뜻이다. VFC 상태, Git 통합, QA, 실제 제품 수용을 별도 필드로 구분하며 마지막 두 항목은 별도 증거가 없으면 UNKNOWN이다.

2026-11-06 미확인 4건의 기존 리뷰·Git을 조사한 결과는 아래와 같다. 짧은 SHA는 Git `cat-file --batch-check`로 모호하지 않은 commit 객체인지 확인해 전체 SHA로 해석한다. 해석 실패는 UNKNOWN이며 VFC 정본 값은 수정하지 않는다. T-0006은 VFC `verified_commit`이 비어 있어 기존 독립 리뷰의 대상 커밋을 별도로 확인했다. 앞서 수용한 T-0195·T-0527·T-0528 Git 포함 증거는 다시 조사하지 않았다.

| TASK | 검토 대상 전체 SHA | 현재 main 포함 | 기존 수용·QA 한계 |
|---|---|---|---|
| T-0006 | `6165b71607447f33a3951b2b82fee29638f5cf15` | 확인 | `verification/reviews/T-0006-codex-r2.md` APPROVE, 관련 60 passed/skip 0 로그 검토. 상위 AC1은 PARTIAL. VFC verified_commit은 여전히 미기록. |
| T-0007 | `37132a83a8c5dcbe4f97fd425989afb350615207` | 확인 | `T-0007-codex-r1.md` APPROVE, 기존 4,281 pass/247 skip 기록. 리뷰의 테스트 직접 실행은 false. skip은 PASS가 아님. |
| T-0008 | `b3c55933a19557d7369d8a8a97c3d2357ce74658` | 확인 | `T-0008-orch-20261008T235208-44646b-r1.md` 범위 한정 APPROVE, 리뷰 직접 테스트 false. 상위 목표 전체 수용 아님. |
| T-0164 | `0ef4f090a8fb1305c4a94f713bd5438d80549464` | 확인 | `T-0164-codex-review-0ef4f090a.md` 정적 APPROVE. 작성자 2,294 pass/2 skip 기록, 독립 테스트는 NOT_RUN. |

4건 모두 VFC COMPLETED와 기존 범위 수용 기록이 있으며 Git 포함을 새로 확인했다. 이는 현재 QA 재실행이나 실제 제품·학습 효과 수용을 뜻하지 않는다. 현재 QA·제품 수용은 해당 증거가 없으면 UNKNOWN으로 둔다.

T-0002는 data-contract 소유, READY, run 없음, 의존성 없음, approval_required=false다. 허용 범위는 지정 worktree `D:/workspace/vocaflow-t0195-r4-native`의 `docs/platform-audit/step3/migration-diff/**`, 개발 DB 읽기이며 apps 및 migration 변경은 금지다. 지정 브랜치가 일치하고 tracked 변경·소유 잠금이 없으며, 같은 owner의 실행 중 VFC 작업은 조회에서 없었다. 기존 Lead PID 16360과 UUID도 일치했다. 이는 작업 계약상 실행 가능성 확인이며 실시간 세션의 유휴를 보장하지 않는다. 기존 1회 상태 질의 전송 승인은 소진됐으므로 실제 작업 인계 전송으로 전용하지 않는다. 인계는 새 TASK/Lead 없이 기존 담당자에게 해당 TASK만 전달하는 명시적 범위를 확인한 뒤 수행한다.

### 다음 실제 업무: 승인 대기 상태 질의

실제 작업 인계는 상태 질의 승인과 별개다. 사용자 명시 승인된 정확한 메시지·TASK·계약·Lead 결속에 대해 `ONE_EXISTING_READ_ONLY_TASK_HANDOFF` 범위를 사용한다. 기존 저장소·승인 결정·원자적 전송 예약·CLI queue를 재사용하며 일반 작업 전송 권한으로 확장하지 않는다. 로컬 `handoff` 모드는 stdin JSON(requestId/taskId/taskContract/message/messageHash)으로 승인 대기 기록만 만든다. 기존 지시 ID 승인 입력이 정확한 digest·만료를 확인한 뒤 한 번 전달한다.

현재 인계 범위는 VFC READY, run 없음, 의존성 충족, approval_required=false, 기존 owner/세션 일치, DB read, docs/** 전용 TASK다. 이를 준비·승인·전송 직전에 재확인한다. 이전 상태 질의 승인은 사용할 수 없고 불확실한 전송은 재전송하지 않는다. ACK/차단 회신 원문은 작업 착수·완료와 분리한다. 착수·산출물·완료는 기존 VFC 실행 및 실제 파일 근거가 필요하며 ACK가 있는 장기 작업을 2분 경과만으로 실패 처리하지 않는다.

사용자 승인된 T-0002 인계 `9e0f6b4b-1472-4e69-a157-a5c7061e61b3`의 메시지 SHA-256 `a182d1512426517b4093ce6126ae6a779ac4e75ac2ddf5705035600c5ee8a5e3`를 대조하고 2026-11-06T10:28:19.749Z 한 번의 전송 예약을 소비했다. 같은 turn `01a1b067-139a-7052-9893-6638833bb1d0`의 실제 사용자 메시지 `01a1b067-1824-7781-a3da-33517423408a` 수신을 확인했다. 이 시점은 DELIVERED이며 ACK·TASK 착수·완료를 뜻하지 않는다. 후속 실제 결과는 해당 VUDA 요청과 VFC 기록으로 확인한다. 관련 회귀는 67/67 통과했다.

`Lead에 현재 진행 상황을 확인하고, 실제 결과를 검증해서 나에게 보고해.`와 `리드한테 진행 현황 좀 알아봐서 보고해`, `Lead에게 상태 좀 물어봐`는 기존 전송 어댑터·Request ID·원자적 저장을 이용해 읽기 전용 질의 계획과 새 승인 요청을 만든다. 메시지에는 기존 Lead의 현재 담당 TASK 목록을 포함하고 실행·QA·DB·코드·VFC·Git 변경을 금지한다. 표시된 정확한 메시지·대상·결속·digest·만료가 승인 대상이며 승인 전 전송은 0회다.

같은 사용자·Lead·결속에 유효한 승인 대기 질의가 있으면 다른 표현으로 반복해도 같은 요청을 재사용한다. 모호한 지시나 Root/QA/DB/제품 변경·승인 없는 전송 등이 섞인 지시는 질문으로 돌려보내며 새 요청을 만들거나 전송하지 않는다. 이는 제한된 규칙 기반 인식이다. 복합 문장 전반의 의미·의도 일반화를 보장하지 않으며, 유료 GPT API의 자연어 판단은 키·예산·비용 동의와 실제 검증이 별도로 필요하다.

운영 기록은 기존 VUDA 소유 저장소의 요청·승인·전송 예약·관측 결과로 한정한다. 사용자 수용된 과거 ACK 문서와 운영 명령은 분리한다. 과거 ACK/소진된 승인으로 새 지시를 승인하지 않는다. 기존 저장소의 잠금·원자적 교체·재시작 복구를 재사용하며 DB 승인 티켓·VFC 계약은 변경하지 않는다. 상태 질의 답변은 ACK와 RESULT를 별도로 수집하고 VFC/Git과 대조해 `ANSWERED` 또는 `ANSWERED_UNVERIFIED`로 보고하며 제품 TASK 완료를 뜻하지 않는다. socket 10061은 독립된 BLOCKED이고 버전 검증된 로컬 관측 경로를 사용할 수 있다.

후속 보완의 VUDA 검사는 62/62 통과했다. 실제 새 Lead 전송·응답·결과 보고 전체 E2E는 새 명시 승인 전에는 미실행이다. 사용자 개입 감소는 완료 전 추정하지 않고 해당 요청의 사용자 지시·승인 수신·수동 복사/전달·완료된 자동 단계만 구분한다.

`현재 Codex Lead 연결 상태와 마지막으로 확인된 ACK 결과를 알려줘.`는 아래 사용자 수용 기록과 현재 VFC·Git을 읽는다. 보호된 원본 증거·Codex DB·VUDA 상태는 읽거나 쓰지 않는다. 현재 VFC의 UUID 결속·등록 PID 생존과 과거 ACK를 구분하며 PID 생존만으로 활성 세션·실행을 주장하지 않는다. 공식 API 실시간 연결, 운영 상태 자동 기록, 일반 업무 실행은 미수용으로 표시한다. 일반 대화 기록·명령 저장은 기존 저장소를 재사용하지만 이 읽기 전용 답변과 계획은 거기에 등록하지 않는다.

`T-0002 작업을 분석해. 실행 전에 계획만 보여줘.`는 VFC의 담당자·세션·계약·의존성·필요 승인·예상 단계를 출력한다. 명령 생성·승인 소진·전송은 하지 않으며 다른 대상 TASK를 선택하지 않는다. 정확한 TASK가 없으면 질문한다. 기존 보호 저장소 접근은 새로 허용하지 않았다.

아래 블록은 위 실제 E2E 및 사용자 수용의 재사용용 요약이다. 원본 기록이나 실시간 조회, VFC 계약, 승인 티켓의 대체물이 아니며 실행 권한을 부여하지 않는다.

<!-- vuda-accepted-connection:start -->
```json
{
  "schema": 1,
  "historical": true,
  "lead": "01a18b1f-557c-7a83-afb7-27129d09e4ef",
  "ack": {
    "state": "ACKED",
    "requestId": "VUDA-PING-20261106-62c1a642-ad0b-482c-9816-faa3b082d72c",
    "lead": "01a18b1f-557c-7a83-afb7-27129d09e4ef",
    "turnId": "01a1af81-95aa-73a1-b2d9-190677b52be5",
    "receivedItem": "01a1af81-986c-7630-9ec7-fcb4c9704e2d",
    "assistantItem": "msg_0fc29efbd8f43a88016aed7110061887d0ac41907e77bd3346",
    "receivedOrdinal": 63729,
    "assistantOrdinal": 63730,
    "source": "LOCAL_CODEX_STORE_READ_ONLY",
    "cliVersion": "0.166.0",
    "filesUnchanged": true
  }
}
```
<!-- vuda-accepted-connection:end -->

기존 17개 파일의 해시 manifest는 과거 검증 대상을 고정한 채 비활성으로 보존한다. 이후 채팅 코드가 바뀌었다고 해시를 갱신하거나 과거 조회 승인을 되살리지 않는다.

2026-11-06 실제 `node scripts/vuda/cli.mjs chat`에 위 두 문장을 입력해 확인했다. 상태 질문은 Git `c5465399900e968f08441d6183ce5515fcf428c4`와 VFC 조회 시각 `2026-11-06T07:36:37.045Z`를 출력했다. 같은 UUID의 `data-contract` 등록 PID 16360은 생존, 과거 `r0-learning-journey` PID 2768은 생존 미확인으로 구분했고 현재 세션 활성·실행은 미검증으로 표시했다. 마지막 ACK는 위 수용 기록의 Request ID와 같은 turn의 항목을 출력했다. 계획은 실제 VFC `T-0002 READY`, owner `data-contract`, 계약 `03e08c5ab3d9dce883f3d437f8a647ba46137271d59486472a5792ca000cbf79`와 새 메시지 승인 필요·예상 6단계를 출력했다. 새 명령 생성·전송·운영 상태 기록은 하지 않았다.

새 대화 검사 6건을 포함한 VUDA 61/61이 통과했다. 재시작·같은 질문 반복 시 보호 저장소/유료 API/전송을 호출하지 않는 검사와 실제 VFC/Git 채팅 자식 프로세스 검사도 포함한다. 기존 저장소의 Request ID/계약 중복 방지, 단일 writer 잠금, 임시 파일·fsync·rename, 불명확한 전송 결과의 재전송 금지, 승인 만료·결속 변경 거부를 재사용한다. 운영용 ACK 상태 기록 자체의 실제 수용을 뜻하지 않는다. 가드·DB 승인 122/122의 기존 증거는 재사용하며 가드는 다시 열지 않았다. 변경 파일 검사에서 비밀값 패턴 0건이고 보호된 증거·자격·승인 티켓 원본은 커밋 대상이 아니다.

## 수용 상태

2026-11-06 구현 시점 기준:

| 단계 | 상태 | 확인 / 남은 조건 |
|---|---|---|
| P0 | PARTIAL | 지정 Lead의 공식 queue 1회→실제 수신→ACK는 사용자 PASS. 제한 승인 후 기존 ACK의 실제 읽기 전용 자동 수집·출력·파일 불변도 PASS. 운영 상태 기록과 새 상태 질문·결과 대조·자동 보고 전체 왕복은 미검증/새 승인 대기. |
| P1 | PARTIAL | Telegram 어댑터·인증·공유 상태·알림 모의 검증. 토큰·사용자 매핑·실제 모바일 왕복 미검증. |
| P2 | PARTIAL | 로컬 stdio MCP 프로세스 검증. 공식 ChatGPT Plugin 원격 연결·인증·승인 처리는 BLOCKED. |
| P3 | BLOCKED | 실제 Agent와 원격 채널을 포함한 전체 업무 흐름, 장시간 실환경 복구·효과 측정은 미실행. |

초기 `thread/read` 실패는 셸의 잘못된 CODEX_HOME과 관련돼 있었다. `CODEX_HOME=D:/cx`에서 Root·Lead의 공식 저장 기록 조회는 성공했고, 기존 control socket의 proxy는 연결 거부(10061)였다. 별도 조회 서버의 `notLoaded`를 실제 Lead 종료로 해석하지 않는다. 이후 별도 1회 승인으로 지정 Lead에만 `VUDA-PING-20261106-62c1a642-ad0b-482c-9816-faa3b082d72c`를 전송했고 같은 turn의 수신·assistant ACK·VFC 불변을 확인했다. 이 승인은 소진됐으며 추가 메시지는 보내지 않았다.

테스트의 Agent/API/Telegram 모의 성공은 실제 서비스 성공으로 표시하지 않는다. 현재 실제 API 토큰·청구 비용·수동 중계 감소량은 미측정이다. 모든 수용 조건이 충족되기 전 VUDA 전체 완료로 보고하지 않는다.
