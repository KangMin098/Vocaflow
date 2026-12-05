// scripts/csat/bundle-drain/M2606/part3.cjs — M2606 32~38 item-v1 작성본(값은 지문 · 최신 발행 분석에서만)
const { en, cue, frag, LINE, pick } = require('./common.cjs')
const items = {}

// ── M2606#32 R-BLANK ───────────────────────────────────────────
items['M2606#32'] = {
  type_id: 'R-BLANK',
  note: {
    gate: {
      stack: '작가는 얼굴을 그린 듯한 인상만 주고, 실은 채울 윤곽만 준다',
      frame: 'you still feel as if you',
      flips: false,
      note: '틀은 뒤집지 않는다 — still 은 외모를 거의 말하지 않았는데도라는 뜻',
      answer: { piece: '외모를 정확히 들었다', through: '외모를 거의 안 말했는데도 정확히 들은 것처럼 느낀다', agree: true },
      lures: {
        2: { piece: '그 무리의 일원', through: '외모를 안 말했는데도 그 무리의 일원이 된 것처럼 느낀다', agree: false },
        3: { piece: '앞일을 안다', through: '외모를 안 말했는데도 앞일을 아는 것처럼 느낀다', agree: false },
        4: { piece: '행동을 자세히 들었다', through: '외모를 안 말했는데도 행동을 자세히 들은 것처럼 느낀다', agree: false },
        5: { piece: '성격을 알아본다', through: '외모를 안 말했는데도 성격을 알아보는 것처럼 느낀다', agree: false },
      },
    },
    roles: ['claim', 'example', 'example', 'support', 'support', 'support', 'blank'],
    evidence: [0],
    support: [3],
    frame: '첫 문장의 인상 → 예시 → 빈칸이 첫 문장을 다시 말한다',
    lureSpots: { 2: [6], 3: [6], 4: [0], 5: [3] },
    lureHow: {
      2: '인용 속 his type 을 사회적 부류로 읽게 해, 외모 이야기를 소속감으로 옮겼다',
      3: 'one would expect 의 기대를 사건 예상으로 읽게 했는데, 그 기대는 외모에 걸려 있다',
      4: 'given 처럼 지문과 닮은 꼴은 두고, 대상을 외모에서 행동으로 바꾸고 정확한 세부를 붙였다',
      5: 'his type 에서 성격 유형을 떠올리게 했는데, 지문의 난제는 처음부터 외모 묘사다',
    },
    pairs: {
      answer: [
        { from: 'have described the faces', to: 'told exactly what he looks like', k: '근거' },
        { from: 'give us the impression', to: 'feel as if', k: '빈칸 틀', lid: 'you still feel as if you' },
        { from: 'an account of that appearance', to: '외모를 들은 느낌', k: '뒷받침' },
      ],
      lures: {
        2: [{ from: '외모를 짐작할 부류', to: '그 무리의 일원', k: '대상', kind: '대상 바뀜', keep: 'type' }],
        3: [{ from: '외모에 대한 기대', to: '앞일 예상', k: '대상', kind: '상식 끼어듦', keep: 'expect' }],
        4: [{ from: '채울 윤곽', to: '행동의 정확한 세부', k: '대상', kind: '대상 바뀜', keep: 'given' }],
        5: [{ from: '외모 묘사', to: '성격의 핵심', k: '대상', kind: '화제 바꿈', keep: 'his type' }],
      },
    },
  },
  case_line: {
    cue: '작가는 얼굴을 그린 듯한 the impression 만 줄 뿐, 실제로 건넨 건 채울 윤곽이다',
    evidence: [0],
    quotes: ['the impression'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 빈칸이 글 맨 끝에 있어요. 끝 빈칸은 대개 첫 문장을 다시 말해요.',
        '이 글은 소설가가 인물 얼굴을 어떻게 그리느냐는 이야기예요.',
        '이가 크다는 말만 들은 인물도 나와요.',
      ]),
      cue('intro', 'ability', [
        '첫 문장이 독자가 무엇을 느낀다고 하는지 잡고, 빈칸 문장의 still 이 무엇과 맞서는지 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:0', [
          en('give us the impression'),
          '작가는 인물 얼굴을 그려 준 것 같은 인상을 줘요.',
          '실제로 준 건 뭐다? // 채워 넣을 윤곽뿐이래요.',
        ], 700),
        cue('evidence', 'sentence:3', [
          en('an account of that appearance'),
          '우린 외모가 주는 효과를 듣고 외모를 들었다고 착각한대요.',
        ], 600),
        cue('evidence', 'sentence:6', [
          '마지막 예시. 그 또래 젊은이다운 외모였다, 그 말뿐이에요.',
          en('you still feel as if you'),
          '그런데도 still, 무엇을 느낀다? // 얼굴을 그려 받은 것처럼.',
        ], 700),
        cue('evidence', 'answer', [
          '첫 문장의 인상을 빈칸이 다시 말해요. 생김새를 정확히 들은 것 같다, 일 번이에요.',
          LINE['R-BLANK'],
        ], 900),
      ],
      pauses: [pick([0], '독자가 받는 인상을 말하는 문장을 짚어 보세요')],
    },
    lures: {
      2: {
        long: frag(
          cue('trap', 'sentence:6', [
            '이 번 고른 친구들, 인용 속 이 말에 걸렸죠.',
            en('a young man of his type'),
            '「그런 부류라니, 그 무리에 들어간 느낌이겠네.」',
            '근데 이 type 은 외모를 짐작하게 하는 부류예요.',
          ], 600),
          cue('eliminate', 'reject:2', [
            '글 전체가 얼굴과 생김새 이야기예요. 독자가 무리에 낀다는 말은 없어요.',
            'type 의 낱말 느낌만 따라가게 한 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['type 은 외모를 짐작할 부류, 소속 이야기가 아니에요. 어휘 함정.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:6', [
            '삼 번은 기대라는 말을 앞일로 읽었어요.',
            en('one would expect'),
            '「앞으로 무슨 일이 생길지 알겠다.」',
            '근데 무엇을 기대한대요? // the kind of appearance, 외모예요.',
          ], 600),
          cue('eliminate', 'reject:3', [
            '이야기 전개를 미리 안다는 말은 지문 어디에도 없어요.',
            '소설이면 줄거리 얘기겠지 하는 상식을 끼운 지문 밖 상식이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['기대는 외모에 걸려 있어요. 줄거리 예상은 지문 밖 상식.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:0', [
            '사 번은 꼴이 지문과 닮아서 끌려요.',
            en('have simply given you an outline'),
            '「given 이 있네, 무언가를 받았다는 말이구나.」',
            '근데 받은 게 뭐예요? // 정확한 세부가 아니라 채울 윤곽이에요.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '게다가 선지는 대상을 행동으로 바꿨어요. 이 글은 행동을 다루지 않죠.',
            '닮은 동사 꼴로 끌어당긴 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['받은 건 윤곽, 그리고 대상은 외모예요. 행동으로 바꾼 어휘 함정.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:3', [
            '오 번 고른 친구들, 인물 묘사니까 성격도 되겠다 싶었죠.',
            en('what effect someone’s appearance has'),
            '근데 이 문장도 무엇의 효과래요? // appearance, 생김새예요.',
          ], 600),
          cue('eliminate', 'reject:5', [
            '이 글이 푸는 난제는 처음부터 끝까지 외모를 그리는 문제예요.',
            '성격은 한 번도 나오지 않아요. 무관이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['글의 난제는 외모 묘사, 성격은 나오지 않아요. 무관.'], 400)),
      },
    },
  },
}

// ── M2606#33 R-BLANK ───────────────────────────────────────────
items['M2606#33'] = {
  type_id: 'R-BLANK',
  note: {
    gate: {
      stack: '좁히기는 잠깐은 이득이지만, 너무 오래 좁혀 있으면 사고가 늘고 성과가 떨어진다',
      frame: 'For a brief moment … but when we',
      flips: true,
      note: '틀이 뒤집힌다 — but 앞은 잠깐의 이득, 빈칸은 그 반대인 너무 오래',
      answer: { piece: '너무 오래 좁혀 있으면', through: '잠깐은 괜찮지만 너무 오래 좁혀 있으면 신호를 놓친다', agree: true },
      lures: {
        1: { piece: '너무 많은 것에 흩어지면', through: '잠깐은 괜찮지만 여러 곳에 흩어지면 신호를 놓친다', agree: false },
        2: { piece: '기기에 기대면', through: '잠깐은 괜찮지만 기기에 기대면 신호를 놓친다', agree: false },
        3: { piece: '일을 마구 오가면', through: '잠깐은 괜찮지만 일을 오가면 신호를 놓친다', agree: false },
        5: { piece: '감정을 못 다스리면', through: '잠깐은 괜찮지만 감정을 못 다스리면 신호를 놓친다', agree: false },
      },
    },
    roles: ['claim', 'example', 'claim', 'support', 'support', 'blank', 'support', 'support', 'support'],
    evidence: [7],
    support: [6],
    frame: 'For a brief moment(이득) ↔ but 빈칸(손실) — 시간 길이로 갈린다',
    lureSpots: { 1: [3], 2: [1], 3: [6], 5: [4] },
    lureHow: {
      1: '좁히기는 방해 요소를 잘라 내는데, 신호를 놓치는 까닭을 너무 많은 자극으로 거꾸로 세웠다',
      2: '좁히기를 풀어 보인 와이파이 비유의 기기를 손실의 원인으로 옮겼다',
      3: '한 길에 갇혀 못 빠져나오는 상태를, 일을 마구 오가는 정반대 상태로 바꿨다',
      5: '좁히기의 이점인 동기 강도를 감정으로 읽게 해, 지문에 없는 감정 조절로 넘어갔다',
    },
    pairs: {
      answer: [
        { from: 'stuck narrowed in for too long', to: 'remain zoomed in for too long', k: '근거' },
        { from: 'For a brief moment', to: '잠깐과 맞서는 너무 오래', k: '빈칸 틀', lid: 'but when we' },
        { from: 'get locked in on one path', to: '좁힌 채 머문다', k: '뒷받침' },
      ],
      lures: {
        1: [{ from: '방해를 잘라 낸다', to: '너무 많은 자극', k: '원인', kind: '원인 뒤집힘', keep: 'distractions' }],
        2: [{ from: '좁히기 비유', to: '기기 의존', k: '원인', kind: '비유를 원인으로', keep: 'phone' }],
        3: [{ from: '한 길에 갇힘', to: '일을 마구 오감', k: '상태', kind: '상태 뒤집힘', keep: 'miss' }],
        5: [{ from: '동기 강도', to: '감정 조절', k: '대상', kind: '화제 바꿈', keep: 'intensity' }],
      },
    },
  },
  case_line: {
    cue: '잠깐의 이득과 맞서는 자리라서, stuck narrowed in for too long 처럼 너무 오래 좁혀 있을 때가 빈칸이다',
    evidence: [7],
    quotes: ['stuck narrowed in for too long'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 이 글은 앞 절반 내내 좁혀서 집중하는 게 좋다고 해요.',
        '그러다 빈칸 문장에 but 이 하나 박혀 있어요.',
        '그럼 빈칸은 좋은 쪽일까요, 나쁜 쪽일까요? // 표지가 알려 줘요.',
      ]),
      cue('intro', 'ability', [
        'but 앞에 붙은 시간 표현을 잡고, 빈칸 뒤 문장들이 무슨 시간을 말하는지 맞대 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:3', [
          '좁히면 다른 방해를 잘라 내고 가장 중요한 목표를 앞에 세운대요. 이득이에요.',
        ], 500),
        cue('evidence', 'sentence:5', [
          en('For a brief moment'),
          '잠깐은 그 맞바꿈이 값지대요. 그리고 but.',
          '잠깐과 맞서는 말이 빈칸에 와야겠죠.',
        ], 600),
        cue('evidence', 'sentence:7', [
          en('stuck narrowed in for too long'),
          '너무 오래 좁혀 있으면 사고가 늘고 성과가 떨어진대요.',
          '잠깐 대 너무 오래. 축은 시간이에요.',
'경보를 못 듣는다는 끝 문장도 같은 손실이에요.',
        ], 700),
        cue('evidence', 'answer', [
          '빈칸은 너무 오래 확대한 채로 머물 때. 사 번이 같은 말이에요.',
          LINE['R-BLANK'],
        ], 900),
      ],
      pauses: [pick([7], '좁힌 상태가 얼마나 이어질 때 손해인지 말하는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:3', [
            '일 번 고른 친구들, 신호를 놓친다니까 산만해서 그런 줄 알았죠.',
            en('all of the other distractions'),
            '근데 좁히기는 방해 요소를 오히려 잘라 내요.',
          ], 600),
          cue('eliminate', 'reject:1', [
            '놓치는 까닭은 자극이 많아서가 아니라 한 곳에 갇혀서예요.',
            '원인을 정반대로 세웠죠. 반대 진술이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['좁히기는 방해를 잘라 내요. 흩어짐은 그 반대, 반대 진술.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:1', [
            '이 번은 기기 낱말이 줄줄이 나와서 끌려요.',
            en('we disconnect our phone and tablet'),
            '「디지털 기기에 너무 기대는 글이구나.」',
          ], 600),
          cue('eliminate', 'reject:2', [
            '근데 이 문장은 It’s as if, 좁히기를 풀어 보인 비유예요.',
            '손실의 원인은 기기가 아니라 오래 좁혀 있는 것. 낱말만 빌린 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['기기는 좁히기를 보여 준 비유일 뿐이에요. 어휘 함정.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:6', [
            '삼 번 고른 친구들, 실수가 늘면 여러 일을 오가서라고 생각했죠.',
            en('get locked in on one path'),
            '근데 지문은 뭐래요? // 한 길에 꽉 묶였대요.',
          ], 600),
          cue('eliminate', 'reject:3', [
            '물러서서 더 나은 길을 못 본다, 갇힌 상태예요.',
            '이리저리 옮겨 다니는 건 그 정반대. 반대 진술이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['한 길에 갇힌 상태를 마구 오가기로 뒤집었어요. 반대 진술.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:4', [
            '오 번은 이 말을 감정으로 읽어서 골라요.',
            en('we increase motivational intensity'),
            '「감정이 세지니 다스려야지.」',
          ], 600),
          cue('eliminate', 'reject:5', [
            '근데 동기 강도는 좁히기의 이점으로 나온 거예요.',
            '빈칸 앞뒤가 맞서는 축은 시간이고, 감정 조절은 지문에 없어요.',
'지문이 다루지 않는 화제를 들였죠. 무관이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['동기 강도는 이점, 감정 조절은 지문에 없어요. 무관.'], 400)),
      },
    },
  },
}

// ── M2606#34 R-BLANK ───────────────────────────────────────────
items['M2606#34'] = {
  type_id: 'R-BLANK',
  note: {
    gate: {
      stack: '가장 단순한 일상에도 공간 상황을 알아야 한다 — 규모를 키워도 마찬가지',
      frame: 'without some awareness of',
      flips: false,
      note: '틀은 뒤집지 않는다 — Moving up in scale 은 같은 말을 더 큰 규모에 적용',
      answer: { piece: '현상이 지표에 어떻게 배열되는가', through: '지표 위 배열을 모르면 사업 · 정책 판단이 어렵다', agree: true },
      lures: {
        1: { piece: '문화 간 갈등이 왜 늘까', through: '갈등이 왜 늘지 모르면 판단이 어렵다', agree: false },
        3: { piece: '자원이 언제 바닥날까', through: '자원 고갈 시기를 모르면 판단이 어렵다', agree: false },
        4: { piece: '어느 곳이 기후로 피해를 입었나', through: '피해 지역을 모르면 판단이 어렵다', agree: false },
        5: { piece: '누가 영토 결정 권한을 가지나', through: '결정권자를 모르면 판단이 어렵다', agree: false },
      },
    },
    roles: ['claim', 'support', 'support', 'support', 'support', 'blank', 'example', 'example'],
    evidence: [4],
    support: [3],
    frame: '일상(spatial circumstances) → Moving up in scale 빈칸 — 같은 말의 규모 확대',
    lureSpots: { 1: [7], 3: [5], 4: [2], 5: [7] },
    lureHow: {
      1: '차별의 공간적 결과라는 목록 한 칸을 문화 간 갈등이 늘어난다는 예측으로 바꿨다',
      3: '사업 · 정책 판단이라는 말에서 자원 고갈이라는 지리 통념으로 넘어갔다',
      4: 'on Earth 라는 겹치는 말로 끌었는데, 어느 곳이냐는 지문이 넘어서야 한다는 where 질문이다',
      5: '이주를 이해할 때 고려하는 여러 항목 중 하나인 영토의 정치 조직을 빈칸 전체로 키웠다',
    },
    pairs: {
      answer: [
        { from: 'appreciation of spatial circumstances', to: 'how phenomena are arranged', k: '근거' },
        { from: 'Moving up in scale', to: '같은 말을 큰 규모로', k: '빈칸 틀', lid: 'without some awareness of' },
        { from: 'spatial arrangements', to: 'arranged on Earth’s surface', k: '뒷받침' },
      ],
      lures: {
        1: [{ from: '차별의 공간적 결과', to: '갈등이 늘어난다', k: '대상', kind: '목록 한 칸 바꿈', keep: 'discrimination' }],
        3: [{ from: '공간 인식', to: '자원 고갈 시기', k: '축', kind: '상식 끼어듦', keep: 'policy judgments' }],
        4: [{ from: 'why there 질문', to: '어느 곳이냐', k: '질문', kind: '질문 되돌림', keep: 'on Earth' }],
        5: [{ from: '고려 항목 하나', to: '결정 권한', k: '범위', kind: '한 칸을 전체로', keep: 'territory' }],
      },
    },
  },
  case_line: {
    cue: '가장 단순한 일상도 appreciation of spatial circumstances 를 요구하니, 큰 규모에서도 공간 배열을 알아야 한다',
    evidence: [4],
    quotes: ['appreciation of spatial circumstances'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 지리 하면 어디냐는 질문만 떠오르죠?',
        '이 글은 그게 다가 아니라고 해요. 왜 거기냐, 그래서 뭐냐까지.',
      ]),
      cue('intro', 'ability', [
        '빈칸 문장은 Moving up in scale 로 시작해요. 규모를 키운다는 말이죠.',
        '그럼 규모를 키우기 전, 작은 규모에서 한 말이 바로 앞에 있겠죠. 그 말을 찾아봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:3', [
          en('spatial arrangements, variations'),
          '공간 배열, 변이, 연결을 진지하게 봐야 한대요.',
        ], 500),
        cue('evidence', 'sentence:4', [
          '가장 단순한 일상부터. 먹을 곳, 일터 가는 길.',
          en('appreciation of spatial circumstances'),
          '공간 상황을 알아야 한대요.',
        ], 700),
        cue('evidence', 'sentence:5', [
          en('Moving up in scale'),
          '이제 사업과 정책 판단, 큰 규모예요. 같은 말을 키워서 하는 거죠.',
          '뒤 예시도 인구 분포, 도로 위치, 다 공간에 어떻게 놓였느냐예요.',
        ], 700),
        cue('evidence', 'answer', [
          '빈칸은 지표 위에 현상이 어떻게 배열되는지. 이 번이 공간 인식을 그대로 키운 말이에요.',
          LINE['R-BLANK'],
        ], 900),
      ],
      pauses: [pick([4], '작은 규모에서 무엇을 알아야 한다고 말하는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:7', [
            '일 번 고른 친구들, 차별이라는 낱말을 보고 갈등을 떠올렸죠.',
            en('the spatial consequences of discrimination'),
            '근데 앞에 붙은 말이 뭐예요? // 공간적 결과.',
          ], 600),
          cue('eliminate', 'reject:1', [
            '이주를 이해할 때 따지는 목록 한 칸일 뿐이에요.',
            '갈등이 늘어난다는 예측은 어디에도 없어요. 무관이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['차별은 공간적 결과로 한 번 나올 뿐, 갈등 예측은 없어요. 무관.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:5', [
            '삼 번은 정책 판단이라는 말에서 자원을 떠올려요.',
            en('business or policy judgments'),
            '「지리랑 정책이면 자원 문제지.」',
          ], 600),
          cue('eliminate', 'reject:3', [
            '근데 이 글이 꼽은 지리의 질문은 어디, 왜 거기, 그래서 뭐. 언제는 없어요.',
            '지리 하면 자원이라는 통념이 끼어든 지문 밖 상식이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['지리의 질문에 언제는 없어요. 자원 고갈은 지문 밖 상식.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:2', [
            '사 번은 뒷부분이 정답과 겹쳐서 끌려요. 지표 위 어느 곳.',
            en('not simply “where” questions'),
            '근데 지문이 뭐랬어요? // 그냥 어디냐는 질문이 아니라고 했죠.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '어느 곳이 피해를 입었냐, 이건 다시 어디냐로 돌아간 질문이에요.',
            '겹치는 말로 끌어당긴 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['어느 곳이냐는 지문이 넘어선 where 질문이에요. 어휘 함정.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:7', [
            '오 번 고른 친구들, 이 말이 실제로 있어서 안심했죠.',
            en('the political organization of territory'),
            '근데 이건 이주를 이해할 때 따지는 항목 여럿 중 하나예요.',
          ], 600),
          cue('eliminate', 'reject:5', [
            '같은 목록에 사회경제 패턴, 자연환경도 있어요.',
            '한 칸을 빈칸 전체로 키운 부분 사실이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['영토 조직은 목록 한 칸일 뿐이에요. 부분 사실.'], 400)),
      },
    },
  },
}

// ── M2606#35 R-IRRELEVANT ──────────────────────────────────────
items['M2606#35'] = {
  type_id: 'R-IRRELEVANT',
  note: {
    roles: ['claim', 'support', 'trend', 'evidence', 'evidence', 'off', 'conclusion'],
    evidence: [5],
    frame: '영구성 정의 → 녹는 추세 → 기록 증거 → 위성 증거 → 전망',
    lureSpots: { 1: [2], 2: [3], 3: [4], 5: [6] },
    lureHow: {
      1: '정의에서 온난화로 화제가 바뀐 듯 보이지만, 앞 문장이 이미 녹음과 상쇄를 꺼내 두었다',
      2: '역사 기록 이야기가 문화사처럼 보이지만, This 가 앞의 빨라지는 녹음을 받는 첫 증거다',
      3: '새 관측 수단과 지명이 나와 벗어난 듯 보이지만, 감소 증거를 하나 더 보탠다',
      5: '미래 예측이라 성격이 달라 보이지만, 현재 온난화 추세를 받아 사슬을 맺는 전망이다',
    },
    pairs: {
      answer: [
        { from: 'have become a popular subject', to: '흐름 밖 문장', k: '흐름', hook: 'rocks and minerals', link: '줄어드는 추세와 무관한 학교 과제' },
        { from: 'the present warming trend', to: '③ 뒤 증거 사슬을 바로 이어받음', k: '연결', hook: 'warming', link: 'warming climate' },
      ],
      lures: {
        1: [{ from: 'to offset melting', to: '화제 전환', k: '연결', kind: '앞 고리 놓침', keep: 'melting' }],
        2: [{ from: 'This has been documented', to: '문화사 서술', k: '지시', kind: '지시 고리 놓침', keep: 'Alps' }],
        3: [{ from: 'dramatic reduction', to: '다른 화제', k: '연결', kind: '증거 고리 놓침', keep: 'satellite images' }],
        5: [{ from: 'the present warming trend', to: '성격 다른 문장', k: '연결', kind: '결론 고리 놓침', keep: 'disappear' }],
      },
    },
  },
  case_line: {
    cue: '빙하가 줄어드는 증거 사슬 한가운데에 popular subject of science projects 라는 학교 과제 이야기가 끼어 있다',
    evidence: [5],
    quotes: ['popular subject of science projects'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 무관한 문장은 소재가 다른 문장이 아니에요.',
        '이 글은 다섯 문장 모두 빙하 이야기예요. 소재로는 하나도 안 걸러져요.',
      ]),
      cue('intro', 'ability', [
        '그러니 흐름을 봐야죠. 빙하가 줄어든다는 사슬이 어떻게 이어지는지 따라가고,',
        '그 사슬에 아무것도 보태지 않는 문장을 찾아봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:2', [
          en('the rate of melting is accelerating'),
          '오늘날 빙하 대부분이 녹고, 그 속도가 빨라진대요. 추세가 섰어요.',
        ], 600),
        cue('evidence', 'sentence:3', [
          '알프스 기록이 그걸 보여 주고, 이어서 위성 사진이 안데스와 히말라야를 보여 줘요.',
          '증거가 둘 쌓였죠.',
        ], 600),
        cue('evidence', 'sentence:5', [
          en('rocks and minerals contained in glaciers'),
          '빙하 속 암석과 광물이 학교 과학 과제로 인기래요.',
          '빙하는 맞는데, 줄어드느냐 얼마나 빠르냐에 뭘 보태요? // 아무것도요.',
        ], 700),
        cue('evidence', 'sentence:6', [
          en('the present warming trend'),
          '빼고 읽으면 위성 증거에서 사라질 전망으로 매끄럽게 이어져요. 사 번이에요.',
          LINE['R-IRRELEVANT'],
        ], 900),
      ],
      pauses: [pick([5], '줄어드는 추세에 아무것도 보태지 않는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', [
            '일 번 고른 친구들, 정의 이야기에서 갑자기 온난화로 넘어가서 튀어 보였죠.',
            en('most glaciers around the world'),
          ], 600),
          cue('eliminate', 'reject:1', [
            '근데 앞 문장이 이미 여름의 녹음을 상쇄해야 한다고 했어요.',
            '그 상쇄가 깨진 지금 상황을 여는 문장이에요. 뒤 증거들이 전부 이 문장을 받쳐요.',
            '총론을 벗어난 각론으로 본 총론-각론 역전이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['녹는 추세를 여는 총론이에요. 총론-각론 역전.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:3', [
            '이 번은 스케치와 사진 이야기라 문화사처럼 보여요.',
            en('This has been documented spectacularly'),
            '근데 맨 앞 This 가 뭘 받아요? // 빨라지는 녹음이에요.',
          ], 600),
          cue('eliminate', 'reject:2', [
            '옛 기록과 지금의 얼음을 견줘 줄어든 걸 확인하는 거죠. 증거 사슬의 첫 고리예요.',
            'This 의 앞 고리를 놓친 지시어 선행사 절단이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['This 가 빨라지는 녹음을 받아요. 지시어 선행사 절단.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:4', [
            '삼 번은 위성 사진, 안데스, 히말라야, 새 말이 쏟아져서 벗어난 것 같죠.',
            en('dramatic reduction of mountain glaciers'),
          ], 600),
          cue('eliminate', 'reject:3', [
            '근데 말하는 건 똑같아요. 산악 빙하가 크게 줄었다.',
            '몇십 년이라는 짧은 기간은 속도가 빨라진다는 말과도 맞물려요.',
            '새 낱말에 끌려 증거 고리를 놓친 어휘 반복 유인이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['새 낱말 뒤에 같은 감소 증거가 있어요. 어휘 반복 유인.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:6', [
            '오 번은 앞으로 사라질 거라는 예측이라 성격이 달라 보여요.',
            en('will disappear completely'),
            '근데 무엇을 근거로 한 예측이에요? // 지금의 온난화 추세.',
          ], 600),
          cue('eliminate', 'reject:5', [
            '추세와 증거를 받아서 전망으로 맺는 결론 자리예요.',
            '끝맺는 문장을 튀는 문장으로 본 마무리 문장 위치 오판이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['추세를 받아 맺는 전망이에요. 마무리 문장 위치 오판.'], 400)),
      },
    },
  },
}

// ── M2606#36 R-ORDER ───────────────────────────────────────────
items['M2606#36'] = {
  type_id: 'R-ORDER',
  note: {
    roles: ['given', 'A', 'A', 'B', 'B', 'C', 'C'],
    evidence: [2],
    accept_evidence: [5, 6],
    frame: '한 세기 전 → 현대 → 그 변화의 문제',
    lureSpots: { 1: [1], 2: [3], 3: [2], 5: [3] },
    lureHow: {
      1: '현대 생활 나열을 첫 단락으로 끌어올려, 한 세기 전에서 현대로 가는 시간 차례를 뒤집었다',
      2: '건강 문제 통계를 앞에 세웠는데, now 가 서려면 활동이 왜 줄었는지가 먼저 나와야 한다',
      3: '예고문으로 끝나는 (A)를 글의 마지막에 두어, 예고한 문제 목록이 뒤따르지 않게 했다',
      5: '(C) 다음 곧장 건강 문제로 넘어가, (C) 끝을 항목으로 푸는 (A)를 떼어 냈다',
    },
    pairs: {
      answer: [
        { from: 'Even one century ago', to: '(C) 첫머리', k: '때', hook: 'Even one century ago', link: 'our beginnings' },
        { from: 'such activity out of our lives', to: '(A) 첫머리', k: '항목', hook: 'There are fewer manual jobs', link: 'engineered such activity out' },
        { from: 'they have also created many problems', to: '(B) 첫머리', k: '예고', hook: 'Lack of sufficient physical activity', link: 'many problems' },
      ],
      lures: {
        1: [{ from: '한 세기 전 → 현대', to: '현대 먼저', k: '때', kind: '시간 차례 뒤집힘', keep: '(A)' }],
        2: [{ from: '원인 뒤 now', to: '통계 먼저', k: '고리', kind: '앞 설명 없음', keep: '(B)' }],
        3: [{ from: '예고 뒤 목록', to: '예고로 끝남', k: '끝', kind: '예고문이 끝줄', keep: '(A)' }],
        5: [{ from: '(C) 끝 → (A) 항목', to: '(C) → (B)', k: '고리', kind: '예고와 응답 떨어짐', keep: '(C)' }],
      },
    },
  },
  case_line: {
    cue: '(A)는 these changes 가 많은 문제를 만들었다고 예고하고 끝나니, 그 문제 목록인 (B)가 뒤에 서야 한다',
    evidence: [2],
    quotes: ['these changes'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 순서 문제는 단락 첫머리가 무엇을 받는지 보면 풀려요.',
        '주어진 글은 진화의 처음, 몸을 많이 움직여야 살아남던 시절이에요.',
      ]),
      cue('intro', 'ability', [
        '시간이 어떻게 흘러오는지, 그리고 어느 단락이 다음 단락을 예고하는지 따라가 봅시다.',
        '때를 나타내는 말과 these 같은 지시어가 길잡이예요.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:5', [
          en('Even one century ago'),
          '진화의 처음에서 한 세기 전으로, 시간을 한 칸 당겨요. 그때도 몸을 써야 했대요.',
        ], 600),
        cue('evidence', 'sentence:6', [
          en('engineered such activity out'),
          '현대는 그런 활동을 삶에서 걷어 냈대요. 어떻게?',
        ], 600),
        cue('evidence', 'sentence:1', [
          '그 답이 (A)의 목록이에요. 육체노동이 줄고, 걷지 않고, 집안일은 기계가 하고.',
        ], 500),
        cue('evidence', 'sentence:2', [
          en('they have also created many problems'),
          '이 변화가 많은 문제도 만들었다, 예고예요. 그 문제가 (B)의 건강 이야기죠.',
        ], 700),
        cue('evidence', 'answer', [
          '한 세기 전, 현대의 변화, 그 변화가 낳은 문제. (C), (A), (B), 사 번이에요.',
          LINE['R-ORDER'],
        ], 900),
      ],
      pauses: [pick([2], '뒤에 문제 목록이 와야 한다고 예고하는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', [
            '일 번 고른 친구들, 현대 생활 나열이 옛날과 확 대비돼서 첫 단락으로 잡았죠.',
            en('There are fewer manual jobs'),
          ], 600),
          cue('eliminate', 'reject:1', [
            '근데 그러면 현대를 먼저 말하고 한 세기 전으로 되돌아가요.',
            '(C)의 현대 세계가 걷어 냈다는 말도 받을 데를 잃고요.',
            '시간 차례를 뒤집은 시간·열거 순서 역전이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['한 세기 전이 먼저, 현대는 그다음이에요. 시간·열거 순서 역전.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:3', [
            '이 번은 통계가 센 주제문처럼 보여서 앞에 놓고 싶어져요.',
            en('has now been linked to'),
            '근데 now 가 서려면 뭐가 먼저 있어야 해요? // 활동이 왜 줄었는지.',
          ], 600),
          cue('eliminate', 'reject:2', [
            '그 설명은 (C)와 (A)에 있어요. 통계가 그보다 먼저 나올 수 없죠.',
            '먼저 나와야 할 것을 뒤로 보낸 첫 등장 역전이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['now 앞에 줄어든 까닭이 먼저 나와야 해요. 첫 등장 역전.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:2', [
            '삼 번은 통계 뒤에 원인 설명을 붙이는 구성처럼 보여요.',
            '근데 이 배열은 (A)로 끝나요. (A)의 끝 문장은?',
            en('they have also created many problems'),
          ], 600),
          cue('eliminate', 'reject:3', [
            '많은 문제를 만들었다, 뒤에 목록이 와야 하는 예고문이에요.',
            '글의 끝줄이 될 수 없는 문장으로 끝낸 끝맺음 위반이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['예고문으로 글을 끝낼 수 없어요. 끝맺음 위반.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:3', [
            '오 번은 (C)를 첫 단락으로 잘 잡았어요. 근데 바로 건강 문제로 넘어갔죠.',
            en('Lack of sufficient physical activity'),
          ], 600),
          cue('eliminate', 'reject:5', [
            '(C) 끝은 현대가 활동을 걷어 냈다는 말이에요. 그걸 항목으로 푸는 게 (A).',
            '(A)가 문제를 예고하고 (B)가 답하죠. 예고와 답을 떼어 놓은 예고–응답 분리예요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['(A)의 예고 없이 곧장 (B)로 갔어요. 예고–응답 분리.'], 400)),
      },
    },
  },
}

// ── M2606#37 R-ORDER ───────────────────────────────────────────
items['M2606#37'] = {
  type_id: 'R-ORDER',
  note: {
    roles: ['given', 'given', 'A', 'A', 'A', 'B', 'B', 'B', 'C', 'C'],
    evidence: [9],
    accept_evidence: [5, 8],
    frame: '실험 시작 → 두 번의 결과 → iteration 첫 등장 → the iteration 조건',
    lureSpots: { 1: [2], 2: [2], 4: [8], 5: [8] },
    lureHow: {
      1: '(A)를 총론처럼 앞에 세웠는데, the iteration 이 받을 첫 등장이 그 앞에 없다',
      2: '(B)의 카오스 결론에 (A)를 붙였는데, iteration 의 첫 등장은 (C)에 있다',
      4: '(C)의 진자 이야기를 주어진 글에 바로 붙였는데, the two occasions 가 가리킬 두 번의 시행이 앞에 없다',
      5: '결과인 (C)를 시행을 시작하는 (B) 앞에 두어, 방법과 결과의 차례를 뒤집었다',
    },
    pairs: {
      answer: [
        { from: 'Release the pendulum', to: '(B) 첫머리', k: '시작', hook: 'Release the pendulum', link: 'a pendulum that swings' },
        { from: 'on the two occasions', to: '(C) 첫머리', k: '결과', hook: 'No matter how much care', link: 'released from the same position' },
        { from: 'generated by iteration', to: '(A) 첫머리', k: '첫 등장', hook: 'the iteration', link: 'generated by iteration' },
      ],
      lures: {
        1: [{ from: 'iteration 첫 등장', to: 'the iteration 먼저', k: '지시', kind: '받을 말 없음', keep: '(A)' }],
        2: [{ from: '(C)에서 첫 등장', to: '(B) 뒤 (A)', k: '첫 등장', kind: '첫 등장 건너뜀', keep: 'chaotic' }],
        4: [{ from: '두 번의 시행 뒤', to: '주어진 글 바로 뒤', k: '고리', kind: '가리킬 것 없음', keep: 'the two occasions' }],
        5: [{ from: '시행 → 결과', to: '결과 → 시행', k: '차례', kind: '차례 뒤집힘', keep: 'pendulum' }],
      },
    },
  },
  case_line: {
    cue: '(C) 끝의 generated by iteration 이 반복을 처음 꺼내야 (A)의 the iteration 이 받을 말이 생긴다',
    evidence: [9],
    quotes: ['generated by iteration'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 주어진 글은 자석 네 개 위에서 흔들리는 진자 장난감이에요.',
        '이 글엔 정관사 하나가 순서를 쥐고 있어요.',
      ]),
      cue('intro', 'ability', [
        '어느 단락이 실험을 시작하고, 어느 단락이 그 결과를 받는지 먼저 봐요.',
        '그리고 the 가 붙은 말이 처음 나온 곳보다 뒤에 서는지 확인해 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:5', [
          en('Release the pendulum'),
          '진자를 놓고 어느 자석에 가는지 보라, 실험이 시작돼요. 장난감 소개 바로 뒤죠.',
          '같은 자리에서 두 번째로 놓으면 곧 완전히 달라진대요.',
        ], 700),
        cue('evidence', 'sentence:8', [
          en('on the two occasions'),
          '두 번의 시행, 앞 단락의 첫 번째와 두 번째를 받아요.',
        ], 600),
        cue('evidence', 'sentence:9', [
          en('generated by iteration'),
          '카오스는 반복이 만든대요. iteration 이 여기서 처음 나와요.',
          '그다음 (A)가 the iteration 으로 받아요.',
        ], 700),
        cue('evidence', 'answer', [
          '실험 시작, 두 번의 결과, 반복의 첫 등장, 그리고 그 반복의 조건. (B), (C), (A), 삼 번이에요.',
          LINE['R-ORDER'],
        ], 900),
      ],
      pauses: [pick([9], 'iteration 이 처음 등장하는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', [
            '일 번 고른 친구들, (A)가 카오스 조건을 설명하니 총론 같았죠.',
            en('the iteration has to be within'),
            '근데 the iteration, 이미 나온 반복이래요.',
'정관사는 앞에서 한 번 소개된 걸 다시 부를 때 써요.',
          ], 600),
          cue('eliminate', 'reject:1', [
            '주어진 글엔 자석과 진자뿐, 반복이란 말이 없어요.',
            '받을 말이 없는데 the 로 시작한 지시어 선행사 없음이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['the iteration 이 받을 말이 앞에 없어요. 지시어 선행사 없음.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', [
            '이 번은 (B)를 잘 잡고, 카오스라는 결론에 (A)의 설명을 바로 붙였어요.',
            en('In order to produce chaos'),
          ], 600),
          cue('eliminate', 'reject:2', [
            '(B)는 움직임이 카오스적이라는 데까지만 말해요.',
'근데 (B)엔 iteration 이 없어요. 처음 나오는 곳은 (C)의 끝이죠.',
'(C)가 반복을 소개하고, 그 반복은 모두 카오스가 아니라고 단서를 달아요.',
            '첫 등장보다 the 가 먼저 와 버린 첫 등장 역전이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['iteration 은 (C)에서 처음 나와요. (A)는 그 뒤예요. 첫 등장 역전.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:8', [
            '사 번 고른 친구들, (C)도 진자 이야기라 장난감 소개에 바로 붙였죠.',
            en('an entirely different set of points'),
            '근데 이 문장 끝을 보면 두 번이라고 해요.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '두 번의 시행은 (B)의 놓아 보기와 다시 놓기예요.',
            '아무리 조심해도 다른 점을 찍는다, 그건 두 번 놓아 본 뒤에야 할 수 있는 말이죠.',
'그 답을 예고보다 먼저 꺼낸 예고–응답 분리예요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['두 번의 시행은 (B)에 있어요. 예고–응답 분리.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:8', [
            '오 번은 결과를 먼저 말하고 방법을 뒤에 붙이는 구성처럼 보여요.',
            en('No matter how much care'),
          ], 600),
          cue('eliminate', 'reject:5', [
            '근데 시행은 (B)의 명령문으로 시작하고, (C)는 그 결과를 받아요.',
            '결과가 시행보다 앞서면 두 번이 무엇인지 사라져요. 시간·열거 순서 역전이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['시행이 먼저, 결과가 뒤예요. 시간·열거 순서 역전.'], 400)),
      },
    },
  },
}

// ── M2606#38 R-INSERT ──────────────────────────────────────────
items['M2606#38'] = {
  type_id: 'R-INSERT',
  note: {
    roles: ['given', 'merit', 'merit', 'merit', 'merit', 'downside', 'downside'],
    evidence: [5],
    accept_evidence: [0, 4],
    frame: '장점 덩어리(끌림 · 두 동기) → also 단점 표제 → 단점 둘',
    lureSpots: { 1: [2], 2: [2, 3], 3: [3, 4], 5: [6] },
    lureHow: {
      1: '긍정 진술 뒤라 역접 But 이 맞아 보이지만, 바로 뒤가 이미 However 로 두 동기를 연다',
      2: '총론인 두 동기 문장과 첫 각론 사이를 갈라, two 가 가리킬 둘이 단점 표제 뒤로 떨어진다',
      3: 'cute 와 beautiful 짝을 이룬 두 동기 문장 사이를 갈라 열거를 끊는다',
      5: '첫 단점이 표제 없이 장점 끝에 붙고, 표제가 단점 하나만 거느리게 된다',
    },
    pairs: {
      answer: [
        { from: 'also have downsides', to: '앞은 장점, 뒤는 단점', k: '앞 고리', hook: 'also', link: 'a self-expressive, or signaling, motivation' },
        { from: 'a lack of sophistication', to: '첫 단점', k: '뒤 고리', hook: 'downsides', link: 'lack of sophistication' },
      ],
      lures: {
        1: [{ from: 'However 가 이미 있음', to: 'But 을 겹침', k: '연결사', kind: '연결사 겹침', keep: 'cute and beautiful designs' }],
        2: [{ from: 'two motivations → 둘', to: '사이를 가름', k: '열거', kind: '총론과 각론 끊김', keep: 'motivations' }],
        3: [{ from: 'cute 동기 · beautiful 동기', to: '사이를 가름', k: '열거', kind: '짝 끊김', keep: 'motivation' }],
        5: [{ from: '단점 표제 → 단점 둘', to: '단점 하나 뒤 표제', k: '표제', kind: '표제 늦음', keep: 'Beautiful-looking designs' }],
      },
    },
  },
  case_line: {
    cue: '장점을 다 말한 뒤 a lack of sophistication 으로 단점이 시작되니, also 단점 표제는 그 바로 앞이다',
    evidence: [5],
    quotes: ['a lack of sophistication'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 주어진 문장에 also 와 downsides 가 있어요.',
        'also 는 앞에 무언가가 이미 있다는 뜻, downsides 는 뒤에 단점이 온다는 뜻이죠.',
      ]),
      cue('intro', 'ability', [
        '그러니 고리가 둘이에요. 앞에는 좋은 점이 끝나 있어야 하고, 뒤에는 단점이 시작돼야 해요.',
        '두 고리가 동시에 걸리는 틈을 찾아봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:2', [
          '먼저 사람들은 귀엽고 예쁜 디자인에 끌린대요. 그리고 However, 동기가 둘로 갈린대요.',
        ], 500),
        cue('evidence', 'sentence:4', [
          '귀여운 건 아끼고 지키려는 마음, 예쁜 건 자신을 드러내려는 마음.',
          en('a self-expressive, or signaling, motivation'),
          '여기까지가 좋은 점 덩어리예요.',
        ], 700),
        cue('evidence', 'sentence:5', [
          en('a lack of sophistication or seriousness'),
          '세련미가 없다, 성능 기대를 낮춘다. 갑자기 단점이에요.',
          '그런데 단점이 온다는 표제 없이 시작하죠? // 그 표제가 주어진 문장이에요.',
        ], 700),
        cue('evidence', 'answer', [
          '앞에 장점, 뒤에 단점, 두 고리가 다 걸리는 사 번이에요.',
          LINE['R-INSERT'],
        ], 900),
      ],
      pauses: [pick([5], '처음으로 단점을 말하는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', [
            '일 번 고른 친구들, 앞이 좋다는 말이니 But 으로 뒤집기 딱 좋아 보였죠.',
            en('However, cute and beautiful designs'),
            '근데 바로 뒤가 이미 However 예요.',
          ], 600),
          cue('eliminate', 'reject:1', [
            'But 과 However 가 한 자리에 겹쳐요. 게다가 However 뒤는 단점이 아니라 두 동기예요.',
            '역접끼리 부딪친 연결사 방향 충돌이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['바로 뒤에 이미 However 가 서 있어요. 연결사 방향 충돌.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', [
            '이 번은 앞 문장 주어가 주어진 문장과 똑같아서 끌려요.',
            en('two very different motivations'),
            '근데 두 동기라고 했으면 바로 뒤에 둘이 나와야죠.',
          ], 600),
          cue('eliminate', 'reject:2', [
            '귀여운 쪽, 예쁜 쪽, 두 문장이 곧장 이어져요.',
            '총론과 첫 항목 사이를 갈라 버린 열거·병렬 절단이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['두 동기 바로 뒤에 둘이 와야 해요. 열거·병렬 절단.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', [
            '삼 번 고른 친구들, 앞은 cute, 뒤는 beautiful 이라 화제가 갈리는 자리 같았죠.',
            en('elicits a nurturing motivation'),
          ], 600),
          cue('eliminate', 'reject:3', [
            '근데 두 문장은 같은 틀로 짝지어진 항목이에요. 무엇이 어떤 동기를 끌어낸다.',
            '귀여운 쪽 동기, 예쁜 쪽 동기, 나란히 서야 two 가 채워져요.',
'짝 한가운데를 끊은 열거·병렬 절단이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['같은 틀의 두 동기 사이를 끊었어요. 열거·병렬 절단.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:6', [
            '오 번은 뒤 문장도 단점이라 그 앞에 표제를 두면 맞아 보여요.',
            en('may not attract attention over time'),
          ], 600),
          cue('eliminate', 'reject:5', [
            '근데 그러면 세련미 부족이라는 첫 단점이 표제 없이 장점 끝에 섞여요.',
            '표제가 단점 하나만 거느리죠. 총론이 각론 뒤로 밀린 총론-각론 역전이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['첫 단점이 표제 없이 나와요. 총론-각론 역전.'], 400)),
      },
    },
  },
}

module.exports = items
