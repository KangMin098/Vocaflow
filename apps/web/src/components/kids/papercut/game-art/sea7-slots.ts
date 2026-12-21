// apps/web/src/components/kids/papercut/game-art/sea7-slots.ts
// 생성물 — art-src/game/tools/sea-route-slots.cjs 가 바다 지도 배경(map-sea-bg7.r3.png, 1536×1024)의 점선 길을 따라 잰 섬 자리 일곱. 손으로 고치지 않는다.
// 3차 §4: 배경에 빈 물자리(원판)가 없다 — 길 길이를 여섯 등분한 일곱 점(양 끝 포함). x·y: 가운데(그림 %) · r: 섬 반지름(그림 너비 %, 2차 실측값 유지) · fill: 1.
// 차례 = 그림의 점선 길 차례(섬 1 → 섬 6 → 열린 바다).
export const SEA7_ASPECT = 1536 / 1024
export const SEA7_SLOTS: readonly { x: number; y: number; r: number; fill: number }[] = [{"x":12.74,"y":61.14,"r":6.75,"fill":1},{"x":25.8,"y":35.05,"r":6.75,"fill":1},{"x":36.47,"y":54.26,"r":6.75,"fill":1},{"x":54.49,"y":57.01,"r":6.75,"fill":1},{"x":64.07,"y":33.53,"r":6.75,"fill":1},{"x":75.11,"y":61.11,"r":6.75,"fill":1},{"x":83.47,"y":32.04,"r":6.75,"fill":1}]
