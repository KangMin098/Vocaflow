# everyEn Play — 영상 원천 큐레이션 (설계 정본)

> 2026-12-12 · 화면 `/admin/video` 의 everyEn Play 공정 패널 · 도움말 키 `play-video-sources`.
> 규칙의 코드 정본은 [`registry.ts`](../../apps/web/src/lib/play-video-sources/registry.ts)(원천·라이선스·활용 방식·권리 확인 목록·시작 후보)와 [`model.ts`](../../apps/web/src/lib/play-video-sources/model.ts)(관문·상태 전이)다. 이 문서와 코드가 다르면 코드가 맞고 이 문서를 고친다.
> **라이선스 사실은 2026-12-12 공식 페이지 조사 기준이며, 항목마다 다시 확인한다.** 원천 정책이 바뀌면 `registry.ts` 를 고치고 승인 항목의 근거 주소를 다시 연다.

## 1. 목적

Play 영상 공정(우주·동물·지구·역사·과학·낱말 동작 시리즈)에 쓸 외부 자료를 **공개 라이선스 원천에서 항목 하나씩** 들여온다. 자체 제작만으로는 장면·실사 소재가 부족하고, 상업 재사용이 허용된 원천은 많지만 원천마다 함정(제3자 저작물·로고·별도 라이선스 영상)이 다르다. 이 화면은 그 함정을 원천별 확인 목록으로 고정하고, 작업자 확인 → 다른 계정의 승인을 기록해 Play 유닛 연결 때 다시 확인할 수 있게 한다.

## 2. 원천 7종

| 우선 | 원천 | 라이선스(조사 기준) | 허용 활용 방식 | 핵심 권리 함정 | Play 활용 시리즈 |
|---|---|---|---|---|---|
| 1 | VOA Learning English | VOA 자체 제작물 공공 영역 · 출처 표기 필수 | 원본 그대로 · 학습판 덧입히기 · 장면 소재 | AP·Reuters·AFP·Getty 등 **제3자 사진·영상·음악 제외** · VOA/미국 정부 보증 암시 금지 · **2025-03 이후 신규 제작 중단** — 보관 회차가 열리는지 확인, 고해상도는 USAGM Direct | Science in English · 생활 회화(Anna·LLE) · 발음(How to Pronounce → 소리 섬) |
| 2 | StoryWeaver | 책별 CC BY 4.0 만 | 자체 영상 제작 | 책마다 CC BY-NC·ND 혼재 · **Readalong·YouTube 영상·오디오는 CC BY-NC-ND 4.0(상업·변형 불가)이라 쓰지 않음** · 저자·삽화가·번역자·개작 표기 | 움직이는 그림책(V0 원천 레벨 Emergent·Level 1) |
| 3 | Book Dash | CC BY 4.0 (재출판·번역·애니메이션·판매 허용) | 자체 영상 제작 | 판권면 라이선스 확인 · 작가·삽화가·디자이너·편집자 크레디트 + bookdash.org 링크·공식 로고 · 재사용 온보딩 양식 제출 | 움직이는 그림책 |
| 4 | NASA | NASA 미디어 지침(자체 제작물은 일반적으로 저작권 대상 아님) | 원본 그대로 · 학습판 덧입히기 · 장면 소재 | **로고(미트볼·웜)·휘장 장식 금지 · 식별 가능한 인물의 보증 사용 금지** · 대학·기업·ESA 등 제3자 크레디트 제외 | Space Explorers · Our Planet |
| 5 | Smithsonian Open Access | **CC0 표시 항목만** | 장면 소재 · 자체 영상 제작 | 「Usage Conditions Apply」 항목 제외 · 이름·로고 보증 암시 금지 | Amazing Animals · Time Machine |
| 6 | Blender Studio Open Movies | 작품별 CC BY (2.5·3.0·4.0) | 원본 그대로 · 학습판 덧입히기 | 작품마다 원 공개 라이선스 기록(**Agent 327 은 CC BY-ND → 제외**) · 전투·공포 소재(Elephants Dream·Sintel·Tears of Steel·Cosmos Laundromat·Sprite Fright·Charge)는 아이 부적합 · 음악 크레디트 범위 · 로고 브랜딩 금지 | 대사 없는 단편 + 자체 영어 내레이션·낱말 퀴즈 |
| 7 | Pexels | Pexels License(상업 사용 가능, 단순 재판매·재배포 금지) | **장면 소재만** | 원본 단독 제공 금지 · 식별 인물 부정·보증 묘사 금지 · 상표가 주요 대상 금지 · API 대량·체계적 복제 금지 | Word in Action(surfing·cooking 등 동사 장면) |

- 모든 원천 공통 확인: 그 항목의 라이선스 표시를 공식 페이지에서 직접 열었다 · 폭력·공포·광고·외부 링크 유도 장면이 없다.
- 활용 방식: `as_is` 원본 재생+표기 · `overlay` 원본에 자체 내레이션·자막·퀴즈를 얹은 학습판 · `remake` 원문·삽화로 새 영상 · `footage` 자체 영상의 장면 소재(원본 단독 재배포 금지). 원천이 허용하지 않은 방식은 저장 단계에서 거절한다.
- 시작 후보(원천별 공식 시리즈·목록 페이지)는 DB 에 자동으로 넣지 않는다. 「후보로 담기」는 폼만 채우고, 실제 회차·책 하나의 주소로 고쳐 저장해야 행이 생긴다.

## 3. 관문과 상태 전이

```mermaid
stateDiagram-v2
  [*] --> candidate: 등록(POST)
  candidate --> rights_ok: screen — 권리 관문 통과(등록자 가능)
  rights_ok --> approved: approve — 두 관문 + 등록자 아닌 계정
  candidate --> held: hold(사유 10자+)
  candidate --> rejected: reject(사유 10자+)
  rights_ok --> held: hold(사유 10자+)
  rights_ok --> rejected: reject(사유 10자+)
  held --> candidate: reopen(사유 10자+)
  rejected --> candidate: reopen(사유 10자+)
  approved --> candidate: reopen(사유 10자+, 승인 해제)
  rights_ok --> candidate: 권리 지문이 바뀌는 수정
  approved --> candidate: 권리 지문이 바뀌는 수정
```

- **① 권리 관문**: 원천별 확인 목록 전부 체크 · 허용 라이선스 · 라이선스 근거 주소와 자료 주소가 그 원천의 공식 도메인(https) · 표기 필수 원천은 출처 문구 8자 이상 · 허용된 활용 방식.
- **② 아이 관문**: 연령대 `kids` · 아이 적합 `fit`(미판정은 통과 아님) · V-Level 판정 · Play 핵심 낱말 1개 이상 · 영상이면 길이.
- **③ 독립 승인**: `rights_ok` 에서만, 등록자와 다른 실제 로그인 계정이 승인한다. 승인 지문 = 그 순간의 권리 지문.
- **권리 지문**(`fingerprint.ts`, SHA-256): 원천·원천 ID·주소·자료 종류·활용 방식·라이선스·근거 주소·출처 문구·체크된 확인 항목·연령대·적합·V-Level·낱말(정렬)을 고정 순서로 직렬화한다. 제목·시리즈·메모·길이는 들지 않는다. 지문이 바뀌는 수정은 권리 통과·승인을 무효로 하고 후보로 되돌린다. 보류·제외 행은 재개 전에는 고칠 수 없다.
- 판정은 서버가 매번 다시 계산한다. 화면의 체크는 작업자의 확인 기록이지 자동 검증이 아니다.

## 4. 데이터 — `play_video_sources`

[SQL 정본](../../supabase/migrations/20261212150000_play_video_sources.sql)(2026-12-12 개발 DB 적용).

- 내용: `source_id`(7종 CHECK) · `external_id`(영문 소문자 패턴, `UNIQUE(source_id, external_id)`) · `title` · `series` · `url`·`license_evidence_url`(https) · `media_kind`(video·book·image·audio) · `use_mode`(as_is·overlay·remake·footage) · `duration_sec` · `license` · `attribution` · `rights_checks jsonb` · `age_band` · `kid_fit`(unjudged·fit·unfit) · `v_level`(0~11) · `words text[]`(≤20) · `note`.
- 판정: `status`(candidate·rights_ok·approved·held·rejected) · `rights_sha256` · `created_by` · `reviewed_by` · `approved_sha256` · `decision_reason`.
- **승인 결속 CHECK** `play_video_sources_approval`: `approved` 이면 `reviewed_by` 있음 · `reviewed_by <> created_by` · `approved_sha256 = rights_sha256` · `age_band='kids'` · `kid_fit='fit'` · `v_level` 있음 · 낱말 1개 이상. 서버 판정을 건너뛴 쓰기도 DB 가 거절한다.
- 권한: RLS on. 활성 admin·curator 만 SELECT, 쓰기는 service_role(관리자 API)만. 학습자는 읽지 않는다. 행 삭제 기능은 없다.
- API `GET/POST/PATCH /api/admin/play/video-sources`: 관리자·큐레이터 전용, 쓰기는 같은 사이트 요청 + 실제 로그인 계정(개발 우회 계정으로는 쓰지 않는다 — 자기 승인 금지가 의미를 가지려면 행위자가 `auth.users` 에 결속돼야 한다), 본문 64KiB 이하, 응답 `private, no-store`.

## 5. Play 연결 — `open_video`

- 승인 행의 Play 연결 ID 는 `open_video:<후보 uuid>` 다. Play 조립의 기존 공정 결과 연결에서 공정 「외부 영상 원천(승인)」 · 자산 ID 에 uuid 를 넣는다.
- 플랫폼 원천 관문(`lib/play-factory/platform-sources.ts`)이 조립·발행 때 다시 읽는다: 행 존재 · `status='approved'` · 승인이 현재 권리 지문과 같음(`approvalIsCurrent`) · `age_band='kids'` · **V-Level 0** · `kid_fit='fit'`. 승인은 V0~V11 을 모두 받지만 Play 유닛 연결은 V0 만 통과한다.
- 연결은 ID 만 저장한다. 영상·원문·삽화를 복제하지 않는다.

## 6. 열린 영상 수업 — `play_open_video_lessons` (2026-12-13)

승인된 후보 위에 얹는 학습 층. 아이는 Play 극장 공간의 「열린 영상관」에서 본다.

- **계약**(`lib/play-video-sources/lesson.ts`): 장면 자막 3~16개(시간 순서·겹침 없음·1.5초 이상·영상 길이 안) · 자막마다 쉬운 영어 한 문장과 그 문장에 실제로 든 V0 낱말 1~4개 · 멈춤 질문 2개 이상(한국어 물음 + 서로 다른 낱말 보기 셋, 정답은 그 자막의 낱말, 오답 보기는 자막에 없어야 함) · 크레디트 = 승인된 후보의 출처 표기와 글자 그대로 같음. 고르기·다시 보기는 숙달·점수·별에 넣지 않는다.
- **파일**: 이 단계부터 공식 원본을 받아 720p mp4·포스터로 바꿔 `video` 버킷 `play-open/<slug>/<SHA-256>.mp4|jpg`(공개 읽기)에 둔다. 표에는 경로·SHA-256·공식 원본 주소·원본 SHA-256·크기만 저장한다. 입고 도구 `scripts/play/open-video/intake.ts`(기본 미리보기, `--commit` 일 때만 덮어쓰기 없이 올리고 공개 주소 HEAD 확인).
- **데이터**: [SQL 정본](../../supabase/migrations/20261213090000_play_open_video_lessons.sql)(SHA-256 `85fc8d06466bcaa10ffbd14f8dd46aebad6abeb458830dfa0d382da9bbb6a20e`, 2026-12-13 개발 DB 적용). 한 행 = 수업 한 개정(`slug`,`revision`). `candidate_rights_sha256` 로 만들 때의 후보 승인 지문에 묶고, `lesson_sha256` 은 내용+후보 결속 지문이다. CHECK: 검수·발행·철회 상태는 검수자 ≠ 제작자 · `reviewed_lesson_sha256 = lesson_sha256` · 발행/철회 기록 필수. `slug` 마다 제공 중 개정은 하나(부분 유일 색인). RLS: 활성 admin·curator 만 읽고 쓰기는 service_role. 행은 지우지 않는다(철회는 사유와 함께).
- **상태**: `in_review → approved | rejected` (다른 계정의 검수 — `review_evidence.kind` 는 `ai_review`(모델 이름 필수) 또는 `human_review`, 확인 항목 3개 이상) → `published` → `withdrawn`. 발행 순간에 후보 승인·현재성·권리 지문 결속 · 크레디트 일치 · 낱말 V0/kid_safe · 저장소 파일 존재·크기를 다시 확인한다. 같은 slug 새 개정 발행은 앞 개정을 자동 철회한다 — 철회와 제공은 DB 함수 `play_open_video_lesson_publish`(service_role 전용, [SQL](../../supabase/migrations/20261213120000_play_open_video_lesson_publish.sql)) 한 트랜잭션이며, 읽은 시점(`updated_at`)·검수 통과·검수 지문을 DB 가 다시 확인한다. 실패하면 둘 다 되돌아가 앞 개정이 계속 제공된다.
- **API**: 관리 `GET/POST/PATCH /api/admin/play/open-video-lessons`(관리자·큐레이터, 같은 사이트 요청·실제 로그인 계정, 자기 검수 거부) · 아이 `GET /api/kids/open-videos?childId=`(보호자·아이 소유 확인 뒤 제공 중이고 결속이 모두 유효한 개정만, `private, no-store` · 못 불러옴과 아직 없음을 구분).
- **독립 검수 러너** `scripts/play/open-video/codex-review.mjs`: 제작(Claude)과 다른 모델(Codex)이 전편 표본 접촉 인화 + 자막별 시작·가운데·멈춤 프레임 장을 직접 보고 후보(아이 적합·폭력/공포·로고/제3자)와 수업(자막-화면 일치·멈춤 정답 유일성)을 JSON 으로 판정한다. 결과는 초안·후보 파일 SHA 에 묶이고 실행마다 `codex-runs.jsonl` 에 남는다. **AI 검수로만 기록하며 사람 검수가 아니다. 음성은 보지 않는다.**
- **파일럿 진행기** `scripts/play/open-video/pilot.ts`(`prepare → register → approve → lesson → review → publish`): 중앙 개발 검수 계정(제작 = curator, 검수 = admin)으로 실제 로그인해 신원·역할을 확인한 뒤 관리자 API 와 같은 서버 함수를 그 계정 ID 로 부른다. Codex 판정이 approve 이고 Codex 가 본 SHA 와 지금 파일 SHA 가 같을 때만 승인·검수 단계를 진행한다. 정의는 `scripts/play/open-video/pilots/<slug>.json`.

## 7. Play 발행 가능성 식별 · 큐레이션 검토 (2026-12-13)

화면 맨 위 「Play 발행 가능 원천·목록」 표와 시작 후보마다의 판정이다. 규칙 정본은 [`play-readiness.ts`](../../apps/web/src/lib/play-video-sources/play-readiness.ts)(순수 함수), 수치는 [`inventory-server.ts`](../../apps/web/src/lib/play-video-sources/inventory-server.ts)가 열 때마다 DB 에서 센다(저장 없음 · 못 읽으면 0 이 아니라 경고).

**출구** — 자료가 아이에게 닿는 길. 살아 있는 출구로만 지금 발행할 수 있다.

| 출구 | 아이가 만나는 곳 | 도구 | 원천 |
|---|---|---|---|
| 열린 영상 수업 | 열린 영상관 | 살아 있음 — §6 intake → pilot → Codex 검수 → publish | VOA · NASA · Blender |
| 원작 그림책 | Play 「원작 그림책」 · 도서관 | 살아 있음 — 도서 공정 발행 | StoryWeaver |
| Play 판 · 책 꾸러미 | 코스 책 활동 | 살아 있음 — /admin/play 도서 선반 · 꾸러미 검수 | StoryWeaver |
| 움직이는 그림책 영상 | 열린 영상관 | **없음** — 보관 삽화 + Play 판 문장 + 자체 TTS 렌더러 | StoryWeaver · Book Dash |
| 장면 소재 | 자체 제작 영상의 한 장면 | **없음** — 승인 후보 → VFP 장면 슬롯 | NASA · Smithsonian · Pexels |

**원천 상태** — 제공 중(아이에게 나가는 수업·원작 그림책이 있다) · 발행 가능(살아 있는 출구) · 원천 차단(`registry.playBlocker`) · 도구 대기(살아 있는 출구 없음).

2026-12-13 판정: Blender·NASA·StoryWeaver **제공 중**. VOA **원천 차단** — 영상에 크레디트 없는 스톡 사진·CG 가 섞여 `voa_own` 을 근거 있게 체크할 수 없다(Anna Lesson 1 · How to Pronounce 「Clapping」 프레임 전수 검토). VOA 에 사용 범위를 확인(외부 문의 — 사용자 승인)하기 전에는 담지 않는다. Book Dash **원천 차단** — 공식 재사용 온보딩 제출(외부 — 사용자 승인) 전 · 렌더러도 없음. Smithsonian·Pexels **도구 대기**.

**시작 후보 큐레이션 판정** — 시간을 쓰기 전에 네 칸을 겹친다: 권리(원천 차단 · 허용 라이선스) · 아이 적합(`StarterItem.review` 판정과 날짜, 사유는 `kidNote`) · 제작 출구(활용 방식 → 출구, 도구 유무) · 진행(제공 중 수업 결속).

| 판정 | 조건 | 할 일 |
|---|---|---|
| 제공 중 | 그 후보에 제공 중 수업이 붙어 있다 | 근거가 바뀌면 다시 연다 |
| 제외 | 아이 부적합 판정 · 허용하지 않는 라이선스 | 담지 않는다(담기 버튼 없음) |
| 보류 | 원천 차단 · 검토 보류 · 살아 있는 출구 없음 | 사유가 풀릴 때만 다시 본다 |
| 검토 필요 | 권리·출구는 되지만 아이 적합 검토 전 | 전편 프레임(책은 전 쪽)을 보고 판정 |
| 큐레이션 진행 | 적합 판정 + 살아 있는 출구, 아직 제공 전 | 개별 회차·책 주소로 등록 → 관문 → 승인 → 출구 제작 |

이 판정은 큐레이션에 시간을 쓸지 정하는 안내다. 실제 통과는 여전히 §3 관문 · 다른 계정 승인 · §6 수업 검수가 정한다.

## 8. 하지 않는 것

- 후보 단계의 파일 다운로드·미러링 — 후보는 공식 주소와 근거 주소만 저장한다(파일은 §6 수업 단계에서만).
- 시작 후보·검색 결과의 자동 적재 — 행은 작업자가 저장할 때만 생긴다.
- 법률 판단 대체 — 작업자 확인과 AI 판단은 법률 자문이 아니다. 애매하면 보류한다.
- 교육 효과 주장 — 승인은 권리·연령 적합성 기록일 뿐 학습 효과를 입증하지 않는다.
- 원천 단위 일괄 승인 — 라이선스는 항목마다 확인한다.

## 9. 후속

- 원본 확보: VOA 회차 원본은 회차 페이지(learningenglish.voanews.com/a/…)가 링크하는 동영상 파일(배포 호스트 `voa-video-ns.akamaized.net` → `voa-video.voanews.eu`, 레지스트리 `mediaHosts`)로 받는다 — 자료·라이선스 근거 주소는 여전히 voanews.com 이어야 한다. 페이지가 닫힌 회차·고해상도는 USAGM Direct 등록 경로(미확보).
- 영상 제작 공정 연결: 승인 후보 → 움직이는 그림책 렌더러(§7 도구 없는 출구, StoryWeaver 활용 방안은 [STORYWEAVER_PLATFORM_PLAY_DESIGN §8](./STORYWEAVER_PLATFORM_PLAY_DESIGN.md)) · 장면 소재 편집을 영상 공장(VFP) 작업으로 잇는다. 크레디트 자막·출처 표기의 자동 삽입도 그때 정한다.
- 원천 정책 재조사 주기와 승인 항목 재판정 절차.
