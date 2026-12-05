// scripts/csat/bundle-drain/2020/gen-b.cjs
// 2020 수능 28~34 item-v1 작성본. 원천: input.json(최신 발행 분석 · 읽기 전용). 모음: build.cjs → stage.json.
const { en, item } = require('./lib.cjs')

const items = {}

// ── 2020#28 R-NOTICE ──────────────────────────────────────────────
items['2020#28'] = item('2020#28', {
  note: {
    evidence: [3],
    support: [2],
    lureSpots: { 1: [1], 2: [3], 3: [2], 5: [3] },
    lureHow: {
      1: '돕는 대상인 병원을 대회를 여는 주체 자리에 앉혔다',
      2: '경기 방식에 붙은 3을 팀 인원으로 옮겨 붙였다',
      3: '팀 하나에 매긴 참가비를 사람마다 내는 금액으로 넓혔다',
      5: '라켓과 셔틀콕을 준다는 별표 줄을 주지 않는다로 뒤집었다',
    },
    pairs: {
      answer: [
        { from: 'With an additional $20 donation', to: '20달러 추가 기부 시', k: '조건' },
        { from: 'learn badminton skills', to: '배드민턴 기술을 배울 수 있다', k: '결과' },
      ],
      lures: {
        1: [{ from: 'hosted by Cliffield Community Center', to: '병원이 주최', k: '주체', kind: '주체 뒤집힘', keep: 'Salke Children’s Hospital' }],
        2: [{ from: 'two-member team', to: '3명이 한 팀', k: '숫자', kind: '옆 숫자 옮김', keep: '팀' }],
        3: [{ from: 'team’s $100 entry fee', to: '한 사람당 100달러', k: '단위', kind: '단위 넓힘', keep: '100달러' }],
        5: [{ from: 'will be provided', to: '제공되지 않는다', k: '서술어', kind: '부호 뒤집힘', keep: '라켓과 셔틀콕' }],
      },
    },
  },
  case_line: { cue: '두 금액 가운데 additional $20 donation 에 붙은 결과가 프로 선수에게 배우는 기술이다', evidence: [3], quotes: ['additional $20 donation'] },
  open: [
    [
      '여러분, 안내문에 숫자가 여럿 붙어 있으면 「숫자만 맞으면 됐지.」 하고 넘기기 쉬워요.',
      '근데 숫자마다 붙은 단위와 주인이 달라요. 두 사람 팀, 삼 점 경기, 팀 참가비처럼.',
      '이 안내문엔 기관도 둘, 금액도 둘이에요.',
    ],
    [
      '선지를 읽으면 그 숫자가 어느 줄에 붙었는지, 그 줄의 대상과 조건까지 같이 대요.',
      '대회를 여는 쪽과 대회가 돕는 쪽도 따로 갈라 둬요.',
    ],
  ],
  openAsk: { prompt: '숫자가 든 선지를 볼 때 꼭 함께 확인할 것은?', options: ['그 숫자가 붙은 줄의 대상과 단위', '숫자가 지문에 있는지 여부만'], accept: 0 },
  tr: [
    ['sentence:0', ['맨 위에서 누가 여는 대회인지부터 봐요.', en('hosted by Cliffield Community Center'), '주최는 지역 주민센터, 병원은 이 대회가 돕는 곳이에요.']],
    ['sentence:2', ['How to Join 줄로 가요. 팀은 몇 명이래? //', en('Make a two-member team'), '두 사람이에요. 그럼 참가비는 누구 단위야? //', en('team’s $100 entry fee'), '팀 하나에 100달러, 기부금으로 낸대.']],
    ['sentence:3', ['이제 Activities 줄. 작년 우승팀과 삼 점 경기를 붙고,', en('With an additional $20 donation'), '20달러를 더 기부하면 뭘 할 수 있대? // 프로 선수한테 기술을 배운대.', '라켓이랑 셔틀콕은 준비해 준대요.', '조건은 20달러 추가 기부, 결과는 기술 배우기. 둘 다 맞는 사 번이에요.']],
  ],
  trAsk: ['추가 기부를 조건으로 할 수 있는 일을 적은 줄을 짚어 보세요', [3]],
  lures: {
    1: [
      1,
      ['「병원 이름이 크게 나오네, 병원이 여는 대회구나.」 일 번은 기관 둘을 섞었어요.', en('This event supports'), '이 줄의 동사는 뭐야? // supports, 돕는대요.'],
      ['여는 쪽은 hosted by 뒤에 붙은 주민센터예요.', '출제자는 돕는 대상과 여는 주체 자리를 맞바꿔 앉혔어요, 주체 역전이죠.'],
      ['병원은 돕는 대상, 주최는 주민센터. 자리를 바꾼 주체 역전이에요.'],
    ],
    2: [
      3,
      ['「셋이 한 팀이지?」 이 번 고른 친구는 바로 아래 줄 숫자를 끌어왔죠.', en('to a 3-point match'), '그 3은 무엇에 붙은 숫자야? // 경기 방식, 삼 점 경기요.'],
      ['팀 인원은 위 줄 two-member 가 두 명으로 못박아요.', '출제자는 한 덩어리 낱말을 놓치게 하고 옆 숫자를 옮겨 붙인 어휘 함정을 깔았어요.'],
      ['3은 경기 점수, 팀은 two-member. 숫자를 옮겨 붙인 어휘 함정이에요.'],
    ],
    3: [
      2,
      ['삼 번은 100달러가 지문 그대로라 「맞네.」 하고 지나쳤어요.', en('team’s $100 entry fee'), '그 100달러, 누구 몫이야? // team’s, 팀 하나의 몫.'],
      ['한 사람당이라고 하면 두 명 팀은 두 배를 내야 하죠.', '팀 단위 금액을 사람마다로 넓힌 범위 과대, 출제자가 단위를 바꿔 친 거예요.'],
      ['팀 하나에 매긴 참가비를 사람마다로 넓힌 범위 과대예요.'],
    ],
    5: [
      3,
      ['「장비는 각자 챙기는 거잖아.」 오 번은 동네 대회 경험으로 풀었어요.', en('Rackets and shuttlecocks will be provided'), '여기 provided, 준대 안 준대? // 준대요.'],
      ['출제자는 제공한다는 별표 줄을 정반대로 뒤집었어요.', '별표 줄 하나를 못 보면 걸리는 반대 진술이에요.'],
      ['라켓과 셔틀콕을 준다는 별표 줄을 뒤집은 반대 진술이에요.'],
    ],
  },
})

// ── 2020#29 R-GRAMMAR ─────────────────────────────────────────────
items['2020#29'] = item('2020#29', {
  note: {
    evidence: [4],
    lureSpots: { 1: [0], 2: [1], 3: [2], 5: [6] },
    lureHow: {
      1: '바로 앞 단수 art 에 끌려 복수 주어 Speculations 의 동사를 의심하게 했다',
      2: '삽입절 as 뒤의 주어 · 동사를 문장 뼈대가 겹친 것으로 보이게 했다',
      3: 'of 뒤 관계대명사 which 를 대명사 them 으로 바꿔 보고 싶게 했다',
      5: '주어 자신을 받는 재귀대명사 itself 를 낯설게 보이게 했다',
    },
    pairs: {
      answer: [
        { from: 'inhabited their world', to: 'inhabiting their world', k: '형태' },
        { from: 'becomes profoundly meaningful', to: '정동사 becomes', k: '정동사' },
      ],
      lures: {
        1: [{ from: 'rely', to: 'rely', k: '수 일치', kind: '맞는 형태', keep: '복수 주어 Speculations' }],
        2: [{ from: 'as Steven Mithen emphasizes', to: 'as(접속사)', k: '삽입절', kind: '맞는 형태', keep: 'societies tend' }],
        3: [{ from: 'which spread through the visual art', to: 'which(관계대명사)', k: '연결', kind: '맞는 형태', keep: 'both of' }],
        5: [{ from: 'an unlettered humanity', to: 'itself', k: '재귀', kind: '맞는 형태', keep: 'its place' }],
      },
    },
  },
  case_line: { cue: '정동사 becomes 가 이미 있으니 inhabited 는 creatures 를 꾸미는 분사 자리여야 한다', evidence: [4], quotes: ['becomes profoundly meaningful'] },
  open: [
    [
      '여러분, 어법 밑줄에서 과거형 동사가 보이면 「시제 맞네, 통과.」 하고 지나가죠.',
      '근데 그 자리가 애초에 동사 자리인지부터 물어야 해요.',
      '이 글엔 주어가 엄청 길게 늘어지는 문장이 있어서, 진짜 동사가 저 멀리 숨어 있어요.',
    ],
    [
      '그래서 밑줄마다 이 문장의 주어는 뭐고, 정동사는 몇 개인지 세어요.',
      '한 절에 정동사는 하나. 이 규칙 하나로 다섯 자리를 훑어요.',
    ],
  ],
  openAsk: { prompt: '밑줄 낱말을 판정하기 전에 먼저 셀 것은?', options: ['그 절의 정동사 수', '낱말의 철자 길이'], accept: 0 },
  tr: [
    ['sentence:0', ['몸풀기부터. Speculations 가 주어고, 사이에 about 수식어가 끼어도 동사는 복수형이에요.', '가까운 art 에 끌리면 안 되는 자리죠.']],
    ['sentence:4', ['이제 이 문장. 주어가 어디까지야? //', en('the visual preoccupation of early humans'), 'preoccupation, 몰두가 주어예요. 그럼 정동사는? // 끝에 붙은 becomes.', '그런데 중간에 inhabited 가 또 동사처럼 서 있어요. 동사가 둘이 돼 버리죠.']],
    ['answer', ['그럼 inhabited 는 creatures 를 꾸며야 해요. 생물이 그 세계에 사는 거니까 능동, inhabiting.', '정동사 자리가 아닌데 동사로 쓴 사 번이 틀린 곳이에요.']],
  ],
  trAsk: ['정동사가 둘이 되어 버리는 문장을 짚어 보세요', [4]],
  lures: {
    1: [
      0,
      ['「art 가 단수니까 relies 아니야?」 일 번 고른 친구 속이 이랬죠.', en('Speculations about the meaning'), '동사 수를 정하는 건 가까운 낱말이야, 주어야? // 주어, Speculations.'],
      ['about 부터 art 까지는 꾸미는 말이에요. 복수 주어엔 rely, 맞는 형태죠.', '가까운 명사에 끌려 수를 바꾸면 안 돼요.'],
      ['about 이하는 꾸밈일 뿐이에요. 주어가 복수 Speculations 라서 rely 가 맞아요.'],
    ],
    2: [
      1,
      ['이 번은 as 뒤에 주어 동사가 따로 있어서 「문장이 두 개 겹쳤네?」 했어요.', en('as Steven Mithen emphasizes'), '이 as 는 뭐야? // 접속사예요, 누가 강조하듯이.'],
      ['바깥 주어 societies 와 정동사 tend 가 따로 서 있으니 뼈대가 멀쩡해요.', '삽입절은 그 뼈대 밖에 걸린 장식이에요.'],
      ['as 는 삽입절을 여는 접속사, 바깥 뼈대는 societies tend 라 맞아요.'],
    ],
    3: [
      2,
      ['「which 말고 them 이어야 하지 않아?」 삼 번은 대명사로 바꿔 봤죠.', en('The dual expressions of this tendency'), '콤마 앞뒤 두 절을 잇는 접속사가 따로 있어? // 없어요.'],
      ['접속사가 없으니 이어 주는 관계대명사 which 가 필요해요.', 'of 의 목적어 자리라 형태도 맞고요.'],
      ['접속사 없이 두 절을 잇는 자리라 which 가 맞아요.'],
    ],
    5: [
      6,
      ['오 번은 itself 가 낯설어서 「it 이면 되지 않나?」 싶었죠.', en('an unlettered humanity'), '되새기는 주어는 누구야? // 글 모르는 인류, 그 자신을 되새겨요.'],
      ['주어와 목적어가 같은 대상이니 재귀대명사가 맞아요.', '뒤의 its 도 같은 humanity 를 받아 일관되죠.', '그러니 여기는 손댈 곳이 없어요.'],
      ['주어 자신을 되새기니 재귀대명사 itself 가 맞아요.'],
    ],
  },
})

// ── 2020#30 R-VOCAB (도장 없음) ───────────────────────────────────
items['2020#30'] = item('2020#30', {
  noStamp: true,
  note: {
    evidence: [5],
    support: [4],
    lureSpots: { 1: [1], 2: [3], 3: [4], 5: [6] },
    lureHow: {
      1: '확인한다는 뜻의 establish 를 낯선 뜻으로 읽게 해 의심하게 했다',
      2: '모순되지 않는다는 consistent 를 뱀 공포와 맞아야 한다는 뜻으로 읽게 했다',
      3: '탈락을 뜻하는 unsatisfactory 의 부정 꼴을 수상하게 보이게 했다',
      5: 'plausible 과 같은 무리인 sensible 을 막연한 말로 보이게 했다',
    },
    pairs: {
      answer: [
        { from: 'other plausible options are being ignored', to: 'accepting(받아들이기 전에)', k: '방향' },
        { from: 'we should pause to reflect', to: '남은 설명을 믿기 전 멈춤', k: '방향' },
      ],
      lures: {
        1: [{ from: 'establish', to: 'establish', k: '낱말', kind: '맞는 쓰임', keep: '확인' }],
        2: [{ from: 'consistent', to: 'consistent', k: '낱말', kind: '맞는 쓰임', keep: '양립' }],
        3: [{ from: 'unsatisfactory', to: 'unsatisfactory', k: '낱말', kind: '맞는 쓰임', keep: '탈락' }],
        5: [{ from: 'sensible', to: 'sensible', k: '낱말', kind: '맞는 쓰임', keep: 'plausible 과 같은 무리' }],
      },
    },
  },
  case_line: { cue: 'pause to reflect 와 other plausible options 는 남은 설명을 받아들이기 전의 점검을 요구한다', evidence: [4, 5], quotes: ['pause to reflect', 'other plausible options'] },
  open: [
    [
      '여러분, 어휘 밑줄은 문장 하나만 떼어 읽으면 다 말이 되는 것처럼 들려요.',
      '「신중하라는 말이네, 자연스럽다.」 이 느낌이 제일 위험해요.',
      '이 글은 공포증이 있는 Paula 사례로 시작해서, 선택지가 둘뿐이라는 숨은 전제를 경고해요.',
    ],
    [
      '그래서 밑줄 낱말마다, 글이 가는 방향에 맞는지 반대말을 넣으면 더 맞는지 대 봐요.',
      '앞 절과 뒤 절이 서로 이어지는지가 기준이에요.',
    ],
  ],
  openAsk: { prompt: '이 글이 경고하는 사람은 어떤 사람일까요?', options: ['남은 하나를 서둘러 믿는 사람', '모든 설명을 끝까지 의심하는 사람'], accept: 0 },
  tr: [
    ['sentence:1', ['Paula 사례부터. 뱀 아니면 거미라고 놓고, 뱀은 아니라고 확인했대.', '그럼 결론은? // 거미.', '근데 그 결론은 정말 뱀이나 거미 둘 중 하나일 때만 맞죠.']],
    ['sentence:4', ['이걸 일반화해요. 설명이 여럿 있는데 하나만 빼고 다 떨어졌대.', en('we should pause to reflect'), '멈추고 생각하래. 왜 멈춰? // 남은 하나를 덥석 믿기 전에.']],
    ['sentence:5', [en('consider whether other plausible options'), '다른 그럴듯한 후보가 빠졌는지 따져 보래.', '그런데 밑줄은 남은 설명을 부정하기 전이래. 부정하려는 사람이 다른 후보를 찾을 까닭이 있어? // 없어요.', '받아들이기 전에, accepting 이어야 해요. 사 번이 틀린 낱말이에요.']],
  ],
  trAsk: ['다른 후보가 빠졌는지 따져 보라는 문장을 짚어 보세요', [5]],
  lures: {
    1: [
      1,
      ['「establish, 세우다? 뭘 세워?」 일 번에서 머뭇한 친구들 있죠.', en('establish that she is not afraid'), '결론을 내리려면 앞 단계가 어때야 해? // 확인돼 있어야죠.'],
      ['여기 establish 는 사실로 확인한다는 뜻이에요.', '뱀이 아님을 확인했으니 거미로 넘어가는 거고, 맞는 낱말이에요.'],
      ['뱀이 아님을 확인해야 거미로 가니 establish 가 맞아요.'],
    ],
    2: [
      3,
      ['이 번 고른 친구는 「뱀이 아닌데 다른 공포랑 맞는다고?」 하고 걸렸어요.', en('her being afraid of heights'), 'only 를 보세요. 공포증이 있다는 것만 안다면, 높은 곳 공포와 부딪쳐? // 안 부딪쳐요.'],
      ['모순되지 않는다, 양립한다. consistent 가 정확히 그 뜻이에요.', '앞 문장 reasonable only if 가 결론의 한계를 말한 흐름과도 맞죠.'],
      ['공포증만 안다면 다른 공포와 양립하니 consistent 가 맞아요.'],
    ],
    3: [
      4,
      ['「unsatisfactory, 부정 낱말이라 수상해.」 삼 번은 모양에 반응했어요.', en('all but one of those explanations'), '하나 빼고 전부가 어떻대? // 만족스럽지 않대, 그래서 탈락.'],
      ['Paula 사례에서 뱀이 떨어져 나간 걸 일반화한 말이에요.', '그래야 남은 하나가 생기니 이 자리에 맞아요.'],
      ['하나만 남기려면 나머지가 탈락해야 하니 unsatisfactory 가 맞아요.'],
    ],
    5: [
      6,
      ['오 번은 sensible 이 막연해 보여 손이 갔죠.', en('an important hidden assumption'), '숨은 전제가 뭐래? // 드러난 선택지가 합리적인 대안을 다 덮는다는 것.'],
      ['sensible 은 앞의 plausible 과 같은 무리, 그럴듯한 대안이에요.', '같은 범주를 가리키니 맞는 낱말이죠.', '숨은 전제를 정의하는 자리라 합리적이라는 말이 꼭 필요해요.'],
      ['sensible 은 앞의 plausible 과 같은 무리, 그럴듯한 대안을 가리키니 맞아요.'],
    ],
  },
})

// ── 2020#31 R-BLANK ───────────────────────────────────────────────
items['2020#31'] = item('2020#31', {
  note: {
    evidence: [1, 3],
    accept_evidence: [3],
    acceptWhy: { 3: '빈칸 문장 — 분석 reasoning 이 귀결을 적는 자리로 든다' },
    lureSpots: { 1: [3], 3: [3], 4: [3], 5: [3] },
    lureHow: {
      1: 'without question 같은 익숙한 짝 소리로, 확실하다는 칭찬 쪽 뜻을 넣게 했다',
      3: '과학 대 종교라는 익숙한 대립 구도를 빈칸에 들였다',
      4: '목록이 다양하다는 겉모양에 기대, 평가와 상관없는 다양성을 넣었다',
      5: 'subjective 와 뜻이 붙은 bias 로, 깎아내림을 편향 없다는 칭찬으로 뒤집었다',
    },
    pairs: {
      answer: [
        { from: 'labelled as merely subjective', to: 'of little account', k: '평가 방향' },
        { from: 'the only truth there is', to: '세계 서술의 몫 없음', k: '근거' },
      ],
      lures: {
        1: [{ from: '깎아내림', to: 'of little question(확실함)', k: '평가 방향', kind: '익숙한 짝 소리', keep: 'of little' }],
        3: [{ from: '세계 서술의 값', to: 'controversy', k: '화제', kind: '지문 밖 구도', keep: '예술 · 종교' }],
        4: [{ from: '목록이 받는 평가', to: 'variation', k: '대상', kind: '평가와 무관', keep: '목록' }],
        5: [{ from: 'merely subjective', to: 'of little bias(칭찬)', k: '평가 방향', kind: '부호 뒤집힘', keep: 'subjective' }],
      },
    },
  },
  case_line: { cue: 'merely subjective 의 깎아내림을 therefore 가 받아, 세계를 서술하는 값이 거의 없다는 자리다', evidence: [1, 3], quotes: ['merely subjective'] },
  open: [
    [
      '여러분, 선지가 낱말 하나씩이면 「of little 뒤에 넣어서 소리가 되는 거.」 하고 귀로 고르게 돼요.',
      '근데 of little 뒤 명사가 깎아내리는 말이 되느냐가 먼저예요.',
      '이 글은 과학만이 진리라는 생각, 과학주의를 다뤄요.',
    ],
    [
      '빈칸 앞 평가가 깎아내리는 쪽인지 추켜세우는 쪽인지 먼저 정해요.',
      '그 방향을 therefore 가 그대로 넘겨받는지가 다음 확인이에요.',
    ],
  ],
  openAsk: { prompt: 'merely subjective 라는 꼬리표는 어떤 평가일까요?', options: ['깎아내리는 평가', '추켜세우는 평가'], accept: 0 },
  tr: [
    ['sentence:1', [en('the only truth there is'), '과학적 서술만이 유일한 진리래.', '그럼 과학 아닌 접근은 세계를 그리는 데 몫이 얼마야? // 거의 없죠.']],
    ['sentence:3', ['결과 문장으로 가요. 예술, 종교, 감정이 어떻게 찍힌대?', en('labelled as merely subjective'), '그냥 주관적이라는 꼬리표예요. 그리고 therefore, 그래서 세계를 서술하는 데 거의 뭐가 없다고? // 쓸모가 없다고.', 'of little account, 거의 중요하지 않다. 깎아내림을 그대로 이어받는 이 번이에요.']],
    ['sentence:4', ['끝 문장도 같은 쪽을 봐요. 과학철학은 거친 과학주의를 피하고 균형을 찾는대.']],
  ],
  trAsk: ['과학이 아닌 접근이 받는 꼬리표가 든 문장을 짚어 보세요', [3]],
  lures: {
    1: [
      3,
      ['「without question, 많이 본 짝이잖아.」 일 번은 익숙한 소리로 골랐어요.', en('may become labelled as merely subjective'), '근데 of little question 은 무슨 뜻이 돼? // 의심할 게 거의 없다, 확실하다.'],
      ['확실하다는 건 칭찬이에요. 바로 앞은 깎아내렸는데요.', '익숙한 짝 소리에 기댄 어휘 함정, 출제자가 노린 건 우리 귀예요.'],
      ['of little question 은 확실하다는 칭찬, 방향이 어긋난 어휘 함정이에요.'],
    ],
    3: [
      3,
      ['「과학 대 종교, 논쟁이지.」 삼 번은 익숙한 대립 그림을 꺼냈죠.', en('all the arts, religion'), '논쟁이 거의 없다고 하면, 그게 깎아내림이야? // 아니, 오히려 조용하다는 말.'],
      ['끝 문장도 균형을 찾는다고만 하지 논쟁 크기는 안 재요.', '우리 머릿속 구도를 빈칸에 넣은 지문 밖 상식이에요.'],
      ['논쟁 구도는 우리 머릿속 그림, 지문 밖 상식이에요.'],
    ],
    4: [
      3,
      ['사 번 속말은 「예술, 종교, 감정, 목록이 다양하네.」였죠.', en('emotional and value-laden ways'), '빈칸은 목록의 성질을 담아, 목록이 받는 평가를 담아? // 받는 평가요.'],
      ['다양함이 많고 적음은 세계를 서술하는 값과 상관없어요.', '목록 모양에 끌려 고르게 만든 무관 선지예요.'],
      ['다양성은 평가와 상관없는 말, 무관 선지예요.'],
    ],
    5: [
      3,
      ['「subjective 랑 bias, 뜻이 붙어 있네.」 오 번은 낱말 친척을 찾았어요.', en('therefore of little'), '편향이 거의 없다면 칭찬이야, 깎음이야? // 칭찬이요.'],
      ['주관적이라고 깎아 놓고 therefore 로 편향 없다고 이으면 문장이 스스로 엎어져요.', '방향을 거꾸로 돌린 반대 진술이에요.'],
      ['편향이 적다는 칭찬은 앞의 깎아내림과 거꾸로, 반대 진술이에요.'],
    ],
  },
})

// ── 2020#32 R-BLANK ───────────────────────────────────────────────
items['2020#32'] = item('2020#32', {
  note: {
    evidence: [4, 1],
    accept_evidence: [1],
    acceptWhy: { 1: '빈칸이 든 실험 절차 문장 — 결과 문장이 정한 조건이 이 자리를 채운다' },
    lureSpots: { 1: [1], 2: [3], 3: [3], 4: [4] },
    lureHow: {
      1: '동시에 달렸다는 synchronously 를 모든 것이 같다로 넓혀, 도착점까지 같게 만들었다',
      2: '속도가 다르다는 절반은 맞게 두고, 같은 끝에 도착했다는 틀린 절반을 붙였다',
      3: '같은 속도라는 통제 실험 상식으로, 공간 단서가 생기지 않는 실험을 꾸몄다',
      4: '결과 문장의 further 를 빌려 두 차 사이 비교를 기대치 비교로 바꾸고 같은 지점 정지를 붙였다',
    },
    pairs: {
      answer: [
        { from: 'started and stopped running together', to: '같은 시간', k: '조건' },
        { from: 'stopped further ahead', to: 'stopping further down the track', k: '조건' },
      ],
      lures: {
        1: [{ from: '멈춘 자리가 다름', to: 'reaching the identical spot', k: '도착점', kind: '부호 뒤집힘', keep: '동시에' }],
        2: [{ from: '멈춘 자리가 다름', to: 'arriving at the same end', k: '도착점', kind: '절반만 맞음', keep: '속도가 다름' }],
        3: [{ from: '속도가 달라야 함', to: 'keeping the same speed', k: '속도', kind: '실험과 동떨어짐', keep: '두 차' }],
        4: [{ from: 'further ahead(두 차 사이)', to: 'further than expected', k: '비교 기준', kind: '낱말 겹침', keep: 'further' }],
      },
    },
  },
  case_line: { cue: '(correct) 와 (incorrect) 가 시간은 같고 멈춘 자리는 달랐다는 두 조건을 걸어 빈칸 장면을 정한다', evidence: [4], quotes: [] },
  open: [
    [
      '여러분, 실험 설명에 동시에라는 말이 보이면 「다 똑같이 달렸구나.」 하고 넓혀 읽기 쉬워요.',
      '근데 빈칸 실험이 어떻게 생겼는지는 맨 끝 결과 문장이 알려 줘요.',
      '피아제가 아이들한테 장난감 차 두 대를 보여 주고 시간을 묻는 실험이에요.',
    ],
    [
      '결과 문장엔 맞음과 틀림 표시가 붙어 있어요. 이 둘이 실험 조건을 하나씩 정해요.',
      '맞은 판단에서 하나, 틀린 판단에서 하나, 조건 둘을 들고 선지로 가요.',
    ],
  ],
  openAsk: { prompt: '아이의 틀린 판단은 실험에 대해 무엇을 알려 줄까요?', options: ['실제로는 다르게 생긴 점', '실험이 실패했다는 점'], accept: 0 },
  tr: [
    ['sentence:1', ['빈칸 문장은 두 차가 나란한 길에서 동시에 달리는 장면이에요.', '아이들한테 같은 시간 달렸는지 묻고 이유도 대 보래.']],
    ['sentence:4', [en('started and stopped running together'), '같이 출발하고 같이 멈췄다, 괄호에 맞음. 그럼 달린 시간은? // 같아요.', en('the car which stopped further ahead'), '더 앞에서 멈춘 차가 더 오래 달렸다, 이건 틀림.', '틀린 판단이 나오려면 멈춘 자리가 어때야 해? // 달라야죠.']],
    ['answer', ['시간은 같고 거리는 달라. 그럼 속도는? // 한 차가 더 빨라야 해요.', '한 차가 더 빨리 달려 트랙 더 아래에서 멈춘다, 오 번이에요.']],
  ],
  trAsk: ['아이의 판단을 맞음과 틀림으로 나눠 표시한 문장을 짚어 보세요', [4]],
  lures: {
    1: [
      1,
      ['「synchronously, 동시에. 그럼 도착점도 같겠지.」 일 번은 이렇게 넓혔어요.', en('running synchronously on parallel tracks'), '도착점이 같다면, 더 앞에서 멈춘 차가 생길 수 있어? // 못 생겨요.'],
      ['그런데 결과 문장엔 그 차가 분명히 있죠.', '실제로 다른 멈춘 자리를 같은 자리로 뒤집은 반대 진술이에요.'],
      ['같은 자리에서 멈췄다면 앞서 멈춘 차가 없으니, 거꾸로 세운 반대 진술이에요.'],
    ],
    2: [
      3,
      ['이 번은 속도가 바뀐다는 앞부분에 「다르긴 하네.」 하고 멈췄죠.', en('durations by distance'), '아이가 헷갈리는 건 속도 변화야, 공간과 시간이야? // 공간과 시간이요.'],
      ['뒤의 같은 끝 도착은 일 번과 같은 구멍이고, 속도가 오르내렸다는 근거도 없어요.', '앞 절반만 그럴듯한 부분 사실이에요.'],
      ['속도 오르내림도 근거 없고 같은 끝 도착도 틀린 부분 사실이에요.'],
    ],
    3: [
      3,
      ['삼 번 속말은 「같은 속도, 통제된 실험답다.」였죠.', en('stopping times by stopping points'), '속도가 같으면 멈춘 자리도 같아지죠. 그럼 아이가 속을 공간 단서가 있어? // 없어요.'],
      ['재고 싶은 혼동이 아예 안 생기는 실험이 돼요.', '그럴듯한 실험 꼴로 꾸몄지만 지문 실험과 동떨어진 무관 선지예요.'],
      ['같은 속도면 혼동이 안 생기니 지문 실험과 동떨어진 무관 선지예요.'],
    ],
    4: [
      4,
      ['「further, 결과 문장에 그대로 있다!」 사 번은 이 낱말 하나를 믿었어요.', en('stopped further ahead'), '결과 문장의 further 는 뭐랑 비교해? // 두 차 사이요. 선지는 기대치랑 비교하고.'],
      ['게다가 두 차가 같은 지점에서 멈췄다니, 앞서 멈춘 차가 또 사라져요.', '낱말 겹침으로 끌어들인 어휘 함정이에요.'],
      ['further 는 두 차 사이 비교인데 기대치로 바꾼 어휘 함정이에요.'],
    ],
  },
})

// ── 2020#33 R-BLANK ───────────────────────────────────────────────
items['2020#33'] = item('2020#33', {
  note: {
    evidence: [9, 5],
    accept_evidence: [5, 0],
    acceptWhy: { 5: '분석 reasoning 이 빈칸 대립을 다시 쓰는 문장으로 든다', 0: '빈칸 문장(not A but B)' },
    lureSpots: { 1: [0], 2: [7], 3: [9], 4: [9] },
    lureHow: {
      1: '빈칸 문장의 주어 high-tech goods 에 붙는 말처럼, 지문에 없는 기능 개선을 넣었다',
      2: '공급이 왜 더 필요해지는지 대던 친환경 기술을 결론으로 올렸다',
      3: '기술 보급이라는 익숙한 담론을 빈칸에 들였다',
      4: '공급을 늘린다는 조건을 정부 정책이라는 주체로 키웠다',
    },
    pairs: {
      answer: [
        { from: 'outpace our material supplies', to: 'secure the ingredients', k: '대립 B' },
        { from: 'increasing today’s limited supplies', to: 'our ability to secure', k: '조건' },
      ],
      lures: {
        1: [{ from: '재료 확보', to: 'update and improvement of their functions', k: '대립 B', kind: '지문에 없는 화제', keep: 'high-tech goods' }],
        2: [{ from: '공급 조건', to: 'eco-friendly', k: '결론', kind: '소재를 결론으로', keep: 'green technologies' }],
        3: [{ from: '공급량', to: 'wider distribution', k: '대상', kind: '지문 밖 담론', keep: 'technologies' }],
        4: [{ from: '공급을 늘림', to: 'governmental policies', k: '주체', kind: '범위 키움', keep: 'supplies' }],
      },
    },
  },
  case_line: { cue: 'not in the limitations of our minds 의 짝은 outpace 뒤 material supplies, 곧 재료 확보다', evidence: [0, 5, 9], quotes: ['outpace our material supplies'] },
  open: [
    [
      '여러분, 빈칸이 not A but B 의 B 자리에 있으면, A 를 읽는 순간 B 는 그 반대 짝으로 정해져요.',
      '근데 이 글은 중간에 친환경 기술, 기후 변화로 소재가 확 넓어져요.',
      '「친환경 얘기구나.」 소재를 따라가면 B 자리를 잃어버려요.',
    ],
    [
      'A 는 우리 생각의 한계예요. 그럼 B 는 생각이 아닌 무엇일까, 그 짝 하나만 들고 끝까지 가요.',
      '중간 소재는 그 짝을 받치는 근거로만 읽어요.',
    ],
  ],
  openAsk: { prompt: '생각의 한계와 짝을 이루는 B 는 어느 쪽일까요?', options: ['생각 밖, 물질 쪽 조건', '또 다른 생각의 장점'], accept: 0 },
  tr: [
    ['sentence:0', ['빈칸 문장이에요. 첨단 제품의 미래가 생각의 한계에 달린 게 아니래.']],
    ['sentence:5', [en('outpace our material supplies'), '우리 재주가 곧 물질 공급을 앞지른대.', '그럼 막히는 곳은 어디로 옮겨 가? // 생각이 아니라 재료 쪽.']],
    ['sentence:7', ['희소 금속이 전기차, 풍력, 태양광의 핵심 재료래.', en('key ingredients')]],
    ['sentence:9', [en('increasing today’s limited supplies'), '공급을 늘리지 않으면 가망이 없대. 병목이 재료라고 못박았죠.', '만들 재료를 손에 넣는 능력, 오 번이에요.']],
  ],
  trAsk: ['공급을 늘리지 않으면 가망이 없다고 못박는 문장을 짚어 보세요', [9]],
  lures: {
    1: [
      0,
      ['「주어가 첨단 제품이니까 기능 개선이지.」 일 번은 주어에 붙는 말을 골랐어요.', en('our high-tech goods'), '이 글에 기능이나 성능을 다루는 문장이 있어? // 없어요.'],
      ['오히려 아이디어 쪽은 남아돈다고 했죠.', '제품 낱말에 붙여 꾸민 무관 선지예요.'],
      ['기능 개선은 지문 어디에도 없는 말, 무관 선지예요.'],
    ],
    2: [
      7,
      ['이 번은 친환경 기술이 잔뜩 나오니 「결론은 친환경이네.」 했죠.', en('key ingredients in green technologies'), '이 문장은 희소 금속이 왜 더 필요해지는지를 대는 거야, 결론이야? // 필요해지는 이유요.'],
      ['끝 문장이 건 조건은 친환경이 아니라 공급이에요.', '소재 일부를 결론으로 올린 부분 사실, 출제자가 소재 겹침을 노렸어요.'],
      ['친환경은 공급 문제를 받치는 소재일 뿐, 결론으로 올린 부분 사실이에요.'],
    ],
    3: [
      9,
      ['「기술은 널리 퍼져야지.」 삼 번은 익숙한 보급 담론을 들고 왔어요.', en('we have no chance of developing'), '끝 문장이 말하는 건 퍼뜨리는 범위야, 공급량이야? // 공급량이요.'],
      ['분배나 보급을 다룬 줄은 한 줄도 없어요.', '세상 이야기를 빈칸에 들인 지문 밖 상식이에요.'],
      ['보급 담론은 세상 이야기, 지문 밖 상식이에요.'],
    ],
    4: [
      9,
      ['사 번은 supplies 가 끝 문장이랑 겹쳐서 「근거 찾았다!」 싶었죠.', en('today’s limited supplies'), '그 공급을 늘리는 주체가 정부라고 해? // 주체는 안 정했어요.'],
      ['정부, 정책, 규제라는 말은 지문에 한 번도 없어요.', '공급이라는 조건을 정부 정책으로 키운 범위 과대예요.'],
      ['늘려야 할 공급을 정부 정책 얘기로 키운 범위 과대예요.'],
    ],
  },
})

// ── 2020#34 R-BLANK ───────────────────────────────────────────────
items['2020#34'] = item('2020#34', {
  note: {
    evidence: [6],
    accept_evidence: [4],
    acceptWhy: { 4: '빈칸이 든 양보 문장' },
    support: [3, 5],
    lureSpots: { 1: [6], 3: [1], 4: [4], 5: [6] },
    lureHow: {
      1: '반례 쪽 말(fluctuate)을 양보 자리의 통설로 넣어, However 가 뒤집을 것을 없앴다',
      3: '한슬릭이 으뜸이라고 한 primary 를 빌려 hardly 로 부정했다',
      4: '세계의 음악 문화라는 말에 다양성 담론을 붙여, 측정되는 음이라는 통설을 부정했다',
      5: '반례로 든 두 나라 음악을 문화 특징 이야기로 비틀었다',
    },
    pairs: {
      answer: [
        { from: 'among the defining features of music', to: 'not only fixed', k: '통설' },
        { from: 'which the music is organized', to: 'organized into a series of discrete steps', k: '통설 세부' },
      ],
      lures: {
        1: [{ from: '통설(고정 음)', to: 'naturally fluctuating', k: '편', kind: '반례 쪽 말', keep: 'fluctuate' }],
        3: [{ from: 'the primary and essential condition', to: 'hardly considered a primary', k: '부호', kind: '부호 뒤집힘', keep: 'primary' }],
        4: [{ from: 'measurable tone', to: 'immeasurable', k: '부호', kind: '지문 밖 담론', keep: 'world’s musical cultures' }],
        5: [{ from: 'counter-examples', to: 'cultural features', k: '역할', kind: '역할 바꿈', keep: '일본 · 한국 음악' }],
      },
    },
  },
  case_line: { cue: 'Now it is true 의 양보 자리라, However 가 뒤집을 통설인 organized 된 고정 음 계단이 들어간다', evidence: [4, 6], quotes: ['which the music is organized'] },
  open: [
    [
      '여러분, 선지에 지문 낱말이 그대로 있으면 일단 믿고 싶죠. 이 문항은 그게 제일 위험해요.',
      '빈칸 문장 머리가 Now it is true that 이거든.',
      '이건 필자가 반박하기 전에 상대 말을 한 번 인정해 주는 자리예요.',
    ],
    [
      '그래서 빈칸에는 필자의 결론이 아니라, 곧 However 로 뒤집힐 통설이 들어가요.',
      '반례가 무엇을 물어뜯는지 보면 통설의 모양이 보여요.',
    ],
  ],
  openAsk: { prompt: '양보 자리의 빈칸에 들어갈 것은?', options: ['곧 뒤집힐 통설', '필자가 내린 결론'], accept: 0 },
  tr: [
    ['sentence:3', ['한슬릭부터 봐요. 측정할 수 있는 음이 음악의 으뜸 조건이래.', '그 뒤 저자들도 같은 생각이었대.', en('among the defining features of music'), '고정 음높이가 음악을 정의하는 특징이라고요.']],
    ['sentence:4', ['그리고 빈칸 문장. 맞긴 맞아, 하고 상대 말을 인정하는 머리예요.', '바로 다음이 However, 그건 정의가 아니라 일반화일 뿐이래.']],
    ['sentence:6', ['반례가 뭐래? 샤쿠하치와 산조.', en('fluctuate constantly around the notional pitches'), '정해 둔 음 주위를 오르내린대. 주위라고 하려면 기준음이 어때야 해? // 여러 개 정해져 있어야죠.', en('which the music is organized'), '그 기준음들로 음악이 짜여 있대. 그러니 통설은 고정되고 계단처럼 짜인 음, 이 번이에요.']],
  ],
  trAsk: ['정해 둔 음 주위를 오르내리는 반례 문장을 짚어 보세요', [6]],
  lures: {
    1: [
      6,
      ['「naturally fluctuating, 반례 문장이랑 낱말까지 겹치네!」 일 번은 이 겹침이 제일 셌어요.', en('fluctuate constantly'), '그런데 이 반례는 빈칸 편이야, However 뒤에서 빈칸을 뒤집는 편이야? // 뒤집는 편이요.'],
      ['빈칸이 반례랑 같은 편이면 However 가 뒤집을 게 없어져요.', '필자 결론을 인정 자리에 앉힌 반대 진술이에요.'],
      ['반례 쪽 말을 통설 자리에 넣은 반대 진술, However 가 설 곳이 없어요.'],
    ],
    3: [
      1,
      ['삼 번은 primary 가 한슬릭 문장에서 그대로 와서 믿음이 갔죠.', en('the primary and essential condition'), '한슬릭은 측정되는 음을 으뜸이라고 했어, 아니라고 했어? // 으뜸이라고요.'],
      ['선지는 거기에 hardly 를 붙여 거꾸로 돌렸어요.', '낱말 하나 빌려 와 뜻을 엎은 어휘 함정이에요.'],
      ['한슬릭이 으뜸이라 한 primary 를 빌려 hardly 로 엎은 어휘 함정이에요.'],
    ],
    4: [
      4,
      ['「세계 음악 문화? 다양하고 복잡하겠지.」 사 번은 이 말에 기대감이 붙었죠.', en('the world’s musical cultures'), '그럼 측정할 수 없다는 말, 한슬릭의 무엇을 거스르지? // measurable, 측정되는 음이요.'],
      ['인정하는 자리에서 통설의 핵심어를 부정할 순 없어요.', '다양성 담론을 끌고 온 지문 밖 상식이에요.'],
      ['다양하니 측정 못 한다는 건 우리 통념, 지문 밖 상식이에요.'],
    ],
    5: [
      6,
      ['오 번은 일본, 한국 음악이 나오니 「문화 특징 얘기네.」 했어요.', en('Japanese shakuhachi music'), '이 두 음악은 문화 소개로 나왔어, 반례로 나왔어? // 반례요.'],
      ['음높이가 문화를 실어 나른다는 서술은 지문에 없어요.', '나라 이름에 기대 문화 이야기로 비튼 무관 선지예요.'],
      ['두 음악은 반례였을 뿐, 문화 운반 얘기는 무관 선지예요.'],
    ],
  },
})

module.exports = items
