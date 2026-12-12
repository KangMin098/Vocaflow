// scripts/csat/bundle-drain/M2306/gen-c.cjs — M2306 #32~#38 item-v1 작성본(원천: input.json · 최신 발행 분석)
const { en, open, transform, lure } = require('./lib.cjs')
const items = {}

// ── #32 R-BLANK ─────────────────────────────────────────────────
items['M2306#32'] = {
  note: {
    gate: {
      stack: '형식주의 독자는 시대 · 작가 생애 · 문체를 보지 않고, 작품을 그 자체로 완결된 것으로 본다',
      frame: 'achieves an understanding of it by',
      flips: false,
      note: '빈칸은 작품을 이해하는 방법 — 바로 뒤 Instead of 문장이 그 방법을 풀어 준다',
      answer: { piece: '작품 안만 들여다보기', through: '작품 안을 보고 바깥은 보지 않아 이해한다', agree: true },
      lures: {
        1: { piece: '안팎 둘 다', through: '작품 안팎에 모두 서서 이해한다', agree: false },
        2: { piece: '작품과 세상의 중간', through: '작품과 세상 사이 절충점을 찾아 이해한다', agree: false },
        3: { piece: '역사적 현실 찾기', through: '작품 속 역사적 현실을 찾아 이해한다', agree: false, vocab: true },
        5: { piece: '인물의 문화적 의미', through: '인물의 문화적 관련성을 탐구해 이해한다', agree: false },
      },
    },
    roles: ['claim', 'blank', 'support', 'example'],
    evidence: [2],
    support: [3],
    lureSpots: { 1: [0], 2: [3], 3: [2], 5: [3] },
    lureHow: {
      1: '요소를 하나씩 살핀다는 말을 작품 안팎을 오간다는 그림으로 넓혔다',
      2: '실제 인물과의 대응을 흥미롭다고 한 양보를 절충으로 바꿨다',
      3: '바깥 정보로 밀어낸 역사와 작품 안을 한 선지에 붙였다',
      5: '덜 중요하다고 판정한 인물 대응에 지문에 없는 문화 축을 얹었다',
    },
    pairs: {
      answer: [
        { from: 'a self-contained entity', to: 'looking inside it', k: '근거' },
        { from: 'Instead of examining historical periods', to: 'not outside it', k: '근거' },
        { from: 'achieves an understanding of it by', to: '작품 안을 보는 방법', k: '빈칸 틀', lid: 'by' },
      ],
      lures: {
        1: [{ from: 'examines all the elements', to: 'both inside and outside', k: '범위', kind: '범위 넓힘', keep: '작품' }],
        2: [{ from: 'may be interesting', to: 'a middle ground', k: '방향', kind: '양보를 절충으로', keep: '세상' }],
        3: [{ from: 'historical periods', to: 'historical realities within it', k: '편', kind: '반대 편 낱말 섞음', keep: 'within' }],
        5: [{ from: 'less relevant', to: 'cultural relevance', k: '평가', kind: '낱말 끌림', keep: 'characters' }],
      },
    },
  },
  case_line: { cue: '형식주의 독자는 바깥 사정을 보지 않고 작품을 a self-contained entity 로 보고 다가간다', evidence: [2], quotes: ['a self-contained entity'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「작품을 제대로 알려면 시대도 작가도 알아야지」 이렇게 넣으면 틀려요.', '이 글의 비평가는 생각이 정반대거든.', '어떤 비평가야? // 형식주의자야. 무엇을 존중해? // 작품의 독립성. 그럼 무엇을 안 봐? // 빈칸 뒤에 나와.'],
      ['빈칸 문제는 지문에 이미 있는 말을 찾아 넣어요.', '빈칸 바로 뒤 Instead of 문장을 들고, 이 독자가 하지 않는 일과 하는 일을 갈라 봐요.'],
      ['빈칸에 맞는 말을 찾을 곳은?', ['빈칸 뒤 Instead of 문장', '작가 Joyce 의 생애']],
    ),
    transform: transform(
      'R-BLANK',
      [
        [2, ['빈칸 뒤를 봐요. 하지 않는 일부터. 시대, 작가 생애, 문체를 살피는 대신이래.', '그럼 어떻게 다가가? //', en('a self-contained entity'), '그 자체로 완결된 것이라 여긴대.', '어디를 봐? // 작품 안.']],
        [3, ['예가 그걸 받쳐요. Joyce 가 실제로 알던 사람과의 대응은 흥미롭대. 근데? //', en('less relevant'), '덜 중요하대.', '중요한 건? // 작품 안에 든 정보.', '빈칸은 지문에 이미 있는 말을 다시 말한 자리.']],
        ['answer', ['빈칸 자리에 대 봐요. 작품 안을 보고, 바깥이나 너머는 보지 않음으로써 이해한다.', '안과 바깥, 그 선이 딱 맞아.']],
      ],
      ['이 독자가 작품을 어떻게 여기는지 말하는 문장을 짚어 보세요', [2]],
    ),
    lures: {
      1: lure(1, 0,
        ['「요소를 하나하나 보고 어떻게 모이는지도 본대, 안팎 다 보는 거지」 일 번 고른 친구들, 이랬죠.', '그 요소는 어디에 있는 요소예요? // 작품 안이에요.'],
        ['출제자가 뭘 노렸어? // 꼼꼼히 본다는 말을 안팎을 다 본다로 넓혀 읽게 한 거예요.', '뒤 문장은 Instead of 로 바깥을 아예 뺐어요 — 범위 과대예요.'],
        ['바깥은 Instead of 로 빠졌으니 안팎 둘 다는 범위 과대예요.']),
      2: lure(2, 3,
        ['「실제 인물과 대응이 흥미롭대, 중간 지점이네」 이 번 고른 친구들, 이랬죠.', en('may be interesting'), '흥미로울 수는 있대요. 그다음 말은요? // but, 덜 중요하대요.'],
        ['인정은 양보일 뿐, 중간에 서라는 말이 아니에요.', '바깥보다 안을 앞세운 결론을 거꾸로 돌린 반대 진술이에요.'],
        ['흥미롭다는 건 양보일 뿐 but 뒤가 결론이니, 절충은 반대 진술이에요.']),
      3: lure(3, 2,
        ['「역사적, 그리고 그 안에서… 둘 다 지문에 있네」 삼 번 고른 친구들, 이랬죠.', en('historical periods'), '이 말은 어디에 놓였어요? // Instead of 뒤, 안 보는 쪽이에요.'],
        ['안 보겠다는 역사를 작품 안에서 찾으라니, 바깥 정보를 다시 끌어들인 거예요.', '반대편 낱말을 한데 붙인 어휘 함정이에요.'],
        ['역사는 안 보는 쪽 낱말이라, 작품 안과 붙인 건 어휘 함정이에요.']),
      5: lure(5, 3,
        ['「인물이랑 relevant, 지문 낱말 그대로네」 오 번 고른 친구들, 이랬죠.', en('less relevant'), '인물 대응은 덜 중요하다고 판정된 쪽이에요.'],
        ['게다가 문화라는 축은 지문 어디에도 없어요. 작가 생애처럼 바깥 정보와 같은 편이죠.', '낱말 둘만 맞춘 부분 사실이에요.'],
        ['인물 대응은 덜 중요하다고 했고 문화 축은 없으니, 부분 사실이에요.']),
    },
  },
}

// ── #33 R-BLANK ─────────────────────────────────────────────────
items['M2306#33'] = {
  note: {
    gate: {
      stack: '선도 사용자의 시제품은 이미 있고, 기업에는 늦게 엉뚱한 길로 들어온다',
      frame: 'find and commercialize an innovation that',
      flips: false,
      note: 'rather than 뒤 — 기업이 하지 않는 일, 곧 이미 만들어진 혁신을 찾아 파는 일',
      answer: { piece: '선도 사용자가 이미 만든', through: '선도 사용자가 이미 만든 혁신을 찾아 상품화한다', agree: true },
      lures: {
        1: { piece: '선도 사용자가 못 본', through: '선도 사용자가 간과한 혁신을 찾는다', agree: false },
        3: { piece: '시장에서 마주친', through: '선도 사용자가 시장에서 마주친 혁신을 찾는다', agree: false, vocab: true },
        4: { piece: '다른 회사가 쓰는', through: '다른 회사들이 자주 쓰는 혁신을 찾는다', agree: false },
        5: { piece: '양쪽이 아낀', through: '사용자와 기업이 모두 가치 있게 본 혁신을 찾는다', agree: false },
      },
    },
    roles: ['claim', 'blank', 'support', 'evidence', 'evidence'],
    evidence: [3],
    support: [4],
    lureSpots: { 1: [3], 3: [3], 4: [4], 5: [4] },
    lureHow: {
      1: '기각하는 쪽인 제조사와 기각당하는 선도 사용자를 맞바꿔 그들이 간과한다고 했다',
      3: '제조사가 시제품을 마주친다는 encountered 를 선도 사용자가 시장에서 마주친다로 옮겼다',
      4: '제조사 대 선도 사용자의 대립을 기업 대 기업으로 바꿨다',
      5: '뒤늦게 엉뚱한 길로 들어온다는 혁신을 양쪽이 모두 아꼈다고 넓혔다',
    },
    pairs: {
      answer: [
        { from: 'prototype solutions of lead users', to: 'lead users have already developed', k: '근거' },
        { from: 'arrive with a lag', to: '이미 만든 것이 늦게 들어옴', k: '뒷받침' },
        { from: 'rather than to sometimes find', to: '기업이 하지 않는 쪽', k: '빈칸 틀', lid: 'rather than' },
      ],
      lures: {
        1: [{ from: 'are typically rejected', to: 'tended to overlook', k: '주체', kind: '기각 주체 바뀜', keep: 'lead users' }],
        3: [{ from: 'if encountered at all', to: 'encountered in the market', k: '주체', kind: '낱말 끌림', keep: 'encountered' }],
        4: [{ from: 'for many firms', to: 'other firms', k: '주체', kind: '대립 축 바뀜', keep: 'firms' }],
        5: [{ from: 'by an unusual and unsystematic route', to: 'both users and firms have valued', k: '평가', kind: '없는 인정', keep: '들어옴' }],
      },
    },
  },
  case_line: { cue: '선도 사용자에게는 이미 prototype solutions 가 있는데, 제조사는 그것을 쓸모없는 예외로 버린다', evidence: [3], quotes: ['prototype solutions'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「제조사는 필요를 찾아 채우는 게 일이지」 이 생각에 기대면 틀려요.', '빈칸은 그 rather than 반대편에 있거든.', '제조사는 무엇을 한대? // 필요를 찾아 채워. 그럼 무엇을 안 해? // 그게 빈칸. 누가 또 나와? // 앞선 사용자들, 끝까지 봐.'],
      ['이 빈칸은 대립의 한쪽 칸이에요.', '빈칸 앞 rather than 이 대립을 세웠어요. 기업이 하는 일과 하지 않는 일을 칸으로 나눠요.'],
      ['빈칸이 놓인 쪽은 어디일까요?', ['기업이 하지 않는 일', '기업이 늘 하는 일']],
    ),
    transform: transform(
      'R-BLANK',
      [
        [3, ['선도 사용자 이야기가 나와요. 그들에게 뭐가 있대? //', en('prototype solutions'), '시제품, 이미 만든 해결책이야.', '제조사는 그걸 어떻게 해? // 쓸모없는 예외라고 버려.']],
        [4, ['그런데 그 혁신이 기업 제품에 들어오긴 한대. 어떻게? //', en('arrive with a lag'), '늦게, 엉뚱한 길로.', '실제로 큰 혁신의 출처였대.', '빈칸은 지문에 이미 있는 말을 다시 말한 자리.']],
        ['answer', ['빈칸에 직접 넣으면? // 선도 사용자가 이미 개발해 둔 혁신을 찾아 상품화하기.', '기업이 안 하는 바로 그 일이야.']],
      ],
      ['선도 사용자에게 이미 있는 것을 말하는 문장을 짚어 보세요', [3]],
    ),
    lures: {
      1: lure(1, 3,
        ['「rejected 가 있잖아, 간과했다는 거네」 일 번 고른 친구들, 이랬죠.', en('are typically rejected'), '버리는 건 누구고 버려지는 건 누구예요? // 제조사가 버리고, 선도 사용자 것이 버려져요.'],
        ['출제자가 뭘 노렸어? // 부정 동사의 분위기만 옮기고 주어를 바꿔 놓은 거예요.', '선도 사용자는 큰 혁신의 출처였대요. 간과한 쪽이 아니에요 — 반대 진술이에요.'],
        ['버린 쪽은 제조사고 선도 사용자는 혁신의 출처라, 반대 진술이에요.']),
      3: lure(3, 3,
        ['「encountered 가 지문에 그대로 있어」 삼 번 고른 친구들, 이랬죠.', en('if encountered at all'), '마주치는 사람은 누구예요? // 제조사예요.'],
        ['선지처럼 읽으면 빈칸이 필요를 찾아 채우는 일과 같아져요. 대립이 사라지죠.', '같은 낱말에 끌린 어휘 함정이에요.'],
        ['마주치는 쪽은 제조사라서, 낱말만 같은 어휘 함정이에요.']),
      4: lure(4, 4,
        ['「for many firms, 회사가 나오잖아」 사 번 고른 친구들, 이랬죠.', en('for many firms'), '여기서 회사는 혁신을 받는 쪽이에요.'],
        ['이 글의 대립은 제조사 대 선도 사용자예요. 다른 회사가 무엇을 쓰는지는 한 줄도 없어요.', '대립의 주인공을 바꾼 주체 역전이에요.'],
        ['대립은 제조사와 선도 사용자 사이라, 다른 회사는 주체 역전이에요.']),
      5: lure(5, 4,
        ['「제품에 들어왔다니 양쪽이 다 인정한 거지」 오 번 고른 친구들, 이랬죠.', en('by an unusual and unsystematic route'), '어떻게 들어왔다고요? // 늦게, 엉뚱한 길로요.'],
        ['기업은 그 전에 쓸모없다고 버렸어요. 가치를 인정했다는 말은 없어요.', '들어왔다는 조각만 키운 부분 사실이에요.'],
        ['기업은 버렸다가 늦게 엉뚱한 길로 받았으니, 부분 사실이에요.']),
    },
  },
}

// ── #34 R-BLANK ─────────────────────────────────────────────────
items['M2306#34'] = {
  note: {
    gate: {
      stack: '음 몇 개와 단순한 리듬으로 작곡가가 아주 멀리 간다 — 동기를 계속 새롭게 쓴다',
      frame: 'The opening da-da-da-DUM',
      flips: false,
      note: '빈칸 주어는 네 음 동기 — throughout 네 악장에 걸쳐 어떻게 쓰이는지가 빈칸',
      answer: { piece: '여러 모습으로 나타남', through: '첫 동기가 네 악장 내내 아주 다양한 모습으로 나타난다', agree: true },
      lures: {
        1: { piece: '생각을 모순되게', through: '첫 동기가 작곡가의 생각을 모순되게 만든다', agree: false },
        3: { piece: '지식을 제공', through: '첫 동기가 음악 지식을 창의적으로 준다', agree: false },
        4: { piece: '조용히 머묾', through: '첫 동기가 구조 안에서 꽤 조용히 머문다', agree: false, vocab: true },
        5: { piece: '즐거움과 엮임', through: '첫 동기가 자기 즐거움과 깊이 엮인다', agree: false },
      },
    },
    roles: ['claim', 'example', 'example', 'blank', 'support', 'claim'],
    evidence: [2],
    support: [4],
    lureSpots: { 1: [1], 3: [5], 4: [1], 5: [5] },
    lureHow: {
      1: '복잡하다는 말을 모순으로 바꿔 일관된 구조라는 말과 거꾸로 놓았다',
      3: '창의성이라는 낱말만 빌려 동기가 지식을 준다는, 지문에 없는 축을 세웠다',
      4: '발전이 일어나는 틀인 structure 를 동기가 조용히 머무는 곳으로 바꿨다',
      5: '즐거움의 출처인 창의성 대신 동기 자체를 즐거움과 엮었다',
    },
    pairs: {
      answer: [
        { from: 'how much mileage', to: 'an incredible variety of ways', k: '근거' },
        { from: 'keeps finding fresh uses', to: '여러 모습으로 쓰임', k: '뒷받침' },
        { from: 'throughout not only the opening', to: 'appears — 네 악장에 걸쳐', k: '빈칸 틀', lid: 'throughout' },
      ],
      lures: {
        1: [{ from: 'within a coherent structure', to: 'contradictory', k: '방향', kind: '방향 뒤집힘', keep: '복잡함' }],
        3: [{ from: 'the inventiveness behind it', to: 'musical knowledge', k: '대상', kind: '없는 축', keep: '창의' }],
        4: [{ from: 'within a coherent structure', to: 'remains fairly calm', k: '뜻', kind: '낱말 끌림', keep: 'structure' }],
        5: [{ from: 'the enjoyment we get', to: 'associated with enjoyment', k: '주체', kind: '출처 바뀜', keep: 'enjoyment' }],
      },
    },
  },
  case_line: { cue: '베토벤은 음 몇 개와 리듬 하나로 how much mileage 를 얻는지 보여 주는 예라고 한다', evidence: [2], quotes: ['how much mileage'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「유명한 첫 음이니까 곡 내내 그대로 남아 있겠지」 이렇게 넣으면 틀려요.', '이 글의 열쇠는 발전이라는 말이거든.', '바흐는 무엇으로 곡을 써? // 몇 개 음으로. 베토벤은? // 음 몇 개와 리듬 하나. 그걸로 얼마나 가? // 직접 봐.'],
      ['빈칸에 들어갈 말은 이미 지문 곳곳에 다른 말로 있어요.', '빈칸 주어가 첫 네 음이에요. 앞뒤 문장이 그 네 음을 어떻게 쓴다고 하는지 모아 봐요.'],
      ['빈칸에 넣을 말의 실마리는?', ['동기를 쓰는 방식을 말한 문장들', '곡을 듣는 사람의 기분']],
    ),
    transform: transform(
      'R-BLANK',
      [
        [2, ['베토벤 5번 교향곡 문장이에요. 작곡가가 뭘 얻는대? //', en('how much mileage'), '음 몇 개로 얼마나 멀리 가는지.', '조금 갖고 많이 쓴다는 거야.']],
        [4, ['뒤에서 같은 말을 또 해요. 베토벤이 뭘 계속 찾아? //', en('keeps finding fresh uses'), '새로운 쓰임을 계속 찾아.', '빈칸 문장은 그 동기가 네 악장 내내 어떻다고 해? // 계속 새 모습으로 나와.', '빈칸은 지문에 이미 있는 말을 다시 말한 자리.']],
        ['answer', ['이제 빈칸에 꽂아 봐요. 첫 네 음이 네 악장 내내 놀랍도록 다양하게 나타난다.', '두 문장과 같은 뜻이야.']],
      ],
      ['작곡가가 몇 개 음으로 멀리 간다는 문장을 짚어 보세요', [2]],
    ),
    lures: {
      1: lure(1, 1,
        ['「복잡하대, 그럼 모순되는 거 아냐?」 일 번 고른 친구들, 이랬죠.', en('within a coherent structure'), '복잡해도 일관된 구조 안이래요.'],
        ['출제자가 뭘 노렸어? // 복잡하다를 모순으로 바꿔 읽게 한 거예요.', '뒤에서도 하나로 뭉친 큰 진술이라고 맺어요. 일관됨을 모순으로 뒤집은 반대 진술이에요.'],
        ['복잡함은 일관된 구조 안의 일이라, 모순은 반대 진술이에요.']),
      3: lure(3, 5,
        ['「창의성 얘기가 있으니 창의적으로 지식을 준다」 삼 번 고른 친구들, 이랬죠.', en('the inventiveness behind it'), '창의성은 즐거움이 어디서 오는지 말하는 자리에 있어요.'],
        ['네 음 동기가 지식을 준다는 말은 어디에도 없어요. 지문이 재는 건 쓰임의 다양함이에요.', '소재만 비슷한 무관한 선지예요.'],
        ['동기가 지식을 준다는 축은 지문에 없으니, 무관이에요.']),
      4: lure(4, 1,
        ['「within structure, 지문에서 본 말이네」 사 번 고른 친구들, 이랬죠.', en('within a coherent structure'), '여기서 구조는 발전이 일어나는 틀이에요. 그 안에서 동기가 쉴 새 없이 바뀌죠.'],
        ['빈칸 문장은 네 악장에 두루 퍼진다고 해요. 조용히 머문다와 부딪히죠.', '본 듯한 말에 끌린 어휘 함정이에요.'],
        ['구조는 발전이 일어나는 틀일 뿐이라, 조용히 머문다는 어휘 함정이에요.']),
      5: lure(5, 5,
        ['「즐거움 얘기가 끝에 그대로 있잖아」 오 번 고른 친구들, 이랬죠.', en('the enjoyment we get'), '즐거움이 어디서 온대요? // 뒤에 숨은 창의성이에요.', '음악적 생각을 인상 깊게 발전시킨 솜씨죠.'],
        ['동기 자체가 즐거움과 엮인다는 말은 없어요 — 출처를 바꾼 부분 사실이에요.'],
        ['즐거움의 출처는 창의성이지 동기 자체가 아니니, 부분 사실이에요.']),
    },
  },
}

// ── #35 R-IRRELEVANT ────────────────────────────────────────────
items['M2306#35'] = {
  note: {
    roles: ['topic', 'case', 'case', 'off', 'claim', 'claim'],
    evidence: [4],
    support: [0, 3],
    lureSpots: { 1: [1], 2: [2], 4: [4], 5: [5] },
    lureHow: {
      1: '상대가 이길 것 같을 때의 가정이라 층위가 달라 보이게 했지만, 도입의 rival 을 그대로 받는다',
      2: 'But 으로 앞을 뒤집어 논조가 거꾸로인 듯 보이게 했지만, 앞 가정과 짝을 이룬다',
      4: '두 가정을 하나로 접는 일반화라 되풀이처럼 보이게 했지만, 뒤 문장의 this 가 이 문장을 받는다',
      5: 'signals 라는 새 낱말로 화제가 바뀐 듯 보이게 했지만, this information gathering 이 앞을 받는다',
    },
    pairs: {
      answer: [
        { from: 'not have sufficient information', to: '정보 없이 결정하기 어렵다', k: '앞 고리', hook: 'back' },
        { from: 'collect information about the opponent', to: '상대 정보를 모아 결정', k: '뒤 고리', hook: 'fwd' },
        { from: 'maintain a very constant body weight', to: '몸무게 · 먹기 — 상대도 결정도 없음', k: '끊김' },
      ],
      lures: {
        1: [{ from: 'the rival is likely to win', to: '도입의 rival 을 받음', k: '고리', kind: '고리 이어짐', keep: 'rival' }],
        2: [{ from: 'But if the rival is weak', to: '앞 가정의 반대 짝', k: '고리', kind: '고리 이어짐', keep: 'But if' }],
        4: [{ from: 'a little extra time', to: 'straight away 를 뒤집어 받음', k: '고리', kind: '고리 이어짐', keep: 'information' }],
        5: [{ from: 'this information gathering', to: '앞 문장 정보 수집을 받음', k: '고리', kind: '고리 이어짐', keep: 'this' }],
      },
    },
  },
  case_line: { cue: '경쟁자를 칠지 피할지 정하려면 collect information about the opponent 해야 한다는 흐름이다', evidence: [4], quotes: ['collect information about the opponent'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「동물 이야기면 다 같은 글이지」 이렇게 소재로만 보면 틀려요.', '같은 동물이어도 할 이야기가 다르거든.', '동물이 무엇 앞에 서 있어? // 경쟁자야. 무엇을 정해야 해? // 싸울지 달아날지. 그런데 바로 정할 수 있어? // 첫 문장이 답해.'],
      ['무관한 문장 문제는 소재가 아니라 흐름으로 봐요.', '앞 문장이 남긴 말을 다음 문장이 받는지, 한 문장씩 고리를 걸어 봐요.'],
      ['문장을 하나 뺄 때 기준은?', ['빼도 앞뒤 고리가 이어지는지', '동물이라는 소재가 나오는지']],
    ),
    transform: transform(
      'R-IRRELEVANT',
      [
        [0, ['첫 문장이 축을 세워요. 정보가 모자라서 바로 결정을 못 한대.', '그다음은? // 상대가 셀 때, 약할 때. 두 가정이 짝으로 나와.']],
        [3, ['그런데 이 문장은 뭘 말해? //', en('maintain a very constant body weight'), '몸무게를 일정하게 지키고 제때 먹고 마신대.', '상대 얘기야? // 아니야. 결정 얘기야? // 그것도 아니지.']],
        [4, ['다음 문장은 다시 축으로 돌아와요.', en('collect information about the opponent'), '상대 정보를 모으면 이길 결정을 내린대.', '소재가 아니라 흐름으로 본다.']],
        ['answer', ['몸무게 문장을 빼고 읽어 봐요. 두 가정 뒤에 정보 수집이 바로 붙어.', '이 문장 하나만 흐름 밖이야.']],
      ],
      ['상대 정보를 모으는 이야기로 돌아오는 문장을 짚어 보세요', [4]],
    ),
    lures: {
      1: lure(1, 1,
        ['「if 니까 가정이네, 앞이랑 층위가 다른데?」 일 번 고른 친구들, 이랬죠.', en('the rival is likely to win'), '경쟁자 rival, 도입에서 그대로 받아 와요.'],
        ['이 문장이 없으면 다음 But if 가 맞설 앞 짝을 잃어요 — 고리가 걸린 문장이에요.', '조건과 귀결을 잘라 읽은 조건-귀결 절단이에요.'],
        ['도입의 rival 을 받고 다음 But if 의 짝이 되니, 조건-귀결 절단이에요.']),
      2: lure(2, 2,
        ['「But 으로 뒤집어서 덤비래, 논조가 반대잖아」 이 번 고른 친구들, 이랬죠.', '앞 가정은 포기하래요. 이 가정은요? // 약하면 덤비래요.'],
        ['출제자가 뭘 노렸어? // But 하나로 흐름이 틀어진 것처럼 보이게 한 거예요.', '둘이 짝을 이뤄야 정보를 모으면 이긴다는 말이 서요 — 연결사 방향 충돌이에요.'],
        ['포기와 감행, 두 가정이 짝이라 But 이 맞으니 연결사 방향 충돌이에요.']),
      4: lure(4, 4,
        ['「두 가정을 한데 묶은 말이니 빼도 되겠지」 사 번 고른 친구들, 이랬죠.', en('a little extra time'), '도입의 바로 결정 못 한다를 받아요. 정보가 없으면 시간을 조금 더 쓰라는 거죠.'],
        ['이 문장이 빠지면 뒤 문장의 this information gathering 이 받을 말이 없어요.', '일반화를 되풀이로 본 총론-각론 역전이에요.'],
        ['뒤 문장의 this 가 이 문장을 받으니 빼면 안 돼요, 총론-각론 역전이에요.']),
      5: lure(5, 5,
        ['「signals, 처음 보는 말이네, 딴 얘기구나」 오 번 고른 친구들, 이랬죠.', en('this information gathering'), 'this 가 붙어 있어요. 앞 무엇을 받아요? // 정보를 모으는 일이에요.', '평가 기능이라는 이름도 거기서 나와요.'],
        ['새 화제가 아니라 앞 기능에 이름을 붙인 거예요 — 지시어 선행사 절단이에요.'],
        ['this 가 앞 정보 수집을 받으니 흐름 안이에요, 지시어 선행사 절단이에요.']),
    },
  },
}

// ── #36 R-ORDER ─────────────────────────────────────────────────
items['M2306#36'] = {
  note: {
    roles: ['given', 'given', 'given', 'given', 'A', 'A', 'A', 'B', 'B', 'C', 'C'],
    evidence: [10],
    support: [7, 8],
    lureSpots: { 1: [4, 10], 2: [7, 10], 3: [7], 4: [4, 8] },
    lureHow: {
      1: '단세포 · 다세포 짝이 처음 나오기 전에 그 짝을 가정하는 단락을 앞세웠다',
      2: '예측을 말하는 단락을 맨 뒤로 보내 this prediction 이 받을 말보다 먼저 오게 했다',
      3: '주어진 글에 없는 예측을 this prediction 이 받게 첫 자리에 두었다',
      4: '반대가 나올 수 있다는 단락을 건너뛰어 If 절이 무엇을 풀어 쓰는지 비게 했다',
    },
    pairs: {
      answer: [
        { from: 'provides tests of the predictions', to: '화석 = 진화 증거 → 예측 시험', k: '주어진 글 → (C)', link: 'cue' },
        { from: 'the theory predicts that', to: 'supports this prediction', k: '(C) → (B)', link: 'cue' },
        { from: 'the opposite could be found', to: 'If multicelled organisms were', k: '(B) → (A)', link: 'cue' },
      ],
      lures: {
        1: [{ from: 'If multicelled organisms were', to: '주어진 글 바로 뒤', k: '첫 등장', kind: '짝 소개 전 가정', keep: '다세포' }],
        2: [{ from: 'supports this prediction', to: '예측보다 앞', k: '고리', kind: '되받음이 먼저', keep: 'prediction' }],
        3: [{ from: 'supports this prediction', to: '주어진 글 바로 뒤', k: '지시어', kind: '받을 말 없음', keep: 'fossil record' }],
        4: [{ from: 'the opposite could be found', to: '(B) 건너뜀', k: '고리', kind: '조건 풀이 빠짐', keep: '반증' }],
      },
    },
  },
  case_line: { cue: '진화를 보여 준다는 데서 나아가 the theory predicts 로 예측이 처음 나와야 그 예측을 받는 단락이 선다', evidence: [10], quotes: ['the theory predicts'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「The fossil record 로 시작하는 단락이 주어진 글에 바로 붙겠지」 이렇게 이으면 틀려요.', '첫 낱말이 같아도 지시어가 받을 말이 있어야 하거든.', '주어진 글은 무엇을 말해? // 화석이 변화를 보여 준대. 예측 얘기도 있어? // 아직 없어. 그럼 예측은 어디서 처음 나와? // 단락을 직접 봐.'],
      ['단락마다 자기 앞에 와야 할 말을 품고 있어요.', 'this 나 the 가 붙은 말이 보이면 그 말이 처음 소개된 단락을 찾아 앞에 세워요.'],
      ['단락 순서를 정하는 열쇠는?', ['지시어가 받을 말이 처음 나온 곳', '첫 낱말이 주어진 글과 같은지']],
    ),
    transform: transform(
      'R-ORDER',
      [
        [9, ['주어진 글은 화석이 진화의 증거래요. 이걸 받는 단락은? // Apart from 으로 시작하는 단락.', '진화를 보여 주는 것 말고도 예측을 시험한대.']],
        [10, ['그 단락 끝에서 예측이 처음 나와.', en('the theory predicts that'), '단세포가 다세포보다 먼저래.', '그럼 그 예측을 받는 단락은? // supports this prediction 단락이지.']],
        [8, ['그 단락은 끝에 뭘 남겨? //', en('the opposite could be found'), '반대가 나올 수도 있대.', '그 반대를 풀어 쓴 If 절 단락이 마지막이야.', '앞 단락 끝이 남긴 말을 받는 단락을 잇는다.']],
        ['answer', ['이음매가 둘 다 잠겨요. 예측이 처음 나오고, 그 예측을 받고, 반대 가능성을 풀어.', '그 순서인 선지를 골라.']],
      ],
      ['예측이 처음 소개되는 문장을 짚어 보세요', [10]],
    ),
    lures: {
      1: lure(1, 4,
        ['「If 절로 문제를 던지니까 맨 앞이겠지」 일 번 고른 친구들, 이랬죠.', en('If multicelled organisms were'), '단세포, 다세포 짝은 어디서 처음 나왔어요? // 예측을 말한 단락 끝이에요.'],
        ['주어진 글에는 화석, 말, 공통 조상뿐이에요.', '처음 소개되기 전에 그 짝을 쓴 첫 등장 뒤집힘이에요.'],
        ['단세포 · 다세포 짝이 소개되기 전이니 앞에 못 와요, 첫 등장 뒤집힘이에요.']),
      2: lure(2, 7,
        ['「화석 얘기니까 주어진 글 바로 뒤지」 이 번 고른 친구들, 이랬죠.', en('supports this prediction'), '이 예측이 뭔지 앞에 나왔어요? // 아직이에요.'],
        ['예측을 말하는 단락을 맨 뒤로 보내면 되받음이 처음 소개보다 먼저 와요.', '사슬 고리를 끊은 연쇄 고리 절단이에요.'],
        ['예측 단락을 맨 뒤로 보내면 되받음이 먼저 와서, 연쇄 고리 절단이에요.']),
      3: lure(3, 7,
        ['「The fossil record, 주어진 글 첫 낱말이랑 같네」 삼 번 고른 친구들, 이랬죠.', '같은 주어가 이어지는 것 같죠. 그런데 this prediction 은요?'],
        ['출제자가 뭘 노렸어? // 첫 낱말이 같다는 걸로 지시어를 못 보게 한 거예요.', '주어진 글엔 예측이 없어서 this prediction 이 허공을 가리키는 지시어 선행사 없음이에요.'],
        ['주어진 글엔 예측이 없으니 this prediction 이 받을 게 없어요, 지시어 선행사 없음이에요.']),
      4: lure(4, 8,
        ['「검증 얘기 다음에 반증 얘기, 바로 이어지지」 사 번 고른 친구들, 이랬죠.', en('the opposite could be found'), 'If 절은 이 반대를 풀어 쓴 거예요.'],
        ['이 문장이 든 단락을 건너뛰면 If 절이 무엇을 가정하는지 비어요.', '조건을 풀 말이 빠진 조건-귀결 절단이에요.'],
        ['반대 가능성 단락을 건너뛰면 If 절이 빈말이 되니, 조건-귀결 절단이에요.']),
    },
  },
}

// ── #37 R-ORDER ─────────────────────────────────────────────────
items['M2306#37'] = {
  note: {
    roles: ['given', 'given', 'A', 'A', 'A', 'B', 'B', 'B', 'C', 'C'],
    evidence: [2],
    support: [4, 5],
    lureSpots: { 1: [3], 3: [8], 4: [8], 5: [4] },
    lureHow: {
      1: 'Although this is true 의 this 가 받을 말이 없는데 그 단락을 첫 자리에 두었다',
      3: '뒤집을 선언이 없는 폐해 사례 뒤에 Actually 단락을 붙였다',
      4: '폐해가 쌓이기 전에 이롭게 쓰자는 전환을 첫 자리에 두었다',
      5: '전환 선언을 실행한 단락 뒤로 그 선언을 미뤘다',
    },
    pairs: {
      answer: [
        { from: 'you overvalue that thing', to: 'This leads people to continue', k: '주어진 글 → (B)', link: 'cue' },
        { from: 'should clearly be abandoned', to: 'the smartest thing … is quit', k: '(B) → (A)', link: 'cue' },
        { from: 'doesn’t always have to be', to: 'Actually, you can leverage', k: '(A) → (C)', link: 'cue' },
      ],
      lures: {
        1: [{ from: 'Although this is true', to: '주어진 글 바로 뒤', k: '지시어', kind: '받을 말 없음', keep: 'quit' }],
        3: [{ from: 'Actually', to: '(B) 바로 뒤', k: '연결사', kind: '뒤집을 말 없음', keep: '활용' }],
        4: [{ from: 'leverage this human tendency', to: '주어진 글 바로 뒤', k: '첫 등장', kind: '폐해 전 전환', keep: 'tendency' }],
        5: [{ from: 'Sunk cost doesn’t always', to: '맨 뒤', k: '순서', kind: '선언을 뒤로', keep: '결론 어조' }],
      },
    },
  },
  case_line: { cue: '그만둬야 할 길을 계속 간다는 폐해 다음에, Sometimes 로 그만두는 게 낫다는 말이 그것을 받는다', evidence: [2], quotes: ['Sometimes'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「Sometimes 로 시작하니 일반론이고, 맨 앞이겠지」 이렇게 세우면 틀려요.', '그 단락 Although 뒤에 this 가 숨어 있거든.', '주어진 글은 무슨 원리야? // 매몰 비용 오류. 사람이 무엇을 해? // 투자한 걸 과대평가해. 그다음엔 무엇이 와야 해? // 그 결과를 찾아봐.'],
      ['이 글의 단락들은 앞을 가리키는 말로 서로 묶여 있어요.', 'This, this 같은 지시어와 Actually 같은 뒤집기 표지가 무엇을 받는지 하나씩 걸어 봐요.'],
      ['단락을 이을 때 가장 먼저 볼 것은?', ['단락 첫머리 지시어가 받는 말', '단락의 길이']],
    ),
    transform: transform(
      'R-ORDER',
      [
        [5, ['주어진 글 끝은 과대평가예요. 이걸 받는 This 가 어디 있어? // 폐해 사례 단락 첫머리.', '버려야 할 길을 계속 가게 만든대.']],
        [2, ['그다음엔 그 폐해를 되받아야지.', en('the smartest thing'), '가장 현명한 건 그만두는 거래.', '바로 뒤 this is true 의 this 는 뭘 받아? // 그만두라는 말이지.']],
        [4, ['그런데 그 단락 끝이 방향을 틀어요. 매몰 비용이 늘 나쁜 건 아니래.', '그럼 뒤에 뭐가 와? // Actually 로 이롭게 쓰자는 단락.', '앞 단락 끝이 남긴 말을 받는 단락을 잇는다.']],
        ['answer', ['폐해, 그만두기와 전환 선언, 그리고 활용법. 이 차례인 선지예요.', '고리 셋이 다 걸려.']],
      ],
      ['그만두는 게 낫다고 말하는 문장을 짚어 보세요', [2]],
    ),
    lures: {
      1: lure(1, 3,
        ['「Sometimes, 일반론이니까 도입이겠지」 일 번 고른 친구들, 이랬죠.', en('Although this is true'), '이 this 가 받을 진술이 주어진 글에 있어요? // 없어요.'],
        ['주어진 글은 성향을 정의할 뿐 그만두라고 하지 않아요.', 'Although this 가 기댈 곳 없는 지시어 선행사 없음이에요.'],
        ['this 가 받을 말이 주어진 글에 없으니, 지시어 선행사 없음이에요.']),
      3: lure(3, 8,
        ['「사례 다음에 활용법, 자연스럽잖아」 삼 번 고른 친구들, 이랬죠.', '그런데 Actually 는 앞 평가를 뒤집는 표지예요. 뒤집을 선언이 앞에 있어요? // 폐해만 있어요.'],
        ['출제자가 뭘 노렸어? // 사례 뒤에 해결책이 오는 익숙한 틀에 기대게 한 거예요.', '뒤집기 선언은 다른 단락 끝에 있어요 — 연결사 방향 어긋남이에요.'],
        ['Actually 가 뒤집을 선언이 폐해 단락엔 없으니, 연결사 방향 어긋남이에요.']),
      4: lure(4, 8,
        ['「this human tendency, 과대평가 성향 바로 받네」 사 번 고른 친구들, 이랬죠.', en('leverage this human tendency'), '이롭게 쓰자는 말이에요. 무엇을 뒤집는 거예요? // 앞에 아무것도 없어요.'],
        ['폐해가 먼저 쌓여야 이롭게 쓰자는 전환이 서요.', '전환을 먼저 꺼낸 첫 등장 뒤집힘이에요.'],
        ['폐해가 나오기 전에 이롭게 쓰자고 할 수 없으니, 첫 등장 뒤집힘이에요.']),
      5: lure(5, 4,
        ['「늘 나쁜 건 아니래, 결론이니 맨 끝이지」 오 번 고른 친구들, 이랬죠.', '결론처럼 들리죠. 근데 그 말 다음에 실제로 뭘 해요? // 활용법을 보여 줘요.'],
        ['선언은 결론이 아니라 전환이에요. 뒤로 미루면 활용법을 다 말한 뒤에 나쁘지만은 않다가 나와요.', '논지-부연 역전이에요.'],
        ['나쁘지만은 않다는 선언이 활용법 뒤로 가면 어긋나요, 논지-부연 역전이에요.']),
    },
  },
}

// ── #38 R-INSERT ────────────────────────────────────────────────
items['M2306#38'] = {
  note: {
    roles: ['given', 'background', 'past', 'past', 'problem', 'reason', 'outlook'],
    evidence: [5],
    support: [4],
    lureSpots: { 1: [1, 2], 2: [2, 3], 3: [3, 4], 5: [5, 6] },
    lureHow: {
      1: '1960년대로 돌아가기 전에 현재완료 문제를 두어 시간이 거꾸로 흐르게 했다',
      2: '1960년대 사람들의 좋은 평가와 낱말이 겹치는 자리에 끼워 과거 서술을 갈랐다',
      3: 'Since that time 이 받을 1960년대 앞에 끼워 that time 을 흐렸다',
      5: '비용 이야기 뒤에 두어, 이유가 그것이 설명할 개발 어려움보다 먼저 오게 했다',
    },
    pairs: {
      answer: [
        { from: 'damage non-target organisms', to: '첫 번째 문제 → Also 가 더함', k: '앞 고리', hook: 'back' },
        { from: 'Very high costs are involved', to: '개발이 어려운 까닭', k: '뒤 고리', hook: 'fwd' },
      ],
      lures: {
        1: [{ from: 'In the 1960s', to: '과거 서술 앞', k: '때', kind: '시간 거꾸로', keep: 'new' }],
        2: [{ from: 'mainly beneficial to mankind', to: '1960년대 평가 사이', k: '고리', kind: '낱말만 겹침', keep: 'beneficial' }],
        3: [{ from: 'Since that time', to: 'that time 앞', k: '지시어', kind: '받을 때 흐림', keep: 'pesticides' }],
        5: [{ from: 'Consequently', to: '비용 문장 뒤', k: '인과', kind: '이유가 먼저', keep: '어려움' }],
      },
    },
  },
  case_line: { cue: '생태계 피해라는 문제 뒤에 Also 로 개발 어려움을 더하고, Very high costs 가 그 까닭을 댄다', evidence: [5], quotes: ['Very high costs'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「살충제 낱말이 겹치는 곳에 넣으면 되겠지」 이렇게 고르면 틀려요.', '주어진 문장 첫 낱말 Also 가 조건을 걸거든.', 'Also 는 뭘 요구해? // 앞에 같은 편 말. 어떤 편이야? // 문제 쪽. 시제는? // 현재완료, 지금 이야기야.'],
      ['삽입 문제는 주어진 문장이 앞을 받고 뒤로 넘기는 자리를 찾아요.', '앞에는 이미 나온 문제 하나, 뒤에는 개발이 어려운 까닭. 두 고리가 다 걸리는지 봐요.'],
      ['Also 가 붙은 문장이 들어갈 자리의 앞에는?', ['이미 나온 다른 문제', '살충제를 칭찬하는 말']],
    ),
    transform: transform(
      'R-INSERT',
      [
        [4, ['1960년대엔 살충제를 좋게 봤대. 그 뒤로 뭐가 드러나? //', en('damage non-target organisms'), '새, 사람 같은 엉뚱한 생물까지 해친대.', '이게 첫 번째 문제야. Also 가 받을 말이지.']],
        [5, ['이제 뒤 고리. 무엇이 나와? //', en('Very high costs are involved'), '정부 승인 절차에 큰돈이 든대.', '이건 왜 나와? // 개발이 어려운 까닭이야.', '주어진 문장은 앞을 받고, 뒤로 넘긴다.']],
        ['answer', ['피해 문장과 비용 문장 사이에 넣어 봐요. Also 로 문제를 더하고, 비용이 그 까닭을 대.', '두 고리가 다 걸리는 자리 하나뿐이야.']],
      ],
      ['개발이 어려운 까닭을 대는 문장을 짚어 보세요', [5]],
    ),
    lures: {
      1: lure(1, 2,
        ['「새것이 필요하다 다음이니까 개발이 어렵다가 이어지지」 일 번 고른 친구들, 이랬죠.', en('In the 1960s'), '이 자리 뒤에서 이야기가 과거로 돌아가요.'],
        ['여기 현재완료를 넣으면 지금, 1960년대, 다시 지금으로 시간이 거꾸로 가요.', 'Also 가 더할 문제도 아직 없어요 — 시간·인과 순서 역전이에요.'],
        ['과거로 돌아가기 전이라 시간이 거꾸로 가니, 시간·인과 순서 역전이에요.']),
      2: lure(2, 3,
        ['「beneficial, develop new… 다 겹치네」 이 번 고른 친구들, 이랬죠.', '겹치긴 해요. 그런데 이 beneficial 은 누구의 평가예요? // 1960년대 사람들이에요.'],
        ['출제자가 뭘 노렸어? // 같은 낱말로 자리를 착각하게 한 거예요.', '과거형 문장 사이에 현재완료를 끼우면 1960년대 이야기가 갈라져요 — 어휘 반복 유인이에요.'],
        ['낱말은 겹쳐도 1960년대 서술 사이라 안 맞으니, 어휘 반복 유인이에요.']),
      3: lure(3, 4,
        ['「여기서 논조가 부정으로 바뀌니까 이 앞이지」 삼 번 고른 친구들, 이랬죠.', en('Since that time'), '그 때는 언제예요? // 1960년대예요.'],
        ['사이에 현재완료 문장을 끼우면 that time 이 가리킬 때가 흐려져요.', 'Also 가 더할 문제도 아직 없어요 — 지시어 선행사 절단이에요.'],
        ['that time 이 1960년대를 바로 받아야 하니, 이 자리는 지시어 선행사 절단이에요.']),
      5: lure(5, 6,
        ['「비용 얘기 다음이 개발 어렵다, 같은 방향이네」 오 번 고른 친구들, 이랬죠.', '방향은 같아요. 그런데 비용은 무엇의 까닭이에요? // 개발이 어려운 까닭이에요.'],
        ['까닭이 설명할 말보다 먼저 와요. 비용 문장은 피해 문장 뒤에 아무 연결 없이 튀어나오고요.', '까닭과 결과를 뒤바꾼 시간·인과 순서 역전이에요.'],
        ['까닭인 비용이 개발 어려움보다 먼저 오게 되니, 시간·인과 순서 역전이에요.']),
    },
  },
}

module.exports = items
