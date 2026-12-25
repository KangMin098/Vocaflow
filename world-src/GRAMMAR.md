# 종이 공예 문법 — 조립 자료 쓰는 법

물건 하나 = `world-src/things/<낱말>.json`. 스크립트가 이것만 읽어 조립한다. 손으로 조각하지 않는다.

## 좌표와 크기

- 단위 m. **Z 가 위, 앞은 −Y**(앞 카메라가 −Y 에서 +Y 를 본다). 조립이 끝나면 바닥 가운데로 원점을 옮기므로 위치는 대략만 맞추면 된다.
- 크기 기준: 핍 키 0.30. 컵 높이 0.06 · 모자 너비 0.10 · 상자 0.12 · 침대 길이 0.45 · 책 0.08 · 달걀 0.05 · 공 0.07 · 신발 0.09 · 가방 0.11 · 고양이 0.12 · 개 0.13 · 새 0.08 · 물고기 0.12 · 케이크 0.10 · 나무 0.40 · 문 0.30 · 해·달·별 0.15(매다는 종이 장식) · 비(구름 + 물방울) 0.16.

## 조각

| prim | args | 쓰는 곳 |
| --- | --- | --- |
| `plate` | `shape`(circle · star · sunburst · crescent · drop · rounded_rect · arch · frond · leaf · fan · tail · points) · `size:[rx,ry]` · `thick` · `bevel` · 모양별(`n` · `points`·`inner` · `rays` · `w`·`h`·`r` · `lobes`·`width` · `ribs` · `pts`) | 오려 낸 판: XY 에 놓이고 +Z 로 두께. 세우려면 `rot:[90,0,0]`(앞을 봄) |
| `lathe` | `profile:[[반지름,높이]…]` 아래→위 · `seg` · `thick`(>0 이면 위가 열린 껍질) · `cap_bottom` · `cap_top` · `bevel` · `subsurf` | 컵 · 모자 · 달걀 · 케이크 층 |
| `cylinder` | `r` · `r_top` · `h` · `seg` · `thick` · `open_top` · `bevel` | 기둥 · 다리 · 손잡이 막대 |
| `cone` | `r` · `h` · `seg` | 귀 · 부리 · 지붕 |
| `box` | `size:[x,y,z]` · `thick` · `open_top` · `bevel` | 상자 · 침대 틀 · 책 표지 |
| `blob` | `size:[rx,ry,rz]`(높이 = 2·rz) · `seg` · `rings` · `squash`(0~0.6 아래를 납작하게) | 펠트 덩어리: 몸 · 머리 · 발 · 눈 · 코 · 열매 |
| `ring` | `r` · `tube` · `seg` · `tseg` · `arc`(<360 열린 고리) | 손잡이 · 고리 · 테 · 줄무늬 띠. XZ 평면에 선다 → 눕히려면 `rot:[90,0,0]` |
| `thread` | `pts:[[x,y,z]…]` · `radius` · `tseg` | 실 · 꼬리 · 끈 · 매다는 줄 |
| `strip` | `length` · `width` · `folds` · `depth` · `thick` | 접힌 띠(아코디언) · 얇은 띠 |

알려진 틈(물건 20 작성 중 나옴 · 다음 차례에 고칠 것): `crescent` 는 안쪽 원이 크면 모양이 깨진다(두 원 차이를 작게) · `drop` 은 뾰족한 끝이 아래를 본다(빗방울은 `rot:[0,0,180]`) · `frond` 의 `round:true` 는 잎 끝을 둥글게(핍 아가미) · `ring` 의 `arc` 는 시작 각을 못 고른다(`rot` 로 돌린다) · 끝이 가늘어지는 띠 조각이 없다(꼬리는 `thread` 굵기 하나) · `mirror` 는 `x` 만.
`bevel` 이 짧은 모서리보다 크면 꼭짓점이 겹친다 — 빌드가 자동으로 합치지만 모양이 뭉개지면 `bevel` 을 줄인다.

## 조각 하나의 칸

```json
{ "id": "handle", "prim": "ring", "args": { … }, "at": [x, y, z], "rot": [도X, 도Y, 도Z], "pivot": [x, y, z],
  "scale": [sx, sy, sz], "mirror": "x", "mat": "felt", "color": "red", "seams": 3, "stitch": "top", "layer25": "front", "jitter": true }
```

- `rot` 은 오일러 XYZ(도). `pivot` 은 조각 지역 좌표에서 돌리는 중심이고 그 점이 `at` 에 놓인다(상자 날개 경첩, 다리 관절).
- `mirror:"x"` 는 X 를 뒤집은 짝을 하나 더 만든다(귀 · 눈 · 발 · 날개).
- `mat`: `paper`(얇은 결) · `card`(골판지) · `felt`(보풀 결) · `thread`(실). `color`: `world-src/palette/island1-dawn.json` 의 이름만.
- `seams`: 몸 둘레의 세로 이음선 수(0 = 없음). `stitch`: `top` · `bottom` · `both` · `edge`(판의 외곽 안쪽) — 크림색 끊긴 바느질.
- `layer25:"front"`: 2.5D 조각에서 앞 층(상자 앞벽처럼 안에 든 물건을 가리는 면).
- `jitter`: 손으로 붙인 듯한 0.6° 어긋남(기본 켬). 모든 난수는 조립 자료의 sha 에서 나온다.
- 물건 최상위 `"paint"`(기본 `true`): 굽기 뒤 원화(`world-src/build/masters-cut/<낱말>.png`, `node world-src/review/segment.mjs` 로 만듦)를 정면에서 보이는 면에 입히고 칸 색을 원화 평균색으로 옮긴다. 실루엣 iou < 0.8 이면 그림은 옮기지 않고 칸 색만 맞춘다. 원화가 없으면 건너뛴다.

## 돌려 보기

```bash
node world-src/blender.mjs thing <낱말> --quick   # 앞·위 두 장(world-src/build/things/<낱말>/q-*.png), 10~30초
node world-src/blender.mjs thing <낱말>           # 정본: 네 각도 640 + 낱말 카드 1024 + glb + 장부
```

검사(하나라도 걸리면 종료 3): 삼각형 ≤ 3,000 · 텍스처 512 한 장 · glb ≤ 300KB · 뒤집힌 면 0 · 겹친 꼭짓점 0 · 바닥 닿음 · 색 칸이 제 면을 유지.

## 금지

글자·숫자·기호를 면이나 색으로 만들기 · 사람이나 아이 얼굴 · 다른 게임·만화·상표를 닮은 모양이나 이름(파일 이름·주석 포함) · 무서운 것. 동물의 눈·코·볼은 된다(원화처럼 단순하게).
