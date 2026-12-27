# 움직임 공장 — Codex 인수인계서

> 2026-12-26 · 움직임 공장 세션(Claude)이 씀. 사용자 지시(12-26 11:37): 이 세션의 일을 Codex desktop 으로 넘겨 계속한다.
> **`PLAY_CODEX_HANDOVER.md` 와 달라지는 점:** 그 문서는 움직임 공장이 Claude 로 남는다고 적었다. 이제 이 세션도 Codex 다. 공통 규칙(§1)은 그대로 따르고, 역할과 판정은 이 문서 §2 · §5 를 본다.
> 읽는 차례: `AGENTS.md` → `D:/workspace/projects/vocaflow/main/docs/vocaflow-2.0/PLAY_CODEX_HANDOVER.md` §1 → 이 문서 → `PLAY_WORLD_PROGRESS.md` 의 묶음 X.

## 1. 한눈에

**하는 일:** 아이가 활동에서 다룬 낱말의 **뜻을 3~6초 움직임으로 보여 주는 장면**을 만든다. 유닛 마침, 장면 전환, 새 섬 열림, 보는 이야기의 부품도 이 세션이 만들었다. 웹 화면과 PixiJS 로 만든다. Unity 와 3D 는 쓰지 않는다.

| 무엇 | 지금 |
| --- | --- |
| 작업 공간 · 가지 | `D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-world` · `feat/play-world` |
| 끝낸 묶음 | A ~ X. 묶음 X = `18c920302` |
| 통합 | A ~ W 는 통합 가지에 있다. **X 와 이 인수인계 커밋은 아직이다**(게시판 5) |
| 섬 1 | 150일 모두 장면이 나온다(298번). 장면 없는 낱말 2개(hair · white — 까닭이 있어 만들지 않음) |
| 섬 2 | 150일 가운데 126일(172번). 장면 없는 낱말 128개 |
| 마지막 검사 | `components/kids` 시험 186파일 1,768개 통과, 좁힌 형 검사 · ESLint 오류 0. `5db04ab5d` 의 앱 파일 위에서 돌렸다 |
| 하다 만 코드 | 없다 |

숫자는 코드의 코스로 센, 하나도 틀리지 않은 날의 모습이다. DB 에 발행된 코스와 대조하지 않았다.

**한 번도 확인하지 못한 것:** 실제 패드, 운영 빌드(이 세션에서), 소리를 귀로 듣기, 실제 아이의 반응.

## 2. 지킬 것

**정하는 길**
- 안쪽 일(무엇을 어떻게 만들지, 고치기)은 스스로 정한다. 사용자가 「다음」이라고 하면 묻지 않고 다음 묶음으로 간다.
- **멈추고 묻는다:** DB · Storage 쓰기, push, main 에 쓰기, 외부 자산 받기, 3D 다시 열기, 정본 설계와 어긋나는 결정.
- 통합 가지에 스스로 합치지 않는다. 커밋하고 게시판 5 에 합치기 요청을 적으면 앱 세션이 합친다. 기다리는 동안 다음 묶음을 만든다.
- 다른 세션의 작업 공간은 읽기만 한다. 앱의 기존 파일(`KidsApp.tsx` · `PlayCourseView.tsx` · `PixiStage.tsx` …)은 고치지 않는다. 바꿀 것이 있으면 게시판에 적는다. `motion/day/word-scenes.ts` · `useWordScenes.tsx` 는 이 세션 파일이지만 앱 세션도 고친 적이 있으니, 손대기 전에 통합 가지의 최신판과 견준다.
- 사용자에게 서버 켜기 · 화면 확인 · 다른 세션에 전하기를 시키지 않는다. 보고는 쉬운 한국어로 짧게 한다. 내부 용어로 가득한 보고는 「전혀 모르겠다」는 답을 받았다.

**장면의 규칙**
- 낱말을 먼저 말하고 **0.86초 뒤부터** 움직인다(시험이 0.83초를 지킨다). 한 장면은 6초 안.
- 배우는 화면에 소재는 하나. 하루에 장면 둘까지, 잇달아 넣지 않고, 마지막 활동 뒤에는 넣지 않는다.
- 누르면 끝 모습으로 건너뛴다. 움직임 줄이기에서는 끝 모습이 보인다. 아이의 길을 막지 않는다.
- 핍은 관절 핍(`rig/pip-rig.ts`) 하나만 쓴다. 사람 얼굴과 아이 얼굴은 만들지 않는다. 그래서 uncle · queen · nurse · king · boy · doctor 같은 낱말은 이 길로 만들지 않는다.
- 다른 게임 · 만화 · 상표를 닮게 그리지 않는다. 그림에 글자를 굽지 않는다. 아이 화면에 한국어 · 재촉 · 비교 · 효과 주장을 넣지 않는다.
- **없는 소리는 만들지 않는다.** 낱말 녹음은 앱에 있는 것만, 효과음은 `sfx.ts` 에 있는 것만 쓴다. 악기 소리도 내지 않는다.
- 실제 패드가 올 때까지 프레임을 재지 않는다. 장면이 뜨는 시간과 빠진 횟수는 재도 된다. 다만 흉내 낸 조건이라고 적는다.

**커밋**
- `git commit --only <자기 파일>`. `--no-verify` 금지. 다른 이의 미커밋을 건드리지 않는다.
- `art-src/game/story-anim/*.mp4` 여러 편은 git 밖에 있다. 지우거나 커밋하지 않는다.

## 3. 파일 지도

모두 `apps/web/src/components/kids/papercut/motion/` 아래다.

| 자리 | 하는 일 |
| --- | --- |
| `day/word-scenes.ts` | 낱말 → 장면 표(`meaningScene`)와 하루 계획(`planScenes`) |
| `day/useWordScenes.tsx` | 장면을 미리 데우고, 띄우고, 걷는다. 2초 안에 안 되면 건너뛴다(그림이 다 준비됐으면 3.5초). 건너뛴 까닭을 남긴다 |
| `home/act.ts` `stageAct` | **새 장면은 이것으로 만든다.** 배경 · 핍 · 시계 · 조각 흩뿌리기를 주고, 장면은 `draw` 와 `perform` 만 적는다 |
| `thing/` | 낱말 그림을 오려 쓰는 틀 다섯: 탈것 · 먹기 · 동물 · 소리(`play-scene.ts`) · 입기(`play-scene.ts`) |
| `thing/parts.ts` · `thing-sequences.json` | 낱말마다의 몸짓 표 · 시간표 |
| `life/` · `home/` · `body/` · `state/` · `color/` · `weather/` · `animals/` · `market/` · `machine/` · `letters/` | 묶음마다의 장면 |
| `castle/` · `stage/` · `world/` · `symbol/` | 유닛 마침 · 전환 · 새 섬 · 섬 상징물 |

그 밖:
- 그림 만드는 도구: `art-src/game/<묶음>/make_*.py`. 그림 파일: `apps/web/public/kids/papercut/<묶음>/`.
- 개발 화면: `/dev/play-machine`(장면마다 단추 하나) · `/dev/play-day?unit=<유닛>&day=<날>`(진짜 코스).
- 어느 날 어느 장면: `docs/vocaflow-2.0/play-world/WORD_SCENE_MAP.md`.
- 게시판: `docs/vocaflow-2.0/PLAY_CROSS_SESSION_BOARD.md`.

## 4. 한 묶음을 만드는 차례

1. **다른 작업 확인.** 통합 가지의 새 커밋과 게시판의 새 답. X 가 합쳐졌고 이 가지에 새 커밋이 없으면 `git merge --ff-only feat/play-integration` 으로 앞당긴다.
2. **낱말 고르기.** `scripts/play-world/scene-coverage.ts` 로 장면 없는 낱말을 많이 다루는 차례로 뽑는다. 같은 몸짓을 하는 낱말을 한 틀에 묶는다.
3. **그림.** `things-src.json` 에 낱말 → 시트 칸, `make_things.py` 의 `GROUPS` 에 한 줄. 돌리기: `STORY_DIR=art-src/game/story/unit-fit-move-together python art-src/game/thing/make_things.py <임시 폴더>` → 새로 생긴 `<이름>-atlas.webp` 는 `public/kids/papercut/thing/`, `.json` 은 `motion/thing/`. 필요한 꾸러미: `cairocffi` · `opencv-python` · `numpy`. **이 PC 의 파이썬에서 돌려 보지는 않았다**(리눅스에서 돌렸다). 이미 있는 네 장은 내용이 같으니 덮어쓰지 않는다.
4. **장면.** `parts.ts` 에 몸짓 표, `thing-sequences.json` 에 시간표, 장면 파일, `ThingMoment.tsx` 에 내보내기.
5. **잇기.** `day/word-scenes.ts` 세 곳(들여오기 · 형 · `meaningScene` 한 줄), `day/useWordScenes.tsx` 네 곳(그림 묶음 · dynamic · `sceneAssets` · 그리는 줄), `/dev/play-machine` 단추, 시험.
6. **눈으로 보기.** `scripts/play-world/shoot-scenes.mjs "소리 drum" …` → `sheet.jpg`. 움직임 줄이기(`REDUCED=1`)와 세로 화면(`SIZE=390x780`)도 본다. 낱말 카드가 가운데 위에 뜬다. 핍과 물건이 그 아래에 오게 한다.
7. **뜻 묻기.** `NOWORD=1` 로 찍은 모음을 **만들지 않은 모델**에게 보여 낱말을 맞히게 한다(§5).
8. **진짜 코스에서.** `export-courses.ts` 로 코스를 뽑고 `solve-course.mjs` 로 새 낱말이 나오는 날을 돌린다. 계획한 장면이 떴는지와 스크립트 오류를 본다. 파일을 고친 직후의 첫 장면은 개발 서버가 준비하느라 빠질 수 있다. 다시 돌려 확인한다.
9. **검사.** `pnpm --filter web exec vitest run src/components/kids` · `pnpm --filter web exec tsc --noEmit` · 바꾼 파일 ESLint.
10. **기록과 커밋.** `PLAY_WORLD_PROGRESS.md` 에 절 하나(한 것 · 잰 숫자 · 확인한 것 · **확인하지 못한 것** · 다음), `WORD_SCENE_MAP.md`(`coverage.md` 를 옮긴다), 게시판 5 에 합치기 요청.

브라우저를 쓰는 6 · 8 은 `D:/workspace/.play-browser.lock` 규칙(한 번에 20분)을 지킨다.

느린 기기 흉내: `SLOW=6 NET=6 PACE=4000`(처리 장치 6배 느리게 · 초당 6메가비트 · 활동마다 4초 쉼)을 `solve-course.mjs` 에 준다.

## 5. 판정이 바뀐다

- 지금까지는 Claude 가 만들고 다른 Claude 모델 둘에게 뜻을 물었다. **이제 Codex 가 만든 것은 Codex 가 판정하지 않는다.** Gemini 판정기(`D:/workspace/projects/vocaflow/main/scripts/play/gemini-judge`)를 쓴다. Gemini 는 낭독 몫이 먼저이니 남은 양을 보고 쓴다. 못 쓰면 「뜻 판정 받지 않음」으로 적고 넘어간다. 통과로 적지 않는다.
- 판정은 모두 `ai_review` 이고 사람 검수로 세지 않는다. 실제로 답한 모델 이름을 적는다.
- `PLAY_CODEX_HANDOVER.md` §1.4 와 §5.2 는 Codex 가 그린 것의 둘째 판정을 이 세션에 맡길 수 있다고 적었다. 이 세션이 Codex 가 되면 그 길은 없어진다(게시판 17).

## 6. 다음 일

작업 1 부터 차례로 한다. **2 ~ 7 은 같은 파일을 고치므로 세션 하나가 이어서 한다. 나란히 돌리지 않는다.** Codex 주간 한도는 조율 인계서에 12-27 07:33 초기화로 적혀 있다. 그 전에는 작업 1 과 2 의 읽기 · 설계까지만 한다.

### 작업 1. 이어받기 확인
- 할 것: §4-1. 게시판 5(합치기) · 16(놀이 틀) · 17(판정)의 상태를 본다. 시험 도구가 이 PC 에서 도는지 본다: `components/kids` 시험, `shoot-scenes.mjs "소리 drum"`, `make_things.py` 를 임시 폴더로.
- 끝: 도는 것과 안 도는 것을 진행 기록에 적었다. 안 도는 도구가 있으면 고쳤다.

### 작업 2. 게시판 16 에 답하고 놀이 틀 8 의 견본
- 왜 먼저: 앱 세션이 섬 4 초안에서 이 답을 기다린다.
- 답할 것: 「한 물음에 다른 보기를 여럿(`contrast` 배열) 받을 수 있나」. **이 세션의 권고는 받는 것이다.** 문자열 하나도 그대로 받게 해서 이미 만든 성문 다리가 깨지지 않게 한다. `PLAY_MOTION_FACTORY_DESIGN.md` §9 도 같이 고친다.
- 만들 것: 틀 8 「방 꾸미기」 견본 한 판(in · on · under · behind). 개발 화면에만 둔다. 섬 4 코스가 서기 전에는 아이 화면에 잇지 않는다.
- 끝: 보기 자리가 판마다 섞인다. 말을 모르는 가상 아이의 통과율이 우연 수준이다(`castle/gate-logic.ts` 와 `castle/__tests__/gate-bridge.test.ts` 를 본뜬다). 녹음이 없는 문장은 소리 없이 두고 요청 목록에 적는다.

### 작업 3. 담긴 것
- 낱말: juice(8) · jam(8) · soup(6) · salad(4) · glass(4) · bottle(7). 괄호 = 섬 2 에서 다루는 활동 수.
- 몸짓 보기: 빨대로 마셔 줄어든다 · 빵에 바른다 · 김이 나고 떠먹는다. 네 낱말의 몸짓이 서로 달라야 한다. glass 와 juice, bottle 과 milk 가 헷갈리지 않는지 뜻을 묻는다. 갈리지 않으면 그 낱말은 만들지 않고 까닭을 적는다.

### 작업 4. 손으로 쓰는 물건
- 낱말: toy(9) · doll(9) · key(8) · page(9) · pen(7) · pencil(5) · brush(4) · ball(2) · camera(3) · clock(1) · robot(1).
- 몸짓 보기: 열쇠로 상자를 연다 · 펜으로 줄을 긋는다 · 공을 튕긴다. doll 과 robot 은 사람 얼굴 · 이름난 캐릭터를 닮지 않게 한다. page 는 있는 팝업 책(`stage/`)을 쓴다.

### 작업 5. 동작
- 낱말: exercise(13 — 섬 2 에서 가장 많다) · jump(5) · dance(4) · hit(3) · cut(5) · fill(5) · join(5).
- `life/do-scene.ts` 의 run · sit · eat 옆에 더한다. 핍이 직접 한다. jump 와 exercise 가 갈리는지 본다. hit 는 사람이나 동물을 때리지 않는다(북이나 공).

### 작업 6. 자리
- 낱말: park(9) · house(6) · zoo(6) · sea(6) · garden(5) · hospital(5) · road(5) · lake(4) · river(4) · hill(4) · farm(2).
- 핍이 그곳에 걸어 들어가고, 그곳에서만 보이는 것 하나가 움직인다. 사람은 그리지 않는다. hospital 처럼 사람 없이 뜻이 서지 않으면 뺀다.

### 작업 7. 장면이 뜨기까지의 기다림
- 지금: 느린 조건에서 빠지는 것은 0 이 됐지만, 「다음」을 누른 뒤 뜨기까지 가운데값 2.9초다. 그 사이 아이는 멈춘 화면을 본다.
- 살필 것: 무대를 세우는 데 드는 시간 나누어 재기, 그림 작게 하기, 무대를 미리 세워 두기. `PixiStage` 는 앱 파일이니 고칠 것은 게시판에 적는다.
- 끝: §4 의 느린 조건, 같은 12일(`i2-l10-u6/4 i2-l07-u4/3 i2-l08-u5/1 i2-l07-u2/1 i2-l09-u6/3 my-family/1 numbers/5 colors/1 i2-l06-u3/1 breakfast/1 move-together/2 sky-things/1`)을 셋으로 나눠 나란히 돌려 전과 뒤를 적는다. 빠짐 0 을 지킨다.

### 작업 8. 섬 1 · 2 의 300일 모두 걷기
- `solve-course.mjs` 로 모든 날을 끝까지 푼다. 지금까지 돌린 것은 일부다. 브라우저 잠금 때문에 20분씩 끊어 돌리고, 끝난 날을 적어 이어 간다. 하루에 25초쯤 걸렸다(리눅스에서 잰 값).
- 끝: 막힌 날 · 빠진 장면 · 스크립트 오류를 표로. 이 세션 몫은 고치고, 앱 몫은 게시판에 적는다.

## 7. 사용자 결정이나 다른 세션을 기다리는 것

| 무엇 | 누구 |
| --- | --- |
| 묶음 X 와 이 커밋 합치기(게시판 5). 통합 가지는 그 뒤 `922441f61` 까지 나아갔고 바뀐 파일이 묶음 X 와 겹치지 않는다. 앞당기기는 안 되고 보통 병합이다 | 앱 |
| 핍의 편 손 · 쥐와 물고기 그림의 닮음(게시판 13 · 14) | 그래픽 |
| 이야기 아홉 편에 모자란 낭독 19문장(게시판 4) | 어드민 |
| 측정용 실제 패드 | 사용자 |
| 별 보상 변경(`scripts/db/r10-first-read-stars/…`)은 다른 세션 것이다. 이 세션은 적용하지 않는다 | 사용자 |

## 8. 넘어가지 않는 것

- 「핍의 하루」 웹 페이지는 사용자의 Claude 에 있다. Codex 는 고칠 수 없다. 묶음 X 까지 들어 있고 거기서 멈춘다. 같은 장면은 `/dev/play-machine` 에서 모두 볼 수 있다.
- 옛 세션이 쓰던 임시 실험 화면은 옮기지 않았다. 하던 일은 `shoot-scenes.mjs` 와 `scene-coverage.ts` 가 대신한다.
- 돌고 있는 예약 · 개발 서버 · 브라우저 잠금은 이 PC 에 없다(이 세션은 PC 에서 띄운 적이 없다).
