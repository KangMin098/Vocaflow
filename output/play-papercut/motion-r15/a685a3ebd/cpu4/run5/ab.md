# 모션 앞뒤 비교 — a685a3ebd

- 2026-12-25T03:51:51.334Z · headless chromium · ANGLE D3D11 · 진단 스크립트 방식(브라우저 하나 · 회마다 새 맥락) · CPU ×4 · 1회 · development React · 231초
- 기준: 평균 ≥ 55fps · 하위 5% ≥ 45fps(회별 판정, 중앙값으로 행 판정)

| 길 | 구간 | 중앙값 평균 / 하위5% / 최악 | 판정 | 각 회 평균/하위5% |
|---|---|---|---|---|
| 데운 길 | 당기기 0~0.72초 | NaN / NaN / NaNms | FAIL |  |
| 데운 길 | 자리 잡기 0.72~3초 | NaN / NaN / NaNms | FAIL |  |
| 데운 길 | 누른 뒤 3초 | NaN / NaN / NaNms | FAIL |  |
| 데운 길 | 기타 | 누를 때 섬 데워짐  · 섬 안 NaNms · 캔버스(누른 뒤 4.5초)  · 맥락 만든/잃은 수  · 오류 0 · 실패 회 1 (locator.waitFor: Timeout 20000ms exceeded.
Call log:
[2m  - waiting for locator('.pm-island[data-island-no="1"][data-ready=true]').first() to be visible[22m
[2m    9 × locator resolved to hidden <b) | | |
| 차가운 길 | 당기기 0~0.72초 | NaN / NaN / NaNms | FAIL |  |
| 차가운 길 | 자리 잡기 0.72~3초 | NaN / NaN / NaNms | FAIL |  |
| 차가운 길 | 누른 뒤 3초 | NaN / NaN / NaNms | FAIL |  |
| 차가운 길 | 기타 | 누를 때 섬 데워짐  · 섬 안 NaNms · 캔버스(누른 뒤 4.5초)  · 맥락 만든/잃은 수  · 오류 0 · 실패 회 1 (page.goto: Timeout 30000ms exceeded.
Call log:
[2m  - navigating to "http://127.0.0.1:3107/__motion?play_art=default&play_gameart=on#home", waiting until "domcontentloaded"[22m
) | | |
