# Play 움직임 재료 (D2 · 2026-12-30 07:30 묶음)

**빠진 재료 한눈에** (모두 0 이 되면 끝)

| 재료 | 빠진 수 | 맡은 곳 |
|---|---:|---|
| 섬 2 · 3 낱말 그림 | 112 | D1 · D3 |
| 둘째 책(섬 5 · 6) | 10권 | D3 |
| 굿즈(섬 4 mox, 섬 5 · 6) | 11명 | Codex |
| 주인공 굿즈의 새 그림 | 아직 안 옴 | Codex |
| 넓은 배경 · 등대 안 | 아직 안 옴 | D3 |

목록: `apps/web/src/components/kids/papercut/motion/materials/materials.json` (286개, 이름 → 종류 · 파일 · 크기). 파일은 모두 있는 것을 시험이 지킨다. 다시 만들기: `scripts/play-world/layered/props/pack-materials.py`.

## 목록에 있는 것

| 종류 | 개수 | 무엇 | 그린 곳 |
|---|---:|---|---|
| `goods` | 84 | 굿즈(섬 2 · 3 의 친구 열과 섬 4 의 bix · hev · lod · rok, 저마다 여섯). 섬 1 의 것은 앞 묶음부터 가게 등록에 있다 | D3 · Codex |
| `pose` | 31 | 친구의 추가 자세(친구 책의 우스운 버릇) | Codex · D3 |
| `book` | 50 | 책 쪽 묶음: 첫 책 서른 `pages-<친구>`, 둘째 책 스물(섬 1~4) `pages2-<친구>` | D1 |
| `diary` | 24 | 항해 일기 `diary-i<섬>-<아이>` (파일은 `papercut/hero-diary/`) | D1 |
| `card` | 6 | 등대지기 엽서 `card-<이름>` (파일은 `papercut/keeper-card/`) | D1 |
| `face` | 17 | 앱의 얼굴 `face-<이름>`: 홈 표지 · 첫 화면 · 섬 지도 여섯 · 보호자 머리 셋 · 빈 자리 둘 · 아이콘 넷 (파일은 `papercut/app-face/`) | D1 |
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

## 이름은 있으나 재료가 없는 것

- **옛 그림으로 남은 낱말 112개** (552 장면 가운데). 섬 1 · 4 · 5 · 6 은 없다. 섬마다의 정지 그림: `play-design-baseline/word-scenes-isl1.jpg` ~ `isl6.jpg` (붉은 테가 옛 그림).
  - 섬 2 (52): album · ball · bank · bone · bottle · brush · butter · button · camera · camp · card · clock · desk · fan · farm · fork · garden · glass · gold · hill · hospital · house · key · kitchen · lake · letter · map · model · mountain · newspaper · notebook · paper · park · pen · pencil · ring · river · road · robot · room · rose · salt · sea · ski · soccer · spoon · stone · tape · tent · tire · toy · zoo
  - 섬 3 (60): airplane · apartment · base · bath · beef · case · cash · center · chair · child · city · cloud · college · cook · corner · course · cream · date · deep · first · floor · fool · football · form · glad · hour · library · line · marathon · money · month · name · number · pants · part · pay · point · poor · rich · sale · same · sandwich · short · side · skirt · song · sport · spring · story · telephone · textbook · thank · thirty · time · tooth · twenty · voice · want · wash · watermelon
- **옛 그림에 새 선만 입힌 소품:** 울타리 · 건초 · 연못 · 털실 · 치즈 · 공 · 문, 부엌 · 집 · 색 · 기계방의 조각.
- **둘째 책:** 섬 5 · 6 의 열 권(D3 몫)이 아직 없다.
- **굿즈:** 섬 4 의 mox(Codex 가 무늬 수를 다시 보는 중이라 기다린다), 섬 5 · 6 의 열 친구, 주인공 굿즈의 새 그림이 없다.
- **배경:** D3 의 넓은 배경과 등대 안이 아직 없다.
- 움직임에 모자란 자세는 Codex 의 `need-poses.md` 를 따른다.
