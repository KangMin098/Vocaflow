# everyEN 교재 내용 검수 및 이견 처리

## 적용 범위

개발 관리자 /admin/csat/new/fast의 새 원문 교재 제작에서 판본별로 심사한다. 로컬 전용이며 공개 발행, 판권 심사, 교육과정 인증, 학습자 공급, 비교 우위 승인을 부여하지 않는다. 시판 비교 점수는 내용 결함을 상쇄할 수 없다. 검수자 세션은 Claude Code 실행 기록에 근거하며 서버가 모델의 신원을 독립 증명하지 않는다. 실제 사람이나 학습자 세 명의 결과로 해석하지 않는다.

## 조사와 설계 근거

|근거|도입한 원칙과 구현|추가 검증이 필요한 부분|
|---|---|---|
|[한국교육과정평가원 2022 개정 교과용도서 편찬·검정 기준](https://tbh.kice.re.kr/assets/documents/2022-editorial-guidelines-and-review-criteria.pdf) 영어 내용의 정확성·공정성 10~12항|언어의 정확성과 자연스러움, 개념과 문항·정답을 나누어 검수한다. 원문과 해설을 전체 대조하는 역할을 둔다.|학년 수준, 교육과정 적합성은 교과 전문가 판단 필요|
|[교과용도서에 관한 규정 제9조](https://www.law.go.kr/LSW/lsSideInfoP.do?docCls=jo&joBrNo=00&joNo=0009&lsiSeq=279889&urlMode=lsScJoRltInfoR)|기초 오류 확인과 교육적 적합성 판단을 구분한다. 기계 검사만으로 통과시키지 않는다.|제도 절차를 설계 참고로 사용했다. 사설 교재가 공식 검정을 받았다는 뜻은 아니다.|
|[교육부 수능 출제·이의심사 개선 시안](https://www.moe.go.kr/boardCnts/viewRenew.do?boardID=294&boardSeq=90767&lev=0&m=020402&opType=N&page=1&s=moe&searchType=null&statusYN=W)|조건의 필요성과 소수 의견을 따로 확인한다. 이견 1건도 평균이나 다수결로 지우지 않고 같은 원고의 기존 보류를 합산한다.|이견을 다루는 자체 편집 규칙이며 교육부 의무 절차를 대행하지 않는다.|
|[영국 STA 개발 지침](https://www.gov.uk/government/publications/national-curriculum-test-development-handbook/test-development-handbook-2023) 6.3.4, 8.3|두 번째 풀이자가 다른 선택지를 옹호해 본다. 같은 뜻, 보기 길이, 문법·맥락상 성립, 대안 정답을 확인한다.|실제 선택 분포와 문항 변별력은 학습자 시범이 있어야 확인된다.|
|[Cambridge English 문항 개발 과정](https://www.cambridgeenglish.org/exams-and-tests/producing-exams/)|기획 규격, 편집, 시험 적용을 분리한다. 학습 효과는 사전 시험 자료가 없으면 미확인으로 둔다.|매체와 목표 집단을 맞춘 실측 필요|
|[ETS 공정성 검토 자료](https://www.ets.org/about/fairness/review-publications.html) 및 [표준 7.4](https://www.de.ets.org/pdfs/about/standards-quality-fairness.pdf#page=37)|전체 검수에 언어·사실·공정성을 포함하고 정답을 보지 않은 풀이와 구분한다.|사실 자료의 개별 원출처 확인, 문화적 편향, 보조기기 사용성은 전문 검토 영역|
|[Ofqual 2024 운영 보고](https://www.gov.uk/government/publications/ofqual-delivery-report-2024/ofqual-delivery-report-2024)|문제 발생 시 영향을 받는 판본을 찾아 기록하고, 새 수정본을 검사한다. 같은 문장을 쓴 다른 교재도 확인한다.|이미 배포된 자료의 교환·공지·학습 기록 교정은 별도 수용과 승인 필요|

## 실행과 판정

1. 제작자는 Codex로 원고를 만들고 새 교재를 가져온다. ‘재개·검수 요청’에서 받은 원본 JSON을 변경하지 않는다. 원문 처리가 허용된 자체 제작 자료만 사용한다. 다른 출처나 개인 자료를 외부 모델에 전송하지 않는다.
2. 저장소 루트에서 다음을 실행한다. Python 3.10 이상과 기존 인증된 Claude Code가 필요하다. 명령마다 존재하지 않는 새 출력 폴더를 지정한다. 모델 실행 비용이 발생할 수 있다.

~~~powershell
python -X utf8 scripts/textbook/claude-content-review.py local-production-review-request.json review-round-01 --authorized-originals
~~~

3. solve와 challenge는 학생용 발문·보기·가린 본문을 독립적으로 받는다. key는 학생용과 함께 가리기 전 원문·정답·인용·해설을 받아 확인한다. 세 실행은 별도 세션이며 답을 공유하지 않는다. 결과는 각 역할 JSON과 review.json이다. 명령 실패, 불완전 응답, 판본 불일치는 통과가 아니다.
4. 별도 검수 계정에서 세 원본 결과를 확인하고 ‘Claude 검수 제출’에 review.json을 제출한다. 권한은 기존 관리자 API를 따른다. 발문·정답·원문·해설 단위로 역검증하고 누락, 검수자 중복, 다른 주문·판본의 결과를 거부한다. 자동 오류나 답 불일치, hold, fail 한 건이라도 남으면 통과하지 않는다. note는 선택적 교정 의견이며 승인 근거가 아니다. 이견이 있으면 note로 임의 완화하지 않는다.
5. 오답, 불일치 또는 반대 의견은 원제작자가 ‘제작자용 반려·보류 수정안 받기’에서 확인한다. 같은 원고에 쌓인 모든 미해결 문항을 고치고, 기존 주문과 원문 범위가 같을 때만 ‘실패분만 재제작’을 쓴다. 원천이 바뀌면 새 주문이 필요하다. 새 판본 전체를 다시 검수한다. 종전 검수 기록을 덮어쓰지 않는다.
6. 독립 검수 제도 도입 전의 단일 통과 자료는 새 심사 증거가 없다. 예전 판본의 연습이 막히면 현재 참조로 검수 요청을 다시 받는다. 재제작된 이전 참조는 제작자에게 다음 판본을 안내한다. 일반 로컬 미리보기는 개발 초안 확인용이며 검수 통과 자료가 아니다.

정답 일치만으로 사실성·완전성을 보증하지 않는다. 공식 출판 결정 전에 근거 자료, 학습자 시범, 인쇄본, 접근성, 권리 및 미결 이견을 별도로 확인한다. AI 판독에서 발견하지 못한 오류는 후속 검수자가 새 반려로 등록할 수 있다.

## 이번 검증의 자료 범위

기존 비공개 A~D 사례와 새 주문 원고, 어휘 시범 권, HTML 워크북을 대상으로 수행했다. HTML 워크북은 별도 문항 추출과 PDF 대조를 거친 오프라인 사례다. 운영 화면의 검수 이력을 쓰거나 과거 검수 결정을 소급 변경하지 않았다. 계보 분석용 scripts/textbook/lineage.mjs는 이 사례의 파일명과 참조 구조 전용이며 전체 서비스 인벤토리로 일반화하지 않는다.
