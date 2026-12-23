# everyEn Play 아이 화면 — 디자인 지침

이 폴더(`/everyen/play` = `/kids/*` 아이 화면)의 화면·스타일·원화를 만들거나 고칠 때 따른다.

## 새 방향 — 「펼치는 책 세상」(papercut, 2026-12-20 승인)

- 정본: `docs/vocaflow-2.0/PLAY_ART_DIRECTION_DESIGN.md` — 종이를 오려 붙인 책 속 세상(컷 모양 다섯 · 종이 결 · 세 깊이층 · 섬마다 하늘색).
- 구현: `papercut/` — 바탕(`play-papercut.css` · `cut-shapes.ts` · `CutPaper.tsx` · `PapercutRoot.tsx`), 화면(`PaperHome` · `PaperMap` · `PaperChoice`/`PaperTrail`/`PaperCourseGuide` · `PaperComplete` · `PaperFrame`), 임시 원화 `papercut/art/`(이름·크기·기준점 고정표 `art/manifest.ts` — 진짜 원화는 같은 이름으로 갈아 끼운다).
- 스위치: `lib/play-device/art-mode.ts` `usePlayArt()` — 개발 켬·운영 끔(`NEXT_PUBLIC_PLAY_ART`), 기기별 `?play_art=papercut|classic|default`. 끄면 옛 화면이 그대로 나와야 한다.
- 새 화면 규칙(자동 검사 `apps/web/tests/e2e/play-papercut.check.ts`): 책 밖 사각형 0 · lucide 0 · 글꼴 Baloo 2/Andika 만 · 보이는 한글 0(보호자 문 안 제외) · 누르면 반응 ≥90% · 숫자 ≤2 · 주 색 ≤4 · 터치 ≥64px+초점 · 움직임 줄이기는 페이드만 · 대비 AA.
- 새 CSS 는 새 파일로. `play-board.css` · `play-screens.css` 는 옛 화면 것이라 그대로 둔다.
- 타사 앱·이미지·캐릭터를 베끼지 않는다. 결과는 캡처로 확인하고, 채점은 만들지 않은 에이전트가 한다.

## 옛 화면(classic)

- 스위치가 꺼졌을 때의 화면이다. 고칠 때는 [PLAY_VISUAL_STYLE](../../../../../docs/vocaflow-2.0/PLAY_VISUAL_STYLE.md)을 따른다. 새 papercut 작업에는 외부 참고 이미지 폴더를 열지 않는다(정본 지시).
