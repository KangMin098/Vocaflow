# Play 움직임 재료 (D2 · 2026-12-30)

목록: `apps/web/src/components/kids/papercut/motion/materials/materials.json` (224개, 이름 → 종류 · 파일 · 크기). 파일은 모두 있는 것을 시험이 지킨다. 다시 만들기: `scripts/play-world/layered/props/pack-materials.py`.

## 목록에 있는 것

| 종류 | 개수 | 무엇 | 그린 곳 |
|---|---:|---|---|
| `goods` | 60 | 굿즈(섬 2 · 3, 친구 열 × 여섯). 섬 1 의 것은 앞 묶음부터 가게 등록에 있다 | D3 · Codex |
| `pose` | 31 | 친구의 추가 자세(친구 책의 우스운 버릇) | Codex · D3 |
| `book` | 35 | 책 쪽 묶음: 첫 책 서른 `pages-<친구>`, 둘째 책 다섯 `pages2-<친구>` | D1 |
| `diary` | 24 | 항해 일기 `diary-i<섬>-<아이>` (파일은 `papercut/hero-diary/`) | D1 |
| `carry` | 16 | 옷걸이 · 드는 것 | D3 |
| `shopdeco` | 30 | 가게 꾸밈 | D3 |
| `window` | 6 | 창밖 | D3 |
| `back` | 10 | 뒤 배경 | D3 |
| `prop` | 12 | 성 · 열차 · 편지 등 소품 | D3 |

- 책 쪽 묶음은 앞 네 쪽을 1080×720 한 장에 이은 것이다. 12-30 06:57 에 고친 쪽(tav · teb · zig · bix · hev · lod · mox)까지 다시 묶었다.
- 등대지기 여섯과 Hum 은 목록이 아니라 `motion/rig/moves/*-keeper.webp` 와 `keepers.ts` 에 있다(Codex). 주인공 · 친구 · 배경 · 효과 · 선실도 저마다의 등록 파일에 있어 여기 다시 적지 않았다.
- 낱말 그림은 `motion/world/words-anime.json` 558개. D3 의 새 55장을 넣었다. 낱말 장면의 낱장 56은 `anime/atlas/` 의 판에 들어 있다.

## 그림은 있으나 목록에 없는 것

| 재료 | 있는 곳 | 까닭 |
|---|---|---|
| 친구 책 낱쪽 i1~i4 | `feat/play-papercut` | 통합이 합칠 몫. 여기에는 묶음만 넣었다 |
| 친구 책 낱쪽 i5 · i6 | `feat/play-world-b` | 위와 같다 |
| 단계 4 이야기 쪽 own4-a · b(111쪽) | `feat/play-papercut` | 이야기 화면의 그림이라 움직임 재료가 아니다 |
| 단계 4 이야기 쪽 own4-c · d(110쪽) | `feat/play-world-b` | 위와 같다 |
| 앱의 얼굴 `app-face` 17장 | `feat/play-papercut` | 움직이지 않는 화면의 그림이다 |

## 이름은 있으나 재료가 없는 것

- **옛 그림으로 남은 낱말 112개** (552 장면 가운데). 섬 1 · 4 · 5 · 6 은 없다. 섬마다의 정지 그림: `play-design-baseline/word-scenes-isl1.jpg` ~ `isl6.jpg` (붉은 테가 옛 그림).
  - 섬 2 (52): album · ball · bank · bone · bottle · brush · butter · button · camera · camp · card · clock · desk · fan · farm · fork · garden · glass · gold · hill · hospital · house · key · kitchen · lake · letter · map · model · mountain · newspaper · notebook · paper · park · pen · pencil · ring · river · road · robot · room · rose · salt · sea · ski · soccer · spoon · stone · tape · tent · tire · toy · zoo
  - 섬 3 (60): airplane · apartment · base · bath · beef · case · cash · center · chair · child · city · cloud · college · cook · corner · course · cream · date · deep · first · floor · fool · football · form · glad · hour · library · line · marathon · money · month · name · number · pants · part · pay · point · poor · rich · sale · same · sandwich · short · side · skirt · song · sport · spring · story · telephone · textbook · thank · thirty · time · tooth · twenty · voice · want · wash · watermelon
- **옛 그림에 새 선만 입힌 소품:** 울타리 · 건초 · 연못 · 털실 · 치즈 · 공 · 문, 부엌 · 집 · 색 · 기계방의 조각.
- **둘째 책:** 섬 1 의 다섯뿐이다. 스물다섯 친구의 둘째 책 쪽이 없다.
- **굿즈:** 섬 4 · 5 · 6 의 열다섯 친구 것이 없다.
- 움직임에 모자란 자세는 Codex 의 `need-poses.md` 를 따른다.
