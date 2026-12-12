// scripts/csat/bundle-drain/M2506/gen-c.cjs — M2506 #32~#38 item-v1 작성본(원천: input.json · 최신 발행 분석)
const { en, open, transform, lure } = require('./lib.cjs')
const items = {}

// ── #32 R-BLANK ─────────────────────────────────────────────────
items['M2506#32'] = {
  note: {
    gate: {
      stack: '아이디어를 내는 것이 끝이 아니다 — 평가하고 고르고 버리는 단계가 뒤따른다',
      frame: 'Thus, being creative',
      flips: false,
      note: '틀은 뒤집지 않는다 — 앞 논지를 Thus 로 그대로 받는다',
      answer: { piece: '생성에서 멈추지 않는다', through: '창의적이라는 건 아이디어를 내는 데서 끝나지 않는다', agree: true },
      lures: {
        2: { piece: '실용적 아이디어에서 나오지 않는다', through: '창의는 실용적 생각에서 거의 나오지 않는다', agree: false },
        3: { piece: '혁신의 지름길', through: '창의는 혁신으로 가는 지름길로 여겨진다', agree: false },
        4: { piece: '뜻밖의 성공', through: '창의는 흔히 뜻밖의 성공으로 이어진다', agree: false },
        5: { piece: '새로움과 쓸모의 긴장', through: '창의는 새로움과 쓸모 사이 긴장을 낳는다', agree: false, vocab: true },
      },
    },
    roles: ['background', 'background', 'claim', 'support', 'support', 'blank', 'support'],
    evidence: [2],
    support: [4, 6],
    lureSpots: { 2: [0], 3: [3], 4: [6], 5: [0, 2] },
    lureHow: {
      2: '평가 기준 두 축을 발생 순서로 읽게 해, 기원 이야기를 지문에 들였다',
      3: '혁신에 관문을 더하는 문장을 지름길이라는 통념으로 바꿨다',
      4: '아이디어가 조용히 사라진다는 결말을 성공으로 뒤집어 그렸다',
      5: '이미 배경으로 넘긴 정의의 두 축을 낱말만 바꿔 결론 자리에 넣었다',
    },
    frame: '정의(배경) → 무시된 측면 → Thus 결론',
    pairs: {
      answer: [
        { from: 'Generating creative ideas', to: 'idea generation', k: '대상' },
        { from: 'rarely is the final goal', to: 'does not stop with', k: '근거' },
        { from: 'develop further', to: '다음 단계가 있다', k: '뒷받침' },
      ],
      lures: {
        2: [{ from: 'useful (appropriate, feasible)', to: 'practical ideas', k: '관계', kind: '기준을 기원으로', keep: '쓸모' }],
        3: [{ from: 'to successfully solve problems or innovate', to: 'shortcut to innovation', k: '평가', kind: '관문을 지름길로', keep: 'innovate' }],
        4: [{ from: 'die a silent death', to: 'unanticipated success', k: '결말', kind: '결말 뒤집힘', keep: '결말' }],
        5: [{ from: 'both novel (original, new)', to: 'novelty and relevancy', k: '대상', kind: '배경을 결론으로', keep: '두 축' }],
      },
    },
  },
  case_line: { cue: '콜론 뒤 rarely is the final goal 이 생성은 끝이 아니라고 말하고, 빈칸은 그 말을 Thus 로 받는다', evidence: [2], quotes: ['rarely is the final goal'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 창의성의 흔한 정의로 시작하는 글이에요. 새롭고, 쓸모 있는 아이디어를 만드는 것.', '그런데 필자가 이 정의에서 자주 빠지는 부분이 있다고 해요.', '빈칸은 그 빠진 부분을 받아서 결론을 내리는 자리예요.'],
      ['빈칸 문장 앞에 Thus 가 있어요. 그러니 앞에서 이미 한 말을 다시 하는 자리예요.', '정의는 배경이고, 필자가 무시된다고 짚은 그 측면이 무엇인지 콜론 뒤를 꼭 읽고 가요.'],
      ['빈칸이 받아 오는 말은 어디에 있을까요?', ['무시된다고 짚은 측면', '창의성의 흔한 정의']],
    ),
    transform: transform(
      'R-BLANK',
      [
        [2, ['콜론 뒤를 봐요. 창의적인 아이디어를 내는 것이 //', en('rarely is the final goal'), '최종 목표인 경우는 드물대요. 내는 걸로 끝이 아니라는 거예요.']],
        [4, ['그럼 그다음은요? 서로의 아이디어를 평가하고, 키울 만한 걸 고르고, 안 될 것은 버린대요.', '생성 뒤에 단계가 줄줄이 있어요.']],
        [6, ['빈칸 다음 문장도 같은 쪽이에요. 아이디어가 조용히 사라져 버리면 그걸 내는 능력도 쓸모없대요.']],
        ['answer', ['그래서 창의적이라는 건 아이디어 생성에서 멈추지 않는다, 이게 빈칸이에요.', '넣어 읽으면 콜론 뒤 문장과 같은 말이 돼요.']],
      ],
      ['무시되는 측면을 직접 말하는 문장을 짚어 보세요', [2]],
    ),
    lures: {
      2: lure(2, 0,
        ['「useful 이 practical 이랑 같잖아. 실용에서 창의가 안 나온다는 거네.」 이 번 고른 친구들, 이랬죠.', en('useful (appropriate, feasible)'), '이건 아이디어를 재는 기준이에요. 어디서 생겨나는지 순서를 말한 게 아니에요.'],
        ['기원 이야기는 지문 어디에도 없고, Thus 앞 문장들은 다 생성 이후를 말해요.', '기준을 원인처럼 읽게 만든 인과 역전 함정이에요.'],
        ['쓸모는 재는 기준이지, 창의가 어디서 생기는지 말한 게 아니에요.', '기준을 원인으로 바꾼 인과 역전이에요.']),
      3: lure(3, 3,
        ['「innovate 가 있잖아. 창의는 혁신의 지름길.」 삼 번 고른 친구들, 이랬죠.', en('to successfully solve problems or innovate'), '같은 문장 뒤를 봐요. 정말 통하는, 이전보다 나은 아이디어가 필요하대요.'],
        ['지름길이 아니라 관문을 하나 더 세우는 말이에요.', '흔한 통념을 들고 온 지문 밖 상식 함정이에요.'],
        ['혁신엔 진짜 통하는 아이디어가 더 필요하대요. 지름길이 아니에요.', '통념을 붙인 지문 밖 상식이에요.']),
      4: lure(4, 6,
        ['「창의성 글이면 결말은 뜻밖의 성공이지.」 사 번 고른 친구들, 이랬죠.', '빈칸 다음 문장이 결말을 정해 놓았어요. //', en('die a silent death'), '아이디어가 조용히 죽어 버린대요.'],
        ['지문의 마지막 장면은 성공이 아니라 사라짐이에요.', '흔한 결말만 그럴듯한 무관 함정이에요.'],
        ['빈칸 뒤는 아이디어가 조용히 사라지는 장면이에요. 성공은 없어요.', '결말을 성공으로 바꿔 낀 무관이에요.']),
      5: lure(5, 0,
        ['「novel, useful 이 그대로 있네. 새로움과 쓸모의 긴장.」 오 번 고른 친구들, 이랬죠.', en('both novel (original, new)'), '지문 낱말이 제일 많이 들어간 선지라 안전해 보이죠.'],
        ['그 두 축은 정의, 곧 배경이에요. 필자는 그 뒤에 빠진 측면으로 넘어가요.', '낱말만 바꿔 배경을 결론에 앉힌 어휘 함정이에요.'],
        ['새로움과 쓸모는 정의의 배경이고, 결론은 그 뒤 선별 단계예요.', '낱말만 바꾼 어휘 함정이에요.']),
    },
  },
}

// ── #33 R-BLANK ─────────────────────────────────────────────────
items['M2506#33'] = {
  note: {
    gate: {
      stack: '제도적 관행이 우리의 결정에 영향을 준다',
      frame: 'mental institutions that',
      flips: false,
      note: '틀은 뒤집지 않는다 — 정신적 제도가 하는 일을 연구 결과가 채운다',
      answer: { piece: '우리의 경험과 해법에 영향', through: '제도가 우리의 주관적 경험과 해결에 영향을 준다', agree: true },
      lures: {
        2: { piece: '독립적 결정의 옹호자', through: '제도가 혼자 내리는 결정을 지지한다', agree: false },
        3: { piece: '사회 경험을 인지 체계 안에', through: '제도가 사회 경험을 인지 체계에 배치한다', agree: false, vocab: true },
        4: { piece: '환경의 주관적 해석', through: '제도가 환경에 대한 주관적 해석으로 이뤄진다', agree: false },
        5: { piece: '주관성 개념의 구성', through: '제도가 주관성이라는 개념을 세우게 돕는다', agree: false, vocab: true },
      },
    },
    roles: ['background', 'background', 'blank', 'support', 'evidence', 'example'],
    evidence: [4],
    support: [5],
    lureSpots: { 2: [0, 4], 3: [1], 4: [0, 4], 5: [4, 5] },
    lureHow: {
      2: '환경이 내적 과정을 돕는다는 말을 독립된 결정을 지지한다로 늘려, 결정이 제도에 좌우된다는 연구와 거꾸로 갔다',
      3: '앞 문장의 인지 체계라는 말을 되받아 배치 이야기로 옮겼다',
      4: '영향을 주는 제도와 받는 우리를 맞바꿔 제도가 해석으로 이뤄진다고 했다',
      5: '실제 결정과 감정이 좌우된다는 사실을 주관성 개념의 형성으로 넓혔다',
    },
    frame: '결합 체계 → 정신적 제도 → That is 연구 결과',
    pairs: {
      answer: [
        { from: 'our decisions are influenced by', to: 'affect our subjective experience', k: '근거' },
        { from: '제도 → 우리', to: '영향의 방향', k: '빈칸 틀', lid: 'mental institutions that' },
        { from: 'designed to manipulate our emotions', to: '감정까지 움직임', k: '뒷받침' },
      ],
      lures: {
        2: [{ from: 'aiding meaningful internal processes', to: 'advocates for independent decision-making', k: '방향', kind: '방향 뒤집힘', keep: '돕는다' }],
        3: [{ from: 'a complete cognitive system', to: 'within the cognitive system', k: '대상', kind: '낱말 되받기', keep: 'cognitive system' }],
        4: [{ from: 'influenced by various institutional practices', to: 'comprise subjective interpretations', k: '주체', kind: '주체 뒤집힘', keep: 'subjective' }],
        5: [{ from: 'our decisions are influenced', to: 'construction of our concept', k: '범위', kind: '범위 넓힘', keep: 'subjectivity' }],
      },
    },
  },
  case_line: { cue: '냉철하게 훈련받은 사람도 our decisions are influenced 라고 해, 제도가 우리 판단을 움직인다', evidence: [4], quotes: ['our decisions are influenced'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 마음과 바깥 환경이 한 몸처럼 움직인다는 글이에요. 필자는 이걸 결합된 체계라고 불러요.', '그러면 법이나 장비 같은 바깥의 것들이 마음의 제도가 된대요.', '빈칸은 그 제도가 무엇을 하느냐를 묻고 있어요.'],
      ['빈칸 문장 혼자서는 답이 안 정해져요. 다섯 개 다 문법적으로 들어가거든요.', '뒤에 That is 로 이어지는 연구 결과에서, 영향을 주는 쪽과 받는 쪽이 누구인지 화살표를 그려 와요.'],
      ['빈칸을 정하려면 어디를 봐야 할까요?', ['That is 뒤 연구 결과', '빈칸 문장 혼자']],
    ),
    transform: transform(
      'R-BLANK',
      [
        [4, ['That is 뒤를 봐요. 냉철한 의료인, 관료, 과학자로 훈련받았어도 //', en('our decisions are influenced by'), '여러 제도적 관행에 우리 결정이 휘둘린대요.', '화살표는 제도에서 우리 쪽으로 가요.']],
        [5, ['그 관행이 뭐냐면, 관료 절차, 병원 건물 설계, 법정 증거 규칙, 유치원과 마트 배치래요.', '끝에는 우리 감정을 움직이도록 짠 관습까지 나와요.']],
        ['answer', ['그러니 마음의 제도는 우리의 주관적 경험과 해법에 영향을 준다, 이게 빈칸이에요.', '지문의 수동 문장을 선지는 능동으로 돌려 말했을 뿐, 방향은 같아요.']],
      ],
      ['제도가 결정에 영향을 준다는 연구를 짚어 보세요', [4]],
    ),
    lures: {
      2: lure(2, 0,
        ['「환경이 내적 과정을 돕는대. 그러니 결정을 지지하는 옹호자.」 이 번 고른 친구들, 이랬죠.', en('aiding meaningful internal processes'), '돕는다는 말은 있어요.'],
        ['그런데 That is 뒤 연구는 아무리 훈련받아도 결정이 제도에 휘둘린다고 했어요. 독립적인 결정과 정반대예요.', '방향을 거꾸로 세운 반대 진술 함정이에요.'],
        ['결정이 제도에 휘둘린다는데 독립 결정을 옹호한다는 건 거꾸로예요.', '방향을 거꾸로 세운 반대 진술이에요.']),
      3: lure(3, 1,
        ['「앞에 cognitive system 이 있었잖아. 이어지는 말이네.」 삼 번 고른 친구들, 이랬죠.', en('a complete cognitive system'), '낱말이 겹치니 이어지는 것처럼 들려요.'],
        ['그런데 뒤 연구는 사회 경험을 어디에 놓는 이야기가 아니라, 제도가 결정에 미치는 영향이에요.', '앞 낱말을 되받기만 한 어휘 함정이에요.'],
        ['인지 체계는 앞 문장 낱말일 뿐, 뒤 연구는 영향 이야기예요.', '낱말을 되받은 어휘 함정이에요.']),
      4: lure(4, 4,
        ['「마음과 환경이 서로 오가니까, 제도도 주관적 해석으로 이뤄지겠지.」 사 번 고른 친구들, 이랬죠.', en('influenced by various institutional practices'), '영향을 주는 건 누구고, 받는 건 누구예요?'],
        ['주는 쪽이 제도, 받는 쪽이 우리 결정이에요. 선지는 제도를 우리 해석으로 만든다고 해서 둘을 맞바꿨어요.', '자리를 바꾼 주체 역전 함정이에요.'],
        ['제도가 주고 우리가 받는데, 선지는 그 자리를 맞바꿨어요.', '주고받는 쪽을 바꾼 주체 역전이에요.']),
      5: lure(5, 5,
        ['「subjective, subjectivity 가 계속 나오잖아.」 오 번 고른 친구들, 이랬죠.', '반복되는 낱말이라 요약처럼 들려요.', en('designed to manipulate our emotions'), '이 목록이 말하는 건 실제 감정과 결정이 움직인다는 사실이에요.'],
        ['주관성이라는 개념이 만들어진다는 건 지문이 댄 근거보다 훨씬 넓은 말이에요.', '근거를 넘어선 범위 과대 함정이에요.'],
        ['지문은 실제 결정과 감정이 움직인다는 것까지만 말해요.', '개념까지 키운 범위 과대예요.']),
    },
  },
}

// ── #34 R-BLANK ─────────────────────────────────────────────────
items['M2506#34'] = {
  note: {
    gate: {
      stack: '박과 조성 같은 기본 지각은 듣는 사람 사이에서 꽤 일정하다',
      frame: 'But I believe',
      flips: false,
      note: '바로 앞의 한정(완전한 일치는 아니다)을 But 으로 되돌려 필자 쪽 말을 다시 세운다',
      answer: { piece: '공통이 차이보다 훨씬 크다', through: '그래도 우리 사이의 공통점이 차이를 크게 앞선다', agree: true },
      lures: {
        1: { piece: '차이를 좁히려는 노력', through: '차이를 좁히려는 우리의 헌신이 나타날 것이다', agree: false },
        2: { piece: '공동체 안에서 진화', through: '기본 음악 행동은 공동체 안에서 진화한다', agree: false, vocab: true },
        3: { piece: '다양한 지각이 경험을 풍부하게', through: '다양한 지각이 함께하는 음악 경험을 풍부하게 한다', agree: false },
        5: { piece: '균일성보다 다양성', through: '음악 과정에서는 균일성보다 다양성이 중요하다', agree: false, vocab: true },
      },
    },
    roles: ['background', 'background', 'concession', 'claim', 'support', 'concession', 'blank'],
    evidence: [3],
    support: [4, 5],
    lureSpots: { 1: [2], 2: [1], 3: [2], 5: [5] },
    lureHow: {
      1: '음악 교육이 듣기를 키우는 데 쓰인다는 말을 차이를 좁히는 노력으로 바꿔 미래 예측을 붙였다',
      2: '가정으로 접어 둔 문화 · 역사 이야기를 기본 요소라는 말과 엮어 결론에 앉혔다',
      3: '양보로 처리한 훈련 수준 차이를 결론 자리로 끌어올렸다',
      5: '완전한 일치는 아니라는 한정을 다양성이 더 중요하다는 주장으로 뒤집었다',
    },
    frame: '양보(While) → 필자 진술 → 한정 → But 결론',
    pairs: {
      answer: [
        { from: 'relatively consistent across listeners', to: 'commonalities between us', k: '근거' },
        { from: 'not … complete uniformity', to: 'the differences 가 남아 있음', k: '빈칸 틀', lid: 'But I believe' },
        { from: 'find the beat', to: '대부분이 박을 찾는다', k: '뒷받침' },
      ],
      lures: {
        1: [{ from: 'devoted to developing and enriching', to: 'devotion to narrowing these differences', k: '대상', kind: '지문 밖 예측', keep: 'devote' }],
        2: [{ from: 'a particular culture and historical environment', to: 'evolve within communities', k: '범위', kind: '접은 가정 되살림', keep: '문화 · 공동체' }],
        3: [{ from: 'varies greatly between listeners', to: 'varied perceptions enrich', k: '자리', kind: '양보를 결론으로', keep: '다양한 지각' }],
        5: [{ from: 'complete uniformity', to: 'diversity rather than uniformity', k: '방향', kind: '방향 뒤집힘', keep: 'uniformity' }],
      },
    },
  },
  case_line: { cue: '필자는 박과 조성이 relatively consistent across listeners 라고 해, 공통 쪽에 무게를 둔다', evidence: [3], quotes: ['relatively consistent across listeners'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 음악을 어떻게 듣는지 모형으로 만들기 어렵다는 말로 시작하는 글이에요.', '듣는 사람마다 훈련이 달라 지각도 많이 다르다는 이야기가 먼저 나와요.', '그런데 필자가 While 로 그 말을 받아 넘기고, 자기 관심사를 따로 꺼내요.'],
      ['이 글은 양보하고, 주장하고, 한정하고, 다시 But 으로 돌아오는 흐름이에요.', '빈칸은 그 마지막 But 자리라서, 양보한 쪽이 아니라 필자가 직접 한 진술로 돌아가야 해요.'],
      ['But 뒤 빈칸이 돌아가는 곳은?', ['필자가 직접 한 진술', 'While 로 양보한 내용']],
    ),
    transform: transform(
      'R-BLANK',
      [
        [3, ['While 다음 필자 진술을 봐요. 박이나 조성 같은 기본 지각은 //', en('relatively consistent across listeners'), '듣는 사람들 사이에서 꽤 일정하대요.']],
        [4, ['예도 들어요. 대부분의 사람이 흔한 민요나 고전곡에서 박을 찾아낸대요.']],
        [5, ['그다음 한 발 물러서요. 완전히 똑같지는 않다, 전문가끼리도 가끔 다르게 듣는다.', '차이가 남아 있다는 건 인정한 거예요.']],
        ['answer', ['그리고 But. 차이는 있어도 우리 사이의 공통점이 그 차이를 훨씬 앞선다.', '차이를 없애지 않고 크기만 견주니, 한정과도 부딪치지 않아요.']],
      ],
      ['기본 지각이 일정하다고 말한 문장을 짚어 보세요', [3]],
    ),
    lures: {
      1: lure(1, 2,
        ['「다르다, 의견이 갈린다… 차이를 좁히려는 노력이 나오겠지.」 일 번 고른 친구들, 이랬죠.', en('devoted to developing and enriching'), '음악 교육이 듣기를 키우는 데 쓰인다는 말이에요. 차이를 좁힌다는 게 아니에요.'],
        ['미래에 무엇이 나타난다는 예측도 지문엔 없어요.', '학술 글다운 결말을 들고 온 지문 밖 상식 함정이에요.'],
        ['차이를 좁히려는 노력은 지문 어디에도 없는 말이에요.', '익숙한 결말을 붙인 지문 밖 상식이에요.']),
      2: lure(2, 1,
        ['「문화, 기본, 이걸 합치면 공동체 안에서 진화하는 기본 행동.」 이 번 고른 친구들, 이랬죠.', en('a particular culture and historical environment'), '이 말은 even if 안에 든 가정이에요.'],
        ['게다가 While this may be true 로 이미 접고 넘어간 부분이에요. But 뒤 빈칸이 접힌 걸 다시 꺼낼 수는 없어요.', '지문 낱말을 짜깁기한 어휘 함정이에요.'],
        ['문화와 공동체는 가정으로 접어 둔 이야기예요.', '낱말을 짜깁기한 어휘 함정이에요.']),
      3: lure(3, 2,
        ['「훈련에 따라 지각이 크게 다르다, 지문에 있는 말이잖아.」 삼 번 고른 친구들, 이랬죠.', en('varies greatly between listeners'), '맞아요, 지문에 있어요. 그런데 다음 문장이 어떻게 시작해요? // While this may be true.'],
        ['필자가 양보로 처리한 부분이에요. 빈칸은 그 양보 뒤 결론 자리고요.', '사실 한 조각을 결론으로 올린 부분 사실 함정이에요.'],
        ['지각 차이는 필자가 양보한 쪽이라 결론이 될 수 없어요.', '양보를 결론에 올린 부분 사실이에요.']),
      5: lure(5, 5,
        ['「바로 앞에 uniformity 가 있고 부정문이네. 균일성보다 다양성.」 오 번 고른 친구들, 이랬죠.', en('complete uniformity'), '완전한 일치는 아니라는 한정이에요. 다양성이 더 중요하다는 말이 아니에요.'],
        ['빈칸은 그 한정을 But 으로 다시 뒤집는 자리라, 선지는 필자와 거꾸로 서 있어요.', '필자의 But 과 거꾸로 선 반대 진술 함정이에요.'],
        ['완전히 같지 않다는 한정을 다양성 우위로 뒤집었어요.', '필자와 거꾸로 선 반대 진술이에요.']),
    },
  },
}

// ── #35 R-IRRELEVANT ────────────────────────────────────────────
items['M2506#35'] = {
  note: {
    roles: ['topic', 'topic', 'stage', 'stage', 'stage', 'off', 'stage'],
    evidence: [4, 5],
    accept_evidence: [5],
    support: [6],
    lureSpots: { 1: [2], 2: [3], 3: [4], 5: [6] },
    lureHow: {
      1: 'memorized 가 앞에서 세운 첫 단계를 되받는 표지인데, 그 고리를 못 보면 갑자기 실패 이야기가 시작된 것처럼 보인다',
      2: '결함 나열이 앞 문장의 성공하지 못한다를 풀어 쓴 각론인데, 묘사만 하는 곁가지처럼 보인다',
      3: 'However 가 초기 실패와 몇 주에 걸친 개선을 대비하는데, 같은 새의 같은 과정이라 역접이 과해 보인다',
      5: 'This process 가 미세 조정을 받고 두 단계 구분을 다시 쓰는데, 새 실험 사실이라 다른 단락처럼 보인다',
    },
    frame: '두 단계(기억 → 연습) 속 연습 단계의 시간 순 서술',
    pairs: {
      answer: [
        { from: 'fine-tunes his efforts', to: '미세 조정 과정', k: '앞 고리', hook: 'back' },
        { from: 'This process requires hearing', to: '이 과정 = 미세 조정', k: '뒤 고리', hook: 'fwd' },
        { from: 'preferences and limitations', to: '앞뒤에 다시 안 나오는 총평', k: '끊김' },
      ],
      lures: {
        1: [{ from: 'the memorized song', to: '첫 단계를 되받음', k: '고리', kind: '고리 이어짐', keep: 'memorized' }],
        2: [{ from: 'These early songs', to: 'initial efforts 를 받음', k: '고리', kind: '고리 이어짐', keep: 'These' }],
        3: [{ from: 'over several weeks or months', to: '초기 실패 ↔ 개선', k: '고리', kind: '고리 이어짐', keep: 'However' }],
        5: [{ from: 'deafened after memorization', to: '두 단계 구분 재사용', k: '고리', kind: '고리 이어짐', keep: 'This process' }],
      },
    },
  },
  case_line: { cue: 'This process 가 받을 것은 fine-tunes his efforts 라는 조정 과정인데, 그 사이에 연구 총평이 끼어 있다', evidence: [4, 6], quotes: ['fine-tunes his efforts', 'This process'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 새가 노래를 배우는 과정을 다룬 글이에요.', '첫머리가 두 단계를 세워요. 먼저 노래를 기억하고, 그다음 연습한다.', '그 뒤로 어린 새가 기억한 노래를 따라 부르는 장면이 이어져요.'],
      ['흐름 문제는 소재가 아니라 이어짐으로 봐요. 새 이야기는 다섯 문장 모두에 있으니까요.', '앞 문장이 남긴 말을 뒤 문장이 받는지, 지시어와 연결어를 고리 삼아 하나씩 이어 봐요.'],
      ['무관한 문장을 가리는 기준은?', ['앞뒤 고리가 이어지는지', '새 이야기가 나오는지']],
    ),
    transform: transform(
      'R-IRRELEVANT',
      [
        [4, ['고리를 따라가요. 처음 따라 부르기는 실패, 그 초기 노래는 음정도 박자도 엉망.', '그런데 However, 몇 주 몇 달 녹음을 보면 //', en('fine-tunes his efforts'), '새가 다듬고 다듬어 정확한 복사본을 만든대요.']],
        [6, ['이제 끝 문장 첫머리를 봐요. //', en('This process'), '이 과정, 무슨 과정이에요? 방금 그 다듬는 과정이에요.', '자기 노래를 들어야 다듬을 수 있다는 말이죠.']],
        [5, ['그런데 그 사이에 연구에서 나온 중요한 생각, 노래 학습은 선호와 한계가 빚는다는 문장이 껴 있어요.', '선호와 한계는 앞에도 뒤에도 다시 안 나와요.']],
        ['answer', ['이 문장을 빼면 다듬는 과정과 이 과정이 바로 붙어요. 그래서 이 문장이 흐름 밖이에요.']],
      ],
      ['This process 가 받는 내용이 있는 문장을 짚어 보세요', [4]],
    ),
    lures: {
      1: lure(1, 2,
        ['「갑자기 실패 얘기가 나오네. 이거 튀는 거 아냐?」 일 번 고른 친구들, 이랬죠.', en('the memorized song'), '기억한 노래, 이 말이 무엇을 받아요? // 앞에서 세운 첫 단계, 기억이에요.'],
        ['도입이 기억, 연습 두 단계를 세웠고, 이 문장은 그중 연습의 시작이에요.', '앞 단계를 받는 말을 놓친 지시어 선행사 절단 함정이에요.'],
        ['memorized 가 첫 단계를 받아 연습 장면을 열어요.', '앞을 받는 말을 놓친 지시어 선행사 절단이에요.']),
      2: lure(2, 3,
        ['「음정, 박자, 순서… 결함만 늘어놓네. 곁가지 같은데.」 이 번 고른 친구들, 이랬죠.', en('These early songs'), '이 초기 노래들, 바로 앞의 첫 시도를 받아요.'],
        ['앞 문장이 성공하지 못한다고 했으니, 어떻게 엉망인지 풀어 주는 거예요.', '나열을 떼어 낸 열거·병렬 절단 함정이에요.'],
        ['These early songs 가 앞의 첫 시도를 받아 실패를 풀어요.', '나열을 끊어 본 열거·병렬 절단이에요.']),
      3: lure(3, 4,
        ['「However 로 확 뒤집네. 같은 새 얘기인데 역접이 과하지 않아?」 삼 번 고른 친구들, 이랬죠.', en('over several weeks or months'), '몇 주, 몇 달에 걸친 녹음이에요. 시간이 흘렀다는 표지죠.'],
        ['처음엔 실패, 시간이 지나 개선. 이 대비를 However 가 잡아 줘요.', '역접의 방향을 잘못 읽은 연결사 방향 충돌 함정이에요.'],
        ['However 는 초기 실패와 시간 뒤 개선을 대비해요.', '역접을 잘못 읽은 연결사 방향 충돌이에요.']),
      5: lure(5, 6,
        ['「청력을 잃는 실험, 새로운 사실이네. 다른 단락에서 온 것 같아.」 오 번 고른 친구들, 이랬죠.', en('deafened after memorization'), '기억 뒤, 연습 전. 도입의 두 단계를 그대로 다시 써요.'],
        ['게다가 This process 가 앞의 다듬는 과정을 받아요. 끝에 놓인 게 자연스러워요.', '끝자리를 의심한 마무리 문장 위치 오판 함정이에요.'],
        ['기억 뒤 연습 전이라는 말이 두 단계를 다시 불러요.', '끝자리를 잘못 본 마무리 문장 위치 오판이에요.']),
    },
  },
}

// ── #36 R-ORDER ─────────────────────────────────────────────────
items['M2506#36'] = {
  note: {
    roles: ['given', 'given', 'A', 'A', 'A', 'B', 'B', 'C', 'C'],
    evidence: [4, 7],
    accept_evidence: [4],
    lureSpots: { 2: [5], 3: [7], 4: [3, 7], 5: [7, 8] },
    lureHow: {
      2: 'the burnt areas 의 정관사가 가리킬 소각 장면이 주어진 글에는 없는데, 불 다음 풀이라는 상식 순서로 붙였다',
      3: 'their animals 와 they 가 가리킬 목축업자와 가축이 그 앞 단락에 없다',
      4: '가축이 돌아온 장면을 데리고 나간 장면보다 먼저 두어 때가 뒤집혔다',
      5: '실제로 붙는 끝 짝을 먼저 찾고 두 단락을 통째로 앞당겨, their 가 받을 사람이 없어졌다',
    },
    frame: 'However 대비 표지 → 새싹 지시 → 결과 풀이',
    pairs: {
      answer: [
        { from: 'However, the pattern of burning', to: '원주민 ↔ 목축업자 대비', k: '주어진 글 → (A)', link: 'cue' },
        { from: 'new plant growth', to: 'The young shoots', k: '(A) → (C)', link: 'cue' },
        { from: 'reinforce the scrubby growth', to: 'further woody plants and shrubs', k: '(C) → (B)', link: 'cue' },
      ],
      lures: {
        2: [{ from: 'the burnt areas', to: '주어진 글 바로 뒤', k: '정관사', kind: '선행 장면 없음', keep: '불 → 풀' }],
        3: [{ from: 'their animals', to: '(B) 뒤', k: '지시어', kind: '선행 사람 없음', keep: '풀 → 새싹' }],
        4: [{ from: 'when they returned', to: '(A) 앞', k: '때', kind: '때 뒤집힘', keep: '소각 → 새싹' }],
        5: [{ from: 'their animals when they returned', to: '맨 앞', k: '지시어', kind: '짝을 통째 앞당김', keep: '(C) → (B)' }],
      },
    },
  },
  case_line: { cue: '새싹 The young shoots 와 their animals 는 소각 뒤 봄의 새 풀과 가축을 데리고 나간 장면을 받는다', evidence: [7], quotes: ['The young shoots', 'their animals'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 호주에서 들불은 자연스러운 일이고, 원주민은 수천 년 동안 일부러 불을 놓아 땅을 관리했대요.', '이어질 세 단락에는 목축업자, 가축, 새싹, 덤불이 나와요.', '사람과 가축이 언제 처음 등장하는지가 길잡이예요.'],
      ['순서 문제는 단락 첫머리가 무엇을 요구하는지 봐요.', 'their, they 같은 말이 누구를 받는지, 정관사 the 가 붙은 말이 앞에서 이미 나왔는지 하나씩 따져요.'],
      ['단락을 이을 때 먼저 확인할 것은?', ['지시어가 받을 말이 앞에 있는지', '같은 낱말이 반복되는지']],
    ),
    transform: transform(
      'R-ORDER',
      [
        [2, ['However 로 시작하는 단락을 봐요. 목축업자들이 들여온 불 놓기는 예전 방식과 달랐대요.', '원주민의 오랜 관행과 대비되니 주어진 글 바로 뒤예요.']],
        [4, ['그 단락 끝에서 불이 덤불을 치우고, 다음 봄에 새 풀이 돋게 했대요.', en('new plant growth'), '새 풀, 이 말이 남았어요.']],
        [7, ['그걸 받는 단락이 있어요. //', en('The young shoots'), '어린 싹이 돌아온 가축의 먹이가 됐대요. their animals 도 앞 단락의 가축이에요.']],
        ['answer', ['그 단락 끝은 그 관행이 덤불을 오히려 키웠다는 결과예요. 이걸 풀과 관목이 다시 자라 또 태웠다는 단락이 이어 받아요.', '그래서 대비, 새싹, 결과 풀이 차례로 이어져요.']],
      ],
      ['새 풀이 돋았다는 말이 남은 문장을 짚어 보세요', [4]],
    ),
    lures: {
      2: lure(2, 5,
        ['「불 놓았다, 탄 자리에 풀이 돋는다. 순서 맞잖아.」 이 번 고른 친구들, 이랬죠.', en('the burnt areas'), '그 탄 자리, 정관사예요. 어느 불로 탄 자리인지 앞에서 정해져 있어야 해요.'],
        ['주어진 글은 수천 년 관행을 말할 뿐, 특정 소각 장면이 없어요.', '정관사가 앞에서 처음 나온 말을 요구하는데 그걸 어긴 첫 등장 위반 함정이에요.'],
        ['탄 자리를 가리킬 소각 장면이 주어진 글에는 없어요.', '정관사를 놓친 첫 등장 위반이에요.']),
      3: lure(3, 7,
        ['「풀 다음에 어린 싹, 식물 얘기가 쭉 이어지네.」 삼 번 고른 친구들, 이랬죠.', en('their animals'), '그들의 가축, 그들은 누구예요?'],
        ['풀 단락에는 풀, 나무, 관목, 불만 있어요. 목축업자와 가축은 However 단락에서 처음 나와요.', '그들이 받을 사람을 끊어 버린 지시어 선행사 절단 함정이에요.'],
        ['their 가 받을 목축업자가 풀 단락에는 없어요.', '받을 사람을 끊은 지시어 선행사 절단이에요.']),
      4: lure(4, 7,
        ['「불 놓고, 새싹 나고, 가축이 먹고. 그다음에 However 반전.」 사 번 고른 친구들, 이랬죠.', en('when they returned'), '돌아왔을 때래요. 그럼 데리고 나간 장면은 어디 있어요?'],
        ['가축을 겨울 동안 데리고 나간 건 However 단락이에요. 돌아온 이야기가 먼저 오면 때가 뒤집혀요.', '시간이 거꾸로 선 시간·인과 순서 역전 함정이에요.'],
        ['나간 장면보다 돌아온 장면이 먼저 오면 때가 뒤집혀요.', '때가 거꾸로 선 시간·인과 순서 역전이에요.']),
      5: lure(5, 8,
        ['「덤불을 키웠다, 관목이 다시 자랐다. 이 짝은 딱 붙는데.」 오 번 고른 친구들, 이랬죠.', en('reinforce the scrubby growth'), '맞아요, 이 짝은 진짜 붙어요. 문제는 그 짝을 통째로 맨 앞에 둔 거예요.'],
        ['그러면 새싹 단락의 their animals 가 주어진 글의 원주민을 받게 돼요. 거기엔 가축이 없어요.', '받을 말보다 지시어를 먼저 당긴 지시어 선행사 앞당김 함정이에요.'],
        ['짝은 맞지만 맨 앞에 두면 their 가 받을 가축이 없어요.', '가축보다 their 를 먼저 둔 지시어 선행사 앞당김이에요.']),
    },
  },
}

// ── #37 R-ORDER ─────────────────────────────────────────────────
items['M2506#37'] = {
  note: {
    roles: ['given', 'A', 'A', 'A', 'B', 'B', 'C', 'C', 'C'],
    evidence: [4, 8],
    accept_evidence: [4],
    lureSpots: { 1: [1], 2: [5, 1], 4: [8, 1], 5: [4, 6] },
    lureHow: {
      1: 'Their 가 받을 복수의 사람이 주어진 글에 없는데, organization 낱말이 겹쳐 이어 붙였다',
      2: 'function 은 기능이지 사람이 아닌데, 인적 자원 개발이라는 같은 말에 끌려 Their 를 그쪽에 붙였다',
      4: '실제로 붙는 두 단락을 먼저 찾아 통째로 맨 앞에 놓고, For example 단락을 뒤로 밀었다',
      5: '직원의 책임 단락을 큰 틀로 보고, 조직 제도를 드는 For example 단락이 그 예시인 것처럼 붙였다',
    },
    frame: 'For example 예시 표지 → 문제 제기 → Rather → Their',
    pairs: {
      answer: [
        { from: 'For example, performance evaluation', to: '주어진 글의 관행을 예시', k: '주어진 글 → (B)', link: 'cue' },
        { from: 'may be dramatically changed', to: 'Formal training programs … insufficient', k: '(B) → (C)', link: 'cue' },
        { from: 'must become learning facilitators', to: 'Their role', k: '(C) → (A)', link: 'cue' },
      ],
      lures: {
        1: [{ from: 'Their role should be', to: '맨 앞', k: '지시어', kind: '선행 사람 없음', keep: 'organization' }],
        2: [{ from: 'the human resource development function', to: 'Their 의 선행사', k: '지시어', kind: '기능을 사람으로', keep: '(B) 첫 자리' }],
        4: [{ from: 'learning facilitators', to: '맨 앞 짝', k: '순서', kind: '짝을 통째 앞당김', keep: '(C) → (A)' }],
        5: [{ from: 'every employee must take', to: 'For example 의 상위 진술', k: '예시', kind: '예시 관계 어긋남', keep: '(A) 끝' }],
      },
    },
  },
  case_line: { cue: '사람 명사 learning facilitators 가 처음 나온 뒤에야 Their role 이 받을 사람이 생긴다', evidence: [8], quotes: ['learning facilitators'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 조직이 배우도록 돕는 인사 관리 관행이 여럿 필요하다는 주어진 글이에요.', '이어질 단락에는 평가와 보상 제도, 배우는 조직의 직원, 인적 자원 개발 담당자가 나와요.', '사람과 제도가 섞여 있어서 지시어가 무엇을 받는지 헷갈리기 쉬워요.'],
      ['단락 첫머리의 Their 나 For example 같은 말이 앞에 무엇을 요구하는지 봐요.', '특히 Their 는 복수의 사람을 받아야 해요. 그 사람 명사가 어디서 처음 나오는지 찾아 두고 가요.'],
      ['Their 가 받을 수 있는 말은?', ['복수의 사람 명사', '제도나 기능 명사']],
    ),
    transform: transform(
      'R-ORDER',
      [
        [4, ['For example 로 시작하는 단락이 있어요. 예를 들면, 평가와 보상 제도.', '무엇의 예예요? 주어진 글의 여러 인사 관리 관행이에요. 그래서 맨 앞이에요.']],
        [5, ['그 단락 끝은 인적 자원 개발 기능이 크게 바뀔 수 있다예요. 어떻게 왜 바뀌는지가 남았죠.']],
        [8, ['그걸 받는 단락이 정해진 교육 과정은 부족하다고 하고, 끝에서 사람을 처음 꺼내요. //', en('must become learning facilitators'), '담당자들이 배움을 돕는 사람이 돼야 한대요.']],
        ['answer', ['이제야 Their 가 받을 사람이 생겼어요. Their role 로 시작하는 단락이 맨 끝이에요.', '예시, 변화의 이유, 그 사람들의 역할 순서로 이어져요.']],
      ],
      ['사람 명사가 처음 나오는 문장을 짚어 보세요', [8]],
    ),
    lures: {
      1: lure(1, 1,
        ['「organization 으로 끝나고 organization 으로 시작하네. 이어지겠다.」 일 번 고른 친구들, 이랬죠.', en('Their role should be'), '그들의 역할, 그들은 누구예요?'],
        ['주어진 글에는 관행만 있고 사람이 없어요. 사람은 배움을 돕는 사람이 돼야 한다는 문장에서 처음 나와요.', '받을 사람이 없는 사람 지시어 선행사 없음 함정이에요.'],
        ['주어진 글엔 Their 가 받을 사람이 없어요.', '사람 지시어 선행사 없음이에요.']),
      2: lure(2, 5,
        ['「예시 단락 다음, 인적 자원 개발 얘기로 Their 이어지면 되겠다.」 이 번 고른 친구들, 이랬죠.', en('the human resource development function'), '이 주어는 기능이에요. 사람이 아니에요.'],
        ['Their 는 복수의 사람을 받아야 해요. 기능은 그 자리를 못 채워요.', '기능과 사람을 섞은 기능과 사람의 지시 대상 혼동 함정이에요.'],
        ['function 은 기능이라 Their 가 받을 사람이 아니에요.', '기능과 사람의 지시 대상 혼동이에요.']),
      4: lure(4, 8,
        ['「배움을 돕는 사람, 그다음 Their role. 이 짝은 확실해.」 사 번 고른 친구들, 이랬죠.', en('learning facilitators'), '맞아요, 이 둘은 진짜 붙어요. 그런데 그 짝을 통째로 맨 앞에 뒀죠.'],
        ['그러면 For example 단락이 예시할 일반 진술이 사라져요. 그 일반 진술은 주어진 글이에요.', '옳은 짝을 너무 앞으로 당긴 옳은 인접쌍 앞당김 함정이에요.'],
        ['짝은 맞지만, For example 이 받을 주어진 글 바로 뒤를 빼앗았어요.', '짝째 당긴 옳은 인접쌍 앞당김이에요.']),
      5: lure(5, 6,
        ['「배우는 조직, 모든 직원, 큰 틀을 세우는 첫 단락 같은데.」 오 번 고른 친구들, 이랬죠.', en('every employee must take'), '이건 직원의 책임 이야기예요.'],
        ['For example 단락이 드는 건 평가와 보상 제도, 조직이 운영하는 제도예요. 직원 책임의 예가 아니에요.', 'For example 의 상위 진술 오인 함정이에요. 예시 표지는 그 예가 무엇의 예인지부터 맞춰요.'],
        ['평가 · 보상 제도는 직원 책임의 예가 아니라 관행의 예예요.', 'For example 의 상위 진술 오인이에요.']),
    },
  },
}

// ── #38 R-INSERT ────────────────────────────────────────────────
items['M2506#38'] = {
  note: {
    roles: ['given', 'claim', 'support', 'support', 'claim', 'turn', 'outlook'],
    evidence: [4, 5],
    accept_evidence: [4],
    support: [0],
    lureSpots: { 1: [1, 2], 2: [2, 3], 3: [3, 4], 5: [5, 6] },
    lureHow: {
      1: '앞 문장의 measured emissions 와 낱말이 겹쳐 붙어 보이지만, 정밀한 겨냥을 풀어 쓴 부연을 끊는다',
      2: 'thus 의 근거가 측정 비용으로 바뀌어, 비싸서 줄일 유인이 생긴다는 엉뚱한 인과가 된다',
      3: '요약 문장 앞에 단점을 넣으면 전환 표지 없이 단점 다음 큰 매력이 와 버린다',
      5: '기술 발전 뒤에 비용 문제를 두면 Nevertheless 가 양보할 대상을 잃고 전망의 근거가 뒤집힌다',
    },
    frame: '긍정 평가 → (주어진 문장: 비용 문제) → Nevertheless 기술 발전',
    pairs: {
      answer: [
        { from: 'directly on measured emissions', to: 'Continuous emissions measurement 로 화제 이동', k: '앞 고리', hook: 'back' },
        { from: 'a major disincentive', to: 'Nevertheless 가 양보할 부정 진술', k: '뒤 고리', hook: 'fwd' },
      ],
      lures: {
        1: [{ from: 'very precisely targeted', to: '비용 문제 끼움', k: '고리', kind: '부연 끊김', keep: 'measured emissions' }],
        2: [{ from: 'The polluter thus has', to: '측정 비용 → 유인', k: '고리', kind: '근거 바뀜', keep: 'costly' }],
        3: [{ from: 'The great attraction', to: '단점 → 큰 매력', k: '고리', kind: '전환 표지 없음', keep: '장단 대비' }],
        5: [{ from: 'In the future, it may', to: '비용 → 전망', k: '고리', kind: '양보 대상 잃음', keep: '측정' }],
      },
    },
  },
  case_line: { cue: 'Nevertheless 는 앞에 부정 진술을 요구하는데, 그 앞까지는 측정 과세의 장점만 이어진다', evidence: [4, 5], quotes: ['Nevertheless'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 측정한 배출량에 세금을 매기는 환경세 이야기예요.', '주어진 문장은 계속 측정하는 데 돈이 많이 든다는 말이에요. // 그게 직접 과세를 막는 큰 걸림돌일 수 있대요.', '장점 이야기 사이에 단점 하나가 들어갈 자리를 찾는 거죠.'],
      ['끼워 넣기는 두 고리를 다 걸어야 해요.', '앞 문장이 남긴 말을 주어진 문장이 받는지 봐요. // 그리고 주어진 문장이 남긴 말을 뒤 문장이 받는지, 특히 뒤 연결어를 꼭 봐요.'],
      ['주어진 문장의 성격은?', ['측정 과세의 단점', '측정 과세의 장점']],
    ),
    transform: transform(
      'R-INSERT',
      [
        [4, ['앞부분은 장점만 이어져요. 정확히 겨냥한다, 더 오염하면 그만큼 낸다, 그래서 줄일 유인이 생긴다.', '그리고 큰 매력이 있대요. //', en('The great attraction'), '세금을 줄이려는 행동이 곧 배출을 줄이는 행동이라는 것.']],
        [5, ['그다음 문장 첫머리를 봐요. //', en('Nevertheless'), '그럼에도 불구하고, 측정 기술이 빠르게 발전해 왔대요.', '무엇에도 불구하고예요? 앞에 단점이 있어야 하는데, 앞은 다 장점이에요.']],
        ['answer', ['그래서 큰 매력 문장과 Nevertheless 사이에 측정이 비싸다는 주어진 문장이 들어가요.', '앞의 측정 이야기를 받고, 뒤의 양보 표지에 단점을 넘겨 주니 두 고리가 다 걸려요.']],
      ],
      ['양보 표지로 시작하는 문장을 짚어 보세요', [5]],
    ),
    lures: {
      1: lure(1, 2,
        ['「바로 앞이 measured emissions, 주어진 문장도 measurement. 붙이자.」 일 번 고른 친구들, 이랬죠.', en('it pays additional tax directly'), '이 자리 뒤 문장은 더 오염하면 그만큼 낸다는 말이에요. 정확히 겨냥한다를 풀어 준 거죠.'],
        ['그 사이에 비용 문제를 넣으면 풀이가 끊기고, 단점을 받아 줄 역접도 없어요.', '같은 낱말에 끌린 어휘 반복 유인 함정이에요.'],
        ['낱말이 겹쳐도 정확한 겨냥과 그 풀이 사이를 끊게 돼요.', 'measured 라는 낱말에 끌린 어휘 반복 유인이에요.']),
      2: lure(2, 3,
        ['「뒤 문장에 less costly 가 있네. 비용 얘기끼리 붙이자.」 이 번 고른 친구들, 이랬죠.', en('The polluter thus has'), '그래서, 이 thus 가 무엇을 근거로 받아요? 더 오염하면 더 낸다는 앞 문장이에요.'],
        ['사이에 주어진 문장을 넣으면 측정이 비싸서 줄일 유인이 생긴다는 이상한 말이 돼요.', 'thus 가 받을 근거를 끊는 지시어 선행사 절단 함정이에요.'],
        ['thus 의 근거가 측정 비용으로 바뀌면 인과가 엉켜요.', '근거를 끊는 지시어 선행사 절단이에요.']),
      3: lure(3, 4,
        ['「뒤가 큰 매력이니까, 앞에 단점을 두면 장단 대비가 되겠네.」 삼 번 고른 친구들, 이랬죠.', en('The great attraction'), '이 문장은 바로 앞 유인 이야기를 한 줄로 정리한 결론이에요.'],
        ['단점 다음 큰 매력으로 뒤집히려면 역접 표지가 있어야 하는데, 이 문장엔 없어요.', '연결어 방향을 잘못 기대한 연결사 방향 충돌 함정이에요.'],
        ['역접 없이 단점 다음 큰 매력이 오면 흐름이 꺾여요.', '방향을 잘못 기대한 연결사 방향 충돌이에요.']),
      5: lure(5, 6,
        ['「모니터링 기술 얘기 뒤에 측정 비용, 둘 다 측정이니 붙여 두자.」 오 번 고른 친구들, 이랬죠.', en('In the future, it may'), '이건 기술이 발전했으니 앞으로 더 넓게 쓸 수 있겠다는 전망이에요.'],
        ['그 앞에 비싸서 과세를 막는다를 두면 전망의 근거가 거꾸로 서고, Nevertheless 도 양보할 대상을 잃어요.', '앞뒤 사건 순서를 뒤집은 시간·인과 순서 역전 함정이에요.'],
        ['기술 발전과 전망 사이에 비용 문제가 끼면 근거가 거꾸로 서요.', '순서를 뒤집은 시간·인과 순서 역전이에요.']),
    },
  },
}

module.exports = items
