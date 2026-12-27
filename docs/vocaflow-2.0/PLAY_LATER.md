# Play 「나중에」 목록

> PLAY_RUN_ORDER §7. 넘긴 것을 한 줄씩: 무엇 · 어느 마디 · 왜 넘겼나. M6 뒤에 한꺼번에 본다.

| 무엇 | 마디 | 왜 넘겼나 |
|---|---|---|
| 실제 패드 측정(프레임, 장면 2초 안) | M6 뒤 | 지침 §7 에 알려진 것 |
| 그림만으로 뜻이 약한 낱말 sad · head · foot · run · mom · brother | M6 뒤 | 지침 §7 |
| 낱소리 녹음 · 구간 다 · 라 들여온 책의 낭독 | M6 뒤 | 지침 §7 |
| Play 와 플랫폼의 경계(import 36 · 표 권한 28) | M6 뒤 | 지침 §7 |
| 이야기 날 보는 시간 약 32% | M6 뒤 | 지침 §7 |
| 그림 말하기: 저장이 끝나지 않는 기기 오류의 탈출 · 다른 말하기 틀의 녹음 중 내부 이동 | M2 | 44차 남은 것 · 작은 보호 |
| 섬 2 독립 말하기를 5일 코스 · 성장 기록에 잇기(새 기록 계약 · DB) | M2 뒤 | 41~44차 — 발행 코스 계약을 바꾸지 않고는 못 넣음 · 지금 연습은 기록 없음 |
| 섬 2 다섯 축 독립 검수(word_picture · audio · unique_answers · child_safety · character_style) | M6 뒤 | 지침: 섬 2 는 자동 검사로 대신 · review 에 pending 으로 남김 |
| story-review 시험이 작업 폴더 자료를 복사하는 꼴(fixture 를 따로 두기) | M6 뒤 | 46차 사본에서 추적 안 된 기록을 빼는 것으로 막음 |
| 저장소 자리 옮긴 뒤 다른 worktree 의 node_modules 가 옛 경로를 가리킴(pnpm 이 처음부터 다시 깔기를 물음) | M6 뒤 | 46차 main 만 다시 깔았다 |
| 결정: EnKo 는 지금 코드 그대로 | — | 권고안(사용자 예시) |
| 결정: 섬 2 review 는 kind automated_checks · independent_review pending | M2 | 독립 검수 대신 자동 검사(지침) — 사람 · AI 검수로 세지 않는다 |
| **코스 시작 서버 동작(beginKidsCourse)이 개발 서버에서 30초 남짓 · 그동안 다른 요청도 막힘**(이벤트 루프). validatePlayBundle 7ms · 꾸러미 질의 0.5s 라 원인 아님 — 프로파일 필요. 섬 3 꾸러미(3.7MB)가 들어가면 더 볼 것 | M3 안 | 48차 브라우저 걷기에서 잼. 기능은 됨(기다리면 넘어감). 운영 빌드 값은 안 잼 |
| walk-day.mjs 가 코스 안 책 활동에서 시작 단추 응답(30초)을 못 기다려 멈춤 — probe-book-step.mjs 처럼 단추가 사라질 때까지 기다리기 | M6 뒤 | 걷기 도구 문제 |
| `next build` 의 lint 가 CSAT 묶음 화면 `bound` 미사용 변수(ef3ccf813 · 다른 작업자)에서 실패 — `--no-lint` 빌드는 통과 | — | 다른 작업자 몫 · 손대지 않음 |
| 섬 3 소리 735 · 그림 70 없음 → 화면 관문(load-course: 파일 다 있어야)이 그 코스를 숨김. 파일이 서면 그대로 보인다 | M3 | 결정: 관문 유지(깨진 화면 방지) · 빈 자리 = 화면에 안 나옴 |
| 섬 3 낱말 113 kid_safe · V0 판정은 에이전트 판정 — 사람 확인 | M6 뒤 | 섬 2 와 같은 규칙으로 개발 DB 에 넣음(승인 대기열 §7) |
# everyEn Play — 나중에 목록 (D3 이야기 영상 줄)

- 2026-12-27 D3: 섬 1 이야기 영상 v2 여섯 편 완료(`retime.py`, 커밋 ceb59d45a). 길이 20.7~27.9초라 목표 22~25초를 양쪽으로 조금 벗어난다(꼬리만 자르는 방식의 한계).
- 남은 아홉 편(sky-things · colors · numbers · animals · my-room · body-friends · breakfast · hands-help · feet-go): 쪽 그림 전부 통과, 낭독도 꾸러미 narration_v2 에 문장 전부 있음 — 대응표 `art-src/game/story-anim/narration-plan.json`(책 id · 문장 url · sha256 · 초). 굽는 일은 편마다 오려낼 상자와 장면 코드(`cuts4.py`·`four.py` 식)가 새로 드는 일이라 한 스크립트로 못 굽는다. 틀(장면 종류)을 정한 뒤 밤에 돌린다.
- 섬 2: 쪽 그림이 전부 통과한 이야기가 아직 없다(snack-party 1/6, 나머지 0). 그림 줄(D1) 뒤로 넘긴다.
- 올리기 목록: mp4 는 git 밖. 새 판 파일명·sha256 은 `stories.json` 에 있다.
- (50차) 개발 DB `play_bundle_upload_parts` 조각 행 4(3.7 MB)가 남는다 — 지우기는 삭제라 M7 결정지에. 섬 4 이후 큰 꾸러미도 같은 나눠 올리기를 쓴다.
- (50차) papercut R24 계약(`art-src/game/runtime-r24.json`)의 이야기 그림 해시가 R42 교체 뒤 낡았다 — 앱 시험은 파일 존재로 대신 본다. 계약 파일 갱신은 D1 몫.
- (50차) 섬 4 kid_safe 164 · 사전 새 행 11 은 에이전트 판정이다 — 사람 확인(섬 3 113 과 함께). 되돌리기 down.sql 은 표시 키(field_provenance.play_island4)로 목록 없이 돈다.
- (50차) `PaperHome` 화면 읽기 제목 · 놀이 그림(`home-layers` · `use-activity-stage`)이 letter/phonics 만 알고 섬 4 는 기본값(소리 섬)으로 떨어진다 — 섬 4 화면 짜기 때 word-island 를 더한다(디자인 줄).
- (50차) 섬 4 그림 문장 고르기 칸의 imageAlt 가 한국어(`<뜻> 그림`)다 — 섬 3 과 같은 꼴. 아이 화면 한국어 0 과 맞는지(화면 읽기 전용 글) M7 결정지에.
- (52차) 섬 5 kid_safe 122 · 사전 새 행 9 는 에이전트 판정이다 — 사람 확인(섬 3 · 4 와 함께). 되돌리기 down.sql 은 표시 키(field_provenance.play_island5)로 목록 없이 되돌린다.
- (52차) 섬 5 자주 쓰는 낱말에서 spear · wound 를 뺐다(아이 그림책 뜻이 다치는 장면) — 섬 3 die 제외와 함께 M7 결정지에.
- (52차) 섬 5 는 관계 말 대조 칸이 없다(관계 말은 섬 4 에서 끝남) — 섬 5 문장에서 관계 말을 다시 잴지 M6 뒤에 본다.
- (52차) 차례 놓기 장면 102 장은 장면 문장 하나에 그림 하나다 — 그림이 오면 첫 장면만 보고 답이 나오는지 눈으로 본다.
