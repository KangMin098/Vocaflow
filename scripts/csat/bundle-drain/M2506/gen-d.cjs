// scripts/csat/bundle-drain/M2506/gen-d.cjs — M2506 #39~#45 item-v1 작성본(원천: input.json · 최신 발행 분석)
// #41~#42 · #43~#45 는 지문을 함께 쓰는 세트 — 다른 문항의 정답 · 판정 결론은 말하지 않는다(SCENE_DATA_SPEC 장문 세트 누설 기준).
const { en, open, transform, lure } = require('./lib.cjs')
const items = {}

// ── #39 R-INSERT ────────────────────────────────────────────────
items['M2506#39'] = {
  note: {
    roles: ['given', 'claim', 'case', 'case', 'case', 'conclusion', 'outlook'],
    evidence: [5],
    support: [6],
    lureSpots: { 1: [1, 2], 2: [2, 3], 3: [3, 4], 4: [4, 5] },
    lureHow: {
      1: '예고 문장 뒤에는 감상자의 행위가 없어 This active involvement 가 받을 말이 없고, 예고와 첫 항목 사이가 끊긴다',
      2: '모형을 만들도록 돕는 주체는 양식이라 감상자의 능동적 관여가 아니고, 재현 작품 설명이 그 뒤로 이어진다',
      3: '재현과 표현의 두 짝 사이에 일반 진술을 끼우면 대비가 흐려지고, 앞은 이끌려 가는 수동 서술이다',
      4: '뒤 문장 Thus 의 근거가 부조화 양식에서 능동적 관여로 바뀌어 버린다',
    },
    frame: '지시어 This active involvement 의 앞 고리 + 태도 전환으로 넘기는 뒤 고리',
    pairs: {
      answer: [
        { from: 'an “aesthetic attitude” is needed', to: 'This active involvement 가 받는 요구', k: '앞 고리', hook: 'back' },
        { from: 'depth of aesthetic processing', to: '두 태도 오가기로 넓힘', k: '뒤 고리', hook: 'fwd' },
      ],
      lures: {
        1: [{ from: 'There are interesting trade-offs', to: '능동적 관여의 선행사', k: '고리', kind: '선행 행위 없음', keep: '예고' }],
        2: [{ from: 'the construction of mental models', to: '능동적 관여', k: '고리', kind: '낱말에 끌림', keep: '만든다' }],
        3: [{ from: 'carry the viewer along', to: '능동적 관여', k: '고리', kind: '수동을 능동으로', keep: '화제 전환' }],
        4: [{ from: 'creating a disquieting atmosphere', to: 'Thus 의 근거', k: '고리', kind: '근거 바뀜', keep: '표현주의' }],
      },
    },
  },
  case_line: { cue: '미적 태도가 필요하다는 요구 an “aesthetic attitude” is needed 가 나온 뒤에야 능동적 관여를 가리킬 말이 생긴다', evidence: [5], quotes: ['an “aesthetic attitude” is needed'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 그림이나 연극에서 소재와 양식 사이 무게가 어떻게 갈리는지 다루는 글이에요.', '현실을 닮은 재현 작품과 낯선 양식의 표현주의 작품이 차례로 나와요.', '주어진 문장은 어떤 능동적인 관여가 깊은 감상의 바탕이 된다는 말이에요.'],
      ['주어진 문장 맨 앞 지시어부터 봐요. 이 능동적 관여, 앞에 그 관여가 이미 나와 있어야 해요.', '감상자가 스스로 무언가를 하도록 요구받는 대목이 어디서 처음 나오는지 찾아 두고 가요.'],
      ['주어진 문장의 지시어가 요구하는 것은?', ['앞에 나온 감상자의 능동적 행위', '앞에 나온 작품 종류의 이름']],
    ),
    transform: transform(
      'R-INSERT',
      [
        [3, ['재현 작품 쪽은 즐거움과 궁금함이 관객을 끝까지 데려간대요. 데려가는 거라 관객은 수동이에요.']],
        [5, ['Thus 문장을 봐요. 작품이 덜 읽히면 관습에서 벗어난 형식이 관객에게 일깨운대요.', en('an “aesthetic attitude” is needed'), '미적 태도가 필요하다고요. 처음으로 관객이 스스로 무언가를 해야 해요.']],
        [6, ['그 뒤 문장은 일상의 실용적 태도와 미적 태도를 오가는 능력이 균형 잡힌 삶의 바탕이래요.']],
        ['answer', ['그래서 미적 태도가 필요하다는 문장 바로 뒤에 이 능동적 관여가 들어가요.', '앞의 요구를 받고, 깊은 감상의 바탕이라고 키워서 삶 이야기로 넘겨 줘요.']],
      ],
      ['관객에게 미적 태도를 요구하는 문장을 짚어 보세요', [5]],
    ),
    lures: {
      1: lure(1, 1,
        ['「무언가 깊은 이야기가 시작되네. 여기 넣자.」 일 번 고른 친구들, 이랬죠.', en('There are interesting trade-offs'), '흥미로운 맞교환이 있다는 예고예요. 감상자가 하는 일은 하나도 없어요.'],
        ['이 능동적 관여가 받을 말이 앞에 없고, 뒤 문장은 예고된 첫 항목이라 둘 사이가 끊겨요.', '받을 말을 끊어 놓은 지시어 선행사 절단 함정이에요.'],
        ['예고 문장엔 감상자 행위가 없어 지시어가 받을 게 없어요.', '받을 말을 끊은 지시어 선행사 절단이에요.']),
      2: lure(2, 2,
        ['「머릿속 모형을 만든다, 이게 능동적 관여 아냐?」 이 번 고른 친구들, 이랬죠.', en('the construction of mental models'), '그런데 모형을 만들도록 돕는 게 누구예요? 배경 양식이에요.'],
        ['게다가 뒤 문장도 재현 작품 설명이 이어져요. 관객은 이끌려 가고요.', '만든다는 낱말에 끌린 어휘 반복 유인 함정이에요.'],
        ['모형을 돕는 건 양식이고, 관객은 아직 이끌려 가요.', '만든다는 말에 끌린 어휘 반복 유인이에요.']),
      3: lure(3, 4,
        ['「재현에서 표현주의로 화제가 바뀌니까 이음매에 넣기 좋겠다.」 삼 번 고른 친구들, 이랬죠.', en('In highly expressionist works'), '이건 앞에서 예고한 맞교환의 둘째 짝이에요.'],
        ['두 짝 사이에 일반 진술을 끼우면 대비가 흐려지고, 앞 문장은 관객이 끌려가는 수동이라 받을 관여도 없어요.', '짝 사이를 끊은 열거·병렬 절단 함정이에요.'],
        ['재현과 표현주의 두 짝 사이를 끊으면 대비가 흐려져요.', '짝을 끊은 열거·병렬 절단이에요.']),
      4: lure(4, 5,
        ['「불편한 분위기, 관객이 애써야 하니까 능동적 관여.」 사 번 고른 친구들, 이랬죠.', '그 다음 문장 첫머리가 Thus 예요.', '이 Thus 는 부조화한 양식이 불편함을 만든다는 바로 앞 문장을 근거로 받아요.'],
        ['사이에 주어진 문장을 넣으면 Thus 가 엉뚱한 근거에서 결론을 끌어내요. 관여를 가리키는 말도 아직 안 나왔고요.', '지시어를 받을 말보다 앞에 둔 지시어 선행사 앞당김 함정이에요.'],
        ['Thus 가 받을 근거가 바뀌고, 관여를 가리킬 말도 아직 없어요.', 'Thus 앞에 끼워 넣은 지시어 선행사 앞당김이에요.']),
    },
  },
}

// ── #40 R-SUMMARY ───────────────────────────────────────────────
items['M2506#40'] = {
  note: {
    roles: ['background', 'concession', 'claim', 'evidence', 'claim', 'summary'],
    evidence: [4],
    support: [1, 2, 3],
    lureSpots: { 1: [4], 3: [0, 3], 4: [1], 5: [4] },
    lureHow: {
      1: '(A) 는 맞추고, (B) 에 역할의 중요도가 아닌 성질 말을 넣었다',
      3: '사람들의 경향을 성장이 지배적이라는 평가로 옮겨, 작은 부분만 설명한다는 말과 거꾸로 갔다',
      4: '기여를 부정할 수 없다는 성장을 방해한다는 쪽으로 돌렸다',
      5: '(A) 는 맞추고, (B) 에 지문이 다루지 않는 비용 기준을 넣었다',
    },
    frame: '경제 성장 인정(somewhat) ↔ 직접 지원 필수 — 두 칸의 세기',
    pairs: {
      answer: [
        { from: 'cannot be denied', to: 'fruitful', k: '(A)' },
        { from: 'The real achievements … lie in', to: 'critical', k: '(B)' },
      ],
      lures: {
        1: [{ from: 'cannot hope to prevent famines without', to: 'complicated', k: '(B)', kind: '세기를 성질로', keep: '(A) productive' }],
        3: [{ from: 'at best only a small part', to: 'dominant', k: '(A)', kind: '세기 뒤집힘', keep: '경제 성장' }],
        4: [{ from: 'contribution of greater economic success', to: 'restrictive', k: '(A)', kind: '방향 뒤집힘', keep: '(B) appropriate' }],
        5: [{ from: 'direct public support', to: 'cost-effective', k: '(B)', kind: '지문 밖 기준', keep: '(A) desirable' }],
      },
    },
  },
  case_line: { cue: '기근을 막은 진짜 성과는 direct public support 에 있다고 해, 직접 돕기가 결정적인 역할이다', evidence: [4], quotes: ['direct public support'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 기근의 위험을 어떻게 줄이느냐를 다룬 글이에요.', '위기가 지나가면 사람들은 경제를 키우는 데서 답을 찾으려 한대요. 필자는 그걸 일단 인정해요.', '그리고 At the same time 으로 다른 쪽을 꺼내요.'],
      ['요약문은 두 칸이에요. 경제 성장 칸, 직접 돕기 칸.', '칸마다 지문이 얼마나 센 말을 썼는지, 인정은 약하게인지 강하게인지까지 들고 가서 선지 낱말의 세기와 맞대요.'],
      ['요약문 두 칸이 가리키는 것은?', ['경제 성장과 직접 돕기', '농업과 식량 생산']],
    ),
    transform: transform(
      'R-SUMMARY',
      [
        [1, ['먼저 경제 성장. 그 기여는 부정할 수 없대요.', en('cannot be denied'), '요약문엔 somewhat 이 붙었으니, 어느 정도 성과가 있다는 정도면 돼요.']],
        [3, ['그런데 보츠와나, 케냐, 짐바브웨의 성장은 기근을 막은 성공의 작은 부분만 설명한대요.']],
        [4, ['진짜 성과는 어디 있대요? //', en('direct public support'), '위기 때 사람들에게 직접 공공 지원을 준 데 있대요.', '그 앞 문장은 이게 없으면 기근을 막을 수 없다고까지 했어요.']],
        ['answer', ['그러니 (A) 는 성과가 있는, (B) 는 없어서는 안 되는 결정적인 역할이에요.', '(A) 는 여러 선지가 함께 맞으니, 실제로 가르는 칸은 (B) 예요.']],
      ],
      ['기근을 막은 진짜 성과를 말하는 문장을 짚어 보세요', [4]],
    ),
    lures: {
      1: lure(1, 4,
        ['「productive, 생산적인. (A) 는 맞잖아.」 일 번 고른 친구들, 이랬죠.', '맞아요, (A) 칸은 문제없어요. (B) 를 봐요. complicated, 복잡한.', en('The real achievements of these countries'), '이 문장은 직접 지원이 얼마나 중요한지만 말해요.'],
        ['복잡하다는 건 중요도가 아니라 성질이에요. 지문에 그런 말이 없어요.', '(B) 칸에 엉뚱한 말을 넣은 무관 함정이에요.'],
        ['(B) 의 복잡한은 중요도가 아니라 성질 말이고, 지문에 없어요.', '(B) 가 엉뚱한 무관이에요.']),
      3: lure(3, 3,
        ['「경제 성장을 주된 해법으로 본다고 했잖아. dominant.」 삼 번 고른 친구들, 이랬죠.', en('at best only a small part'), '기껏해야 작은 부분만 설명한대요.'],
        ['주된 해법이라는 건 사람들의 경향일 뿐, 필자는 성장을 작은 부분으로 낮췄어요. 지배적이라는 말과 정반대예요.', '세기를 거꾸로 잡은 반대 진술 함정이에요.'],
        ['작은 부분만 설명한다는데 지배적이라니 거꾸로예요.', '(A) 의 세기를 거꾸로 잡은 반대 진술이에요.']),
      4: lure(4, 1,
        ['「(B) appropriate, 적절한. 무난한데.」 사 번 고른 친구들, 이랬죠.', '그런데 (A) 가 restrictive, 성장이 기근 위험 줄이기를 막는다는 말이 돼요.', en('cannot be denied'), '기여를 부정할 수 없다고 했어요.'],
        ['도움이 되는 걸 방해로 돌렸으니 방향이 뒤집혔어요. (B) 적절한도 없으면 안 된다는 세기에 못 미치고요.', '(A) 를 뒤집은 반대 진술 함정이에요.'],
        ['기여를 인정한 성장을 방해한다고 했으니 방향이 뒤집혔어요.', '(A) 를 뒤집은 반대 진술이에요.']),
      5: lure(5, 4,
        ['「정부 지원이면 비용 효율, 흔히 하는 말이잖아.」 오 번 고른 친구들, 이랬죠.', en('direct public support'), '이 문장이 말하는 건 효과의 크기예요. 돈이 얼마 드는지는 한 번도 안 나와요.'],
        ['비용을 따지는 기준은 지문 밖에서 들고 온 거예요.', '정책 평가의 익숙한 말을 붙인 지문 밖 상식 함정이에요.'],
        ['지문은 비용을 다루지 않아요. 효과의 크기만 말해요.', '익숙한 평가어를 붙인 지문 밖 상식이에요.']),
    },
  },
}

// ── #41 X-TITLE ─────────────────────────────────────────────────
items['M2506#41'] = {
  note: {
    roles: ['definition', 'scope', 'support', 'claim', 'claim', 'support', 'support', 'conclusion'],
    evidence: [4],
    support: [5, 6, 7],
    lureSpots: { 1: [0], 2: [5, 7], 4: [1], 5: [2] },
    lureHow: {
      1: '윤리적 사고를 설명하려고 빌려 온 비판적 사고를 제목의 중심으로 올렸다',
      2: '개인의 요인이 행동 규범을 만든다는 방향을 윤리가 규범에 영향을 준다로 뒤집었다',
      4: '이 글이 다루지 않겠다고 떼어 낸 윤리 이론을 제목에 넣었다',
      5: '옳고 그름을 가리지 않는 글에 지문에 없는 우선순위 물음을 붙였다',
    },
    pairs: {
      answer: [
        { from: 'ethical thinking is about', to: '윤리적 사고', k: '대상' },
        { from: 'vary both between and within individuals', to: '개인의 마음속을 걷는 여정', k: '관점' },
        { from: 'the personal factors', to: '개인 요인', k: '뒷받침' },
      ],
      lures: {
        1: [{ from: 'If we understand critical thinking', to: 'Critical Reasoning', k: '대상', kind: '비교항을 중심으로', keep: 'decision-making' }],
        2: [{ from: 'factors that influence your own', to: 'Impacts of Ethics on Behavioural Codes', k: '인과', kind: '인과 뒤집힘', keep: 'code of behaviour' }],
        4: [{ from: 'distinct from higher levels', to: 'Exploring Ethical Theory', k: '범위', kind: '방향 뒤집힘', keep: 'theory' }],
        5: [{ from: 'no clear right or wrong', to: 'Take Priority', k: '소재', kind: '소재 바뀜', keep: '윤리적 선택' }],
      },
    },
  },
  case_line: { cue: '원칙조차 vary both between and within individuals 라고 해, 글은 개인의 마음 안쪽으로 들어간다', evidence: [4], quotes: ['vary both between and within individuals'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 비판적 사고의 정의를 빌려 와서 윤리를 생각하는 법을 설명하는 글이에요.', '정답이 뚜렷하지 않은 윤리 문제, 사람마다 다른 원칙, 상황에 따라 바뀌는 선택이 차례로 나와요.', '처음 나온 말과 끝까지 이어지는 말이 같지 않아요.'],
      ['이 글의 제목은 끝까지 주어 자리를 지키는 말에서 나와요.', '첫 줄에 잠깐 나왔다 사라지는 말이 있어요. // 원칙이 사람마다 다르다는 대목부터 끝까지 주어로 남는 말과 가려서 들고 가요.'],
      ['제목 후보를 고를 때 먼저 볼 것은?', ['끝까지 되풀이되는 주어', '첫 줄의 따옴표 정의']],
    ),
    transform: transform(
      'X-TITLE',
      [
        [4, ['원칙을 따르는 게 윤리적이라고들 하지만, 그 원칙이 //', en('vary both between and within individuals'), '사람들 사이에서도, 한 사람 안에서도 다르대요.']],
        [5, ['이어서 그 차이가 어디서 오는지 나와요. 사회, 종교, 시민 신념, 배운 경험.', '다음 문장은 같은 사람도 상황과 때와 기분에 따라 다르게 고른대요.']],
        [7, ['마지막은 자기 행동 규범에 영향을 주는 개인 요인을 이해하고, 남의 요인은 다를 수 있다고 받아들이래요.']],
        ['answer', ['윤리적 사고가 주어로 끝까지 가고, 그 사고가 개인의 마음속을 들여다보는 쪽으로 가요.', '이 둘을 함께 줄인 제목을 골라요.']],
      ],
      ['원칙이 사람마다 다르다고 못 박는 문장을 짚어 보세요', [4]],
    ),
    lures: {
      1: lure(1, 0,
        ['「첫 줄이 critical thinking 정의잖아. 따옴표까지 있고.」 일 번 고른 친구들, 이랬죠.', en('If we understand critical thinking'), '이렇게 이해한다면, 그러면 윤리적 사고는, 이런 구조예요.'],
        ['비판적 사고는 비교하려고 빌린 말이고, 그 뒤로 다시 안 나와요.', '첫 줄 낱말에 끌린 어휘 함정이에요.'],
        ['비판적 사고는 첫 줄에서 빌려 온 비교항이에요.', '빌려 온 말을 중심에 올린 어휘 함정이에요.']),
      2: lure(2, 7,
        ['「윤리가 행동 규범에 영향을 준다, 상식적으로 매끄럽잖아.」 이 번 고른 친구들, 이랬죠.', en('factors that influence your own'), '무엇이 무엇에 영향을 줘요? 개인 요인이 자기 규범에요.'],
        ['개인이 규범을 만드는 쪽인데, 선지는 윤리가 규범을 움직인다고 화살표를 돌렸어요.', '영향의 방향을 바꾼 인과 역전 함정이에요.'],
        ['개인 요인이 규범을 만드는데, 선지는 화살표를 돌렸어요.', '방향을 바꾼 인과 역전이에요.']),
      4: lure(4, 1,
        ['「남의 눈, 윤리 이론. 둘 다 지문에 있는 말인데.」 사 번 고른 친구들, 이랬죠.', en('distinct from higher levels'), '이 형태의 윤리는 개념 윤리나 이론과 다르대요.'],
        ['이론은 이 글이 다루지 않겠다고 떼어 낸 쪽이에요. 그걸 탐구한다는 제목은 정반대예요.', '선언과 거꾸로 간 반대 진술 함정이에요.'],
        ['이론은 이 글이 떼어 낸 쪽이라 탐구 대상이 아니에요.', '선언과 거꾸로 간 반대 진술이에요.']),
      5: lure(5, 2,
        ['「윤리 글이니까 윤리적 선택이 늘 먼저냐는 물음, 어울리잖아.」 오 번 고른 친구들, 이랬죠.', en('no clear right or wrong'), '뚜렷한 옳고 그름이 없대요.'],
        ['무엇이 우선이냐를 재는 말은 지문에 한 번도 없어요. 물음 자체가 이 글의 물음이 아니에요.', '소재만 어울리는 무관 함정이에요.'],
        ['우선순위를 재는 말은 지문 어디에도 없어요.', '소재만 어울리는 무관이에요.']),
    },
  },
}

// ── #42 X-VOCAB ─────────────────────────────────────────────────
items['M2506#42'] = {
  note: {
    typeScene: {
      kind: 'vocab',
      clues: ['vary both between and within individuals', 'the same individual may make different choices'],
      need: '자기 규범에 작용하는 요인들은 서로 부딪치거나 갈릴 수 있다',
      word: 'coincide',
      says: '그 요인들이 서로 일치한다',
      swap: 'conflict',
    },
    evidence: [4],
    support: [6, 7],
    lureSpots: { 1: [3], 2: [4], 3: [5], 4: [6] },
    lureHow: {
      1: '정답이 없으니 스스로 따져 보는 훈련이 꼭 필요하다는 연결이라 강한 말이 제자리다',
      2: '같은 문장 끝의 원칙이 사람마다 다르다는 것을 알아차리게 북돋운다는 뜻이다',
      3: '술어가 신념과 이어진다이므로, 사람이 중요하게 여긴다는 동사가 맞다',
      4: '같은 문장의 meaning 절이 상황에 따라 다르게 고른다고 풀어 준다',
    },
    pairs: {
      answer: [
        { from: 'within individuals', to: '한 사람 안에서도 갈림', k: '조건' },
        { from: 'may make different choices', to: '같은 사람도 다르게 고름', k: '뒷받침' },
        { from: 'coincide', to: '갈린다 쪽이어야', k: '밑줄' },
      ],
      lures: {
        1: [{ from: 'no clear right or wrong', to: 'essential', k: '연결', kind: '그대로 맞음', keep: '꼭 필요' }],
        2: [{ from: 'these principles vary', to: 'encourage recognition', k: '목적어', kind: '그대로 맞음', keep: '알아차리게' }],
        3: [{ from: 'relates to their social', to: 'values', k: '술어', kind: '그대로 맞음', keep: '중요하게 여김' }],
        4: [{ from: 'under different circumstances', to: 'dependent', k: '정의', kind: '그대로 맞음', keep: '상황에 달림' }],
      },
    },
  },
  case_line: { cue: '원칙이 within individuals 로 한 사람 안에서도 갈린다고 했으니, 요인들이 일치한다는 말은 그 흐름과 어긋난다', evidence: [4], quotes: ['within individuals'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 윤리적으로 생각한다는 게 무엇인지 설명하는 글에서 밑줄 낱말 다섯 개를 따져 봐요.', '글의 큰 흐름은 하나예요. 원칙도, 가치도, 선택도 사람과 상황에 따라 달라진다.', '밑줄 낱말이 이 흐름과 같은 쪽에 서 있는지가 기준이에요.'],
      ['밑줄마다 반대말을 넣어 읽어 봐요.', '원래 낱말이 앞뒤 근거와 맞는지, 반대말이 오히려 매끄러운지, 같은 문장 안의 단서부터 확인하고 가요.'],
      ['밑줄 낱말을 판정하는 기준은?', ['달라진다는 글의 흐름', '낱말의 어려운 정도']],
    ),
    transform: transform(
      'X-VOCAB',
      [
        [4, ['핵심 근거부터. 원칙이 사람들 사이에서만이 아니라 //', en('within individuals'), '한 사람 안에서도 갈린대요.']],
        [6, ['상황 문장도 같은 말을 해요. 같은 사람이 다른 때, 다른 기분에서 다른 선택을 할 수 있대요.']],
        [7, ['그런데 마지막 문장 밑줄은 자기 규범에 작용하는 개인 요인들이 서로 일치할 수 있대요.', '한 사람 안에서도 갈린다면서 일치한다? // 흐름과 거꾸로예요. 부딪친다, 갈린다 쪽이어야 해요.']],
        ['answer', ['다른 밑줄은 다 달라진다는 흐름을 받치는데, 이 낱말만 반대로 서 있어요.', '반대말을 넣었을 때 앞의 근거와 딱 맞으면 그 밑줄이 틀린 쓰임이에요.']],
      ],
      ['원칙이 한 사람 안에서도 갈린다는 문장을 짚어 보세요', [4]],
    ),
    lures: {
      1: lure(1, 3,
        ['「정답이 없다면서 essential? 너무 세게 말하는 거 아냐?」 일 번 고른 친구들, 이랬죠.', '강한 말이라 과장처럼 보였어요. 그런데 앞 문장이 정답이 없다였죠.', en('think through ethical issues'), '정해진 규칙을 따르는 대신 스스로 따져 봐야 한대요.'],
        ['정답이 없으니 스스로 따지는 훈련이 꼭 필요하다, 연결이 매끄러워요. 강한 말이 제자리예요.', '세기만 보고 방향을 거꾸로 짚은 극성 반전 오판 함정이에요.'],
        ['정답이 없으니 스스로 따지기가 꼭 필요해요. essential 이 맞아요.', '세기만 보고 방향을 잘못 짚은 극성 반전 오판이에요.']),
      2: lure(2, 4,
        ['「encourage recognition, 뒤에 절이 길어서 뭘 알아차리라는 건지 모르겠어.」 이 번 고른 친구들, 이랬죠.', '긴 although 절을 건너 문장 끝까지 가 봐요.', en('these principles vary'), '원칙이 다르다는 것, 이게 알아차릴 대상이에요.'],
        ['그걸 알아차리게 북돋운다는 뜻이니 쓰임이 맞아요.', '긴 절에 막혀 문장 끝을 못 본 국소 어색함 함정이에요.'],
        ['알아차릴 대상은 문장 끝 원칙이 다르다는 것이에요.', '긴 절에 막힌 국소 어색함이에요.']),
      3: lure(3, 5,
        ['「values 를 명사 가치로 읽으니 구조가 깨지네.」 삼 번 고른 친구들, 이랬죠.', '동사로 읽어 봐요. 사람이 중요하게 여기는 것.', en('relates to their social'), '그게 사회적, 종교적, 시민적 신념과 이어진대요.'],
        ['사람이 중요하게 여기는 바가 신념과 이어진다, 동사 values 가 맞아요.', '낯선 품사 앞에서 피해 간 생소 어휘 회피 함정이에요.'],
        ['사람이 중요하게 여기는 바, 동사 values 가 맞아요.', '품사를 피해 간 생소 어휘 회피예요.']),
      4: lure(4, 6,
        ['「context dependent, 학술 용어 같아서 meaning 절이랑 어떻게 이어지는지 모르겠어.」 사 번 고른 친구들, 이랬죠.', 'meaning 절이 정의를 바로 줘요. //', en('under different circumstances'), '다른 상황, 다른 때, 다른 기분이면 같은 사람도 다르게 고른대요.'],
        ['상황에 달려 있다는 말 그대로예요. 쓰임이 맞아요.', '정의와 예를 짝짓지 못한 예시 대응 오판 함정이에요.'],
        ['meaning 절이 상황에 달렸다는 뜻을 그대로 풀어요.', '정의와 예를 못 짝지은 예시 대응 오판이에요.']),
    },
  },
}

// ── #43 X-ORDER ─────────────────────────────────────────────────
const roles43 = [...Array(8).fill('A'), ...Array(10).fill('B'), ...Array(5).fill('C'), ...Array(7).fill('D')]
items['M2506#43'] = {
  note: {
    typeScene: {
      kind: 'chain',
      links: [
        { from: '(A)', to: '(D)', by: '사건', tail: 'they entered the lively shopping center', head: 'he had found in the store' },
        { from: '(D)', to: '(C)', by: '사건', tail: 'tonight’s rehearsal', head: 'wearing his new clothes' },
        { from: '(C)', to: '(B)', by: '때', tail: 'how many people would be there', head: 'the audience loudly cheered' },
      ],
    },
    roles: roles43,
    evidence: [18, 29],
    accept_evidence: [29],
    lureSpots: { 1: [2, 11], 2: [7, 18], 3: [29, 18], 4: [19, 13] },
    lureHow: {
      1: '옷을 사는 목적이 공연이라 공연 장면을 바로 붙였지만, 옷을 사고 입어 보는 준비가 앞서야 한다',
      2: '건물에 들어가고 도착하는 장소 이동이 이어 보이지만, 새 옷이 처음 생기는 장면이 앞에 없다',
      3: '기분이 나아진 뒤 옷을 고르러 가는 것처럼 읽었지만, 아직 사지 않은 옷을 입고 리허설에 간 셈이 된다',
      4: '옷 준비 다음 무대를 바로 붙였지만, 관객을 걱정하는 리허설이 관객이 환호하는 공연보다 앞서야 한다',
    },
    pairs: {
      answer: [
        { from: 'they entered the lively shopping center', to: '(D) 매장 안 장면', k: '고리', hook: 'fwd' },
        { from: 'wearing his new clothes', to: '(D) 에서 산 옷을 입고 (C)', k: '고리', hook: 'back' },
        { from: 'how many people would be there', to: '(B) 관객 앞 공연', k: '고리', hook: 'fwd' },
      ],
      lures: {
        1: [{ from: 'the perfect clothing for the performance', to: '(B) 첫 자리', k: '순서', kind: '준비 건너뜀', keep: '공연' }],
        2: [{ from: 'his new clothes', to: '(C) 첫 자리', k: '첫 등장', kind: '선행 사건 없음', keep: '장소 이동' }],
        3: [{ from: 'for tonight’s rehearsal, too', to: '(C) 가 (D) 앞', k: '조건', kind: '조건 끊김', keep: '공연 마지막' }],
        4: [{ from: 'how many people would be there', to: '(C) 가 (B) 뒤', k: '때', kind: '때 뒤집힘', keep: '(D) 첫 자리' }],
      },
    },
  },
  case_line: { cue: '리허설 단락은 wearing his new clothes 로 시작해, 옷을 산 장면 뒤에만 설 수 있다', evidence: [18], quotes: ['wearing his new clothes'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 밴드에서 트럼펫을 부는 Garcia 가 환영식 공연을 앞둔 이야기예요.', '처음 단락에서 Garcia 는 쇼핑몰 앞에서 형제 Jeff 를 기다리고, 둘은 쇼핑센터로 들어가요.', '남은 세 단락에는 옷 고르기, 리허설, 본 공연이 섞여 있어요.'],
      ['이야기 순서는 사건이 일어난 차례예요.', '단락 첫머리에 무엇이 이미 있다고 전제하는지, 아직 오지 않은 일로 말하는지를 표지로 삼아요.'],
      ['이야기 단락을 잇는 표지로 쓸 것은?', ['이미 있다고 전제한 물건과 아직 올 일', '단락의 길이']],
    ),
    transform: transform(
      'X-ORDER',
      [
        [24, ['쇼핑센터에 들어간 다음은 매장 안이어야 해요. 매장에서 찾은 빨간 셔츠를 가리키는 단락이 있죠.']],
        [29, ['그 단락 끝에서 Garcia 는 옷을 사면서 말해요. //', en('for tonight’s rehearsal, too'), '오늘 밤 리허설은 아직 올 일이에요.']],
        [18, ['리허설 단락 첫 문장을 봐요. //', en('wearing his new clothes'), '새 옷을 입고 리허설에 도착해요. 산 다음이죠.']],
        [19, ['리허설에서 Garcia 는 거기 올 사람 수를 떠올리며 긴장해요. 관객은 아직 안 왔어요.', '관객이 실제로 크게 환호하는 건 공연 단락이에요. 그래서 공연이 맨 끝이에요.']],
        ['answer', ['쇼핑몰, 매장, 리허설, 공연. 사건이 일어난 차례 그대로예요.']],
      ],
      ['새 옷을 입고 도착하는 문장을 짚어 보세요', [18]],
    ),
    lures: {
      1: lure(1, 2,
        ['「옷 사는 이유가 공연이니까, 공연을 바로 붙이자.」 일 번 고른 친구들, 이랬죠.', en('the perfect clothing for the performance'), '공연을 위한 옷을 찾고 싶었대요. 아직 못 찾았어요.'],
        ['옷을 사고 그 옷을 처음 입는 리허설이 앞서지 않으면, 준비가 끝나기도 전에 무대에 서요.', '준비와 결과의 차례를 뒤집은 시간·인과 순서 역전 함정이에요.'],
        ['옷을 사고 입어 보는 준비보다 공연이 먼저 올 수는 없어요.', '준비를 건너뛴 시간·인과 순서 역전이에요.']),
      2: lure(2, 18,
        ['「쇼핑센터에 들어가고, 콘서트홀에 도착하고. 장소 이동이 이어지네.」 이 번 고른 친구들, 이랬죠.', en('his new clothes'), '그의 새 옷, 이미 있는 옷이라는 말이에요. 그 옷이 어디서 처음 생겨요?'],
        ['옷을 사는 장면은 매장 단락 끝에만 있어요. 게다가 쇼핑센터와 콘서트홀은 다른 곳이에요.', '처음 나와야 할 사건을 건너뛴 첫 등장 위반 함정이에요.'],
        ['새 옷이 처음 생기는 장면이 앞에 없어요.', '처음 나올 사건을 건너뛴 첫 등장 위반이에요.']),
      3: lure(3, 29,
        ['「리허설, 쇼핑, 공연. 마지막이 공연이니 큰 줄기는 맞잖아.」 삼 번 고른 친구들, 이랬죠.', en('for tonight’s rehearsal, too'), '리허설을 아직 오지 않은 일로 말해요.'],
        ['리허설 단락은 그 새 옷을 입고 도착하는데, 리허설을 쇼핑 앞에 두면 사지도 않은 옷을 입고 간 셈이에요.', '조건과 귀결 사이를 끊은 조건-귀결 절단 함정이에요.'],
        ['리허설을 쇼핑 앞에 두면 사지 않은 옷을 입고 간 셈이에요.', '조건을 끊은 조건-귀결 절단이에요.']),
      4: lure(4, 19,
        ['「옷 사고 바로 무대, 리허설은 뒤에 붙여도 되겠지.」 사 번 고른 친구들, 이랬죠.', en('how many people would be there'), '거기 몇 명이 올지 떠올리며 긴장해요. 관객이 아직 오지 않은 때예요.'],
        ['관객이 실제로 환호하는 공연 뒤로 리허설을 돌려 놓으면 때가 거꾸로 가요. 되돌아갈 연결어도 없고요.', '때의 차례를 뒤집은 시간·인과 순서 역전 함정이에요.'],
        ['관객을 걱정하는 리허설이 환호하는 공연보다 뒤에 올 수 없어요.', '때를 뒤집은 시간·인과 순서 역전이에요.']),
    },
  },
}

// ── #44 X-REFER ─────────────────────────────────────────────────
items['M2506#44'] = {
  note: {
    typeScene: {
      kind: 'refer',
      marks: [
        { n: '(a)', word: 'he', act: 'Jeff 에게 옷 고르기를 부탁했다', owner: 'Garcia' },
        { n: '(b)', word: 'he', act: '최고의 공연이었다고 칭찬했다', owner: 'Jeff', odd: true },
        { n: '(c)', word: 'he', act: '리허설에서 박자에 애먹었다', owner: 'Garcia' },
        { n: '(d)', word: 'you', act: 'Tom 이 등에 손을 얹은 상대', owner: 'Garcia' },
        { n: '(e)', word: 'my brother', act: 'Jeff 가 점원에게 말한 형제', owner: 'Garcia' },
      ],
    },
    evidence: [16, 17],
    accept_evidence: [16],
    lureSpots: { 1: [3], 3: [20, 18], 4: [21], 5: [27] },
    lureHow: {
      1: '가장 가까운 이름 Jeff 를 넣게 했지만, 같은 문장에 Jeff 가 목적어로 따로 있다',
      3: '앞 단락의 마지막 화자를 끌고 오게 했지만, 새 단락 첫 문장이 주체를 Garcia 로 세운다',
      4: '인용 속 you 를 새로 나온 화자나 형제로 채우게 했지만, 등에 손이 얹힌 사람이 듣는 사람이다',
      5: '소유격 my 를 지시 대상으로 잡게 했지만, 명사구 my brother 전체가 가리키는 사람은 옷을 사려던 형제다',
    },
    pairs: {
      answer: [
        { from: 'Jeff approached Garcia', to: '말을 건 사람 = Jeff', k: '행동 주인' },
        { from: 'his brother’s praise', to: '칭찬을 받은 사람 = Garcia', k: '목적어' },
      ],
      lures: {
        1: [{ from: 'he had asked Jeff', to: 'Garcia', k: '행동 주인', kind: '가까운 이름', keep: 'he' }],
        3: [{ from: 'he struggled with the rhythm', to: 'Garcia', k: '행동 주인', kind: '단락 경계', keep: 'he' }],
        4: [{ from: 'a hand on Garcia’s back', to: 'Garcia', k: '듣는 사람', kind: '인용 속 청자', keep: 'you' }],
        5: [{ from: 'He asked the store clerk', to: 'Garcia', k: '명사구', kind: '소유격과 명사구', keep: 'my brother' }],
      },
    },
  },
  case_line: { cue: '칭찬 뒤 Garcia 가 his brother’s praise 에 기뻐하니, 말한 사람은 Garcia 가 아니다', evidence: [17], quotes: ['his brother’s praise'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, Garcia 와 형제 Jeff, 그리고 밴드 동료 Tom 이 나오는 이야기에서 밑줄 다섯 개가 누구를 가리키는지 봐요.', '그, 너, 내 형제. 말은 짧은데 사람은 셋이에요.', '대명사 바로 옆 이름만 보면 헷갈리기 쉬워요.'],
      ['밑줄마다 그 대명사가 한 행동을 먼저 적어요.', '부탁한 사람, 칭찬한 사람, 애먹은 사람, 위로받은 사람. 행동의 주인이 누구인지 앞뒤 문장에서 확인하고 가요.'],
      ['대명사의 주인을 정하는 기준은?', ['그 행동을 한 사람', '가장 가까운 이름']],
    ),
    transform: transform(
      'X-REFER',
      [
        [14, ['공연이 끝난 뒤 장면이에요. 누가 누구에게 다가가요? //', en('Jeff approached Garcia'), 'Jeff 가 Garcia 에게 다가가요.']],
        [16, ['그리고 환상적이었다, 지금껏 본 최고의 공연이었다는 말 뒤에 그가 말했다가 붙어요.', '이 말만 보면 아직 누가 했는지 몰라요. 무대에 섰던 사람도, 지켜본 사람도 될 수 있거든요.']],
        [17, ['바로 다음 문장이 확정해 줘요. Garcia 가 기뻐해요. 무엇에? //', en('his brother’s praise'), '형제의 칭찬에요. 칭찬을 받은 건 Garcia, 한 건 Jeff 예요.']],
        ['answer', ['그러니 이 그는 Jeff 예요. 나머지 넷은 부탁하고, 애먹고, 위로받고, 옷을 입을 Garcia 고요.']],
      ],
      ['칭찬을 받은 사람이 드러나는 문장을 짚어 보세요', [17]],
    ),
    lures: {
      1: lure(1, 3,
        ['「바로 앞에 Jeff 이름이 있잖아.」 일 번 고른 친구들, 이랬죠.', en('he had asked Jeff'), '같은 문장 안에 Jeff 가 목적어로 따로 있어요. 부탁받은 쪽이죠.'],
        ['부탁한 사람은 완벽한 공연 옷을 찾고 싶던 Garcia 예요.', '가장 가까운 이름을 잡은 최근접 명사 오인 함정이에요.'],
        ['Jeff 는 부탁받은 쪽, 부탁한 그는 Garcia 예요.', '가까운 이름을 잡은 최근접 명사 오인이에요.']),
      3: lure(3, 20,
        ['「앞 단락에서 Jeff 가 말했으니 계속 Jeff 겠지.」 삼 번 고른 친구들, 이랬죠.', en('he struggled with the rhythm'), '리허설에서 박자에 애먹은 사람이에요.'],
        ['새 단락은 Garcia 가 새 옷을 입고 리허설에 도착하는 문장으로 시작해요. 주인공이 바뀌었어요.', '단락이 바뀌었는데 화자를 그대로 끌고 온 문단 경계 화자 승계 함정이에요.'],
        ['새 단락 첫 문장이 주체를 Garcia 로 다시 세워요.', '앞 단락 화자를 끌고 온 문단 경계 화자 승계예요.']),
      4: lure(4, 21,
        ['「인용 속 you, 말하는 Tom 의 상대니까… 형제인가?」 사 번 고른 친구들, 이랬죠.', en('a hand on Garcia’s back'), 'Tom 이 다가와 누구 등에 손을 얹어요? Garcia 예요.', '그러면서 걱정 말라고, 바로 뒤에 있겠다고 해요.'],
        ['말하면서 손을 얹은 상대가 듣는 사람이에요. 그러니 너는 Garcia 예요.', '인용 속 듣는 사람을 잘못 잡은 직접인용 청자 오인 함정이에요.'],
        ['등에 손이 얹힌 Garcia 가 인용 속 듣는 사람이에요.', '듣는 사람을 잘못 잡은 직접인용 청자 오인이에요.']),
      5: lure(5, 27,
        ['「my 니까 말하는 Jeff 아니야?」 오 번 고른 친구들, 이랬죠.', en('He asked the store clerk'), '점원에게 묻는 사람은 Jeff 예요. my 는 Jeff 지만, 밑줄은 내 형제 전체예요.'],
        ['Jeff 의 형제, 곧 옷을 사려던 Garcia 예요.', '그 옷이 그에게 잘 어울릴 거라는 말이니 입을 사람을 가리키는 거죠.', '소유격만 떼어 본 소유격 vs 명사구 혼동 함정이에요.'],
        ['my 는 Jeff, 내 형제는 Garcia 예요.', '소유격만 본 소유격 vs 명사구 혼동이에요.']),
    },
  },
}

// ── #45 X-FACT ──────────────────────────────────────────────────
items['M2506#45'] = {
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '주체', choice: '①', text: 'Jeff 가 교통 체증으로 늦었다고 사과했다' },
        { k: '주체', choice: '②', text: 'Garcia 가 무대 중앙에 섰다' },
        { k: '때', choice: '③', text: '연주가 끝나자 관객이 크게 환호했다' },
        { k: '때', choice: '④', text: '리허설 직전 자신감이 긴장으로 바뀌었다' },
        { k: '대상', choice: '⑤', text: '산 옷은 Jeff 가 고른 흰 셔츠와 검은 청바지', off: true },
      ],
      content: '선지 내용 — 가리킨 색의 옷을 샀다는데, 산 옷은 추천받은 다른 색이다',
      pick: '적절하지 않은 것을 찾는다 → 이 선지가 답',
    },
    evidence: [24, 26, 29],
    accept_evidence: [24, 26],
    lureSpots: { 1: [5], 2: [9, 10], 3: [11, 13], 4: [18, 19] },
    lureHow: {
      1: '기다린 사람이 Garcia 라서 늦은 사람도 헷갈리게 했지만, 늦었다고 사과한 화자는 Jeff 다',
      2: '단원 전체가 자리를 잡는 문장과 사회자를 끌어와 헷갈리게 했지만, 중앙에 선 주어는 Garcia 다',
      3: '연주 시작 때의 침묵만 기억하게 했지만, 연주가 끝난 뒤에는 크게 환호했다',
      4: '기분이 좋았다는 첫 문장만 남기게 했지만, however 뒤에서 자신감이 긴장으로 바뀐다',
    },
    pairs: {
      answer: [
        { from: 'pointing at a patterned red shirt', to: '가리킨 옷 = 빨강 · 노랑', k: '대상' },
        { from: 'Jeff picked out a white shirt', to: '추천 옷 = 흰색 · 검정', k: '대상' },
        { from: 'bought the recommended clothes', to: '산 옷 = 추천받은 옷', k: '어긋난 성분' },
      ],
      lures: {
        1: [{ from: 'Jeff apologized as he arrived', to: 'Jeff 가 늦었다', k: '주체', kind: '그대로 맞음', keep: '교통 체증' }],
        2: [{ from: 'Garcia stood at the center', to: 'Garcia 가 중앙에', k: '주체', kind: '그대로 맞음', keep: '무대 중앙' }],
        3: [{ from: 'the audience loudly cheered', to: '마치자 환호', k: '때', kind: '그대로 맞음', keep: '연주 뒤' }],
        4: [{ from: 'quickly changed to nervousness', to: '리허설 앞 긴장', k: '때', kind: '그대로 맞음', keep: '긴장' }],
      },
    },
  },
  case_line: { cue: '산 것은 the recommended clothes 곧 Jeff 가 고른 옷이고, Garcia 가 가리킨 옷은 다른 색이다', evidence: [29], quotes: ['the recommended clothes'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 이 이야기에서 맞지 않는 내용 하나를 찾아요. 선지 다섯이 쇼핑몰, 무대, 리허설로 흩어져 있어요.', '누가 했는지, 언제 일어났는지, 무엇을 골랐는지가 선지마다 하나씩 걸려 있어요.', '비슷한 장면이 여러 번 나와서 기억만으로 고르면 틀리기 쉬워요.'],
      ['선지 하나를 읽으면 그 장면의 문장으로 가서, 주체, 때, 대상을 하나씩 맞대요.', '특히 물건이 두 번 나오는 장면은 누가 고른 것인지 따로 표시해 두고 가요.'],
      ['물건이 두 번 나오는 장면에서 표시할 것은?', ['누가 고른 물건인지', '물건의 값']],
    ),
    transform: transform(
      'X-FACT',
      [
        [24, ['매장 장면이에요. Garcia 가 가리킨 건 //', en('a patterned red shirt'), '무늬 있는 빨간 셔츠와 노란 바지예요.']],
        [26, ['Jeff 는 너무 화려하다며, 대신 흰 셔츠와 검은 청바지를 골라요. 점원도 Jeff 의 선택에 맞장구쳐요.', '여기서 옷이 두 벌이 됐어요. Garcia 가 가리킨 옷, Jeff 가 고른 옷.']],
        [29, ['그리고 Garcia 가 산 건? //', en('the recommended clothes'), '추천받은 옷, 곧 Jeff 가 고른 흰색과 검은색이에요.']],
        ['answer', ['산 사람도 산 일도 맞는데, 산 옷의 색이 가리킨 옷과 달라요. 대상 하나가 바뀌었어요.']],
      ],
      ['Garcia 가 산 옷이 나오는 문장을 짚어 보세요', [29]],
    ),
    lures: {
      1: lure(1, 5,
        ['「기다린 건 Garcia 였지. 늦은 사람이 헷갈리네.」 일 번 고른 친구들, 이랬죠.', en('Jeff apologized as he arrived'), '도착하면서 사과한 사람이 Jeff 예요.'],
        ['교통이 끔찍해서 늦었다고 Jeff 가 직접 말해요. 지문과 맞아요.', '누가 기다렸는지와 누가 늦었는지를 맞바꿔 보게 만든 주체 역전 함정이에요.'],
        ['늦었다고 사과한 화자는 Jeff, 지문 그대로예요.', '기다린 쪽과 늦은 쪽을 바꿔 본 주체 역전이에요.']),
      2: lure(2, 10,
        ['「단원들이 다 자리 잡았다는데, 중앙은 누구지?」 이 번 고른 친구들, 이랬죠.', en('Garcia stood at the center'), '주어가 Garcia 로 박혀 있어요.'],
        ['바로 앞 문장은 단원 모두가 무대에 자리를 잡는 장면이에요.', '사회자는 밴드를 소개만 하고, 중앙에 선 건 Garcia 예요.', '무대 위 사람들을 섞어 본 등장인물 혼동 함정이에요.'],
        ['무대 중앙에 선 건 Garcia, 사회자는 소개만 해요.', '사람을 섞어 본 등장인물 혼동이에요.']),
      3: lure(3, 13,
        ['「다들 조용해졌다고 했잖아. 환호는 없었는데.」 삼 번 고른 친구들, 이랬죠.', '조용해진 건 연주가 시작될 때예요. 연주가 끝났을 때는요? //', en('the audience loudly cheered'), '크게 환호했어요.'],
        ['시작의 침묵과 끝의 환호, 때가 달라요. 선지는 끝을 말했으니 맞아요.', '두 때를 섞어 본 시점 이동 함정이에요.'],
        ['침묵은 시작, 환호는 끝이에요. 선지는 끝을 말했어요.', '때를 섞은 시점 이동이에요.']),
      4: lure(4, 19,
        ['「기분이 좋았다고 했으니 긴장은 아니지.」 사 번 고른 친구들, 이랬죠.', en('quickly changed to nervousness'), 'however 가 들어 있어요. 자신감이 금세 긴장으로 바뀌었대요.'],
        ['몇 명이 올지 떠올리며 리허설 전에 긴장했으니 선지가 맞아요.', '첫 문장 낱말만 남긴 어휘 함정이에요.'],
        ['however 뒤에서 자신감이 긴장으로 바뀌어요.', '첫 낱말만 본 어휘 함정이에요.']),
    },
  },
}

module.exports = items
