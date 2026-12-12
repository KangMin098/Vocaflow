# 6막 5차 걷기 — 결함 목록 (round5 · 2026-12-06)

round4와 같은 방법(walk4/lib5 → walk5/lib6, 저장 경로만 round5). 별도 dev 서버 localhost:3100(distDir `.next-dev-segwalk`), 17개 경로 1회 예열 후 캡처. 5구간 × 375·1440(일반 구간 `/for/adult`) 134장 + 서재 경로 20장. 대상 커밋 e020397c7. 코드 수정·DB 직접 쓰기 없음, 「내 학습에 추가」 누르지 않음.

## 결론

**깨끗함.** 깨짐 수준(404·진행 불능·오류 화면·가로 넘침) 0, 구간 일관성 결함 0. 수용된 비결함(영어 HERO_PASSAGE 데모 문단 · V0 글 없음)은 세지 않았다.

## e020397c7 고침 판정

| # | 판정 | 근거 |
|---|---|---|
| R4-1 | 고침 | middle-1440-09-hub-bottom — 허브 「새로 들어온 고전」 How Many? A2 · Who Stole Bhaiya's Smile? A2 · The Race A1 · Bed-Time Stories A1 · The Mango Tree A1 = 서재(middle-*-L1-shelf) 카드 표기와 동일 |
| N3 중등 375 | 고침 | middle-375-11-library — 분류 탭이 한 줄 가로 스크롤, 첫 진열 줄 머리 탭(추천 · 삽화 있는 도서 · 짧게 읽기 · 내 수준에 맞게)이 첫 화면(하단 탭바 위) 안 |
| N3 미취학 375 | 유지 | preschool-375-11-library — 「혼자 읽는 책 1 · 함께 읽는 그림책 2 · 새 낱말 5개」 첫 화면 안 |
| #16 | 고침 | preschool-*-05-start-excerpt 「V0 칸 글이 아직 없어 V1 글로 확인해요」 — 「준비 중」 없음 |

## 앞 회차 고침 재확인

| # | 판정 | 근거 |
|---|---|---|
| 1·2 | 유지 | *-14-guardian 안내·출구, 404 없음 |
| 3 / N2 | 유지 | 미취학 서재 그림책 3권(A1)만, 머리 수와 진열 일치 |
| 4 / N4 | 유지 | preschool-*-06 V1 글로 열림 |
| 5·6·7 / N5 · 8 | 유지 | *-09-hub-bottom · high-375-12/13 · high/general-*-10-course |
| 10 | 유지 | 134장 전부 `scrollWidth − innerWidth = 0` |
| 11 · N6 | 유지 | L3-item·L4-preview 도서 입구·미리보기 5경로 |
| 12 | 유지 | 44px 미만 경로마다 최대 1(건너뛰기 링크) |
| N1 · R3-1 | 유지 | middle 첫 줄 How Many? · Who Stole Bhaiya's Smile? · Bed-Time Stories / preschool Bed-Time Stories · The Mango Tree · The Race |
| #13 · R3-2/#14 | 유지 | 칸 수·누적 수 문구, 허브 고전 줄에 성인 고전 없음 |

## 신규 결함

없음.

참고(결함 아님): *-1440-10-course 콘솔 「Failed to fetch RSC payload for /hub … Falling back」 3회(dev 첫 컴파일 중 이동, 화면 정상) · 걷기 스크립트 /library/books 「no book card」 선택자 불일치(round3·4와 같음, 서재 경로는 lib6이 별도로 걸음).
