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
