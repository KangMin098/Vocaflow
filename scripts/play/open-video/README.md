# scripts/play/open-video — 열린 영상 수업 원본 반입

everyEn Play 「열린 영상 수업」에 쓸 공개 라이선스 외부 영상(레지스트리 `apps/web/src/lib/play-video-sources/registry.ts`의 원천)을
공식 도메인에서 받아 재생판·포스터·검수 프레임을 만들고, 수업 초안의 `media`(`LessonMedia`, `lesson.ts`)에 넣을 수령증을 남긴다.

## 명령 (저장소 루트에서)

```bash
# 안내
pnpm --filter web exec tsx ../../scripts/play/open-video/intake.ts --help

# dry-run — 받기·변환·포스터·검수 프레임·수령증까지, 올리지 않는다
pnpm --filter web exec tsx ../../scripts/play/open-video/intake.ts \
  --source blender --slug ov-daily-dweebs --url https://download.blender.org/<공식 파일 경로>.mp4

# 검수 뒤 올리기 — video 버킷 play-open/<slug>/<sha256>.mp4 · .jpg + 공개 주소 HEAD 확인
pnpm --filter web exec tsx ../../scripts/play/open-video/intake.ts --source blender --slug ov-daily-dweebs --url <같은 주소> --commit

# 도우미 회귀 테스트(node:test)
pnpm --filter web exec tsx --test ../../scripts/play/open-video/__tests__/intake-lib.test.ts
```

선택: `--work <dir>`(저장소 루트 기준, 기본 `scripts/play/open-video/work/<slug>`) · `--max-height <px>`(기본 720) ·
`--trim-start <초>`(0~60, 소수 1자리 — 원본 앞의 로고 슬레이트·연락처 글자를 재생판에서 잘라 낸다. 자막·멈춤·검수 프레임 시각은 자른 뒤 기준이고,
수령증 `encode.trimStartSec` 에 남는다. 같은 작업 폴더를 다른 값으로 다시 돌리면 멈춘다 — `--commit` 때도 같은 값을 준다. 파일럿 출처 표기의 Changes 문장에 자른 사실을 적는다).
Supabase 에 TLS 로 못 붙으면 `NODE_OPTIONS=--tls-max-v1.2` 를 붙인다. `--commit` 은 `apps/web/.env.local` 의
service role 키를 쓰며 개발 프로젝트(vocaflow-dev)가 아니면 멈춘다.

## 단계와 산출물 (`work/<slug>/`)

| 단계 | 산출물 |
|---|---|
| 주소 판정 — https · 그 원천 공식 도메인 또는 레지스트리 `mediaHosts`(호스트명 정확 일치 — 예: VOA 회차 페이지가 링크하는 `voa-video-ns.akamaized.net` → `voa-video.voanews.eu`) · 이동한 최종 주소도 | — |
| 원본 받기 — 진행 표시 · `.part` 이어받기 · 2GB 상한 · SHA-256 | `original.<ext>` · `original.json` |
| 재생판 — H.264 High/yuv420p crf 23 medium + AAC 128k · 높이 상한(비율 유지·짝수) · faststart · 50MB(프로젝트 전역 업로드 상한) 넘으면 거부 — `--max-height 480` 으로 다시 | `play.mp4` · `derive.json` |
| 포스터 — 길이 15% 지점 | `poster.jpg` · `poster.json` |
| 검수 프레임 — max(2, 길이/90)초마다 480px · 4×4 접촉 인화(시각 글자, 글꼴 없으면 글자 없이) | `frames/f-<초>.jpg` · `contact-NN.jpg` · `frames-index.json` |
| 수령증 — LessonMedia + 원천·slug·프레임·변환 설정·createdAt | `receipt.json` |
| `--commit` 만 — 올리기(upsert 안 함) · 버킷 크기 대조 · 공개 HEAD 200·크기 | `upload.json` |

## 재실행 안전

- 같은 크기의 원본이 있으면 받지 않고, 끊긴 받기는 `.part` 에서 이어 받는다. 작업 폴더가 다른 주소의 것이면 멈춘다.
- 같은 원본 SHA-256·높이 상한·변환 설정이면 변환·포스터·프레임을 건너뛴다(설정이 바뀌면 `ENCODE.version`).
- 영상 기록이 같으면 `receipt.json` 의 `createdAt` 을 유지한다.
- 버킷 경로가 내용 주소(SHA-256)라 같은 경로 객체가 있으면 다시 올리지 않고 크기만 대조한다. 크기가 다르면 덮어쓰지 않고 멈춘다.
- `work/` 는 `.gitignore` 대상이다(재생성 가능한 파생물).

## 하지 않는 것

- DB 행을 만들지 않는다(후보 등록·권리/아이 관문·수업 초안 저장은 Admin 화면과 서버가 한다).
- 아이 적합성·권리를 판정하지 않는다. 검수 프레임·접촉 인화는 사람·검수자가 내용을 보기 위한 자료다.
- 승인되지 않은 원천·비공식 미러에서 받지 않는다.

## 수업 발행까지 — 독립 검수 러너 · 파일럿 진행기

`intake.ts` 다음 단계는 두 도구가 잇는다(설계 정본 `docs/vocaflow-2.0/PLAY_VIDEO_SOURCES.md` §6).

```bash
# 1) 정의(pilots/<slug>.json: 후보 입력 + 한국어 제목 + 자막/멈춤) → work/<slug>/candidate.json · draft.json (DB 없음)
cd apps/web && pnpm exec tsx --conditions=react-server ../../scripts/play/open-video/pilot.ts prepare --slug ov-llamigos
# 2) 제작 계정: 후보 등록·수정 → 권리 관문 (재실행 안전 — 있으면 candidate.json 내용으로 고친다)
pnpm exec tsx --conditions=react-server ../../scripts/play/open-video/pilot.ts register --slug ov-llamigos --commit
# 3) Codex 독립 검수(저장소 루트) — 접촉 인화 + 자막별 시작·가운데·멈춤 프레임 장을 보고 후보·수업을 판정
node scripts/play/open-video/codex-review.mjs --work scripts/play/open-video/work/ov-llamigos \
  --draft scripts/play/open-video/work/ov-llamigos/draft.json --candidate scripts/play/open-video/work/ov-llamigos/candidate.json --execute
# 4) approve(검수 계정) → lesson(제작 계정) → review(검수 계정, ai_review) → intake.ts --commit → publish(검수 계정)
pnpm exec tsx --conditions=react-server ../../scripts/play/open-video/pilot.ts approve --slug ov-llamigos --commit
```

- `--conditions=react-server` 는 서버 전용 모듈(`server-only`)을 스크립트에서 불러오기 위한 것이다.
- 계정은 중앙 개발 검수 계정(제작 = curator, 검수 = admin)으로 실제 로그인해 신원·역할을 확인한다. 비밀값은 출력하지 않는다.
- 민감 장면이 있는 영화는 파일럿 정의 `producerPrecheck.focus`(예: `["196-218:butterfly"]`)에 구간을 적고, 검수 때 `--focus "196-218:butterfly"` 를 넘긴다. 러너가 그 구간을 촘촘한 프레임 장(`focus-NN.jpg`, 구간마다 최대 12칸)으로 더 보여 주고 판정 기록에 구간을 남긴다. 8초 간격 접촉 장은 짧은 장면을 건너뛸 수 있다(Big Buck Bunny 나비 장면이 첫 검수 판정에서 빠졌다). `approve` 는 표시된 구간을 Codex 가 보지 않은 판정을 거부한다. 표시는 위치만 알려 줄 뿐 판정은 검수자가 한다.
- Codex 판정이 후보 approve·fit, 수업 approve 이고, Codex 가 본 파일 SHA 와 지금 파일 SHA 가 같을 때만 승인·검수 단계가 진행된다. 최신 판정은 `codex-review.json`, 앞 판정은 `codex-review-<시각>.json` 으로 남고 실행 기록은 `codex-runs.jsonl`.
- 검수는 **AI 검수(ai_review)** 로만 기록한다 — 사람 검수가 아니며 음성은 보지 않는다. 단계 수령증은 `work/<slug>/pilot-<단계>.json`.
- Blender 밖 원천(NASA 등)은 파일럿 정의에 `rightsEvidence: { <권리 항목 id>: "확인 근거 문장" }` 을 그 원천의 모든 항목에 대해 적어야 `prepare` 가 통과한다(근거는 후보 메모에 남는다). 후보 메모는 2000자를 넘으면 자르지 않고 멈춘다.
- 아이 적합성으로 뺀 영화(Glass Half · Caminandes 1 · Big Buck Bunny · Spring)와 이유는 레지스트리 `kidNote` 에 남긴다.
