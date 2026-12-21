// apps/web/src/components/kids/papercut/game-art/sea-spots.ts
// 바다 지도 그림(map-sea-bg, 1536×1024)의 빈 물자리 일곱 — 뱃길 차례(섬 1 → 섬 6 → 열린 바다). 그림에서 한 번 잰 값 [left %, top %].
export const SEA_ASPECT = 1536 / 1024
export const SEA_SPOTS: readonly (readonly [number, number])[] = [
  [12.37, 59.77],
  [22.14, 34.77],
  [35.16, 59.18],
  [58.07, 63.09],
  [65.76, 39.26],
  [82.68, 58.79],
  [83.46, 29.88],
]
/** 지나온 뱃길이 시작하는 핍의 집 물가(그림 왼쪽 아래 책 가장자리) */
export const SEA_HOME: readonly [number, number] = [6, 84]
