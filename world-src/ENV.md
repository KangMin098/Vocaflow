# 세계 공장 환경(고정)

| 항목 | 값 |
| --- | --- |
| Blender | **5.3.1** · 빌드 해시 `6dba84d904e6` · 2026-12-08 · `C:/Program Files/Blender Foundation/Blender 5.3/blender.exe`(사용자가 blender.org 에서 설치, 2026-12-25) |
| Blender Python | 3.13.13 (Blender 안에 든 것. pip 로 아무것도 넣지 않음) |
| 실행 | `node world-src/blender.mjs <명령>` → `blender -b --factory-startup --python-exit-code 1 --python world-src/run.py -- <명령>` · 사용자 설정은 `world-src/.blender-user`(빈 폴더, 커밋 안 함) |
| 판 고정 | `world-src/lib/env.py` 의 `PINNED_VERSION`·`PINNED_HASH` 와 다르면 시작에서 거부(종료 2) |
| 정본 렌더 | Cycles · CPU · 스레드 8 고정 · 샘플 48(빠른 확인 16) · 적응 샘플링 끔 · seed 7 · 움직이는 seed 끔 · 디노이즈 끔 · 필터 1.5 |
| 굽기 | Cycles CPU · EMIT · 샘플 32 · 여백 6px · 512(물건) / 1024(핍) 한 장 · AO 노드(거리 = 물건 최대 길이 × 0.12) |
| 색 관리 | 표시 sRGB · 뷰 변환 **Standard** · Look None · 노출 0 · 감마 1 · 텍스처 sRGB 8비트 PNG |
| 렌더 크기 | 네 각도 640×640 투명(그림자 받이 켬) · 낱말 카드 1024×1024 투명 · 장면 고정 카메라 1536×1024 |
| 각도 | 앞 (방위 0°, 고도 12°) · 옆 (90°, 12°) · 위 비스듬 (30°, 52°) · 뒤 (180°, 12°) · 카드 (28°, 22°) · 정사영, 경계 상자 8점이 여백 4% 안 |
| 내보내기 | 내장 glTF exporter(Khronos glTF-Blender-IO, Blender 5.3 동봉) · GLB · 변형 적용 · Y-up · **EXT_meshopt_compression** · 텍스처 **WebP**(품질 88) · Draco 끔 · 카메라·빛 안 내보냄 |
| 바깥 도구 | 없음(glTF-Transform · gltfpack · ktx 실행 파일을 받지 않음 — 5.3 exporter 에 meshopt·WebP·KTX2 가 들어 있음을 2026-12-25 확인) |
| PC | CPU 8 논리 코어 · GPU NVIDIA GeForce MX450 2GB(정본에 쓰지 않음) · Windows 11 |

## 재현

같은 조립 자료 sha · 같은 판 · 같은 설정이면 같은 glb 가 나와야 한다. 렌더 PNG 의 비트 동일성은 확인하지 않았다(CPU Cycles 도 스레드 차례에 따라 다를 수 있음) — 장부에는 sha 를 적되 판정은 그림 차이로 한다.
