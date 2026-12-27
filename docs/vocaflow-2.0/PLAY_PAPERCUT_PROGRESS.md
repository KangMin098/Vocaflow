# PLAY_PAPERCUT_PROGRESS — D1 원화 줄 기록

## 2026-12-27 22:00 (섬 2 이야기 · 게시판 §67)
- 만든 것: 섬 2 이야기 쪽 그림 15편(첫 쪽 기준 2쪽부터 Codex, 94쪽+look-listen 4쪽 다시). 판정은 Opus 두 명 → 탈락 11쪽 한 번 고침 → 재판정 8/11 통과.
- 전달: 14편(look-listen 제외) `story/unit-fit-<id>/pN.png` + 앱 webp. look-listen 은 PLAY_LATER(3·6·7쪽 두 번째 탈락).
- §67: ③ 그림자 섬 6 16·섬 3 4 지움(unshadow.py, 눈으로 확인) · ① ② 섬 3 floor·name, 섬 6 smooth·tap·swallow 다시 그림(Codex R4, 눈으로 확인 · 다른 모델 판정 아직).
- 도구: Codex gpt-6.3-astra · 시트 1장 약 1분 · 이야기 쪽 1장 약 1분. 첫 시도 통과율: 쪽 그림 약 88%(83/94).
- 막힌 것: 섬 4~6 쪽 그림은 D2 의 단계 2·3 기준 시트를 기다림. 새 주인공 셋 조각 목록 기다림.
- 다음: 섬 3 이야기 쪽 그림 → 섬 1 옛 쪽.

## 2026-12-28 04:30 (섬 3 앞 절반 · look-listen)
- 만든 것: 섬 3 이야기 쪽 그림 앞 절반 17편(레벨 11~13, 2쪽부터 약 127쪽) 첫 쪽 기준 Codex. 레벨 14~15 는 D3 몫이라 건너뜀(gen-story.py 가 막음).
- 판정: Opus 세 명 → 탈락 12쪽 한 번 고침 → 재판정 11/12 통과. l12-u4 8쪽만 두 번째 탈락 → PLAY_LATER, 새 쪽 그대로 전달.
- look-listen: 1쪽부터 핍으로 다시 그림(p1 · 3 · 6 한 번 고침, 눈으로 확인 · 옛 원숭이 1쪽은 p1.monkey-old.png).
- D3 이 짚은 1쪽 둘(l15-u1 차 · l15-u6 해) 한 번 고침: 차는 실제 차종 닮음 없이, 해는 가을 풍경 + 잔치 소품. 옛 쪽 p1.old.png.
- 전달: `apps/web/public/kids/papercut/story/unit-fit3-i3-l1{1,2,3}-u*/p1~pN.webp`(앱 폴더가 새로 생김 — 연결은 구현 몫).
- 도구: Codex gpt-6.3-astra 약 1분/쪽, 네 줄 병렬. 첫 시도 통과율 약 90%(127쪽 중 탈락 12).
- 다음: 섬 4·5 이야기(Bix) — PAGE_ART_REQUEST_ISL2-6.json 읽기 시작.
