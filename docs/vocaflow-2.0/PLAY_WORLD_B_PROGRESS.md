# 움직임 공장 B 진행 기록

> **구현께 · D2께 (2026-12-30 07:30 묶음)** — ① 둘째 책 「자란 뒤 이야기」 섬 5·6 열 권 40쪽: `apps/web/public/kids/papercut/friend-book2/i<섬>/<이름>/p<n>.webp`(자란 모습 b · 1536×1024). ② 낱말 뜻 장면 섬 3의 60: `papercut/words-anime/phonics-island/<낱말>.webp`(384², 옛 이름 그대로). ③ 이야기 장면 넓은 배경 섬 6곳 × 세 겹(2048×1024, 가로 두 화면, 가운데 땅 비움, 앞 겹은 아래 20%와 양끝만): `art-src/game/anime-world/bg/story-isl<n>-back|mid|front.webp`. ④ 등대 안 여섯: `flat/flat-lh<n>-inside.webp`. ⑤ 색을 되찾은 바다 세 겹: `bg/story-sea-all-back|mid|front.webp`(2048×1280). ⑥ 섬 4~6 안 다시 안 그린 쪽 58장 중 옛 종이 결로 판정된 36쪽 다시 그림, `story-anime/index.json` 갱신.
> **구현께 · D2께 (2026-12-30 23:20 묶음)** — ① 섬 5·6 낱말 판 7장: `apps/web/public/kids/media/sentence-island/words-01..07.webp`(2048×2048, 4×4, 칸마다 512 · 순서는 integration 가지 sentence-island 번들의 x·y 그대로 · 낱말 100 · words-07 은 4칸). 낱말별 낱장은 `art-src/game/anime-world/items/word-NN-CC-<낱말>.webp`. 판정: 판 7장 모두 통과(칸 낱말 · 글자 · 얼굴 문제 0). ② 낱말 장면 낱장 56(탈것 7 · 옷 9 · 먹을 것 17 · 악기 7 · 동물 11 · 외양간 · 개집 · 굴 · 그루터기 · 덤불): `items/thing-<종류>-<이름>.webp`(종류 = ride · wear · meal · snack · tune · beast · home, 이름은 motion/thing/*-atlas.json 의 칸 이름 그대로, 크기는 make-inked 가 맞춤 — 정사각 1024 이내 투명). ③ 단계 4 c·d 여섯 권 110쪽: `story-anime/own4-{c,d}-<n>/p<n>.webp` + `story-anime/index.json` 1287행으로 늘림. 한 번 고친 뒤 7쪽 남음(글자 금지와 겹치는 쓴 글 4 · 수 세기 등 3). ④ 친구 책 섬 5·6: 네 쪽 + Codex 검수(REPORT-isl5·6)의 그림 항목 33쪽 고침(연 색 · Bix 일관 · 모자 · 자물쇠 · 새싹 수 · Pem · Hum 등) → 다시 판정 11쪽만 가벼운 지적(글자 · 얼굴 0). 글 · 문항 쪽 검수 항목(한 문장 쓰기 · 정답 유일성)은 콘텐츠 몫. ⑤ 둘째 책 「자란 뒤 이야기」: 책 파일(friend-book2)이 아직 없어 못 함. ⑥ C:/vf-raw 삭제: 누가 왜인지 모름 — 12-29 20:07 경 `C:/vf-raw` 와 `~/.codex/generated_images` 가 함께 비워진 것만 확인. 앞으로 원본은 `D:/workspace/projects/vocaflow/play-raw/d3/`.
> **구현께 · D2께 (2026-12-29 17:50 묶음)** — ① 친구 책 섬 5·6 열 권 150쪽: `apps/web/public/kids/papercut/friend-book/i<섬>/<이름>/p<n>.webp`(1536×1024 q82). 권마다 판정 → 탈락 15쪽 한 번 고침 → 4쪽 남음(i5 jot p14 글자, i6 vox p2·4·16 주인공 얼굴 의심)은 PLAY_LATER. ② 남은 세 쪽(섬 6 l26-u3 p5 · l30-u1 p10 · l30-u6 p5) 고쳐 다시 판정 → 595쪽 모두 통과. ③ isl2 다시 그린 뒤 3차 판정: 한 세계 예 · 정교해짐 예 · 이탈 없음. ④ 다시 그린 595쪽 표: `apps/web/public/kids/papercut/story-anime/index.json`(source_id · 쪽 · 파일 · sha256 · 바이트). DB 는 쓰지 않음. ⑤ 모음 책 쪽 바탕 30 `art-src/game/anime-world/flat/flat-fpage-<친구>.webp` + 가게 진열대 여섯 칸 `flat/flat-shop-shelf.webp`. ⑥ 알림: 20시경 누군가 `C:/vf-raw` 와 `~/.codex/generated_images` 를 통째로 지움(친구 참조 · 원본 PNG 소실) — 참조는 crops.py 로 다시 만들었고 Ren 참조는 refix 로 다시(예전 것과 약간 다를 수 있음). 그림은 앱의 public webp 로 가므로 Storage 올리기는 하지 않음.
> **구현께 (2026-12-28 D3, 10:40 조율 묶음)** — 게시판은 다른 가지라 여기에 적는다.
> - 섬 1 쪽 그림 208쪽 교체 준비됨: `art-src/game/story-isl1b/<story>/p<n>.webp` + `manifest.json`(맞춤 보기 7쪽까지 고쳐 반영) — 앱 연결·발행 코스는 구현 몫.
> - 섬 3 뒤 절반 1쪽 8편 + 어긋난 3쪽: `art-src/game/story-isl3b/unit-fit3-i3-<id>/p<n>.png`.
> - 섬 6 269쪽(20쪽 새 Ren 참조로 다시): `art-src/game/story-isl6/unit-fit6-<id>/p<n>.webp` + `manifest.json`.
> - 새 책 단계 4 열두 권: `art-src/game/story-own-s4/<own4-id>/p<n>.webp` + `manifest.json`(진행은 아래 묶음).
> - **D: 드라이브 가득 참(오전 한때 4KB)**: 내 PNG 약 2GB 는 C:/Users/kille/art-archive-world-b/ 로 옮김(삭제 아님) · 저장소에는 webp+sha 만.

> **구현께 · D2께 (2026-12-29 16:00 묶음)** — ① 쪽 그림 595쪽(86권) 권마다 다른 모델이 판정: 1차 탈락 36쪽(24권) → 한 번 고쳐 다시 묻자 3쪽(3권)만 남음(섬 6 l26-u3 p5 · l30-u1 p10 글-그림, l30-u6 p5 병원 십자 표시). 결과 `art-src/game/story-anime-b/judge/`. ② 결 맞추기: 3차 판정(island-open-2 isl1~6-4 + bgcove·bgstudy 기준) 한 세계 예 · 정교해짐 예 · 이탈 섬 2 → isl2 세 겹만 다시. ③ 옛 그림 새로: 부엌 · 시장 · 기계방 뒤 `flat/flat-{kitchen,market,machine-room}.webp` · 성 · 성 다리 · 성 물 · 증기차 · 기차 칸 · 편지 · 우체통 · 문 놀이 새 · 나비 `items/prop-*`. ④ 섬 2~6 가게 꾸밈 30 `items/shopdeco-i<섬>-<1~6>` · 선실 벽 그림 자리 3 `items/prop-wallslot-<단계>` · 창밖 풍경 6 `flat/flat-window-isl<n>`(창틀 포함 16:10). ⑤ 옷걸이 지닌 것 16 `items/carry-NN-<이름>`(정한 목록이 없어 내가 정함: 모자 · 목도리 · 가방 · 연필 · 우산 · 등 · 책 · 꽃 · 풍선 · 열쇠 · 지팡이 · 망원경 · 피리 · 지도 · 리본 · 안경). 푸시 · 병합 없음.
> **구현께 · D2께 (2026-12-29 09:20 묶음)** — ① 쪽 그림 섬 4·5·6 595쪽(Ren 183쪽 포함) 완료: `apps/web/public/kids/papercut/story-anime/<source_id>/p<n>.webp`(D1 과 같은 폴더 꼴, 이 가지에만 있으니 병합 때 함께 옴). 앞서 `art-src/game/story-anime-b/pages/` 에 둔 412쪽은 여기로 옮김. ② 선실 3단계 `anime-world/flat/flat-cabin{1,2,3}.webp`(선반 세 단과 벽, 비어 있음) · 항구 가게 `flat-harbor-shop` · 실내 `flat-room-door`(침대+문) · 뒤 배경 `flat-back-{kitchen,market,machine}` · 활동 사이 `flat-between-{cloth,meadow}`. ③ §112 종이로 남은 소품 투명 webp `items/`: prop-mapisl1~6 · paperboat · waves · flag · bridge · tree · chair · balloon · raincloud · umbrella · sailboat-a/b/c · tower-brick/roof/window. ④ 선실 꾸밈 18 `items/deco-*`: shelf×4 · rug×4 · lamp×4 · plant · clock · curtain · porthole · frame · globe.
> **구현께 · D2께 (2026-12-29 06:50 묶음)** — ① 배경 48장 전부(섬 1~6·홈 배·항구·등대)를 bgcove·bgstudy 참조 + 같은 결(선 · 음영 3단 · 채도 · 빛줄기 · 구름)로 다시 그림, 다른 모델 2차 판정 「한 세계」 예 · 「정교해짐」 예(이탈 섬 2 하나). 같은 경로 `anime-world/bg/` 덮어씀. ② §110 한 장짜리 22장 `anime-world/flat/flat-*.webp`(2048×1280 · 450KB 안): home1·2·3·3-night · isl1~6-in · meaning-field·road·room·kitchen·shop·water · machine-yard · harbor-night · lighthouse-off·on · sea-sky(불투명)·sea-water(투명, 물 선 48%). 비워 둘 곳은 §110 표 그대로 지시함. 아직 없는 것: 홈 첫 단계의 섬 1 잿빛 판 없음(isl1-gray 겹이 있음). ③ 쪽 그림 다시: 섬 4·5·6(Ren 쪽 제외) 412쪽 `art-src/game/story-anime-b/pages/<source_id>/p<n>.webp` 1536×1024(친구 낱장 참조 + 옛 쪽 구도). Ren 쪽 184는 고친 참조 뒤. ④ webp method 6→4: 2048×1280 알파 한 장 70초→7초(부하 중), 크기 +3%.
> **구현께 · D2께 (2026-12-29 애니풍 묶음)** — 배경·아이템·화면 부품: `art-src/game/anime-world/` (`manifest.json` = 경로·sha256·크기). ① 배경 `bg/<곳>-{back,mid,front}.webp` 2048×1280 — 곳: isl1~isl6(섬 바깥) · isl1-gray(섬 1 잿빛 판 · 같은 겹에서 색만 뺌) · ship1~3(홈 배 단계) · harbor · lh1~lh6(등대). 겹 쌓는 차례 back→mid→front, mid·front 는 투명(알파). 캐릭터가 설 빈자리 = 가로 30~70% · 세로 62~100%(mid 의 바닥이 평평하게 비어 있고 front 는 그 가운데를 비움). 쌓은 모습 미리보기 `preview/<곳>.jpg`. 원본 해상도는 1586×992 를 2048×1280 으로 늘림(도구가 낼 수 있는 16:10 크기). ② 아이템 `items/*.webp`(투명, 긴 변 ≤1024): item-conch·blocktower·xylophone·windmill·station·papercastle + prop-book·bag·map·net·lantern·compass. ③ 화면 부품 `ui/*.webp` + 아홉 조각 `ui/slices/` + `ui/nine-slice.json`(inset_px · css border-image-slice 값): button-primary·secondary·pressed · panel-parchment·night · ribbon · bubble. D2 의 배경 목록이 오면 같은 `gen.py`/`mkjobs.py` 에 항목만 더해 그린다.
> **구현께 (2026-12-28 21:20 묶음)** — ① 새 판 섬 1 빠진 31쪽을 다시 그려 22쪽이 판정 통과: 통과 목록 `story-isl1b/r4-result.json`(pass/fail) — 통과 쪽만 그림 칸에 더하고 탈락 9쪽은 옛 그림. ② 홈 표지 새 19장: `art-src/game/covers-56/new/<키>.webp` + `covers.json`(항목의 `new_cover:true`·`cover` 경로·`sha256`) — 열린 바다 12권(own4-*) · 주인공 없던 섬 6 여섯 권(i6-l27-u1,u3 · l28-u1,u2 · l29-u2 · l30-u4) · 섬 5 i5-l25-u4. 나머지 표지는 첫 장면 1쪽을 가리키는 대응표 그대로. ③ 섬 6 끝 쪽 27쪽 · 단계 4 책 20쪽 교체 반영(webp 경로 그대로).

## 2026-12-27 · 놀이 10, 11 읽기 전용 개발판

- feat/play-world-b, 기준 922441f6103d21e7f525372c951828a9192663c2. A 게시판 §22~23.1과 마지막 협업 공지 대조. B에 배정된 새 요청 번호 없음. A의 성문 다리(1·3), 크레인(2), 도장(4), 소리 잇기(5), 기계 켜기(6), 배달(7), 방(8), 저울(9)은 기존 결과 유지. A의 미커밋 폴더와 앱 접점은 건드리지 않았다. 37차 그림이나 새 원화는 쓰지 않았다.
- 기존 묶음 H의 SentenceTrain은 완성 후 재생용이다. B는 별도 조립 동작에 stage/kit과 기존 차장 관절, 역 조각, 상자, 기계 톱니를 재사용했다. 기차 da346639c, 펭귄 원본 0eb9d419e, 관절 258468a0f, 역 9714cac72, 기계 c72285aaf. 펭귄 원본 두 판정(friend-set-set-penguin, claude-opus-5-5 및 codex-default)은 각각 pass, 파일 15/15 SHA-256 일치. B에 이미 있는 stage-atlas.webp 2358B00DCDFD34F180E0F36B66E647ADFFF8B93C8FD87C734C32B0847BAD2FDE, penguin-atlas.webp 7D6BA9B7690BBE726C0D1BDA7B0031CA25CD55C808211825E57A91BDEB894FD7. 합성판과 최종 아틀라스에 대한 별도 독립 판정은 미확인.

### 학습 적용 범위

10. curriculum-plan.ts 섬 5의 21~25레벨 30유닛 중 i5-l22-u4(Where is ~?, Pip and the Spell) 2일차 3번째 sentence-build 후 선택 연습 후보. 섬 4 word-island.draft.ts의 The ball is in/on/under the box. 대조와 연결한다. box는 my-room, ball은 i2-l08-u5, inside는 i2-l06-u5, top은 i2-l10-u3, at은 i4-l16-u2, below는 i4-l20-u3. 낱말 배치만으로 표현을 배웠다고 간주하지 않는다. Where is the ball? 뒤 Inside / At the top / Below 단서를 보고 주어·관계·대상을 5개 중 3개로 배열한다. 뜻이 서는 다른 관계는 그 위치를 보여 주고, 어순이 맞지 않으면 선택한 칸을 그대로 보여 준다. 완성 후 완충기 잠금과 출발, 움직임 줄이기에서는 제자리 결과. 섬 5의 해당 수업 본문·정답·음원과 단서 표현의 교수 근거가 없어 실제 출제 0건.

11. 앞 단계는 배운 색 하나를 읽고 그 구슬을 굴리는 연습이다. 뒤 단계는 순서말이 붙은 세 지시를 섞어 읽고, 구슬이 레버를 밀고 톱니를 돌려 도착하는 순서를 만든다. 마지막 결과는 실제 구슬 배열과 점등으로 확인한다. first(i3-l15-u3), last(i4-l16-u1), next(i4-l17-u2)는 낱말 계획이다. i6-l26-u3 사건 순서와 i6-l28-u4 방법 순서(first·then)는 검토 후보이며 세 지시의 수업 근거가 아니다. 섬 4~5에서 세 단계를 요구하지 않는다. 읽기·사건 순서를 연습하며 독립 말하기·쓰기 판정은 없다.

### 재현과 판정

- B 루트에서 node scripts/play-world-b/check.mjs --build-only 로 output/play-world-b/workshop.html 생성. 로컬 브라우저에서 열고 Sentence train, One marble, First, next, last 선택. Back은 개발 메뉴 복귀. 매번 연습이며 기록 저장·수업 등록·진도·보상 없음. --build-only 없이 실행하면 브라우저 잠금 확보 후 같은 파일을 설치된 Chrome으로 검사한다. 기본 Playwright 셸 1223과 로컬 1248이 달라 Chrome 채널을 사용했다. 패키지 .bin 대신 B 루트 node_modules의 실행 파일로 확인했다.
- R16 전략별 12,000판. 아래 세 수는 앞에서부터, 뒤에서부터, 무작위다. 매 선택을 연속 두 번 시도했고 이미 쓴 조각의 재입력은 무시했다. 같은 자리만 반복하면 다단계 판의 응답 자체가 완성되지 않는다. 미완성을 오답으로 분모에 넣지 않았다.
  - 기차 5×4×3, 우연 1.67%. 184·233·193회, 1.53~1.94%, 최대 편차 0.28%p 이내. 전 순열에서 정답 한 가지.
  - 구슬 1단계 3가지, 우연 33.33%. 4040·3993·3912회, 최대 편차 0.74%p 이내.
  - 구슬 3단계 6가지, 우연 16.67%. 1992·1996·1939회, 지시가 인쇄된 순서로 2002회, 최대 편차 0.51%p 이내.
  - 힌트 전 첫 응답만 위에 집계. 각 모드 2회 오답 뒤 Hint 선택 시 안내한 순서대로 1/1 연습 성공, 첫 오답 보존. 녹음 없음(clip=null, heardFull=false). 재청취 기능과 듣기 판정 없음. 실제 아이·기기·학습 효과·재선택률, M5 하루 연출 비중 및 M6 동일 조건 5분 듣기 비교 미확인.

### 공장 A에 전달

§23 연계 검토 시 수업 원문과 위 대조가 실제 학습된 유닛·날, 시범 단서의 허용 여부, 검증된 녹음·끝 시각을 먼저 대조한다. 이후 A가 완료 화면에서 선택/건너뛰기 → 오늘의 책·홈을 확인한다. 이 판은 앱에 노출하지 않는다. 신규 그래픽2 요청 없음.

### 검증과 Git

- Vitest 2파일 13시험, 범위 TypeScript와 ESLint, ai-slop-scan --changed 2파일 이상 없음. Chrome 가로 1180×820·1194×834 및 움직임 줄이기 1024×768에서 오답·재시도·탭·끌기·키보드와 두 구슬 모드, 개발 메뉴 복귀 확인. 1024에서 세 위치와 힌트도 확인. in의 공을 상자 앞판으로 가리고 뚜껑 회전축과 under 받침을 조정한 뒤 기차 6시험과 세 화면을 다시 확인했다. 앱·main 미통합.
- B 구현 커밋 0ced8ab53. 기존 .githooks 설정 그대로 git commit --only 성공. 이번 환경에서 이전 0xC0000022는 재현되지 않았다. 기존 미추적 PLAY_WORLD_B.md와 재생성 가능한 output/play-world-b는 커밋에서 제외했다.

## 게시판 24번 답 · 2026-12-27 · B 492c0859d

A의 §24와 기존 지시문, 시작·마감 게시판 대조. 이전 개발판은 0ced8ab53에 보존했다. 이 답이 앞의 출제 범위와 판정 수치를 갱신한다. B 개발판만 변경했다. 기본 훅 통과. 앱·공통 등록부·다른 작업 공간과 main 변경, 원격 작업 없음.

### 문장 기차

- 기존 시범의 150+i 씨앗과 under/in/on 순환에서 the로 시작하는 긴 쪽을 처음, 짧은 쪽을 끝, 첫 is를 가운데로 고르면 A와 같은 4,016/12,000이었다. 기존 단서 세 개의 길이표로 전부 맞히는 문제도 있어 해당 단서를 모두 제거했다.
- ① 공과 상자의 관계를 보고 4조각 중 3개로 문장을 만든다. 같은 장면을 보면서 모범 문장을 베낄 수 없도록 본문은 제시하지 않는다. 어순은 유지하고 자르는 곳을 6가지로 바꾼다. 같은 조각 집합에서 관계만 바뀌며 각각 유효한 정답은 하나다. 문법이 맞으면 고른 의미대로 뚜껑·공이 반응한다. ② 별도로 새 관계를 뽑아 영어 문장을 보여 주고 두 적재 방식 중 하나를 고른다. 앞 단계의 결과를 복사할 수 없다. 단계별 첫 응답과 다시 풀기·힌트 기록은 분리된다.
- 수업 근거는 buildWordIslandDraft()의 i4-l16-u2 4일 활동 1 ‘The ball is in the box.’와 i4-l16-u3 4일 활동 1 ‘The ball is on the box.’다. 같은 물체, 같은 글자 수, 같은 분할에서 두 관계를 대조한다. i4-l19-u2 4일 활동 1의 under는 더 긴 단어 하나로 구별되므로 이 묶음에서 뺐다. i5-l22-u4 2일 활동 3은 계획상 조립 자리다. 섬 5 수업 미확인으로 앱 출제 0건.

### 연쇄 장치

- 섬 1 colors 2일 활동 4 brown, 4일 활동 1 green, 4일 활동 4 white를 사용한다. 단일 색은 한 번만 고른다. 세 구슬은 i2-l07-u2 1일 활동 2 end, i3-l11-u1 1일 활동 1 finish, i3-l15-u3 5일 활동 2 first를 맞춰 본 뒤의 개발 연습이다. 색 이름은 모두 다섯 글자다. 처음과 끝 표지를 읽고 나머지 구슬을 사이에 넣는다. 끝 표지는 End 또는 Finish로 바뀐다. 표지 나열과 보기 위치, 실제 목표 순서는 따로 섞는다. 같은 색 두 개의 역할을 바꾸면 같은 입력의 결과가 반대로 바뀐다.
- next·last는 섬 4 배치표만으로 출제하지 않는다. 섬 4~6의 특정 날에 위 표지 조합을 읽고 순서대로 수행한 근거도 없다. 개별 낱말 활동은 조합 수행이나 독립 읽기의 증명이 아니다. 앱 등록은 보류한다.

### R16 첫 제출 검증

각 전략에 12,000판씩 같은 정상 출제 함수를 사용했다. 테스트만 난수열을 고정했다. 정상 화면에는 판 번호에 따른 정답 순환이 없다.

| 대상 | 전략과 정답 수 | 해석 |
| --- | --- | --- |
| 기차 어순 | 앞자리 498, 무작위 517, 긴 조각부터 0 | 4×3×2=24가지 중 하나. 무작위 4.31%, 우연 4.17% |
| 이전 양끝 고정 | 정확히 the ball / 첫 is 조각 / the box가 가능한 2,043판 중 1,002 | 전체 8.35%. 해당 형태가 없는 판은 전략 적용 불가다. 적용 가능 판에서 49.05%, 관계 2택 우연 50% |
| 같은 어순을 이미 아는 경우 | 첫 관계 조각 5,964 | 49.70%. 어순을 아는 경우와 24가지 무작위를 구분한다 |
| 새 문장 읽기 | 첫 자리 5,980, 무작위 6,029, 글자 수 6,051, 교대 5,997, 직전 정답 5,952, 조립한 관계 복사 6,011 | 2택 우연 50%, 최대 차이 0.43%p |
| 두 단계 연속 | 어순을 알고 첫 관계를 고른 다음 문장 길이만 사용 3,007 | 25.06%, 독립 관계 두 번의 우연 25% |
| 구슬 한 단계 | 앞자리·무작위·길이·순환·직전 답 각각 4,012·3,962·4,012·4,029·3,989 | 3택 우연 33.33%, 최대 차이 0.32%p |
| 세 구슬 | 같은 전략 순서로 1,992·1,966·1,992·2,015·2,030 | 6가지 우연 16.67%, 최대 차이 0.29%p |
| 색은 알지만 앞뒤를 찍는 경우 | 표지 인쇄 순서 5,953, 긴 표지 먼저 6,037 | 가운데를 아는 조건에서 우연 50%, 최대 차이 0.40%p |

긴 조각부터 정렬하면 한 번도 문장이 되지 않았다. 처음에는 이 전략에도 무작위와 동일한 양방향 허용폭을 적용해 시험이 실패했다. 무작위는 양방향, 결정적 길이 정렬은 우연보다 과하게 높아지는지만 검사한다. 각 모드 오답 두 번 뒤 직접 힌트를 요청해 안내대로 풀면 1/1 연습 성공, 첫 오답 유지. 이 검사는 특정 편법을 다룬다. 표지의 철자 모양을 배운 아이의 암기와 의미 이해를 구분하거나 실제 학습 효과를 입증하지 않는다.

### 화면·동작 검증과 다음 후보

- paper.ts의 종이 단면·리벳·접촉 그림자·차양·조작대를 두 장면에 사용한다. 기차역 노을과 겹산, 바퀴 연결봉·증기·펭귄 반응, 구슬 투입구와 톱니 뒷그림자·연결봉·램프·고슴도치 반응을 확인했다. 기존 B 커밋 자산만 사용했다.
- 3개 파일 Vitest 15시험 통과. 범위 tsc·ESLint·스타일 검사·git diff --check 통과. node scripts/play-world-b/check.mjs로 HTML 생성과 Chrome 가로 1180×820, 1194×834, 1024×768(움직임 줄이기) 확인. 탭·끌기·Enter·오답과 재시도·도움·메뉴 복귀, 보기 동일 폭과 최소 64px, 가림을 점검했다. output/play-world-b/workshop.html SHA-256 EF8FA2B9167E40FD66F8A396DDCFDD9B10B1C72F6963B099B02B8067AD6F7016. 실제 기기·아이·독립 그래픽 판정·M5 미확인. clip=null, heardFull=false, 낭독·재청취 없음. M6 미측정.
- 다음 선정은 **5 소리 잇기 기계의 ring → sing**이다. §7 전체에서 1~4의 소리·글자 이후 독립 낱말 읽기로 이어지고, 6~9의 명령·대상·수량보다 현재 수업 대조와 이어질 자리가 명확하다. 10·11은 이번 보완, 12는 C 소관이다. B에서 섬 3 생성 150일 중 word-change 30일을 확인했다. sing 목표는 i3-l11-u4 3일 활동 1, i3-l11-u6 4일 활동 2다. 첫소리 교체 뒤 새 뜻을 확인할 수 있다. A 게시판 §26의 기존 후보로 유지한다. A의 미커밋 놀이를 재제작하지 않는다. 검증 음원과 승인 그림·실제 칸, 독립 문항 노출 및 선택·건너뛰기·책 복귀 확인 전에는 열지 않는다. 별도 그림·음원 중복 요청 없음.

## §28 답 — 2026-12-27 · 섬 3 소리 잇기에서 뜻까지

**인수 단위** B `2bbdfb5be99a1933d01309cb542b0eb2b8b42a46`의 `scripts/play-world-b/blend/` 8파일. 수업 자료 검사와 조립 이후의 연습을 시험하는 도구만 담았다. **실제 수업 허용 0/11일**. A `30139ece4`에서 `apps/web/src/components/kids/papercut/motion/blend/`와 `motion/day/course-game.ts`는 아직 미커밋이다. 복사·재구현·앱 등록 없음. 검증 도구의 허용 수는 운영 앱 상태가 아니다. 수용 자료가 오기 전에는 검사에서 허용 증빙을 비워 둔다.

기차·구슬은 `492c0859d`, `918366c50` 및 A의 후속 시험을 유지했다. 재시험하지 않았다. 기차 in/on은 섬 4 초안 근거만 있어 섬 5 실제 수업 확인 전 개발 전용, under 제외. 구슬은 brown/green/white 단독 및 first와 end 또는 finish 조합 모두 개발 전용이다. 개별 단어 학습만으로 섬 4~6 순서 수행을 허용하지 않는다. next/last 제외. 두 놀이 모두 검증 음성·적용일 인수 전 실출제 0건이다.

### 수업별 판정

B `buildPhonicsIsland()` 150일이 `scripts/kids/phonics-island/phonics-island-release.bundle.json`의 같은 ID 판본과 전체 내용까지 150/150 일치했다. word-change 30개 중 아래 11개만 대조 대상으로 고정했고 나머지 19개 ID는 audit.json의 otherChanges에 둔다. DB 이용 내역은 아니다. 표의 앞 노출은 섬 3에서 이 활동 전 해당 낱말을 담은 활동 수다. 책·보기 포함이며 정답 학습·열람 완료를 뜻하지 않는다. 모든 행은 **보류**다.

|유닛 · 일/활동|원뜻 → 새 뜻|앞 노출 원/목표|수업 경로 WAV 누락|인수 시 확인|
|---|---|---|---|---|
|i3-l11-u1 3/1|ship 배 → shop 가게|3/6|ship, shop|sh 유지, 짧은 모음 i/o 교체. 글자 위치 2, 묶음 위치 1(0부터)|
|i3-l11-u4 3/1|ring 반지 → sing 노래하다|0/4|sing|원뜻 먼저 확인. ng 유지, 사람 얼굴 교체|
|i3-l11-u6 4/2|ring → sing|1/16|sing|앞 유닛 복습. 같은 그림·소리 조건|
|i3-l12-u1 3/1|pick 고르다 → sick 아픈|14/13|pick, sick|ck를 나누지 않기, 행동과 상태 구별|
|i3-l12-u3 3/1|try 해 보다 → dry 마른|4/3|try, dry|tr/dr 자음군, r 유지. 끝 y는 /aɪ/. 시도와 건조 상태 확인|
|i3-l13-u1 3/1|name 이름 → same 같은|2/4|name, same|원래 name 칸 비어 있음. 이름을 부르는 맥락·같음 비교와 a_e 지원 필요|
|i3-l13-u4 3/1|bike 자전거 → hike 산을 걷다|0/16|hike|i_e 연결, 사람 얼굴 교체, 원뜻 확인|
|i3-l13-u5 3/1|fine 괜찮은 → line 줄|15/7|fine, line|i_e 연결, 상태와 줄의 정확한 뜻 확인|
|i3-l14-u1 3/1|tail 꼬리 → fail 실패하다|0/4|fail|ai 유지, 실패라는 결과를 볼 맥락 필요|
|i3-l14-u4 3/1|book 책 → cook 요리하다|0/4|cook|oo는 여기서 /ʊ/. 요리하는 행동 확인|
|i3-l15-u1 3/1|park 공원 → dark 어두운|0/5|dark|ar 철자 묶음 유지. 녹음의 r 발음 확인|

묵음 e 세 쌍은 인쇄 위치 네 곳 중 1·3을 연결하고 끝 e를 발음하지 않는다. 고정 세 칸에 맞추려고 am/e 등으로 소리를 쪼개지 않는다. 글자 묶음은 음원 재생 목록이 아니다. 선행 뜻·소리 확인이 없거나 보기로만 만난 경우 먼저 수업에서 의미를 확인한다. 독립 해독으로 산입하지 않는다.

### 첫 두 날의 연결 조건

- u4 1일 활동 1 그림 낱말과 활동 6 책, 2일 활동 3 다른 낱말 고르기 보기와 활동 6 책에 sing이 있다. 3일 활동 1 이후 활동 2 조립·5 따라 말하기·6 책에도 나온다. u6은 u4의 교체까지 거친 뒤 1일 읽기 보기와 2일 활동 4 소리 비교까지 있다. 두 날 모두 수업은 k/s 중 s를 고르는 활동이다. 놀이의 r/s 원음 대조와 구분한다. k를 넣은 새 낱말을 선행 근거 없이 추가하지 않는다.
- A에서 수업을 마치고 독립 확인이 남지 않았을 때 선택한 한 판만 연다. 원음 ring과 목표 sing을 온전히 듣고 첫소리 /r/와 /s/를 구별해 r·i·ng → s·i·ng로 바꾼다. ng는 /ŋ/ 한 묶음이다. A의 onAttempt는 기계 동작·고른 낱말 재생 **전**이라 단독 연결 금지. 실제 고른 결과 재생 종료 뒤 millResult에서 r이면 반지가 들리고 s이면 다람쥐가 마이크 앞에서 노래하는 동작을 대응한다. 틀린 결과도 그대로 보여 주고 다시 듣는다. 자동 시범·중단은 후속 응답으로 넘기지 않는다.
- A가 완료 신호와 재청취 횟수를 전달한 뒤 followUp에서 새 목표와 좌우를 따로 뽑는다. 반지와 노래 동작 중 뜻을 고른다. 이전 도움, 이번 첫 선택, 재청취, 두 번 틀린 후 직접 요청한 힌트, 반복을 분리한다. 듣는 중에는 입력을 받지 않는다. 기록은 메모리 연습 전용이다. 화면 시험은 영어 인쇄 단서만 쓰며 clip=null, heardFull=false다. 글자 모양과 물체의 대응을 외운 경우까지 판별하지 못한다.
- 실제 연결은 A가 모듈·판본·활동·완료 콜백을 인수한 뒤 진행한다. 거절·실패·미승인·중단이면 책이나 홈 진행을 보장하고 재진입 때 새로 시작한다. 앱에서 수업 → 선택/건너뛰기 → 오늘의 책 → 홈 왕복, 독립 평가 보호와 하루 연출 예산은 아직 확인하지 못했다.

### A · 그래픽2 · 어드민에 넘기는 자료

- A 실제 연결 칸 양쪽에 픽셀이 있는 날 3일, 그래픽2 `0e29c85fa` 그림 매핑 적용 시 10일이다. 픽셀 존재는 그림 승인과 다르다. 후속 `afe608b83`의 R41 글자 조작부 미리보기는 이 낱말 매핑을 바꾸지 않았다. `apps/web/public/kids/media/letter-island/words-04.webp` (3,1) 반지와 `phonics-island/words-03.webp` (3,0) 노래하다를 원본 4×4 기준으로 확인했다. sing·hike에 사람 얼굴이 있고 sing 단독 그림도 사람이다. M10에 맞는 동물의 노래·등산 그림을 기존 얼굴 보정 대상과 합쳐 A가 조율한다. name은 맥락 그림 확인 전 제외한다. B의 연습 소품으로 승인 그림을 대신하지 않는다.
- A 경로에서 두 WAV가 모두 있는 날 0일. 표의 누락 15개는 `apps/web/public/kids/media/phonics-island/words/<word>.wav`다. §31과 동일 요청이다. ring은 `letter-island/words/ring.wav` SHA-256 `eff9d26ec262cce01cdfb9ca70f26298f0563d324b9d10a1fbc1faa578807234`. main의 `voice-g1/word/<word>.wav`에서 shop, sing, try, name, same, fine, line, cook 8개의 색인 해시와 WAV 구조가 일치했다. sing은 `aab91b643eb0da97a2be5a89ef8bf0d058e19c033fb885b0720c86985b90df9b`. 수업 경로 연결·R14·권리 확인 전 대체 사용 금지. 새 합성·업로드·DB·Storage 쓰기 0건.
- A·앱은 원래 칸과 배포 칸, 정확한 뜻, 이미지와 음원 경로·SHA, 판본·수업 역할, R41 및 권리 판정을 각 낱말에 결속한다. `scope.mjs`의 eligible은 이 조건을 검사하는 B 시험용이다. 앱 승인·공개 스위치가 아니다.

### 재현과 남은 확인

B 루트에서 아래 순서로 실행한다. audit은 인접 A의 HEAD·그래픽2 고정 커밋과 main의 대체 색인·파일을 읽는다. 산출물은 `output/play-world-b/blend/`의 audit.json(칸·SHA·음원·앞뒤 역할), cells.png(20낱말), meaning.html과 크기별 PNG다. 산출물은 커밋하지 않는다.

~~~powershell
node scripts/play-world-b/blend/audit.mjs
node --test scripts/play-world-b/blend/blend.test.mjs
node node_modules/typescript/bin/tsc -p scripts/play-world-b/blend --pretty false
node scripts/play-world-b/blend/check.mjs
node scripts/design/ai-slop-scan.mjs scripts/play-world-b/blend/display.css scripts/play-world-b/blend/display.tsx
~~~

- Node 8/8, 범위 tsc, ESLint 기본 오류 5규칙, 두 화면 파일 스타일 검사, git diff --check 통과. 다른 뜻·칸, 중복 결속, 손상·빈 그림, 음원 실패·시간 초과·중단 뒤 늦은 완료, 잘못된 수업 상태, 힌트·재시도와 M6 집계 조건을 시험했다. 음원 종료 신호와 인수 자료는 모의 입력이다.
- R16 뜻 확인 두 보기 첫 응답 12,000판, 씨앗 2801. 왼쪽 5,882, 무작위 5,997, 교대 6,000, 직전 정답 위치 6,041, 금색 반지 5,922, 조립 결과 복사 6,012, 글자 수 5,882. 우연 50%에서 최대 0.99%p 이내. 음성 모드 목표만 뒤집어도 응답 전 표시 상태가 같다. A 실기계 결과는 미검증이다.
- Chrome 1180×820 일반과 1024×768 줄인 동작에서 탭·표지에 끌기·밖에 놓기·Enter·힌트·Book/홈 모의 종료·재진입 확인. 시험 HTML SHA-256 `cb358238b51f3c61a4d9d9e546506e44ac92fe06588cc956e44059534efd5a8f`. sing 화면은 각각 `693029c27164bffbf249bb69ed5c5588939de2bea26c1e24ebc91e74ccd91a4c`, `06089d9e9f1173e8f28297257335004b0bb85633748571f4b499e77d607f64f6`다. 움직이는 순간에 따라 달라진다.
- 그래픽2 `art-src/game/quality-r41/QUALITY_FLOOR.md`와 보관 참조 PNG `e38ca7b02525f45167223588ce6fc14c8cf2a81df9785953b5589dc20a0522c5` 대조. 기존 나무 무대·앞잎·관절 다람쥐에 금속 반지·눌리는 받침·마이크·팔과 고개 반응을 조합했다. 독립 그래픽 판정 전 NEW_FLOOR_PENDING. 실제 아이·기기, 실제 소리 재생과 실패 복귀, M5 미확인. M6는 같은 자료로 300초씩 전경 재생한 완청 낱말·문장과 재청취를 구분해야 하며 **미측정**이다. 앱·main 미통합, push 없음.

## §34 답 · §39 연결 — 2026-12-27

**앱 인수용 모듈** `3d50b4ab4fbb2ac35606910a9596b92d7e525817` 한 커밋. `apps/web/src/components/kids/papercut/motion/blend-b/` 8파일만 들어 있다. **제작·검증 도구** `249770ef352864517d152311c2f4f3b236f2c55b`는 두 번째 커밋으로 분리했다. 기존 B 2bbdfb5be·6158b31fd를 유지하며 옛 읽기 시연도 같은 동작 부품을 쓴다. 문장 기차·구슬·A의 놀이 5·day·PlayCourseView 및 공용 파일 변경 없음.

**판정** 모듈 격리 시험 완료, 실제 공개 0일. 앱 922441f61과 B 모듈이 쓰는 PixiStage·core·rig·hold 및 배경·앞잎·다람쥐 원화 3개의 Git 차이 없음. 앱과 main에는 B 모듈 미포함. A 30139ece4에 완료 신호가 아직 커밋되지 않았다. §39에 적힌 훅 종료 66은 A의 기록이다. B 두 커밋의 정상 훅 성공과 구분한다. 인수 전 A 작업본의 타입·시점 대조만 했고 다른 세션 파일을 가져오지 않았다.

### 앱과 A가 사용할 입력·출력

- `blend-b/SoundMeaning.tsx`의 `meaningConnection({course,revision,activity,pendingAssessment})` 결과를 A의 CourseGameOffer.connection에 쓴다. course는 아래 두 날의 전체 ID, revision은 문자열 1, activity는 course 뒤에 -activity-1 또는 -activity-2를 붙인다. 선행 학습·하루 연출 한도·이미 봄·선택 및 책 복귀는 A와 앱이 관리한다. 허용표가 비었거나 다른 날·활동·판본·독립 확인이 남았으면 undefined다. 정적 승인 목록은 `release.ts`의 빈 배열이다. URL이나 런타임 플래그로 열 수 없다.
- A의 onAttempt에서 최초 응답을 기록한다. 고른 조각 동작과 그 낱말 재생 종료 뒤에만 새 장면을 한 번 마운트한다. `SoundMeaning({course,event,onExit})`은 §39 MillCompletion의 selectedWord·selectedClip·selectedClipEnded, ask와 picked, replays·firstTry·hinted·heardFull, completed 및 시범·중단·평가 상태를 검증한다. 오답이면 아이가 만든 결과를 끝까지 보여 주고 retry-mill로 같은 물음에 복귀한다. 정답이면 그 결과 동작이 끝난 뒤 목표와 좌우를 각각 새로 뽑는다. done·skip·unavailable은 종료해 책·홈 경로를 돌려준다. 인수 시 A의 기계에서 실제 콜백 한 번과 복귀를 확인해야 한다.
- 영어 낱말을 보여 주는 시점은 결과 동작이다. 뜻 확인에서는 글자를 감추고 낱말 듣기 버튼을 누른다. 해시가 맞는 파일만 재생한다. 재생 중에는 조작과 캐릭터 동작을 멈춘다. 전체 구간 종료 전·음소거·음량 0·구간 건너뛰기·숨김·재생 중단·오류·8.5초 시간 초과는 청취 성공으로 남지 않는다. 단말 스피커나 실제 청각 지각은 측정하지 않는다. 선택 이후에만 onResponse가 첫 응답·이전 도움·직접 힌트·재청취·낱말·선택·정오를 연습으로 반환한다. 힌트는 오답 두 번 이후 요청할 때만 제공한다. 독립 채점·별·진도·숙달·DB 기록 없음.

### 150일과 적용 후보 11일

150일 일치, 교체 활동 30개, 후보 11개. 앱 커밋의 판본과 해당 활동도 11개 모두 일치했다. §39의 8일은 묵음 e 3일을 뺀 구조상 후보 수다. A 커밋에서 양쪽 그림 칸이 찬 날 3일, A 작업본 7일은 A 보고치, 그래픽2 판에서 10일이다. A와 앱의 코스 경로에서 두 음원을 갖춘 날 0일이다. 아래 모든 행은 보류이며 §28의 선행 노출과 뜻 대조를 적용한다. 칸 차이는 그래픽2 표시표와 A·앱 커밋 사이의 차이다.

|수업 · 일/활동|출제 단계·동작 조건|칸 차이·추가 보류|수업 음원 누락|
|---|---|---|---|
|i3-l11-u4 3/1|ring/sing 첫 대비. 원뜻과 완성어를 듣고 r·i·ng에서 첫소리만 교체|sing 사람 얼굴. 새 뜻 모듈 준비|sing|
|i3-l11-u6 4/2|같은 대비 복습. 선행 노출 16활동, 답 복사 없이 새 목표|같은 그림 문제. 두 날 모두 독립 해독 산입 금지|sing|
|i3-l11-u1 3/1|ship/shop 가운데 모음, sh 보존|shop|ship, shop|
|i3-l12-u1 3/1|pick/sick 행동과 상태, ck 보존|둘 다|pick, sick|
|i3-l12-u3 3/1|try/dry 자음군, 시도와 마른 상태 대조|둘 다|try, dry|
|i3-l13-u1 3/1|name/same a_e 연결 필요|둘 다, 명명 맥락 없음|name, same|
|i3-l13-u4 3/1|bike/hike i_e 연결 필요|hike 사람 얼굴|hike|
|i3-l13-u5 3/1|fine/line i_e 연결 필요|둘 다|fine, line|
|i3-l14-u1 3/1|tail/fail ai 유지, 실패 결과 맥락|fail|fail|
|i3-l14-u4 3/1|book/cook oo 유지, 요리 행동|cook|cook|
|i3-l15-u1 3/1|park/dark ar 유지, 녹음 방언 확인|dark|dark|

수업 자체의 k/s 선택과 기계의 r/s 대비를 분리했다. u4에서 sing은 교체 전 4활동에 등장한다. u6의 재노출도 실제 학습자의 숙달 근거가 아니다. 첫 노출과 복습의 기록은 course로 구분한다. 나머지 9일은 별도 의미 동작과 자료 검증 없이 이 두 소품을 재사용하지 않는다.

### 실제 자료 인수와 재현

- 기존 `node scripts/play-world-b/blend/audit.mjs`는 A 30139ece4와 그래픽2 0e29c85fa 기준을 재현한다. main 대체 음원 색인은 참고용이다. `node scripts/play-world-b/blend/intake.mjs`는 A 30139ece4, 그래픽2 44d75ee6d, 어드민 44261b194, 앱 922441f61의 전체 SHA를 고정한 별도 검사다. `output/play-world-b/blend/intake.json`에 근거와 수업별 제외 사유, 공개 가능한 최소 필드 accepted를 분리한다. 자동 게시하지 않는다.
- 실제 납품 시 담당자가 제공한 커밋으로 pins를 갱신한다. `scripts/play/reviews/blend/` 아래 word.picture.json·word/sol.json·word/terra.json·word.voice.json·courseId.course.json·courseId.stage.json은 **B 검사기가 제안하는 입력 형태**다. 타 세션의 최종 납품 경로는 미확정이다. 다른 정본 형식으로 오면 해당 원본과 직접 대조하도록 판독부를 맞춘다. 타 세션에 새 승인 문서나 중복 제작을 요구하지 않는다. 임의 true·커밋 문자열·시트 단위 판정·다른 칸·한 명의 판정만으로는 열리지 않는다.
- Git에서 실제 경로의 바이트를 읽고 원래 칸·표시 칸·시트 SHA·칸 내부 RGBA SHA·정확한 뜻·개별 판정·권리·R14·앱과 A의 WAV·기계 및 장면 파일을 확인한다. 스크립트 폴더의 코스가 조회 범위에서 빠지는 문제를 고치고 회귀 시험에 넣었다. 수업표·코드·그림·음원이 닫힌 뒤 앱 인수 커밋과 accepted를 대조하고 정적 허용표만 수용한다. 내부 판정 자료는 브라우저로 전달하지 않는다.
- 그래픽2 §36 연계. 현 sing 칸 SHA `ff05c2c5166d89e5edae565019dcf4b6a733d8a7c2c3786707f131f1cadd8192`. 동물 노래 장면이 말하기와 구별되는지 확인한다. 기존 관절 다람쥐와 마이크를 분리해 양발 사이를 기준점으로 삼고 머리·시선·양팔·입·꼬리를 움직인다. 마이크는 바닥에 남은 받침 위에서 기울고 반지는 착지와 방석 눌림·접지 그림자를 맞췄다. 줄인 동작은 이동·회전 없이 결과 자세를 유지한다. 승인 그림 대체 사용이나 신규 원화 요청 없음. R41 독립 두 판정 전 NEW_FLOOR_PENDING.

### 시험 결과

- `node --test scripts/play-world-b/blend/*.test.mjs` 12/12(기존 8개 포함). `node node_modules/vitest/vitest.mjs run --root apps/web src/components/kids/papercut/motion/blend-b` 18/18. `node node_modules/typescript/bin/tsc -p scripts/play-world-b/blend --pretty false`, 범위 ESLint·스타일 검사·diff 검사 통과.
- 새 모듈 R16 시드 34, 2택 첫 응답 12,000판. 왼쪽 5,976, 직전 정답 자리 5,946, 반지 고정 6,026, 조립 결과 복사 6,078, 교대 6,056, 무작위 6,069. 우연 50%와 최대 0.65%p 차이. 이 전략들이 유리하지 않았다는 결과이며 아이의 뜻 이해·전이·장기 학습 효과는 미검증이다.
- `node scripts/play-world-b/blend/app-check.mjs`로 실제 B 컴포넌트를 격리해 Chrome 1180×820 일반과 1024×768 줄인 동작에서 확인했다. 배포용 빈 목록과 평가 보류는 자료 요청 0건이다. 정상·오답 복귀·다시 듣기·첫 응답·직접 힌트·탭·끌기·Enter·취소·재진입·음원 실패는 A 신호와 종료 재생기를 모의했다. 음소거·무음 PCM·해시 변경·중단은 자동 시험에서 별도 확인했다. `node scripts/play-world-b/blend/check.mjs`의 읽기 전용 회귀도 통과했다.
- M6 `measure.mjs`는 동일한 수업·판·활동·조건·300초의 듣고 고르기와 놀이를 비교하고 온전한 낱말·재청취·중단·발화·무음을 구분한다. 모의 집계만 시험했다. 실제 녹음과 A 커밋 연결 전 M6 미측정. 실제 수업 진입·거절·책과 홈 복귀, M5, 실기기·아이, 앱 수용·main 통합 미확인. DB·Storage 쓰기·push 없음.

격리 시험 화면은 B의 `output/play-world-b/blend/`에 보관한다. 시험용 번들 SHA-256 `7a4d00a44364aadb11922d931fa339b2487940950b3a132904d25c993f3a918e`. 아래 값은 해당 실행에서 찍은 장면에 한정한다. 다음 실행의 좌우와 촬영 시점은 달라질 수 있다.

|화면|SHA-256|
|---|---|
|app-1024-choose.png|de29950692e2afa812aa38e08e3c027fb6eb3c878b1ccd91c1298c969730a2fb|
|app-1024-result.png|9ef8750384423b3effa21c217a069e73e684b009f9f77174e34a2821cf906424|
|app-1024-ring.png|fc796589a036f0bfbe215c4f12ea29ece66a1b2030a039986e117957c34a39e2|
|app-1180-choose.png|54bc6e13dd937baabebe1f15cbee02162b99502a104965b7c04004bd233b7df6|
|app-1180-result.png|57498b75cf6cfa277b8bbe8c29c3552b5686ab202ecd1800704c1f5901d17dc9|
|app-1180-ring.png|5f6c4fa6543211462e48338b7f60129aaa235d7aa937b1008b3f2fc2d08d59c1|

## 공동 게시판 §40·41 답 — 소리 잇기 인수 범위

### 앱·A 전달

- 기존 3d50b4ab4 → 249770ef3 → 1498347b3 유지. 앱은 apps/web/src/components/kids/papercut/motion/blend-b/ 변경 1eeda1f9e를 그 위에 수용할 수 있다. scripts/play-world-b/blend/ 검사·미리보기 de54713f5는 별도다. 승인표는 빈 상태이며 실제 허용 0일이다.
- A 30139ece4에서 blend/와 day/course-game.ts는 미추적이다. 앱 922441f61과 로컬 main 트리에 blend-b가 없고 1eeda1f9e 포함 가지는 feat/play-world-b뿐이다. §40의 발행판은 섬 1만 포함한다. A·앱의 수용 커밋, 섬 3 실행 출처·판이 확정돼야 실제 진입과 복귀를 검사할 수 있다. B는 타 작업본·main·DB·Storage를 변경하지 않았다.
- 판 1 i3-l11-u4-day-3 활동 1과 i3-l11-u6-day-4 활동 2. 앞선 자료 등장 수 ring/sing 각각 0/4와 1/16이며 보기 포함 수여서 학습 이력으로 쓰지 않는다. 본 수업 k/s와 놀이 r/s를 구별한다. 앱에서 최초·복습, 선행 학습, 평가 대기, 예산을 구별한 뒤 A CourseGameOffer.connection에 B meaningConnection을 제공한다. A에서 선택한 말의 실제 재생 종료 후 한 번만 호출한다.
- 오답도 고른 뜻대로 반지를 들어 올리거나 노래하고 retry-mill로 원래 질문을 다시 받는다. 정답은 새 듣기와 양쪽 위치를 독립 추첨한다. done·skip·unavailable은 부모가 책으로 복귀시킨다. 미승인 시 요청 0. 이 반환값까지 B 격리 시험이며 실제 책 복귀는 미확인이다.

### 자료 전수 대조

- node scripts/play-world-b/blend/intake.mjs → output/play-world-b/blend/intake.json. 과거 audit 고정판 유지. 그래픽2 d4be395a2 이후 0d4611f9e, A·앱 위 판, 어드민 44261b194. 생성 150일, 낱말 변경 30일, 후보 11일 모두 앱 수업과 일치. 양쪽 표시 그림 A 3일, 그래픽2 10일(name 보류), 수업 경로 WAV 양쪽 보유 0일.
- scripts/play/reviews/blend/{sing,hike}.picture.json의 sheetSha256을 원본 주소·칸·낱말·뜻·표시 파일과 결합했다. 원본과 표시 바이트, RGBA, sol·terra 검사를 통과한 칸은 sing 5e2b5722236c2926029e214a425d33d2b7249b0ff55733e03ce5c30d9912facd, hike 3808b6e6fc554d49a41494afda10ed781a3a29ebd86e07df9f942de15a5f2e18. 누락·충돌은 거부한다. ring 기존 4×4 (3,1) 칸 33820818acbceb3628af9cba824b254ebf4420e1a6caecd971d0afa221f84384는 별도 검토 증빙이 없다. 그래픽2 후속 ring 수용 커밋에서 원본과 두 판정을 재결합해야 한다.
- node scripts/play-world-b/blend/r48.mjs → art-src/game/quality-r48/cells.json 82건 중 표시 가능 75건 일치(R48 21건 포함), know rich believe fool poor late name 7건 보류. 생성 수업 150개와 평가 30개에서 참조 1,170곳 불일치 0.
- A·앱 /kids/media/letter-island/words/ring.wav SHA256 eff9d26ec262cce01cdfb9ca70f26298f0563d324b9d10a1fbc1faa578807234. /kids/media/phonics-island/words/sing.wav 없음. /kids/media/voice-g1/word/sing.wav aab91b643eb0da97a2be5a89ef8bf0d058e19c033fb885b0720c86985b90df9b를 임의 대체하지 않았다. §44에서 실제 경로·권리·검토 SHA 일치가 필요하다. M6는 같은 수업·환경에서 기존 듣고 고르기와 놀이 각각 전경 300초의 실제 완청 로그가 없어 미측정이다. measure.mjs는 검증된 경로와 SHA를 확인하고 재청취·중단·무음을 구분한다.

### 추가 판 1 후보와 동작

모두 i3-아래단원-day-3 활동 1. 앞선 등장 수는 숙달 근거가 아니다. sh·ck·ai·oo·ar를 보존하고 ship/shop만 가운데 i/o, 나머지는 첫소리 교체다. ar 발음 확인 전 보류. 끝 e의 name/same, bike/hike, fine/line은 분리 표기 근거가 없어 제외했다.

|단원|쌍|앞선 등장|행동|수업 WAV 누락|무음 전략별 적중 수|
|---|---|---|---|---|---|
|l11-u1|ship/shop|3/6|파도 위 배와 가게 셔터·종|둘 다|6076/6057/6014/5884/5982/5975|
|l12-u1|pick/sick|14/13|과일 따기와 이불·체온계|둘 다|6015/5986/5960/6003/5941/5998|
|l12-u3|try/dry|4/3|깃발에 도전하는 점프와 빨래 말리기|둘 다|6058/6025/6097/6009/5956/6044|
|l14-u1|tail/fail|0/4|여우 꼬리와 빗나간 공|fail|5979/6009/5966/5899/6017/6011|
|l14-u4|book/cook|0/4|접힌 책장과 배, 국자를 쥐고 젓기|cook|5898/5973/6055/5966/6042/6062|
|l15-u1|park/dark|0/5|공원 그네와 소등 뒤 달빛|dark|6069/6011/5913/5936/5981/6088|

- 각 12,000판에서 왼쪽 고정·직전 정답 위치·출발 그림·조립 위치 복사·교대·무작위 순. 50%와 최대 차이 0.97%p. 개별 우연 정답과 실제 학습 효과는 별개다. 최초 응답과 도움·재청취를 구분한다.
- B 제작 Kitchen·Workshop·kitchen-motion에서 관절·손잡이·국자·냄비와 책장 곡률을 분리해 재사용한다. 그래픽2 요청은 ring 원본 판정과 위 여섯 쌍의 뜻별 그림·동작 대조, 특히 try/fail의 의도와 결과 구별, 손 접촉·앞뒤 가림과 R41 재질 검수다. A 조율 전 실제 승인으로 간주하지 않는다.
- node scripts/play-world-b/blend/preview.mjs로 재생성하는 output/play-world-b/blend/workshop.html은 무음 동작 확인용이다. SHA256 DF4ADE8F3BF6510AFFA38BAEBB59E217CC1A64D0864F7AF38A402A632D2D6603.
- scripts/play-world-b/blend에서 intake.test.mjs 5건, pairs.test.mjs 10건 통과(판·칸·뜻·판정 누락·파일 교체 거부, 궤적·손잡이 검사 포함). 앱 blend-b Vitest 18건 통과. 범위 tsc·ESLint·ai-slop-scan·git diff --check 통과.
- node scripts/play-world-b/blend/app-check.mjs 및 --additional로 1180×820, 1024×768 움직임 줄이기 포함 확인. ring/sing·book/cook에서 선택·끌기·키보드·오답·도움·재청취·중단·닫기·실패·늦은 응답을 검사하고 나머지 다섯 쌍에서 결과와 종료를 확인했다. output/play-world-b/blend/app-<폭>-pair-<낱말>.png 24장. 모의 신호·재생이며 실기기·실녹음·독립 품질 판정은 미확인이다.

## 공동 게시판 §47·49 답 — 수업 선행 근거와 실제 재생 관찰

### 앱 수용 순서와 남은 차이

- d61d045e5까지 유지. 앱은 §41의 선행 커밋 위에 a54894325 → 9419dd62d 순으로 apps/web/src/components/kids/papercut/motion/blend-b/를 수용한다. 시험 도구는 907ef51ed. 승인표 release.ts는 빈 상태다.
- 그래픽2 R48 0d4611f9e, R55 e1c6ab9d1을 별도 고정값으로 보존하고 7133a3f89의 반지 검토를 포함한 R56 c36feab0a로 검사했다. 817d70d8a까지 추가 변경에 해당 소리 잇기 자료 차이 없음. scripts/play-world-b/blend/intake.mjs에서 A 30139ece4 원본 수업·활동·원래 그림과 모듈, 그래픽2 판정, 어드민 44261b194 음원 검토, 앱 922441f61 실제 수업·코드·표시표·픽셀·재생 주소와 바이트를 구별한다. A에 그래픽 가지 병합을 요구하지 않는다. 수업과 모듈 출처를 보존하며 앱 표시와 재생 근거가 빠지면 거절한다.
- node scripts/play-world-b/blend/intake.mjs 결과 150일 일치, 변경 30일, 후보 11일, 그래픽 양쪽 10일, 수업 WAV 양쪽 0일, 허용 0일. output/play-world-b/blend/intake.json의 expectedStage는 B 9419dd62d 기준 17개, stageFiles는 앱 실물이다. 공통 의존 파일 8개 일치, B 구현 9개 미수용. stageDifferences로 확인 가능하다. 승인표는 별도 관리한다. A의 blend/와 day/course-game.ts는 미추적이며 앱·main에 B 모듈은 아직 없다.
- ring 원칸은 §41과 같고 최종 /kids/media/phonics-island/reviewed-r50/ring.webp SHA256 052cbda3a96e45837ba5fc3640a402b79494982ddcee857d5c99d73013bfc6a1, RGBA d333fd39c9abf7f6e2fff6e626ef65948c14f099d3c4483cb74766da6a257583. 두 수업의 ring·sing 모두 개별 의미·두 판정·칸 통과. 앱의 실제 표시표와 두 파일, A 수업·단계 승인, R14·권리와 sing 수업 음원은 미수용이다.

### 판 1 수업과 이력

- ring은 i2-l07-u4-day-3-activity-4 낱말 빙고의 sequence, i2-l07-u6-day-2-activity-3 그림 맞추기의 sequence, i2-l07-u6-day-3-activity-5 따라 말하기의 target에서 반지다. 앱 sense-fix.manifest.json(8a3beaac…eb23)과 섬 3 묶음의 세 활동 전체가 동일했다. sing은 i3-l11-u4-day-1-activity-1 그림 카드에서 직접 배운다. i3-l11-u6-day-1 첫 활동의 보기만으로는 인정하지 않는다.
- 앱이 선택한 판에서 해당 수업 전에 실제로 완료한 직접 활동만 meaningConnection의 completedBefore에 {activity, revision:'1'} 배열로 준다. 이번 구현은 위 ring 세 활동 중 하나 이상과 sing 그림 카드를 요구한다. 이력 없음·판 불일치·평가 대기는 제안을 생략한다. 앱은 배정·예산·미완료·저장 실패를 계속 확인한다. 실제 아이 완료 자료는 확인되지 않았다.
- i3-l11-u4-day-3 활동 1은 첫 소리 교체, i3-l11-u6-day-4 활동 2는 이후 복습이다. 본 수업 k/s와 놀이 r/s 및 각 이력을 구별한다. 끝 e 세 쌍과 ar은 계속 보류한다.

### M6와 동작 시험

- node scripts/play-world-b/blend/app-check.mjs --recording으로 A·앱 양쪽 실제 /kids/media/letter-island/words/ring.wav(§41 SHA) 일치 후 Chrome에서 B의 실제 listen을 실행했다. 완청 2회, 재생 중 중단 1회, 해시 불일치 시 재생 전 거부 1회. 미디어 요소 진단이며 실제 아이 청취가 아니다. /kids/media/phonics-island/words/sing.wav와 대응 swap이 없어 voice-g1/word/sing.wav를 대신 쓰지 않았다.
- Meaning의 선택 속성 onPlayback과 onPresentation은 performance.now() 기준이다. 앱에서 같은 창 시작값을 빼고 A의 질문·선택 재생과 B의 결과를 중복 없이 합친다. measure.mjs의 compareWindow는 같은 수업·활동·판, condition의 device·material·responseMs 일치, 전경 300000ms와 실제 검증된 음원별 src·sha256이 필요하다. events는 완청·재청취·중단·실패를 구분하며 presentation은 겹친 구간을 합산한다. 초기 대기·재생·무음·연출 시간을 따로 낸다. 두 실제 경로의 완청 기록이 없어 M6는 미측정이다.
- --stage에서 1180×820과 1024×768 움직임 줄이기, 수업별 모의 완료 신호와 모의 음원으로 이력 누락·미승인·평가 대기 시 요청 0, 시범 거절, 오답 동작 후 retry-mill, 실패·Esc·지연 응답, 첫 반응·두 오답·도움·끌기·키보드·종료, 재생 4회와 연출 4구간 분리 확인. 실제 A·앱 진입과 책 복귀는 미확인이다.
- 반지 승강축·방석 접촉 여덟 시점, 다람쥐 입·눈·양팔·꼬리의 엇갈린 반응, try의 도약 준비와 손 뻗기, fail의 발사대·골대 충돌·바닥 반동을 구현했다. 발사대와 멈춘 공의 겹침을 고치고 궤적 1,001점과 정지 화면을 확인했다. 그래픽2 검토 요청은 §41 여섯 쌍과 output/play-world-b/blend/app-{1180,1024}-{ring,result,pair-try,pair-fail}.png 및 workshop.html이다. 독립 R41 판정과 아이의 의미 구별은 미확인이다.
- intake.test.mjs 7건, pairs.test.mjs 새 궤적 1건, Vitest 이력·오디오 범위 11건 통과. 범위 tsc, 앱·도구 ESLint, ai-slop-scan, diff --check 통과. B의 DB 변경 0행, Storage 변경 0객체. 앱 인수·main 통합·실기기 확인 대기.

### §47·49 후속 — 전경 기록과 놀이 6 응용

- 54cbde93c 유지. 게시판 최신 §53까지 확인. A 30139ece4의 blend·rail은 미추적, 그래픽2 817d70d8a, 어드민 44261b194 위 §52 준비 자료, 앱 922441f61 위 작업본을 확인했다. A·앱에 새 인수 커밋이 없고 앱에 blend-b 수용 흔적이 없다. 그래픽2 R56의 직전 대조는 재사용했다. 공장 B의 승인 목록·발행판·실제 진도 변경 0. DB 0행, Storage 0객체, main·원격 변경 없음.
- 08f2717be — scripts/play-world-b/blend/capture.mjs의 captureWindow에 실제 화면 document, 검증된 수업 목록, 해당 course·activity·revision, meaning 또는 listen-pick, 동일 device·material·responseMs를 준다. 첫 질문 전에 시작하고 A·B 및 기존 듣고 고르기에서 각각 실제 재생·연출의 절대 시각을 onPlayback·onPresentation으로 한 번씩 넘긴다. 300초를 걸친 재생 종료 뒤 finish로 닫고 중간 이탈은 cancel한다. B의 두 관찰 함수만으로 하루 수업 전체를 셀 수 없다. 개인정보·영구 저장 없음.
- node scripts/play-world-b/blend/verify-window.mjs [수업ID 놀이기록.json 기존기록.json]은 먼저 고정판 인수를 재확인한다. 인자 없이 두 수업을 검사한 결과 i3-l11-u4-day-3 활동 1과 i3-l11-u6-day-4 활동 2 모두 unmeasured(종료 2). 앱 표시표·그림·B 동작·A 기계 미수용, 수업·단계 검토, ring·sing 검토 및 sing 실제 경로 WAV 누락이다. 승인 전에는 입력 기록도 읽지 않는다. capture.test.mjs 3건은 가상 시계로 경계·중단·검증 거부를 확인한 결과다. 실측 M6, 실제 책·홈 복귀는 여전히 미확인이다.
- 64b42f292 — 설계 §7 놀이 6 후속 태엽새 공방. A 철길 조작을 마친 뒤 다른 기계에서도 배운 말의 뜻을 구별하는지 보는 독립 읽기 연습이다. 수업 추가·기존 놀이 복제·실제 노출 없음. 앱 판 1의 push(밀다) i3-l11-u1-day-1 활동 1 그림 카드, stop(멈추다) i3-l12-u4-day-2 활동 4 빈 글자, turn(돌다) i3-l15-u3-day-1 활동 1 그림 카드를 대조했다. 섬 3의 27단원 i3-l15-u3-day-5를 마친 뒤의 후보이며 학습자 이력과 stop 의미 선행 근거는 A에서 별도 확인해야 한다. /kids/media/phonics-island/words/{push,stop,turn}.wav 세 경로 모두 앱 고정판에 파일·swap 없음. 무음이며 heardFull은 항상 false다.
- 세 태엽새가 같은 모습으로 출발한다. 완충대가 닿은 뒤에만 상자가 밀리고, 제동 손잡이와 브레이크가 내려오면 상자 앞에서 바퀴가 멈춘다. turn에서는 머리·날개·꼬리 방향이 바뀌고 반대로 이동한다. 결과 동작은 1초, 움직임 줄이기는 정지 결과만 표시. 보기 선택·재관찰·두 오답 뒤 도움·새 위치 재시도·닫기와 재진입을 제공한다. 임의 효과음·외부 자산은 사용하지 않았다.
- node scripts/play-world-b/verbs/build.mjs → output/play-world-b/verbs/birds.html (SHA256 497ce1109f881bcd0be591316df279da4159a8050032d6f60d9aa51bd7998739). motion.test.mjs 3건 통과. 세 선택지 첫 출제 30,000회 중 왼쪽 고정·직전 위치·직전 동작·push 고정·순환·무작위 10076/9920/10014/10157/9981/10098. 1,001점에서 바퀴 구름·접촉·정지 여유를 확인했다. check.mjs Chrome 모의 1180×820·1024×768에서 터치·끌기·키보드·도움·종료·재진입 통과. 외부 요청·페이지 오류 0. JS ESLint와 CSS 스타일 검사 통과. 그래픽2와 A 검토 대상은 같은 폴더 1180-rest.png·1024-help.png의 멈춤과 밀기 구별이다. R41 독립 판정·실기기·실제 학습 효과·M5/M6 확인 전 확대하지 않는다.

## Claude 인수인계 · 2026-12-27 · 작업 기준 62c743642

**첫 작업은 섬 3 ring/sing 두 수업의 실제 진입·복귀와 M6 재개 가능 여부 확인이다.** 구현과 검증 이력은 위 §47·49 및 후속에 있다. 62c743642까지 B 작업은 커밋됐고 실제 앱과 main에는 아직 B 모듈이 없다.

### 시작 위치와 경계

- D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-world-b, feat/play-world-b를 그대로 사용한다. 먼저 ../../main/agents/config/dev-mode.json의 development_policy와 이곳 AGENTS.md, docs/vocaflow-2.0/PLAY_WORLD_B.md 전체 및 그 문서가 지정한 정본을 읽는다. PLAY_WORLD_B.md와 output/play-world-b/는 이 워크트리에만 있는 미추적 자료이므로 보존한다.
- ../Vocaflow-play-world/docs/vocaflow-2.0/PLAY_CROSS_SESSION_BOARD.md에서 §39·47·49와 새 지시를 읽고 PLAY_WORLD_PROGRESS.md와 대조한다. 인계 시점 끝은 §53이다. B 답은 이 파일에만 쓴다. 작업 전 git status -sb, git diff --cached --stat, node agents/scripts/lock.mjs status로 확인한다. 자기 잠금만 사용하고 Playwright는 D:/workspace/.play-browser.lock 규칙을 지킨다.
- A가 공통 기계와 수업 연결을, 앱이 실제 배정·저장·복귀와 main 통합을 담당한다. 그래픽2는 그림 판정, 어드민은 음원·권리 담당이다. 타 세션 미커밋 파일을 복사하지 않는다. 훅 우회, B의 main·타 워크트리·DB·Storage 쓰기, push, 외부 자산과 3D 재개는 하지 않는다.

### 재개 순서

1. 네 담당 가지의 HEAD와 인수 파일부터 비교한다. 인계 때 A 30139ece4의 motion/blend/와 day/course-game.ts는 미추적이었다. 앱 922441f61에 blend-b가 없고 어드민 44261b194의 실제 sing 경로 공급은 미해결이다. 그래픽2 b190e88de까지 확인했다. 817d70d8a 이후 소리 잇기 관련 경로 차이는 없었다. 무관한 커밋만으로 고정판을 바꾸지 않는다.
2. B의 apps/web/src/components/kids/papercut/motion/blend-b/ 구현 순서는 3d50b4ab4 → 1eeda1f9e → a54894325 → 9419dd62d다. 승인표 release.ts는 비어 있다. 앱은 비활성 모듈부터 수용 가능하다. scripts/play-world-b/blend/intake.mjs에서 소유자별 수용 SHA와 stageCommit을 구분한다. 새 증빙이 생기면 과거 고정판을 보존하고 node scripts/play-world-b/blend/intake.mjs로 실제 차이를 확인한다. 결과는 output/play-world-b/blend/intake.json의 stageDifferences, rows[].reasons, accepted에서 본다. 임시 PASS나 대체 음원으로 열지 않는다.
3. 판 1 i3-l11-u4-day-3 활동 1과 i3-l11-u6-day-4 활동 2가 최우선이다. 위 §49의 completedBefore, 평가 대기, 최초·복습, k/s와 r/s 구분을 유지한다. 그림 두 낱말의 개별 검토는 완료됐다. 앱의 실제 표시·재생과 R14·권리, 수업·단계 승인은 남았다. /kids/media/phonics-island/words/sing.wav가 실제 수업 경로다. ring 단독 Chrome 재생은 이미 확인했다.
4. 수용 뒤 실제 수업에서 오답 → 선택한 뜻 동작 한 번 → retry-mill, 정답 → 새 듣기와 위치, 거절·실패·중단 → 책·홈 복귀 및 재진입을 확인한다. 미수용 시 요청 0과 평가·진도·별 불변을 확인한다. 모의 시험은 app-check.mjs --stage, ring 단독 진단은 --recording이다. 기존 같은 조건의 검사는 반복하지 않는다.
5. 08f2717be의 capture.mjs를 A·B와 기존 듣고 고르기의 실제 재생 및 연출 관찰에 연결한다. 같은 조건에서 각 300초를 수집한 뒤 node scripts/play-world-b/blend/verify-window.mjs <수업ID> <놀이기록.json> <기존기록.json>으로 확인한다. 종료 0은 충족, 1은 미달, 2는 미측정이다. 현재 두 수업 모두 2이며 실제 완청량과 학습 효과를 주장할 수 없다.

### 자료 대기 중 이어갈 일

- 놀이 6 후속 태엽새 공방은 64b42f292의 독립 읽기 개발판이다. node scripts/play-world-b/verbs/build.mjs로 output/play-world-b/verbs/birds.html을 생성한다. 다음 검토는 움직임 줄이기에서 stop과 push가 구별되는지, 실제 수업에서 stop 의미를 선행 학습했는지다. 세 WAV 미수용으로 듣기 실적은 0이다. A의 철길 놀이를 재제작하지 않는다.
- 놀이 5 여섯 쌍은 output/play-world-b/blend/workshop.html에서 비교한다. 특히 try와 fail의 의미 구별 및 접촉·가림에 대한 독립 검토가 남았다. 묵음 e 세 쌍과 ar 보류 유지. 놀이 10·11은 위 §24의 읽기 개발판과 출제 검증을 유지한다. 그래픽 R41 독립 판정, 실기기·실제 학습자 검증은 미완료다.

## D3 그림 묶음 — 2026-12-27 (22:10 조율 1번 닫기)

- 섬 3 남은 낱말 그림 133/133(`art-src/game/words-isl3b/pics`, 480² 투명) · 목록 `words.json`(낱말·파일·sha256). 시트 16장 중 3·6·7번은 불투명로 나와 다시, 다른 모델이 짚은 흠 6낱말(fail·mathematics·plan·meet·need·nice)은 고침 시트에서 통과. D1 검토표는 건드리지 않았다.
- 섬 2 큰 그림 29/29(`words-isl2-large/pics`, 1024²) — train 은 세 번째 그림으로 통과.
- 섬 6 빠진 낱말 5/5(`words-isl6b/pics`) · 섬 6 장면 360/360(`scenes-isl6/out`, 합성 360).
- 남은 흠: soft(섬 3, 가운데 눌린 자국이 흐림 — 두 번 탈락) · press(섬 6, 수달이 곰처럼 보인다는 판정 한 번 — 그대로 둠) → PLAY_LATER. 그림 집기를 세션 번호로 바꿨다(D1 도 같은 Codex 폴더를 써 최신 파일 집기가 남의 그림을 집은 일이 한 번 있었다).

## D3 쪽 그림 묶음 — 2026-12-28 (22:10 조율 2·3번)

- 섬 3 레벨 14~15 이야기 쪽 그림(`art-src/game/story-isl3b`) 10편 75쪽(2쪽~끝쪽, 1쪽은 D1 기준) · 자동 75/75 · 다른 모델 판정 통과 70쪽 안팎 · 두 번 탈락 5쪽(l15-u1 4·5, l15-u4 4·7·8)은 PLAY_LATER.
- 섬 1 옛 쪽 그림 다시(`story-isl1b`) 31편 208쪽 · 지금의 핍 · 자동 208/208 · 한 번 판정 147/208 → 두 번 겹친 24쪽 고침 19쪽 통과 · 두 번 탈락 5쪽 PLAY_LATER. webp+sha 커밋, 앱 연결·옛 파일 교체 안 함.
- 4번(둘째 무리 조각 그림)은 D2 기준 시트 게시 전이라 시작하지 않았다.

## D3 섬 6 쪽 그림 + 섬 1 2차 고침 — 2026-12-28 (06:15 조율)
- 섬 6 이야기 쪽 그림 30편 269쪽(주인공 Ren) 완료 — `art-src/game/story-isl6/unit-fit6-<id>/p<n>.webp`(1536×1024) · manifest.json(png/webp sha256) · 커밋 3(열 편씩).
- 방식: 모든 편의 1쪽에 같은 Ren 참조 다섯 장(cast·turn·poses·faces·parts) · 2쪽부터 1쪽+앞 쪽(+Ren 쪽은 참조 셋) · 단계 3 질감(천 무늬·옷 겹·빛 두 겹) · 사람 낱말은 얼굴 없는 펠트 인형 뒷모습.
- 검사: 자동 269/269 통과 · 다른 모델 판정 첫 번 211/269 → 한 번 고친 뒤 탈락 19쪽(PLAY_LATER 기재) · 자동 색 차이 표시 8쪽은 판정 통과.
- 섬 1 쪽 그림 208쪽: 교체 준비됨 — `art-src/game/story-isl1b/<story>/p<n>.webp` + manifest.json. 첫 판정 탈락 37쪽 한 번 더 고침(30쪽 통과·7쪽 PLAY_LATER). 앱 연결·게시판 한 줄은 구현 몫(게시판 파일은 다른 가지라 쓰지 않음).
- 앱 연결 없음 · 발행 코스 활동·정답·순서 변경 없음.

## 2026-12-28 D3 — 단계 4 새 책 12권 (own4-a-1~d-3)
1. 221쪽 전부 그림(0바이트 없음) · webp q92 + manifest.json 만 저장소, PNG 는 C:/Users/kille/art-archive-world-b/live/ (D: 가득 참 사고).
2. 자동 검사 통과 · 다른 모델 판정 1차 59쪽 탈락 → 한 번 고침 → 26쪽 남음(PLAY_LATER).
3. 위치: art-src/game/story-own-s4/<id>/p<n>.webp · 커밋 3묶음(fa5b3d067a · 32f69172d8 · e248229c81).
4. 섬 6 두 번 탈락 19쪽(새 Ren 참조) · 섬 1 R36 7쪽 · 섬 3 1쪽 8편+3쪽은 이미 커밋(5d76668226 · 3e941ec773 · 3f812bc340).
5. 홈 표지: covers-56/covers.json 42건 전부 파일 있음(그림 대응표, 새로 그리지 않음).
6. 푸시·병합 안 함. 게시판은 다른 가지라 맨 위 「구현께」 줄 유지.

## 2026-12-28 21:20 D3 — 다섯 묶음
1. 새 판 섬 1 빠진 31쪽(그림 177/208 목록 = story-isl1b manifest − 업로드 목록으로 직접 구함): 판정 고침 문장으로 한 번 → 22 통과 · 9 탈락(r4-result.json).
2. 단계 4 책 두 번 탈락 26쪽 중 「글과 다름」 20쪽 한 번 더 → 10 통과. 취향·역할 동물만 문제인 쪽과 검사표에 안 보인 2쪽은 둠. 남은 10쪽 PLAY_LATER.
3. 섬 6 30편 첫 쪽·끝 쪽 Ren 비교(drift.mjs, 다른 모델 한 번) → 27편 달라짐 → 끝 쪽 27쪽 다시 그림 → 재판정 22편 여전히 달라짐(판정기 흔들림 큼) → 한 번만 고치고 둠.
4. 열린 바다 단계 4 책 표지 12장(글자 없음) 새로 그림 — covers-56/new.
5. 홈 표지 42건 중 첫 쪽에 주인공이 없는 7권(섬 6 여섯 · 섬 5 한 권)도 새 표지. 커밋은 묶음마다(표지 · 섬 1 · 단계 4 · 섬 6). 푸시·병합 없음.

## 2026-12-29 D3 — 일본 애니풍 배경 · 아이템 · 화면 부품
1. 화풍 견본(play-codex-out/anime/background.jpg · cast-anime/lineup.jpg)을 참조로 Codex 로 그림. 원본 PNG 는 C:/Users/kille/art-archive-world-b/live/anime-world/raw/, 저장소엔 webp 만.
2. 배경 16곳 × 3겹(뒤 불투명 · 가운데·앞 투명) = 48장: 섬 1~6 바깥 · 홈 배 3단계 · 항구 · 등대 6. 섬이 오를수록 세부 단계를 올림(섬 1 단순 → 섬 6 가장 정교). 섬 1 잿빛 판은 같은 겹에서 색을 빼 만듦(3장 더).
3. 시간대·색: 섬 1 노을 · 2 아침 · 3 한낮 · 4 오후 · 5 저녁 · 6 별밤. 모든 겹에 글자·캐릭터 없음.
4. 아이템 12(섬 상징물 6 · 소품 6) 투명 webp. 화면 부품 7 은 가장자리·가운데를 나눈 아홉 조각 + nine-slice.json.
5. 다른 모델 한 번(judge-out.txt): 「한 세계」 아니오 · 「정교해짐」 아니오. 까닭: 섬마다 소재·시간대가 다르고(블록 탑 · 건반 다리 · 기차역 · 종이 성) 견본의 노을 해변과 달라 보임. 이는 섬마다 다른 주제·시간대로 정한 설계 의도와 부딪혀 한 번 더 고치지 않고 PLAY_LATER 에 적음.
6. 지적된 쪽: isl2 isl3 isl6 lh5 lh6 — 견본의 따뜻한 노을 결로 맞추자는 의견. 사용자·D2 가 노을 한 가지로 통일할지 정하면 같은 도구로 다시 굽는다.
7. 후처리가 느림: 2048×1280 알파 webp 변환(method 6)이 장당 10초 이상 · 전체 약 20분.
8. 푸시·병합 없음. 커밋 5묶음(아이템 · 화면 부품 · 섬 · 배/항구 · 등대).

## 2026-12-29 06:50 묶음 D3
1. 한 세계 맞추기: 배경 48장을 bgcove·bgstudy 참조 + 공통 결로 전부 다시(지적 다섯 먼저). 원본 v1 은 C: raw-v1.
2. 다른 모델 2차: one_world 예 · escalating_detail 예 · 이탈 섬 2(가볍게). judge-out2.txt
3. §110 한 장짜리 22장 flat/ (2048×1280, ≤450KB).
4. 쪽 그림 섬 4·5 + 섬 6 비Ren 412쪽 pages/ (Bix 위주). 실패 12회는 재실행으로 채움.
5. webp method 4: 장당 수십 초→수 초 · 크기 +2~3%.
6. 푸시·병합 없음.

## 2026-12-29 09:20 묶음 D3
1. 쪽 그림 섬 4·5·6 595쪽(Ren 포함) 완료, papercut/story-anime 꼴로 정리.
2. 선실 3단계 · 항구 가게 · 실내(침대·문) · 뒤 배경 3 · 활동 사이 2 = 한 장짜리 10장.
3. §112 소품 21(지도 섬 6 · 종이배 · 물결 · 깃발 · 다리 · 나무 · 의자 · 풍선 · 비구름 · 우산 · 돛배 3 · 탑 재료 3) + 꾸밈 18 = 투명 39장.
4. 아직 안 한 것: 옷걸이의 지닌 것 · 지은 말의 새 그림(D1·D3 이 정한 뒤) · 부엌·시장·기계방 뒤는 한 장짜리 뒤 배경으로 대신함.
5. 푸시·병합 없음.

## 2026-12-29 16:00 묶음 D3
1. 쪽 그림 595쪽 권마다 판정(judge.py, gpt-6-luna): 글-그림 · 같은 인물 · 글자 · 알려진 캐릭터 · 사람 얼굴. 1차 탈락 36쪽(24권).
2. 탈락을 fixes.json 으로 한 번 고침(36쪽 다시) 후 다시 판정 → 3쪽(3권) 남음, 83권 깨끗. 결과 judge/.
3. 결 맞추기 3차 판정: 한 세계 예 · 정교해짐 예 · 이탈 isl2 → isl2 세 겹을 isl2-4 참조로 다시.
4. 옛 그림 새로 9(성 · 다리 · 물 · 증기차 · 기차 칸 · 편지 · 우체통 · 새 · 나비) + 부엌 · 시장 · 기계방 뒤 3(전용 장면).
5. 섬 2~6 가게 꾸밈 30 · 벽 그림 자리 3 · 창밖 풍경 6 · 옷걸이 지닌 것 16 = 투명 58 + 한 장짜리 9.
6. 푸시 · 병합 없음. 원본 PNG 는 C: 밖.

## 2026-12-29 17:50 묶음 D3
1. 친구 책 섬 5·6 열 권 150쪽(친구 첫 모습 + 1쪽 참조, 주인공은 뒷모습·손).
2. 권마다 판정: 1차 탈락 15쪽(5권) → 한 번 고침 → 4쪽 남음(PLAY_LATER).
3. 섬 6 쪽 세 쪽 한 번 더 고침 → 모두 통과, 595쪽 깨끗.
4. isl2 다시 그린 뒤 3차 판정: 이탈 없음.
5. 595쪽 표 index.json(sha256 포함) — DB 는 쓰지 않음.
6. 쪽 바탕 30 + 진열대 1(여섯 칸).
7. C:/vf-raw 가 중간에 지워져 참조 다시 만들고 136쪽 다시 그림.
8. 권마다 그린 즉시 webp 로 내도록 run.sh 로 바꿈.
9. 원본 PNG 는 저장소 밖.
10. push 는 자기 가지, main 통합은 아래 기록.

## 2026-12-30 23:20 묶음 D3
1. 섬 5·6 낱말 판 words-01..07(낱말 100) — 낱장 100을 칸마다 앉힌 2048 판, 판정 통과.
2. 낱말 장면 낱장 56(탈것 · 옷 · 먹을 것 · 악기 · 동물 · 집 소품).
3. 단계 4 c·d 여섯 권 110쪽 애니 결로, 판정 후 8쪽 고침 → 7쪽 남음. index.json 1287행.
4. 친구 책 섬 5·6: 남은 네 쪽 + 검수 그림 항목 33쪽 고침, 다시 판정 11쪽 가벼운 지적.
5. 둘째 책 섬 5·6은 책 파일 대기.
6. 원본은 play-raw/d3/ 로 옮김, C:/vf-raw 삭제 원인 불명.
7. Codex 가 한동안 즉시 실패(빈 로그) — 다시 돌려 채움.
8. 푸시 · main 통합은 아래 기록.

## 2026-12-30 07:30 묶음 D3
1. 둘째 책 섬 5·6 열 권 40쪽 — 판정 1쪽(lum p4 주인공 웃음) 지적 → 한 번 고쳐 반영. 글자·얼굴 지적 0.
2. 고침: R43 섬 5·6 몫은 앞 묶음에서 반영돼 있어 그대로, 친구 책 가벼운 지적 11쪽 중 9쪽 고침(jot p9·p14는 글자 금지와 부딪혀 그대로). 단계 4 남은 7쪽은 글자·수 세기 항목이라 그대로 둠.
3. 낱말 뜻 장면 섬 3의 60 — 눈으로 훑어 그대로 통과.
4. 이야기 넓은 배경 6곳 × 세 겹(2:1 파노라마, 가운데 땅 비움, 앞 겹은 아래 20%·양끝) + 등대 안 여섯.
5. 색을 되찾은 바다 세 겹(섬 여섯 · 등대 여섯 한 화면).
6. 섬 4~6 다시 안 그린 쪽 중 옛 종이 결 36쪽 다시 그림(검사 대상 58쪽, 나머지는 이미 애니 결).
7. 원본은 play-raw/d3/. 푸시 · main 통합은 아래 기록.
