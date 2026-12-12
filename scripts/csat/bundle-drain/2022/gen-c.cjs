// scripts/csat/bundle-drain/2022/gen-c.cjs
// 2022 수능 29~34 item-v1 작성본. 원천: input.json(최신 발행 분석 · 읽기 전용). 적재: merge.cjs.
// 30 은 최신 분석에 오답 함정 이름이 비어 있어 noStamp. 29 는 어법이라 함정 대신 어법 포인트를 말한다.
const { en, item } = require('./lib.cjs')

const items = {}

// ── 2022#29 R-GRAMMAR ─────────────────────────────────────────────
items['2022#29'] = item('2022#29', {
  note: {
    evidence: [7],
    frame: '밑줄 뒤 절이 완전하면 명사절 접속사',
    lureHow: {
      1: '분사구문 — 앞 절에 정동사 divides 가 있고 주절도 채워져 있어, 접속사 없는 자리는 분사 producing 이 맞다',
      2: '대동사 — 비교 대상이 크기라는 상태라 be 동사, 지난 시점이라 was 가 맞다',
      3: '병렬 — and 가 잇는 짝은 matures 이고 주어가 it 이라 differentiates 가 맞다',
      5: '형용사구 후치 수식 — 정동사 has 가 이미 있어, each 뒤는 동사 없이 responsible 로 parts 를 꾸민다',
    },
    pairs: {
      answer: [
        { from: 'metabolism and structure should be complex', to: '주어 · 동사 · 보어가 다 있는 절', k: '절의 완전성' },
        { from: 'What', to: 'That', k: '어법 형태' },
      ],
      lures: {
        1: [{ from: 'divides, producing', to: '분사구문', k: '어법 형태', kind: '맞는 형태', keep: 'producing' }],
        2: [{ from: 'as the mother cell was', to: 'be 대동사 과거', k: '어법 형태', kind: '맞는 형태', keep: 'was' }],
        3: [{ from: 'matures and differentiates', to: '정동사 병렬', k: '어법 형태', kind: '맞는 형태', keep: 'differentiates' }],
        5: [{ from: 'each responsible for', to: '형용사구 후치 수식', k: '어법 형태', kind: '맞는 형태', keep: 'responsible' }],
      },
    },
  },
  case_line: { cue: '밑줄 뒤 절이 주어와 동사, 보어를 다 갖춰 What 이 채울 빈자리가 없고, 절 전체가 주어다', evidence: [7], quotes: ['should be complex', 'would not be surprising'] },
  open: [
    ['여러분, 어법 문제는 밑줄 낱말의 뜻을 보지 않아요. 그 자리가 어떤 형태를 요구하는지를 봐요.', '이 글은 세포의 일생 이야기예요. 밑줄이 분사, 대동사, 동사, 문장 맨 앞 낱말, 형용사에 걸려 있어요.'],
    ['밑줄마다 그 문장의 정동사가 몇 개인지, 접속사가 몇 개인지부터 세요.', '문장 맨 앞 밑줄이면, 뒤 절에 빈 성분이 있는지 확인해요.'],
  ],
  tr: [
    ['sentence:7', ['문장 맨 앞 밑줄로 가요. 뒤를 끊어 읽어요.', en('cell metabolism and structure'), '이게 주어, should be 가 동사, complex 가 보어예요.', '빠진 자리가 있어요? // 하나도 없어요.']],
    ['sentence:7', ['그럼 What 은 무슨 자리를 채우죠? // 채울 게 없어요.', '그리고 이 덩어리 뒤에 would not be surprising 이 와요. 이 덩어리 전체가 주어예요.', '완전한 절을 주어 명사절로 묶는 건 That 이에요.']],
    ['answer', ['그래서 틀린 건 사 번, What 을 That 으로 고쳐야 해요.', '뒤에 they are rather simple 이 대사와 구조를 되받는 것도 그 절이 하나의 사실이라는 표시예요.']],
  ],
  trAsk: ['밑줄 뒤 절이 완전한 문장을 짚어 보세요', [7]],
  lures: {
    1: [
      2,
      ['일 번, 쉼표 뒤에 접속사 없이 -ing 가 붙어요. 「and produces 가 빠진 거 아냐?」', '이 문장의 정동사를 세 봐요. 주절에 is, when 절에 divides.'],
      ['정동사 둘에 접속사는 when 하나. 이미 맞아떨어져서 동사가 더 들어올 수 없어요.', '그래서 분사 producing 이 맞고, 두 딸세포를 만드는 건 그 어미 세포예요.', '분사구문 주어 일치 자리예요.'],
      ['정동사가 이미 다 찼어요. 어미 세포가 만드는 분사구문, producing 이 맞아요.'],
    ],
    2: [
      3,
      ['이 번, as large as the mother cell 뒤에 was 하나만 덩그러니 있어요.', '「뒤에 아무것도 없는데 was 가 왜 있지?」 군더더기로 보였죠.'],
      ['비교하는 건 어미 세포가 컸던 상태예요. 상태를 받으니 be 동사가 대신 서요.', '어미 세포가 그만큼 컸던 건 지난 일이라 과거형 was 예요.', '대동사가 be 를 대신하는 자리, 형태가 맞아요.'],
      ['크기 상태를 받는 be 대동사, 지난 일이라 was 가 맞아요.'],
    ],
    3: [
      5,
      ['삼 번은 바로 앞에 divide 원형이 보여요. 「divide 랑 맞춰서 differentiate 아냐?」', '그런데 divide 는 prepares to 뒤에 붙은 부정사예요.'],
      ['or 가 잇는 건 prepares 와 matures, and 가 잇는 건 matures 와 밑줄이에요.', '짝이 matures 이고 주어가 it 이니 -s 가 붙은 differentiates 가 맞아요.', '병렬 짝을 잘못 고르면 여기서 흔들려요. and 와 or 가 각각 무엇을 잇는지 따로 표시해 봐요.'],
      ['병렬 짝은 divide 가 아니라 matures 예요. 그래서 differentiates 가 맞아요.'],
    ],
    5: [
      8,
      ['오 번, each 뒤에 동사가 없어요. 「is 가 빠졌나?」', '이 문장에는 이미 정동사 has 가 있고 접속사는 없어요.'],
      ['여기에 동사를 넣으면 접속사 없이 절이 둘이 돼요.', 'each responsible for 는 앞의 parts 를 받아 꾸미는 형용사구예요.', '동격으로 뒤에서 꾸미는 자리라 형태가 맞아요.'],
      ['has 가 이미 있어요. each 뒤 responsible 은 parts 를 꾸미는 형용사구예요.'],
    ],
  },
})

// ── 2022#30 R-VOCAB (noStamp) ─────────────────────────────────────
items['2022#30'] = item('2022#30', {
  noStamp: true,
  note: {
    evidence: [1],
    support: [3, 4],
    typeScene: {
      kind: 'vocab',
      clues: ['reduce yields', 'increase production costs', 'In addition'],
      need: '유기농을 크게 넓힐 때의 단점을 하나 더 잇는 자리',
      word: 'benefits',
      says: '거름 · 녹비를 널리 쓰는 데 이점이 있다',
      swap: 'drawbacks — 단점이 있다',
    },
    lureHow: {
      1: 'however 로 덜 해롭다는 견해에 맞서 단점을 꺼내는 자리라, 수확량을 줄인다가 비용 증가와 같은 방향이다',
      2: 'because 절이 유기 질소가 모자라거나 비싸다고 하니 무기 질소가 필수라는 말과 맞는다',
      4: '잡초 제거에 손 노동이 많이 드는 단점 위에, 그 일을 하려는 사람이 더 적다가 같은 방향으로 얹힌다',
      5: 'however 로 단점 나열에서 돌아선 뒤라, 지속 가능성에 기여한다는 긍정이 맞다',
    },
    pairs: {
      answer: [
        { from: 'reduce yields and increase production costs', to: '단점 나열 시작', k: '방향' },
        { from: 'In addition', to: '같은 방향 하나 더', k: '연결' },
        { from: 'benefits', to: 'drawbacks', k: '낱말 방향' },
      ],
      lures: {
        1: [{ from: 'reduce yields', to: '단점', k: '낱말 방향', kind: '방향 맞음', keep: 'increase production costs' }],
        2: [{ from: 'either limited or more expensive', to: '무기 질소 필수', k: '낱말 방향', kind: '방향 맞음', keep: 'essential' }],
        4: [{ from: 'require much hand labor', to: '일손 부족', k: '낱말 방향', kind: '방향 맞음', keep: 'fewer' }],
        5: [{ from: 'such as the sensible use', to: '돌아선 뒤 긍정', k: '낱말 방향', kind: '방향 맞음', keep: 'contributions' }],
      },
    },
  },
  case_line: { cue: '유기농을 크게 넓히면 수확이 줄고 비용이 는다는 단점 나열이 시작되고, In addition 이 그 줄을 잇는다', evidence: [1, 3], quotes: ['reduce yields', 'In addition'] },
  open: [
    ['여러분, 이 글은 유기농이 땅에 덜 해롭다는 견해로 시작해요.', '그다음 however 가 나와요. 이런 글은 연결어마다 방향이 어디로 꺾이는지 화살표를 그려요.'],
    ['단점을 나열하는 줄에선 낱말이 다 단점 쪽이어야 해요.', '밑줄 낱말을 반대말로 바꿔 넣어 보고, 그게 더 자연스러우면 그 낱말이 틀린 거예요.'],
  ],
  tr: [
    ['sentence:1', ['however 뒤로 유기농을 크게 넓히면 어떻게 된대요?', en('reduce yields'), '수확은 줄고 비용은 늘어요. 단점 나열이 시작됐어요.', '이어서 무기 질소가 필수라는 문장도, 유기 질소가 모자라고 비싸다는 이유를 달아요.']],
    ['sentence:3', [en('In addition'), '또 하나를 더한대요. 같은 방향, 단점이 하나 더 와야 해요.', '그런데 거름이나 녹비를 널리 쓰는 데 이점이 있대요. 방향이 거꾸로죠.', '단점으로 바꿔 넣으면? // 거름을 많이 쓰는 데도 단점이 있다, 매끄러워요.']],
    ['answer', ['뒤의 잡초 제거 일손 이야기도 단점이라 나열이 이어지는 걸 확인해 줘요.', '그래서 쓰임이 어색한 건 삼 번이에요.']],
  ],
  trAsk: ['단점 나열을 시작하는 문장을 짚어 보세요', [1]],
  lures: {
    1: [
      1,
      ['일 번 reduce, 「줄인다니 좋은 말 아닌가?」 하고 멈칫했죠.', '무엇을 줄이는지 봐요. 수확량이에요. 그리고 and 뒤엔 생산 비용이 늘어요.'],
      ['수확이 줄고 비용이 느는 건 둘 다 손해 쪽이에요.', 'however 가 덜 해롭다는 견해에 맞서 단점을 꺼내는 자리라 방향이 딱 맞아요.'],
      ['줄어드는 건 수확량이에요. 비용 증가와 같은 손해 쪽, 맞아요.'],
    ],
    2: [
      2,
      ['이 번 essential, 무기 질소가 필수래요. 「유기농 글인데 화학 비료가 필수?」', 'because 뒤를 봐요. 유기 질소는 모자라거나 더 비싸대요.'],
      ['유기 쪽이 부족하니 생산성을 지키려면 무기 질소가 꼭 있어야 하죠.', '이유와 주장이 같은 쪽을 가리키니 쓰임이 맞아요.'],
      ['because 절이 유기 질소 부족을 말하니, 무기 질소가 필수인 게 맞아요.'],
    ],
    4: [
      4,
      ['사 번 fewer, 「사회가 부유해지면 사람이 더 많아지지 않나?」', 'fewer 앞 절을 봐요. 약품을 못 쓰면 잡초 제거에 손 노동이 많이 든대요.'],
      ['그 고된 일을 하려는 사람은 부유해질수록 더 적어요.', '일손 구하기가 더 어렵다는 단점이 얹혀서 나열과 같은 방향이에요.'],
      ['손 노동이 많이 드는데 할 사람은 더 적다, 단점 쪽으로 맞아요.'],
    ],
    5: [
      5,
      ['오 번 contributions 에서 「단점 나열인데 기여라니?」 하고 멈칫했죠.', '이 문장 앞에 however 가 다시 나와요. 윤작, 작물과 가축 결합 같은 방식 이야기예요.'],
      ['나열에서 돌아섰으니 이제는 좋은 쪽이 와야 해요.', '지속 가능성에 기여한다는 긍정이 돌아선 방향과 맞아요.'],
      ['however 로 돌아선 뒤라 기여한다는 긍정이 맞아요.'],
    ],
  },
})

// ── 2022#31 R-BLANK ───────────────────────────────────────────────
items['2022#31'] = item('2022#31', {
  note: {
    roles: ['claim', 'evidence', 'support', 'example', 'example', 'blank'],
    evidence: [1],
    support: [4],
    gate: {
      stack: '웃긴 동안은 진짜인지 지어낸 건지, 참인지 거짓인지 따지지 않는다',
      frame: 'not to provide ___ information',
      flips: true,
      note: 'not 이 틀을 뒤집는다 — 유머가 주지 않는 정보의 성질이 빈칸',
      answer: { piece: '사실에 맞는', through: '유머는 사실에 맞는 정보를 주려는 게 아니다', agree: true },
      lures: {
        1: { piece: '자세한', through: '유머는 자세한 정보를 주려는 게 아니다', agree: false, vocab: true },
        3: { piece: '쓸모 있는', through: '유머는 쓸모 있는 정보를 주려는 게 아니다', agree: false },
        4: { piece: '덧붙는', through: '유머는 덧붙는 정보를 주려는 게 아니다', agree: false },
        5: { piece: '다른 판본의', through: '유머는 다른 판본의 정보를 주려는 게 아니다', agree: false },
      },
    },
    lureHow: {
      1: 'making up a few details 의 details 를 빌려 왔지만, 그 문장은 세부를 지어내도 괜찮다는 말이다',
      3: '유머는 즐겁자고 하지 쓸모 있자고 하지 않는다는 통념을 빈칸 앞 즐거움과 짝지었다',
      4: '웃음을 더하려 세부를 지어낸다는 장면은 맞지만, 빈칸 축은 양이 아니라 참 · 거짓이다',
      5: '진짜 · 지어냄을 다른 판본으로 옮겨 읽게 했다. 여러 판본을 견주는 이야기는 없다',
    },
    pairs: {
      answer: [
        { from: 'true or false', to: '사실에 맞는', k: '근거' },
        { from: 'tries to correct the teller', to: '바로잡기를 막는다', k: '뒷받침' },
        { from: 'not to provide', to: '주지 않는 정보', k: '빈칸 틀' },
      ],
      lures: {
        1: [{ from: 'making up a few details', to: 'detailed', k: '대상', kind: '낱말만 같음', keep: 'details' }],
        3: [{ from: 'for the pleasure', to: 'useful', k: '축', kind: '지문 밖 통념', keep: '즐거움과 대비' }],
        4: [{ from: 'getting extra laughs', to: 'additional', k: '축', kind: '일부만 맞음', keep: '덧붙음' }],
        5: [{ from: 'real or fictional', to: 'alternative', k: '축', kind: '글에 없는 내용', keep: '허구' }],
      },
    },
  },
  case_line: { cue: '웃긴 동안은 진짜인지 지어낸 건지 따지지 않으니, 유머가 주지 않는 건 참 쪽 정보다', evidence: [1], quotes: ['true or false'] },
  open: [
    ['여러분, 이 글은 유머를 들을 때 머리가 어떻게 한발 물러나는지 말해요.', '중간에 스파게티를 쏟았다는 이야기를 바로잡는 사람이 나와요. 다른 사람들이 그만 끼어들라고 하죠.'],
    ['빈칸 문장엔 not 이 들어 있어요. 유머가 주지 않는 정보가 무엇인지가 빈칸이에요.', '앞에서 유머를 들을 때 신경 쓰지 않는다고 한 것을 찾아 그 말과 맞대요.'],
  ],
  tr: [
    ['sentence:1', ['웃긴 동안 우리는 무엇에 신경 쓰지 않는대요?', en('real or fictional, true or false'), '진짜인지 지어낸 건지, 참인지 거짓인지요.', '그래서 우스갯소리를 하는 사람에게 너그럽게 허락해 준대요.']],
    ['sentence:4', ['스파게티를 키보드와 모니터가 아니라 키보드에만 쏟았다고 고치는 사람.', '이 사람은 사실관계를 바로잡으려 했어요. 그런데 다들 끼어들지 말라고 해요.', '사실에 맞느냐는 유머에서 따질 일이 아니라는 거예요.']],
    ['answer', ['빈칸에 사실에 맞는을 넣어 읽어요. 즐거움을 주려는 거지, 사실에 맞는 정보를 주려는 게 아니다.', '참 거짓 축과 같은 뜻이 되는 건 이 번이에요.']],
  ],
  trAsk: ['유머를 들을 때 따지지 않는 것을 말한 문장을 짚어 보세요', [1]],
  lures: {
    1: [
      3,
      ['일 번 detailed, 여기 making up a few details 에 details 가 그대로 있어요.', '「세부 정보를 주려는 게 아니다, 매끄럽네.」'],
      ['그런데 그 문장은 세부를 지어내도 기꺼이 봐준다는 말이에요.', '세부가 많냐 적냐가 아니라 그게 진짜냐가 축이에요.', '같은 낱말에 기대게 한 어휘 함정이에요.'],
      ['details 는 지어내도 봐준다는 문장의 말이라, 세부 정보를 빈칸에 둔 건 어휘 함정이에요.'],
    ],
    3: [
      5,
      ['삼 번 useful, 빈칸 바로 앞에 즐거움이 있어요. 「즐거움이지 쓸모는 아니지.」', '여기 for the pleasure 랑 곧장 짝이 지어져요.'],
      ['그런데 지문에서 쓸모를 재는 문장이 하나라도 있어요? // 없어요.', '즐거움 대 유익함은 우리가 원래 가진 생각이에요. 지문 밖 상식 함정이에요.'],
      ['쓸모를 따지는 문장은 지문에 없어요. 통념에 기댄 지문 밖 상식이에요.'],
    ],
    4: [
      3,
      ['사 번 additional, 여기 getting extra laughs 장면은 실제로 뭔가를 덧붙여요.', '「덧붙이는 정보를 주려는 건 아니다, 말 되는데?」'],
      ['그 장면 자체는 맞아요. 그런데 고치려던 청중은 정보를 보태려던 게 아니라 틀린 걸 바로잡으려 했어요.', '양이 아니라 참 거짓이 축이에요. 장면 조각만 맞는 부분 사실 함정이에요.'],
      ['덧붙이는 장면은 맞지만 축은 참 거짓이에요, 부분 사실이에요.'],
    ],
    5: [
      1,
      ['오 번 alternative, 여기 real or fictional 의 지어낸 것을 다른 판본으로 옮겨 읽었어요.', '「진짜 판, 지어낸 판, 두 판본이네.」'],
      ['지문은 참인지 거짓인지 안 따진다고 했지, 다른 대안을 내놓는다고 하지 않았어요.', '여러 판본을 견주는 문장도 없어요, 무관 함정이에요.'],
      ['다른 판본을 견주는 이야기는 지문에 없어요, 무관이에요.'],
    ],
  },
})

// ── 2022#32 R-BLANK ───────────────────────────────────────────────
items['2022#32'] = item('2022#32', {
  note: {
    roles: ['blank', 'evidence', 'support', 'support', 'support', 'support'],
    evidence: [1],
    support: [2, 3],
    gate: {
      stack: '무엇을 다루느냐 말고, 어떻게 보여 주느냐 — 제시 방식',
      frame: 'not only its choice of topics but by its ___',
      flips: false,
      note: 'not only A but B — 빈칸은 다루는 내용과 다른 축',
      answer: { piece: '말과 화면의 표현 방식', through: '뉴스는 주제 선택뿐 아니라 말 · 화면 표현 방식으로 이뤄진다', agree: true },
      lures: {
        2: { piece: '신속하고 빠짐없는 보도', through: '뉴스는 주제 선택뿐 아니라 빠짐없는 보도로 이뤄진다', agree: false },
        3: { piece: '제작자가 좋아하는 교육 콘텐츠', through: '뉴스는 주제 선택뿐 아니라 교육 콘텐츠로 이뤄진다', agree: false, vocab: true },
        4: { piece: '오래가는 기준 지키기', through: '뉴스는 주제 선택뿐 아니라 옛 기준 지키기로 이뤄진다', agree: false },
        5: { piece: '전통 기법과의 조화', through: '뉴스는 주제 선택뿐 아니라 전통 기법 조화로 이뤄진다', agree: false, vocab: true },
      },
    },
    lureHow: {
      2: '최신 사안을 빨리 다 다룬다는 통념이다. 다루는 내용 축은 이미 not only 쪽이 차지했다',
      3: '교육적 목적이라는 말은 있지만 긴장의 한쪽일 뿐이고, 제작자가 좋아한다는 말은 없다',
      4: '균형의 규칙을 지키는 건 시사 프로그램 쪽 대조 대상이고, 글은 옛 형식에서 멀어지는 쪽이다',
      5: '로고 · 빠른 화면 전환이라는 기법은 맞지만, traditional 이 새롭고 화려한 쪽을 뒤집었다',
    },
    pairs: {
      answer: [
        { from: 'Presentational styles', to: 'modes of address', k: '근거' },
        { from: 'a friendly, lighter, idiom', to: 'verbal idioms', k: '뒷받침' },
        { from: 'rapid visual cuts', to: 'visual', k: '뒷받침' },
      ],
      lures: {
        2: [{ from: 'choice of topics and stories', to: 'full coverage', k: '축', kind: '지문 밖 통념', keep: '다루는 내용' }],
        3: [{ from: 'an informational-educational purpose', to: 'educational media contents', k: '대상', kind: '일부만 맞음', keep: 'educational' }],
        4: [{ from: 'sticking to the rules of balance', to: 'long-lasting news standards', k: '방향', kind: '방향 뒤집힘', keep: '기준' }],
        5: [{ from: 'flashier presentational styles', to: 'traditional display techniques', k: '한정어', kind: '낱말만 같음', keep: 'display' }],
      },
    },
  },
  case_line: { cue: '빈칸 바로 뒤에서 Presentational styles 가 주어로 나와, 주제 선택과 다른 축인 제시 방식을 꺼낸다', evidence: [1], quotes: ['Presentational styles'] },
  open: [
    ['여러분, 빈칸이 글 맨 앞 문장에 있어요. 뒤 문장들이 빈칸을 풀어 줄 거예요.', '빈칸 문장은 not only A but B 꼴이에요. A 는 주제와 이야기 고르기예요.'],
    ['그럼 B 는 A 와 다른 축이어야 해요. 무엇을 다루느냐가 아니면 무엇일까요?', '바로 다음 문장의 주어가 무엇인지, 뒤 예시들이 그걸 어떻게 풀어 가는지 봐요.'],
  ],
  tr: [
    ['sentence:1', [en('Presentational styles'), '제시 방식이 주어로 나와요. 정보와 교육이냐, 재미있게 끌어들이느냐 사이에서 당겨진대요.', '무엇을 다루느냐 말고 어떻게 전하느냐, 이게 B 축이에요.']],
    ['sentence:2', ['예가 이어져요. 인기 프로그램은 친근하고 가벼운 말투를 써요.', '그다음엔 빠른 편집, 로고, 짧은 발언, 빠른 화면 전환, 진행자의 스타성.', '말로 하는 방식, 화면으로 하는 방식, 둘 다 나왔죠.']],
    ['answer', ['말과 화면의 표현법, 말 거는 방식. 넣어 읽으면 제시 방식과 같은 뜻이 되는 건 일 번이에요.']],
  ],
  trAsk: ['빈칸의 B 축을 주어로 꺼내는 문장을 짚어 보세요', [1]],
  lures: {
    2: [
      0,
      ['이 번, 「좋은 뉴스는 빠르고 빠짐없이 다루지.」 이 생각이 먼저 떠오르죠.', '그런데 빈칸 문장에서 다루는 내용은 이미 not only 쪽이 차지했어요.'],
      ['보도 범위는 주제 고르기와 같은 축이라 but 뒤에 올 수 없어요.', '신속성을 재는 문장도 없어요. 통념을 가져온 지문 밖 상식 함정이에요.'],
      ['다루는 내용 축은 이미 앞이 차지했어요. 신속 보도는 지문 밖 상식이에요.'],
    ],
    3: [
      1,
      ['삼 번 educational, 여기 informational-educational purpose 가 실제로 있어요.', '「교육 얘기 있었지.」'],
      ['그 문장은 교육 목적과 재미 사이의 당김을 말할 뿐이에요. 뉴스가 교육 콘텐츠로 이뤄진다고 하지 않았어요.', '제작자가 좋아한다는 말도 없어요. 낱말 조각만 맞는 부분 사실 함정이에요.'],
      ['교육 목적은 당김의 한쪽일 뿐이에요. 조각만 맞는 부분 사실이에요.'],
    ],
    4: [
      2,
      ['사 번은 여기 rules of balance 를 기준 지키기로 읽었어요.', '「뉴스는 기준을 지켜야지.」'],
      ['그런데 그건 While 로 세운 대조 쪽, 시사 프로그램 이야기예요.', '글은 더 빠르고 화려한 쪽, 옛 형식에서 멀어지는 쪽으로 가요.', '그러니 오래가는 기준에 헌신한다는 말은 글의 흐름을 거꾸로 세운 반대 진술 함정이에요.'],
      ['글은 옛 형식에서 멀어지는 쪽이에요. 오래가는 기준은 반대 진술이에요.'],
    ],
    5: [
      3,
      ['오 번 display techniques, 여기 logos 와 rapid visual cuts 가 곧 화면 기법이에요.', '「뒷부분이 지문 그대로네.」'],
      ['앞에 붙은 traditional 을 봐요. 지문은 그 기법을 새롭고 더 화려한 쪽으로 내놓아요.', '청중이 옛 뉴스 형식을 견디지 못한다는 문장도 뒤에 나와요.', '선지 뒷부분 낱말이 같아도 한정어 하나로 방향을 뒤집은 어휘 함정이에요.'],
      ['기법은 맞지만 traditional 이 새로움을 뒤집었어요, 어휘 함정이에요.'],
    ],
  },
})

// ── 2022#33 R-BLANK ───────────────────────────────────────────────
items['2022#33'] = item('2022#33', {
  note: {
    roles: ['claim', 'blank', 'support', 'support', 'support', 'evidence'],
    evidence: [5],
    support: [2, 4],
    gate: {
      stack: '사용자가 자기 규칙을 만들고 스스로 지키게 해야 한다',
      frame: 'must have the right to ___',
      flips: false,
      note: '규칙의 영향을 받는 사람이 가져야 할 권리가 빈칸',
      answer: { piece: '규칙 바꾸는 결정에 참여', through: '영향받는 사람은 규칙 바꾸는 결정에 참여할 권리가 있어야 한다', agree: true },
      lures: {
        1: { piece: '공로에 따른 분배 요구', through: '영향받는 사람은 공로대로 나눠 달라 할 권리가 있어야 한다', agree: false },
        2: { piece: '자원에 자유롭게 접근', through: '영향받는 사람은 마음대로 쓸 권리가 있어야 한다', agree: false },
        3: { piece: '이윤을 최대로', through: '영향받는 사람은 이윤을 최대로 낼 권리가 있어야 한다', agree: false },
        4: { piece: '개인 소유권 주장', through: '영향받는 사람은 자원을 소유할 권리가 있어야 한다', agree: false },
      },
    },
    lureHow: {
      1: '공정한 몫이라는 말이 공유 자원과 어울려 보이지만, 분배나 공로를 다루는 문장은 없다',
      2: '공유지라면 누구나 쓴다는 통념이다. 지문은 사용자의 행동을 감시하고 통제하는 것을 전제한다',
      3: '이윤 극대화는 이 글이 풀려는 문제 쪽이고, 개인 책임을 지는 사용자가 해법 쪽이다',
      4: '개인이 책임을 진다는 말을 개인이 소유한다로 키웠다',
    },
    pairs: {
      answer: [
        { from: 'devise their own regulations', to: 'change the rules', k: '근거' },
        { from: 'democratic decision processes', to: 'participate in decisions', k: '뒷받침' },
        { from: 'must have the right to', to: '가져야 할 권리', k: '빈칸 틀' },
      ],
      lures: {
        1: [{ from: '규칙 만들기 · 감시', to: 'proper distribution', k: '대상', kind: '글에 없는 내용', keep: 'request' }],
        2: [{ from: 'monitor and control the behavior', to: 'free access', k: '방향', kind: '지문 밖 통념', keep: 'resources' }],
        3: [{ from: 'assume personal responsibility', to: 'maximize their profits', k: '방향', kind: '방향 뒤집힘', keep: 'use those resources' }],
        4: [{ from: 'personal responsibility', to: 'individual ownership', k: '범위', kind: '범위 넓힘', keep: 'individual' }],
      },
    },
  },
  case_line: { cue: '중앙에서 지역까지 정치 제도가 사용자에게 자기 규칙을 만들고 스스로 지키게 하라고 마무리한다', evidence: [5], quotes: ['devise their own regulations'] },
  open: [
    ['여러분, 이 글은 공유 자원 문제를 오래 안정되게 푸는 조건을 하나씩 들어요.', '빈칸은 규칙의 영향을 받는 사람들이 가져야 할 권리예요.'],
    ['권리가 무엇인지는 뒤에서 사용자에게 무엇을 허락하라고 하는지 보면 나와요.', '공유지라는 말에서 떠오르는 상식은 잠시 내려놓고, 글이 실제로 허락하는 일만 모아요.'],
  ],
  tr: [
    ['sentence:2', ['감시하고 통제하는 사람도 사용자여야 하거나, 사용자 모두에게서 권한을 받아야 한대요.', '그다음 Ostrom 은 민주적인 결정 과정, 문제를 함께 푸는 지역 모임을 강조해요.']],
    ['sentence:5', ['마지막 문장에서 정치 제도가 사용자에게 무엇을 허락해야 한대요?', en('devise their own regulations'), '자기 규칙을 스스로 만들고, 지키는 것도 스스로 확보하게.', '규칙을 만드는 자리에 사용자가 들어가 있어요.']],
    ['answer', ['빈칸에 규칙을 바꾸는 결정에 참여한다를 넣어 읽어요. 그 권리가 있어야 한다, 마지막 문장과 같은 말이에요.', 'Ostrom 의 조건과 맞물리는 권리는 오 번이에요.']],
  ],
  trAsk: ['사용자에게 허락할 일을 말한 문장을 짚어 보세요', [5]],
  lures: {
    1: [
      5,
      ['일 번, 「공유 자원이니 공정한 몫을 요구할 권리겠지.」 문법적으로도 매끄러워요.', '마지막 문장이 허락하는 건 규칙 만들기와 지키기예요.'],
      ['분배나 공로를 재는 문장은 한 줄도 없어요.', '공유 자원과 어울리는 낱말만 고른, 무관 함정이에요.'],
      ['분배와 공로는 지문에 없어요. 어울리는 말만 고른 무관이에요.'],
    ],
    2: [
      2,
      ['이 번, commons 라는 말에서 누구나 자유롭게 쓴다는 생각이 바로 따라와요.', '그런데 여기 monitor and control 문장, 사용자의 행동을 감시하고 통제하는 사람이 있어야 한대요.'],
      ['감시와 통제를 전제한 글에서 마음대로 쓸 권리는 나올 수 없어요.', '공유지에 대한 통념을 끌어온 지문 밖 상식 함정이에요.'],
      ['감시와 통제가 전제된 글이에요. 자유 접근은 지문 밖 상식이에요.'],
    ],
    3: [
      3,
      ['삼 번, 공유지의 비극을 배웠다면 이윤 극대화가 익숙하죠.', '여기 personal responsibility 문장을 봐요. 사용자가 책임을 지는 지역 해법을 내세워요.'],
      ['이윤 극대화는 이 글이 풀려는 문제 쪽이지, 보장하려는 권리가 아니에요.', '해법 자리에 문제를 넣은 반대 진술 함정이에요.'],
      ['이윤 극대화는 풀려는 문제예요. 권리로 세운 건 반대 진술이에요.'],
    ],
    4: [
      3,
      ['사 번, 여기 users assume personal responsibility 에서 개인이 보여요.', '「개인 책임이면 개인 소유도 되겠지.」 한 걸음 같죠.'],
      ['책임을 지는 것과 자원을 소유하는 건 크기가 달라요.', '마지막 문장은 규칙 만들기와 지키기까지만 허락해요.', '자원을 내 것으로 갖는다는 말은 없으니, 책임을 소유로 키운 범위 과대 함정이에요.'],
      ['책임을 소유로 키웠어요. 규칙 만들기까지만 허락한 글, 범위 과대예요.'],
    ],
  },
})

// ── 2022#34 R-BLANK ───────────────────────────────────────────────
items['2022#34'] = item('2022#34', {
  note: {
    roles: ['contrast', 'claim', 'support', 'evidence', 'blank'],
    evidence: [3],
    support: [2],
    gate: {
      stack: '이전의 확정성 · 정밀성이라는 착각을 벗겨 낸다',
      frame: 'a continuous questioning of ___',
      flips: false,
      note: '역사 통찰이 계속 의심하는 대상이 빈칸',
      answer: { piece: '이미 이룬 듯한 확실성 · 정밀성', through: '이미 이룬 듯한 확실성을 계속 의심한다', agree: true },
      lures: {
        1: { piece: '표상을 평가하는 기준', through: '평가 기준을 계속 의심한다', agree: false },
        3: { piece: '다른 해석의 가능성', through: '다른 해석의 가능성을 계속 의심한다', agree: false, vocab: true },
        4: { piece: '여러 관점의 공존', through: '여러 관점의 공존을 계속 의심한다', agree: false, vocab: true },
        5: { piece: '모은 증거의 정확성', through: '증거의 정확성을 계속 의심한다', agree: false },
      },
    },
    lureHow: {
      1: '옳고 그름을 따지는 분석은 역사 통찰이 지향하지 않는 쪽이고, 평가 기준을 다루는 문장은 없다',
      3: '새로운 대안 표상은 역사 서술이 만들어 내는 수단인데, 그걸 의심 대상 자리에 놓았다',
      4: '관점의 폭발 · 다양한 표상이라는 낱말을 빌렸지만 그건 늘리려는 결과 쪽이다',
      5: '확실성을 의심한다는 방향은 맞지만 대상을 이전 표상에서 수집한 증거로 좁혔다',
    },
    pairs: {
      answer: [
        { from: 'previous illusions of determinacy and precision', to: 'certainty and precision seemingly achieved', k: '근거' },
        { from: 'the unmasking of', to: 'questioning of', k: '빈칸 틀' },
      ],
      lures: {
        1: [{ from: 'what was right and wrong', to: 'criteria for evaluating', k: '대상', kind: '글에 없는 내용', keep: 'historical representations' }],
        3: [{ from: 'new and alternative representations', to: 'alternative interpretations', k: '방향', kind: '방향 뒤집힘', keep: 'alternative' }],
        4: [{ from: 'possible points of view', to: 'multiple viewpoints', k: '대상', kind: '낱말만 같음', keep: 'viewpoints' }],
        5: [{ from: 'previous representations', to: 'historical evidence', k: '범위', kind: '범위 좁힘', keep: 'correctness' }],
      },
    },
  },
  case_line: { cue: '역사 통찰은 새 표상을 내놓아 이전에 확정되고 정밀하다고 믿던 착각을 벗겨 내는 쪽을 겨눈다', evidence: [3], quotes: ['previous illusions of determinacy'] },
  open: [
    ['여러분, 이 글은 과학과 역사를 맞세워요. 과학은 점점 더 정밀해지는 쪽, 역사는?', 'But 이 나온 뒤로 역사 쪽 이야기가 이어지고, 빈칸은 맨 끝 문장에 있어요.'],
    ['빈칸 앞에 계속 의심한다는 말이 있어요. 역사 통찰이 무엇을 의심하는지가 빈칸이에요.', '역사가 만들어 내는 것과 벗겨 내는 것을 나눠 두 칸에 따로 모아요.'],
  ],
  tr: [
    ['sentence:2', ['역사 통찰은 선택지를 좁혀 가는 게 아니라 가능한 관점이 폭발하는 거래요.', '만들어 내는 쪽 칸에 관점, 표상이 쌓여요.']],
    ['sentence:3', ['그래서 무엇을 겨눈다고요?', en('the unmasking of previous illusions'), '이전의 착각을 벗겨 낸대요. 무슨 착각? // 확정성과 정밀성이요.', '벗겨 내는 쪽 칸에는 이미 이뤘다고 믿었던 확실성과 정밀성이 들어가요.']],
    ['answer', ['빈칸에 넣어 읽어요. 이미 이룬 듯한 확실성과 정밀성을 계속 의심한다.', '벗겨 낸다와 의심한다가 같은 쪽이에요. 그래서 이 번이에요.']],
  ],
  trAsk: ['역사 통찰이 벗겨 내려는 것을 말한 문장을 짚어 보세요', [3]],
  lures: {
    1: [
      3,
      ['일 번, 여기 what was right and wrong 이 평가와 기준을 떠올리게 해요.', '「옳고 그름을 따지니까 기준이겠네.」'],
      ['그런데 그 구절은 rather than 뒤, 역사 통찰이 지향하지 않는 쪽이에요.', '평가 기준을 세우거나 문제 삼는 문장은 없어요.', '옳고 그름이라는 말에서 기준을 떠올리게 만든 무관 함정이에요.'],
      ['옳고 그름 분석은 지향하지 않는 쪽이에요. 기준 이야기는 없는 무관이에요.'],
    ],
    3: [
      3,
      ['삼 번, 여기 new and alternative representations 가 그대로 있어요.', '「alternative 있네, 지문 말이다.」'],
      ['같은 문장에서 대안 표상을 만드는 건 역사가 쓰는 수단이에요.', '만들어 내는 걸 의심한다고 하면 방향이 뒤집혀요.', '관점이 폭발한다는 문장과도 정면으로 부딪치니, 대안 해석을 의심 대상에 놓은 건 반대 진술 함정이에요.'],
      ['대안 표상은 만들어 내는 쪽이에요. 의심 대상으로 놓은 반대 진술이에요.'],
    ],
    4: [
      2,
      ['사 번, 여기 explosion of possible points of view 를 보면 여러 관점 공존이 글의 요약 같아요.', '「관점이 많다, 맞잖아.」'],
      ['그건 역사가 만들어 내는 결과 칸에 있는 말이에요.', '빈칸은 의심받는 쪽 칸이에요.', '역사가 늘리려는 관점들을 의심받는 칸으로 옮겨 놓은, 낱말 겹침에 기댄 어휘 함정이에요.'],
      ['여러 관점은 늘리려는 결과예요. 칸을 바꿔 놓은 어휘 함정이에요.'],
    ],
    5: [
      3,
      ['오 번, 확실성을 의심한다는 방향은 맞아요. 그런데 대상이 사료예요.', '여기 those previous representations 가 의심 대상이었어요.'],
      ['이 글은 모은 증거의 정확성을 한 번도 다루지 않아요.', '방향은 맞아도 의심의 대상을 이전 표상에서 수집한 사료로 좁힌 범위 과소 함정이에요.'],
      ['의심 대상은 이전 표상이지 사료가 아니에요, 범위 과소예요.'],
    ],
  },
})

module.exports = items
