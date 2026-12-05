// scripts/csat/bundle-drain/M2606/part4.cjs — M2606 39~45 item-v1 작성본(값은 지문 · 최신 발행 분석에서만)
// 41 · 42 와 43 · 44 · 45 는 지문을 함께 쓴다 — 강의에서 다른 문항의 정답 · 판정 결론을 말하지 않는다(SCENE_DATA_SPEC 장문 세트 누설 기준).
const { en, cue, frag, LINE, pick } = require('./common.cjs')
const items = {}

// ── M2606#39 R-INSERT ──────────────────────────────────────────
items['M2606#39'] = {
  type_id: 'R-INSERT',
  note: {
    roles: ['given', 'claim', 'example', 'example', 'example', 'example', 'example'],
    evidence: [5],
    accept_evidence: [0],
    frame: '앞으로 걷기 → 뒤로 걷기 → all of this 로 묶기 → 감각으로 넘기기',
    lureSpots: { 1: [1, 2], 2: [2, 3], 3: [3, 4], 4: [4, 5] },
    lureHow: {
      1: '몸과 수학을 잇는 총론 뒤라 화제가 맞아 보이지만, 걷기가 아직 한 번도 나오지 않았다',
      2: 'a path 와 The path 사이를 갈라, 정관사가 받던 고리가 끊긴다',
      3: '걸음 수까지 나와 걷기가 충분해 보이지만, 뒤로 걷기는 아직 나오지 않았다',
      4: 'But that also 의 that 이 받던 덧셈 걷기와 그 문장 사이에 끼어, 지시가 엇나간다',
    },
    pairs: {
      answer: [
        { from: 'all of this walking', to: '앞 · 뒤 걷기를 묶는다', k: '앞 고리', hook: 'all of this', link: 'imagine walking backwards' },
        { from: 'sitting still', to: '눈을 감고 상상', k: '뒤 고리', hook: 'imagine', link: 'If they close their eyes' },
      ],
      lures: {
        1: [{ from: '걷기 첫 등장 뒤', to: '걷기 전', k: '지시', kind: '받을 말 없음', keep: 'physical experiences' }],
        2: [{ from: '부정관사 a path → 정관사 The path', to: '사이를 가름', k: '지시', kind: '정관사 고리 끊김', keep: 'path' }],
        3: [{ from: '뒤로 걷기 뒤', to: '앞으로만 걸은 뒤', k: '요약 범위', kind: '요약 이름', keep: 'steps' }],
        4: [{ from: 'that → 덧셈 걷기', to: '사이에 낌', k: '지시', kind: '지시 엇나감', keep: 'walking 9 steps' }],
      },
    },
  },
  case_line: {
    cue: '뺄셈을 imagine walking backwards 로 풀어야 back and forth 가 다 채워지니, 묶는 문장은 그 뒤다',
    evidence: [5],
    quotes: ['imagine walking backwards'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 주어진 문장이 이 모든 오가는 걸음을 떠올린대요. 앞뒤로 오간다는 말이 핵심이에요.',
        '그럼 앞에 무엇이 다 나와 있어야 할까요? // 앞으로 걷기, 그리고 뒤로 걷기.',
      ]),
      cue('intro', 'ability', [
        '아이들이 길을 걸으며 산수를 떠올리는 이야기예요.',
        '앞으로 걷는 장면과 뒤로 걷는 장면이 어디서 처음 나오는지 짚어 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:2', [
          '길을 걷는 경험이 산수를 생각하는 비유가 된대요. 걷기는 여기서 처음 나와요.',
        ], 500),
        cue('evidence', 'sentence:4', [
          '더하기는 아홉 걸음 걷고 다섯 걸음 더. 앞으로 걷기예요.',
        ], 500),
        cue('evidence', 'sentence:5', [
          '그런데 빼기는?',
          en('imagine walking backwards'),
          '뒤로 걷는 걸 상상해요. back 이 여기서야 채워져요.',
        ], 700),
        cue('evidence', 'sentence:6', [
          en('If they close their eyes'),
          '그 뒤는 눈을 감고 길 모양, 나무 냄새, 낙엽 소리까지 떠올려요.',
          '가만히 앉아서도 발의 움직임을 되살린다는 말이 이 상상으로 넘겨 주죠.',
        ], 700),
        cue('evidence', 'answer', [
          '앞뒤 걸음이 다 나온 뒤, 상상의 감각이 나오기 전. 오 번 자리예요.',
          LINE['R-INSERT'],
        ], 900),
      ],
      pauses: [pick([5], '뒤로 걷기가 처음 나오는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', [
            '일 번 고른 친구들, 몸의 경험과 수학 이야기라 주어진 문장과 화제가 같아 보였죠.',
            en('everyday physical experiences'),
            '근데 이 자리까지 걷기가 나왔어요? // 아직 한 번도요.',
          ], 600),
          cue('eliminate', 'reject:1', [
            'all of this walking 이 가리킬 걸음이 없어요.',
            '걷기는 바로 다음 문장에서야 처음 나와요. 첫 등장 위반이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['이 자리엔 아직 걷기가 없어요. 첫 등장 위반.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', [
            '이 번은 앞에 걷기가 나와서 받을 말이 생긴 것 같죠.',
            en('walking along a path'),
          ], 600),
          cue('trap', 'sentence:3', [
            en('The path starts at some point'),
            '근데 뒤 문장이 The path 로 받아요. 앞의 a path 를 이어받는 고리죠.',
          ], 500),
          cue('eliminate', 'reject:2', [
            '그 사이에 끼면 정관사 고리가 끊겨요. 뒤로 걷기도 아직 없고요. 지시어 선행사 절단이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['a path 와 The path 사이를 끊어 버려요. 지시어 선행사 절단.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', [
            '삼 번 고른 친구들, 걸음 수에 반 걸음까지 나오니 걷기는 충분하다 싶었죠.',
            en('takes them 1 unit further'),
          ], 600),
          cue('eliminate', 'reject:3', [
            '근데 여기까지는 출발점에서 멀어지는 쪽뿐이에요. forth 만 있고 back 은 없어요.',
            '다 나오기도 전에 이 모든 걸음이라고 묶었죠. 총괄 요약 조기 투입이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['뒤로 걷기가 아직이에요. 총괄 요약 조기 투입.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', [
            '사 번은 실제로 걷는 장면 뒤라서 가만히 앉아 있다는 대비를 넣고 싶어져요.',
            en('first walking 9 steps'),
          ], 600),
          cue('trap', 'sentence:5', [
            en('But that also helps them'),
            '근데 이 that 이 뭘 받아요? // 바로 앞 덧셈 걷기예요.',
          ], 500),
          cue('eliminate', 'reject:4', [
            '사이에 끼면 that 이 엉뚱한 문장을 가리켜요. 접속 지시 절단이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['that 이 받는 덧셈 걷기와 떨어져요. 접속 지시 절단.'], 400)),
      },
    },
  },
}

// ── M2606#40 R-SUMMARY ─────────────────────────────────────────
items['M2606#40'] = {
  type_id: 'R-SUMMARY',
  note: {
    roles: ['claim', 'support', 'support', 'support', 'turn', 'support', 'support'],
    evidence: [6],
    support: [2, 3],
    frame: '경제(소득 나누기) → Nor 경제만이 아니다 → 의미 · 성취감',
    lureSpots: { 1: [6], 3: [3], 4: [3], 5: [2] },
    lureHow: {
      1: '(A)는 맞게 두고, (B)에 hollowed out 과 어감이 닮은 공허함을 넣어 없어지는 것을 뒤집었다',
      3: '불평등이면 부가 쏠린다는 상식으로 (A)를 채우고, 지문에 없는 갈등을 (B)에 넣었다',
      4: '투자 이야기가 없는 글에 투자를 넣고, (B)에 어려움을 넣어 없어진다는 방향과 어긋나게 했다',
      5: '경제 성장의 열매라는 말의 growth 를 개인이 일에서 얻는 감정 자리에 옮겨 놓았다',
    },
    pairs: {
      answer: [
        { from: 'share out the fruits of growth', to: '(A) distribution', k: '(A)' },
        { from: 'sense of fulfilment', to: '(B) rewards', k: '(B)' },
        { from: 'might be hollowed out', to: 'eliminating', k: '방향' },
      ],
      lures: {
        1: [{ from: '성취감이 사라진다', to: '공허함을 없앤다', k: '(B)', kind: '방향 뒤집힘', keep: 'distribution' }],
        3: [{ from: '부를 나누는 방식', to: '부의 집중', k: '(A)', kind: '상식 끼어듦', keep: 'inequality' }],
        4: [{ from: '소득 분배', to: '투자', k: '(A)', kind: '화제 바꿈', keep: 'wealth' }],
        5: [{ from: '경제 성장', to: '감정적 성장', k: '(B)', kind: '낱말 옮김', keep: 'growth' }],
      },
    },
  },
  case_line: {
    cue: '일이 주던 sense of fulfilment 마저 비워질 수 있다는 위협이라, 요약의 감정 자리는 일에서 얻는 보람이다',
    evidence: [6],
    quotes: ['sense of fulfilment'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 이 글은 기술이 일자리를 없애면 사회 질서가 흔들린다고 경고해요.',
        '흔들리는 게 하나가 아니에요. Nor 로 한 번 더 넓히거든요.',
      ]),
      cue('intro', 'ability', [
        '요약문 두 칸이 각각 어느 쪽 피해를 줄인 건지 먼저 나누고요.',
        '칸 앞뒤 낱말, 특히 없앤다는 동사의 방향까지 맞대 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:2', [
          en('share out the fruits of growth'),
          '오늘날 일은 성장의 열매를 나누는 주된 통로래요.',
          '그게 약해지면 누군 더 받고 많은 이는 아무것도 못 받아요. 나누는 방식이 흔들리죠.',
        ], 700),
        cue('evidence', 'sentence:5', [
          '그리고 Nor, 경제만이 아니래요. 일은 의미의 원천이기도 하니까요.',
        ], 500),
        cue('evidence', 'sentence:6', [
          en('this sense of fulfilment'),
          '일에서 느끼던 성취감도 비워질 수 있대요. 목적을 잃고요.',
        ], 700),
        cue('evidence', 'answer', [
          '(A)는 부를 나누는 일, (B)는 없어질 수 있는 감정적 보람.',
          '없앤다는 동사와 방향도 맞는 이 번이에요.',
          LINE['R-SUMMARY'],
        ], 900),
      ],
      pauses: [pick([6], '일에서 사라질 수 있는 감정을 말하는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:6', [
            '일 번 고른 친구들, (A)가 맞아서 안심했죠. 그리고 이 말과 어감이 닮았어요.',
            en('might be hollowed out'),
            '「비워진다, 공허함이네.」',
          ], 600),
          cue('eliminate', 'reject:1', [
            '근데 요약문 동사가 eliminating, 없앤다예요. 공허함을 없애면 좋은 일이죠.',
            '사라지는 건 성취감인데 거꾸로 세웠어요. 반대 진술이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['공허함을 없애면 좋은 일이 돼요. 반대 진술.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', [
            '삼 번은 불평등이라는 말에서 집중을 떠올려요.',
            en('extreme version of inequality'),
            '「부가 한쪽에 쏠린다.」 흔히 듣는 말이죠.',
          ], 600),
          cue('eliminate', 'reject:3', [
            '근데 지문이 지목한 건 부를 나누는 통로가 약해지는 거예요.',
'많은 이가 아무것도 못 받는다는 건 나누기가 무너진 모습이죠.',
            '갈등이라는 말도 없어요. 지문 밖 상식이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['쏠림도 갈등도 지문 밖 상식이에요. 지문은 나누는 방식을 말해요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:3', [
            '사 번은 경제 글이니 투자가 눈에 익어서 골라요.',
            en('some people receive more income'),
            '근데 지문이 다루는 건 소득, 그리고 그걸 어떻게 나누느냐예요.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '투자 얘기는 한 줄도 없어요. (B)의 어려움도 사라진다면 좋은 쪽이 되고요.',
            '지문이 다루지 않는 화제, 무관이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['투자는 지문에 없고, 소득을 나누는 얘기뿐이에요. 무관.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:2', [
            '오 번 고른 친구들, growth 가 지문에 그대로 있어서 근거가 있다고 봤죠.',
            en('the fruits of growth'),
          ], 600),
          cue('eliminate', 'reject:5', [
            '근데 이 growth 는 사회 전체의 경제 성장이에요.',
'그 열매를 일이라는 통로로 나눈다는 말이죠.',
            '(B) 칸은 일에서 발견하는 감정 자리죠. 같은 낱말을 다른 자리에 옮긴 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['growth 는 경제 성장, 감정 자리가 아니에요. 어휘 함정.'], 400)),
      },
    },
  },
}

// ── M2606#41 X-TITLE ───────────────────────────────────────────
items['M2606#41'] = {
  type_id: 'X-TITLE',
  note: {
    roles: ['claim', 'claim', 'example', 'support', 'example', 'example', 'example', 'support', 'example'],
    evidence: [0],
    support: [1],
    frame: '매끄러움의 목표 → 비유 · 인터페이스 · VR · 로봇 사례',
    lureSpots: { 2: [5], 3: [6, 7], 4: [5], 5: [2] },
    lureHow: {
      2: '더 매끄러운 것을 바라게 한 나쁜 경험 사례를, 인터페이스가 복잡해지고 있다는 진단으로 뒤집었다',
      3: '사례로 한 번 나온 가상 현실을 붙잡아, 지문에 없는 역사를 제목에 얹었다',
      4: '직장이라는 낱말에서 나쁜 UI 가 생산성을 떨어뜨린다는 통념으로 넘어갔다',
      5: '스스로 비유라고 밝힌 옷 솔기 문장의 낱말을 실제 착용 기기와 패션으로 바꿨다',
    },
    pairs: {
      answer: [
        { from: 'blend seamlessly into our everyday lives', to: 'Blending In', k: '핵심' },
        { from: 'aware of the technology', to: 'Stops Feeling Like Tech', k: '풀이' },
      ],
      lures: {
        2: [{ from: '복잡함은 반대편 사례', to: '복잡해지고 있다', k: '방향', kind: '방향 뒤집힘', keep: 'complicated' }],
        3: [{ from: '사례 하나', to: '역사', k: '범위', kind: '화제 바꿈', keep: 'virtual reality' }],
        4: [{ from: '사용 경험', to: '업무 생산성', k: '대상', kind: '상식 끼어듦', keep: 'workplaces' }],
        5: [{ from: '옷 솔기 비유', to: '패션 기기', k: '대상', kind: '비유를 소재로', keep: 'clothing' }],
      },
    },
  },
  case_line: {
    cue: '첫 문장이 기술 경험을 blend seamlessly into our everyday lives 하게 만드는 것을 목표로 세운다',
    evidence: [0],
    quotes: ['blend seamlessly into our everyday lives'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 이 글엔 사례가 많아요. 옷 솔기, 직장 앱, 가상 현실, 사람 닮은 로봇.',
        '사례 하나에 끌리면 제목이 좁아져요.',
      ]),
      cue('intro', 'ability', [
        '사례들이 모두 무엇을 보여 주려고 나왔는지, 필자가 처음 세운 목표부터 잡아 봅시다.',
        '비유가 든 제목이면 풀어서 그 목표와 맞대고요.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:0', [
          en('blend seamlessly into our everyday lives'),
          '기술 설계는 경험을 일상에 솔기 없이 녹아들게 하려 한대요.',
        ], 600),
        cue('evidence', 'sentence:1', [
          en('aware of the technology'),
          '앞에 no longer 가 붙어요. 결국 기술이 있다는 걸 느끼지 못하게 하는 거래요.',
          '인터페이스도, 사람과 기계 사이의 차이도요.',
        ], 600),
        cue('evidence', 'sentence:7', [
          '가상 현실도 화면 안에 있는 듯, 로봇도 같은 방향. 사례가 다 이 목표로 돌아와요.',
'옷 솔기를 안쪽에 숨기는 비유도, 거슬리지 않는 앱도 같은 그림이죠.',
        ], 500),
        cue('evidence', 'answer', [
          '녹아들기, 그리고 기술이 기술로 느껴지지 않을 때. 일 번이 목표를 그대로 줄였어요.',
          LINE['X-TITLE'],
        ], 900),
      ],
      pauses: [pick([0], '필자가 기술 설계의 목표를 세우는 문장을 짚어 보세요')],
    },
    lures: {
      2: {
        long: frag(
          cue('trap', 'sentence:5', [
            '이 번 고른 친구들, 이 구절이 지문에 그대로 있어서 믿었죠.',
            en('more complicated and irritating'),
            '근데 이 문장 끝이 어디로 가요? // 더 매끄러운 걸 바랐다.',
          ], 600),
          cue('eliminate', 'reject:2', [
            '복잡함은 목표의 반대편 사례예요. 글의 방향은 매끄러워지는 쪽이죠.',
            '매끄러움을 복잡함으로 뒤집은 반대 진술이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['복잡함은 반대편 사례, 방향은 매끄러움이에요. 반대 진술.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:6', [
            '삼 번은 가상 현실이 나와서 끌려요.',
            en('virtual reality technologies'),
          ], 600),
          cue('trap', 'sentence:7', [
            en('inside the screen'),
            '「몸 밖 경험이네.」 근데 언제 생겨 어떻게 발전했다는 말이 있어요? // 없어요.',
'연대도 단계도 없죠.',
          ], 500),
          cue('eliminate', 'reject:3', ['사례 하나에 지문에 없는 역사를 얹었어요. 무관이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['가상 현실은 사례 하나, 역사는 없어요. 무관.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:5', [
            '사 번은 직장이라는 낱말 때문에 그럴듯해요.',
            en('apps in workplaces'),
            '「나쁜 앱은 일의 능률을 떨어뜨린다.」 다들 아는 말이죠.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '근데 지문이 말한 결과는 복잡하고 짜증 난다, 사용 경험이에요.',
            '생산성은 한 번도 안 나와요. 지문 밖 상식이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['결과는 사용 경험, 생산성은 지문 밖 상식이에요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:2', [
            '오 번 고른 친구들, 옷 낱말이 줄줄이 나와서 골랐죠.',
            en('the metaphor of seams in clothing'),
            '근데 맨 앞에 metaphor, 비유래요.',
          ], 600),
          cue('eliminate', 'reject:5', [
            '실제로 입는 기기나 패션을 다루는 문장은 없어요.',
'논의 대상은 첫 문장이 정한 기술 설계예요.',
            '비유의 낱말을 소재로 착각하게 한 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['옷 솔기는 비유예요. 패션 기기로 읽은 어휘 함정.'], 400)),
      },
    },
  },
}

// ── M2606#42 X-VOCAB ───────────────────────────────────────────
items['M2606#42'] = {
  type_id: 'X-VOCAB',
  note: {
    roles: ['claim', 'claim', 'example', 'support', 'example', 'example', 'example', 'support', 'example'],
    evidence: [1],
    support: [8],
    frame: '사람이 기술을 더는 알아채지 못하게 → 로봇도 사람 몸과 구별되지 않게',
    lureSpots: { 1: [1], 2: [2], 3: [4], 4: [5] },
    lureHow: {
      1: 'no longer 라는 부정이 목표와 거꾸로 들리게 했지만, 일상에 녹아들면 의식하지 않게 된다',
      2: '옷 솔기를 문자 그대로 읽게 했지만, 솔기를 안쪽에 숨겨야 천 조각이 아니라 옷으로 입는다',
      3: 'ensures 를 지나친 단정으로 보이게 했지만, 사용 편의와 흐름이라는 결과가 같은 문장에 있다',
      4: '부정 형용사를 방향이 꺾인 것처럼 보이게 했지만, 나쁜 경험이 있어야 더 매끄러운 것을 바란다',
    },
    pairs: {
      answer: [
        { from: 'aware of the technology', to: '사람과 기술의 차이를 못 느끼게', k: '조건' },
        { from: 'Similarly', to: '로봇도 같은 방향', k: '연결' },
        { from: 'distinguishable', to: 'indistinguishable 이 와야 할 자리', k: '밑줄' },
      ],
      lures: {
        1: [{ from: 'blend seamlessly', to: '의식하지 않음', k: '극성', kind: '부정 오인', keep: 'aware' }],
        2: [{ from: 'wear clothing', to: '숨겨야 옷', k: '비유', kind: '비유 문자 해석', keep: 'hidden' }],
        3: [{ from: 'ease of use', to: '흐름 보장', k: '결과', kind: '어감 오판', keep: 'ensures' }],
        4: [{ from: 'longed for more seamless', to: '나쁜 경험', k: '근거', kind: '역접 오인', keep: 'poor' }],
      },
    },
    typeScene: {
      kind: 'vocab',
      clues: ['no longer aware of the technology', 'Similarly'],
      need: '사람 닮은 로봇도 사람 몸과 차이를 못 느끼게 한다',
      word: 'distinguishable',
      says: '사람 몸과 구별되게 한다',
      swap: 'indistinguishable',
    },
  },
  case_line: {
    cue: '사람이 기술과 사람의 차이를 no longer aware 하게 되는 것이 목표라, Similarly 로 이은 로봇도 구별되면 안 된다',
    evidence: [1, 8],
    quotes: ['no longer', 'aware', 'Similarly'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 밑줄 다섯 개가 모두 매끄러운 설계라는 하나의 목표에 걸려 있어요.',
        '그러니 그 목표를 먼저 한 줄로 잡아 두면 각 낱말이 그쪽을 향하는지 볼 수 있죠.',
      ]),
      cue('intro', 'ability', [
        '목표를 말하는 문장을 잡고, 밑줄마다 반대말을 넣어 어느 쪽이 목표와 맞는지 대 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:1', [
          en('no longer'),
          '사람들이 기술도, 사람과 기술 사이의 차이도 더는 알아채지 못하게.',
          '이게 매끄러움의 목표예요. 첫 문장의 일상에 녹아든다는 말을 풀어 쓴 거죠.',
        ], 700),
        cue('evidence', 'sentence:8', [
          en('Similarly'),
          '사람 닮은 로봇 설계도 같은 방향이래요. 그런데 밑줄 낱말은 구별할 수 있게 한다.',
          '차이를 못 느끼게 하려는데 구별되게 한다? // 방향이 거꾸로죠.',
'로봇이 사람 몸과 섞여 구분이 안 되게 하는 게 매끄러움이에요.',
        ], 700),
        cue('evidence', 'answer', [
          '그래서 distinguishable 은 indistinguishable 로 바꿔야 해요. 오 번이 어색해요.',
          LINE['X-VOCAB'],
        ], 900),
      ],
      pauses: [pick([1], '매끄러운 설계의 목표를 말하는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', [
            '일 번 고른 친구들, no longer 라는 부정이 거슬렸죠.',
            en('no longer'),
            '「기술을 알게 해야 좋은 설계 아닌가?」',
          ], 600),
          cue('eliminate', 'reject:1', [
            '근데 일상에 녹아든다는 건 의식하지 않게 된다는 뜻이에요.',
'옷을 입을 때 솔기를 신경 쓰지 않는 것처럼요.',
            '부정이 목표 그대로인데 거꾸로 본 극성 반전 오판이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['녹아들면 의식하지 않죠. 극성 반전 오판.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', [
            '이 번은 옷 이야기가 기술과 상관없어 보여서 걸려요.',
            en('hidden on the inside'),
            '근데 이 비유의 끝이 뭐예요? // 천 조각이 아니라 옷을 입는다.',
          ], 600),
          cue('eliminate', 'reject:2', [
            '솔기를 안에 숨겨야 옷으로 느껴지죠. 기술을 감추는 것과 같은 그림이에요.',
            '비유를 글자 그대로 읽은 비유 문장 문자 해석이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['숨겨야 옷으로 입어요. 비유 문장 문자 해석.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:4', [
            '삼 번 고른 친구들, ensures 가 너무 단정적으로 들렸죠.',
            en('flows and is not stressful'),
            '근데 같은 문장에 결과가 적혀 있어요. 흐르고, 스트레스 없고.',
          ], 600),
          cue('eliminate', 'reject:3', [
            '앞 문장도 매끄러움을 사용 편의로 좁혀 뒀어요. 보장한다가 자연스럽죠.',
            '낱말 하나만 떼어 본 국소 어색함이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['편의와 흐름이 같은 문장에 있어요. 국소 어색함.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:5', [
            '사 번은 좋은 말 뒤에 갑자기 나쁜 낱말이 나와서 꺾인 것처럼 보여요.',
            en('have longed for more seamless'),
            '근데 이 문장 끝이 뭐래요? // 더 매끄러운 걸 갈망했다.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '나쁜 인터페이스를 겪어 봐야 매끄러운 걸 바라죠. poor 가 맞아요.',
            '없는 역접을 읽어 낸 역접 표지 오귀속이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['나쁜 경험이 있어야 바라죠. 역접 표지 오귀속.'], 400)),
      },
    },
  },
}

// ── M2606#43 X-ORDER ───────────────────────────────────────────
items['M2606#43'] = {
  type_id: 'X-ORDER',
  note: {
    roles: ['A', 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'D', 'D', 'D', 'D', 'D', 'D', 'D', 'D'],
    evidence: [5],
    accept_evidence: [13, 22, 23, 30],
    frame: '입구에서 만남 → 들어감 → 갈라짐 → 복숭아 사기 → 다시 만나 나감',
    lureSpots: { 1: [11], 2: [5], 4: [23], 5: [4, 25] },
    lureHow: {
      1: '만남 장면 뒤에 두 사람이 함께인 (B)를 붙였지만, (B) 끝은 시장을 나오며 하루를 닫는다',
      2: '(C) 뒤에 (B)를 놓았지만, (B)의 the bags of peaches 는 (D)에서 봉지를 사기 전에 나올 수 없다',
      4: '과일을 사 본 적 없다는 말에 (D)를 바로 붙였지만, (D)는 두 사람이 이미 떨어져 있음을 전제한다',
      5: '갓 딴 과일과 익은 복숭아가 겹쳐 (D)를 첫 자리에 두었지만, 시장 안 매대는 들어간 뒤에야 지난다',
    },
    pairs: {
      answer: [
        { from: 'Entering the market', to: '(A) → (C)', k: '장소' },
        { from: 'Wandering away from Laura', to: '(C) → (D)', k: '인물' },
        { from: 'Carrying the bags of peaches', to: '(D) → (B)', k: '사건' },
      ],
      lures: {
        1: [{ from: '나가는 장면', to: '만난 직후', k: '때', kind: '끝 장면 앞당김', keep: '(B)' }],
        2: [{ from: 'the bags 는 산 뒤', to: '사기 전', k: '사건', kind: '정관사 앞당김', keep: 'peaches' }],
        4: [{ from: '갈라진 뒤', to: '갈라지기 전', k: '인물', kind: '전제 빠짐', keep: '(D)' }],
        5: [{ from: '소재 겹침', to: '인접 근거', k: '장소', kind: '낱말 겹침', keep: 'fruits' }],
      },
    },
    typeScene: {
      kind: 'chain',
      links: [
        { from: '(A)', to: '(C)', by: '때', tail: 'at the entrance of Darlingdale', head: 'Entering the market' },
        { from: '(C)', to: '(D)', by: '인물', tail: 'I’ll look around the market', head: 'Wandering away from Laura' },
        { from: '(D)', to: '(B)', by: '사건', tail: 'She bought two bags of peaches', head: 'Carrying the bags of peaches' },
      ],
    },
  },
  case_line: {
    cue: '(B)는 Carrying the bags of peaches 로 열리니, 복숭아 봉지를 사는 장면이 그보다 먼저 있어야 한다',
    evidence: [5],
    quotes: ['Carrying the bags of peaches'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 이야기 순서는 장소와 사람의 움직임을 따라가면 서요.',
        '(A)는 농산물 장터 입구에서 두 친구가 만나는 장면으로 끝나요.',
      ]),
      cue('intro', 'ability', [
        '들어가고, 흩어지고, 무언가 사고, 다시 만나고, 나가는 흐름이 있을 거예요.',
        '단락 첫머리마다 그 직전 상황을 무엇으로 받는지 짚어 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:13', [
          en('Entering the market'),
          '입구에서 만났으니 이제 들어가죠. (C)가 받아요.',
        ], 500),
        cue('evidence', 'sentence:22', [
          '(C) 끝에서 Cathy 가 말해요. 잼 사는 동안 나는 둘러보며 복숭아를 살게.',
        ], 500),
        cue('evidence', 'sentence:23', [
          en('Wandering away from Laura'),
          '떨어져서 복숭아를 찾아요. (D)가 이어받죠.',
          '(D) 끝에서 복숭아 두 봉지를 사요. 값이 좋다며 더 담죠.',
        ], 600),
        cue('evidence', 'sentence:5', [
          en('Carrying the bags of peaches'),
          '그 봉지를 들고 돌아오는 (B). 그리고 시장을 나서며 하루를 닫아요.',
        ], 700),
        cue('evidence', 'answer', [
          '들어감, 흩어짐, 사기, 돌아옴. (C), (D), (B), 삼 번이에요.',
'장소는 입구에서 안으로, 사람은 함께에서 따로, 물건은 없다가 생기죠.',
          LINE['X-ORDER'],
        ], 900),
      ],
      pauses: [pick([5], '앞 장면에서 산 물건을 들고 돌아오는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:11', [
            '일 번 고른 친구들, 만났으니 둘이 함께 있는 (B)를 바로 붙였죠.',
            en('walked out of the market'),
            '근데 이건 시장을 나오는 장면이에요.',
          ], 600),
          cue('eliminate', 'reject:1', [
            '아직 들어가지도 않았는데 나오며 고마워할 수 없죠.',
            '하루를 닫는 문장을 앞에 세운 마무리 문장 위치 오판이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['나오는 장면이 입장보다 먼저일 순 없어요. 마무리 문장 위치 오판.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:5', [
            '이 번은 들어가서 구경하고 다시 대화하는 흐름이 무난해 보여요.',
            en('the bags of peaches'),
            '근데 the bags, 정관사예요. 이미 나온 봉지라는 뜻이죠.',
          ], 600),
          cue('eliminate', 'reject:2', [
            '봉지가 처음 생기는 건 (D) 끝에서 두 봉지를 살 때예요.',
            '사기도 전에 그 봉지라고 부른 첫 등장 위반이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['복숭아 봉지는 (D)에서 처음 생겨요. 첫 등장 위반.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:23', [
            '사 번 고른 친구들, 과일을 사 본 적 없다니 과일 고르는 (D)가 바로 올 것 같았죠.',
            en('Wandering away from Laura'),
          ], 600),
          cue('eliminate', 'reject:4', [
            '근데 Laura 에게서 떨어져 나왔대요. 이미 둘이 갈라진 상태죠.',
            '갈라지는 순간은 (C) 끝의 말이에요. 그 조건 없이 결과부터 놓은 조건-귀결 절단이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['갈라지는 말이 (C)에 먼저 있어야 해요. 조건-귀결 절단.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:4', [
            '오 번은 소재가 겹쳐서 끌려요.',
            en('freshly-picked fruits or vegetables'),
          ], 600),
          cue('trap', 'sentence:25', [
            en('some beautiful, ripe peaches'),
            '갓 딴 과일, 익은 복숭아. 낱말은 닮았죠. 근데 (D)는 시장 안 매대를 지나요.',
'꽃 가게와 비누 가게 사이를 걷는 장면이에요.',
          ], 500),
          cue('eliminate', 'reject:5', ['들어가기 전에 안을 걸을 순 없어요. 어휘 반복 유인이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['겹치는 낱말은 소재일 뿐이에요. 어휘 반복 유인.'], 400)),
      },
    },
  },
}

// ── M2606#44 X-REFER ───────────────────────────────────────────
items['M2606#44'] = {
  type_id: 'X-REFER',
  note: {
    evidence: [22],
    accept_evidence: [22],
    support: [20],
    frame: '인용의 화자 · 청자를 전달동사로 정한다',
    lureSpots: { 1: [3], 2: [11], 4: [23, 25], 5: [26, 27] },
    lureHow: {
      1: '바로 앞 소유격 Laura’s 에 her 를 붙이게 했지만, 장터가 처음인 쪽은 이사 온 Cathy 다',
      2: '말을 많이 한 쪽이 Laura 라 I 를 Laura 로 읽게 했지만, 전달동사가 화자를 Cathy 로 정한다',
      4: '단락 첫머리의 Laura 가 먼저 눈에 들어오게 했지만, 분사구문의 주어도 복숭아를 고른 쪽도 Cathy 다',
      5: '화자가 이름 없는 판매자라 청자를 건너뛰게 했지만, 판매자가 말을 건 her 는 Cathy 다',
    },
    pairs: {
      answer: [
        { from: 'Cathy said', to: '화자 Cathy', k: '화자' },
        { from: 'While (c) you’re buying jam', to: '청자 Laura', k: '청자' },
        { from: 'Laura found some strawberry jam', to: '잼 사는 사람', k: '행동' },
      ],
      lures: {
        1: [{ from: 'Cathy had recently moved', to: 'Laura', k: '소유', kind: '가까운 명사', keep: 'her' }],
        2: [{ from: 'Cathy thanked her friend', to: 'Laura', k: '화자', kind: '화자 바꿈', keep: 'I' }],
        4: [{ from: 'Cathy began to search', to: 'Laura', k: '주어', kind: '분사 주어 바꿈', keep: 'she' }],
        5: [{ from: 'The fruit seller told her', to: '판매자 · Laura', k: '청자', kind: '청자 바꿈', keep: 'you' }],
      },
    },
    typeScene: {
      kind: 'refer',
      marks: [
        { n: '(a)', word: 'her', act: '장터가 처음이다', owner: 'Cathy' },
        { n: '(b)', word: 'I', act: '이곳이 정말 좋다고 말한다', owner: 'Cathy' },
        { n: '(c)', word: 'you', act: '잼을 사고 있다', owner: 'Laura', odd: true },
        { n: '(d)', word: 'she', act: '복숭아를 골랐다', owner: 'Cathy' },
        { n: '(e)', word: 'you', act: '한 해를 더 기다려야 한다는 말을 듣는다', owner: 'Cathy' },
      ],
    },
  },
  case_line: {
    cue: '말하는 사람이 Cathy said 로 정해지니, 잼을 사는 동안의 you 는 바로 앞에서 잼을 찾은 Laura 다',
    evidence: [22, 20],
    quotes: ['Cathy said'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 밑줄 다섯 개 중 셋이 따옴표 안에 있어요. I 와 you 죠.',
        '따옴표 안 대명사는 누가 누구에게 하는 말인지부터 정해야 해요.',
      ]),
      cue('intro', 'ability', [
        '전달동사, 그러니까 said 나 told 앞에 누가 있는지 보고 화자와 청자를 세워요.',
        '그다음 밑줄이 한 행동의 주인을 찾아 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:20', [
          en('Laura found some strawberry jam'),
          '그 사이 Laura 가 딸기잼을 발견하고 사러 가요.',
'둘이 한자리에 있다가 할 일이 갈리는 순간이에요.',
        ], 500),
        cue('evidence', 'sentence:22', [
          en('Cathy said'),
          '말하는 사람은 Cathy. 그럼 you 는? // 듣는 사람이에요.',
          '잼을 사고 있는 건 누구였죠? // Laura.',
'너 잼 사는 동안 나는 둘러볼게, Cathy 가 Laura 에게 하는 말이에요.',
        ], 700),
        cue('evidence', 'answer', [
          '나머지 넷은 모두 Cathy 예요. 처음 와 본 사람, 고마워한 사람, 복숭아 고른 사람, 판매자에게 말 들은 사람.',
          '혼자 Laura 를 가리키는 건 (c), 삼 번이에요.',
          LINE['X-REFER'],
        ], 900),
      ],
      pauses: [pick([22], '(c)가 든 말을 누가 했는지 알려 주는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:3', [
            '일 번 고른 친구들, her 바로 앞에 이 말이 붙어 있어서 Laura 로 읽었죠.',
            en('moved into Laura’s town'),
            '근데 이사 온 사람이 누구예요? // Cathy.',
          ], 600),
          cue('eliminate', 'reject:1', [
            '진짜 장터가 처음인 쪽도 대도시에서 온 Cathy 죠.',
'Laura 는 그 동네에 살던 사람이에요.',
            '가까운 이름을 따라간 최근접 명사 오인이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['장터가 처음인 건 이사 온 Cathy. 최근접 명사 오인.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:11', [
            '이 번은 그 단락에서 팬케이크를 제안하며 말을 많이 한 쪽이 Laura 라 끌려요.',
            en('Cathy thanked her friend'),
            '근데 이 인용 앞의 전달동사 주어가 누구예요? // Cathy.',
          ], 600),
          cue('eliminate', 'reject:2', [
            '고마워하며 이곳이 좋다고 말한 사람이에요.',
            '말 많은 사람을 화자로 잡은 직접인용 화자 오인이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['고맙다고 말한 사람은 Cathy 예요. 직접인용 화자 오인.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:23', [
            '사 번 고른 친구들, 단락 첫머리에 Laura 가 먼저 보였죠.',
            en('Wandering away from Laura'),
            '근데 Laura 에게서 떨어져 나온 사람이 누구예요? // Cathy.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '복숭아를 찾던 그 사람이 매대에서 복숭아를 골라요.',
            '분사구문 안 이름을 주어로 잡은 분사구문 주어 오인이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['떨어져 나와 복숭아를 고른 건 Cathy. 분사구문 주어 오인.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:26', [
            '오 번은 화자가 이름 없는 판매자라 청자까지 흐려져요.',
            en('The fruit seller told her'),
            '판매자가 her 에게 말해요. her 는 복숭아를 고른 사람이죠.',
          ], 600),
          cue('eliminate', 'reject:5', [
            '그 말을 듣고 Cathy 가 답하니, 들은 사람이 다시 확인돼요.',
            '청자를 건너뛴 직접인용 청자 오인이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['판매자가 말을 건 her 는 Cathy. 직접인용 청자 오인.'], 400)),
      },
    },
  },
}

// ── M2606#45 X-FACT ────────────────────────────────────────────
items['M2606#45'] = {
  type_id: 'X-FACT',
  note: {
    evidence: [26],
    accept_evidence: [28, 29],
    support: [26],
    frame: '평가어 하나가 뒤집힌 진술',
    lureSpots: { 1: [4], 2: [8, 10], 3: [17], 4: [20, 5] },
    lureHow: {
      1: '대도시 출신을 Laura 로 옮기기 쉽게 했지만, 분사구문의 주어는 Cathy 다',
      2: '산 물건을 바꿔 기억하게 해 제안한 사람을 흐렸지만, 제안과 승낙 두 문장이 합의를 이룬다',
      3: '다양한 나이를 영어 낱말로만 찾게 했지만, of all ages 가 그 말이다',
      4: '(B)의 블루베리와 잼을 섞어 잼 종류를 흐렸지만, (C)가 딸기잼이라고 적었다',
    },
    pairs: {
      answer: [
        { from: 'They’re really cheap', to: '비싸다고 생각했다', k: '평가' },
        { from: 'I’ll get some more then', to: '더 산다', k: '행동' },
      ],
      lures: {
        1: [{ from: 'raised in a big city', to: '대도시 출신', k: '주체', kind: '그대로 일치', keep: 'Cathy' }],
        2: [{ from: 'make blueberry pancakes together', to: '팬케이크를 만들기로', k: '행동', kind: '그대로 일치', keep: 'blueberry' }],
        3: [{ from: 'people of all ages', to: '다양한 나이', k: '대상', kind: '그대로 일치', keep: 'crowded' }],
        4: [{ from: 'some strawberry jam for sale', to: '딸기잼 발견', k: '대상', kind: '그대로 일치', keep: 'jam' }],
      },
    },
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '주체', choice: '①', text: 'Cathy 가 대도시에서 나고 자랐다' },
        { k: '행동', choice: '②', text: '둘이 블루베리 팬케이크를 만들기로 했다' },
        { k: '대상', choice: '③', text: '시장이 온갖 나이의 사람으로 붐볐다' },
        { k: '대상', choice: '④', text: 'Laura 가 파는 딸기잼을 찾았다' },
        { k: '평가', choice: '⑤', text: '복숭아가 정말 싸다며 더 샀다', off: true },
      ],
      content: '선지 내용 — 싸다고 한 복숭아를 비싸다고 생각했다고 한다',
      pick: '적절하지 않은 것을 찾는다 → 이 선지가 답',
    },
  },
  case_line: {
    cue: '이번 주뿐이라는 말을 듣고 더 사겠다며 They’re really cheap 이라 하니, 값을 싸게 여긴 것이다',
    evidence: [29],
    quotes: ['They’re really cheap'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 이 문제는 선지 다섯이 두 사람 사이를 오가요. Cathy 였다가 Laura 였다가.',
        '누가 했느냐를 바꿔 기억하면 맞는 선지도 틀려 보여요.',
'장터 하루 이야기예요.',
      ]),
      cue('intro', 'ability', [
        '선지마다 주인공 이름부터 확인하고, 그 사람이 나오는 문장에서 행동과 생각을 맞대 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:26', [
          '판매자가 말해요. 이 복숭아는 이번 주까지만 있대요.',
          en('only here until this week'),
        ], 600),
        cue('evidence', 'sentence:29', [
          '그 말을 들은 Cathy, 더 사겠대요. 그리고 덧붙인 말.',
          en('They’re really cheap'),
          '정말 싸다. 값을 어떻게 여긴 거예요? // 싸다고요.',
'놓치면 한 해를 기다려야 한다니까 서둘러 더 담은 거죠.',
        ], 700),
        cue('evidence', 'answer', [
          '선지는 비싸다고 생각했대요. 생각 한 칸이 거꾸로 섰죠.',
          '그래서 두 봉지나 샀고요. 오 번이 일치하지 않아요.',
'평가어 하나만 뒤집으면 나머지 사실이 다 맞아도 틀린 진술이 돼요.',
          LINE['X-FACT'],
        ], 900),
      ],
      pauses: [pick([29], 'Cathy 가 복숭아 값을 어떻게 여겼는지 드러나는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:4', [
            '일 번은 이사 온 사람과 안내하는 사람이 한 단락에 있어서 헷갈려요.',
            en('raised in a big city'),
            '대도시 출신이 누구예요? // 쉼표 뒤 주어 Cathy.',
          ], 600),
          cue('eliminate', 'reject:1', [
            '선지 인물도 Cathy, 맞는 선지예요.',
            '출신을 Laura 로 옮기면 틀려 보이죠. 그게 주체 역전이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['대도시 출신은 Cathy, 선지 그대로예요. 주체 역전에 속지 말아요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:8', [
            '이 번은 산 물건을 바꿔 기억하면 흔들려요. 복숭아는 Cathy, 블루베리는 Laura.',
            en('make blueberry pancakes together'),
          ], 600),
          cue('trap', 'sentence:10', [
            en('that’s an excellent idea'),
            'Laura 가 제안하고 Cathy 가 좋다고 했어요. 둘이 하기로 한 거죠.',
          ], 500),
          cue('eliminate', 'reject:2', ['선지와 일치해요. 사람을 섞으면 걸리는 등장인물 혼동이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['제안과 승낙이 다 있어요. 등장인물 혼동 주의.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:17', [
            '삼 번은 낱말 단위로만 찾으면 근거가 없어 보여요. 다양한, 나이.',
            en('people of all ages'),
            '모든 나이의 사람들, 그게 다양한 나이예요.',
          ], 600),
          cue('eliminate', 'reject:3', [
            '붐볐다는 crowded 도 같은 문장에 있어요. 맞는 선지예요.',
            '같은 뜻 다른 낱말에 흔들리는 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['붐비는 시장의 of all ages 가 바로 다양한 나이예요. 어휘 함정.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:5', [
            '사 번은 (B)에서 잼 병과 블루베리가 같이 나와서 잼 종류가 흐려져요.',
            en('jars of jam'),
          ], 600),
          cue('trap', 'sentence:20', [
            en('some strawberry jam for sale'),
            '근데 (C)에 딱 적혀 있어요. 파는 딸기잼을 찾았다.',
          ], 500),
          cue('eliminate', 'reject:4', ['선지와 일치해요. 앞부분 기억만 따라가면 걸리는 부분 사실이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['딸기잼이라고 적혀 있어요. 부분 사실 주의.'], 400)),
      },
    },
  },
}

module.exports = items
