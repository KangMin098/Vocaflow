// 공개 목차·출판사 소개에서 관찰한 어휘서의 학습 장치다.
// 판본과 접근 한계는 docs/TEXTBOOK_QUALITY.md §10 참조. 점수나 효과 판정에 쓰지 않는다.
const vocabReferences =
  '능률 VOCA 중등 필수의 5일 누적 확인, 쎄듀 어휘끝 중학 필수의 미암기어 복습, 워드마스터 중등 BASIC의 주제별 연습을 참고한다.'

type Plan = {
  layout: string
  sequence: string
  explanation: string
  items: string
  recovery: string
  contrast: string
}

const vocab: Plan = {
  layout: '예문과 선택지를 같은 면에 두고, 직접 쓸 칸과 나중에 확인할 뜻풀이를 분리한다.',
  sequence: 'new_words·review_words에 단일 표제어를 중복 없이 적는다. 낱말마다 발문에 그 낱말을 명시한 뜻 선택과, 다른 문장에서 보기 없이 쓰는 후속 인출을 최소 한 번씩 배치한다. 두 활동의 원문을 모두 주문에 넣는다.',
  explanation: '예문의 단서와 단어의 뜻을 구분한다. borrow와 lend라면 누가 누구에게 물건을 건네는지 바꿔 두 표현을 대조한다.',
  items: '같은 품사의 혼동어를 보기로 쓰고, 각 오답을 넣으면 문맥 어디와 충돌하는지 밝힌다. 다음 문맥에서는 오답 구성을 바꾸고 새 단서에 맞게 해설을 다시 쓴다. 빈칸의 허용 어형을 확인한다.',
  recovery: '뜻을 반대로 이해한 경우와 철자만 틀린 경우를 나눠 표시하고, 틀린 낱말만 다음 회차의 새 문장에서 다시 쓰게 한다.',
  contrast: '같은 단어를 단순히 다시 읽을 때와 새 문장에서 꺼내 쓸 때의 차이를 대표 활동으로 보여 준다.',
}

const reading: Plan = {
  layout: '문단에 번호를 붙이고 앞뒤 문맥이 끊기지 않게 배치한다. 보기 옆에는 근거 위치를 적을 공간을 둔다.',
  sequence: '한 문단에서 주장을 찾는 과정을 시범으로 보이고, 두 문단의 관계를 짚은 뒤 새 글에서 도움 없이 요지를 고르게 한다.',
  explanation: '실제 문장과 추론을 구분한다. 전환어 앞뒤의 주장이 어떻게 달라지는지 보여 주고 각 오답의 과장·누락을 짚는다.',
  items: '한 가지 세부 사실만 맞는 보기와 글 전체를 설명하는 보기를 대조한다. 근거 후보가 한 문장뿐인 선택 과제는 피한다.',
  recovery: '오답을 고르면 놓친 문단의 번호부터 제시한다. 다시 근거를 고르게 한 뒤 다음 글에서는 단서를 감춘다.',
  contrast: '정답 번호만 맞힌 경우와 다른 해석을 본문 근거로 배제한 경우를 나란히 보여 준다.',
}

const syntax: Plan = {
  layout: '대조할 두 문장의 같은 자리를 맞추고, 색 없이도 괄호와 밑줄로 절의 경계와 핵심어를 구분할 수 있게 한다.',
  sequence: '짧은 문장의 주어와 동사를 찾은 뒤 수식절을 하나 추가한다. 다음 문장에서는 표시 없이 구조를 복원하게 한다.',
  explanation: '수식어를 잠시 덜어 낸 문장과 원문을 대조하고, 헷갈리는 명사가 동사의 수를 결정하지 않는 이유를 설명한다.',
  items: '판단에 필요한 조건 하나만 바꾼 문장 쌍을 쓴다. 문법상 가능한 다른 해석이나 어순이 있으면 허용하거나 조건을 좁힌다.',
  recovery: '절 경계를 놓친 경우와 일치 규칙을 놓친 경우에 다른 힌트를 준다. 같은 원리를 새 어휘의 문장에 적용하게 한다.',
  contrast: '규칙 이름을 기억하는 것과 수식절이 길어진 문장에서 핵심어를 찾아 판단하는 것의 차이를 보인다.',
}

const general: Plan = {
  layout: '자료와 질문을 함께 배치한다. 도움말과 정답은 분리하고 인쇄본과 좁은 화면에서 답안 공간과 잘림을 확인한다.',
  sequence: '선수지식을 한 과제로 확인한 뒤 시범, 안내 연습, 도움 없는 새 과제, 다음 회차 복습을 연결한다.',
  explanation: '원자료에서 관찰한 단서를 먼저 보여 주고 그 단서로 판단하는 이유와 흔한 오해를 구분한다.',
  items: '판단 기준과 허용 답을 정한 뒤 다른 풀이가 가능한지 확인한다. 정답을 미리 드러내는 표시를 없앤다.',
  recovery: '실패한 단계로 돌아갈 위치와 첫 힌트를 알려 주고, 새 과제로 다시 시도하게 한다.',
  contrast: '대표 과제 한 개에서 도움을 줄이기 전후에 학습자가 스스로 수행해야 할 행동을 보여 준다.',
}

export function qualityBrief(series: string, goal: string): string[] {
  const key = series.trim().toLowerCase()
  const plan =
    key === 'vocab' ? vocab : key === 'reading' ? reading : key === 'syntax' ? syntax : general
  const reference =
    plan === vocab
      ? vocabReferences
      : '다른 교재군의 우위를 전제하지 말고 같은 수준·목적·매체의 자료와 비교한다.'
  const purpose = goal.trim()
    ? '입력한 목표를 학습자가 직접 수행할 한 가지 행동으로 바꿔 제시한다.'
    : '먼저 목표 행동과 성공 조건을 정하고, 목표가 정해지기 전에는 성과를 약속하지 않는다.'

  return [
    '디자인 · ' + plan.layout,
    '구성·복습 · ' + plan.sequence,
    '설명 · ' + plan.explanation,
    '문항 · ' + plan.items,
    '학습자 가치 · ' + plan.recovery + ' 실제 사용 시 도움 요청과 재시도 결과를 기록한다.',
    '선택 이유 · ' + reference + ' ' + plan.contrast + ' 비교 근거가 없으면 우위를 주장하지 않는다.',
    '교재·시리즈 소개 · ' + purpose + ' 대상, 선수지식, 이 권의 위치, 사용법, 지원하지 않는 범위를 견본과 함께 밝힌다.',
  ]
}
