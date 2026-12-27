# 움직임 공장 C 진행 기록

## 2026-12-27 · 게시판 4번 답 · 섬 1

어드민 24차에서 안내한 재사용 19문장 모두 확인했다. 재녹음 요청 없음. A의 기존 6편과 검토판·무음판은 보존했다. 아래 순서는 게시판 §4 기준이다.

| 유닛 | 책 ID 앞 8자 | 꾸러미 앞 8자 | 판 | 원화·clear 문장 | 재사용 쪽 |
|---|---|---|---|---|---|
| numbers | 11797e99 | 8e6cef95 | 3 | 6 | 3 |
| animals | 02ddcb49 | dfd4dfa3 | 2 | 7 | 3 |
| breakfast | 4f753288 | cadd01c1 | 2 | 7 | 1 |
| hands-help | ec2cae6b | 2e299f40 | 3 | 6 | 1 |
| colors | accd0950 | e62cd349 | 2 | 7 | 4, 5 |
| feet-go | e1e03e3a | 0e960fb1 | 3 | 6 | 1, 6 |
| sky-things | 09153631 | 08e4491e | 3 | 8 | 1, 2, 5 |
| my-room | a674b938 | 954f1ec1 | 3 | 6 | 1, 3, 4 |
| body-friends | 25a9c84a | 41a90264 | 2 | 7 | 1, 3, 4, 5, 6 |

- 어드민 44261b194의 r23/isl1-story-motion 시간표와 rows, swap-plan, audit-records 및 C 922441f61의 원화 manifest·WebP를 대조했다. 개발 DB에서 읽은 책·꾸러미 UUID·revision·elements_sha256과 narration_v2 문장 ID·쪽·원문·음원 SHA·길이·파일명을 묶어 고정했다. 재실행은 당시 스냅샷 기준이다. 판본 변경 시 새 대조가 필요하다.
- node scripts/play-world-c/audit.mjs 실행 결과 60쪽 원화 pass와 파일 SHA, 60개 clear 클립 GET 및 SHA 일치. 발행 표시가 달라진 6권은 release 전후 해시를 각각 재계산했다. R14 실제 응답 gemini-3.6-flash, 전수 청취·뜻 변경 0, clips_sha 일치. 원화 ai_review와 녹음 기록은 사람 검수가 아니다.

### One, Two, Three · numbers · 선택 시청 검토판 3

섬 1 유닛 3에서 one/two/three를 듣고 같은 물건이 몇 개인지 연결한다. 마지막 한 알과 두 알은 같은 재질이라 수의 차이에 집중할 수 있다. 동명 count-picnic은 제외했다. 등장인물이 없는 책이다. 하늘·바닥, 해·별·손잡이 안쪽을 뺀 컵·모자·달걀을 분리해 접힘축 두 곳과 가림·단면 명암·접촉 그림자를 적용했다. 각 장면은 책 원화로 끝난다. 동작 시작은 낭독에 맞춘 수동 연출 시점이며 단어별 강제 정렬 결과는 아니다.

- 로컬 art-src/game/story-c-numbers/review-v3/numbers.mp4 (SHA-256 cfedddcd6eb91d3457a443dc673cdc7eeeb528f1100bf07b9256fc0f5613e346), scripts/play-world-c/numbers.time.json. 1152×768, 30fps, 900프레임, 영상·오디오 각 30초. 검토판 1의 해 잔상과 달걀 경계, 2의 하늘 반복 무늬를 보정했다. 18프레임 표본 확인. PCM 6개 전체 원본 일치, AAC 복호 후 각 구간 파형 상관 0.9997 이상. 소리 추가 없음.
- 재제작은 전체 빌드와 겹치지 않을 때 node scripts/play-world-c/numbers.mjs review-v4 처럼 새 이름만 쓴다. 영상과 중간 파일은 로컬에만 둔다. 기존 MP4와 타 세션 미커밋물 변경 없음.
- A 확인 사항 — 오늘의 책 ID·꾸러미·판·해시 일치, 첫 독서 전 자발적 선택, 하루 재생 1회 이내, 다른 연출 포함 25% 이하일 때만 제안한다. 모자·컵·별 그림이 실제 질문과 겹친다. 독립 확인이 예정되면 영상 생략, 노출 후 같은 자료는 연습 전용이다. 줄인 동작은 같은 시간표에 완성 쪽만 쓴다. 거절·누락·오류는 책, 중간 종료는 책 또는 홈. 듣기 시간만 넘기고 독서·숙달·보상은 변경하지 않는다.
- node --test scripts/play-world-c/audit.test.mjs 14개 통과. 범위 ESLint no-undef·no-unused-vars 통과. Node·sharp·ffmpeg·Vitest 실행 파일 확인. JS 도구만 변경했다. 앱 등록·실제 수업 일차 연결·기기·아이 반응·실측 M5·독립 영상 판정·권리와 전달 경로 수용은 미확인이다. 다음 후보는 animals다. 그래픽2 신규 요청 없음.
- C 전용 커밋에 도구·시간표·이 기록만 포함한다. main 통합·push·DB 및 Storage 쓰기 없음.

## 2026-12-27 · 게시판 25번 답 · 책 복귀와 animals

- cc9e62f37의 numbers 검토판 3 및 시간표를 유지했다. MP4 SHA-256은 위 기록과 같다. 기존 offer에서 null·시간표 없음은 TypeError, 마지막 쪽만 남김·클립 SHA 변경은 movie로 재현했다. 이제 네 경우 모두 book이다.
- scripts/play-world-c/reading.mjs는 입력과 별개로 보관한 시간표의 SHA-256을 먼저 검사하고 책·꾸러미 ID, 판본, elements_sha256, 모든 쪽의 순서·문장·시작과 끝·원화와 음원 SHA를 대조한다. 손상 시 줄인 동작도 생략한다. leave(movie, seconds, destination, book)에 현재 책을 별도로 주면 영상이 사라져도 그 책으로 돌아간다. 알 수 없는 재생 시간은 0초로 두며 독립 근거로 쓰지 않는다. 앱은 책 선택을 보존하고 MP4 없음·디코더 오류 때 즉시 책·홈으로 복귀해야 한다.
- 섬 1 유닛 4 Is It a Bird? (02ddcb49-75c0-4e76-9ce9-0c4445373927, dfd4dfa3-e39c-45a5-85c4-70a4dff459b1 r2). 읽기 전 색과 동물 이름을 소리로 구분한다. 5쪽 질문이 끝난 뒤에만 6쪽의 물고기와 지느러미가 보인다. 실제 질문의 고양이·물고기·곰은 1·6·7쪽이다. numbers의 모자·컵·별은 4·3·2쪽이다. 두 권 모두 처음 이해했는지 확인할 날에는 영상을 열지 않는다.
- animals.mjs와 stage.mjs에서 원화별 바탕·동물 마스크·접지선·관절 영향 범위·눈·가림과 그림자 부품을 먼저 준비한다. 고양이 귀와 꼬리, 강아지 머리보다 늦게 따라오는 귀, 새의 날개와 깃, 소의 귀와 주둥이, 물고기의 꼬리와 지느러미, 봉제 곰의 무게가 가라앉는 움직임을 구분했다. 낭독을 바꾸거나 동물 소리를 추가하지 않았다. 1판의 강아지 귀 위 검은 잔상은 그림자 좌표와 배경 경계를 수정해 2판에서 확인했다. 원화로부터 계산한 영상용 마스크로, 새 독립 원화 납품은 없다.
- 검토판 2에서 7쪽 강조 시점과 눈 감기·쪽 넘김 표본을 확인했다. 발 아래 고정 영역과 줄인 동작의 원화 일치, 질문에서 다음 쪽으로 넘어가는 경계는 자동 시험했다. 원문 전체 PCM 일치, AAC 복호 후 7구간 최소 상관 0.999159. 연출 시점은 낭독을 따른 수동 값이며 단어 단위 정렬의 실측값은 아니다.

### 게시판 25번 후속 · 사용자 지시에 따른 나머지 7편

게시판 4번 순서로 이어갔다. 아래 파일은 C 폴더의 art-src/game/story-c-next/<유닛>-review-v<판>/<유닛>.mp4이며 시간표는 scripts/play-world-c/<유닛>.time.json이다. MP4는 모두 로컬 검토용으로 보존했다.

| 유닛 | 검토판 | 관찰할 뜻과 장면 | 개발 DB 질문과 겹치는 쪽 | 영상 SHA-256 |
|---|---|---|---|---|
| animals | 2 | 동물의 이름과 색, 질문 뒤 지느러미 | 1·6·7 | 46319bec09be59f1eea4701b8fb49cb0ab9d76f739f32c575a2702f0368e6803 |
| breakfast | 2 | 음식 이름과 그림, my와 our | 3·2·4 | 54faae10f73ebb224832d319a2dc798a413a295a1162236b3d7fd1d9097372b2 |
| hands-help | 2 | arm과 hand, up의 방향 | 4·2·5 | 646d4c8c074c46ff821cb73ef9cf41afd66fd325b18c3f4617637fede7496dae |
| colors | 2 | 한 쪽 세 색의 발화 순서 | 5·6·2 | 3308a1f485882b3d7080102e1d5fbd466d5564a58357cb49a4ae7a783bdabb4e |
| feet-go | 1 | leg·foot과 달리기·앉기 자세 | 5·6·4 | 2eb3bf7d913a5a3e610da76942655c111a66a510784f193639dac4564e617b88 |
| sky-things | 1 | 하늘의 사물과 마지막 egg | 5·6·8 | 21a5ddab644f65f07f7a656a6e19cbc839e24b4961c7dbbc9b727b8b719676f5 |
| my-room | 1 | 물건 이름과 상자 곁의 고양이 | 1·3·5 | b9de6fd08822ee3d04cf32bd48ee5506d0525b6585694751c315cc586667d089 |
| body-friends | 1 | 눈·귀·입, 마지막 손과 발 순서 | 4·6·3 | 6d819ef3db0d43ce8f365ad603f690fd36b6e39431441b20a13ab94b45c7d02f |

- 핍은 기존 cutout/pip/rig.json 관절을 쪽 자세에 맞췄다. 원화에 있는 자세 안에서 움직이며 전신 달리기 주기나 새 사건을 추가하지 않았다. breakfast·hands-help·colors의 종이 명암이 밝게 날아가던 부분을 2판에서 낮췄다. 다른 제목 재제작도 전체 빌드와 겹치지 않게 node scripts/play-world-c/produce.mjs animals review-v3처럼 새 경로만 사용한다.
- 9편 모두 ffprobe 1152×768, 900프레임, 영상·음성 각 30초, 출력 시간표와 저장소 시간표 일치. 신규 8편 54문장 원음 바이트와 시간별 PCM 대조, 복호 후 최소 상관 0.99907 이상. 모든 쪽 강조 시점 표본 확인. node --test scripts/play-world-c/*.test.mjs 36개 통과, 변경 JS 범위 ESLint(no-undef·no-unused-vars) 및 git diff --check 통과.
- A는 독립 확인 예정이면 생략하고 이미 노출된 같은 내용은 연습으로만 넘긴다. 첫 독서 도중 진입·자동 반복 금지, 하루 총 연출 25% 이내, 거절·오류 때 책 유지. 줄인 동작은 시간표에 맞춘 정지 원화다. 실제 앱에서 이 조건을 연결한 결과·수업 일차·실기기·실측 M5·아이 이해·영상 독립 판정 및 전달 승인은 미확인이다. 앱 등록·발행·DB 및 Storage 쓰기·main 통합·push 없음. C 전용 커밋에 도구와 시간표, 기록만 포함한다.

## 2026-12-27 · 게시판 29번 답 · 오늘의 책 연결 및 공급 검토

### 정정과 듣기

01ceb7ca2의 영상·시간표를 그대로 보존했다. 기존 61·55는 권별 검증 뒤 기록에 합계를 1 크게 적은 오류다. 당시 시험은 각 권의 길이와 19개 재사용 요청만 검사했다. 어느 한 권을 중복 계수했다는 근거는 없다. 6문장 4권(numbers·hands-help·feet-go·my-room), 7문장 4권(animals·breakfast·colors·body-friends), 8문장 1권(sky-things)의 합계는 60, numbers를 빼면 54다. 위 과거 기록의 합계도 바로잡았다. 회귀 시험은 이 분포와 권수·문장 합·재사용 19건을 따로 검사한다.

- scripts/play-world-c/reading.mjs의 숫자 인자는 처음부터 끊김 없이 본 초다. 탐색·재청취는 Playback으로 넘긴다. 앱 코드는 apps/web/src/components/kids/papercut/motion/story-theatre/playback.ts다. Node 도구를 클라이언트에서 가져오지 않는다.
- finishStory는 기존 watchResult를 호출한다. playedMs에는 실제 들린 매체 구간만 넣는다. 발화 교집합을 합친 뒤 내림한다. 실패 전 확인한 구간만 유지하고 실패 뒤 무음은 제외한다. displayedMs는 정지를 제외하고 무음·반복을 포함한 누적 연출 시간이다. numbers 전체 발화 17.712875초 → 듣기 17초, M5 30초. 시간만으로 노출 여부를 알 수 없으면 실제 그림을 본 경우 exposed를 true로 준다. 실제 노출 후 shownToday·practiceOnly를 유지하고 같은 자료의 첫 응답을 독립 근거로 쓰지 않는다. 제안·거절만으로 사용 처리하지 않는다. 독서·별·계단·숙달 기록 경로 없음.

### 앱 §32와 어드민 §31

- 검토 자료는 같은 디렉터리 intake.json이다. A 검토 목록 f71b02bc…를 읽고 개발 DB의 15권 책·꾸러미·판·내용 SHA·상태·낭독 문장·그림 SHA·실제 질문 정답 쪽을 읽기 전용으로 대조했다. scripts/play-world-c/dev-editions.json은 그 시점의 지문이다. node scripts/play-world-c/supply.mjs는 고정본을 다시 대조한다. 배포 직전에는 어드민이 최신 DB를 재확인해야 한다. 원본 위치 source, 후보 object, 바이트·SHA, 문장별 밀리초, 음원·원화, 중복 질문 쪽, R14·권리·판정을 분리했다.
- 15편 71,669,324바이트, 그중 C 9편 36,602,355바이트. 영상명·대상 키·영상 SHA·책·꾸러미 중복 0. 기존 6편 37문장과 C 9편 60문장은 별도다. 97장면 중 확인 가능한 95개 clear WAV를 실제 GET·해시 대조하고 MP4 복호 음성과 비교했다. 밀리초 반올림 오차 ±2ms 내 표본 상관 최저 0.9991. 이는 음성 정렬 확인이며 독립 영상 판정이 아니다.
- R14·개발판 대조 14편은 move-together, big-small, dress-up, warm-cold, feelings와 위 C 9편이다. my-family(f36fe08b r2)는 release 없음, R14 기록 없음, 현재 narration_v2 4·5쪽 clear 없음. 영상에 든 소리만으로 누락을 채우지 않았다. §31에서 같은 판본의 검증 근거를 확인할 때까지 제외한다. 기존 19문장의 재요청은 없다.
- **승인 최종본 0편**. 15편 모두 영상 독립 판정 NEW_FLOOR_PENDING, 공개 권리 미확인. approvedFiles는 비어 있다. intake는 업로드 명령이나 승인 근거로 쓸 수 없다. 앱이 승인과 GET SHA를 확인한 뒤 해당 판본에만 AcceptedFile을 별도 공급한다. 동일 키 재업로드·덮어쓰기 없음. C의 DB·Storage 쓰기, 앱 등록, main 통합, push 없음.
- 앱 진입은 현재 책과 selectStory의 판본·내용 SHA, 영상 SHA·크기·키, 공개 권리·독립 판정·GET, 명시 선택, 독립 확인 없음, 첫 읽기 전, 하루 미시청과 연출 합계 25% 이내가 모두 맞는 경우다. null이면 바로 책이다. movie는 반환된 story 한 편만 PlayWatchStory의 stories에 넣고 base는 v1까지 준다. still-pages는 같은 원화와 검증 낭독만 사용한다. 문장 시간표와 장면이 없으면 책으로 돌아간다. 실제 앱에서 재생 구간과 누적 화면 시간은 종료 전에 따로 수집해야 한다. 기존 onEnd의 두 값만으로는 M5를 알 수 없다. 실패·건너뛰기 시 책/홈을 유지한다.

### 화면·표현 및 검증

- R41 첨부 기준 e38ca7b0…의 SHA와 화면을 확인했다. 실제 MP4 97장면의 발화 중 프레임을 보고 말과 생쥐의 확대, 가족 수 세기, 머리카락, 컵 등장 장면은 시작·발화 끝·장면 끝도 확인했다. 접지·가림·재료·화면 전환을 표본에서 살폈다. 새 결함이 확인되지 않아 영상 재제작 없음. 앞 판정을 R41 통과로 올리지 않는다.
- ShadowTheatre.tsx는 오늘의 책을 다 읽은 뒤 같은 책에서 순서가 검증되는 세 그림으로만 연다. 5는 차례 놓기와 놓은 차례 공연, 6·열린 바다는 그림을 움직이며 말하고 선택한 경우에만 기존 검증 첫머리 듣기, 이후 그림과 질문에 답한다. 6 후반 여부는 앱 교육과정의 lateIslandSix로 받고 열린 바다와 함께 직접 입력한다. 앞 구간은 기존 retellWriteFrame의 섞은 조각을 쓴다. 쓰기 재료나 질문이 없으면 억지로 만들지 않는다. 장면에 연결된 허용 문장만 다시 공연하며 다른 글도 수정 없이 화면 책갈피에 둔다. 글은 종료 시 사라지고 녹음·채점·서버 전송 없음. assisted는 도움·재시도·선행 노출·조각 사용 구분용이며 말하기 성공 판정이 아니다.
- Node 38개, Vitest 6파일 93개 통과. watch-handoff.test.tsx는 가상 수용 자료와 기존 PlayWatchStory에서 정상·거절·실패·탈출·재진입을 시험한다. 범위 TypeScript, ESLint, 스타일 스캔, 공급 검증 통과. node scripts/play-world-c/theatre-screen.mjs는 가로 1180×820·1024×768에서 실제 Chrome 격리 컴포넌트로 5단계·64px 버튼·Tab·터치·종료를 검사했다. 작은 화면은 줄인 동작이다. 장면 그림은 기존 원화를 사용한 시험용 구성으로 실제 섬 6 책 배정과 다르다.
- 앱 실제 연결·실계정·실제 기기·일일 M5 실측·학습 효과·영상 공개 권리·제작과 독립된 R41 판정은 미확인이다. §32가 앱 수용과 로컬 통합을 담당한다. C의 도구·자료·전용 컴포넌트·시험과 이 기록만 같은 커밋에 담는다.

## §35 답변 · §33 공동 지시 · 2026-12-27

### 앱 §38, 어드민 §37에 전달

- c02461504 이후 C 전용 경로만 변경. apps/web/src/components/kids/papercut/motion/story-theatre/server/intake.json은 비공개 검토 후보 15편 69,105,338바이트다. 승인·적용 목록 server/approvals.json은 0편이다. 신규 업로드 0건, 중복 업로드 금지. 공급 경로는 C 작업 폴더 기준 source, 목적지는 play-story-anim의 object, video/mp4, 10,485,760바이트 이하. scripts/play-world-c/supply-lock.json에서 기존 목록의 지문과 교체 전 두 원본을 추적한다. MP4와 중간물은 C 로컬에 보존한다. 원본을 덮어쓰지 않았다.
- node scripts/play-world-c/supply.mjs로 고정 입력과 원본 영상을 대조한다. A 미추적 파일 의존 제거. 개발 DB 재조회에서 15권의 책·꾸러미·판본·내용·상태·문장 ID와 시각·그림·질문 정답 쪽 지문이 dev-editions.json과 일치했다. 기존 6권 37문장과 C 9권 60문장, 총 97문장. 14권 dev 및 R14. 95개 clear 음원의 SHA와 실제 AAC 정렬 대조, 표본 상관 최저 0.9990. my-family 판 2 f36fe08b는 4·5쪽 clear 없음, release 및 R14 없음. 어드민이 같은 판을 재확인할 때까지 제외. 영상의 소리로 누락을 채우지 않는다.
- adminCommit 44261b1942, artCommit 922441f610. scripts/play-world-c/reviews-35.json과 server/intake.json을 storyId와 동영상 SHA로 결합하면 판정 시점, 판본, 원화·낭독 SHA와 R14, 시간표, 질문 쪽을 추적할 수 있다. 원화는 apps/web/public/kids/papercut/story/<storyId>/p<쪽>.webp, 낭독 출처는 audit.mjs의 고정 어드민 자료와 clear. 기존 원화 판정이나 녹음 허용만으로 영상 공개 권리를 부여하지 않았다.
- 제작자가 MP4에서 복호한 영어를 청취하고 장면별 시각과 대조했다. 독립 검토자 A·B는 영상 표본만 판정했다. 선택 모델과 실제 응답명(null·null)을 분리했다. 실제 화면, 두 판정자의 연속 동작·소리 동기 확인과 공개 권리 모두 미완료. 독립 판정 통과 0편. 앱의 SQL·업로드 승인 대상으로 제출할 객체 없음. 이후 해당 SHA의 권리와 양쪽 판정이 충족되는 소량부터 앱이 승인 범위를 확인한다. 동일 바이트 생략, 다른 바이트 중단. GET 바이트·MIME·SHA·Range와 중간 재생을 확인한 뒤에만 승인 목록에 등록한다.

### 그래픽과 동작

- numbers 검토판 3 보존. 4판에서 눌린 모자·알의 개수는 복원됐으나 22·27초 수평 경계가 보였다. 5판 외곽 잔상과 6판 배경 빛 번짐을 수정했다. 7판은 접점 고정, 시차가 있는 굽힘과 원화 마스크 안의 반사광, 접지 그림자를 사용했다. A·B는 달걀 1→2와 윤곽을 재확인했다. 30초 900프레임, 기존 numbers.time.json 유지. art-src/game/story-c-numbers/review-v7/numbers.mp4 → v1/numbers-r3-4a36267b27896735.mp4, 2,015,323바이트.
- dress-up의 원화는 1쪽 머리 근접, 2쪽 모자 단독, 4쪽 신발 한 켤레다. 잘린 얼굴 합성과 신발 겹침을 제거하고 손목·머리카락·모자챙·양쪽 끈·가방 손잡이를 분리했다. 두 검토자가 2·4쪽 재확인. 신발 발화 종료 18.608초, 가방 전환 19.4초. art-src/game/story-c-next/dress-up-review-v1/dress-up.mp4 → v1/dress-up-r3-08cfb16fb9f1a60b.mp4, 3,571,847바이트. 30초 시간표 dress-up.time.json. 두 교체판 모두 공개 보류.
- 움직임 후보 | animals 판 2 5·6쪽 | 새와 물고기의 구별 | 19.9~24.66초 원화 자체에 펼친 날개처럼 보이는 지느러미가 있다. 질문에서 답을 예고하지 않도록 그대로 보존했다. B가 정체성 혼동으로 FAIL. A에 원화 의도와 두 쪽의 일관성 재판정 요청 | art-src/game/story-c-next/animals-review-v2/animals.mp4, 서버 원장 참조.
- node scripts/play-world-c/motion-check.mjs로 15편 13,719프레임을 디코딩했다. 축소 후 인접 프레임의 밝기 차 6 이상인 픽셀이 없던 breakfast 4쪽, colors 6쪽, sky-things 7쪽은 원래 해상도에서 발화 시작과 강조 시점 사이 각각 46,420·62,835·111,782픽셀 변화가 있었다. 변화량으로 동작의 자연스러움을 판정하지 않는다. 달리기 접지, 빵과 입 접촉, 팔꿈치 전환 등 표본으로 부족한 부분은 파일별 보류 사유에 남겼다.

### 독서·표현 연결과 개발 재현

- 앱 서버는 선택한 오늘의 책과 같은 bookId, bundleId, revision, elementsSha256 및 현재 Day로 server/select.ts의 forSelectedBook만 호출한다. 허용 목록이 비었거나 중복, 거절, 이미 노출, 독립 확인, 독서 시작 후, M5 초과, 자료 불일치면 null로 즉시 책을 연다. 화면에는 승인된 단일 WatchStory와 mode만 보낸다. C의 playback.ts와 ShadowTheatre.tsx는 브라우저 번들에서 원장과 과거 6편 카탈로그를 가져오지 않는다. 앱의 기존 PlayWatchStory에서 참조하는 watch-story.ts 값 가져오기는 앱 통합 시 별도 점검이 필요하다.
- 재생 전 시청 표시 금지. 실패·스킵·중단은 책 또는 홈으로 돌아간다. finishStory에는 실제 들린 playedMs 구간만 주고 무음·반복 포함 화면 표시량은 displayedMs로 따로 준다. numbers는 발화 17.712875초에서 17초 산입, 연출 30초. 노출 뒤 같은 내용은 연습. 영상만으로 독서·숙달·별·최초 응답을 기록하지 않는다.
- 개발 DB의 retell 3장인 dev 네 권은 Everyone Eats r2(2·8·12쪽), Visiting grandmother r1(3·11·18), Same Same or Different r2(1·13·17), Whose Voice is This? r2(2·6·10). 그림별 원본 쪽 매칭은 모두 1건이다. URL을 쪽별 시험 경로로 대체하고 실제 키워드·대체문·문형으로 retellStepsFor를 실행했다. 4권 모두 섬 5 차례, 6·7 말하기 가능. 세 번째 책은 조각 문형 불충족. 네 권의 한국어 선택형 질문을 영어 쓰기에 전용하지 않았다. 검증된 장면별 영어 질문이 없어 실제 쓰기 배정은 보류한다. 책 level 2로 학습자 섬을 추정하지 않는다.
- 실제 오늘의 책을 다 읽은 뒤에만 readFinished와 해당 완독 기록 completed의 bookId·revision, 학습자의 island·lateIslandSix·priorExposure를 전달한다. 같은 그림 반복·원본 순서 불명·다른 판·추가 책은 생략한다. 섬 5는 차례까지, 섬 6 전반은 말하기 뒤 장면에 허용된 조각, 후반과 열린 바다는 자기 문장 입력. 질문이 없으면 말하기에서 종료한다. 도움·다시 시도·선행 노출·조각 사용 구분. 원문 대체문이 정답 문장으로 노출되지 않도록 긴 문장 대신 그림 식별자를 사용한다. 녹음·서버 전송·자동 채점 없음.
- node scripts/play-world-c/theatre-screen.mjs는 공용 브라우저 잠금이 비었을 때 C 전용 Chrome 격리 화면을 열어 1180×820 일반·1024×768 움직임 줄이기에서 5단계와 64px 터치, Tab, 복귀를 확인한다. cat·dog·bird 순서와 질문은 시험 전용이다. 실제 학습자 배정, 앱 전체 수업·실기기·학습 효과와 로컬 main 수용은 확인하지 않았다.
- Node 43개, Vitest 6파일 99개 통과. 범위 타입 오류 0, 웹 및 스크립트 ESLint, 스타일 스캔과 공급 대조 통과. watch-handoff.test.tsx는 시험 승인과 실제 빈 목록에서 정상·거절·실패·재진입·미디어 요청 0건을 분리한다. 커밋은 이 §35 기록과 C 전용 변경을 함께 담는다.

## §40·§42 답 — 2026-12-27 · e887dcbc7 이후

### 오늘의 책을 끝낸 뒤 표현

- 개발 DB를 읽기 전용으로 대조했다. Everyone Eats 판 2의 2·8·12쪽, Visiting grandmother 판 1의 3·11·18쪽, Same Same or Different 판 2의 1·13·17쪽, Whose Voice is This? 판 2의 2·6·10쪽을 사용한다. 세 번째 책은 빈 쪽 12·18 제외 후 화면 순서가 1·12·16이다. 책·꾸러미 ID, 판, 내용 SHA, 실제 쪽과 그림별 낱말은 story-theatre/server/editions.json에 고정했다.
- 앱 §45. 기존 책장과 오늘 배정 조건을 통과한 뒤 서버에서 planForTodayBook(book, edition)을 호출한다. 클라이언트에는 그 한 권의 plan만 넘긴다. PlayTodayBook에서 질문을 마치고 기존 기기별 재방문 검사를 거친 자리에서 TodayBookTheatre에 plan, book, readFinished, 방금 완독한 completed의 bookId·revision, 실제 island·lateIslandSix, source, priorExposure, reduced, onExit와 평소 책 마침 화면 fallback을 준다. onRecord 호출 자체로 저장 성공이나 판본을 추정하지 않는다. 완독 근거가 아직 없거나 판·그림·순서가 어긋나면 바로 마친다. 이 경로로 표현 기회를 소비하지 않는다.
- 섬 5는 세 장면 차례를 정하고 확인한다. 섬 6부터 자기 말로 설명한다. 전반부에는 첫 장면에 맞는 승인 문형과 정확한 허용 문장이 함께 있는 세 권만 말한 뒤 조각을 쓴다. 세 번째 책은 조립을 생략한다. 후반·열린 바다의 자유 쓰기는 적격 영어 질문이 있을 때만 가능하다. 네 권 모두 현재 영어 질문이 없어 말하기까지다. 모범 답을 앞서 보여주거나 한국어 선택형을 바꾸지 않았다. 도움·재시도·앞서 본 내용·조각 사용은 독립 표현과 구분하며 점수·보상·녹음을 만들지 않는다.
- 4권 × 4단계로 실제 PlayTodayBook과 읽기 컴포넌트에서 첫 쪽부터 마지막 쪽까지 넘겼다. 영상 요청 0, 기록 콜백 1회, 표현 후 복귀 1회. 기존 PaperTodayRetell 자리에 C 컴포넌트를 넣는 시험에서 읽기 기록 응답, 미디어와 서버 전송은 모의 처리했다. 실제 학생 배정이나 저장 검증이 아니다. 판·내용·그림·허용 문장 불일치 및 마침 복귀 포함 24개. 별도 Chrome 극장 시험은 1180×820 일반과 1024×768 움직임 줄이기에서 다섯 단계·터치·복귀를 확인했다.
- 어드민 §44 요청 | 네 권은 draft/dev, level 2다. play_book_reads에서 해당 4권 기록 0건이며 이 테이블에는 판 번호도 없다. 네 권 모두 현재 책장 변환에 필요한 motto_questions와 read_aloud가 없다. 첫 책에만 narration과 narration_v2가 있다. 실제 배정 전 읽기 자료, 판이 묶인 완독 근거, 적격 장면별 영어 질문, 세 번째 책 문형을 확인해 달라. 섬 1 기본 과정에서 섬 5 이후 단계로 강제 진입시키지 않았다.

### 영상별 확인과 수정

- 최종 15편 71,366,748바이트. scripts/play-world-c/supply-lock.json의 source·object·sha256·bytes와 story-theatre/server/intake.json의 책·꾸러미·판·내용·질문 쪽·원화·음원·문장별 시각을 맞췄다. 7편 교체본과 직전 후보는 다른 키다. reviews-35.json 및 원본 MP4를 보존하고 reviews-42.json에 판별 SHA·이전 판정 연결과 남은 결함을 기록했다. MP4 및 제작 중간물은 C 로컬에 있다.
- animals 검토 4. 원화 가장자리 이중 윤곽을 줄이고 배경과 눈꺼풀·귀·턱·꼬리·관절을 따로 제어했다. 5쪽 질문 “Is it a bird?”가 끝난 뒤에만 21.39초부터 가까운 지느러미를 접고 65ms 뒤 먼 쪽을 접는다. 6쪽 “It is a fish!” 전에는 같은 방향과 색·꼬리·비늘을 유지하고 지느러미 끝을 늦게 푼다. 두 검토자는 같은 물고기로 읽었다. 5쪽부터 꼬리와 비늘이 단서가 되며 쪽 전환에서 크기·위치 차이가 남는다. 이전 FAIL 유지.
- 그래픽2 §43 요청 | animals 5→6쪽 원본 보존. 물고기 눈과 꼬리 뿌리의 위치, 비늘 무늬를 맞춘 몸통과 앞뒤 지느러미를 별도 판으로 검토해 달라. 뒤 지느러미 → 몸통 → 앞 지느러미 순으로 가린다. 5쪽 단서를 줄이되 새가 물고기로 바뀌거나 질문 중 답이 드러나면 사용하지 않는다.
- hands-help 검토 3은 팔 뒤 배경을 복원하고 두 번의 Up에 맞춰 팔꿈치와 손을 편다. 컵과 케이크를 보는 장면에 잡는 사건을 추가하지 않았다. feet-go 검토 3은 기존 핍 부품 SHA를 대조한 뒤 두 다리·가림·접지 그림자를 나눴다. 교대 보폭은 보이나 발이 겹칠 때 체중을 받는 쪽의 식별은 보류다. body-friends 검토 3은 눈꺼풀과 양눈 조명, 입술을 분리했다. 손에서 발로 넘어가는 쪽 가림을 재확인해야 한다.
- colors 검토 4는 각 색에 순서대로 빛이 지나가고 흰 원에는 회색 음영이 보인다. breakfast 검토 4는 물을 통해 탁자 경계가 굴절돼 우유와 구분된다. 검토자 한 명은 수평 경계가 강하다고 봤다. big-small 검토 1은 착지 뒤 작은 상자로 초점을 옮겼다. AAC 패킷은 동일하다. 28~30초 말 다리 일부 잘림은 보류다. move-together는 약 19초 빵과 입의 접점과 자국을 원본 확대 대조했다. 독립 연속 판정 전까지 원본 유지. 다른 편은 기존 판을 유지했다.
- 개발 DB 15권 재조회 결과 기존 판·내용·질문·원화와 낭독 대조본 차이 0. 기존 6편 37문장과 C 9편 60문장 중 95개 clear의 음원과 MP4 AAC 대조 최저 상관 0.9990. dev 및 R14 14편. my-family 판 2의 4·5쪽은 clear 없음, 어드민 확인 전 제외. 15편 13,719프레임을 디코딩했다. 축소본 연속 프레임에서 변화가 작았던 8구간도 원해상도에서 발화 시작과 강조 시점 간 밝기 차 6 이상이 25,108~272,758픽셀이었다. 변화량은 의미·접지·자연스러움의 통과 근거로 쓰지 않았다.

### 앱 §45·어드민 §44 인수 상태

- numbers 영상 검토 7판(책 판 3)은 v1/numbers-r3-4a36267b27896735.mp4, 2,015,323바이트다. dress-up은 v1/dress-up-r3-08cfb16fb9f1a60b.mp4, 3,571,847바이트다. 두 영상은 전판 그대로다. 독립 표본 두 건에서 숫자별 윤곽·그림자와 모자·노란 신발 두 짝이 구분됐다. 검토자들은 실제 청취를 할 수 없었고 실제 응답 모델명도 확인되지 않았다. 정지·시간 간격 표본과 자동 재생 검증을 두 독립 검토자의 연속 시청·청취로 인정하지 않았다.
- 15권 모두 개발 DB library_books.license는 Vocaflow original (own work), copyright_safe_in_kr는 false였다. 도서 메타데이터만으로 영상 공개를 허가하지 않는다. 영상 공개 권리 근거 및 두 독립 동작·청취 판정이 모두 갖춰진 편은 0이다. node scripts/play-world-c/storage-plan.mjs는 첫 두 후보의 판·파일·권리·검토 근거를 대조해 업로드 전 목록만 출력한다. 현재 objects는 빈 배열이다. server/approvals.json의 GET 검증 후 허용 파일도 0이다.
- 앱만 승인 범위 내 신규 객체를 다룬다. play-story-anim, video/mp4, overwrite false. 실제 객체와 동일 바이트는 건너뛰고 같은 키의 다른 바이트는 중단한다. 전체 GET SHA·용량·MIME·Range와 중간 재생을 확인한 후 별도 허용한다. C는 SQL 적용·업로드·main 통합·push를 하지 않았다.
- node scripts/play-world-c/player-screen.mjs 뒤에 유닛명들을 나열한다. 실제 PlayWatchStory와 화면용 단일 자료, 로컬 바이트 Range 응답을 쓴다. 앱 상위 길게 누르기와 부모 복귀 화면은 시험용이다. 첫 요청 실패 때 표시·듣기 0, 노출·연습 false. 정상 종료는 표시와 발화 교집합을 각각 계산하고 노출·연습 true다. 실제 책 완독으로 기록하지 않는다.
- Chrome 1배속 재생 14편. 각 편의 자막 순서, 음소거 해제 상태의 AAC 디코딩, 끝까지 재생, 복귀 신호를 확인했다. 표시 30초인 영상의 듣기 산입은 numbers 17초, dress-up 19초, animals 18초, feet-go 16초, hands-help 19초, breakfast 13초, colors 23초, body-friends 17초, my-room 15초, sky-things 15초, warm-cold 20초였다. 그 밖의 표시/듣기는 big-small 34.1/20초, move-together 32/14초, feelings 31.4/20초다. my-family는 검증 누락으로 재생 시험에서 제외했다.
- 주의. C 전용 브라우저 번들에는 이전 카탈로그가 없다. PlayWatchStory를 포함한 실제 빌드 그래프에는 watch-stories.json이 남아 있다. 앱 통합 작업본에서도 WATCH_STORIES 기본값, PlayTodayBook의 재생 전 markWatchSeen, 기존 PaperTodayRetell 연결이 보인다. 앱은 기본 목록 및 값 가져오기를 분리하고 실제 노출 뒤에만 표시하며 거절·오류에는 책을 유지해야 한다. C에서 앱 소유 경로를 바꾸지 않았다.
- Node 48개, Vitest 7파일 123개, 범위 TypeScript 진단 0건, 웹·스크립트 ESLint와 스타일 검사, supply.mjs 대조 통과. 실제 Play 계정·기기·하루 전체 M5와 300초 M6·학습자 이해·통합 수용은 미확인이다.
