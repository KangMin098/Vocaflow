// scripts/csat/bundle-drain/2021/gen-d.cjs
// 2021 수능 35~37(무관 · 순서) item-v1 작성본. 원천: input.json(최신 발행 분석 · 읽기 전용). 모음: build.cjs → stage.json.
const { en, item } = require('./lib.cjs')

const items = {}

// ── 2021#35 R-IRRELEVANT ──────────────────────────────────────────
items['2021#35'] = item('2021#35', {
  note: {
    roles: ['topic', 'link', 'link', 'example', 'link', 'odd', 'link', 'closing'],
    evidence: [5],
    support: [2, 6],
    lureSpots: { 1: [3], 2: [4], 4: [6], 5: [7] },
    lureHow: {
      1: '웃기지 않은 사고를 길게 적은 사례라 흐름 밖처럼 보이지만, 웃긴 일을 거듭 이야기한다는 앞 문장의 실제 사례다',
      2: '생략과 인용으로 해석이 막혀 보이지만, Shared events 가 글머리의 함께 웃은 일을 되받고 소속감을 뒤로 넘긴다',
      4: '주장을 되풀이한 군더더기처럼 보이지만, 소속감을 구성원 유대로 넓혀 구성원 자격으로 건너가는 다리다',
      5: 'even 과 badge 가 과장처럼 들리지만, 앞의 non-members 와 짝을 이뤄 구성원 자격으로 사슬을 닫는다',
    },
    pairs: {
      answer: [
        { from: 'reinforces unity', to: '구성원을 묶는 흐름', k: '흐름', hook: 'unity', link: 'bonds among organization members' },
        { from: 'capture people’s attention', to: '광고의 눈길 끌기', k: '방향 어긋남' },
        { from: 'a sense of belonging', to: '뒤 문장 유대로', k: '고리', hook: 'a sense of belonging', link: 'enact bonds' },
      ],
      lures: {
        1: [{ from: 'Repeatedly recounting', to: '앞 문장의 사례', k: '고리', kind: '각론을 흐름 밖으로', keep: 'dumpster fire' }],
        2: [{ from: 'laughing at shared events', to: 'Shared events 로 되받음', k: '고리', kind: '선행사 놓침', keep: 'you had to be there' }],
        4: [{ from: 'a sense of belonging', to: 'bonds 로 넓힘', k: '고리', kind: '다리를 군더더기로', keep: 'bonds' }],
        5: [{ from: 'non-members', to: 'membership 으로 닫음', k: '고리', kind: '센 낱말 끌림', keep: 'even' }],
      },
    },
  },
  case_line: { cue: '같이 웃은 일이 직원을 묶는다는 흐름 속에, 광고가 유머로 눈길을 끈다는 문장만 아무도 묶지 않는다', evidence: [2, 5], quotes: [] },
  open: [
    [
      '여러분, 유머 글 한가운데 쓰레기통 화재가 나오면 「갑자기 웬 불이야, 이게 튀는 문장이다.」 하고 찍고 싶어지죠.',
      '근데 소재가 낯설다고 흐름에서 벗어난 건 아니에요. 그 사례가 무엇을 보여 주려고 나왔는지가 기준이에요.',
    ],
    [
      '이 글의 흐름은 하나예요. 같이 웃은 일이 직원들을 하나로 묶는다.',
      '문장마다 그 결속에 보태는지, 아니면 웃음의 다른 쓰임으로 옮겨 가는지 봐요.',
    ],
  ],
  openAsk: { prompt: '문장이 흐름에서 벗어났는지 가르는 기준은?', options: ['소재가 낯선가', '글의 흐름에 보태는가'], accept: 1 },
  tr: [
    ['sentence:2', ['흐름부터 잡아요. 웃긴 일을 거듭 이야기하면 조직의 가치에 바탕을 둔 결속이 굳어진대요.', '누가 묶여? // 조직 구성원들, 직원들이 묶여.']],
    ['sentence:5', [en('commercials tend to contain humorous elements'), '여기선 갑자기 광고예요. 유머가 눈길을 끄니 광고에 웃긴 얼굴과 몸짓을 넣는대요.', '이건 누구를 묶는 얘기야? // 아무도 안 묶어. 직원도 조직도 없어.']],
    ['sentence:6', ['빼고 읽어 봐요. 소속감을 말한 문장 다음에 유머가 구성원의 유대를 만든다가 바로 붙어요.', '흐름이 끊기지 않으니 빠질 문장은 삼 번이에요.']],
  ],
  trAsk: ['직원도 조직도 나오지 않는 문장을 짚어 보세요', [5]],
  lures: {
    1: [
      3,
      ['「쓰레기통 화재, 안전 얘기로 샜네.」 일 번은 웃기지 않은 사고가 길게 나와서 찍혀요.', '여기 dumpster fire 문장, 이 이야기를 몇 번이나, 몇 사람이 했대? // multiple times, 여러 사람이 여러 번.'],
      ['그건 웃긴 일을 거듭 이야기한다는 앞 문장의 실제 사례예요. 처음엔 화날 일도 웃음으로 묶인다는 말도 보여 주고요.', '총론-각론 역전, 출제자는 총론을 받치는 각론을 흐름 밖처럼 보이게 했어요.'],
      ['dumpster fire 는 웃긴 일을 거듭 이야기하는 실제 사례라, 각론을 흐름 밖으로 본 총론-각론 역전이에요.'],
    ],
    2: [
      4,
      ['이 번은 non-members were not and do not 처럼 생략이 많아 막히죠.', '「you had to be there, 갑자기 인용이네.」 하고 튀어 보여요.', '근데 Shared events that cause laughter 는 무엇을 되받아? // 글머리의 함께 웃은 일.'],
      ['그리고 소속감이라는 말은 뒤 문장의 구성원 유대로 이어져요.', '지시어 선행사 절단, 출제자는 앞을 받는 고리를 해석 어려움 뒤에 숨겼어요.'],
      ['Shared events 가 글머리의 함께 웃은 일을 되받으니, 그 고리를 놓친 지시어 선행사 절단이에요.'],
    ],
    4: [
      6,
      ['사 번은 주장을 중간에 한 번 더 말한 군더더기처럼 보였죠.', '여기 enact bonds 문장, 앞의 소속감을 뭘로 넓혀? // 구성원 사이의 유대로.'],
      ['그리고 뒤의 구성원 자격, badge 로 건너가는 다리예요.', '마무리 문장 위치 오판, 출제자는 다리 문장을 결론 되풀이로 보이게 했어요.'],
      ['bonds 는 소속감에서 구성원 자격으로 건너가는 다리라, 결론 되풀이로 본 마무리 문장 위치 오판이에요.'],
    ],
    5: [
      7,
      ['오 번은 may even be required, badge 가 과장처럼 들렸죠.', '「갑자기 배지? 말이 너무 세네.」', '여기 even 은 뭘 표시해? // 유대에서 한 걸음 더 간 강화.'],
      ['membership 은 앞의 non-members 와 짝을 이뤄 사슬을 닫아요.', '구성원만 알아듣는 농담이 소속의 표시가 된다는 말이라, 흐름 한가운데 있어요.', '어휘 반복 유인, 출제자는 센 낱말로 튀는 문장처럼 꾸몄어요.'],
      ['even 과 membership 이 앞 사슬을 닫는데, 센 낱말에 끌리게 한 어휘 반복 유인이에요.'],
    ],
  },
})

// ── 2021#36 R-ORDER ───────────────────────────────────────────────
items['2021#36'] = item('2021#36', {
  note: {
    roles: ['given', 'given', 'A', 'A', 'B', 'B', 'B', 'C', 'C', 'C'],
    evidence: [2, 3],
    support: [4, 7],
    lureSpots: { 1: [2], 3: [7], 4: [7], 5: [3] },
    lureHow: {
      1: '(A)를 앞세우면 To be political 이 받을 정치적이라는 규정이 아직 없다',
      3: '(C)의 one side’s will 을 a will 이 처음 나오는 (A)보다 앞으로 당겼다',
      4: 'And 로 여는 (C)를 더할 앞말 없이 첫 자리에 세웠다',
      5: '분명히 표현하라는 (A)의 요구를 맨 뒤로 보내, 그걸 잇는 (C)의 전달보다 늦게 오게 했다',
    },
    pairs: {
      answer: [
        { from: 'the larger purpose of war', to: '주어진 글 → (B)', k: '고리', hook: 'the larger purpose of war', link: 'war’s larger purpose' },
        { from: 'To be political', to: '(B) → (A)', k: '고리', hook: 'a political purpose', link: 'To be political' },
        { from: 'one side’s will', to: '(A) → (C)', k: '고리', hook: 'an intention, a will', link: 'one side’s will' },
      ],
      lures: {
        1: [{ from: 'To be political', to: '(A) 먼저', k: '고리', kind: '첫 등장 앞당김', keep: 'political' }],
        3: [{ from: 'one side’s will', to: '(C) 가 (A) 앞', k: '고리', kind: '되받음 앞당김', keep: 'will' }],
        4: [{ from: 'And', to: '(C) 먼저', k: '고리', kind: '연결사 자리 어긋남', keep: '귀속' }],
        5: [{ from: 'clearly expressed', to: '(A) 맨 뒤', k: '고리', kind: '요구 · 부연 끊김', keep: 'intention' }],
      },
    },
  },
  case_line: { cue: '(B)가 정치적 목적을 꺼내야 (A)가 정치적이려면 의지가 있어야 한다고 받고, (C)가 그 의지를 되받는다', evidence: [2, 4, 7], quotes: [] },
  open: [
    [
      '여러분, 순서 문제에서 「소재가 비슷한 단락끼리 붙이면 되지.」 하고 내용 느낌으로 잇기 쉬워요.',
      '근데 단락 첫머리는 앞에 무엇이 와 있어야 하는지 스스로 말해요. To be, And, That 같은 말이요.',
    ],
    [
      '그래서 단락마다 첫 낱말이 받는 말을 찾고, 그 말이 처음 나오는 곳을 앞에 둬요.',
      '처음 나오는 말은 부정관사로, 되받는 말은 소유격이나 That 으로 와요.',
    ],
  ],
  openAsk: { prompt: '단락 순서를 정할 때 먼저 볼 것은?', options: ['소재가 비슷한 단락', '단락 첫머리가 되받는 말'], accept: 1 },
  tr: [
    ['sentence:4', ['주어진 글은 전쟁의 더 큰 목적을 꺼내 놓고 끝나요.', '그 목적을 받는 단락은? // (B), 전쟁의 더 큰 목적은 늘 정치적 목적이래.', '여기서 political 이 처음 나와요.']],
    ['sentence:2', ['정치적이라는 말이 나왔으니 To be political 로 여는 (A)가 받아요.', '정치적이려면 무엇이 있어야 해? // intention, a will, 의도와 의지.', '여기서 의지가 부정관사로 처음 나오고, 그 의도는 분명히 표현돼야 한대요.']],
    ['sentence:7', ['그럼 (C)의 And one side’s will 이 이 의지를 되받아, 적에게 전달돼야 한다고 더해요.', '그래서 (B), (A), (C), 이 번이에요.']],
  ],
  trAsk: ['의지가 처음 등장하는 문장을 짚어 보세요', [2]],
  lures: {
    1: [
      2,
      ['일 번은 주어진 글 바로 뒤에 (A)를 붙였어요. 「전쟁 얘기 다음 정치 실체 정의, 자연스럽네.」', '근데 (A) 첫머리의 political, 주어진 글에 나왔어? // 한 번도 안 나왔어.'],
      ['political 을 처음 규정하는 건 (B)의 정치적 목적 문장이에요.', '첫 등장 위반, 출제자는 규정이 나오기 전에 그 말을 쓰는 단락을 앞세웠어요.'],
      ['political 은 (B)에서 처음 규정되는데 (A)를 앞세운 첫 등장 위반이에요.'],
    ],
    3: [
      7,
      ['삼 번은 (B)를 앞에 잘 놓고, 의지를 적에게 전한다는 (C)를 전쟁 얘기라 먼저 붙였죠.', '여기 (C)의 one side’s will, 이 의지는 어디서 처음 나와? // (A)의 a will 에서.'],
      ['되받는 말이 처음 나오는 말보다 앞서면 안 돼요.', '지시어 선행사 앞당김, 출제자는 (C)를 (A) 앞으로 당겨 소유격이 먼저 오게 했어요.'],
      ['one side’s will 이 받을 a will 은 (A)에 있으니, (C)를 당긴 지시어 선행사 앞당김이에요.'],
    ],
    4: [
      7,
      ['사 번은 (C)를 맨 앞에 놓았어요. 귀속 이야기가 도입처럼 읽혔거든요.', '근데 (C)는 무엇으로 시작해? // And, 앞에 더할 말이 있어야 하는 접속사야.'],
      ['주어진 글 끝의 한 번의 결정이 아니라는 말에 의지 전달을 더할 수는 없어요.', '연결사 방향 충돌, 출제자는 And 를 첫 자리에 세웠어요.'],
      ['And 로 여는 (C)는 더할 앞말이 필요한데, 맨 앞에 세운 연결사 방향 충돌이에요.'],
    ],
    5: [
      3,
      ['오 번은 클라우제비츠 인용을 가운데 두고, 의도를 분명히 하라는 (A)를 맺음처럼 읽었어요.', '여기 That intention 문장, 분명히 표현하라는 요구는 어디서 이어져? // (C)의 전달돼야 한다로.'],
      ['요구가 먼저, 그 부연이 뒤에 와야 해요.', '조건-귀결 절단, 출제자는 (A)를 맨 뒤로 보내 expressed 를 받을 transmitted 보다 늦게 오게 했어요.'],
      ['expressed 의 요구가 (C)의 transmitted 로 이어지는데, (A)를 뒤로 뺀 조건-귀결 절단이에요.'],
    ],
  },
})

// ── 2021#37 R-ORDER ───────────────────────────────────────────────
items['2021#37'] = item('2021#37', {
  note: {
    roles: ['given', 'given', 'given', 'A', 'A', 'B', 'B', 'C'],
    evidence: [7],
    support: [2, 5, 6],
    lureSpots: { 1: [3], 2: [5], 3: [7], 4: [3] },
    lureHow: {
      1: '(A)의 And this 가 받을 상위 층위 효과가 주어진 글에 없는데 (A)를 앞세웠다',
      2: '계산이 어려운 까닭을 푸는 (B)를, 그 설명을 부르는 (C)보다 앞에 세웠다',
      3: '(C)를 (B) 뒤로 보내 However 가 꺾을 대상을 주어진 글의 기본 요건에서 긍정 효과 나열로 바꿨다',
      4: 'aggregate level 의 짝인 individual level 을 먼저 놓고, Finally 로 맺는 (A)를 가운데 끼웠다',
    },
    pairs: {
      answer: [
        { from: 'not cost effective', to: '주어진 글 → (C)', k: '고리', hook: 'cost effective', link: 'such cost effectiveness' },
        { from: 'is not easy', to: '(C) → (B)', k: '고리', hook: 'not easy', link: 'significant externalities' },
        { from: 'at the aggregate level', to: '(B) → (A)', k: '고리', hook: 'at the aggregate level', link: 'And this' },
      ],
      lures: {
        1: [{ from: 'And this', to: '(A) 먼저', k: '고리', kind: '받을 말 없음', keep: '이점 나열' }],
        2: [{ from: 'significant externalities', to: '(B) 먼저', k: '고리', kind: '부연을 앞에', keep: '거시 효과' }],
        3: [{ from: 'However', to: '(B) 뒤 (C)', k: '고리', kind: '꺾을 대상 바뀜', keep: '(A) 끝' }],
        4: [{ from: 'at the individual level', to: '(A) 가 (B) 앞', k: '고리', kind: '짝 순서 뒤집힘', keep: '(C) 앞' }],
      },
    },
  },
  case_line: { cue: '(C)가 비용 효율 계산이 어렵다고 꺾고, (B)가 그 까닭인 거시 효과를, (A)가 개인 층위로 받아 맺는다', evidence: [7, 5, 3], quotes: [] },
  open: [
    [
      '여러분, 가구 전기 요금 이야기처럼 손에 잡히는 단락이 보이면 「이게 도입이겠지.」 하고 먼저 세우고 싶죠.',
      '근데 쉬운 단락이 먼저가 아니라, 첫머리 낱말이 받을 말이 앞에 있는 단락이 먼저예요.',
    ],
    [
      '첫머리를 봐요. However, There are, And this. 셋 다 앞에 받을 말이 있어야 해요.',
      '주어진 글 끝이 남긴 말이 무엇인지부터 잡고, 그걸 받는 단락을 잇습니다.',
    ],
  ],
  openAsk: { prompt: 'And this 로 여는 단락이 받으려면 앞에 무엇이 있어야 할까요?', options: ['this 가 가리킬 내용', '글 전체의 결론'], accept: 0 },
  tr: [
    ['sentence:2', ['주어진 글은 효율 대책이 많아도 비용 효율이 안 맞는 게 많다고 해요.', '그리고 끝에서 비용 효율이 에너지 효율 투자의 기본 요건이래요.']],
    ['sentence:7', [en('However, the calculation of such'), '그 비용 효율 계산이 쉽지 않대. such 가 바로 앞 cost effective 를 받아요.', '왜 어려운데? // 사적 비용만 보고 줄어든 양과 견주면 끝나는 게 아니래.']],
    ['sentence:5', ['그 까닭을 (B)가 풀어요. 외부 효과와 거시 경제 효과가 있대요, aggregate level 에서.', '그다음 (A)의 And this 가 그 상위 층위를 받아 개인 층위로 내려가고, Finally 로 닫아요.', '그래서 (C), (B), (A), 오 번이에요.']],
  ],
  trAsk: ['주어진 글의 비용 효율을 바로 받는 문장을 짚어 보세요', [7]],
  lures: {
    1: [
      3,
      ['일 번은 가구 요금 이야기가 쉬워 (A)를 맨 앞에 세웠어요.', '여기 And this has direct repercussions, this 가 받을 게 주어진 글에 있어? // 없어. 층위 얘기가 아직 없어.'],
      ['this 는 개인 층위와 맞서는 상위 층위 효과를 받아야 해요. 그건 (B)의 aggregate level 에 있어요.', '지시어 선행사 없음, 출제자는 받을 말 없는 this 를 앞세웠어요.'],
      ['this 가 받을 상위 층위는 (B)에 있는데, (A)를 앞세운 지시어 선행사 없음이에요.'],
    ],
    2: [
      5,
      ['「외부 효과와 거시 효과가 있다, 총론 같네.」 이 번은 (B)를 첫 자리에 놨어요.', '근데 (B)가 설명하는 건 뭐야? // 계산이 왜 어려운지야.'],
      ['그 설명을 부르는 문장은 (C)의 계산이 쉽지 않다예요.', '논지-부연 역전, 출제자는 부연을 논지 앞에 세웠어요.'],
      ['(B)는 계산이 어려운 까닭을 푸는 부연이라, (C) 앞에 둔 논지-부연 역전이에요.'],
    ],
    3: [
      7,
      ['삼 번은 (A)를 끝에 잘 두고, (B)와 (C)만 바꿨어요.', '둘 다 비용 효율 주변 얘기라 어색함이 잘 안 느껴지죠.', '그런데 (C)의 However 가 뒤집어야 할 말은? // 비용 효율이 기본 요건이라는 주어진 글.'],
      ['(B) 뒤에 두면 However 가 긍정 효과 나열을 뒤집게 돼요.', '연결사 방향 어긋남, 출제자는 However 가 꺾을 대상을 바꿔 놓았어요.'],
      ['However 가 꺾을 말은 주어진 글의 기본 요건인데, (B) 뒤로 보낸 연결사 방향 어긋남이에요.'],
    ],
    4: [
      3,
      ['사 번은 (C)를 앞에 잘 잡고, 구체적인 개인 층위 (A)를 먼저 놓았어요.', '여기 at the individual level 은 무엇과 짝이야? // (B)의 aggregate level 과 짝이야.'],
      ['짝의 뒤쪽 항이 먼저 오면 안 되고, (A)는 Finally 로 맺는 단락이에요.', '가운데 두면 뒤의 (B)가 새 논점을 다시 여는 꼴이 돼요.', '대조쌍 순서 역전, 출제자는 짝의 앞뒤를 바꿨어요.'],
      ['individual level 은 aggregate level 을 받는 뒤쪽 항이라, 앞세운 대조쌍 순서 역전이에요.'],
    ],
  },
})

module.exports = items
