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

## 2026-12-28 07:30 (섬 4·5 이야기 · Bix · 첫 열 편)
- 만든 것: 섬 4 이야기 l16-u1 ~ l17-u4 10편(약 75쪽). 1쪽부터 Bix 참조 그림(cast-bix · poses · turn)으로 세우고 2쪽부터 1쪽을 기준으로. 단계 2 수준(옷의 겹 · 소품 · 그림자 한 겹).
- 판정: Opus 두 명 → 탈락 3쪽(l16-u1 2쪽 가방 안 크레용 · l16-u4 5쪽 손 · l17-u4 6쪽 케이크가 얼굴 가림) 한 번 고침, 눈으로 확인.
- 전달: `apps/web/public/kids/papercut/story/unit-fit4-i4-l16-u*, l17-u1~4/p1~pN.webp`.
- 참고: 이야기마다 Bix 옆모습/정면이 다르다(한 편 안에서는 같음). 이름만 나온 인물(Baba · 과학자)은 그리지 않음.
- 도구: Codex gpt-6.3-astra 약 1분/쪽, 네 줄 병렬. 첫 시도 통과율 약 96%(75쪽 중 탈락 3).
- 다음: 나머지 50편(섬 4 20편 · 섬 5 30편) 그리는 중, 열 편마다 커밋.

## 2026-12-28 09:10 (섬 4 이야기 · Bix · 둘째 묶음 12편)
- 만든 것: l17-u5 ~ l20-u1 12편(약 100쪽). 전달: `papercut/story/unit-fit4-i4-*/p1~pN.webp` 누적 22편.
- 판정: Opus 두 명 → 탈락 9쪽(1쪽 둘: 울타리 · 목도리 / 지하철 · 다람쥐 · 여름 눈 · 유인원 · 병 · 제복 · 더 큰 나무) 한 번 고침. 1쪽 고침은 옛 1쪽을 참조로 줘 무대를 그대로 둠.
- 눈으로 확인: l18-u6 시트(1쪽 바뀐 뒤에도 Bix · 무대 일정). 다른 모델 재판정은 하지 않음.
- 참고: Bix 옆모습/정면이 이야기마다 다름(한 편 안에서는 같음) — 판정관이 짚음, 한 편 안 일관을 기준으로 통과.
- 도구: Codex gpt-6.3-astra 약 1분/쪽, 네 줄 병렬. 첫 시도 통과율 약 91%.
- 다음: 나머지 섬 4 8편 + 섬 5 30편.

## 2026-12-28 12:20 (섬 4 완료 · 섬 5 시작 · Bix 셋째 묶음 14편)
- 만든 것: 섬 4 이야기 30편 전부 전달(누적, 이번 묶음은 섬 4 나머지 8편 + 섬 5 l21-u1~l22-u1 6편). 전달: `papercut/story/unit-fit4-i4-*`, `unit-fit5-i5-l21-u1·u2·u3·u5·u6, l22-u1`.
- 판정: Opus 세 명 → 탈락 16쪽 한 번 고침(l21-u5 는 코 모양이 쪽마다 달라 6쪽, 눈으로 확인해 일정함). 나머지 빠진 물건(일기 · 편지 · 문 · 공책 옆 물건)은 장면에 더함.
- 참고: l21-u4 는 아직 그리는 중(전달 안 됨).
- 도구: Codex gpt-6.3-astra 약 1분/쪽, 네 줄 병렬. 첫 시도 통과율 약 88%.
- 다음: 섬 5 나머지 24편.

## 2026-12-28 16:30 (섬 5 이야기 · Bix · 19편)
- 만든 것: 섬 5 l21-u4, l22-u2~l25-u3 19편(약 150쪽). 전달: `papercut/story/unit-fit5-i5-*` 누적 25편.
- 판정: Opus 네 명 → 탈락 31쪽(빠진 물건 · 코 모양이 쪽마다 다름 · 머리 위 여백 · 색 어긋남) 한 번 고침, l24-u1 · l25-u1 시트는 눈으로 확인(코 길이 · 여백 일정). 나머지 고친 쪽은 재판정하지 않음.
- 참고: 섬 5 l25-u2 · l25-u4~u6 은 아직 그리는 중(전달 안 됨).
- 도구: Codex gpt-6.3-astra 약 1분/쪽, 최대 열일곱 줄 병렬(속도 느려짐). 첫 시도 통과율 약 80%.
- 다음: 섬 5 나머지 5편 판정 → 끝. D2 새 주인공 조각 목록 기다림.

## 2026-12-28 18:00 (섬 4·5 이야기 60편 끝)
- 만든 것: 섬 5 마지막 5편(l24-u6, l25-u2 · u4 · u5 · u6). 섬 4 30편 + 섬 5 30편 = 60편(약 477쪽) 전부 전달: `papercut/story/unit-fit4-i4-*`, `unit-fit5-i5-*` `p1~pN.webp`.
- 판정: Opus → 탈락 15쪽(머리 위 여백 · 코 모양 · 여자아이 없음 · 삼촌 옷) 한 번 고침, l25-u2 시트는 눈으로 확인(코 길이 · 여백 일정). 고친 쪽 재판정은 하지 않음.
- 참고: 일부 쪽 안의 사람 역할(girl · man)은 Bix 와 같은 종의 동물로 그림. 쪽마다 Bix 옆모습/정면이 다름.
- 도구: Codex gpt-6.3-astra 약 1분/쪽. 전체 첫 시도 통과율 약 87%.
- 다음: D2 새 주인공 셋 조각 목록(게시판) 기다림. 섬 6(Ren)은 D3.

## 2026-12-28 (조율 07:55 묶음 1) — 섬 5 낱말 그림 45 · 다시 그린 넷
- 섬 5 빈 칸 낱말 그림 45(§65): `art-src/game/words-isl5c`(scenes.txt · mk.py · 시트 F01~F06) → `apps/web/public/kids/media/sentence-island/pics/<낱말>.webp` 480². 푸른 수달 펠트, 그림자 없는 단독 물건.
- 다른 모델(Opus) 판정: 43 통과 · 2 탈락(thunder=번개와 같아 보임 → 소리 고리+귀 막은 수달, beam=짧은 통나무 → 긴 들보+기둥 둘). 한 번 고쳐 눈으로 확인.
- 다시 그린 넷(floor name smooth swallow): PLAY_LATER 의 안대로 한 번 더(R5) → 앱 reviewed-r58 · papercut/phonics-island · story-island/pics 에 바꿈. 시트 묶음(words-NN.webp)은 다시 만들지 않았다.
- 시트에 안 들어간 것: 낱말판 `words-NN.webp` 7장은 앱이 `rebuild_sheets_multi.py` 로 만든다(§65).

## 2026-12-28 (조율 12:45 묶음 2) — Bix 한결같게 · §83 어긋난 5쪽
- 자리 아끼기: 새 그림은 webp 만 커밋(story-own `.gitignore`, story-isl45 `deliver.py` 가 png 를 더 이상 복사하지 않음). 이미 쌓인 raw — 이야기 원본 png 중 앱 webp 가 있는 것 604장 약 1.6GB · `art-src/game/story/*` png 1,140장 약 3.0GB(커밋됨) · `.r1` 되돌림용 114장 약 0.3GB · 시트 93장 약 0.2GB · words raw 43장 약 0.08GB. 지우지 않았다(삭제는 사용자 승인 몫). D: 여유 4GB 대(99%).
- Bix: 옆모습 주둥이 20편을 편마다 한 번 보고(Opus 4) 길게 보인 29쪽만 다시 그렸다(l17-u1 2·5 / u3 6 / u5 5~8 / u6 3·4·6·7·8 / l18-u2 6쪽 / l22-u1 3 / l24-u5 3·6 / l25-u2 8쪽). 나머지 11편은 길이가 참조 범위 안이라 두었다. i5-l25-u4 1쪽은 Bix 가 앞에 서고 리본 아이가 뒤따르게 다시 그림.
- §83 어긋난 5쪽 고침: l16-u4 3·4·6(흰 가운 생쥐 과학자), l19-u5 6(맥 엄마), l24-u1 8(껍질 땅콩). 판정(Opus) 31쪽 모두 통과(l19-u1·l20-u3·l20-u5 앞서 고친 쪽 포함). 답이 둘인 물음 6은 그림을 고치지 않고 콘텐츠가 보기를 바꾸는 쪽을 권한다.

## 2026-12-28 (조율 14:40 묶음 3) — 캐릭터 책 12권 닫음
- 캐릭터 책 12권(pip tug fen zig / bix rok kol jot / ren lum vox wim, 10~14쪽 · 모두 138쪽)을 R35 요청(쪽마다 refs = 주인공 + 나오는 친구 시트)으로 그려 `apps/web/public/kids/papercut/story/own-cast-<이름>/pN.webp` 로 전달(webp 만 · raw png 는 `.gitignore`).
- 판정(Opus 4): 14쪽 탈락(pip·tug 10 밤 아님 / kol 6·7 실내 / ren 1 옷 입은 채·3 잘림 / vox 3~5 다른 동물 친구 / wim 9~13 낮 침실). 한 번 고쳐 다시 확인 → 15쪽 모두 통과.
- 먼저 D: 가 가득 차 0바이트로 남은 쪽(bix 2 · jot 3 · rok 전부 · ren 11 · vox 11 등)은 지우고 다시 그렸다.
- 남은 점: wim 8쪽 글은 「친구들」이 공원에 오는데 그림 관객은 사슴·올빼미·여우(주인공 열둘이 아님) — 글 결정 몫.
- 단계 4 책 12권은 D3, 섬 4·5 옛 그림 12권·홈 표지 섬 3·4 몫은 요청이 오면.

## 2026-12-28 (조율 20:25 묶음 4) — 홈 표지 섬 3·4 10장 · 캐릭터 책 어긋난 쪽 · §84 · believe/money
- 홈 표지: 섬 3·4 몫 10권(l11-u4 l12-u4 l14-u6 l15-u3 l15-u6 / l17-u3 l17-u4 l19-u1 l19-u4 l20-u3)을 `cover-home/gen-cover.py`(제목·첫 쪽 글·주인공 Pip/Bix)로 그려 Opus 한 번 판정 10/10 통과 → `papercut/cover/<이야기 id>.webp` 1536×1024(경로는 이쪽 제안). 섬 5·6 표지 29장은 D3 몫이라 전달하지 않음(`cover-home/*.png` 로컬만).
- 캐릭터 책 어긋난 쪽 9(콘텐츠 37차): zig 7 · rok 10 · kol 6·10 · jot 10 · ren 8·9·13 · wim 7 — 판정 글대로 한 번씩 고쳐 Opus 8통과 · ren 13 탈락(박수 치는 친구에 낯선 동물 — 열한 친구 시트 8장 한도). 전달은 새 쪽 모두 webp(ren 13 은 옛 쪽보다 낫지 않다 → PLAY_LATER).
- §84 아기 쪽 4(l12-u3 7·8·9 · l12-u4 8): 아기 = 하얀 보닛·기저귀의 작은 연분홍 아기(핍 아님)로 다시 그려 눈으로 확인 후 전달.
- look-listen: 이미 1쪽부터 핍(0702cb294a, Opus 7/7). 섬 3 p1 없는 편은 앞 절반(11~13)에 없음 — 8편 모두 뒤 절반(l14 l15)이라 그릴 것 없음.
- believe(두 수달이 손 잡고 다리 건너기) · money(동전 더미 + 지갑) 한 번씩 다시 그려 앱(papercut/phonics-island · reviewed-r34/money) 교체, Opus 통과. thunder 통과 · beam 탈락(통나무처럼 보임 → PLAY_LATER).
- 자리: 커밋은 webp 만. 이쪽 untracked raw png 2,917장 ≈5.26GB — story/_wip 840장 2,097MB · cutout/_wip 738장 351MB · story-own/own-cast-* 합 ≈520MB · phonics-finish-r36/_wip 76MB · W2/_wip 45MB. 지우지 않음(⓪ 묶음 승인 몫).

## 2026-12-29 (조율 21:20 묶음 5 — 01:15 방향 바뀜으로 여기서 멈춤)
- 방향: 일본 애니풍으로 바뀌어(사용자 결정) 종이 오림 결의 Pip · Bix · Ren 그림은 더 그리지 않는다. 열두 캐릭터 「새 친구의 책」 표지 · ren 13 · 섬 3 빈 유닛은 종이 결로 그리다 멈췄다(전달 안 함 · 원본은 `C:/vf-raw/cover-friend/` 에 둠).
- beam: 「긴 들보가 두 기둥 위에 놓인 집의 뼈대」로 다시(`words-isl5c` F07) → `media/sentence-island/pics/beam.webp`, 눈으로 확인(다른 모델 판정은 안 함).
- Bix 옷 훑기: 섬 4·5 60편의 첫 쪽·끝 쪽을 나란히(Opus 5명) — 옷 · 고글 · 조끼 색이 달라진 편 없음(l24-u2 끝 쪽 파란 외투는 글 「coat」 대로). Bix 가 한쪽에 없어 비교 못 한 편: l21-u4 p1 · l22-u3 · l22-u5 · l22-u6 p1 · l23-u5(두 쪽 다) — 콘텐츠 몫 판단.
- 새 원본 png 는 저장소 밖 `C:/vf-raw/` (cover-friend · friend-ref · friend-sheet). 기존 5.26GB 는 그대로.

## 2026-12-29 (조율 01:15 묶음 1) — 애니풍 친구 낱장 · 섬 1 다섯
- 기준: `play-codex-out/cast-anime/friends-isl1.jpg`(친구 다섯, 위=처음 · 아래=자란 뒤). 콘텐츠의 친구-그림 짝이 게시판에 아직 없어 이 다섯으로 먼저 시작(id 는 임시 `isl1-1`~`isl1-5` = 시트 왼쪽부터).
- 방법: 시트에서 친구·모습별 참조를 오려(`friend-sheets/crops.py`) Codex 로 몸짓 다섯(쉬기 · 인사 · 기쁨 · 말하기 · 놀람) 3x2 투명 시트(`gen.py`) → 오려 640² webp, 모습마다 같은 배율 · 발 y=590(`cut.py`). 전달: `apps/web/public/kids/papercut/friend/isl1-N/{a|b}-{rest|greet|joy|talk|surprise}.webp` 50장(a=처음 · b=자란 뒤 · 경로는 이쪽 제안).
- 다른 모델(Opus): 다섯 모두 같은 아이 · 크기 · 발 높이 통과. 알려진 캐릭터 연상 — isl1-4 붓 꼬리가 포켓몬 스메아글을 떠올림 → 붓 대신 물감 물방울 꼬리 끝으로 한 번 고침(처음=파랑 · 자란 뒤=무지개). 약한 연상: isl1-2(양털 얼굴) · isl1-3(해바라기 머리)은 시안 자체의 모양이라 그대로(설계 쪽 판단).
- 같이 고침: isl1-5 자란 뒤의 먹물이 「?」로 읽혀 열린 물방울 · 곡선으로, isl1-3 처음의 기쁨 발 들림을 발 붙임으로.
- 원본 시트 · 참조는 저장소 밖 `C:/vf-raw/friend-sheet` · `C:/vf-raw/friend-ref`(고치기 전 판은 `*.r0.png`). 다음: 콘텐츠 짝 → 섬 2~6 서른 · 이야기 쪽 요청 목록 → 섬 1 이야기부터.

## 2026-12-29 (조율 01:15 묶음 2) — 친구 낱장 29명(친구 서른 가운데 Ren 빼고)
- 짝: 방법-관리 가지 `PLAY_WORD_FRIENDS_ROSTER.json` 의 `friends[].art`(시트 · 자리 · 첫/자란 모습)를 `friend-sheets/roster-art.json` 으로 옮겨 이름(소문자) 기준으로 그렸다. 전달 `apps/web/public/kids/papercut/friend/<이름>/{a|b}-{rest|greet|joy|talk|surprise}.webp` 29×10=290장(640² 투명 · 모습마다 같은 배율 · 발 y=590). a=처음 · b=자란 뒤.
- 섬 결 줄이기(`redraw_for_island`)는 프롬프트로: dov fen mub nok zig 단순하게 · rok 세일러 모자와 파란 리본 뺌. 첫 묶음의 `isl1-1/2/5` 는 `pip/tug/tav` 로 이름만 바꿈(git mv), `isl1-3`(해바라기 병아리) · `isl1-4`(붓꼬리 영원)은 명단에 없어 안 쓰는 채로 둠.
- 다른 모델(Opus 4): 29명 가운데 23명 통과. 탈락 → 한 번 고침: fen · wim(기쁨 · 놀람에서 뛰거나 일어섬 → 발 붙임) · lum(다섯 몸짓이 비슷함 → 손 · 날개로 구별) · tob(자란 뒤가 작음) · vox(처음 기쁨이 작음) · lod(증기가 「?」→ 풀어짐). 시트가 붙거나 빈 칸이었던 mip b · nok b · wem b · wim a 는 한 번 다시.
- 알려진 캐릭터 연상: 센 것 없음. 약한 것 — teb(조개: 포켓몬 셸더 · 클램퍼), mub a(포켓몬 꿀벌 계열), fub(포켓몬 데덴네 계열), mip(시나모롤 결), hev(우산 카피바라 · 토토로 우산) — 시안 자체의 모양이라 그림은 그대로, 설계 쪽 판단.
- 남음: Ren(닮음 고친 참조가 나온 뒤). vox b 기쁨은 몸이 조금 기운 채(허용). 원본 시트 · 참조 `C:/vf-raw/friend-sheet` · `friend-ref`. 다음: 쪽 그림 다시 그리기 목록(섬 1 이야기부터).

## 2026-12-29 (조율 01:15 묶음 3 · 06:50 2번) — 섬 1 이야기 쪽 애니 결 다시: 52권 268쪽
- 목록: 콘텐츠 `PLAY_WORD_FRIENDS_PAGE_REDRAW.json` 섬 1 의 `redraw=yes` 268쪽(52권). 친구 낱장의 참조(`friend-ref/<이름>-a.png`) + 옛 종이 쪽(구도만 참고)으로 `story-anime/gen.py`(밝은 애니 결 · 또렷한 선 · 단계 음영 · 글자 없음 · 사람은 동물로).
- 전달: `apps/web/public/kids/papercut/story-anime/<source_id>/p<N>.webp`(1536×1024 q82, 24MB). 옛 종이 결 쪽은 그대로(새 그림은 다른 폴더 · 경로는 이쪽 제안). 원본 png 는 저장소 밖 `C:/vf-raw/story-anime/`(고치기 전 판 `*.r0.png`).
- 다른 모델(Opus 4): 52권 가운데 46권 통과. 탈락 7쪽 한 번씩 고침 — 가족 역할 쪽(my-family p3·p4, unitfit my-family p1·p2, together-review p2, warm-cold p6, family-trip p3)에서 엄마·아빠·형·누나가 핍과 똑같은 차림이라 구별이 안 됨/종이 토끼로 바뀜 → 같은 종류에 옷·장식(보라 원피스 · 콧수염 조끼 · 분홍 리본)으로 구별. 고친 뒤 눈으로 확인 통과.
- 보류: colors p7 「Pip is pink」 는 문장대로 분홍(허용). outside-review p6 「I am cold」 가 맑은 햇빛(약함 · 낱장 문장 쪽 문제라 그대로).
- 알려진 캐릭터 연상: 센 것 없음(핍은 일반 마스코트 결 · mip 는 약한 부드러움). 글자 · 누를 곳 · 사람 얼굴 없음.
- 다음: 섬 2 · 3 이야기 쪽 · Rok/Ren 닮음 고침 · 섬 1 낱말 그림 견본 20장.

## 2026-12-29 (조율 06:50 2번) — 섬 2 · 3 이야기 쪽 애니 결 다시: 52권 314쪽
- 목록: 콘텐츠 `PLAY_WORD_FRIENDS_PAGE_REDRAW.json` 섬 2(26권 152쪽) · 섬 3(26권 162쪽) `redraw=yes`. 방법 · 폴더 · 원본 위치는 섬 1과 같음(`papercut/story-anime/<source_id>/pN.webp`). 섬 1 의 빠졌던 curriculum-animals 6쪽도 함께 전달(총 섬 1~3 = 744쪽).
- 다른 모델(Opus 4): 52권 가운데 35권 통과. 탈락 23쪽 한 번씩 고침(`fixes.json`): 가족·역할 인물이 쪽마다 다른 동물이 됨(엄마 · 아빠 · 이모 · 아저씨 · 아줌마 → 같은 쪽 한 장을 참조로 줘(`REFPAGE=n;` 지원 추가) 같은 모습으로), 글자가 그림 안에 쓰임 2쪽, 장면 어긋남(바위가 양말 · 달걀 · 케이크 · 소녀), 로봇 · 두 소년 구별, Nok 빠짐.
- 고친 뒤 눈으로 23쪽 확인 — 대부분 통과. 남은 약함: l11-u6 p1·p6 의 아빠가 잎귀 없는 크림색(→ PLAY_LATER).
- 알려진 캐릭터 연상 · 글자 · 누를 곳 · 사람 얼굴: 없음.
- 다음: 섬 4~6 은 D3 · 닮음 고침(Rok · Ren · 약한 다섯) · 섬 1 낱말 그림 견본 20장.

## 2026-12-29 (조율 06:50 1번 · 3번) — 닮음 고침 6명 + Rok · 섬 1 낱말 그림 애니 견본 20장
- 닮음 고침: 콘텐츠 닮음 칸의 방향대로 참조를 다시 그려(`friend-sheets/refix.py`) 낱장을 다시 그림 — mip(무지개를 배 → 꼬리 끝) · teb(얼굴을 조개 밖 위로) · mub(뾰족한 꼬리 · 잎 모양 날개) · fub(방울을 귀 → 꼬리 · 목, 귀는 둥근 맨귀) · ren(눈표범 점무늬 · 은회색 · 둥근 귀 · 머리 깃 없음) · hev. Rok 은 앞서 모자 · 리본을 뺀 낱장 그대로 두고 다른 모델로 확인. 전달 폴더 `papercut/friend/<이름>/`(ren 새로, 나머지는 덮어씀 · 29→30명).
- 다른 모델(Opus): 6명 + Rok 7명 가운데 hev 만 탈락 — 잎 우산이 토토로 장면을 떠올림 → 우산을 아예 빼고 노란 비 모자 · 파란 물뿌리개로 한 번 고침 → 통과(연상 없음). mip · teb · mub · fub · ren · rok 모두 통과(연상 없음; mip 는 구름 날개새 결이 아주 약하게).
- Ren 낱장이 생겨 이야기 쪽 Ren 이 필요한 쪽은 전부 섬 6(183쪽)이라 D3 몫 — 이쪽은 손대지 않음.
- 낱말 그림 견본 20장(섬 1: cat cake bird book car cup bag bed bread cow dog egg fish hat horse moon shoe star sun tree): 옛 종이 결 그림을 뜻 참고로 투명 바탕 애니 결로 다시(`words-anime/gen.py`), 384² webp → `papercut/words-anime/<낱말>.webp`(옛 `papercut/words` 는 그대로). Opus 20/20 통과(글자 · 연상 없음). 견본 비교판 `C:/vf-raw/words-anime/_cmp.jpg`(저장소 밖). 전체 76장을 바꿀지는 견본을 보고 결정.
- 원본 png 는 저장소 밖 `C:/vf-raw/`(friend-ref · friend-sheet · words-anime; 고치기 전 판 `*.r1.png` · `*.r2.png`).

## 2026-12-29 (조율 09:20 묶음 1) — 등대지기 여섯 낱장 · 약한 쪽 3장
- 등대지기(Tam 바다거북 · Gus 깃털 부엉이 · Wen 조개빛 해마 · Lok 이끼 바위 거인 · Zin 두 갈래 빛실 꼬리 여우 · Pem 책장 지느러미 하늘고래): 콘텐츠 대본(`PLAY_WORD_FRIENDS_STORY.md`)의 한 줄대로 설계 참조 한 장씩(`keepers/design.py`) → 몸짓 넷(rest · greet · talk · joy) 투명 시트(`sheet.py`) → 오려 640² webp(`cut.py`, 같은 배율 · 발 y=590). 전달 `apps/web/public/kids/papercut/keeper/<이름>/{rest|greet|talk|joy}.webp` 24장(경로는 이쪽 제안). 모두 사람이 아닌 존재, 깃털 · 몸의 무늬는 글자 없는 추상 표시.
- 다른 모델(Opus): 6명 가운데 wen 탈락(네 몸짓 실루엣이 거의 같음) → 기울기 · 꼬리 · S자 몸으로 다르게 한 번 고침, 눈 확인 통과. zin 은 처음 꼬리 두 갈래가 사라져 한 번 다시(통과). 알려진 캐릭터 연상: 없음(gus 는 오렌지 올빼미 결, zin 은 빛 꼬리가 여우 계열을 아주 약하게 — 허용).
- 약한 쪽: l11-u6 p1 · p6 아빠를 잎귀 · 콧수염 · 청록 셔츠로 7쪽 참조와 맞춰 다시(통과), outside-review p6 「I am cold」 를 눈 내리는 파란 풍경 · 떠는 핍으로 다시 — PLAY_LATER 에서 해당 줄 뺌.
- 원본 `C:/vf-raw/keeper/`(ref · sheet; 고치기 전 `*.r0.png`).
- 진행 중(다음 묶음 기록): 낱말 그림 484장 애니 결 · 친구 눈 감은 모습 60장. 친구 책 쪽 그림은 `PLAY_FRIEND_BOOKS_ISL1.json` 이 아직 안 올라와 대기.

## 2026-12-29 (조율 09:20 묶음 2) — 낱말 그림 484장 애니 결 · 친구 눈 감은 모습 60장
- 낱말 그림: 섬 1 나머지 + 섬 2~6 전부를 옛 그림을 뜻 참고로 투명 바탕 애니 결로 다시(`words-anime/gen.py` · 견본 20장 포함 503장 전달) → `papercut/words-anime/<낱말>.webp`(낱말 묶음) · `words-anime/<묶음>/<낱말>.webp`(word-island 173 · sentence-island 45 · story-island 106 · phonics-island 107). 옛 그림은 그대로. 폴더 이름은 이쪽 제안.
- 다른 모델(Opus) 묶음별 한 번: 탈락 22장(낱말 점 타일이 과일로, 물감 얼룩+붓이 우산 · 풍선으로, 방향 화살표 사라짐, 흰 얼룩, shark 가 알려진 상어 캐릭터 연상 등) → `words-anime/fixes.json` 로 한 번씩 고침, 눈 확인 통과. 알려진 캐릭터 연상: princess 흰 고양이(→ 갈색 곰 공주로 고침) · shark(→ 회색 사실풍으로 고침).
- red(물감 얼룩)는 한 번 고쳐도 가운데 흰 구멍이 남아 전달하지 않음 → PLAY_LATER(옛 `papercut/words/red.webp` 사용).
- 친구 눈 감은 모습 60장(30명 × 2단계): rest 낱장을 참조로 같은 몸짓 · 크기에서 눈만 감게(`friend-closed/gen.py`, rest 와 같은 상자로 `deliver.py`) → `papercut/friend/<이름>/<a|b>-closed.webp` 640². Opus 55/60 통과, lod-a · lod-b · vun-b · wem-b · fen-a(한쪽 눈이 떠 보임)를 두 눈 모두 감도록 한 번 고침 → 눈 확인 통과(작은 낱장은 확대 확인 못 함).
- 원본 `C:/vf-raw/words-anime` · `C:/vf-raw/friend-closed`(고치기 전 `*.r0.png`). 친구 책 쪽 그림은 `PLAY_FRIEND_BOOKS_ISL1.json` 이 아직 안 올라와 대기.

## 2026-12-29 (조율 16:00 묶음 1) — 등대지기 감은 눈 · 고요(Hum) · 친구 견줌 그림 · red
- 등대지기 여섯 감은 눈 6장(`keepers/closed.py`, rest 와 같은 상자) → `papercut/keeper/<이름>/closed.webp`. 고요(Hum)는 PLAY_WORD_FRIENDS_STORY 의 「작고 외로운 · 첫 이야기의 가장 오래된 말벗 · 빈 말풍선을 안고 모은 색을 든」 것에 따라 사람 아닌 보송한 작은 존재로 설계: 잠든 모습(`keeper/hum/asleep/`, 색이 바랜 라벤더 · 시든 잎 · 다섯 몸짓 모두 눈 감음) · 깨어난 모습(`keeper/hum/awake/`, 같은 몸에 색 · 초록 잎이 돌아옴). 몸짓 rest · greet · talk · joy · closed 640² 발 y=590(Hum 은 웅크린 몸이라 바닥 선만 맞춤). 잠든 모습 처음 판은 눈이 떠 있어 한 번 고침.
- 다른 모델(Opus) 한 번: 알려진 캐릭터 연상 모두 약함(Hum 은 솜털+잎이라 옅게 먼지 요정 결 — 큰 문제 아님으로 판정). 눈 감은 6장 통과(tam 의 rest 는 원래 반달 눈이라 차이가 작음 · pem 은 확대로 확인). 잠든 Hum 몸짓 차이가 작다는 지적은 잠든 모습이라 그대로 둠.
- 친구의 자란 모습 기준 그림: 서른 명의 a-rest · b-rest 를 같은 배율 · 발 맞춤으로 나란히(`friend-pairs/make.py`) → `papercut/friend/_pairs/<이름>.jpg` + `pairs.json`(a_h · b_h 픽셀, 비율). b 가 a 의 1.0~1.25배(mub 1.0 · hev 1.1 · mip 1.13 · lum 1.16 · bix 1.17 · teb 1.18, 나머지 1.2~1.25).
- red 낱말: 「채운 덩어리, 구멍 없음」으로 다시 뽑아 통과(눈 확인) → `papercut/words-anime/red.webp`, PLAY_LATER 줄 뺌. 약한 쪽 3장(l11-u6 p1·p6, outside-review p6)은 앞 묶음에서 이미 고침.
- 원본 `C:/vf-raw/keeper/`(ref · sheet · closed). 친구 책 쪽 그림(3번)은 `PLAY_FRIEND_BOOKS_ISL1.json` 대기.

## 2026-12-29 (조율 16:00 묶음 2) — 친구 책 쪽 그림 섬 1 다섯 권 40쪽
- `PLAY_FRIEND_BOOKS_ISL1.json`(Pip · Tug · Mip · Tav · Dov, 8쪽씩)의 scene 한 줄대로 쪽마다 한 장(`friend-books/gen.py`): 친구 첫 모습 참조 + 2쪽부터 1쪽(같은 책 세계) 참조, 주인공 쪽은 Kit 첫 모습(`play-codex-out/heroes/kit-1`)을 옷 · 머리 색 참조로만 쓰고 뒷모습·손만(얼굴 없음). 불투명 1536×1024 webp q82 → `papercut/friend-book/i1/<이름>/p<n>.webp`(폴더 이름은 이쪽 제안). 글자 · 누를 곳 없음.
- 다른 모델(Opus) 한 번: 5쪽 탈락(pip p6 컵 모자 색이 분홍이 아니라 파랑 · pip p5 Pip 은 색이 남음 · mip p3 더위에 늘어진 모습이 아님 · mip p1 차가운 물빛 아님 · tug p7 올라가는 모습 빠짐) → 한 번씩 고침, 눈 확인 통과. 주인공은 전부 뒷모습/손만, 알려진 캐릭터 연상 강한 것 없음(Mip 은 일반 새끼 물범 인형 결로 옅음).
- 구현 참고: Dov p1 「bed」는 소라 집이 분명히 보이게, Tug p5 는 정지한 친구들로 소리 없음을 그림. 퀴즈 보기 그림은 낱말 그림(words-anime)을 쓰면 됨. 원본 `C:/vf-raw/friend-books/i1/`(고치기 전 `*.r0.png`). 섬 2~6 책 파일(ISL2~6)이 있으니 필요할 때 같은 스크립트로 이어 그릴 수 있음.

## 2026-12-29 (조율 17:50 묶음 1) — 친구 책 섬 2 다섯 권 40쪽 · 이야기 쪽 표
- 섬 2 친구 책(Fen · Gub · Mub · Rup · Nok, 8쪽씩): 섬 1 과 같은 `friend-books/gen.py` · 같은 꼴 → `papercut/friend-book/i2/<이름>/p<n>.webp`. 주인공은 뒷모습만(얼굴 없음), 글자 · 누를 곳 없음(간판은 빈 판 · 흩날리는 글자는 글자 아닌 색 조각으로).
- 다른 모델(Opus) 한 번: 4쪽 탈락(fen p8 기차가 3쪽과 다른 기차 · mub p2 포도가 자두처럼 · mub p7 / nok p7 간판 · 돌아오는 글자가 안 보임) → 한 번씩 고침, 눈 확인 통과. 알려진 캐릭터 연상 모두 약함(Fen 장식 사슴이 옅게 어느 게임 탈것 결).
- 이야기 쪽 표: `papercut/story-anime/index.json`(source_id · page · file · sha256 · bytes, `story-anime/index.py` 로 다시 만들 수 있음). 이쪽 파일은 104권 582쪽(섬 1~3 의 redraw=yes 전부) — 744쪽 가운데 나머지는 D3 가 그린 섬 4~6 쪽이라 이 표에 없다. DB 는 쓰지 않음.
- 16:00 묶음 항목(등대지기 · Hum · 친구 견줌 그림 · red · 약한 쪽)은 모두 이미 끝나 커밋됨(앞 두 기록 참고).

## 2026-12-29 (조율 17:50 묶음 2) — 친구 책 섬 3 · 4 열 권 110쪽
- 섬 3(Zig · Fub · Bim · Teb · Vun, 10쪽씩)과 섬 4(Bix · Rok · Hev · Lod · Mox, 12쪽씩) 친구 책 → `papercut/friend-book/i3|i4/<이름>/p<n>.webp`. 섬 1·2 와 같은 스크립트. 주인공은 뒷모습·손만. Rok 은 매듭 모자 · 닻 허리띠(콘텐츠 지시), 파란 리본 · 선원 모자 없음.
- 다른 모델(Opus) 섬마다 한 번: 7쪽 고침(fub p10 고양이를 4쪽의 주황 고양이로 · teb p8 웅크린 주인공 · teb p10 코의 노란 물감 · bix p9 Lok 이 거인으로 읽히게 · rok p4 파란 리본 뺌 · rok p10 잎의 글자 같은 무늬 뺌 · hev p12 빨간판다 Bix 가 스웨터 안에) → 눈 확인 통과. 알려진 캐릭터 연상은 모두 약함(vun 북 둘러 맨 너구리 · mox 가시 복어 등 옅음). 작은 어긋남은 그대로 둠(zig p2 노래 · bim p10 얼음 위 이름 등).
- 섬 1~4 친구 책 20권 · 노 쪽 모두 `friend-book/` 에 있다(합 190쪽). 섬 5 · 6 은 D3. 20:22 쯤 저장소 밖 `C:/vf-raw` 의 원본이 다른 곳에서 정리돼 고치기 전 판은 남지 않음(webp 는 저장소에 있음).

## 2026-12-30 (조율 23:20 묶음 1) — 친구 책 검수 고침 (Codex 섬 1·2 보고서)
- [다시 그림] 첫 판은 친구 참조 그림(C:/vf-raw 가 지워져 없었음) 없이 그려 캐릭터가 흔들려, 저장소의 친구 낱장(friend/<이름>/a-rest.webp)을 참조로 되살려 33쪽을 전부 다시 그림(고친 쪽 흔들림은 Opus 가 옛 쪽과 견줘 확인; Pip p6 · Mip p3 · Fen p5·6 은 한 번 더 고침).
- 보고서의 그림 쪽 항목 37쪽을 다시 그림: 섬 1 Dov p1·3·5·6·7 · Tav p1·2·3·6·7 · Pip p6·8 · Tug p3·5·7 · Mip p1·2·3·4·6·7(추위/기쁨과 더위/슬픔을 쪽으로 가름 · 빨간 신발 단서 · 무지개는 7쪽에서 돌아옴) / 섬 2 Rup p5 · Mub p3·4·5 · Nok p3·5 · Gub p1·4·5·8 · Fen p5·6. 같은 `friend-books/gen.py`(`FIXES=fixes2.json ONLY=1`) · 고친 쪽만 `deliver-fix.py` 로 webp 교체(대조판 옛|새).
- 다른 모델(Opus) 한 번: 탈락 tav p1 · p2(촉수가 일곱으로 보임) → 한 번 고침. p1 통과, p2 는 다시 탈락(아래 촉수 겹침) → 더 고치지 않고 PLAY_LATER. 눈으로 확인: gub p4 책상 다리 넷 · dov p7 1·2·3·4·5 낱말 수 맞음. 나머지 통과.
- 원본은 이제 `D:/workspace/projects/vocaflow/play-raw/d1/`. 보고서의 나머지 약한 항목 중 글을 고쳐야 하는 것(Tav p8 귀 하나 · Gub ① key 문항 등)은 콘텐츠 몫.
- C:/vf-raw 가 20:22 쯤 지워진 일: 누가 왜 지웠는지는 이쪽에서 알 수 없음(다른 세션의 정리로 보이나 확인 못 함). 저장소 webp 는 그대로.

## 2026-12-30 (조율 23:20 묶음 2) — 단계 4 책 a·b 여섯 권 111쪽 애니 결로 다시 그림
- own4-a-1·a-2·a-3(19쪽씩) · own4-b-1·b-2·b-3(18쪽씩) → `papercut/story-anime/<책>/p<n>.webp`(옛 종이 결 쪽은 구도만 참조, 글 · 숫자 없음, 사람은 책마다 정해진 동물). `story-anime/gen-own4.py` · `deliver-own4.py` · `deliver-own4-fix.py`. `story-anime/index.json` 에 더함(source_id · page · file · sha256).
- 다른 모델(Opus) 한 번: 27쪽 탈락(옷 바뀜 · 안개 없음 · 리본 글자 · 숫자 · 시간대) → 한 번씩 고침. 다시 본 결과 a-2 p14 만 탈락(등불 열 개를 든 사람이 줄지어 섬 · 글이 사람이 든다고 하므로 사람 모양은 맞고, 수가 열인지 불분명) → PLAY_LATER. b-1 p15 는 눈으로 그릇 · 컵 · 숟가락 여섯씩 확인.
- c · d 묶음(6권)은 D3. 원본 png 는 `play-raw/d1/story-anime/`.

## 2026-12-30 (조율 23:20 묶음 3) — 둘째 책 「자란 뒤 이야기」 섬 1 · 주인공 항해 일기 24장
- 둘째 책 섬 1 다섯 권(Pip · Tug · Mip · Tav · Dov, 네 쪽씩 20쪽) → `papercut/friend-book2/i1/<이름>/p<n>.webp`. 친구는 자란 모습(b 낱장) 참조, 주인공은 뒷모습·손만. `friend-books/gen2.py` · `deliver2.py`. Opus 한 번: Pip p2~4 가 분홍이 아니라 크림(첫 쪽 분홍과 다름) · Mip p3 가 비 없는 엉뚱한 장면 → 한 번 고쳐 눈 확인 통과. 섬 2~4 는 콘텐츠 파일이 오면.
- 주인공 항해 일기: 섬 6 × 주인공 넷(kit · jun · ari · mo) = 24장 → `papercut/hero-diary/i<섬>/<주인공>.webp` + `hero-diary/index.json`. 섬 1~3 첫 모습 · 4~5 둘째 · 6 셋째(play-codex-out/heroes 참조), 이 그림에서만 주인공 얼굴이 나옴. `friend-books/gen-diary.py` · `deliver-diary.py`. Opus 한 번: i3 ari · mo(친구 구성이 다름) · i4 kit(우산 색 · 담요) → 한 번 고쳐 눈 확인 통과. 가벼운 차이(i3 jun 의 갈매기 빛깔)는 그대로.

## 2026-12-30 (조율 06:30 묶음 1) — 섬 3·4 친구 책 고침 · 앱의 얼굴 · 이야기 남은 쪽 · 등대지기 엽서
- 친구 책 섬 3·4 그림 쪽 22쪽(Zig 3·5 · Bim 8~10 · Teb 1 · Fub 10 · Hev 2·5·8·11 · Mox 4·5·10·12 · Lod 3·6·12 · Bix 1·8·9·12) 옛 쪽을 구도 참조로 다시 그림. Opus 한 번: Bim p9 · Lod p6 탈락 → 한 번 고침, 통과. Tav p2 는 팔 여섯 줄 세우는 구도로 다시 그려 Opus 가 팔 6 · 케이크 6 확인 → PLAY_LATER 의 Tav 줄 지움.
- 앱의 얼굴 17장 → `papercut/app-face/`: home-cover · first-screen(배 + 섬 여섯, 주인공 없음) · map-island-1~6(흰 바탕 지워 투명 720²) · guardian-story/grow/home · empty-cabin(아직 친구 없는 선실) · empty-book(아직 열리지 않은 책) · icon-ship/lighthouse/book/lightshard(1024²). 글자 · 주인공 얼굴 없음. Opus 한 번 통과.
- 이야기 쪽(섬 1~3, 다시 그리지 않은 245쪽 · 77권): 그림은 159장(같은 그림을 여러 쪽이 씀). 옛 찰흙·종이 결이 눈에 띄는 88장을 다시 그림(152쪽) → `papercut/story-anime/<책>/p<n>.webp` + index.json(845쪽 · 119권). 나머지 71장은 이미 매끈한 그림이라 그대로. Opus 대조 통과.
- 등대지기 엽서 6장(Tam · Gus · Wen · Lok · Zin · Pem, 주인공 뒷모습) → `papercut/keeper-card/<이름>.webp`. Opus: Zin(여우 아님) · Wen(종이 손에 있음) 탈락 → 한 번씩 고쳐 통과.
- 원본 png 는 `play-raw/d1/`(app-face · keeper-card · story-rest · friend-books).
- 둘째 책 섬 2·3·4 열다섯 권 60쪽(친구 자란 모습) → `papercut/friend-book2/i<섬>/<이름>/p1~p4.webp`. Opus 한 번: Teb p4 만 탈락(코끝 노란 물감 없음) → 한 번 고쳐 눈으로 확인. 섬 5·6 은 이번 묶음 밖(내용 파일은 있음).
- 묶음 끝 · 2026-12-30 06:30 지시분 완료 · 합친 SHA 는 아래 통합 줄.

## 2026-12-30 (조율 13:00 묶음) — 자란 친구 책 든 모습 · 섬 2 낱말 52 · 앱 아이콘 · 엽서 · 일기 섬 6
- 자란 친구(b) 서른 마리 「두 손으로 책을 내민 모습」 → `friend/<이름>/b-book.webp`(640² · 발 y=590 · b-rest 와 같은 배율). Opus 한 번: fen · jot 한 손뿐 → 한 번 고쳐 통과.
- 섬 2 낱말 뜻 장면 옛 그림 52개 → `papercut/words-anime/<낱말>.webp`(words-anime 와 같은 꼴 · 같은 이름). Opus 한 번: paper 만 탈락(얼룩) → 한 번 고쳐 눈으로 확인.
- 앱 아이콘: 가장 작게 읽히는 것 = icon-ship(Codex 고름) → 1024² 다듬은 변형 둘 `app-face/icon-ship-main.webp`(기본) · `icon-ship-flat.webp`(64px 에서 가장 또렷) + `icon-ship-night.webp`(밤 · 등불이 작아 잡음 → 보조). 
- 등대지기 엽서 Zin 을 시트(keeper/zin: 보라 · 둥근 귀 · 털실 공 · 꼬리 둘)에 맞춰 다시 그림 · Opus 통과. 주인공 항해 일기 섬 6(이름 있는 친구 넷 조합) 네 장 다시 그림 · Opus 통과. 둘째 책 섬 1 Dov p4 · 일기 섬 1 은 글이 그림에 맞게 바뀌어 그대로.
- 학습 활동 그림 점검(새 기준): 섬 1·2 낱말 그림(`words/` 76)은 전부 `words-anime/` 짝이 있어 애니 결로 이미 대체됨. 아직 종이·펠트 결로 남은 것 = ① `letters/letters-atlas`(섬 1 글자 카드 타일) ② `stage/stage-atlas` 등 아틀라스 · ③ `phonics-island/pics` 62(섬 3형 낱말; 애니 짝 없음: airplane … watermelon). ①②는 아틀라스 좌표(json)·코드와 묶여 구현 쪽 합의가 필요해 `PLAY_LATER.md` 에 올림.
- 닿은 모토와 그 길: E-1 「배우는 곳은 애니메이션 세계」 — 섬 2 낱말 52 가 이야기 쪽과 같은 결이 되어 듣고 이해 · 읽기의 길 위 그림 결이 하나로 이어진다.
- 묶음 끝 · 2026-12-30 13:00 (Nok 인형 안경 · Gav/Vox/Lum 추가 몸짓은 play-codex-out · D3 몫이라 건드리지 않음)

## 2026-12-30 (조율 23:40 묶음) — 섬 1 이야기 옛 안내자 · 글자 카드 · 표정 · 입
- 섬 1 코스 책 60권 전수 점검(쪽 그림 8장씩 대조판 8판, Opus): 옛 분홍 안내자가 남은 쪽 8장(curriculum-animals p7 · numbers p5 · move-together p1·3 · my-family p3·4·6 · colors p7), story-anime 짝이 없던 쪽 13쪽(breakfast p1·2 · pip-snack p1~4 · snack-party p1~4 · first-picnic p6). colors p7 은 글이 「Pip is pink!」라 둠.
- 그 14장을 다시 그림(안내자 → 섬 1 친구 Pip · Tug · Mip · Tav · Dov, 옛 그림은 같은 장면 애니 결) → `story-anime/<책>/p<n>.webp` + index.json(856쪽 · 120권). Opus 통과(my-family p6 다섯 명 확인).
- 글자 카드 아틀라스(`letters/letters-atlas.webp`) 펠트 세 조각(앞 · 뒤 · 막대)을 같은 칸에 애니 결로 교체(옛 것은 play-raw 보관). Opus: 앞면 얼룩 → 한 번 고침, 가운데가 살짝 어둡게 번지나 눈으로 허용 · 막대 · 뒷면 통과.
- 친구 서른 처음 모습(a) 표정 넷(smile · surprise · curious · sad) + 입 셋(mouth-closed · small · open) → `friend/<이름>/a-face-<변형>.webp`(640² · a-rest 와 같은 자리). 섬 1 다섯 + 나머지 스물다섯까지 210장. Opus 통과, 작은 얼굴 다섯(fen · lum · ren · rok · zun)은 입 확대로 직접 확인.
- 등대지기 여섯 + Hum(깨어난 모습) 입 셋 · 깜박임 둘(blink-half · blink-closed) → `keeper/<이름>/face-<변형>.webp`, Hum 은 `keeper/hum/awake/face-*.webp`. Opus 통과.
- 닿은 모토와 그 길: E-6 「움직임의 잣대 = 일본 애니메이션」 — 입 셋 · 깜박임 · 표정 낱장으로 말하기와 반응의 길이 열리고, 책 안 안내자를 그 레벨 친구로 바꿔 E-1 한 세계가 이어진다.
- 남은 것: `stage/stage-atlas` 등 펠트 아틀라스 · `phonics-island/pics` 62(PLAY_LATER). 원본 png 는 play-raw/d1/{faceset,story-isl1fix,letters-anime}.
- 묶음 끝 · 2026-12-30 23:40
