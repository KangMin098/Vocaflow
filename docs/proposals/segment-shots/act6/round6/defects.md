# 6막 6차 걷기 — 결함 목록 (round6 · 2026-12-06 · 확인용 두 번째 깨끗한 걷기)

round5와 같은 방법(walk5/lib6 → walk6/lib7, 저장 경로만 round6). 별도 dev 서버 localhost:3100(distDir `.next-dev-segwalk`), 17개 경로 1회 예열 후 캡처. 5구간 × 375·1440(일반 구간 `/for/adult`) 134장 + 서재 경로 20장. 대상 커밋 edcd3885c. 코드 수정·DB 직접 쓰기 없음, 「내 학습에 추가」 누르지 않음.

## 결론

**깨끗함(2회 연속).** 깨짐 수준(404·진행 불능·오류 화면·가로 넘침) 0, 구간 일관성 결함 0. 수용된 비결함(영어 HERO_PASSAGE 데모 문단 · V0 글 없음)은 세지 않았다.

round5 결과와 134장 전 항목(url·status·h1·flags·smallN·over)을 기계 대조: 차이는 대시보드 첫 숫자 「5일 → 6일」(전 구간 동일, 날짜 경과에 따른 계산값) 하나뿐. 서재 경로 5건(lib7) round5와 동일.

## 1–5회차 항목 재확인

| # | 판정 | 근거 |
|---|---|---|
| R4-1 | 유지 | middle-1440-09-hub-bottom — 「새로 들어온 고전」 How Many? A2 · Who Stole Bhaiya's Smile? A2 · The Race A1 · Bed-Time Stories A1 · The Mango Tree A1, 서재 표기와 동일 |
| N3 중등 375 | 유지 | middle-375-11-library — 분류 탭 한 줄, 진열 머리 탭이 하단 탭바 위 첫 화면 안 |
| N3 미취학 375 | 유지 | preschool-375-11-library |
| #16 | 유지 | preschool-*-05-start-excerpt 「V0 칸 글이 아직 없어 V1 글로 확인해요」, 「준비 중」 없음 |
| 1·2 | 유지 | *-14-guardian 안내·출구, 404 없음 |
| 3 / N2 · 4 / N4 | 유지 | 미취학 서재 그림책 3권 · V1 글로 열림 |
| 5·6·7 / N5 · 8 | 유지 | *-09-hub-bottom · high-375-12/13 · high/general-*-10-course |
| 10 | 유지 | 134장 전부 가로 넘침 0 |
| 11 · N6 | 유지 | L3-item·L4-preview 5경로 |
| 12 | 유지 | 44px 미만 경로마다 최대 1(건너뛰기 링크) |
| N1 · R3-1 · #13 · R3-2/#14 | 유지 | 첫 진열 줄·칸/누적 문구·허브 고전 줄 성인 고전 없음 |

## 신규 결함

없음.

참고(결함 아님): high-1440-10-course 콘솔 「Failed to fetch RSC payload for /hub … Falling back」(dev 컴파일 중 이동, 화면 정상) · 걷기 스크립트 「no book card」 선택자 불일치(round3–5와 같음).
