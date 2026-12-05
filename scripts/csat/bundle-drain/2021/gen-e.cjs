// scripts/csat/bundle-drain/2021/gen-e.cjs
// 2021 수능 38~40(삽입 · 요약) item-v1 작성본. 원천: input.json(최신 발행 분석 · 읽기 전용). 모음: build.cjs → stage.json.
const { en, item } = require('./lib.cjs')

const items = {}

// ── 2021#38 R-INSERT ──────────────────────────────────────────────
items['2021#38'] = item('2021#38', {
  note: {
    roles: ['given', 'problem', 'support', 'support', 'limit', 'contrast', 'claim', 'resume', 'closing'],
    evidence: [7],
    support: [0, 6],
    lureSpots: { 1: [4], 2: [5], 3: [6], 5: [8] },
    lureHow: {
      1: '뜻이 비슷한 문장 옆에 두게 해, wicked 가 소개되기 전에 wickedness 를 쓰게 했다',
      2: 'bad 와 wicked 를 맞세우는 In contrast 의 대비를 끊고, wicked 소개보다 앞에 놓게 했다',
      3: '구체적이다와 더 자세하다라는 같은 방향의 두 문장 사이를 But 이 뒤집게 만들었다',
      5: 'nevertheless 가 받아야 할 한계 진술을 정리 문장처럼 뒤로 밀었다',
    },
    pairs: {
      answer: [
        { from: 'more specific than', to: '앞 고리', k: '앞 고리', hook: 'more specific', link: 'still not exactly pinpointed' },
        { from: 'But there is more detail', to: '뒤 고리', k: '뒤 고리', hook: 'wickedness takes many forms', link: 'nevertheless' },
      ],
      lures: {
        1: [{ from: 'wickedness', to: '① 자리', k: '고리', kind: '첫 등장 앞당김', keep: '자세한 감 못 얻음' }],
        2: [{ from: 'In contrast', to: '② 자리', k: '고리', kind: '대비 끊음', keep: 'many ways' }],
        3: [{ from: 'But … nevertheless', to: '③ 자리', k: '고리', kind: '연결사 뒤집힘', keep: 'wicked 설명' }],
        5: [{ from: 'nevertheless', to: '⑤ 자리', k: '고리', kind: '한계 뒤로 밀림', keep: 'In addition' }],
      },
    },
  },
  case_line: { cue: 'wicked 가 bad 보다 구체적이라 한 뒤 아직 못 짚었다고 물러서야, But 이 그래도 더 자세하다고 받는다', evidence: [0, 6, 7], quotes: [] },
  open: [
    [
      '여러분, 삽입 문제에서 주어진 문장과 뜻이 비슷한 문장을 찾으면 「여기 옆이다.」 하고 바로 붙이죠.',
      '근데 비슷한 말 옆이 아니라, 주어진 문장이 받아야 할 말이 이미 나온 자리를 찾아야 해요.',
    ],
    [
      '주어진 문장에 wickedness 가 있어요. 이 낱말이 처음 소개되는 곳부터 봐요.',
      '그리고 주어진 문장이 남기는 「그래도 아직 부족하다」를 어떤 문장이 받는지 봐요.',
    ],
  ],
  openAsk: { prompt: '주어진 문장의 자리를 정할 때 먼저 확인할 것은?', options: ['뜻이 비슷한 문장', 'wickedness 가 처음 소개되는 곳'], accept: 1 },
  tr: [
    ['sentence:5', ['wicked 가 처음 나오는 곳은 In contrast 문장이에요. bad 와 달리 wicked 라고 하면 그 사람 행동이 더 그려진대요.']],
    ['sentence:6', ['이어서 wicked 가 bad 보다 구체적이래요. 여기까지는 wicked 쪽의 장점이에요.', '그런데 주어진 문장은 뭐래? // 아직 성격을 정확히 짚진 못했대, 사악함도 여러 모양이라서.']],
    ['sentence:7', [en('But there is more detail nevertheless'), '그래도 더 자세하긴 하다, 이 nevertheless 가 받을 한계가 바로 앞에 있어야 해요.', '그 한계가 주어진 문장이에요. 그러니 구체적이다와 But 사이, 사 번 자리예요.']],
  ],
  trAsk: ['nevertheless 로 앞의 한계를 받는 문장을 짚어 보세요', [7]],
  lures: {
    1: [
      4,
      ['「아직 못 짚었다, 자세한 감은 못 얻는다, 같은 말이네.」 일 번은 이렇게 붙였어요.', '근데 주어진 문장의 wickedness, 그 자리까지 wicked 가 나왔어? // 아직 안 나왔어.'],
      ['wicked 는 In contrast 문장에서 처음 소개돼요.', '첫 등장 위반, 출제자는 뜻이 비슷한 문장 옆에 두게 해, 소개되기 전에 그 낱말을 쓰게 했어요.'],
      ['wicked 가 소개되기 전 자리라, 주어진 문장의 wickedness 가 먼저 오는 첫 등장 위반이에요.'],
    ],
    2: [
      5,
      ['이 번 자리는 bad in many ways 와 takes many forms 가 대구처럼 보이죠.', '여기 In contrast 문장, 무엇과 무엇을 맞세워? // bad 와 wicked 를.'],
      ['이 대비는 bad 쪽 설명과 바로 붙어야 서요. 사이에 끼면 대비가 끊겨요.', '그리고 wicked 를 소개하는 이 문장보다 wickedness 가 앞서게 돼요. 첫 등장 위반이에요.'],
      ['In contrast 가 wicked 를 소개하기 전에 wickedness 를 놓게 되는 첫 등장 위반이에요.'],
    ],
    3: [
      6,
      ['삼 번은 wicked 를 막 설명한 뒤라 놓일 만해 보였죠.', '여기 넣으면 more specific 문장과 But 문장이 어떻게 붙어? // 구체적이다 바로 뒤에 But 이 와.'],
      ['구체적이다와 더 자세하다는 같은 방향인데, But 이 그 둘을 뒤집는 꼴이 돼요.', '연결사 방향 충돌, 출제자는 But 이 꺾을 대상을 없앴어요.'],
      ['같은 방향 두 문장 사이를 But 이 뒤집게 되는 연결사 방향 충돌이에요.'],
    ],
    5: [
      8,
      ['「마무리 논평 같네, In addition 앞에서 정리하자.」 오 번은 이렇게 봤어요.', '그럼 But 문장의 nevertheless 바로 앞엔 뭐가 와? // 더 구체적이다는 말이 와.'],
      ['nevertheless 는 그래도 부족하다는 한계가 앞에 있어야 해요.', '마무리 문장 위치 오판, 출제자는 한계 진술을 뒤로 밀어 정리 문장처럼 보이게 했어요.'],
      ['nevertheless 가 받을 한계를 뒤로 민 마무리 문장 위치 오판이에요.'],
    ],
  },
})

// ── 2021#39 R-INSERT ──────────────────────────────────────────────
items['2021#39'] = item('2021#39', {
  note: {
    roles: ['given', 'background', 'background', 'support', 'support', 'claim', 'example', 'closing'],
    evidence: [6],
    support: [5],
    lureSpots: { 1: [3], 2: [4], 3: [5], 5: [7] },
    lureHow: {
      1: "Others' creations 가 바로 앞 남이 만든 디자인을 되받는 사이를 벌렸다",
      2: 'This is well known 의 This 가 영감 관행 대신 저작권 규칙을 받게 해, 뒤 However 와 같은 말을 두 번 하게 했다',
      3: '화제 전환 문턱에 두게 해, However 가 뒤집을 영감 관행 앞에 저작권 규칙을 세웠다',
      5: '스마트폰 예가 기대는 아이디어 · 표현 구분을 예 뒤로 밀었다',
    },
    pairs: {
      answer: [
        { from: 'protected by copyright', to: '앞 고리', k: '앞 고리', hook: 'the expression of an idea', link: 'covers the expression' },
        { from: 'expressed in different ways', to: '뒤 고리', k: '뒤 고리', hook: 'not the idea itself', link: 'This means, for example' },
      ],
      lures: {
        1: [{ from: 'Others’ creations', to: '① 자리', k: '고리', kind: '되받음 끊음', keep: '남의 디자인' }],
        2: [{ from: 'This is well known', to: '② 자리', k: '고리', kind: '지시 대상 바뀜', keep: 'This' }],
        3: [{ from: 'However', to: '③ 자리', k: '고리', kind: '연결사 뒤집힘', keep: '저작권 전환' }],
        5: [{ from: 'similar functionality', to: '⑤ 자리', k: '고리', kind: '전제 뒤로 밀림', keep: '저작권 성격' }],
      },
    },
  },
  case_line: { cue: '표현이 보호된다고 꺾은 뒤 아이디어는 아니라고 그어야, 비슷한 기능의 스마트폰이 침해가 아닌 예가 선다', evidence: [0, 5, 6], quotes: [] },
  open: [
    [
      '여러분, 화제가 바뀌는 자리가 보이면 「저작권 얘기 시작, 정의는 여기 들어가겠지.」 하고 그 문턱에 넣고 싶어지죠.',
      '근데 문턱에 이미 However 가 서 있으면, 그 However 가 꺾을 말이 앞에 남아 있어야 해요.',
    ],
    [
      '주어진 문장은 저작권이 아이디어가 아니라 표현을 덮는다는 구분이에요.',
      '이 구분이 있어야 말이 되는 문장을 찾고, 그 바로 앞을 자리로 봐요.',
    ],
  ],
  openAsk: { prompt: '주어진 문장이 놓일 자리의 뒤 문장은 어떤 문장이어야 할까요?', options: ['저작권이 처음 등장하는 문장', '아이디어와 표현의 구분이 있어야 성립하는 문장'], accept: 1 },
  tr: [
    ['sentence:4', ['남의 작품에서 영감을 얻는 건 잘 알려진 일이래요. 여기까진 디자인 관행이에요.']],
    ['sentence:5', ['However 로 꺾어요. 표현은 저작권으로 보호되고, 침해하면 법정에 설 수 있대.', '그럼 무엇이 보호되고 무엇은 안 돼? // 표현은 되고 아이디어는 안 돼, 주어진 문장이 그 선을 그어.']],
    ['sentence:6', [en('This means, for example, that'), '비슷한 기능의 스마트폰이 많아도 침해가 아니래요. 왜? // 아이디어를 저마다 다르게 표현했으니까.', '이 예가 서려면 구분이 바로 앞에 있어야 해요. 그래서 사 번 자리예요.']],
  ],
  trAsk: ['아이디어와 표현의 구분이 있어야 성립하는 예를 짚어 보세요', [6]],
  lures: {
    1: [
      3,
      ['일 번은 남이 만든 디자인 얘기 뒤라 저작권이 곧장 떠올랐죠.', '여기 Others’ creations 는 무엇을 되받아? // 바로 앞의 남이 만든 디자인을.'],
      ['둘 사이를 벌리면 그 되받음이 끊겨요. 저작권은 아직 화제로 올라오지도 않았고요.', '지시어 선행사 절단, 출제자는 되받는 고리 사이에 문장을 끼우게 했어요.'],
      ['Others’ creations 가 앞 문장을 되받는 사이를 끊는 지시어 선행사 절단이에요.'],
    ],
    2: [
      4,
      ['이 번은 This is well known 의 This 가 뭐든 받을 수 있어 보였죠.', '여기 This 가 받아야 할 건 뭐야? // 남의 작품에서 영감을 얻는 관행이야.'],
      ['주어진 문장을 넣으면 This 가 저작권 규칙을 받게 되고, 뒤 However 가 같은 규칙을 다시 꺼내요.', '지시어 선행사 앞당김, 출제자는 This 의 대상을 앞으로 당겨 바꿔 놓았어요.'],
      ['This 가 받을 영감 관행 대신 저작권 규칙을 끼워 넣는 지시어 선행사 앞당김이에요.'],
    ],
    3: [
      5,
      ['「여기서 저작권 얘기가 시작되네.」 삼 번은 화제 전환 문턱에 넣었어요.', '여기 However 문장, 무엇을 뒤집어? // 영감 얻는 건 문제없다는 앞말을.'],
      ['주어진 문장을 먼저 넣으면 However 앞에 이미 저작권 규칙이 서서 뒤집을 대상이 사라져요.', '연결사 방향 충돌, 출제자는 However 의 방향을 엉키게 했어요.'],
      ['However 가 뒤집을 영감 관행 앞에 저작권 규칙을 세우는 연결사 방향 충돌이에요.'],
    ],
    5: [
      7,
      ['오 번은 저작권이 무료고 저자에게 자동으로 간다는 문장과 한데 모으고 싶었죠.', '근데 스마트폰 예가 기대는 구분은 어디 있어야 해? // 예보다 앞에.'],
      ['구분을 예 뒤로 미루면 다르게 표현했다는 이유가 받을 말을 잃어요.', '마무리 문장 위치 오판, 출제자는 전제를 정리 문장처럼 끝으로 보냈어요.'],
      ['스마트폰 예의 전제를 끝으로 민 마무리 문장 위치 오판이에요.'],
    ],
  },
})

// ── 2021#40 R-SUMMARY ─────────────────────────────────────────────
items['2021#40'] = item('2021#40', {
  note: {
    roles: ['topic', 'question', 'question', 'question', 'support', 'example', 'claim', 'example', 'support', 'support', 'summary'],
    evidence: [6],
    support: [8, 9],
    lureSpots: { 1: [9, 10], 2: [6], 4: [10], 5: [8] },
    lureHow: {
      1: '편향이라 한 우리 관념의 적용을 합리적이라 하고, 문화마다 갈리는 관념을 경직됐다고 해 두 칸을 모두 거꾸로 세웠다',
      2: '모든 문화에 공통이라는 universal 을 흔하다는 commonplace 로 비틀고, (A)에 편향과 부딪치는 말을 놓았다',
      4: '(A)는 맞지만, (B) 칸 앞의 not 을 씌우면 다양하지 않다가 되는 varied 를 놓았다',
      5: '지문의 판단 축인 보편성 · 편향 밖의 효과 · 객관성이라는 학술어를 놓았다',
    },
    pairs: {
      answer: [
        { from: 'is not a universal', to: '(B) uniform', k: '칸 B' },
        { from: 'a bias long reflected', to: '(A) misguided', k: '칸 A' },
      ],
      lures: {
        1: [{ from: 'a bias', to: 'rational', k: '칸 A', kind: '방향 뒤집힘', keep: '요약문 틀' }],
        2: [{ from: 'universal', to: 'commonplace', k: '칸 B', kind: '뜻 바뀜', keep: '흔함' }],
        4: [{ from: 'not a universal', to: 'not varied', k: '칸 B', kind: '부정 놓침', keep: 'unreasonable' }],
        5: [{ from: 'shaky', to: 'effective', k: '칸 A', kind: '없는 축', keep: '학술어' }],
      },
    },
  },
  case_line: { cue: '강제력으로 보는 정치권력 관념은 서구의 집착일 뿐 보편이 아니니, 그 잣대로 남을 보면 빗나간다', evidence: [6, 9], quotes: [] },
  open: [
    [
      '여러분, 요약문 칸에 「문화마다 다르대, 다양하다는 말 넣자.」 하고 지문 낱말과 같은 뜻을 바로 꽂죠.',
      '근데 그 칸 앞에 not 이 있으면 넣은 말이 뒤집혀서 읽혀요.',
    ],
    [
      '그래서 칸마다 앞뒤를 붙여 문장째로 읽어요. 칸 (A)는 평가, 칸 (B)는 not 이 걸린 성질이에요.',
      '지문은 정치권력을 강제력으로 보는 생각이 어디서 온 거라고 하는지 잡아요.',
    ],
  ],
  openAsk: { prompt: '요약문 (B) 칸 앞의 not 은 무엇을 해 줄까요?', options: ['칸에 넣은 말을 뒤집는다', '칸에 넣은 말을 강조한다'], accept: 0 },
  tr: [
    ['sentence:6', [en('is not a universal'), '정치권력을 강제하는 힘으로 보는 생각, 서구의 집착일 뿐 보편적이지 않대요.', '아마존 지도자는 명령을 거의 안 한대. 그럼 그 생각이 모든 문화에 같아? // 아니, 문화마다 달라.']],
    ['sentence:9', ['우리 정치 관념은 우리 문화의 집착이고, 인류학에 오래 편향으로 남았대요.', '그 잣대로 남의 문화를 보면 어때? // 빗나가, bias 니까.']],
    ['sentence:10', ['(A)는 잘못 이끄는 misguided, (B)는 not 뒤라 같다는 uniform. 문화마다 똑같지 않다, 삼 번이에요.']],
  ],
  trAsk: ['정치권력 관념이 보편적이지 않다고 말한 문장을 짚어 보세요', [6]],
  lures: {
    1: [
      10,
      ['일 번 rational, flexible 은 학술 글에 무난해 보이죠.', '여기 요약문 (A)에 rational 을 넣으면 우리 관념으로 남을 보는 게 합리적이라는 말이 돼요.', '지문은 그걸 뭐라 했어? // a bias, 편향이래.'],
      ['(B)도 not flexible, 경직돼 있다가 되니 문화마다 갈린다는 말과 어긋나요.', '출제자는 두 칸을 모두 지문과 거꾸로 세웠어요. 반대 진술이에요.'],
      ['bias 라고 한 걸 합리적이라 하고, 갈리는 관념을 경직됐다 하니 반대 진술이에요.'],
    ],
    2: [
      6,
      ['이 번은 universal 을 commonplace, 흔하다로 옮겨 놓았어요.', '여기 is not a universal, 이 universal 은 자주 보인다는 뜻이야, 모든 문화에 공통이라는 뜻이야? // 모든 문화에 공통이야.'],
      ['흔하다와 보편적이다는 다른 말이에요. 게다가 (A) appropriate 는 편향이라는 말과 부딪쳐요.', '출제자는 낱말 뜻을 살짝 비튼 말로 바꿔 끼웠어요. 어휘 함정이에요.'],
      ['universal 을 commonplace 로 비튼 데다 (A)는 편향과 부딪치는 어휘 함정이에요.'],
    ],
    4: [
      10,
      ['「unreasonable 은 맞잖아, 문화마다 다르니 varied.」 사 번이 제일 끌리죠.', '근데 (B) 칸 앞에 뭐가 있어? // not, 칸을 뒤집는 말이 있어.'],
      ['not varied 면 문화 전반에 다양하지 않다, 지문과 정반대가 돼요.', '(A)만 맞는 부분 사실이에요. 출제자는 not 을 씌워 읽지 않는 버릇을 노렸어요.'],
      ['(A)는 맞아도 not varied 는 다양하지 않다가 되니, 반쪽만 맞는 부분 사실이에요.'],
    ],
    5: [
      8,
      ['오 번 effective, objective 는 학문적이라 무난해 보이죠.', '여기 the leap 문장, 정치에서 지배로, 여성 지배로 건너뛰는 게 어떻대? // shaky, 흔들린대.'],
      ['우리 관념이 효과적인지, 관념이 객관적인지 다룬 문장은 지문에 없어요.', '출제자는 무난한 학술어로 판단 축 밖의 말을 놓았어요. 보편성과 편향, 두 축과 무관해요.'],
      ['효과와 객관성은 지문의 판단 축 밖이라, 무난한 학술어를 놓은 무관 선지예요.'],
    ],
  },
})

module.exports = items
