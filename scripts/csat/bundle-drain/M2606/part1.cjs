// scripts/csat/bundle-drain/M2606/part1.cjs — M2606 18~24 item-v1 작성본(값은 지문 · 최신 발행 분석에서만)
const { en, cue, frag, LINE, pick, bind } = require('./common.cjs')
const items = {}

// ── M2606#18 R-PURPOSE ─────────────────────────────────────────
items['M2606#18'] = {
  type_id: 'R-PURPOSE',
  note: {
    roles: ['background', 'background', 'background', 'speech_act', 'support', 'speech_act', 'closing'],
    evidence: [3],
    support: [5],
    speechAct: '문의',
    lureSpots: { 2: [2, 4], 3: [1], 4: [1], 5: [0] },
    lureHow: {
      2: '광산에서 일했다는 경력 문장을 지원서처럼 읽게 두고, 자리가 있는지 묻는 물음을 근무 지원으로 바꿨다',
      3: '전시품 목록을 기부 요청으로 이어 붙였는데, 편지에는 무언가를 내 달라는 말이 없다',
      4: '전시품 목록에 실제로 있는 tools 하나를 붙잡아, 없는 설명서 요청을 만들었다',
      5: '전시를 보고 온 관람객을, 전시를 소개하는 쪽으로 바꿨다',
    },
    pairs: {
      answer: [
        { from: 'I’m wondering if there are', to: '있는지 문의하려고', k: '서술어' },
        { from: 'volunteer guide positions', to: '안내자로 자원봉사를 할 자리', k: '목적어' },
        { from: 'Again', to: '같은 물음을 한 번 더', k: '되풀이' },
      ],
      lures: {
        2: [{ from: '자리가 있는지 묻는다', to: '경력자 모집에 지원', k: '서술어', kind: '행위 바뀜', keep: 'mining industry' }],
        3: [{ from: '전시가 생생했다는 감상', to: '예술품 기부 부탁', k: '목적어', kind: '요청 새로 만듦', keep: 'pictures, tools' }],
        4: [{ from: '전시품 목록의 tools', to: '도구 사용 설명서 요청', k: '목적어', kind: '목적어 바뀜', keep: 'tools' }],
        5: [{ from: '전시를 보고 온 사람', to: '전시를 소개하는 사람', k: '주체', kind: '주체 뒤집힘', keep: 'exhibition' }],
      },
    },
  },
  case_line: {
    cue: 'I’m wondering if 로 안내 자원봉사 자리가 있는지 묻고, Again 으로 같은 물음을 되풀이한다',
    evidence: [3, 5],
    quotes: ['I’m wondering if', 'Again'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 편지 목적 문제에서 경력 얘기가 길면 「아, 지원서구나.」 하기 쉬워요.',
        '이 편지도 중간에 금광에서 일했다는 말이 나와요.',
        '그럼 지원이다? // 그 경력을 왜 꺼냈는지부터 봐야죠.',
      ]),
      cue('intro', 'ability', [
        '볼 건 하나예요. 글쓴이가 상대에게 무엇을 해 달라고 하는지.',
        '지나간 일을 말하는 문장과 부탁하는 문장을 갈라서 읽어 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:0', [
          '편지는 전시를 보고 왔다는 말로 시작해요.',
          en('I recently visited'),
          '이미 일어난 일이죠. 배경이에요.',
        ], 600),
        cue('evidence', 'sentence:3', [
          '이제 방향이 바뀌어요.',
          en('I’m wondering if there are'),
          '자리가 있는지 궁금하다, 상대에게 묻는 말이에요.',
          '무슨 자리? // 이 전시의 자원봉사 안내자 자리.',
        ], 700),
        cue('evidence', 'sentence:5', [
          en('Again'),
          '하고 같은 물음을 한 번 더 해요. 자리가 있는지 알려 달라.',
          '묻는 말이 두 번, 다른 부탁은 한 줄도 없어요.',
        ], 600),
        cue('evidence', 'answer', [
          '그래서 이 편지는 안내 자원봉사 자리가 남았는지 묻는 편지예요.',
          LINE['R-PURPOSE'],
        ], 900),
      ],
      pauses: [pick([3], '글쓴이가 상대에게 처음으로 묻는 문장을 짚어 보세요')],
    },
    lures: {
      2: {
        long: frag(
          cue('trap', 'sentence:2', [
            '이 번 고른 친구들, 왜 골랐는지 알아요.',
            en('worked in the mining industry'),
            '「광산에서 일했대, 경력자 지원이네.」 이랬죠?',
          ], 600),
          cue('trap', 'sentence:4', [
            en('I can share my experiences'),
            '경험을 나눌 수 있다는 말도 자기소개처럼 들려요.',
            '근데 지원한다는 말이 어디 있어요? // 없어요. 경력은 물음에 붙인 이유예요.',
          ], 500),
          cue('eliminate', 'reject:2', [
            '출제자가 뭘 했어? // 자원봉사 자리를 근무 자리로 바꿔 끼웠어요. 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(
          cue('eliminate', 'reject:2', ['광산 경력은 묻는 이유일 뿐, 지원한다는 말은 없어요. 어휘 함정.'], 400),
        ),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:1', [
            '삼 번 고른 친구들, 전시품 목록을 보고 기부를 떠올렸죠.',
            en('pictures, tools, and historical documents'),
            '이 문장은 전시가 생생했다는 감상이에요.',
          ], 600),
          cue('eliminate', 'reject:3', [
            '작품을 내 달라는 부탁, 편지 어디에 있어요? // 아무 데도 없어요.',
            '편지에 없는 요청을 새로 지어낸 선지, 무관이에요.',
            '부탁하는 자리는 자원봉사 자리를 묻는 두 문장뿐이죠.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['전시품은 감상의 재료, 기부해 달라는 말은 없어요. 무관.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:1', [
            '사 번은 지문에 실제로 있는 낱말 때문에 끌려요.',
            en('tools'),
            '거기에 광산 경력까지 붙으니 도구 설명서가 그럴듯하죠.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '근데 이 tools 는 전시품 목록의 한 칸이에요.',
            '설명서를 보내 달라는 말은 편지에 한 줄도 없어요.',
            '맞는 낱말 하나에 없는 요청을 붙였죠. 부분 사실이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['tools 는 전시품 이름, 설명서를 달라는 말은 없어요. 부분 사실.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:0', [
            '오 번 고른 친구들은 편지 첫머리가 전시 얘기라서 소개문으로 읽었죠.',
            en('I recently visited'),
            '근데 이 사람이 뭘 했대요? // 다녀왔대요. 관람객이에요.',
          ], 600),
          cue('eliminate', 'reject:5', [
            '전시 주제를 알리는 건 전시를 연 재단이 할 일이죠.',
            '보러 간 사람을 전시를 여는 사람으로 바꿨어요. 주체 역전이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['글쓴이는 전시를 본 관람객, 소개할 사람이 아니에요. 주체 역전.'], 400)),
      },
    },
  },
}

// ── M2606#19 R-MOOD ────────────────────────────────────────────
items['M2606#19'] = {
  type_id: 'R-MOOD',
  note: {
    evidence: [7, 8],
    support: [2, 3],
    lureSpots: { 2: [4, 5], 3: [6], 4: [0], 5: [8] },
    lureHow: {
      2: '입질이 없다는 혼잣말까지만 읽게 해, 줄이 당긴 뒤의 장면을 빼고 낙담으로 끝나는 글처럼 보이게 했다',
      3: '팽팽해진 것은 낚싯줄인데, tense 를 사람의 긴장으로 읽게 해 뒤 심경을 불안으로 바꿨다',
      4: '좋은 낚시터라는 첫 문장을 기대에 찬 출발로 읽게 해, 앞뒤 감정의 방향을 거꾸로 세웠다',
      5: '뒤 감정의 방향은 맞지만, 눈이 커지고 심장이 빨라지는 반응을 흡족함 정도로 낮췄다',
    },
    pairs: {
      answer: [
        { from: 'With a deep sigh', to: '실망', k: '앞 감정' },
        { from: 'the fishing line suddenly became tense', to: '전환', k: '사건' },
        { from: 'beat faster with excitement', to: '짜릿함', k: '뒤 감정' },
      ],
      lures: {
        2: [{ from: '줄이 당긴 뒤 흥분', to: '낙담', k: '뒤 감정', kind: '결말 빠짐', keep: 'not a single one' }],
        3: [{ from: '낚싯줄이 팽팽', to: '사람이 불안', k: '주어', kind: '주어 바뀜', keep: 'tense' }],
        4: [{ from: '실망 → 흥분', to: '기쁨 → 지루함', k: '방향', kind: '방향 뒤집힘', keep: 'best fishing spots' }],
        5: [{ from: '심장이 빨라지는 흥분', to: '흡족함', k: '강도', kind: '강도 낮춤', keep: '좋은 쪽 감정' }],
      },
    },
    typeScene: {
      kind: 'mood',
      before: { feel: '실망', clues: ['With a deep sigh', 'was fading'] },
      turn: 'the fishing line suddenly became tense',
      after: { feel: '짜릿한 흥분', clues: ['excitedly', 'heart began to beat faster'] },
    },
  },
  case_line: {
    cue: '한숨과 시드는 꿈으로 가라앉던 마음이 줄이 당기자 heart began to beat faster 로 치솟는다',
    evidence: [8],
    quotes: ['heart began to beat faster'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 심경 문제는 감정 낱말 하나만 잡으면 반쪽만 맞혀요.',
        '이 글은 호숫가에서 혼자 낚시하는 장면이에요.',
        '감정이 언제 바뀌어요? // 무슨 일이 생기는 그 순간이죠.',
      ]),
      cue('intro', 'ability', [
        '그 순간을 경계로 앞쪽 표현, 뒤쪽 표현을 따로 모읍시다.',
        '그리고 뒤쪽은 얼마나 센 감정인지까지 재 보세요.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:2', [
          '앞쪽부터. 줄이 꿈쩍도 안 하니까 이렇게 해요.',
          en('With a deep sigh'),
          '깊은 한숨. 큰 물고기를 잡겠다는 꿈도 시들어 가요.',
        ], 600),
        cue('evidence', 'sentence:6', [
          '그러다 포기하고 가려던 바로 그때.',
          en('suddenly became tense'),
          '줄이 팽팽해져요. 여기가 사건이 바뀌는 지점이에요.',
        ], 600),
        cue('evidence', 'sentence:8', [
          en('Her eyes widened'),
          '눈이 커지고 심장이 빨리 뛰어요. 그냥 좋은 게 아니라 짜릿한 거예요.',
          '앞은 실망, 뒤는 몸이 먼저 반응하는 흥분.',
        ], 700),
        cue('evidence', 'answer', [
          '실망에서 짜릿함으로, 강도까지 맞는 짝은 일 번이에요.',
          LINE['R-MOOD'],
        ], 900),
      ],
      pauses: [pick([7, 8], '뒤 감정의 세기를 보여 주는 문장을 짚어 보세요')],
    },
    lures: {
      2: {
        long: frag(
          cue('trap', 'sentence:4', [
            '이 번 고른 친구들, 이 혼잣말에서 읽기를 멈췄죠.',
            en('I can’t believe'),
            '「아직 한 마리도 못 잡았네, 의욕 없고 낙담했구나.」',
          ], 600),
          cue('trap', 'sentence:5', [
            en('Not a single one'),
            '여기서 끝나면 낙담이 맞아 보여요. 근데 글이 아직 남았어요.',
            '줄이 당기고, 심장이 뛰고, 활짝 웃어요.',
          ], 500),
          cue('eliminate', 'reject:2', ['끝 장면을 안 읽고 고른 거예요. 결말 미독.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['혼잣말 뒤에 줄이 당기는 장면이 남아 있어요. 결말 미독.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:6', [
            '삼 번 고른 친구들, 이 낱말에 걸렸죠.',
            en('became tense'),
            '「Jessie 가 긴장했구나, 불안하네.」 그렇게 읽었죠?',
            '근데 팽팽해진 게 누구예요? // 낚싯줄이에요.',
          ], 600),
          cue('eliminate', 'reject:3', [
            '바로 뒤 Jessie 는 신이 나서 낚싯대를 붙잡아요.',
            '질투할 상대도 지문에 없어요. 낱말 뜻만 끌어온 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['tense 는 낚싯줄 이야기, 사람이 불안한 게 아니에요. 어휘 함정.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:0', [
            '사 번 고른 친구들은 첫 문장을 신나는 출발로 읽었어요.',
            en('the best fishing spots'),
            '「최고의 자리에 앉았으니 기뻤겠지.」',
          ], 600),
          cue('eliminate', 'reject:4', [
            '근데 바로 다음이 but, 줄이 꿈쩍도 안 했대요.',
            '처음은 가라앉고, 끝은 활짝 웃어요.',
            '방향을 통째로 거꾸로 세웠죠. 반대 진술이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['한숨으로 시작해 미소로 끝나요. 방향이 거꾸로, 반대 진술.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:8', [
            '오 번은 뒤쪽 방향이 맞아서 끝까지 남아요.',
            en('heart began to beat faster'),
            '큰 고기를 잡았으니 흡족하다, 그럴듯하죠?',
          ], 600),
          cue('eliminate', 'reject:5', [
            '근데 눈이 커지고 심장이 뛰는 건 흡족함보다 훨씬 세요.',
            '앞쪽 안도도 지문에 없어요. 안도할 일이 하나도 없었죠.',
            '뒤쪽만 반쯤 맞은 부분 사실이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['안도할 일이 없었고, 뒤쪽은 흡족함보다 센 흥분. 부분 사실.'], 400)),
      },
    },
  },
}

// ── M2606#20 R-CLAIM ───────────────────────────────────────────
items['M2606#20'] = {
  type_id: 'R-CLAIM',
  note: {
    roles: ['background', 'background', 'example', 'concession', 'claim', 'example', 'support', 'claim'],
    evidence: [7],
    support: [4],
    frame: '양보(어느 정도 쓸모) → however 문제 → then 처방',
    lureSpots: { 1: [2], 3: [3], 4: [4], 5: [1] },
    lureHow: {
      1: '발표 중 컴퓨터가 멈추는 예시에서 연습이라는 흔한 처방을 끌어냈는데, 지문의 처방은 걱정을 멈추는 것이다',
      3: '상황을 미리 생각해 보는 일이 어느 정도 쓸모 있다는 양보를, 계획을 세우라는 주장으로 키웠다',
      4: '넘치는 것을 버리라는 틀은 같게 두고, 넘치는 대상을 걱정에서 결과에 대한 집착으로 넓혔다',
      5: '걱정이 언제 생기는지 설명한 문장을, 원인을 살피라는 처방으로 바꿨다',
    },
    pairs: {
      answer: [
        { from: 'It is worth making', to: '말아야 한다', k: '판단' },
        { from: 'stop worrying endlessly', to: '지나치게 걱정하지', k: '행동' },
        { from: 'events you may not experience', to: '일어날 것 같지 않은 일', k: '대상' },
      ],
      lures: {
        1: [{ from: '걱정의 예시', to: '연습을 많이 하라', k: '처방', kind: '처방 바꿈', keep: 'presentation' }],
        3: [{ from: '어느 정도 쓸모', to: '계획을 세워야 한다', k: '판단', kind: '양보를 주장으로', keep: 'potential scenarios' }],
        4: [{ from: '넘치는 걱정', to: '결과에 대한 집착', k: '대상', kind: '대상 넓힘', keep: '과도한 것을 버린다' }],
        5: [{ from: '걱정이 생기는 때', to: '원인을 살펴라', k: '처방', kind: '처방 바꿈', keep: 'worry' }],
      },
    },
    typeScene: {
      kind: 'claim',
      problem: '겪지 않을 수도 있는 일로 끝없이 걱정한다',
      judge: 'It is worth making a conscious effort',
      dir: '그런 걱정을 의식적으로 멈추려 애써야 한다',
      choice: '일어날 것 같지 않은 일에 대해 지나치게 걱정하지 말아야 한다.',
    },
  },
  case_line: {
    cue: 'then 뒤 worth making a conscious effort 로, 겪지 않을 일에 대한 끝없는 걱정을 멈추라고 판단한다',
    evidence: [7],
    quotes: ['worth making a conscious effort'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 걱정을 다룬 글이라고 걱정에 관한 좋은 말을 고르면 안 돼요.',
        '이 글은 걱정이 정상이라는 말로 시작해요. 그럼 걱정해도 된다는 글일까요?',
        '아니죠. 중간에 방향이 꺾여요.',
      ]),
      cue('intro', 'ability', [
        '볼 건 필자가 해야 한다고 판단하는 문장, 그리고 그 대상이에요.',
        '어떤 걱정을 두고 한 말인지까지 맞대 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:3', [
          en('To some extent'),
          '어느 정도는 상황을 미리 그려 보는 게 도움이 된대요. 양보예요.',
        ], 500),
        cue('evidence', 'sentence:4', [
          '그런데 however 가 나와요.',
          en('exceed our control'),
          '걱정이 통제를 넘으면 쓸데없는 고통이 된대요. 문제가 여기서 섰어요.',
        ], 600),
        cue('evidence', 'sentence:7', [
          '그래서 then 으로 내린 판단.',
          en('worth making a conscious effort'),
          '무엇을 하려고? // 겪지 않을 수도 있는 일로 끝없이 걱정하는 걸 멈추려고.',
        ], 700),
        cue('evidence', 'answer', [
          '대상은 아직 안 일어난 일, 방향은 걱정을 멈추는 쪽. 이 번이 그대로예요.',
          LINE['R-CLAIM'],
        ], 900),
      ],
      pauses: [pick([7], '필자가 해야 한다고 판단하는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', [
            '일 번 고른 친구들, 이 예시에서 출발했죠.',
            en('during an important presentation'),
            '「발표, 긴장, 실수. 연습해야지.」 연상이 줄줄 이어져요.',
          ], 600),
          cue('eliminate', 'reject:1', [
            '근데 이 문장은 걱정이 어떤 건지 보여 주는 예일 뿐이에요.',
            '연습하라는 말은 지문에 없고, 끝에서 내린 처방은 걱정을 멈추는 거죠.',
            '지문이 다루지 않는 처방, 무관이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['발표는 걱정의 예일 뿐, 연습하라는 처방은 없어요. 무관.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', [
            '삼 번 고른 친구들, 이 문장을 계획 세우기로 읽었죠.',
            en('thinking through potential scenarios'),
            '「시나리오를 짜 두라는 거네.」 그럴듯해요.',
          ], 600),
          cue('eliminate', 'reject:3', [
            '근데 앞에 To some extent, 어느 정도라고 깎아 뒀어요.',
            '그리고 바로 however 로 넘어가죠. 필자가 밀어붙이는 말이 아니에요.',
            '시나리오를 계획이라는 다른 말로 바꿔 읽게 한 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['미리 그려 보기는 어느 정도의 양보, 계획 세우라는 주장이 아니에요. 어휘 함정.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', [
            '사 번은 틀이 닮아서 끌려요.',
            en('exceed our control'),
            '「넘치는 걸 버려라, 같은 말이네.」',
          ], 600),
          cue('eliminate', 'reject:4', [
            '근데 넘치는 게 뭐예요? // 걱정이에요. 결과에 대한 집착이 아니죠.',
            '일의 과정을 즐기라는 목적도 지문에 없어요.',
            '걱정 이야기를 집착 전반으로 넓혔어요. 범위 과대예요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['넘치는 건 걱정, 결과 집착으로 넓힌 범위 과대.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:1', [
            '오 번 고른 친구들, 걱정이 언제 생기는지 설명하는 이 문장을 봤죠.',
            en('activated in anticipation'),
            '「원인을 따져 보라는 거구나.」 성숙한 처방처럼 들려요.',
          ], 600),
          cue('eliminate', 'reject:5', [
            '근데 필자가 원인을 파 보라고 한 적 있어요? // 없어요.',
            '이 문장은 걱정이 앞날을 내다볼 때 생긴다는 설명이에요.',
            '지문에 없는 처방을 들였죠. 무관이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['걱정이 생기는 때를 설명했을 뿐, 원인을 살피라는 말은 없어요. 무관.'], 400)),
      },
    },
  },
}

// ── M2606#21 R-IMPLY ───────────────────────────────────────────
items['M2606#21'] = {
  type_id: 'R-IMPLY',
  note: {
    roles: ['claim', 'support', 'claim', 'example', 'example', 'example', 'example', 'claim', 'example', 'summary', 'underline'],
    evidence: [9],
    support: [0],
    frame: '사례(비교 · 환경) → In all these cases 정리 → If 로 밑줄에 적용',
    lureSpots: { 1: [3, 5], 2: [9], 4: [2], 5: [8] },
    lureHow: {
      1: '나와 파트너를 견주는 사례를 사람마다 다르다는 결론으로 바꿨는데, 지문은 개인차를 말하지 않는다',
      2: '내 공으로 돌릴 수 없다는 판단을 꾸준한 노력의 결과라는 말로 뒤집었다',
      4: '비교 · 파트너라는 낱말은 그대로 두고, 착각의 원천이라는 말을 의욕이 꺾인다는 말로 바꿨다',
      5: '그날의 과제라는 말에서 높은 목표가 실력을 키운다는 익숙한 조언으로 넘어갔다',
    },
    pairs: {
      answer: [
        { from: 'not based on something', to: 'unreliable', k: '판단' },
        { from: 'take credit for', to: 'the pride you take', k: '대상' },
        { from: 'grounded in fiction', to: '믿을 수 없다', k: '비유 풀이' },
      ],
      lures: {
        1: [{ from: '외부 요인의 착각', to: '사람마다 다른 지각', k: '쟁점', kind: '쟁점 바꿈', keep: 'partner' }],
        2: [{ from: '내 공이 아니다', to: '꾸준한 노력의 결과', k: '판단', kind: '판단 뒤집힘', keep: 'self-confidence' }],
        4: [{ from: '착각의 원천', to: '의욕을 꺾는다', k: '결과', kind: '결과 바꿈', keep: 'comparison' }],
        5: [{ from: '그날의 과제', to: '야심 찬 목표', k: '대상', kind: '상식 끼어듦', keep: 'objective' }],
      },
    },
  },
  case_line: {
    cue: 'In all these cases 로 사례를 접고 내 공이 아니라고 하니, 거기서 생긴 자부심엔 근거가 없다',
    evidence: [9],
    quotes: ['In all these cases'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 밑줄이 글 맨 끝 문장이에요. 그럼 풀이는 어디 있을까요?',
        '바로 앞에서 사례를 한꺼번에 접는 문장이 있어요.',
        '이 글은 암벽 등반 실력으로 자존감을 세우는 이야기예요.',
      ]),
      cue('intro', 'ability', [
        '사례들이 공통으로 말하는 것 하나를 찾고, 밑줄의 비유를 그 말로 걷어 내 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:4', [
          '사례 하나. 파트너가 컨디션이 나빠서 내가 잘한 것처럼 느꼈어요.',
          en('no better than usual'),
          '실제로는 평소와 같았대요.',
        ], 500),
        cue('evidence', 'sentence:8', [
          '사례 또 하나. 습도가 낮아서 과제를 해냈어요.',
          '내 실력이 아니라 날씨 덕이었죠.',
        ], 500),
        cue('evidence', 'sentence:9', [
          en('In all these cases'),
          '이 사례 전부를 한 문장으로 접어요.',
          en('not based on something'),
          '좋은 기분도 나쁜 기분도 내 공으로 돌릴 수 있는 게 아니래요.',
        ], 700),
        cue('evidence', 'answer', [
          '그러니 거기서 올라간 자존감은 허구 위에 선 것, 성취에 대한 자부심을 믿을 수 없다는 뜻이에요. 삼 번.',
          LINE['R-IMPLY'],
        ], 900),
      ],
      pauses: [pick([9], '앞 사례를 한꺼번에 접는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:3', [
            '일 번 고른 친구들, 나와 파트너를 견주는 사례를 봤죠.',
            en('having an off day'),
            '「사람마다 느끼는 게 다르구나.」 그렇게 넘어갔어요.',
          ], 600),
          cue('eliminate', 'reject:1', [
            '근데 이 글이 말하는 건 개인차가 아니라, 바깥 요인이 판단을 흐린다는 거예요.',
            '자기 성장을 다르게 느낀다는 말은 어디에도 없어요. 무관이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['사례의 쟁점은 바깥 요인, 사람마다 다르다는 말은 없어요. 무관.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:9', [
            '이 번은 자신감과 노력이라는 좋은 말로 끌어요.',
            en('something you can take credit for'),
            '근데 이 앞에 뭐가 붙어 있어요? // not based on.',
          ], 600),
          cue('eliminate', 'reject:2', [
            '지문은 내 공이 아니라고 했는데, 선지는 꾸준한 노력의 결과래요.',
            '판단을 정면으로 뒤집었어요. 반대 진술이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['내 공이 아니라는 말을 노력의 결과로 뒤집었어요. 반대 진술.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:2', [
            '사 번은 지문 낱말이 제일 많이 겹쳐요. 비교, 파트너, 성과.',
            en('Comparison is one source of illusion'),
            '근데 비교가 뭐래요? // 착각의 원천이래요.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '의욕이 꺾인다는 말은 지문에 없어요.',
            '게다가 비교는 날씨 같은 다른 요인과 나란한 사례 하나일 뿐이죠.',
            '소재는 맞고 결론을 바꾼 부분 사실이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['비교는 착각의 원천일 뿐, 의욕 얘기는 없어요. 부분 사실.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:8', [
            '오 번 고른 친구들, 이 낱말을 목표로 읽었죠.',
            en('your day’s objective'),
            '「높은 목표가 실력을 키운다.」 익숙한 조언이에요.',
          ], 600),
          cue('eliminate', 'reject:5', [
            '근데 이건 그날 해낸 과제일 뿐, 목표를 높이 잡으라는 말이 아니에요.',
            '지문에 없는 조언을 상식으로 채웠어요. 지문 밖 상식이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['그날의 과제를 야심 찬 목표로 키운 지문 밖 상식.'], 400)),
      },
    },
  },
}

// ── M2606#22 R-GIST ────────────────────────────────────────────
items['M2606#22'] = {
  type_id: 'R-GIST',
  note: {
    roles: ['claim', 'definition', 'support', 'example', 'example', 'claim'],
    evidence: [5],
    support: [1],
    frame: '구분(정보 ≠ 의미) → 정의(의미 = 해석) → 예시 → 해석이 중심',
    lureSpots: { 2: [1, 3], 3: [2], 4: [4], 5: [5] },
    lureHow: {
      2: '정보를 설명하는 수식절의 probability 와 동전 예시를 붙잡아, 확률로 앞날을 내다본다는 말로 옮겼다',
      3: '정의가 모든 종류의 정보에 들어맞는다는 말을 정보의 양 이야기로 읽게 했다',
      4: '사람들이 내놓는 두 해석 중 하나인 속임수를 진위 판별과 출처 확인으로 바꿨다',
      5: '해석을 모든 일의 중심에 둔 결론을, 해석이 의미를 비튼다는 부정적 결론으로 뒤집었다',
    },
    pairs: {
      answer: [
        { from: 'the latter refers to the interpretation', to: '의미는 해석', k: '정의' },
        { from: 'Interpretation is at the core', to: '해석함으로써', k: '중심' },
      ],
      lures: {
        2: [{ from: '정보를 꾸미는 probability', to: '확률로 예측', k: '주장', kind: '낱말 옮김', keep: 'probability' }],
        3: [{ from: '모든 종류에 적용', to: '정보의 양이 많으면', k: '쟁점', kind: '상식 끼어듦', keep: 'any type of information' }],
        4: [{ from: '해석 중 하나인 속임수', to: '출처 확인', k: '쟁점', kind: '쟁점 바꿈', keep: 'cheating' }],
        5: [{ from: '해석이 중심', to: '해석이 왜곡', k: '방향', kind: '방향 뒤집힘', keep: 'feel' }],
      },
    },
  },
  case_line: {
    cue: '정보와 의미를 가른 뒤 의미를 해석으로 정의하고, Interpretation is at the core 로 해석을 중심에 둔다',
    evidence: [5],
    quotes: ['Interpretation is at the core'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 이 글 첫 문장이 둘을 갈라놓아요. 정보와 의미는 다르다.',
        '그럼 뒤에서 할 일은 뭐다? // 둘이 어떻게 다른지 밝히는 거죠.',
        '중간에 동전 던지기 예시가 끼어 있어요.',
      ]),
      cue('intro', 'ability', [
        '예시에 끌려가지 말고, 필자가 끝에서 다시 돌아오는 낱말을 잡아 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:0', [
          en('not the same thing'),
          '정보와 의미는 같은 게 아니래요.',
        ], 500),
        cue('evidence', 'sentence:1', [
          '정보는 해석 안 된 자료, 그리고 의미는?',
          en('the latter refers to the interpretation'),
          '의미는 자료를 해석한 것이래요.',
        ], 600),
        cue('evidence', 'sentence:4', [
          '동전 예시도 마찬가지. 계속 이기는 사람을 보면 운이다, 속임수다, 하고 해석해요.',
          '같은 결과를 두고도 사람이 뜻을 붙이는 거죠.',
        ], 500),
        cue('evidence', 'sentence:5', [
          en('Interpretation is at the core'),
          '해석이 우리가 하고 느끼는 모든 것의 한가운데래요.',
        ], 600),
        cue('evidence', 'answer', [
          '해석이 의미를 낳는다, 주체도 범위도 맞는 건 일 번이에요.',
          LINE['R-GIST'],
        ], 900),
      ],
      pauses: [pick([5], '필자가 끝에서 해석을 어디에 두는지 말하는 문장을 짚어 보세요')],
    },
    lures: {
      2: {
        long: frag(
          cue('trap', 'sentence:1', [
            '이 번 고른 친구들, 이 낱말 봤죠.',
            en('probability'),
            '「확률 얘기네.」 동전 던지기까지 나오니까 더 그래 보여요.',
          ], 600),
          cue('trap', 'sentence:3', [
            en('three heads in a row'),
            '근데 이 예시의 결말이 뭐예요? // 확률 계산이 아니라 해석해요.',
          ], 500),
          cue('eliminate', 'reject:2', ['앞날을 예측한다는 말도 없어요. 낱말만 빌려 온 어휘 함정이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['확률은 정보를 꾸미는 말일 뿐, 예측 얘기는 없어요. 어휘 함정.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:2', [
            '삼 번 고른 친구들, 이 구절을 양으로 읽었죠.',
            en('any type of information'),
            '「정보가 넘쳐나면 분석이 어렵다.」 흔히 듣는 말이에요.',
          ], 600),
          cue('eliminate', 'reject:3', [
            '근데 이 문장은 앞의 정의가 어떤 정보에도 들어맞는다는 말이에요.',
            '양이 많다는 말은 한 번도 없어요. 지문 밖 상식이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['모든 종류에 들어맞는다는 말을 양으로 읽은 지문 밖 상식.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', [
            '사 번은 속임수라는 말에 끌려요.',
            en('undetectable cheating'),
            '「진짜인지 가짜인지 가리는 글이구나, 출처를 봐야지.」',
          ], 600),
          cue('eliminate', 'reject:4', [
            '근데 속임수는 사람들이 내놓는 해석 둘 중 하나예요.',
            '출처를 확인하라는 말은 지문 어디에도 없어요. 무관이에요.',
          '운인지 속임수인지 정하는 것도 결국 해석이죠.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['속임수는 해석의 한 예일 뿐, 출처 확인 얘기는 없어요. 무관.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:5', [
            '오 번 고른 친구들, 끝 문장의 이 낱말을 감정으로 읽었죠.',
            en('think about, and feel'),
            '「감정이 끼면 의미가 비뚤어진다.」 그럴듯한 경고예요.',
          ], 600),
          cue('eliminate', 'reject:5', [
            '근데 필자는 해석을 모든 것의 한가운데에 놓았어요.',
            '좋은 자리를 준 걸 비튼다고 뒤집었어요. 반대 진술이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['해석을 중심에 둔 결론을 왜곡으로 뒤집은 반대 진술.'], 400)),
      },
    },
  },
}

// ── M2606#23 R-TOPIC ───────────────────────────────────────────
items['M2606#23'] = {
  type_id: 'R-TOPIC',
  note: {
    roles: ['claim', 'support', 'support', 'support', 'problem', 'concession', 'concession', 'concession', 'claim', 'support'],
    evidence: [8],
    support: [9, 0],
    frame: '난점 셋(Admittedly · Also · And) → But 으로 뒤집기',
    lureSpots: { 1: [9], 2: [9], 4: [9], 5: [3] },
    lureHow: {
      1: '정리를 주는 쪽이 필기하는 학생인데, 토론 절차 자체를 바로잡자는 말로 주체를 바꿨다',
      2: '토론에서 내 의견을 말할 준비를, 청중 앞 발표 기술로 바꿨다',
      4: '필기의 효용이 모두 토론 중의 일인데, 수업 뒤 복습이라는 익숙한 쓰임을 끌어왔다',
      5: '의견을 찾고 드러내는 수단으로 한 번 나온 글쓰기를, 브레인스토밍과 글쓰기 과제로 바꿨다',
    },
    pairs: {
      answer: [
        { from: 'it is also important', to: 'significance', k: '관점' },
        { from: 'note taking in discussions', to: 'note taking ... in discussion', k: '대상' },
        { from: 'keep you active and alert', to: 'active engagement', k: '범위' },
      ],
      lures: {
        1: [{ from: '학생이 스스로 정리', to: '토론 절차 표준화', k: '주체', kind: '주체 바뀜', keep: 'organization' }],
        2: [{ from: '토론에서 말하기', to: '대중 연설', k: '대상', kind: '대상 바꿈', keep: 'speak' }],
        4: [{ from: '토론 중 효용', to: '수업 뒤 복습', k: '때', kind: '상식 끼어듦', keep: 'notes' }],
        5: [{ from: '의견을 드러내는 수단', to: '글쓰기 과제 아이디어', k: '대상', kind: '화제 바꿈', keep: 'writing' }],
      },
    },
  },
  case_line: {
    cue: '토론 중 받아 적기 어려운 이유를 셋 늘어놓은 뒤 But 으로 not only manageable 이라 뒤집는다',
    evidence: [8],
    quotes: ['not only manageable'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 이 글 중간에는 어렵다는 말이 세 번이나 이어져요.',
        '그럼 필자 생각이 어렵다는 쪽일까요? // 그 셋을 한 낱말로 뒤집는 자리가 있어요.',
      ]),
      cue('intro', 'ability', [
        '수업 토론에서 펜을 내려놓는 학생들 얘기예요.',
        '뒤집는 표지를 찾고, 그 뒤 문장이 무엇을 왜 중요하다고 하는지 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:0', [
          en('an active participant'),
          '토론의 목적은 적극적인 참여자가 되는 거래요.',
        ], 500),
        cue('evidence', 'sentence:5', [
          en('Admittedly'),
          '인정하는 말로 난점이 시작돼요. 토론은 강의보다 받아 적기 어렵대요.',
          '이어서 Also, And 로 난점이 더 붙어요.',
        ], 600),
        cue('evidence', 'sentence:8', [
          '그리고 But.',
          en('not only manageable'),
          '해낼 수 있을 뿐 아니라 중요하기까지 하대요.',
        ], 700),
        cue('evidence', 'sentence:9', [
          en('keep you active and alert'),
          '왜 중요한지도 바로 풀어요. 깨어 있게 하고, 말할 준비를 시켜 준대요.',
        ], 600),
        cue('evidence', 'answer', [
          '토론에 적극 참여하게 하는 기록의 중요성, 대상도 관점도 맞는 건 삼 번이에요.',
          LINE['R-TOPIC'],
        ], 900),
      ],
      pauses: [pick([8], '난점들을 한 번에 뒤집는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:9', [
            '일 번 고른 친구들, 이 구절 봤죠.',
            en('impose some organization on the discussion'),
            '「토론이 엉망이니 절차를 정하자.」 이렇게 읽었어요.',
          ], 600),
          cue('eliminate', 'reject:1', [
            '근데 정리를 주는 게 누구예요? // 필기, 그러니까 적는 학생이에요.',
            '토론 규칙을 바꾸자는 말이 아니죠. 주체 역전이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['정리하는 건 적는 학생, 토론 규칙이 아니에요. 주체 역전.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:9', [
            '이 번 고른 친구들은 이 낱말에 걸렸어요.',
            en('prepare you to speak'),
            '「말하기 준비, 그럼 대중 연설이지.」',
          ], 600),
          cue('eliminate', 'reject:2', [
            '근데 이 말하기는 토론 자리에서 내 의견을 말하는 거예요.',
            '바로 앞 문장의 내가 하고 싶은 말을 다듬는 자리와 같아요.',
          '청중 앞 발표도, 기술을 키우는 방법도 없어요. 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['speak 는 토론에서 의견 말하기, 연설이 아니에요. 어휘 함정.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:9', [
            '사 번은 필기 하면 떠오르는 쓰임에 기대요.',
            en('it can prepare you to speak'),
            '「적어 두면 나중에 복습하지.」 당연해 보이죠.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '근데 이 문장이 든 효용 셋은 다 토론이 진행되는 동안의 일이에요.',
            '수업 뒤 얘기는 없어요. 지문 밖 상식이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['효용 셋은 모두 토론 중의 일, 복습은 지문 밖 상식.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:3', [
            '오 번 고른 친구들, 이 문장에서 글쓰기를 소재로 잡았죠.',
            en('Writing is an invaluable tool'),
            '근데 글쓰기가 여기서 뭘 하는 도구예요? // 의견을 찾고 드러내는 도구.',
          ], 600),
          cue('eliminate', 'reject:5', [
            '바로 뒤로 펜, 필기 이야기로 넘어가요.',
            '브레인스토밍이나 글쓰기 과제는 나오지 않아요. 무관이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['글쓰기는 한 번 나온 수단, 글쓰기 과제 얘기는 없어요. 무관.'], 400)),
      },
    },
  },
}

// ── M2606#24 R-TITLE ───────────────────────────────────────────
items['M2606#24'] = {
  type_id: 'R-TITLE',
  note: {
    roles: ['background', 'background', 'background', 'turn', 'claim', 'support', 'support', 'example', 'example'],
    evidence: [3, 4],
    support: [5, 6],
    frame: '실용적 관심(배경) → But 변화 → 필수를 넘어선 음식',
    lureSpots: { 1: [3, 5], 3: [5], 4: [8], 5: [1] },
    lureHow: {
      1: 'this began to change 와 고급스러워지는 분위기를 붙잡아, 처음 생긴 변화를 되돌아왔다는 말로 바꿨다',
      3: '필수를 넘어선 사례로 나온 식당을, 식당 고르는 요령으로 바꿨다',
      4: '먹는 것이 사람을 말해 준다는 인용에서 식탁 예절과 계급이라는 익숙한 이야기로 넘어갔다',
      5: 'But 앞 배경으로 나온 식품 산업 나열을, 산업화가 생산을 집어삼킨다는 제목으로 키웠다',
    },
    pairs: {
      answer: [
        { from: 'more than just a life necessity', to: 'Beyond Mere Necessity', k: '핵심' },
        { from: 'this began to change', to: 'The Rise', k: '변화' },
        { from: 'The rise of restaurants', to: 'Food Culture', k: '범위' },
      ],
      lures: {
        1: [{ from: '처음 생긴 변화', to: 'Return', k: '방향', kind: '시점 바꿈', keep: 'change' }],
        3: [{ from: '필수를 넘은 사례', to: '식당 고르는 요령', k: '대상', kind: '화제 바꿈', keep: 'restaurants' }],
        4: [{ from: '감식가의 등장', to: '식탁 예절과 계급', k: '대상', kind: '상식 끼어듦', keep: 'who you are' }],
        5: [{ from: 'But 앞 배경', to: '산업화', k: '범위', kind: '배경을 제목으로', keep: 'industries' }],
      },
    },
  },
  case_line: {
    cue: '실용적 관심만 이어지다 But 뒤에서 more than just a life necessity 로 음식의 자리가 바뀐다',
    evidence: [3, 4],
    quotes: ['more than just a life necessity'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 제목 문제에서 마지막 인용이 멋있으면 거기에 끌리기 쉬워요.',
        '이 글 끝에도 그럴듯한 인용이 하나 있어요.',
        '그런데 글의 중심은 시간이 꺾이는 한 지점에 있어요.',
      ]),
      cue('intro', 'ability', [
        '꺾이기 전 음식이 무엇이었는지, 꺾인 뒤 무엇이 되었는지 둘을 맞대 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:2', [
          '수천 년 동안 관심은 생산, 보관, 가격 같은 실용적인 일이었어요.',
          '여기까지가 배경이에요. 음식은 먹고 사는 문제였죠.',
        ], 500),
        cue('evidence', 'sentence:3', [
          en('this began to change'),
          '18세기 후반에 이게 바뀌기 시작해요.',
        ], 500),
        cue('evidence', 'sentence:4', [
          en('more than just a life necessity'),
          '음식이 그저 살기 위한 것을 넘어섰대요.',
          '넘어서서 뭐가 됐어요? // 즐기고, 어울리고, 평가하는 문화.',
          '그 뒤로 식당이 생기고, 맛을 평하는 사람들이 나와요.',
        ], 700),
        cue('evidence', 'answer', [
          '필수를 넘어선 음식, 그리고 피어난 음식 문화. 이 번이 두 쪽을 다 담아요.',
          LINE['R-TITLE'],
        ], 900),
      ],
      pauses: [pick([3, 4], '음식이 무엇이 되었는지 말하는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:5', [
            '일 번 고른 친구들, 이 구절이 고급 식당을 떠올리게 했죠.',
            en('a finer and finer atmosphere'),
            '거기에 Changing 이 change 와 겹쳐요.',
          ], 600),
          cue('eliminate', 'reject:1', [
            '근데 Return 은 되돌아온다는 뜻이에요.',
            '그 전에 고급 식문화가 있었다는 말이 있어요? // 없어요. 이때 처음 생겼어요.',
            '낱말 겹침으로 끌어당긴 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['처음 생긴 변화인데 Return 이라 했어요. 어휘 함정.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:5', [
            '삼 번 고른 친구들, 식당 이야기가 길게 나와서 골랐죠.',
            en('dining choices and table service'),
            '근데 독자에게 이 식당을 고르라고 권하는 말이 있어요?',
          ], 600),
          cue('eliminate', 'reject:3', [
            '없어요. 식당은 음식이 필수를 넘어선 예로 나올 뿐이에요.',
            '고르는 요령은 지문이 다루지 않는 얘기, 무관이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['식당은 변화의 예, 고르는 요령은 없어요. 무관.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:8', [
            '사 번 고른 친구들, 끝 인용이 정체성을 말해서 끌렸죠.',
            en('tell you who you are'),
            '「먹는 걸 보면 계급이 보인다, 식탁 예절이구나.」',
          ], 600),
          cue('eliminate', 'reject:4', [
            '근데 예절도 계급도 지문에 없는 말이에요.',
            '인용 앞은 맛을 평하는 사람들이 생겼다는 데까지예요. 지문 밖 상식이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['예절도 계급도 없는 말, 지문 밖 상식이에요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:1', [
            '오 번 고른 친구들은 이 나열을 글의 도입으로 봤어요.',
            en('agriculture, food processing'),
            '「산업 이야기구나.」',
          ], 600),
          cue('eliminate', 'reject:5', [
            '근데 이건 But 앞의 배경이에요.',
            '산업화라는 말도, 생산이 커진다는 말도 없어요.',
            'But 뒤 문장들은 전부 식당과 맛 평가 이야기죠.',
          '배경 한 조각을 제목으로 키운 부분 사실이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['산업 나열은 But 앞 배경일 뿐이에요. 부분 사실.'], 400)),
      },
    },
  },
}

void bind
module.exports = items
