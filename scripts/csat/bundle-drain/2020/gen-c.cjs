// scripts/csat/bundle-drain/2020/gen-c.cjs
// 2020 수능 35~41 · 43~45 item-v1 작성본. 원천: input.json(최신 발행 분석 · 읽기 전용). 모음: build.cjs → stage.json.
const { en, item } = require('./lib.cjs')

const items = {}

// ── 2020#35 R-IRRELEVANT ──────────────────────────────────────────
items['2020#35'] = item('2020#35', {
  note: {
    evidence: [5, 3],
    accept_evidence: [3],
    acceptWhy: { 3: 'even less 가 이어받는 little insight 문장 — 분석 reasoning 이 등급 쌍으로 든다' },
    lureSpots: { 1: [2], 2: [3], 4: [5], 5: [6] },
    lureHow: {
      1: '자주 모순된다는 말을 받치는 두 번째 속담 쌍을 되풀이처럼 보이게 했다',
      2: '앞 절의 양보(may hold true)를 방향 전환으로 읽게 했다',
      4: 'They 하나로 시작하는 짧은 문장이 겉도는 것처럼 보이게 했다',
      5: '속담 쌍의 꼴이 겹쳐, 결정 상황을 예시하는 역할을 군더더기로 보이게 했다',
    },
    pairs: {
      answer: [
        { from: 'aphorisms provide little insight', to: 'They provide even less guidance', k: '등급 쌍' },
        { from: 'That is why we heavily depend', to: '고리를 끊는 귀결', k: '흐름 이탈' },
      ],
      lures: {
        1: [{ from: 'it often contradicts itself', to: '되풀이', k: '열거', kind: '병렬 예 잘라 냄', keep: '속담 쌍' }],
        2: [{ from: 'may hold true', to: '방향 전환', k: '연결어', kind: '방향 오독', keep: 'but' }],
        4: [{ from: 'They', to: '겉도는 문장', k: '지시어', kind: '선행사 놓침', keep: 'aphorisms' }],
        5: [{ from: 'decisions', to: '군더더기', k: '예시', kind: '꼴만 겹침', keep: '속담 쌍' }],
      },
    },
  },
  case_line: { cue: 'little insight 를 even less guidance 가 곧바로 이어받으니, That is why 문장은 그 고리를 끊는다', evidence: [3, 5], quotes: ['even less guidance'] },
  open: [
    [
      '여러분, 흐름과 상관없는 문장을 찾을 때 「격언 얘기면 다 같은 편이지.」 하고 소재로 거르면 놓쳐요.',
      '이 글엔 격언이라는 낱말과 연결어를 다 갖춘 문장이 끼어 있거든.',
      '상식은 스스로 모순된다, 이게 출발이에요. 그 뒤로 격언의 쓸모를 한 단계씩 깎아요.',
    ],
    [
      '그래서 연결어가 있느냐가 아니라, 그 연결어가 받을 앞 문장이 정말 그 결론을 낳느냐를 봐요.',
      '빼 보고 앞뒤가 붙는지, 그걸로 굳혀요.',
    ],
  ],
  openAsk: { prompt: 'even less 같은 비교 강조가 성립하려면 바로 앞에 무엇이 있어야 할까요?', options: ['이미 적다는 진술', '새로운 화제'], accept: 0 },
  tr: [
    ['sentence:3', ['속담 쌍 두 개를 늘어놓고 판정이 나와요.', en('aphorisms provide little insight'), '언제 통하는지 밝히지 않으면 격언은 사람 사이 관계에 통찰을 거의 못 준대. 깎는 방향이죠.']],
    ['sentence:4', ['그런데 다음 문장이 That is why 로 받아요. 그래서 우리가 격언에 크게 기댄대.', '통찰을 거의 못 준다, 그래서 크게 기댄다. 이게 이어져? // 안 이어져요, 방향이 거꾸로.']],
    ['sentence:5', [en('They provide even less guidance'), '결정할 땐 더 적게 준대. 더 적게라고 하려면 앞에 뭐가 있어야 해? // 적게 준다는 말, little insight.', 'They 도 앞의 aphorisms 를 받아요. 사이 문장을 빼야 둘이 바로 붙어요, 삼 번이에요.']],
  ],
  trAsk: ['even less 로 격언의 쓸모를 한 단계 더 낮추는 문장을 짚어 보세요', [5]],
  lures: {
    1: [
      2,
      ['「도입에서 벌써 속담 쌍을 봤는데 또?」 일 번 고른 친구는 되풀이로 봤죠.', en('Two heads are better than one'), '앞에서 상식이 자주 모순된다고 했죠. 자주라면 예가 몇 개는 돼야 해? // 둘 이상이요.'],
      ['다음 문장의 these 도 두 쌍을 함께 받아요.', '나란히 선 예 하나를 잘라 내게 만든 열거·병렬 절단이에요.'],
      ['자주 모순된다는 말은 예가 둘 이상 필요하니, 열거·병렬 절단에 걸린 거예요.'],
    ],
    2: [
      3,
      ['이 번 고른 친구 속말은 「어, 격언이 맞을 수도 있대? 방향이 바뀌었네.」였죠.', en('may hold true under particular conditions'), '그 but 뒤 주절은 어느 쪽이야? // 다시 비판, 통찰을 거의 못 준다.'],
      ['이 주절이 뒤 문장 even less 의 비교 기준이라 빼면 비교급이 근거를 잃어요.', '앞 절만 보고 방향이 꺾였다고 느끼게 한 연결사 방향 충돌이에요.'],
      ['but 뒤가 다시 비판이라 방향은 그대로, 연결사 방향 충돌에 속은 거예요.'],
    ],
    4: [
      5,
      ['「They 뿐이고 짧네, 붕 떠 있다.」 사 번은 이 짧은 문장이 겉돈다고 봤어요.', en('where we must make decisions'), '그 They 는 누구야? // 앞 문장의 aphorisms.'],
      ['뒤 문장이 For example 로 이 decisions 를 바로 예시해요. 앞뒤가 다 물려 있죠.', 'They 의 짝을 못 찾게 만든 지시어 선행사 절단이에요.'],
      ['They 는 앞의 aphorisms 를 받으니, 지시어 선행사 절단에 걸리면 안 돼요.'],
    ],
    5: [
      6,
      ['오 번은 또 속담 두 개라서 「세 번이나 되풀이, 군더더기다.」 싶었죠.', en('Nothing ventured, nothing gained'), '이 쌍은 어떤 상황의 충돌이야? // 위험을 걸고 결정하는 상황.'],
      ['앞 문장의 decisions 를 받는 예시라 역할이 달라요.', '겹치는 건 꼴이지 역할이 아닌데, 꼴에 끌리게 한 어휘 반복 유인이에요.'],
      ['결정 상황을 예시하는 쌍이라 앞 쌍과 역할이 달라요, 어휘 반복 유인이에요.'],
    ],
  },
})

// ── 2020#36 R-ORDER ───────────────────────────────────────────────
items['2020#36'] = item('2020#36', {
  note: {
    evidence: [3],
    support: [5, 4, 1, 2],
    lureSpots: { 1: [2], 2: [3], 3: [4], 4: [1] },
    lureHow: {
      1: '왜 즐기느냐에 답하며 글을 닫는 (A)를 주어진 글 바로 뒤로 당겼다',
      2: '물음이 없는 주어진 글 뒤에 this question 으로 시작하는 (B)를 붙였다',
      3: '답 (B)를 물음 (C)보다 앞에 두어, 지시어가 뒤의 선행사를 가리키게 했다',
      4: '(C) 뒤에 예시 (A)를 붙여, 만족스러운 이야기라는 일반 진술 (B)보다 예가 먼저 오게 했다',
    },
    pairs: {
      answer: [
        { from: 'one may ask why audiences', to: '(C) 반문', k: '고리', hook: 'fwd' },
        { from: 'The simple answer to this question', to: '(B) 답', k: '고리', hook: 'back' },
        { from: 'They also tell stories', to: '(A) 이야기 관습', k: '고리', hook: 'fwd' },
      ],
      lures: {
        1: [{ from: 'this utopian aspect of movies', to: '주어진 글 바로 뒤', k: '순서', kind: '닫는 단락 앞당김', keep: '영화' }],
        2: [{ from: 'The simple answer to this question', to: '주어진 글 바로 뒤', k: '순서', kind: '선행사 없음', keep: 'movies' }],
        3: [{ from: 'this question', to: '(C) 앞', k: '순서', kind: '지시어 앞섬', keep: '답 · 반문' }],
        4: [{ from: 'The bad guys are usually punished', to: '(C) 바로 뒤', k: '순서', kind: '예시 앞섬', keep: '즐거움' }],
      },
    },
  },
  case_line: { cue: 'The simple answer to this question 은 (C)의 물음 뒤에만 서고, (B) 끝 stories 가 (A)를 부른다', evidence: [3, 4], quotes: ['this question'] },
  open: [
    [
      '여러분, 단락 순서에서 구체적인 예가 보이면 「주어진 글 바로 뒤에 예시!」 하고 당기고 싶죠.',
      '근데 그 예가 무엇의 예인지, 앞에 뭐가 있어야 그 단락이 설 수 있는지가 먼저예요.',
      '주어진 글은 영화가 지배 문화를 떠받친다는 한 문장뿐이에요.',
    ],
    [
      '단락마다 머리가 앞에 무엇을 요구하는지 봐요. 이 물음 같은 말은 물음이 앞에 있어야 하죠.',
      '꼬리가 뒤로 무엇을 넘기는지도 같이 봐요.',
    ],
  ],
  openAsk: { prompt: '「이 물음에 대한 답」으로 시작하는 단락이 서려면 앞에 무엇이 있어야 할까요?', options: ['물음을 던지는 문장', '예시를 늘어놓는 문장'], accept: 0 },
  tr: [
    ['sentence:5', ['주어진 글 다음 후보부터. (C)가 But 으로 물어요.', en('one may ask why audiences'), '지시만 하는 영화라면 관객이 왜 즐기겠냐고. such movies 가 받는 건? // 주어진 글의 문화를 떠받치는 영화.']],
    ['sentence:3', ['그 물음에 답하는 단락이 (B)예요.', en('The simple answer to this question'), 'this question 이 받을 물음, 지문에 몇 개야? // (C)의 하나뿐.', '그래서 (C) 다음 (B).']],
    ['sentence:4', [en('They also tell stories'), '(B) 꼬리가 이야기를 예고해요. 끝에 가서 만족스러운 이야기.']],
    ['sentence:1', ['(A)가 그 이야기의 관습을 늘어놓아요. 악당은 벌받고 연인은 만나고.', '그리고 이 유토피아 같은 면이 우리가 즐기는 까닭이래. (C)의 물음에 답을 달아 글을 닫죠, 오 번이에요.']],
  ],
  trAsk: ['물음에 대한 답으로 시작하는 문장을 짚어 보세요', [3]],
  lures: {
    1: [
      2,
      ['「영화가 문화를 떠받친다, 그 예가 악당 벌받기!」 일 번 고른 친구는 (A)를 바로 붙였죠.', en('this utopian aspect of movies'), '(A)의 끝 문장, 무엇에 대한 답이야? // 왜 즐기느냐에 대한 답.'],
      ['그 물음은 (C)에 있어요. 답이 물음보다 먼저 올 순 없죠.', '닫는 문장을 앞자리에 둔 마무리 문장 위치 오판이에요.'],
      ['(A)는 즐거움의 까닭으로 글을 닫으니, 앞에 두면 마무리 문장 위치 오판이에요.'],
    ],
    2: [
      3,
      ['이 번은 (B)의 단정적인 시작이 논지 선언 같아서 맨 앞에 뒀어요.', en('The simple answer to this question'), '그럼 주어진 글에 물음표가 있어? // 없어요, 평서문 한 줄.'],
      ['this question 이 가리킬 물음이 앞에 없어요.', '지시어를 선행사 없이 세운 지시어 선행사 절단이에요.'],
      ['주어진 글엔 물음이 없어 this question 이 허공에 뜬, 지시어 선행사 절단이에요.'],
    ],
    3: [
      4,
      ['삼 번 속말은 「답 다음에 반문, 대화처럼 들리는데?」였어요.', en('we find satisfying'), '그럼 (B)의 this question 은 어디를 가리켜야 해? // 뒤에 오는 (C)를.'],
      ['지시어가 선행사보다 먼저 서는 꼴이에요.', '뒤의 물음을 앞에서 끌어다 쓴 지시어 선행사 앞당김이에요.'],
      ['물음보다 답이 먼저 서는 꼴, 지시어 선행사 앞당김이에요.'],
    ],
    4: [
      1,
      ['사 번은 (C)를 맞혀 놓고 안심해서, 그 물음 뒤에 즐거움의 예 (A)를 붙였어요.', en('The bad guys are usually punished'), '이 예들은 무엇을 예시해? // 만족스러운 이야기라는 (B)의 말.'],
      ['(B)를 뒤로 빼면 상위 진술 없이 예시가 먼저 와요.', '일반 진술과 예시의 순서를 뒤집은 총론-각론 역전이에요.'],
      ['만족스러운 이야기라는 일반 진술보다 예시를 앞세운 총론-각론 역전이에요.'],
    ],
  },
})

// ── 2020#37 R-ORDER ───────────────────────────────────────────────
items['2020#37'] = item('2020#37', {
  note: {
    evidence: [3],
    support: [6, 1, 2, 7],
    lureSpots: { 1: [1], 3: [6], 4: [7], 5: [7] },
    lureHow: {
      1: '결함 항목인 (A)를 결함을 여는 (B)보다 앞세웠다',
      3: 'traditional view 낱말 겹침으로 (B) 뒤에 (C)를 붙여, 물음 뒤에 Nor 가 오게 했다',
      4: '정관사로 관점을 되받는 (C)를 맨 앞에 두어, 관점이 세워지기 전에 부르게 했다',
      5: '(C) 다음 (B)를 두어 This entailed 가 받을 전통적 목표를 두 칸 떨어뜨렸다',
    },
    pairs: {
      answer: [
        { from: 'This entailed relating the progressive accumulation', to: '(B) 첫머리', k: '고리', hook: 'back' },
        { from: 'can be identified precisely', to: '(A) 답', k: '고리', hook: 'fwd' },
        { from: 'Nor does the traditional view', to: '(C) 부정 이음', k: '고리', hook: 'back' },
      ],
      lures: {
        1: [{ from: 'Some discoveries seem to entail', to: '주어진 글 바로 뒤', k: '순서', kind: '항목 앞섬', keep: '발견' }],
        3: [{ from: 'led historians to ask whether', to: '(C) 바로 앞', k: '순서', kind: '연결어 방향', keep: 'traditional view' }],
        4: [{ from: 'Nor does the traditional view', to: '맨 앞', k: '순서', kind: '정관사 먼저', keep: 'Most importantly' }],
        5: [{ from: 'This entailed', to: '(C) 뒤', k: '순서', kind: '지시어 떨어짐', keep: '전통 관점' }],
      },
    },
  },
  case_line: { cue: 'This entailed 가 주어진 글을 받고, (B)의 물음과 (A)의 부정문이 차례로 Nor 까지 잇는다', evidence: [3], quotes: ['This entailed'] },
  open: [
    [
      '여러분, 두 단락을 서로 바꿔 놓아도 말이 될 것 같으면 「아무 쪽이나.」 하고 감으로 정하게 돼요.',
      '이 글이 그래요. 전통 과학사의 결함을 하나씩 짚는 단락이 둘 있거든.',
      '감 말고, 단락 머리의 지시어와 연결어가 앞에 무엇을 요구하는지로 줄을 세워요.',
    ],
    [
      'This 는 바로 앞 문장을 받고, Nor 는 앞에 부정문이 있어야 서요.',
      '이 두 요구만 들고 세 단락을 맞춰 봐요.',
    ],
  ],
  openAsk: { prompt: 'Nor 로 시작하는 단락 앞에는 어떤 문장이 와야 할까요?', options: ['부정문', '물음'], accept: 0 },
  tr: [
    ['sentence:3', [en('This entailed relating the progressive accumulation'), '이게 무엇을 수반했대? 발견이 차곡차곡 쌓인 걸 늘어놓는 일.', 'This 가 받는 건? // 주어진 글의 전통적 목표.']],
    ['sentence:6', ['그런데 1950년대 중반, 이 관점의 결함이 드러났대.', en('can be identified precisely'), '발견 날짜와 발견자를 정확히 특정할 수 있냐고 묻게 됐대.']],
    ['sentence:1', ['그 물음에 (A)가 답해요.', en('none of which can be identified'), '확정할 수 있는 게 하나도 없대. identified 를 그대로 되받죠.', '(A) 꼬리는 does not allow, 부정문으로 닫혀요.']],
    ['sentence:7', [en('Nor does the traditional view'), '부정문 뒤에만 설 수 있는 Nor 예요. 그래서 (B), (A), (C), 이 번이에요.']],
  ],
  trAsk: ['전통적 목표를 This 로 되받는 문장을 짚어 보세요', [3]],
  lures: {
    1: [
      1,
      ['「발견, 발견자. 주어진 글이 과학사니까 바로 붙겠다.」 일 번은 (A)를 맨 앞에 뒀죠.', en('Some discoveries seem to entail'), '이건 결함 목록의 한 항목이에요. 결함이 있다고 여는 문장은 어디 있어? // (B)의 1950년대 문장.'],
      ['총괄 없이 항목이 먼저 오면 Furthermore 가 더할 기준이 사라져요.', '항목을 총괄보다 앞세운 총론-각론 역전이에요.'],
      ['결함을 여는 (B)보다 항목 (A)를 앞세운 총론-각론 역전이에요.'],
    ],
    3: [
      6,
      ['삼 번 속말은 「traditional view, this view, 낱말이 겹치네.」였어요.', en('led historians to ask whether'), '(B) 꼬리는 물음이야, 부정문이야? // 물음이요.'],
      ['Nor 는 앞에 부정문을 요구해요. 부정문은 (A) 꼬리의 does not allow 죠.', '부정을 이어 가는 말을 물음 뒤에 둔 셈이라, 연결어가 요구하는 방향을 놓친 연결사 방향 충돌이에요.'],
      ['물음 뒤에 Nor 를 붙인 꼴, 연결사 방향 충돌이에요.'],
    ],
    4: [
      7,
      ['「Most importantly, 결론 같다.」 사 번은 (C)로 글을 열었어요.', en('Nor does the traditional view recognise'), '정관사 붙은 이 관점, 앞에서 세워졌어? // 아직이죠, 주어진 글과 (B)가 세워요.'],
      ['규정되지 않은 관점을 정관사로 먼저 부르게 돼요.', '처음 나올 것을 건너뛰고 받는 말부터 세운 첫 등장 위반이에요.'],
      ['아직 세우지 않은 관점을 정관사로 부른 첫 등장 위반이에요.'],
    ],
    5: [
      7,
      ['오 번은 (C) 다음 (B)를 두고 「전통 관점 얘기가 이어지네.」 했죠.', en('the role that non-intellectual factors'), 'This entailed 가 받을 게 이 배열에선 뭐가 돼? // (C)의 부정 진술이요.'],
      ['This 는 바로 앞 문장을 받는데, 받아야 할 전통적 목표가 두 칸 멀어져요.', '지시어와 그 대상을 떼어 놓은 지시어 선행사 절단이에요.'],
      ['This 와 전통적 목표 사이를 갈라놓은 지시어 선행사 절단이에요.'],
    ],
  },
})

// ── 2020#38 R-INSERT ──────────────────────────────────────────────
items['2020#38'] = item('2020#38', {
  note: {
    evidence: [5, 4],
    accept_evidence: [4],
    acceptWhy: { 4: '④ 앞 문장 — 분석 reasoning 이 Thus 가 받는 충돌 전제로 든다' },
    support: [0],
    lureSpots: { 1: [2], 2: [3], 3: [4], 5: [6] },
    lureHow: {
      1: '텃새 소개 바로 뒤에 넣어 these needs 와 its needs 사이를 갈랐다',
      2: 'Initially 와 However, eventually 의 시간 짝 사이에 끼웠다',
      3: 'Thus 가 받을 충돌 전제보다 앞자리에 넣어 결론이 먼저 오게 했다',
      5: '철새와 텃새 대비를 닫는 한 쌍 사이에 넣어 however 의 맞설 상대를 없앴다',
    },
    pairs: {
      answer: [
        { from: 'may not be the same habitat', to: 'Thus 가 받는 전제', k: '앞 고리', hook: 'back' },
        { from: 'Migrants, however, are free', to: 'forced 와 맞섬', k: '뒤 고리', hook: 'fwd' },
      ],
      lures: {
        1: [{ from: 'Initially, these needs include only', to: '① 자리', k: '자리', kind: '지시어 갈라짐', keep: '텃새' }],
        2: [{ from: 'However, eventually, the young must', to: '② 자리', k: '자리', kind: '연결어 짝 끊김', keep: '번식' }],
        3: [{ from: 'In some cases, the habitat', to: '③ 자리', k: '자리', kind: '결론 앞섬', keep: '번식 요구' }],
        5: [{ from: 'as opposed to residents', to: '⑤ 자리', k: '자리', kind: '대조 짝 끊김', keep: 'Thus' }],
      },
    },
  },
  case_line: { cue: 'Thus 는 may not be the same habitat 의 충돌을 받고, 뒤의 free 는 forced 와 맞선다', evidence: [0, 4, 5], quotes: ['may not be the same habitat'] },
  open: [
    [
      '여러분, 주어진 문장이 텃새로 시작하면 「텃새 소개 바로 뒤겠네.」 하고 앞쪽에 넣고 싶죠.',
      '근데 Thus 로 시작하잖아요. 그럼 앞에 무엇이 와야 해요? 그 결론을 낳는 전제.',
      '이 글은 텃새의 서식지 고르기를 먹이와 은신처에서 번식으로, 다시 둘의 충돌로 좁혀 와요.',
    ],
    [
      '주어진 문장이 앞에서 받는 고리, 뒤로 넘기는 고리 두 개를 찾아요.',
      '앞은 Thus 가 받을 전제, 뒤는 주어진 문장과 맞설 상대예요.',
    ],
  ],
  openAsk: { prompt: 'Thus 로 시작하는 주어진 문장 앞에 꼭 있어야 하는 것은?', options: ['그 결론을 낳는 전제', '같은 낱말이 든 문장'], accept: 0 },
  tr: [
    ['sentence:0', ['주어진 문장부터 뜯어봐요. 텃새는 번식지에 머물면서 대가를 치른대.', en('lower nonbreeding survivorship'), '번식 아닌 때의 생존을 깎아 먹는 거죠. 왜 그래야 해? // 생존에 좋은 곳과 번식에 좋은 곳이 달라서.']],
    ['sentence:4', [en('may not be the same habitat'), '생존에 가장 좋은 곳이 번식에 가장 좋은 곳과 다를 수 있대. Thus 가 받을 전제가 바로 이거예요.']],
    ['sentence:5', ['그 뒤 문장으로 가요.', en('Migrants, however, are free'), '철새는 자유롭대. however 와 free 는 누구랑 맞서? // 억지로 머무는 텃새, 주어진 문장이요.', '앞은 전제, 뒤는 맞설 상대. 두 고리가 다 걸리는 사 번 자리예요.']],
  ],
  trAsk: ['자유롭게 고르는 쪽이 등장하는 문장을 짚어 보세요', [5]],
  lures: {
    1: [
      2,
      ['「텃새 소개 바로 뒤, 텃새로 시작하는 문장.」 일 번은 낱말 짝을 맞췄어요.', en('Initially, these needs include only'), 'these needs 가 받는 건 뭐야? // 바로 앞 문장의 its needs.'],
      ['사이에 끼우면 these needs 가 엉뚱한 costs 로 걸려요. Thus 가 받을 충돌도 아직 없고요.', '지시어와 선행사를 갈라놓는 지시어 선행사 절단이에요.'],
      ['these needs 와 its needs 사이를 가르는 지시어 선행사 절단이에요.'],
    ],
    2: [
      3,
      ['이 번 속말은 「먹이랑 은신처뿐이래, 이제 번식지 얘기 차례.」였죠.', en('However, eventually, the young must'), 'However, eventually 는 무엇과 짝이야? // 앞의 Initially.'],
      ['처음엔 먹이와 은신처, 그러나 결국엔 번식지. 이 시간 짝 사이를 가르면 앞뒤 단계가 따로 놀아요.', '연결어 짝을 끊어 놓는 연결어 짝 절단이에요.'],
      ['처음과 결국을 잇는 Initially 와 However, eventually 의 짝을 끊는 연결어 짝 절단이에요.'],
    ],
    3: [
      4,
      ['삼 번은 「번식 요구까지 채우래, 그럼 번식지 이익 얘기 바로 뒤.」 하고 넣었어요.', en('In some cases, the habitat'), '이 문장이 Thus 가 받아야 할 전제예요. 그럼 결론은 전제보다 앞이야, 뒤야? // 뒤예요.'],
      ['그 자리에 넣으면 결론이 전제를 앞질러요.', '결론과 근거의 순서를 뒤집은 주장-근거 순서 역전이에요.'],
      ['전제보다 결론이 먼저 오는 주장-근거 순서 역전이에요.'],
    ],
    5: [
      6,
      ['「뒤 문장도 Thus, 주어진 문장도 Thus.」 오 번은 모양이 겹쳐서 골랐죠.', en('as opposed to residents'), '앞뒤 두 문장은 철새와 텃새 대비를 닫는 한 쌍이야, 아니야? // 한 쌍이에요.'],
      ['그 사이에 끼우면 however 가 맞설 상대가 앞에 없어요.', '대비의 짝을 갈라놓는 대조 짝 절단이에요.'],
      ['철새 대비를 닫는 한 쌍을 가르는 대조 짝 절단이에요.'],
    ],
  },
})

// ── 2020#39 R-INSERT ──────────────────────────────────────────────
items['2020#39'] = item('2020#39', {
  note: {
    evidence: [4, 3],
    accept_evidence: [3],
    acceptWhy: { 3: '③ 앞 문장 — this problem 이 받는 걱정의 끝' },
    support: [0],
    lureSpots: { 1: [1], 2: [3], 4: [4], 5: [6] },
    lureHow: {
      1: '걱정을 일으켰다는 문장 바로 뒤에 넣어, 양보 뒤에 다시 불평이 이어지게 했다',
      2: 'This 와 단 한 번 송출 사이에 끼워 This 가 주어진 문장을 받게 했다',
      4: '이미 긍정인 문장 뒤에 넣어, Moreover 앞자리를 여전히 걱정으로 남겼다',
      5: 'other media 낱말 겹침으로, 걱정이 없는 칭찬 구간에 this problem 을 두었다',
    },
    pairs: {
      answer: [
        { from: 'worry rather too much', to: 'Still 의 방향 전환', k: '앞 고리', hook: 'back' },
        { from: 'Moreover, advertisers gain', to: '더할 첫 긍정 논점', k: '뒤 고리', hook: 'fwd' },
      ],
      lures: {
        1: [{ from: 'has caused advertisers much concern', to: '① 자리', k: '자리', kind: '가까운 명사', keep: 'this problem' }],
        2: [{ from: 'This made the television advertising', to: '② 자리', k: '자리', kind: '지시어 갈라짐', keep: '옛 시절' }],
        4: [{ from: 'Moreover', to: '④ 자리', k: '자리', kind: '한 칸 밀림', keep: '긍정 논점' }],
        5: [{ from: 'solely uses other media', to: '⑤ 자리', k: '자리', kind: '지시 대상 없음', keep: 'other media' }],
      },
    },
  },
  case_line: { cue: 'Moreover 가 더할 긍정 논점이 비어 있어, worry rather too much 가 그 앞자리를 채운다', evidence: [0, 4], quotes: ['worry rather too much'] },
  open: [
    [
      '여러분, 주어진 문장에 this problem 이 있으면 「문제 얘기 바로 뒤!」 하고 제일 가까운 자리에 꽂죠.',
      '근데 Still 로 시작해요. 앞 흐름을 누그러뜨리며 방향을 트는 말이에요.',
      '이 글 앞쪽은 시청자가 흩어져 광고주가 걱정이라는 불평이고, 뒤쪽은 그래도 텔레비전이 낫다는 쪽이에요.',
    ],
    [
      '방향이 바뀌는 경계를 찾고, 그 경계 바로 뒤 문장이 앞에 무엇을 요구하는지 봐요.',
      '연결어 하나가 앞자리 문장의 성격을 정해 줄 때가 많아요.',
    ],
  ],
  openAsk: { prompt: 'Still 로 시작하는 주어진 문장은 글의 흐름을 어떻게 바꿀까요?', options: ['걱정에서 그래도 괜찮다로', '괜찮다에서 걱정으로'], accept: 0 },
  tr: [
    ['sentence:0', [en('worry rather too much'), '걱정을 좀 지나치게 한대. 걱정이 앞에 쭉 있어야 받을 수 있죠.']],
    ['sentence:3', ['앞쪽을 봐요. 한 번 광고로 대다수가 보던 시절을 그리워하고,', en('it is necessary for advertisers'), '지금은 여러 채널에 나눠 광고를 쌓아야 한대. 여기까지 걱정이에요.']],
    ['sentence:4', [en('Moreover, advertisers gain'), '게다가 광고주가 이익을 본대. Moreover 는 같은 방향 하나를 더하는 말이죠.', '그럼 앞에 광고주에게 좋은 말이 하나 있어야 해? // 네, 걱정이 지나치다는 주어진 문장.', '그래서 그 앞, 삼 번 자리예요.']],
  ],
  trAsk: ['같은 방향의 논점을 하나 더 얹는 문장을 짚어 보세요', [4]],
  lures: {
    1: [
      1,
      ['「걱정을 일으켰대, this problem 이 딱 이거네.」 일 번은 제일 가까운 자리를 골랐죠.', en('has caused advertisers much concern'), '그 뒤 두 문장은 걱정이 끝났어, 이어져? // 그리움과 번거로움으로 이어져요.'],
      ['양보로 논조를 틀고 다시 불평으로 돌아가는 꼴이에요.', '가까운 명사에 지시어를 붙이게 한 지시어 근접 유혹이에요.'],
      ['가까운 걱정에 this problem 을 붙인 지시어 근접 유혹, 불평은 그 뒤로도 이어져요.'],
    ],
    2: [
      3,
      ['이 번 속말은 「옛 시절 회상 끝, 이제 반박 차례.」였어요.', en('This made the television advertising'), '이 This 는 뭘 받아? // 앞 문장의 단 한 번 광고 송출.'],
      ['사이에 넣으면 This 가 주어진 문장을 받아 엉뚱한 말이 돼요.', 'This 와 그 대상을 떼어 놓은 지시어 선행사 절단이에요.'],
      ['This 와 단 한 번 송출 사이를 가르는 지시어 선행사 절단이에요.'],
    ],
    4: [
      4,
      ['「가격 경쟁 이익부터 좋은 얘기, 그 앞에 Still.」 사 번은 그림이 그럴듯했죠.', en('the price competition between the numerous'), '그 자리에 넣어도 Moreover 앞은 여전히 무슨 문장이야? // 번거롭다는 걱정 문장.'],
      ['Moreover 의 앞자리를 비워 두는 배열이에요.', '이게 연결어 극성 불일치(정답 한 칸 밀림)예요. 한 칸 앞이 맞아요.'],
      ['Moreover 앞이 여전히 걱정으로 남는, 연결어 극성 불일치(정답 한 칸 밀림)예요.'],
    ],
    5: [
      6,
      ['오 번은 other media 가 뒤 문장에 있어서 「낱말 겹친다!」 했어요.', en('solely uses other media'), '그 근처에 this problem 이 받을 문제가 있어? // 다 텔레비전이 낫다는 말뿐.'],
      ['문제는 세 문장 위에 있고 앞뒤 두 문장은 주장과 뒷받침으로 닫혀 있어요.', '가리킬 대상이 사라진 자리, 지시 대상 소멸이에요.'],
      ['근처가 다 텔레비전 칭찬이라 this problem 이 갈 곳 없는 지시 대상 소멸이에요.'],
    ],
  },
})

// ── 2020#40 R-SUMMARY ─────────────────────────────────────────────
items['2020#40'] = item('2020#40', {
  note: {
    evidence: [4, 1],
    accept_evidence: [1],
    acceptWhy: { 1: 'the strength of the social bond — 분석 design_intent 가 (A) 칸의 원문으로 든다' },
    support: [3],
    lureSpots: { 2: [0], 3: [1], 4: [4], 5: [1] },
    lureHow: {
      2: 'reunite 소리를 빌려 떨어진 기간을 함께한 기간으로, 유대를 경쟁으로 두 칸 다 뒤집었다',
      3: '뒤 칸 isolated 는 떨어져 있음과 맞추고, 앞 칸에 근거 없는 responsible 을 넣었다',
      4: '앞 칸 tied 는 맞추고, 코끼리 소재에서 떠오르는 endangered 를 뒤 칸에 넣었다',
      5: '뒤 칸 disconnected 는 맞추고, 앞 칸을 유대와 거꾸로인 competitive 로 세웠다',
    },
    pairs: {
      answer: [
        { from: 'the strength of the social bond', to: '(A) tied', k: '앞 칸' },
        { from: 'the duration of the separation', to: '(B) parted', k: '뒤 칸' },
      ],
      lures: {
        2: [{ from: 'separation', to: 'united', k: '뒤 칸', kind: '부호 뒤집힘', keep: 'reunite' }],
        3: [{ from: 'social bond', to: 'responsible', k: '앞 칸', kind: '근거 없음', keep: 'isolated(뒤 칸)' }],
        4: [{ from: 'separation', to: 'endangered', k: '뒤 칸', kind: '소재 연상', keep: 'tied(앞 칸)' }],
        5: [{ from: 'social bond', to: 'competitive', k: '앞 칸', kind: '부호 뒤집힘', keep: 'disconnected(뒤 칸)' }],
      },
    },
  },
  case_line: { cue: 'intensity 가 duration of the separation 과 level of intimacy 를 함께 반영한다는 말이 두 칸이다', evidence: [4], quotes: ['duration of the separation', 'level of intimacy'] },
  open: [
    [
      '여러분, 요약문 칸이 둘이면 「앞 칸만 맞으면 되겠지.」 하다가 뒤 칸에서 무너져요.',
      '이 글엔 헤어지고 다시 모인다는 말이 잔뜩 나와서, 칸마다 그럴듯한 낱말이 붙어요.',
      '코끼리 인사 이야기예요. 인사가 크고 작은 데 까닭이 있대요.',
    ],
    [
      '요약문은 인사가 무엇을 알려 주는 지표인지 물어요. 얼마나, 그리고 얼마나 오래.',
      '원문에서 인사의 강도가 반영하는 두 가지를 찾아 칸에 하나씩 대요.',
    ],
  ],
  openAsk: { prompt: '요약문의 두 칸은 원문에서 무엇을 찾아 맞대야 할까요?', options: ['인사의 세기가 반영하는 두 가지', '코끼리가 헤어지는 까닭'], accept: 0 },
  tr: [
    ['sentence:1', ['인사 꼴이 무엇을 반영한대? //', en('the strength of the social bond'), '사회적 유대의 세기. 악수할 사이, 포옹할 사이처럼요.']],
    ['sentence:3', ['오래 떨어졌다 만나면 어떻대?', en('incredibly theatrical displays'), '어마어마하게 연극 같은 인사래.']],
    ['sentence:4', [en('the duration of the separation'), '강도가 떨어져 있던 기간까지 반영한대. 친밀도와 함께.', '그럼 (A) 칸은 유대, 얼마나 묶였나. (B) 칸은? // 얼마나 오래 떨어져 있었나.', '묶여 있던 정도와 떨어져 있던 시간, 두 칸이 한 문장에서 나란히 나와요.', 'tied 와 parted, 일 번이에요.']],
  ],
  trAsk: ['인사의 강도가 반영하는 두 가지를 밝힌 문장을 짚어 보세요', [4]],
  lures: {
    2: [
      0,
      ['「reunite, 다시 합친다. united 랑 겹치네.」 이 번은 낱말 소리를 따라갔죠.', en('break up and reunite very frequently'), '강도가 반영하는 기간은 함께 있던 기간이야, 떨어져 있던 기간이야? // 떨어져 있던 기간.'],
      ['게다가 (A) competitive 는 유대와 거꾸로 가는 관계예요.', '두 칸 다 방향을 뒤집은 반대 진술이에요.'],
      ['함께한 기간이 아니라 떨어진 기간이니, united 는 반대 진술이에요.'],
    ],
    3: [
      1,
      ['삼 번은 뒤 칸 isolated 가 오래 떨어진 것과 맞아 보여서 골랐어요.', en('the form of which reflects'), '인사 꼴이 반영하는 건 유대야, 책임이야? // 유대요.'],
      ['responsible 은 지문 어디에도 근거가 없어요. (A) 칸에서 떨어져요.', '그럴듯한 뒤 칸에 근거 없는 앞 칸을 붙인 무관 선지예요.'],
      ['책임은 지문에 근거가 없어 (A)에서 떨어지는 무관 선지예요.'],
    ],
    4: [
      4,
      ['사 번은 앞 칸이 tied 로 같아서 반쯤 안심했죠. 「코끼리면 멸종 위기!」', en('the duration of the separation'), '여기 기간은 무슨 기간이야? // 떨어져 지낸 기간.'],
      ['멸종 위기에 놓인 기간이라는 뜻은 지문이 다루지 않아요.', '코끼리라는 소재에서 떠올린 낱말을 넣은 어휘 함정이에요.'],
      ['코끼리 하면 떠오르는 멸종 위기를 넣은 어휘 함정이에요.'],
    ],
    5: [
      1,
      ['오 번은 뒤 칸 disconnected 가 떨어져 있음과 맞으니 「반은 맞았다.」 했어요.', en('merely shake hands'), '악수와 포옹의 차이는 경쟁의 차이야, 친밀함의 차이야? // 친밀함.'],
      ['얼마나 경쟁적인가가 되면 유대와 정반대예요.', '(A) 칸을 거꾸로 세운 반대 진술이에요.'],
      ['경쟁이 아니라 유대니, (A) 칸을 뒤집어 세운 반대 진술이에요.'],
    ],
  },
})

// ── 2020#41 X-TITLE ───────────────────────────────────────────────
items['2020#41'] = item('2020#41', {
  note: {
    evidence: [3, 4],
    support: [8, 2],
    lureSpots: { 2: [0], 3: [8], 4: [6], 5: [3] },
    lureHow: {
      2: '앞부분의 활동 중심 학습 도입 사실을 필자의 판정처럼 제목으로 올렸다',
      3: 'science class 소재만 맞추고 지문에 없는 학생 선호를 화제로 세웠다',
      4: '음식 싸움 반례에서 재미와 배움을 떼라는, 지문에 없는 통념을 끌어냈다',
      5: '위험한 말이라고 판정한 손 활동을 창의성의 원천으로 뒤집었다',
    },
    pairs: {
      answer: [
        { from: 'missing ingredient', to: 'Turn ... On', k: '서술어' },
        { from: 'part of the instructional experience', to: '“Minds-on” Learning', k: '대상' },
        { from: 'is a dangerous phrase', to: 'hands-on 단독 막음', k: '판정' },
      ],
      lures: {
        2: [{ from: 'were the answer', to: 'Enters Science Education', k: '판정', kind: '부분만 맞음', keep: '활동 중심' }],
        3: [{ from: 'the sense-making of students', to: 'What Students Like Most', k: '화제', kind: '지문에 없는 화제', keep: 'Science Class' }],
        4: [{ from: 'a food fight', to: 'Joy and Learning Separated', k: '주장', kind: '지문 밖 통념', keep: '재미' }],
        5: [{ from: 'is a dangerous phrase', to: 'Source of Creativity', k: '방향', kind: '부호 뒤집힘', keep: 'Hands-on' }],
      },
    },
  },
  case_line: { cue: 'a dangerous phrase 가 손 활동만의 제목을 막고, missing ingredient 가 켤 대상을 정한다', evidence: [3, 4], quotes: ['a dangerous phrase', 'missing ingredient'] },
  open: [
    [
      '여러분, 손으로 하는 활동이라는 말이 지문에 아홉 번쯤 나오면 「이 말이 들어간 제목이 안전하지.」 싶죠.',
      '근데 필자가 그 말을 어떻게 판정하는지가 먼저예요.',
      '과학 교육이 한때 무엇을 답이라 믿었고, 지금은 무엇을 알게 됐는지 따라가는 글이에요.',
    ],
    [
      '한때 믿은 것은 배경, 지금 안다고 말하는 것이 필자의 판정이에요.',
      '그 판정과, 판정이 세우는 대체어를 붙여서 제목을 찾아요.',
    ],
  ],
  openAsk: { prompt: 'We now know that 으로 시작하는 문장은 어떤 자리일까요?', options: ['필자가 판정하는 자리', '옛 믿음을 소개하는 자리'], accept: 0 },
  tr: [
    ['sentence:2', ['한때 교육자들은 손으로 하는 활동이 답이라고 믿었대.', '그런데 추가 너무 손 쪽으로 기울었다는 걸 알아챘대. 지식은 재료 안이 아니라, 한 일을 두고 하는 생각 안에 있다고.']],
    ['sentence:3', [en('is a dangerous phrase'), '이제는 안대, 손으로 하기는 위험한 말이라고.', '그럼 빠진 게 뭐래? // 다음 문장이 말해요.']],
    ['sentence:4', [en('part of the instructional experience'), '빠진 재료는 머리로 하는 부분, 생각하기래.', '끝에서도 배움은 경험의 의미를 잡는 데서 온다고 못박아요.', '빠졌던 생각하기를 과학 수업에 켜라, 일 번이에요.']],
  ],
  trAsk: ['손으로 하기를 위험한 말이라고 판정하는 문장을 짚어 보세요', [3]],
  lures: {
    2: [
      0,
      ['「활동 중심 학습 도입, 지문 앞부분에 있잖아.」 이 번은 사실 하나에 기댔죠.', en('were the answer'), '그 도입을 곧이어 어떻게 판정해? // 추가 너무 멀리 갔다고.'],
      ['도입 사실은 배경이지 필자의 판정이 아니에요.', '앞쪽 사실 조각을 제목으로 올린 부분 사실이에요.'],
      ['도입은 배경일 뿐 필자는 과잉이라 판정했으니, 부분 사실이에요.'],
    ],
    3: [
      8,
      ['삼 번은 science class 가 정답처럼 들어 있어서 소재가 맞아 보였어요.', en('the sense-making of students'), '학생이 무엇을 좋아하는지 재는 문장이 있어? // 없어요, 경험의 의미 잡기뿐.'],
      ['선호나 흥미는 지문이 다루지 않아요.', '소재 낱말만 맞춘 무관 선지예요.'],
      ['학생 선호는 지문에 없는 화제, 소재만 맞춘 무관 선지예요.'],
    ],
    4: [
      6,
      ['「음식 싸움, 재밌는데 배우는 건 없네. 재미와 배움은 따로!」 사 번은 이렇게 갔죠.', en('a food fight'), '이 장면은 무엇의 반례야? // 손으로 하는 활동이 곧 배움은 아니라는 것.'],
      ['즐거움과 배움을 떼라는 주장은 지문에 없어요.', '익숙한 재미 대 배움 구도를 넣은 지문 밖 상식이에요.'],
      ['재미와 배움을 떼라는 건 우리 통념, 지문 밖 상식이에요.'],
    ],
    5: [
      3,
      ['오 번 속말은 「가장 많이 나온 낱말이니 제목도 이걸로.」였죠.', en('is a dangerous phrase'), '필자는 그 낱말을 뭐라고 불렀어? // 위험한 말.'],
      ['창의성이라는 말도 지문에 없고, 손으로 하기 단독을 배움의 원천으로 인정하지도 않아요.', '필자 판정을 거꾸로 세운 반대 진술이에요.'],
      ['위험한 말이라 한 것을 창의성의 원천으로 뒤집은 반대 진술이에요.'],
    ],
  },
})

// ── 2020#43 X-ORDER ───────────────────────────────────────────────
items['2020#43'] = item('2020#43', {
  note: {
    evidence: [7, 6, 19, 29, 10],
    accept_evidence: [6, 19, 29, 10],
    acceptWhy: { 6: '정차 판단', 19: '정차 실행', 29: '계속 관찰', 10: '개별 시도가 무리로 번짐 — 분석 reasoning 이 든 이음매' },
    lureSpots: { 1: [7], 2: [10], 4: [29], 5: [6] },
    lureHow: {
      1: 'Then 으로 시작하는 성공 장면 (B)를 연어가 처음 보이기도 전인 (A) 바로 뒤로 당겼다',
      2: 'salmon · falls 낱말 겹침으로 (C) 뒤에 (B)를 붙여, 개별 도전 장면 (D)를 건너뛰게 했다',
      4: '계속 지켜보는 (D)를 (A) 바로 뒤에 두어, 처음 보는 장면보다 앞서게 했다',
      5: '(B)가 끝이라는 것만 맞추고, 정차 판단 뒤에 정차 실행 (C)가 아닌 (D)를 붙였다',
    },
    pairs: {
      answer: [
        { from: 'this would be a good place', to: '(C) 주차', k: '고리', hook: 'fwd' },
        { from: 'kept watching the salmon', to: '(C) 첫 관찰 뒤', k: '고리', hook: 'back' },
        { from: 'small one turned a complete circle', to: '(D) 실패 뒤', k: '고리', hook: 'back' },
      ],
      lures: {
        1: [{ from: 'with a great push', to: '(A) 바로 뒤', k: '순서', kind: '처음 장면 건너뜀', keep: 'Then' }],
        2: [{ from: 'More salmon then followed and succeeded', to: '(C) 바로 뒤', k: '순서', kind: '낱말 겹침', keep: '연어' }],
        4: [{ from: 'While Marie and Nina kept watching', to: '(A) 바로 뒤', k: '순서', kind: '계속 앞섬', keep: '연어 관찰' }],
        5: [{ from: 'this would be a good place', to: '(D) 앞', k: '순서', kind: '생각 · 실행 끊김', keep: '(B) 끝' }],
      },
    },
    typeScene: {
      kind: 'chain',
      links: [
        { from: '(A)', to: '(C)', by: '사건', tail: 'a good place for (a) them to stop', head: 'Marie pulled over' },
        { from: '(C)', to: '(D)', by: '때', tail: 'they saw salmon', head: 'kept watching the salmon' },
        { from: '(D)', to: '(B)', by: '사건', tail: 'in vain', head: 'made it over the falls' },
      ],
    },
  },
  case_line: { cue: 'kept watching 은 (C)의 첫 관찰을 받고, small one 의 성공은 (D)의 in vain 뒤에 선다', evidence: [29, 7], quotes: ['kept watching'] },
  open: [
    [
      '여러분, 연어가 세 단락에 다 나오면 「연어 나오는 데끼리 붙이면 되겠다.」 싶죠.',
      '근데 같은 물고기가 나온다고 이어지는 건 아니에요.',
      '그 장면이 일어나려면 앞에 무슨 일이 있어야 하는지가 줄을 세워요. 벨트를 잃은 Nina 와 친구 Marie 의 드라이브 이야기예요.',
    ],
    [
      '차를 세우고, 폭포로 내려가고, 연어를 보고, 연어가 뛰고. 이 일들이 앞뒤로 무엇을 요구하는지 봐요.',
      '처음 보는 것과 계속 보는 것도 갈라 읽어요.',
    ],
  ],
  openAsk: { prompt: '연어를 계속 지켜보는 장면 앞에는 무엇이 있어야 할까요?', options: ['연어를 처음 보는 장면', '연어가 폭포를 넘는 장면'], accept: 0 },
  tr: [
    ['sentence:6', ['(A) 끝에서 Marie 가 표지판을 보고 생각해요.', en('this would be a good place'), '여기서 멈추면 좋겠다. 그 생각이 실행되는 곳은? // (C)의 주차장으로 들어가는 장면.']],
    ['sentence:28', ['(C)에서 폭포로 내려가 물속 연어를 처음 봐요.', en('they saw salmon slowly moving')]],
    ['sentence:29', [en('kept watching the salmon'), '계속 지켜봤대. 계속이라면 이미 보고 있었다는 거죠. 그래서 (C) 다음 (D).', '(D)에서 큰 연어가 뛰는데 결과는? // 헛수고.']],
    ['sentence:7', [en('small one turned a complete circle'), '그다음 작은 연어가 한 바퀴 돌아 폭포를 넘어요. 헛수고 뒤에 오는 성공이죠.', '뒤이어 더 많은 연어가 따라 성공해요. (C), (D), (B), 삼 번이에요.']],
  ],
  trAsk: ['작은 연어가 마침내 폭포를 넘는 문장을 짚어 보세요', [7]],
  lures: {
    1: [
      7,
      ['「Then 으로 시작하니 (A) 바로 뒤겠네.」 일 번은 연결어 하나로 (B)를 당겼어요.', en('with a great push'), '작은 연어라는 말은 이미 연어를 보고 있어야 쓸 수 있죠. 연어는 어디서 처음 나와? // (C)의 물속 장면.'],
      ['(A)에선 아직 차도 안 세웠어요.', '처음 나올 장면을 건너뛴 첫 등장 위반이에요.'],
      ['연어가 처음 보이는 (C)보다 (B)를 앞세운 첫 등장 위반이에요.'],
    ],
    2: [
      10,
      ['이 번 속말은 「(C) 끝에 연어, (B)에 연어가 폭포 넘기. 딱 붙네.」였죠.', en('More salmon then followed and succeeded'), '더 많은 연어가 따랐다면, 앞에 무엇이 있었어야 해? // 여러 번의 개별 도전.'],
      ['그 도전들, 큰 연어의 헛수고와 뒤이은 도약은 (D)에만 있어요.', '겹치는 낱말로 붙인 어휘 반복 유인이에요.'],
      ['연어 낱말이 겹친다고 붙인 어휘 반복 유인, 개별 도전은 (D)에 있어요.'],
    ],
    4: [
      29,
      ['「연어를 지켜보는 풍경이니 차 안 장면 다음 묘사로 딱이야.」 사 번은 (D)를 앞에 뒀어요.', en('While Marie and Nina kept watching'), 'kept 는 무슨 뜻이야? // 이미 보던 걸 계속.'],
      ['처음 보는 장면과 차 세우는 장면은 (C)에 있어요.', '계속이라는 말이 받을 앞 장면을 끊은 지시어 선행사 절단이에요.'],
      ['kept watching 이 받을 첫 관찰 장면을 끊은 지시어 선행사 절단이에요.'],
    ],
    5: [
      6,
      ['오 번은 (B)가 끝이라는 건 맞혀서, 앞의 (D), (C)를 그냥 받아들였죠.', en('this would be a good place'), '여기 멈추면 좋겠다는 생각의 귀결은 어디 있어? // (C)의 주차장.'],
      ['(D)를 사이에 넣으면 차를 세우기도 전에 폭포 연어를 보게 돼요.', '생각과 실행을 떼어 놓은 조건-귀결 절단이에요.'],
      ['멈추자는 생각과 주차를 떼어 놓은 조건-귀결 절단이에요.'],
    ],
  },
})

// ── 2020#44 X-REFER ───────────────────────────────────────────────
items['2020#44'] = item('2020#44', {
  note: {
    evidence: [11, 10],
    support: [12],
    lureSpots: { 1: [6], 3: [18], 4: [23], 5: [31] },
    lureHow: {
      1: '바로 앞 표지판 · 폭포 같은 가까운 명사에 them 을 붙여 보게 했다',
      3: '앞이 Marie 의 대사라 분사구문의 주어를 Marie 한 사람이나 물고기로 좁히게 했다',
      4: '인쇄 순서대로 (B)의 연어 장면 뒤에 (C)를 읽게 해 They 를 물고기로 잇게 했다',
      5: '바로 앞 문장의 주어인 연어를 They 로 이어받게 했다',
    },
    pairs: {
      answer: [
        { from: 'She felt ashamed', to: '(b) them = 연어 떼', k: '지칭' },
        { from: 'More salmon then followed and succeeded', to: '복수 화제 연어', k: '근거' },
      ],
      lures: {
        1: [{ from: 'a good place for', to: '(a) = 두 사람', k: '지칭', kind: '가까운 명사', keep: 'them' }],
        3: [{ from: 'Walking up the path and back', to: '(c) = 두 사람', k: '지칭', kind: '분사구문 주어', keep: 'they' }],
        4: [{ from: 'They found the falls spilling out', to: '(d) = 두 사람', k: '지칭', kind: '단락 순서', keep: 'They' }],
        5: [{ from: 'watching the fish struggling', to: '(e) = 두 사람', k: '지칭', kind: '주어 이어받기', keep: 'They' }],
      },
    },
  },
  case_line: { cue: 'She 한 사람이 부끄러워하며 본 them 은 More salmon, 곧 포기하지 않는 연어 떼다', evidence: [10, 11], quotes: ['More salmon'] },
  open: [
    [
      '여러분, 밑줄 대명사 다섯이 다 복수형이면 「다 Marie 랑 Nina 겠지.」 하고 사람만 후보로 놓기 쉬워요.',
      '근데 이 이야기엔 복수가 두 벌이에요. 두 사람, 그리고 물속 연어 떼.',
      '그러니 대명사마다 그 동사를 할 수 있는 주인이 누군지 물어요.',
    ],
    [
      '멈추고, 듣고, 발견하고, 서서 지켜보는 건 누가 할 수 있는 일이죠?',
      '보는 쪽과 보이는 쪽이 한 문장에 같이 있을 땐 둘을 갈라 읽어요.',
    ],
  ],
  openAsk: { prompt: '이 글에서 복수 대명사의 후보가 될 수 있는 것은?', options: ['두 사람과 연어 떼 모두', '두 사람뿐'], accept: 0 },
  tr: [
    ['sentence:10', ['(B) 장면이에요. 작은 연어가 폭포를 넘자 Nina 가 감탄하며 외쳐요.', en('More salmon then followed and succeeded'), '더 많은 연어가 따라 성공했대. 지금 화제는 누구야? // 연어 떼.']],
    ['sentence:11', ['그다음 문장 주어는 She, Nina 한 사람이에요.', en('She felt ashamed'), '부끄러워하며 바라본 them 이 Nina 자신을 담을 수 있어? // 그럼 herself 를 썼겠죠.', '그러니 them 은 포기하지 않는 연어들이에요. 곧바로 포기는 없다는 다짐이 나오죠.']],
    ['answer', ['나머지 넷은 멈추고, 듣고, 발견하고, 말없이 서 있는 두 사람이에요. 가리키는 대상이 다른 하나는 이 번이에요.']],
  ],
  trAsk: ['Nina 가 부끄러워하며 무언가를 바라보는 문장을 짚어 보세요', [11]],
  lures: {
    1: [
      6,
      ['「바로 앞에 표지판, 폭포. 그걸 가리키나?」 일 번은 가까운 명사부터 붙였죠.', en('a good place for'), '멈출 수 있는 건 누구야? // 차를 몰던 사람들.'],
      ['다음 장면에서 Marie 가 실제로 차를 주차장에 세워요.', '가까운 명사에 끌리는 최근접 명사 이끌림이에요.'],
      ['멈출 수 있는 건 차를 탄 두 사람, 최근접 명사 이끌림을 피해요.'],
    ],
    3: [
      18,
      ['삼 번 속말은 「앞이 Marie 대사니까 걷는 건 Marie 혼자?」였어요.', en('Walking up the path and back'), '같은 문장 뒤에서 들리는 대상은 뭐야? // 물속 물고기.'],
      ['물고기는 듣는 쪽이 아니라 들리는 쪽이에요. 차로 돌아가는 건 함께 온 두 사람.', '분사구문의 주어를 놓치게 한 분사구문 주어 절단이에요.'],
      ['차로 돌아가며 물소리를 듣는 건 두 사람, 분사구문 주어 절단에 조심해요.'],
    ],
    4: [
      23,
      ['사 번은 (B)의 연어 장면을 먼저 읽고 와서 「They 도 물고기겠지.」 했어요.', en('They found the falls spilling out'), '이 단락은 주어를 누구로 세우며 시작했어? // Marie 와 Nina.'],
      ['바로 뒤에 그들 말고는 아무도 없었다고 다시 못박죠.', '인쇄 순서대로 이어 읽게 한 단락 순서 오판이에요.'],
      ['(C)는 사건상 (B)보다 앞이라, 단락 순서 오판을 하면 They 를 물고기로 읽어요.'],
    ],
    5: [
      31,
      ['「앞 문장 주어가 연어니까 They 도 연어 떼.」 오 번은 주어를 이어받았죠.', en('watching the fish struggling'), '서서 지켜보는 쪽과 몸부림치는 쪽, 같은 쪽이야? // 다르죠. 지켜보는 건 두 사람.'],
      ['한 문장 안에서 보는 쪽과 보이는 쪽이 갈려요.', '바로 앞 주어로 넘겨짚게 한 주어 교대 이끌림이에요.'],
      ['보는 쪽과 몸부림치는 쪽이 갈리니, 주어 교대 이끌림을 피해 두 사람으로 읽어요.'],
    ],
  },
})

// ── 2020#45 X-FACT ────────────────────────────────────────────────
items['2020#45'] = item('2020#45', {
  note: {
    evidence: [12, 13],
    support: [3],
    lureSpots: { 1: [1], 2: [4], 4: [24], 5: [34] },
    lureHow: {
      1: '한 문장 안의 운전한 사람과 말 없던 사람을 맞바꿔 기억하게 했다',
      2: '동격 her 가 누구인지 흐려 관계를 확정하지 못하게 했다',
      4: '근거가 인쇄상 셋째 자리 (C)에 있어, (B)에서 폭포 장면이 끝났다고 보면 못 찾게 했다',
      5: '유심히 바라보다를 fixing her eyes on 으로 바꿔 써, 낱말이 안 겹쳐 근거가 없어 보이게 했다',
    },
    pairs: {
      answer: [
        { from: 'not in my vocabulary', to: '그만두겠다고 말했다(정반대)', k: '발화 내용' },
        { from: 'thinking of retiring from boxing', to: '차 안의 생각', k: '때 · 장소' },
      ],
      lures: {
        1: [{ from: 'she remained silent for hours', to: '말이 없었다', k: '주체', kind: '참', keep: 'Marie 운전' }],
        2: [{ from: 'her long-time friend and trainer', to: '오랜 친구이자 트레이너', k: '관계', kind: '참', keep: 'her = Nina' }],
        4: [{ from: 'No one was there except them', to: 'Marie와 Nina뿐', k: '장소', kind: '참', keep: '폭포' }],
        5: [{ from: 'fixing her eyes on', to: '유심히 바라보았다', k: '행동', kind: '참', keep: '연어' }],
      },
    },
  },
  case_line: { cue: '은퇴는 차 안에서 한 생각일 뿐이고, 폭포에서 한 말은 not in my vocabulary 다', evidence: [12], quotes: ['not in my vocabulary'] },
  open: [
    [
      '여러분, 내용 불일치 문항에서 지문에 있던 생각이 선지에 보이면 「이거 나왔어.」 하고 일치로 넘기기 쉬워요.',
      '근데 그 생각이 어느 장면에, 누구 머릿속에 있었는지까지 맞대야 해요.',
      '이 이야기는 단락이 섞여 있어서 차 안 장면과 폭포 장면이 서로 떨어져 있어요.',
    ],
    [
      '선지마다 누가, 어디서, 무엇을 했는지 성분을 나눠 해당 장면에 대 봐요.',
      '생각한 것과 입 밖으로 낸 것도 따로 갈라 둬요.',
    ],
  ],
  openAsk: { prompt: '선지가 인물이 한 말을 다룰 때 지문에서 무엇을 찾아야 할까요?', options: ['그 장면에서 실제로 입 밖에 낸 말', '그 인물이 한때 품은 생각'], accept: 0 },
  tr: [
    ['sentence:3', ['차 안 장면이에요. 벨트를 잃은 Nina 가 은퇴를 생각하고 있었대.', en('thinking of retiring from boxing'), '이건 생각이에요, 입 밖에 낸 말이 아니고. 장소는 차 안.']],
    ['sentence:12', ['폭포에서 연어를 본 뒤 Nina 가 Marie 에게 돌아서서 말해요.', en('not in my vocabulary'), '포기는 내 사전에 없대.']],
    ['sentence:13', [en('get my championship belt back'), '벨트를 되찾겠대. 폭포에서 한 말이 그만두겠다였어? // 아니요, 정반대예요.', '사람, 상대, 장소는 같고 말한 내용만 뒤집힌 삼 번이 어긋난 선지예요.']],
  ],
  trAsk: ['폭포에서 Nina 가 Marie 에게 다짐하는 문장을 짚어 보세요', [12, 13]],
  lures: {
    1: [
      1,
      ['「운전한 건 Nina, 말 없던 건 Marie 였나?」 일 번에서 헷갈린 친구들은 둘을 바꿔 기억했죠.', en('she remained silent for hours'), 'while 절 주어는 누구야? // Marie, 운전한 사람.'],
      ['주절의 she 는 Nina, 말이 없던 쪽이에요. 선지와 그대로 맞으니 답이 아니에요.', '운전자와 말 없는 사람을 바꿔 끼우는 주체 역전만 조심하면 돼요.'],
      ['운전은 Marie, 침묵은 Nina. 주체 역전 없이 지문 그대로예요.'],
    ],
    2: [
      4,
      ['이 번은 her 가 누군지 흐려져서 「Marie 가 자기 친구?」 하고 보류했죠.', en('her long-time friend and trainer'), '이 her 는 누구야? // 앞에서 아파하던 Nina.'],
      ['Marie 가 Nina 의 오랜 친구이자 트레이너라는 동격이에요. 참이라 답이 아니죠.', 'her 를 놓치게 하는 대명사 지시 혼동이에요.'],
      ['her 는 Nina, Marie 는 그의 친구이자 트레이너. 대명사 지시 혼동만 피하면 참이에요.'],
    ],
    4: [
      24,
      ['사 번 속말은 「폭포 장면은 (B)에서 끝났는데, 다른 사람이 있었나?」였죠.', en('No one was there except them'), '이 문장은 어느 단락이야? // (C), 사건으로는 (B)보다 앞.'],
      ['그들 둘뿐이었다고 명시해요. 참이니 답이 아니에요.', '인쇄 순서에 끌려 근거 단락을 못 찾게 하는 단락 순서 교란이에요.'],
      ['근거는 (C)의 그들 말고 아무도 없었다는 문장, 단락 순서 교란에 속지 않으면 참이에요.'],
    ],
    5: [
      34,
      ['「유심히 봤다는 말은 없는데?」 오 번은 낱말이 그대로 안 겹쳐서 의심했죠.', en('fixing her eyes on'), '그 뒤 their 는 누구의 도전이야? // 앞의 Watching the salmon, 연어들의 도전.'],
      ['눈을 고정했다가 유심히 바라보다를 받아요. 참이라 답이 아니죠.', '바꿔 쓴 표현을 근거 없음으로 착각하게 한 어휘 함정이에요.'],
      ['fixing her eyes on 이 유심히 바라보다를 받으니, 어휘 함정을 넘으면 참이에요.'],
    ],
  },
})

module.exports = items
