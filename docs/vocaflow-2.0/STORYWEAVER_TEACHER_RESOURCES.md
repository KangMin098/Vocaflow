# StoryWeaver 교사용 자료 — 큐레이션과 Play 활용 설계

> 2026-12-14 · 상위: [STORYWEAVER_PLATFORM_PLAY_DESIGN](./STORYWEAVER_PLATFORM_PLAY_DESIGN.md) · 판단부 `apps/web/src/lib/library/storyweaver-teacher.ts` · 어드민 `/admin/play/curation?tab=teacher`

## 1. 원천에 실제로 있는 것 (2026-12-14 로그인 확인)

| 자료 | 위치 | 권리 | 쓰임 |
|---|---|---|---|
| 교육자용 주제 목록(Lists) 236개 | `/en/lists` · 분류 12(STEM · Read Aloud · Language and Grammar · Life Skills · SDGs …) | 표기 없음 | 책 묶음·주제 신호 |
| 목록 설명(지도 의도) | 공개 API `GET /api/v1/lists/<id>` → `data.description` | 표기 없음 → 참고용 | 큐레이터 참고 |
| **책별 수업 활용 안내** | 같은 응답 `data.books[].usageInstructions.txt` | 표기 없음 → 참고용 | 활동 유형 판정·Play 활동 설계 근거 |
| 책 본문·삽화 | 기존 입고 | CC BY 4.0 | 기존 Play 원작·판 |
| 낭독(Readalong)·영상 | 사이트·YouTube | CC BY-NC-ND 4.0 | **가져오지 않음** |

목록 색인(`/node/api/v1/lists/home` 등)은 로그인 토큰이 필요하다. 스크립트는 토큰을 쓰지 않고, 로그인한 브라우저의 목록 화면에서 ID 를 모아 `scripts/lcp/sourcing/catalog/data/sw-teacher-list-ids.txt` 에 둔다(현재 94개 · 236개 중).

## 2. 어드민 큐레이션 (구현됨)

1. **수집** `pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs sw-teacher [--commit]` — 목록 상세를 읽어 영어 책마다 소속 목록·안내문을 합치고 활동 유형을 판정한다.
2. **저장** `library_seed_catalog.curation_meta.storyweaver_teacher` = `{lists[], usage_en[], kinds[], rights:'reference_only', synced_at}`. 은행 책은 같은 값을 `library_books.curation_metadata.teacher_guide` 에도 둔다. 마이그레이션 없음(jsonb 키 추가, 다른 키 보존).
3. **활동 유형 8** discuss · predict · draw · observe · experiment · move · write · research (낱말 규칙, 맞는 것 없으면 discuss).
4. **화면** Play 큐레이션 「교사용 자료」 탭 — 유형 칩·은행 필터·유형별 Play 활용 표·책별 원문(접힘, 참고용).

첫 수집(2026-12-14): 목록 94 · 영어 책 292 · 안내문 276 · 카탈로그 일치 289 · 은행 20. 유형 discuss 254 · write 56 · draw 51 · research 31 · predict 24 · observe 5 · move 4 · experiment 3.

## 3. Play 활용 설계

원칙: 안내문 원문은 아이·보호자 화면에 옮기지 않는다. 유형을 **Play 고유 활동 틀**로 바꾸고 문구는 새로 쓴다. 채점은 사전 구축 정답이 있는 활동만(학습 화면 상호작용 원칙 · 탐색/클릭 숙달 산입 금지).

| 유형 | Play 활동 | 기능 | 자리 | 채점 |
|---|---|---|---|---|
| predict | 다음 장면 맞히기 — 중간 쪽에서 멈추고 다음 쪽 그림 2~3장 중 고르기 | 읽기 | 책 읽기 중 | ○ (정답 = 실제 다음 쪽) |
| write | 문장 완성 — 책 낱말 타일로 문장 틀 채우기 (C 섬) | 쓰기 | 다 읽은 뒤 | ○ (타일 정답 사전 구축) |
| discuss | 책 이야기 질문 — 그림 보고 문장 틀로 영어 한 마디 | 말하기 | 다 읽은 뒤 | × |
| draw | 그려서 말하기 — 그리고 영어 낱말로 이름 붙이기 | 말하기 | 다 읽은 뒤 | × |
| observe | 찾아보기 미션 — 집·밖에서 책 속 물건 찾기 | 말하기 | 다 읽은 뒤 | × |
| move | 따라 하기 몸놀이 — 책 속 동사 듣고 몸으로 | 듣기 | 다 읽은 뒤 | × |
| experiment | 보호자와 해 보기 — 안전한 집 실험 | 듣기 | 보호자 안내 | × |
| research | 조사·발표 확장(고학년·교실) | 말하기 | 보호자·교사 안내 | × |

연결:
- **섬(밴드)** A(V0)는 move·draw 만, B(V1)는 + predict·discuss, C(V1~V2)는 전 유형.
- **서가** 목록 분류 STEM·Environment → 과학·자연, My World·Life Skills → 생활, History and Culture·SDGs → 세계·사람, 나머지 → 이야기(기존 `play_slate.shelf` 가 있으면 그것이 우선).
- **4기능 성장 기록** 채점 활동(predict·write)만 읽기·쓰기 성장에 산입. 자유 활동은 참여 금화만.
- **보호자·교사 화면** 책마다 「같이 해 보기」 한 줄(새로 쓴 한국어) + 유형 — 교실 채널(SD-R0-04 후순위)이 열리면 학급 과제 카드로 재사용.

## 4. 다음 단계 (미구현)

1. 「Play 활동 카드」 저장: `teacher_guide.play_activity = {kind, prompt_ko, frame_en, answer?, made_by, reviewed_by}` — 제작·검수 계정 분리(기존 판 관문과 같음).
2. predict 카드: 책 작업대에서 멈출 쪽·보기 그림 고르기 → Play 원작 리더에 끼우기.
3. 나머지 142개 목록 ID 수집(로그인 브라우저) 후 재실행.
