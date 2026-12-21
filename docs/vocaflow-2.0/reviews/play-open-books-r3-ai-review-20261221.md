# 열리는 책 3차 독립 검토 · ai_review

2026-12-21 · Codex 독립 검토 · 제작자 Claude와 별도. 지시문 CLAUDE_CODE_PLAY_OPEN_BOOKS_ROUND3_INSTRUCTION.md 52–57행 기준. feat/play-method-admin의 검토 시점 HEAD는 5d38a2b3ca399e081d2c3ac4cb05070afbc7a706이다. 아래 진행 문서는 docs/vocaflow-2.0/PLAY_ADMIN_PROGRESS.md를 뜻한다.

## 1. 그림과 본문 PASS · 아는 낱말 계산 PASS

ac6cce777의 scripts/play/own-stories/stories-passed-20261221.json에서 stories 배열 순서를 고정하고 Python random.Random(20261221).sample(range(30), 10)으로 비복원 추출했다. 아래 번호는 1부터 센다. approval-ma/insert.sql의 illustrations 순서대로 books-out/pages/<id>/<sha256>.webp를 쪽마다 직접 열어 축소해 살폈다. 59쪽 모두 파일 SHA-256, idx, alt와 본문이 일치했다. 반복 그림도 쪽별로 포함했다. 표의 줄은 각각 JSON의 id와 SQL의 행이며 해시는 쪽 순서대로 앞 8자리다.

|번호·id|JSON / SQL|쪽별 그림 대조 결과|그림 SHA-256|
|---|---|---|---|
|2 curriculum-colors|94 / 5|PASS 빨강·파랑 → 노랑·초록 → 주황·분홍 → 갈색·검정 → 흰 물감 → 노란 해가 한 장면에 있다.|b54792be ×6|
|22 island-one-look-listen|1591 / 25|PASS 눈, 귀, 입, 머리카락, 손, 마지막 얼굴의 양눈·양귀·입이 보인다.|a8d2c88a 65edc632 a3ecbb86 9243375d e6cefa5c e88395ca|
|3 curriculum-numbers|158 / 6|PASS 모자 하나와 컵 세 개. 2~3쪽은 focus가 지정한 위쪽 한 개, 이어 왼쪽 아래까지 두 개를 짚는 누적 세기로 읽었다. 4~5쪽은 세 개 전부다.|599291e5 ×5|
|29 island-one-opposite-play|2135 / 32|PASS 위·아래 화살표, 큰·작은 상자, 김 나는 컵, 눈송이와 파란 모자, 마지막 추위와 뜨거운 컵의 대비가 맞다.|b9bef874 f21f553d a23aeb18 9e9b34d4 76561a26 a26bb1a8 698adab0|
|15 island-one-animal-homes|1040 / 18|PASS 고양이·상자, 새·나무, 물고기·물, 개·침대, 생쥐·신발, 소·말이 각각 보인다.|55eed28c a5febcd6 f2516137 75e7f329 1dbbbe87 6a6cb79f|
|18 island-one-garden-trip|1270 / 21|PASS 빨간 차, 웃는 아빠, 초록 나무, 노란 새, 노란 해, 비와 달리는 아이가 맞다.|9ee52975 5606fbfb dc688b74 530469b0 415cccaa bebb8f58|
|28 island-one-animal-sounds|2063 / 31|PASS 갈색 곰, 노란 새, 말, 생쥐, 물고기, 소가 맞다. 말과 생쥐는 독립 그림이라 실제 크기 차이를 그림만으로 비교하기 어렵다.|42d4ec0b 530469b0 f8cf1e6e e0e16177 c22fafce 4a4ae77a|
|8 island-one-body-friends|490 / 11|PASS 머리, 눈, 귀, 입, 손, 발, 얼굴 전체 순서가 맞다.|e88395ca a8d2c88a 65edc632 a3ecbb86 e6cefa5c 2b593c71 e88395ca|
|23 island-one-snack-party|1664 / 26|PASS 빵, 우유, 물, 달걀, 케이크, 빵 먹는 아이와 웃는 얼굴. 4쪽 달걀 하나는 일반적 선호를 말하는 eggs의 예시다.|b61dc075 7621da96 2f5da3c5 65b89696 ca1380d2 bbd67b3a|
|5 pip-snack|285 / 8|PASS 빵과 컵, 우유를 따르는 장면과 웃는 아빠, 함께 빵을 먹는 모습, 우유가 든 컵을 들고 마시는 장면이 이어진다.|99b76d73 f57470c9 52e5eb2f c8f154d0|

숫자 책은 2~3쪽에도 컵 세 개가 모두 보인다. 하나·둘을 짚어 주는 전제에서 맞으며 독자가 그림만 보고 전체 개수를 답하면 둘 다 셋이다. 실제 화면에서 focus가 표시되는지는 검토하지 않았다.

### 두 편 손계산

known-ratio.mjs 18–46, 49–61, 68–73행을 읽고 --known의 누적 목록과 본문을 대조했다. 유닛까지의 wordIds와 코스·퀴즈 word/answer에 선언한 사이트 워드 최대 네 개를 합친다. 소문자로 바꾸고 문장부호를 제외하며 반복도 매번 센다. -es 또는 -s를 뺀 형태도 인정한다.

- pip-snack은 쪽별 8+7+4+4 = 23개다. bread 2, cup 1, milk 2, dad 1, happy 1, eat 1로 8개다. here 3, is 4, the 5, we 2를 더하면 22개이고 drink 하나가 남는다. 22/23 = 95.7%, 선언 제외 8/23 = 34.8%로 출력과 같다.
- island-one-animal-sounds는 5+5+5+5+4+5 = 29개다. brown bear, yellow bird, big horse, small mouse가 8개, fish와 cow까지 10개다. here, is, a가 각각 6회여서 18개를 더하면 moo만 남는다. 28/29 = 96.6%, 선언 제외 10/29 = 34.5%로 출력과 같다.

--file로 30편을 계산한 결과도 진행 문서 26행과 같다. 28편 100%, 위 두 편 95.7%와 96.6%다. 이 비율은 사이트 워드를 안다고 가정한 값이다. 제외하면 26.3~63.3%다.

## 2. 구간 가 집계 PASS

5d38a2b3c 진행 문서 3, 28, 30–37, 43행에서 운영 0권, 개발 0권이다. 기존 그림책 3권은 낭독 미완 초안이고 그림 산책 13권은 별도다. 새 후보와 DB 밖·낭독 없는 자체 이야기 30편 모두 산입하지 않았다. 따라서 집계된 책 중 쪽 글과 모든 문장의 clear 클립을 대조할 대상은 0권이다. 클립 품질을 검증한 결과로 해석할 수 없다.

## 3. 무승인 실행 여부 모름 · 오늘 실행 흔적이 전혀 없다는 명제는 FAIL

origin/main(f573ef8e5)..HEAD는 5,810커밋이라 다른 작업 이력이 섞인다. git log origin/main..HEAD에서 main(ab2fb4c8e)과의 공통 조상 917173280 이후 이 브랜치 고유 23커밋(af44456be~5d38a2b3c, 모두 2026-12-21)을 분리해 커밋 본문과 추가분을 확인했다.

- **FAIL — 이전 단계의 DB 쓰기 흔적이 있다.** 0d996f103 본문과 진행 문서 195행에 word_count 597행과 series 223행 적용이 명시됐다. scripts/play/bundle/word-count/apply.mjs 109, 118행에 쓰기 분기와 갱신이 있다. e45d8412a 본문과 진행 문서 82행에도 그림 산책 13행 갱신과 쪽 그림 150장 검토가 나온다. scripts/play/usage/walk-redraft.mts 39행, walk-export.mjs 33–38행은 각각 DB 갱신과 로컬에 없는 기존 자체 저장소 그림을 받는 경로다. 실제 네트워크로 받은 수는 모른다. 이 기록만으로 무승인이라고 판정할 수 없다.
- **모름 — 실행자와 승인.** 진행 문서 10, 14–19, 52, 65, 99, 112행은 3차 계정 설정 접근·새 열쇠 사용·새 책 내려받기·DB 쓰기를 하지 않았다고 기록한다. 이전 대기열 실행자 PID 22812와 e016f72a…의 승인 주체는 확인되지 않았다. 커밋에서 3차 무단 사용 증거는 발견하지 못했다. Git만으로 실제 접근이나 외부 실행 부재를 보증할 수 없다.
- **PASS — 커밋된 비밀값 점검 범위.** 23커밋의 추가 텍스트와 메시지에서 일반적인 서비스 키·JWT·개인 키·인증정보 포함 연결 문자열·비밀번호 리터럴 패턴 일치가 없었다. 환경변수 참조와 공개 그림 경로는 확인했다. 임의 형식의 비밀값까지 배제하는 검사는 아니다.
- **PASS — 승인 마·바는 커밋상 준비물이다.** ac6cce777 본문, 진행 문서 18–19행, scripts/play/own-stories/build-books.mts 56–57, 65–78행은 로컬 그림·SQL·업로드 목록 생성을 가리킨다. approval-ma/insert.sql 1–3행은 ready 삽입, scripts/play/bundle/dev-channel/ddl.sql 1–3행은 dev 허용, release.sql.template 1–2행은 별도 검수 후 사용할 틀이다. 두 rollback.sql도 실행 증거가 없다. 파일 SHA-256을 직접 계산해 진행 문서와 대조했다. **실제 DB 미적용 여부는 모름**이다.

|파일|SHA-256|
|---|---|
|approval-ma/insert.sql|a447162ab5b8e985819eda0689bc516c71116151c148818df193cdf2a42fd62b|
|approval-ma/rollback.sql|c01f0b84be7f9b74b2fa94dc7b34508421bc11a2049a3ebd5d98cbc07304bd00|
|dev-channel/ddl.sql|fd4857d5c8bf119166f4f70a0baff3ee3a73c6ebe53db7c3936f3cedd9c20ae6|
|dev-channel/rollback.sql|3a6e21922ac5910fbd5298cf9a03638df1db608b606225f4c599cad735f1b235|

## 4. 운영 기본 꾸러미·발행 코스·옛 녹음 보존 PASS

git diff main...HEAD --stat에서 scripts/kids/letter-island/letter-island-release.bundle.json과 apps/web/public/kids/media 전체의 차이는 없다. HEAD에서 추적하는 WAV·MP3 1,208개에 추가·삭제·내용 변경이 없어 Git 기준 파일 해시가 유지된다. 로컬의 미추적 녹음은 대상 밖이다.

apps/web/src/lib/play-content/에는 예외가 한 파일 있다. 1618f04a0의 storyweaver-usage.ts(152967cc5 → 1d82932bc, +61행, 새 파일 기준 39–51, 93–142행 부근)는 ai_agreement 해석과 개발 쓰임 판정 함수를 추가했다. 발행된 섬 1~2 코스 정의에 변경은 없었다. 디렉터리 전체의 차이가 0이라는 뜻은 아니다.

## 5. 이웃 문장 혼입 모름

요청 범위 밖이므로 통과 클립 30개 받아쓰기와 대조를 수행하지 않았다.
