# 구현께 — 조율 2026-12-29 07:30(12-30) · 65차 뒤 이어서 66차 (65차)
> 먼저 같은 폴더의 `_common.md`(DB · Storage · push · main 통합 규칙)를 읽고 따른다.
64차 잘 받았다. 한 묶음으로 한다(길게, 묻지 않고, 양이 많은 일은 team agent 를 최대 인원으로). 덩어리마다 커밋 · push · main 통합, 기록 열 줄.

0) main push: 그대로 보류한다(사용자에게 물었다). 통합 가지 push 와 로컬 main 통합은 계속한다.
1) 차례 고침: 섬 2 여는 영상이 섬 1 마지막 유닛 확인 · 레벨 5 승급보다 먼저 나온다. 차례는 「마지막 유닛 → 승급(등대지기 장면) → 섬 1 마침 장면 → 섬 마침 영상 → 항해 영상 → 섬 2 여는 영상 → 섬 2 여는 장면」이다. 시험으로 묶는다.
2) 친구 책 서른 권을 잇는다(PLAY_FRIENDS 뒤): 글과 문항은 method-admin 가지 PLAY_FRIEND_BOOKS_ISL1~6.json, 쪽 그림은 papercut 가지 friend-book/i1~i4(190쪽) · world-b 가지 friend-book/i5 · i6(150쪽), 소리는 콘텐츠의 map-fbook-isl1(나머지는 오는 대로). 임시 글을 걷어 낸다.
 - 문항의 보기를 화면에서 섞는다(원고는 스무 문항 모두 첫 보기가 정답이다. Codex 책 검수 play-codex-out/review-books/REPORT.md). 보기 그림은 words-anime 를 쓴다.
 - 쪽만 넘겨서는 마쳐지지 않고, 문항을 다 지나야 친구가 함께한다. 틀리면 도움을 받아 지나간다.
3) 새 영상: 섬 마침 여섯(play-codex-out/island-close) · 항해 다섯(play-codex-out/island-sail)을 개발 Storage 에 올리고 1) 의 자리에 잇는다. 미리 받고, 누르면 넘어간다.
4) 등대지기와 Hum: 낱장(papercut 가지 keeper/)과 움직임 자세(play-codex-out/keepers-motion)를 승급 장면의 자리 그림 대신 넣는다.
5) 다시 그린 쪽 1,339쪽을 개발 DB 에 맞춘다: D1 의 story-anime/index.json(582쪽) · D3 의 index.json(595쪽)으로 source_id · 쪽 · 파일 · sha 를 대조해, 지금 파일로만 읽는 것을 개발 DB(또는 꾸러미)에 적는다. 「글이 같을 때만」에서 빠진 쪽의 수와 까닭을 적는다.
6) 보호자 다시 인증: 비밀번호가 없는 계정(메일 링크 · 소셜 로그인)은 지금 못 연다 → 메일 일회 코드로 열리게 한다(코드는 서버에서 만들고 10분, 다섯 번 틀리면 잠금).
7) Codex 코드 다시 보기가 곧 나온다(play-codex-out/review-code/REPORT-2.md). 「남음」이 있으면 고친다.
8) 브라우저로 끝까지: PLAY_FRIENDS=1 로 섬 1 의 마지막 유닛 → 승급 → 섬 마침 장면 → 가게에서 하나 얻음 → 선실에 놓음 → 가방에 닮 → 친구 책 한 권 끝까지 → 섬 2 여는 영상까지. 캡처 스무 장(walk-65). 이 길에서 깨지는 것을 모두 고친다.
9) D2 가지(feat/play-world, 새 재료 일흔넷 · 놀이 다섯의 새 그림 · 굽는 도구)를 합친다. Codex 그림 세션의 굿즈 섬 2(play-codex-out/goods-isl2, 만드는 중) · 친구 자란 모습(friends-motion-b2, 스무 명 끝남)은 끝난 것부터 Storage 로.
10) 남은 것: 섬 5 · 6 낱말 판 words-01..07(D3 이 그린다) · 섬 4~6 친구 소리 연결 · tmpdump 는 지우지 말고 경로와 크기만 기록에 적는다(삭제는 사용자에게 묻는다).
검사: test:play, tsc, next build.

더함(01:20):
11) Codex 코드 다시 보기가 나왔다(D:/workspace/projects/vocaflow/play-codex-out/review-code/REPORT-2.md). 맨 앞 둘부터 고친다: ① 비밀번호를 확인하기 전에 「기기 녹음 전체 삭제」가 열린다 → 다시 인증 뒤로 ② 이미 받은 권한으로 화면을 다시 열면 10분이 지나도 화면이 닫히지 않는다(서버는 막지만 화면이 남는다) → 화면도 만료에 맞춰 닫는다. 02 의 「잠금이 기기 공통이고 저장소 오류 때 열림으로 읽는다 · 삭제가 다른 탭에 막혀도 완료로 본다」도 고친다(오류 때는 잠김으로). 옛 친구 도감에 남은 한국어, 그리고 보고서의 친구 책 · 빛조각 · 가게 · 선실 절에 적힌 항목 전부.
12) Codex 움직임 세션이 M1~M3 을 끝냈다(가지 feat/play-codex-motion: 주인공의 걷기 · 달리기 · 뛰기 · 돌아보기 · 놀람 · 읽기와 효과 열둘, 친구 서른을 넘기는 길로, 개발 Storage video/play-motion/codex-motion/). D2 가 받아 합치면 통합 가지로 가져온다. D2 가 서 있으면 직접 feat/play-codex-motion 을 통합 가지에 합친다(충돌은 Codex 쪽을 살린다).
13) 친구 책 섬 3~6 검수도 나왔다(play-codex-out/review-books/REPORT-isl3~6.md). 앱 쪽 항목(쓰기 문항에서 「한 문장 쓰기」인데 예시가 두 문장으로 보이는 화면 등)을 고친다.

## 66차 (06:30 더함. 65차가 끝난 뒤 이어서)
14) Codex 움직임 세션이 M1~M6 을 끝내 로컬 main 에 합쳤다(b888ea7321). 통합 가지에 main 을 받아 시험을 돌린다. 이을 곳(Codex 가 「구현 담당」으로 남긴 것): 문항 뒤 buildGoodsMotion 의 collect() · 가게의 select(index) · skip() · 친구를 누르면 버릇 → 낱말(world/habits.json, 소리는 콘텐츠가 맵을 낸다) · 이야기 48장면과 섬 마침 → 항해의 이음.
15) 새 재료: 친구 자란 모습 서른(넘기는 길) · 추가 자세(play-codex-out/friends-extra) · 굿즈 섬 2 · 3(그림은 Storage 에 올라갔고 goods.json 은 올리기가 거부돼 로컬에 있다 → 저장소 쪽 목록으로 가져온다) · D3 의 섬 5 · 6 낱말 판 words-01..07 과 낱말 장면 낱장 56 · 단계 4 의 애니 결 쪽 221 · D1 의 둘째 책 섬 1(20쪽) · 항해 일기 24장 · 콘텐츠의 소리 맵(map-friends · map-narr-r41 · map-fbook-isl1~6, 게시판 §117).
16) 둘째 책(친구가 자란 뒤 열림, 네 쪽과 문항 둘)과 항해 일기(섬 마침 뒤 한 쪽)의 자리를 만든다.
17) Storage 가 json 올리기를 거부한다(Codex 그림 세션). 버킷의 허용 형식을 확인해 json 을 받게 하거나(개발 버킷 설정 변경은 한다), 목록은 저장소에 두는 것으로 정하고 적는다.
18) 걷기: PLAY_FRIENDS=1 로 섬 1 처음부터 섬 2 첫 레벨까지 한 번에(고르기 → 하루 학습 → 답 몸짓 → 친구 책 → 친구 함께함 → 가게 → 선실 → 승급 → 섬 마침 → 항해 → 섬 2). 캡처 서른 장(walk-66)과 걸린 시간. 깨진 것을 모두 고친다. 스위치를 끈 판이 지금과 같은지 한 번 더.
19) 운영으로 가기 전 점검표(M7 한 장)를 지금 상태로 다시 쓴다: 무엇이 스위치 뒤에 있고, 켜려면 무엇이 남았는지(사람 확인 · 패드 측정 · 소리 탈락 991 · 닮음 · main push).

더함(07:30):
20) 코드 세 번째 검수(play-codex-out/review-code/REPORT-3.md): 두 곳이 아직 남아 있다(다시 인증 전에 열리는 기기 녹음 전체 삭제: KidsApp.tsx 의 AdultDialog 에서 PlayGuardianAccount 가 PlayGuardianReauth 바깥 · 기존 권한으로 연 화면에 만료 타이머가 없음: guardian-grant 조회가 expiresAt 을 돌려주지 않음). 65차 기록을 쓰기 전에 이 둘을 닫는다.
21) Codex 움직임이 M7~M11 까지 로컬 main 에 합쳤다(ee1fccef2e): 답 몸짓 · 글 없는 시범 · 낱말 장면 · 친구 버릇 서른 · 둘째 책 · 승급의 등대지기 · 자라는 장면 · 섬 6 의 끝 · 항해 일기. 잇는 법은 Codex 가 docs/vocaflow-2.0/PLAY_MOTION_WIRING.md 로 낸다(M14). 나오면 그대로 따라 붙인다.
22) 콘텐츠 · D2 가 main 통합과 push 를 못 했다(조율 문서의 미커밋 변경 · 셸의 push 막힘). main 에서 조율 문서(inbox/ · 설계)를 커밋하고, feat/play-world 와 method-admin 가지를 대신 올린다.
23) 65차가 길어지고 있다(22:25 뒤 기록 없음). 지금까지 한 것을 먼저 기록으로 쓰고(한 것 · 남은 것) 이어 간다. 다른 세션들이 그 기록을 기다린다.
