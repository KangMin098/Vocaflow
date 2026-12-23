// Counts for a fixed delivered edition, without normalizing across different course scopes.
export type ScopeNote={digest:string;count:number|null;limits:string}
export const scopeNotes:Partial<Record<number,ScopeNote>>={
 "1": {
  "digest": "c9216cf32c4caab4dad84194bb420c033f323fd96996b63275780a2882f266df",
  "count": null,
  "limits": "구호 낭독을 가창 음원으로 간주하지 않았다. 대본과 파일 해시만으로 선율·가창 여부를 검증할 수 없다."
 },
 "2": {
  "digest": "d18cd2f20f184edaa8d320ccf3a25b7f6833d96a009058bc886db258eb9ef5d6",
  "count": 1,
  "limits": "대화 지도 자료의 유무만 비교. 자사는 본문에 통합하고 시판은 별도 안내서로 제공한다. 질문 수와 대상 연령은 일치시키지 않았다."
 },
 "4": {
  "digest": "d8ad65a0c79d693b81dfa0f97468a11cd5553287fdbd0bcd5f5884c52d3132ef",
  "count": 9,
  "limits": "각각 한 권의 전체 지면 기준. 자사는 안내면을 포함하고 교사용·독립 평가 A/B는 제외. 판형, 절취 가능 여부, 글자 쓰기 전용 쪽수는 다르거나 미확인."
 },
 "8": {
  "digest": "263e8cc157203b554c4f12f5514c93de3529d034bb244db24757569f88464f3e",
  "count": 1,
  "limits": "본문 음원 제공 여부만 비교. 트랙 수나 재생 시간, 음질, 이해도와 무관하다."
 },
 "9": {
  "digest": "cb7d987d307dcfa8b522ec9d51a9fda2164c87c8bddab7f3e4ee24ced7c8d6e0",
  "count": 0,
  "limits": "시판 낭독극 한 편과 자사 단원·역할 교대 활동을 대응시키지 않았다. 0은 완결 극본만 의미한다."
 },
 "10": {
  "digest": "9d125c74a33c0742f97e83373317f4fdf77f05950b302903e588a4867a22b10b",
  "count": null,
  "limits": "시판 한 활동의 예·아니요 판단과 자사 좌우 선택은 응답 방식과 집계 범위가 다르다. 시판 책 전체로 확대하지 않았다."
 },
 "12": {
  "digest": "48d9f2335fd1af5837621323c35bd104bd9dd5aa7c3fb733787b7ddbbf273a6e",
  "count": 0,
  "limits": "현재 자사 판본에 대응하는 독립 교재 제공 확인 범위에 한정한다. 별매와 동봉은 구별하며 자사 학생판 내부 문법 연습은 세지 않았다."
 },
 "14": {
  "digest": "c99a80d484fdbbb5356d457c6407b1a5741c94b8ef1da14937657159cee9b5bb",
  "count": 0,
  "limits": "독립적인 유창성 연습 지문만 집계했다. 단문 재독이나 낱말 묶음을 지문 한 편으로 간주하지 않았다."
 },
 "17": {
  "digest": "e4cddce2e21cc45d2bb43a0240e53059669cafe7dff9acade6630bab11458841",
  "count": 0,
  "limits": "현재 산출물에 완전한 A2 Flyers 시험 세트가 포함됐는지만 집계. 자체 면접 연습을 공인 시험으로 환산하거나 수준을 인증하지 않았다."
 },
 "18": {
  "digest": "771dae01f36b8963c2e1b78908b53e8fbe9fbf3ea4a536bcfeefeb71f777f407",
  "count": 0,
  "limits": "한 패키지 내 별도 워크북 유무. 본문 내 활동과 독립 평가지는 워크북으로 재분류하지 않았다."
 },
 "19": {
  "digest": "3693affa82a842573d0e8414709a2f6865446e7c8e2e3ae7d3691feefb928dbb",
  "count": 20,
  "limits": "권 전체 학습 항목의 규모만 병기한다. 시판은 여러 품사와 숙어를 포함하며 중복 처리 규칙은 미공개다. 동사 전용 분량·비율로 해석할 수 없다."
 },
 "20": {
  "digest": "3dc43e0e60d8cd25d8ce772622b629c38fb9eeaa64208d88a7783b50222148ae",
  "count": null,
  "limits": "연어·다의어와 숙어의 항목별 분류가 없어 숙어 개수를 확정할 수 없다."
 },
 "24": {
  "digest": "49102a4f1298044f2fc6382722dfab13a90019088e71802785962d49cd210f4e",
  "count": null,
  "limits": "자체 모의 단원과 지정 교과서 대응표가 없다. 1학기끼리 4 대 4로 매칭하지 않는다."
 },
 "25": {
  "digest": "618adf2b1a94f1e05886dfda3b1a767c5615c729c1539867f612b8c2647ae74b",
  "count": null,
  "limits": "같은 담화 연결 기능을 누적 훈련하는 단계와 독해 유형별 단원을 일대일로 셀 수 없다."
 },
 "26": {
  "digest": "dc47281b5c33951c2156555bbe08a30d013efa2789c9a29097d98c523fb2d9a3",
  "count": 0,
  "limits": "별도 워크북 제공 여부만 0 또는 1이다. 0은 쓰기 활동 부재를 뜻하지 않는다. 수정 범위와 최종 원고 완성 여부는 미비교다."
 },
 "27": {
  "digest": "1cac7d0f767a5ab697be20d4c2a11471f2a665fa4f295c740d7097b7274a74c1",
  "count": 16,
  "limits": "단원 편성 수만 병기한다. 시판은 구문 전반을 다루며 UNIT 11에서 수동태를 다룬다. 수동태 단원끼리의 분량 비교는 불가하다."
 },
 "29": {
  "digest": "d5c7b07dd9d8126435e81c87c76d10a5ef6600c153796db7097928089e24d9c7",
  "count": null,
  "limits": "독립 대단원이 없는 구조다. 자체 14단원이나 활동 수를 대단원으로 대체하지 않는다."
 },
 "30": {
  "digest": "019265b87dc8a160da013ca7ee8374794f7f264bc3fb2d5fb82a7fa5e129fe9b",
  "count": null,
  "limits": "대상 교과서 판본을 연결한 검증 자료가 없어 대응 Lesson 수를 확정할 수 없다."
 },
 "31": {
  "digest": "ef799c1b22902b921c45456f9c0dc734b18a27a0c34e67e696f9deb3f2e7f378",
  "count": 0,
  "limits": "워크북 포함 여부만 0 또는 1이다. 내장 연습량, 미니북이나 어족 수와는 별개다."
 },
 "32": {
  "digest": "a199d835f8b4879f4041a65e7af89602268bb0949fe65d5cb0d4503c23c645ab",
  "count": 8,
  "limits": "권당 정규 단원 수만 비교한다. 미국판 레벨과 학년 대응, 보도 출처 검증 및 발표 과제량은 별개다."
 },
 "34": {
  "digest": "18ee0bd40d3e8e9beb08835a853f970a97971c5d8c213bd0f595675b6f06f26e",
  "count": null,
  "limits": "시험 한 회의 문항 수가 다르다. 24개 문항을 모아 동등 회차로 환산하지 않았다."
 },
 "35": {
  "digest": "43289261731d71af05fb8b36747def4df3f85c007d992a37ef2d864a735f9f08",
  "count": null,
  "limits": "시판은 유형별 대단원 4개다. 자체 8개 단원의 구분은 추론 소재이며 네 유형의 활동을 대단원으로 간주하지 않았다."
 },
 "36": {
  "digest": "b17e5364448f91cdca7d951d0b0b786d40a4b7610cb20dfc26d51845dd116b5f",
  "count": 1,
  "limits": "안내문 일치 판단은 별도 주제로 세지 않았다. 시판 두 주제와 대조한 범주 수이며 인쇄된 그래프 수나 표의 복잡도를 뜻하지 않는다."
 },
 "38": {
  "digest": "ead1e2c915031b421d6a8b9934693027515bef7236f8e3e93e154796683f71e8",
  "count": null,
  "limits": "기출 분석으로 구성한 소재군과 자체 변형 방식을 같은 단위로 셀 수 없다."
 },
 "39": {
  "digest": "3cb631b20575c6392c9d2ec4a528a8a7f2d664ba9f793d0a7234be6484224e9a",
  "count": 6,
  "limits": "읽기와 논증 작문을 연결한 구성만 대조한다. 세 문장 과제와 학술 에세이의 길이·난도·면접 대응은 다를 수 있다."
 },
 "40": {
  "digest": "e11234a4ea0c783f0aab077de4db23525c543b5d2b072e6afbc4fb17d9e7c72a",
  "count": 1,
  "limits": "시판의 단원별·레벨 중간·레벨 종료 구분을 고정했다. 자체 A와 B는 모두 단원 안의 확인지이며 레벨 중간·종료 시험으로 세지 않았다."
 },
 "41": {
  "digest": "5970b252c55cae2b07e01897ebf952f9d403bbec1d9bceb03b3be7d5a5e06f93",
  "count": 6,
  "limits": "시판 독해·문법 단기 과정과 자체 오답 교정 과정의 단원 수만 집계했다. 단원 분량, 난도 및 교정 성과는 미확인이다."
 },
 "42": {
  "digest": "06a8224a4d4e0a8558b062a8fc1c132547b6915bca40bd815a2c5694b98ca9dd",
  "count": 1,
  "limits": "출판사와 마찬가지로 제공 여부만 비교한다. A·B 난도나 교사 준비 시간은 포함하지 않는다."
 },
 "43": {
  "digest": "c56a2544afac69fe2696c0e661c103add29907563dfa675f8262cae0cd90c5f0",
  "count": null,
  "limits": "보호자 지원 안내만으로 가족 공동 활동이 포함된 별도 가정 연습책 제공을 확정할 수 없다."
 },
 "44": {
  "digest": "272454991aee4ab700f484508d640645c5bf82b0cff1b4da078ddcd3ef2a5823",
  "count": 0,
  "limits": "해당 판본의 완결 세트만 셌다. 다른 유학 활동을 IELTS 회차로 바꾸거나 플랫폼 전체의 보유 여부로 일반화하지 않는다."
 }
}
