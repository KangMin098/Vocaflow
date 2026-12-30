# 움직임을 영상으로 굽기

앱의 진짜 장면 코드(`apps/web/src/components/kids/papercut/motion`)를 한 장(1/30초)씩 굴려 mp4 로 만든다. next 서버도 DB 도 쓰지 않는다. `docs/vocaflow-2.0/play-design-baseline/` 의 12-29 영상들이 이 길로 나왔다.

필요한 것: `pnpm install` 이 된 작업 폴더, ffmpeg, Playwright 의 크로뮴(또는 깔린 크롬).

```bash
# 작업 폴더의 맨 위에서
node scripts/play-world/bake/bake.mjs anime-words            # 하나
node scripts/play-world/bake/bake.mjs hero1-grow cabin       # 여럿
node scripts/play-world/bake/bake.mjs                        # 목록(films.json) 모두
# 목록에 없는 것: --one <demo> "<물음>" <장수(30장 = 1초)> <이름>
node scripts/play-world/bake/bake.mjs --one place "s=home&done=3&t=11&h=tug" 300 try
# 앞과 지금을 나란히
node scripts/play-world/bake/bake.mjs --pair 옛것.mp4 새것.mp4 나란히.mp4
```

Windows PowerShell 에서는 앞에 `$env:OUT="D:/…"; $env:SHEET="2";` 처럼 적는다.

| 환경값 | 뜻 | 안 적으면 |
|---|---|---|
| `OUT` | 나올 폴더 | `docs/vocaflow-2.0/play-design-baseline` |
| `SHEET` | 1초에 몇 장씩 뽑아 모음 그림(`이름.sheet.jpg`)도 만든다. 눈으로 볼 때 쓰고 커밋하지 않는다 | 만들지 않음 |
| `SIZE` | 화면 크기 | `1280x800` |
| `CHROME` · `FFMPEG` · `ESBUILD` | 도구의 자리 | Playwright 의 크로뮴 · 길에 있는 ffmpeg · pnpm 창고의 esbuild |
| `CODEX_OUT` | 앞에 붙일 섬 영상이 있는 `play-codex-out` | 작업 폴더의 두 칸 위 |

## 무대(demos)와 물음

| demo | 무엇 | 물음 |
|---|---|---|
| `place` | 홈 · 닿음 · 떠남 · 만남 · 자람 · 친구 · 첫 고르기 · 몸짓 | `s=home\|arrive\|leave\|sea\|meet\|friend\|grow\|how` · `h=`주인공(pip Kit · tug · fen · zig) · `done=`마친 섬 · `lv=`마친 단계 · `f=`친구 · `m=meet\|grow` · `g=`자라기 앞의 모습 · `i=`섬 · `t=`시작하는 때(초) · `r=1` 움직임 줄이기 |
| `story` | 콘티 장면 | `id=i1-open` 처럼 `board.json` 의 이름 · `film=1` 앞 영상 뒤에서 시작 |
| `two` | 친구의 휘는 길(위) · 넘기는 길(아래) | `f=a\|b` |
| `book` | 책 여닫기 | `m=open\|done` · `f=`친구 · `h=`주인공 |
| `cabin` | 선실 | `g=`방의 단계 · `h=` · `few=1` · `empty=1` |
| `stage` | 낱말 뜻 장면(글 카드까지) | `k=animal\|do\|move\|feel\|weather\|homeword\|build\|slot\|…` · `w=`낱말 · `g=`마친 섬 |

`films.json` 의 컷은 `[물음, 할 일]` 이다. 할 일은 장수 하나거나, 차례로 `숫자`(그만큼 굴림) · `"코드"`(장면의 손잡이를 부름) · `{"drag":[x,y,x2,y2,장]}` · `{"tap":[x,y]}` 이다. 컷 사이는 0.25초 크림빛으로 저절로 이어진다.

- 새 무대는 `demos/<이름>.tsx` 로 만든다. `window.app`(PIXI 앱) · `window.go(초)`(그만큼 굴리고 그림) · `window.ready = 1`(준비됨)만 지키면 된다.
- `hero1-two-ways` 는 옛 영상과 새 영상을 `--pair` 로 이은 것이다.
- 화면 카드의 `stage` 는 화면을 통째로 찍어 느리다(1초에 두세 장).

## 섬 이야기와 홈·선실 검수

- 이야기 이름은 `story/isl1-open`, `story/isl1-open-ari3`, `story/isl1-l1`부터 `story/isl1-l5`, `story/isl1-close`까지다. 섬 번호를 1~6으로 바꾼다. 이번 검수본은 SIZE=768x480으로 구웠다.
- `head.file`과 `tail`은 CODEX_OUT(기본은 저장소 두 단계 위의 play-codex-out) 아래의 상대 경로다. 도입은 끝 2초를 2.5초로 늘리고, 마침과 다음 섬 항해를 순서대로 잇는다. 음성은 넣지 않는다.
- `home-life-isl1`, `goods-moves`, `book-open-done`은 films.json의 viewport를 우선한다. 터치와 끌기 좌표 기준은 1280×800이다.
- 검수 페이지 안에서만 새 주인공과 친구 눈 깜박임을 켠다. 가게 미리보기는 `cabin`의 `shop=1`에서 `h.collect()`와 `h.select(번호)`를 부른다. 실제 잔액이나 구매 상태는 바꾸지 않는다.
- 친구 자세는 `python scripts/play-world/bake/pack-moves.py`로 묶는다. 첫 모습은 friends-motion, 성장 모습은 아홉 장이 다 있는 friends-motion-b2에서 읽는다.

## 섬을 마칠 때

voyage.json의 여섯 등대는 keeper-lights, 두 번의 성장은 grow-isl3과 grow-isl5, 일기 여섯은 diary-pages로 굽는다. 섬 6 마침은 같은 OUT으로 아래 순서로 실행한다. @out/은 이 실행의 출력 폴더다.

`node scripts/play-world/bake/bake.mjs sail6 diary6 wake-and-sail`

승급 양쪽은 VoyageMoment에 island와 kind(before 또는 after), onEnd를 넘긴다. 도움 여부나 점수는 받지 않는다. 이야기 마침은 StoryScene이 일기를 열고 섬 6에서는 그 앞에 항해를 붙인다. 새 주인공 스위치를 따르며 일기 그림은 hero-diary/i1~i6의 네 주인공을 그대로 쓴다.

## 저속 CPU와 줄임 모드

OUT에 별도 출력 폴더를 지정하고 PERF=normal 또는 PERF=reduced로 bake.mjs를 실행한다. 첫 설정은 1024×640, CPU 6배 감속에서 홈·수업·이야기·선실을 각각 새 문맥으로 열고 4초 이상 측정한다. 둘째 설정은 줄임 모드의 정지 화면을 저장한다. CASES에 쉼표로 구분한 이름을 주면 해당 장면만 확인한다. 결과는 results.json과 장면별 JPEG이다. 메모리는 무대의 텍스처 소스를 중복 없이 세어 RGBA 4바이트로 환산한 추정치다.

## 걸리는 시간 (D2 · 12-30, 그림 장치 없는 리눅스 컨테이너에서 잰 값)

| 영상 | 초 | 영상 | 초 |
|---|---:|---|---:|
| anime-first-pick | 71 | friend-two-ways | 119 |
| anime-friend | 95 | anime-places | 147 |
| anime-grow | 60 | new-art-words | 80 |
| hero1-grow | 61 | story-isl1-open | 256 |
| hero1-friend | 91 | story-isl1-meet | 247 |
| grow-friend | 108 | story-isl1-close | 289 |

`demos/words.tsx` 는 등록된 낱말의 뜻 장면을 앱과 같은 길로 세운다. 섬마다의 정지 그림을 이것으로 찍었다.

## 섬 1을 처음부터 잇는 시연

앱 화면을 녹화하거나 아이의 학습 기록을 바꾸지 않는다. 첫 모습 Kit(pip)과 Ari(zig)의 선택부터 섬 2 입구까지 실제 움직임 부품을 렌더한다. 학습 여섯 종류는 정답·다시 시도·도움 반응을 눈으로 비교하게 만든 시연이다.

1. 이 폴더에서 BATCH를 whole.json의 절대 경로로, OUT을 출력 폴더로 정한다. SIZE=1280x800, TWOS=1로 node bake.mjs를 실행한다. 장면을 60Hz로 갱신하고 30fps로 기록한다. 일부 연속 동작은 같은 그림을 두 장씩 쓴다. 버릇과 대사는 표시한 첫 프레임에 녹음 시작을 맞춘다.
2. 승인된 배역 맵에서 해당 clip과 일치하는 WAV를 출력 폴더의 voice13/<clip>.wav로 둔다. 앱의 효과음은 public/audio/play-sfx에서 읽는다. 없는 대사에 다른 목소리를 채우지 않는다.
3. node whole.mjs <출력 폴더> kit 또는 ari를 실행한다. 마지막 인자로 추가 납품 폴더를 줄 수 있다. final에 소리 있는 영상이 생긴다. 장면마다 12프레임을 겹치며 소리 시작도 그만큼 당긴다. m15의 같은 이름 JSON에 시작 프레임과 소리 시각을 쓴다.
4. 짧은 확인본은 node mix.mjs <입력 mp4> <출력 mp4> <voice13 폴더>로 만든다. 입력 옆의 .mp4.events.json을 사용한다. 재생할 파일이 없으면 중단한다.
