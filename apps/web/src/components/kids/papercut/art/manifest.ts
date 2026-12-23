// apps/web/src/components/kids/papercut/art/manifest.ts
// 임시 오린 종이 원화 목록 — 정식 원화로 바꿀 때 이름·viewBox·기준점을 그대로 지킨다(파일 단위 교체).
// anchor: 'bottom-center' = 땅에 서는 것(viewBox 아래 가운데가 발 자리), 'center' = 떠 있는 것.

export type ArtAnchor = 'bottom-center' | 'center'
export type ArtManifestEntry = {
  name: string
  file: string
  viewBox: string
  /** 기본 높이(px) */
  defaultSize: number
  anchor: ArtAnchor
  note: string
}

export const ART_MANIFEST: readonly ArtManifestEntry[] = [
  { name: 'PipFigure', file: 'Pip.tsx', viewBox: '0 0 120 160', defaultSize: 160, anchor: 'bottom-center', note: '원래 핍(분홍 아홀로틀 · 옆 아가미 깃 셋씩 · 초록 줄무늬 모자 · 목걸이 나침반 · 꼬리). data-part head/body/arm-l/arm-r/tail/eyes/gills-l/gills-r/hat · state idle|point|look|show|cheer|shake|listen (data-pip-state) · base(기본 켬)=접힌 받침. 어깨 (44,100)/(76,100). listen 은 오른쪽으로 기움 — 소리가 왼쪽이면 화면이 scaleX(-1)' },
  { name: 'HornBird', file: 'objects.tsx', viewBox: '0 0 180 120', defaultSize: 96, anchor: 'bottom-center', note: '듣기 — 부리가 나팔. singing → .pc-horn-singing: 부리(.pc-horn-beak) 260ms 여닫기 + 소리 물결 3' },
  { name: 'Megaphone', file: 'objects.tsx', viewBox: '0 0 140 110', defaultSize: 88, anchor: 'bottom-center', note: '말하기 — 종이 확성기' },
  { name: 'Crayon', file: 'objects.tsx', viewBox: '0 0 70 170', defaultSize: 110, anchor: 'bottom-center', note: '쓰기 — 깎인 색연필(10° 기움)' },
  { name: 'OpenBook', file: 'objects.tsx', viewBox: '0 0 170 110', defaultSize: 80, anchor: 'bottom-center', note: '읽기 — 펼친 작은 책 · base=접힌 받침' },
  { name: 'ClosedBook', file: 'objects.tsx', viewBox: '0 0 110 140', defaultSize: 96, anchor: 'bottom-center', note: '덮인 책(별 표지·책갈피) · base=접힌 받침' },
  { name: 'Flag', file: 'objects.tsx', viewBox: '0 0 80 130', defaultSize: 90, anchor: 'bottom-center', note: '깃발 variant 0 제비꼬리 · 1 삼각 · 2 물결 끝 띠 · seed=천 색·크기·기울기·좌우 · picture=낱말 그림(주소 또는 {src,x,y,columns,rows}) 천 안 clipPath · muted=종이 회색(앞으로의 유닛) · base. 장대 밑 x≈22' },
  { name: 'Footprint', file: 'objects.tsx', viewBox: '0 0 44 64', defaultSize: 36, anchor: 'center', note: '지나온 길 발자국 — 땅색 반투명' },
  { name: 'Stamp', file: 'objects.tsx', viewBox: '0 0 120 120', defaultSize: 80, anchor: 'center', note: '완료 도장(톱니 동그라미 + 별)' },
  { name: 'PipHouse', file: 'scenery.tsx', viewBox: '0 0 180 170', defaultSize: 150, anchor: 'bottom-center', note: '핍의 집(나) · base=접힌 받침' },
  { name: 'TreeBookHouse', file: 'scenery.tsx', viewBox: '0 0 200 240', defaultSize: 200, anchor: 'bottom-center', note: '나무 위 책 집(책) — 집 몸통은 세운 책 · base' },
  { name: 'PondPlayground', file: 'scenery.tsx', viewBox: '0 0 240 150', defaultSize: 130, anchor: 'bottom-center', note: '연못과 미끄럼틀(놀이) · base=미끄럼틀 사다리 밑' },
  { name: 'Boat', file: 'scenery.tsx', viewBox: '0 0 170 130', defaultSize: 100, anchor: 'bottom-center', note: '접은 종이배(지도) — 흔들림 .pc-boat-rock, 물결 포함' },
  { name: 'CloudPuff', file: 'scenery.tsx', viewBox: '0 0 160 90', defaultSize: 70, anchor: 'center', note: '둥근 뭉게구름 두 겹 · variant 0 넷 혹 · 1 길게 다섯 혹 · 2 높은 셋 혹 · seed=크기·기울기·좌우' },
  { name: 'Stepstone', file: 'scenery.tsx', viewBox: '0 0 120 60', defaultSize: 44, anchor: 'bottom-center', note: '디딤돌 — 윗면 중심 (60,28)' },
  { name: 'Flower', file: 'scenery.tsx', viewBox: '0 0 60 100', defaultSize: 60, anchor: 'bottom-center', note: '꽃 variant 0 다섯 잎 · 1 튤립 · 2 들국화 · seed=색·크기·기울기·좌우' },
  { name: 'PaperStar', file: 'scenery.tsx', viewBox: '0 0 100 100', defaultSize: 56, anchor: 'center', note: '접은 종이 별(면마다 명암)' },
  { name: 'PaperSun', file: 'scenery.tsx', viewBox: '0 0 140 140', defaultSize: 90, anchor: 'center', note: '해 — 빛살 느리게 회전(.pc-sun-rays)' },
  { name: 'PaperMoon', file: 'scenery.tsx', viewBox: '0 0 120 120', defaultSize: 80, anchor: 'center', note: '초승달 + 반짝' },
  { name: 'CloudDoor', file: 'scenery.tsx', viewBox: '0 0 200 200', defaultSize: 180, anchor: 'bottom-center', note: '지킴이 문 — 구름 속 아치 문' },
  { name: 'Stump', file: 'scenery.tsx', viewBox: '0 0 120 90', defaultSize: 70, anchor: 'bottom-center', note: '그루터기 — 윗면 중심 (60,40) 위에 핍을 세울 수 있다 · base' },
  { name: 'Hill', file: 'scenery.tsx', viewBox: '0 0 300 120', defaultSize: 120, anchor: 'bottom-center', note: '두 겹 언덕 — 아래 변이 화면 끝까지 닿게 둔다' },
  { name: 'Bush', file: 'scenery.tsx', viewBox: '0 0 140 90', defaultSize: 60, anchor: 'bottom-center', note: '덤불 + 열매 · variant 0 세 덩이 · 1 낮고 넓게 · 2 높은 덩이 · seed=열매 색·크기·기울기·좌우' },
  { name: 'Conch', file: 'objects.tsx', viewBox: '0 0 140 110', defaultSize: 84, anchor: 'bottom-center', note: '첫소리 — 귀에 대는 종이 소라 · singing → 소리 물결 2' },
  { name: 'Snail', file: 'creatures.tsx', viewBox: '0 0 100 70', defaultSize: 44, anchor: 'bottom-center', note: '풀밭 달팽이(보라 껍데기) — data-part body/shell' },
  { name: 'Butterfly', file: 'creatures.tsx', viewBox: '0 0 90 70', defaultSize: 40, anchor: 'center', note: '나비 — 날개 data-part wing-l/wing-r 느린 날갯짓' },
  { name: 'Frog', file: 'creatures.tsx', viewBox: '0 0 100 80', defaultSize: 44, anchor: 'bottom-center', note: '개구리 — data-part body/eyes, 숨·눈 깜빡' },
  { name: 'BigShell', file: 'landmarks.tsx', viewBox: '0 0 240 220', defaultSize: 200, anchor: 'bottom-center', note: '섬 1 큰 것(= IslandLandmark island=1)' },
  { name: 'IslandLandmark', file: 'landmarks.tsx', viewBox: '0 0 240 220', defaultSize: 200, anchor: 'bottom-center', note: 'island 1 조개 · 2 글자 산 A·B · 3 소리 종 · 4 낱말 나무 · 5 문장 다리 · 6 이야기 성과 달 (data-island)' },
]
