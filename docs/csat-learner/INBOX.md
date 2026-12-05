# 작업 지시함 — 검수 세션 → 작업 세션

검수 세션(Claude chat)이 10분마다 `STATE.md`와 `samples/PROGRESS.md`를 읽고, 다음 지시를 이 파일에 올린다. 작업 세션은 아래 규칙으로 이 파일을 읽는다. 사용자가 지시를 옮겨 적지 않는다.

## 지금 지시

- seq: 6
- 지시문: `docs/csat-learner/CSAT_LEARNER_SAMPLE_TASK_6.md`
- 한 줄: 시각 시안(`samples/bundle-scene-prototype.html`)을 묶음 1에 옮기고 비교 캡처 → 묶음 2~6 → §5 「가져갈 한 줄」.
- 권장 모델: Fable 5.2 또는 Opus 5.5 · 추론 강도 높음. team agent, 사용자 승인 없이.

## 작업 세션 규칙

1. 이 파일의 `seq`가 `STATE.md`의 `done_seq`보다 크면 그 지시문을 끝까지 읽고 바로 진행한다. 사용자에게 묻지 않는다.
2. 시작할 때 · 큰 단계를 끝낼 때 · 막혔을 때 `docs/csat-learner/STATE.md`를 아래 꼴로 덮어쓴다(이 파일 하나만, 10줄 이내).
   ```
   working_seq: 6
   done_seq: 5
   updated: 2026-12-05 11:20 KST
   now: 묶음 1 근거→정답 장면 구현 중
   blocked: 없음        # 막혔으면 무엇이 필요한지 한 줄
   ```
3. 지시를 끝내면 PROGRESS.md에 그 차수 절을 쓰고, STATE.md의 `done_seq`를 올린 뒤 이 파일을 다시 읽는다. `seq`가 그대로면 **아무 작업도 만들지 말고** 「대기」 한 줄만 남기고 끝낸다(다음 주기에 다시 확인).
4. 지시문에 없는 일을 스스로 늘리지 않는다. 사용자 결정이 꼭 필요한 것(DB 구조 변경 · 인증 키)은 STATE.md `blocked`와 PROGRESS.md 「결정 필요」에만 적고 나머지를 계속한다.
5. 진행 중에 `seq`가 올라가 있으면 지금 지시를 끝낸 뒤 새 지시로 간다. 지시문에 「즉시」라고 적힌 경우만 바로 바꾼다.
