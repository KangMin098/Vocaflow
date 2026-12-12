// scripts/csat/bundle-drain/M2406/gen-c.cjs — M2406 #35~#40 item-v1 작성본(원천 input.json · 최신 발행 분석)
const { en, trap, open, transform, lure, item } = require('./lib.cjs')
const T = (id, n) => trap(id, n)
const items = {}

// ── #35 R-IRRELEVANT ──────────────────────────────────────────
{
  const id = 'M2406#35'
  items[id] = item(id, {
    but: '근데 이 글은 처음부터 끝까지 전문가가 왜 덜 힘든지를 따라가요.',
    note: {
      roles: ['topic', 'reason', 'reason', 'result', 'off', 'reason', 'contrast'],
      frame: '전문가는 덜 힘들다 → 숙련 · 자동화 → 인지 부담 낮음 → 그래서 쉽다 → 자원이 아니라 유창성',
      evidence: [5],
      support: [2, 3, 6],
      lureSpots: { 1: [1, 2], 2: [3, 5], 4: [5, 6], 5: [6] },
      lureHow: {
        1: 'these highly practiced skills 가 앞 문장의 숙련 기술을 받아 Thus 의 원인이 된다',
        2: 'Thus 로 결론을 내고 그 결론을 뒤 문장의 This 가 받는다',
        4: '앞 결론에 원인을 다는 자리이고 그 fluency 를 다음 문장이 받는다',
        5: 'on the other hand 로 초보자를 대비하며 the same 이 앞의 유창성을 받는다',
      },
      pairs: {
        answer: [
          { from: 'experts can perform complex tasks', to: 'This 가 받을 결론', k: '앞 고리', link: 'cue' },
          { from: 'This is not because they', to: '전문가 결론을 받음', k: '뒤 고리', link: 'cue' },
          { from: 'beginners are excellent at processing', to: '초보자 칭찬 — 흐름 밖', k: '끼어든 문장' },
        ],
        lures: {
          1: [{ from: 'these highly practiced skills', to: '흐름 밖', k: '지시', kind: '선행사 끊김', keep: 'skills' }],
          2: [{ from: 'Thus', to: '흐름 밖', k: '연결사', kind: '결론 끊김', keep: 'experts' }],
          4: [{ from: 'This is not because', to: '흐름 밖', k: '지시', kind: '낱말 겹침', keep: 'beginners' }],
          5: [{ from: 'on the other hand', to: '흐름 밖', k: '마무리', kind: '마무리 오판', keep: 'Beginners' }],
        },
      },
    },
    case_line: { cue: '전문가가 자원이 더 많아서가 아니라 유창해서 더 해낸다고, This 가 앞 결론을 받는다', evidence: [5], quotes: ['This is not because'] },
    open: open(
      ['「덧붙이는 연결사가 있으니 자연스럽네.」 이랬죠?', '여러분, 연결사는 소재가 아니라 흐름으로 봐요.', '이 글 주어가 누구인지 처음부터 따라가 봐요.'],
      ['문장마다 주어가 전문가인지 초보자인지 표시하고,', '지시어 This 나 they 가 무엇을 받는지 앞 문장에 줄을 그어요.'],
    ),
    transform: transform(id, [
      ['sentence:3', ['전문가는 숙련돼서 부담이 낮대요.', '그래서 복잡한 일도 쉽게 한대요.', '결론이에요.']],
      ['sentence:4', ['그런데 다음 문장 주어가 갑자기 초보자예요.', '그것도 칭찬이에요.', '나눠 주면 잘한대요.', '이상하죠?']],
      ['sentence:5', [en('This is not because they'), '이 This 와 they 는 누구예요?', '전문가예요.', '바로 앞 칭찬 문장을 빼면 결론에 딱 붙어요.']],
    ], ['초보자 칭찬 문장을 빼도 앞뒤가 이어져요, 흐름 밖이에요.']),
    pause: 'This 와 they 로 앞 결론을 받는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「cognitive resources, 갑자기 어려운 말이 나와서.」', '일 번 고른 친구들, 이랬죠. 낯선 낱말이 끼어든 것 같았어요.'],
        ['these highly practiced skills 는 바로 앞 문장의 숙련된 기술을 받아요.', '이걸 빼면 Thus 가 귀결시킬 원인이 없어져요.', `고리를 끊어 버리는 ${T(id, 1)}이에요.`],
        [`these skills 가 앞을 받아요, 그러니 빼면 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:3',
        ['「Thus 결론이 너무 빨리 나온 거 아냐?」', '이 번 고른 친구들, 이랬죠. 결론이 중간에 있어서 어색했어요.'],
        ['Thus 는 부담이 낮다는 원인을 받아 결론을 내요.', '그 결론을 뒤 문장의 This 가 받아요.', `빼면 This 가 가리킬 것이 사라지는 ${T(id, 2)}이에요.`],
        [`This 가 이 결론을 받아요, 빼면 ${T(id, 2)}이에요.`]),
      4: lure(4, 'sentence:5',
        ['「beginners 가 또 나오네, 이것도 곁가지.」', '사 번 고른 친구들, 이랬죠. 초보자 낱말이 겹쳤어요.'],
        ['이 문장은 전문가 결론에 이유를 다는 자리예요.', '그 유창성을 다음 문장이 the same degree of fluency 로 받아요.', '빼면 초보자 대비가 받을 말을 잃어요.', `같은 낱말에 끌린 ${T(id, 4)}이에요.`],
        [`유창성이 다음 문장으로 이어져요, 그러니 이건 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:6',
        ['「마지막에 초보자 얘기로 바뀌었네.」', '오 번 고른 친구들, 이랬죠. 끝 문장 주제가 달라 보였어요.'],
        ['on the other hand 는 대비 표지예요.', 'the same 이 앞의 유창성을 받아서 대비 대상이 앞에 있어요.', `맺는 대비를 끼어든 말로 본 ${T(id, 5)}이에요.`],
        [`the same 이 앞을 받아요, 그러니 이건 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #36 R-ORDER ───────────────────────────────────────────────
{
  const id = 'M2406#36'
  items[id] = item(id, {
    but: '근데 bug 라는 낱말이 처음 나오는 단락은 따로 있어요.',
    note: {
      roles: ['given', 'A', 'A', 'B', 'B', 'C', 'C'],
      frame: '사물이 코드가 된다 → (C) 사물이 정보 기술 → (A) 코드가 커지면 버그 → (B) these computer bugs',
      evidence: [2],
      support: [1, 3, 5],
      lureSpots: { 1: [1, 3], 2: [3], 3: [4], 5: [3, 6] },
      lureHow: {
        1: '(A) 를 맨 앞에 두면 all this code 가 받을 코드 이야기가 아직 펼쳐지지 않는다',
        2: '(B) 를 맨 앞에 두면 these computer bugs 가 받을 명사가 없다',
        3: '(B) 끝의 일반화가 (A) 의 통계보다 앞선다',
        5: '(C) 바로 뒤에 (B) 를 두면 멀웨어 공격이 버그 증가보다 앞선다',
      },
      pairs: {
        answer: [
          { from: 'Physical things are increasingly becoming', to: '주어진 글의 사물 → 코드', k: '주어진 글 → (C)', link: 'cue' },
          { from: 'As all this code grows', to: '(C)의 코드가 된 사물', k: '(C) → (A)', link: 'cue' },
          { from: 'these computer bugs', to: '(A)의 버그 통계', k: '(A) → (B)', link: 'cue' },
        ],
        lures: {
          1: [{ from: 'all this code', to: '주어진 글 바로 뒤', k: '지시', kind: '선행사 앞당김', keep: 'code' }],
          2: [{ from: 'these computer bugs', to: '맨 앞', k: '첫 등장', kind: '첫 등장 앞섬', keep: 'bugs' }],
          3: [{ from: 'security suffers', to: '통계 앞', k: '위치', kind: '결론 위치', keep: 'consequences' }],
          5: [{ from: 'malware attacks', to: '버그 도입 앞', k: '인과', kind: '원인 결과 거꾸로', keep: 'Solaris boxes' }],
        },
      },
    },
    case_line: { cue: '오천만 줄 코드면 버그가 백만 개를 넘는다는 통계가 these computer bugs 의 선행사다', evidence: [2], quotes: ['potential errors to be exploited'] },
    open: open(
      ['「(B) 에 This 가 있으니 맨 앞은 아니겠고, 나머진 감으로.」 이랬죠?', '여러분, 순서는 감이 아니라 받는 말로 정해요.', '단락 첫머리가 앞에서 무엇을 받아야 하는지 하나씩 표시해요.'],
      ['all this code, these computer bugs 같은 말에 동그라미를 쳐요.', '그 말이 처음 등장하는 단락이 반드시 앞에 와요.'],
    ),
    transform: transform(id, [
      ['sentence:5', ['주어진 글은 자동차, 비행기가 코드로 바뀐대요.', '(C)가 그걸 받아요.', '사물이 정보 기술이 된대요.', '자동차, 비행기 그대로 이어져요.']],
      ['sentence:1', ['(C) 다음은요?', '(A)가 all this code 로 받아요.', '코드가 커지면 버그도 늘어요.']],
      ['sentence:2', [en('potential errors to be exploited'), '버그 통계가 나왔어요.', '이제 (B)의 these computer bugs 가 받을 말이 생겼어요.', '(B)가 끝이에요.']],
    ], ['(C), (A), (B), 단락마다 앞 단락 끝말을 받아요.']),
    pause: '버그 수를 숫자로 처음 보여 주는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「code 가 주어진 글 끝에 있잖아, 바로 (A).」', '일 번 고른 친구들, 이랬죠. code 가 겹쳐 보였어요.'],
        ['(A)를 앞에 두면 그 뒤 (C)를 건너 (B)의 bugs 가 (A)를 가리켜야 해요.', '(C)는 주어진 글을 풀어 쓴 단락이라 바로 뒤에 와야 해요.', `(C)를 건너뛴 ${T(id, 1)}이에요.`],
        [`(C)가 먼저 사물을 풀어요, 그러니 이건 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:3',
        ['「This is the basis, 기초니까 맨 앞이겠지.」', '이 번 고른 친구들, 이랬죠. basis 라는 말에 끌렸어요.'],
        ['(B)를 맨 앞에 두면 these computer bugs 가 받을 말이 없어요.', 'bug 는 (A)에서 처음 나와요.', '이름이 나오기 전에 these 로 가리킬 수는 없어요.', `가리킬 말이 없는 ${T(id, 2)}이에요.`],
        [`bug 는 (A)에서 처음 나와요, 그러니 이건 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:4',
        ['「(B)가 결론 같아. 결론 먼저, 통계는 나중.」', '삼 번 고른 친구들, 이랬죠. 강조가 앞에 오는 글도 있으니까요.'],
        ['(B) 끝 문장은 글 전체를 닫는 일반화예요.', '그 뒤에 통계가 오면 각론이 결론 뒤에 붙어요.', `통계를 결론 뒤로 보낸 ${T(id, 3)}이에요.`],
        [`일반화는 맨 끝이에요, 그러니 이건 ${T(id, 3)}이에요.`]),
      5: lure(5, 'sentence:6',
        ['「(C) 먼저는 맞췄어, 다음은 (B).」', '오 번 고른 친구들, 이랬죠. 첫 자리는 잘 잡았어요.'],
        ['그럼 (B)의 these computer bugs 가 (C)의 비행기 비유를 가리켜야 해요.', '버그가 늘어난다는 원인이 공격이라는 결과 뒤로 밀려요.', `공격을 버그보다 앞세운 ${T(id, 5)}이에요.`],
        [`버그 증가가 공격보다 먼저예요, 그러니 이건 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #37 R-ORDER ───────────────────────────────────────────────
{
  const id = 'M2406#37'
  items[id] = item(id, {
    but: '근데 However 가 뒤집을 부정적인 느낌이 먼저 나와 있어야 해요.',
    note: {
      roles: ['given', 'A', 'A', 'B', 'B', 'B', 'C', 'C'],
      frame: '다윈의 정의 → (B) 남 앞에서만 붉어짐 · 부정적 느낌 → (C) However 긍정 목적 → (A) Maybe 집단 결속',
      evidence: [7],
      support: [3, 5, 6, 1],
      lureSpots: { 1: [1], 2: [5, 1], 4: [3], 5: [6] },
      lureHow: {
        1: '(A) 의 Maybe 추측이 그 근거인 심리학자 주장보다 앞선다',
        2: '(B) 의 부정적 느낌 뒤에 (A) 의 긍정 평가가 역접 없이 붙는다',
        4: '앞을 받는 표지 없는 기초 서술 (B) 를 맨 뒤에 놓았다',
        5: '(C) 의 However 가 뒤집을 부정 평가가 주어진 글에 없다',
      },
      pairs: {
        answer: [
          { from: 'in a social environment', to: '(B) 혼자일 때는 안 붉어짐', k: '주어진 글 → (B)', link: 'cue' },
          { from: 'However, while we sometimes want', to: '(B) 부정적 느낌을 뒤집음', k: '(B) → (C)', link: 'cue' },
          { from: 'an apology for a faux pas', to: '(A) 체면 손실이 결속에 이득', k: '(C) → (A)', link: 'cue' },
        ],
        lures: {
          1: [{ from: 'Maybe', to: '맨 앞', k: '위치', kind: '추측이 근거보다 앞섬', keep: 'group' }],
          2: [{ from: 'see through our skin', to: '(A) 바로 앞', k: '연결사', kind: '역접 빠짐', keep: 'benefits' }],
          4: [{ from: 'If we feel awkward', to: '맨 뒤', k: '위치', kind: '기초 서술 뒤로', keep: 'blush' }],
          5: [{ from: 'However', to: '주어진 글 바로 뒤', k: '연결사', kind: '뒤집을 것 없음', keep: 'involuntarily' }],
        },
      },
    },
    case_line: { cue: '얼굴이 붉어지는 건 규범을 어긴 걸 안다는 신호, 곧 실수에 대한 사과라고 한다', evidence: [7], quotes: ['an apology for a faux pas'] },
    open: open(
      ['「However 로 시작하는 (C)가 왠지 두 번째일 것 같아.」 이랬죠?', '여러분, However 는 앞에 뒤집을 말이 있어야 서요.', '단락마다 앞에 무엇이 와야 하는지부터 정해요.'],
      ['However 가 뒤집는 느낌이 어디 있는지,', 'Maybe 로 하는 추측의 근거가 어디 있는지 찾아요.'],
    ),
    transform: transform(id, [
      ['sentence:3', ['주어진 글은 사회적 환경에서 붉어진대요.', '(B)가 받아요.', '혼자면 안 붉어진대요.', '남이 볼 때만요.', '속이 들여다보이는 것 같대요.']],
      ['sentence:6', ['이 불편한 느낌을 누가 뒤집어요?', '(C)의 However 예요.', '사실 긍정적 목적이 있대요.']],
      ['sentence:7', [en('an apology for a faux pas'), '실수에 대한 사과래요.', '그 다음 (A)가 Maybe 로 받아요.', '결속에 좋대요.']],
    ], ['(B), (C), (A), 뒤집을 느낌 다음 However, 근거 다음 추측이에요.']),
    pause: '얼굴 붉힘이 사과라고 말하는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「(A) 부터, 순서대로 가는 거지.」', '일 번 고른 친구들, 이랬죠. 알파벳 순서가 편했어요.'],
        ['(A)는 Maybe 로 시작하는 추측이에요.', '추측은 확정된 주장 뒤에 와요. 그 주장은 (C)에 있어요.', '심리학자 주장이 먼저 나와야 Maybe 가 기대요.', `추측을 근거보다 앞세운 ${T(id, 1)}이에요.`],
        [`Maybe 는 (C) 주장 뒤예요, 그러니 이건 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:5',
        ['「(B) 다음 (A), 이어지는 것 같은데.」', '이 번 고른 친구들, 이랬죠. 첫 자리는 맞혔어요.'],
        ['(B) 끝은 속이 들여다보이는 불편함이에요.', '거기에 결속에 이롭다는 긍정이 역접 없이 붙어요.', '부정에서 긍정으로 꺾는 However 는 (C) 첫머리에 있어요.', `However 를 빠뜨린 ${T(id, 2)}이에요.`],
        [`역접 However 가 사이에 필요해요, 그러니 이건 ${T(id, 2)}이에요.`]),
      4: lure(4, 'sentence:3',
        ['「(C) 의 However 가 다윈을 반박하는 거겠지.」', '사 번 고른 친구들, 이랬죠. 다윈 대 심리학자로 읽었어요.'],
        ['(B)는 앞을 받는 표지가 없는 기초 서술이에요.', '이런 단락이 맨 뒤에 오면 결론 뒤에 설명이 다시 시작돼요.', `기초 서술을 맨 뒤로 보낸 ${T(id, 4)}이에요.`],
        [`(B)는 기초 서술이에요, 그러니 이건 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:6',
        ['「However 니까 다윈 말을 뒤집는 거지.」', '오 번 고른 친구들, 이랬죠. 첫 자리에 (C)를 놨어요.'],
        ['다윈 말은 중립적인 정의예요. 뒤집을 부정 평가가 없어요.', '사라지고 싶다는 느낌은 (B)에서 나와요.', '그 느낌이 먼저 있어야 However 가 꺾을 수 있어요.', `다윈 정의를 뒤집으려 한 ${T(id, 5)}이에요.`],
        [`뒤집을 느낌은 (B)에 있어요, 그러니 이건 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #38 R-INSERT ──────────────────────────────────────────────
{
  const id = 'M2406#38'
  items[id] = item(id, {
    but: '근데 Instead 는 부정 바로 뒤에서만 대안을 꺼내요.',
    note: {
      roles: ['given', 'claim', 'claim', 'example', 'contrast', 'negation', 'conclusion'],
      frame: '공식적으로 배우지 않는다(부정) → Instead 동료에게서 흡수(대안) → these values',
      evidence: [5],
      support: [4, 6],
      lureSpots: { 1: [1, 2], 2: [2, 3], 3: [3, 4], 4: [4, 5] },
      lureHow: {
        1: 'this institutionalization 이 앞의 institutionalized 를 받아 둘 사이를 가를 수 없다',
        2: 'this formal character 가 a formal face 를 받아야 하는데 socialization 을 가리키게 된다',
        3: '앞 문장이 긍정 진술이라 Instead 가 받을 부정이 없다',
        4: '부정이 대안 뒤로 밀려 부정 → 대안 순서가 뒤집힌다',
      },
      pairs: {
        answer: [
          { from: 'not formally instructed', to: 'Instead 가 받을 부정', k: '앞 고리', hook: 'back' },
          { from: 'the moral values inherent', to: 'these values 가 받을 말', k: '뒤 고리', hook: 'fwd' },
        ],
        lures: {
          1: [{ from: 'this institutionalization', to: '둘을 가름', k: '앞 고리', kind: '낱말 겹침', keep: 'institutionalized' }],
          2: [{ from: 'this formal character', to: 'socialization 을 가리킴', k: '뒤 고리', kind: '선행사 끊김', keep: 'formal' }],
          3: [{ from: 'exhibit this formal character', to: 'Instead 앞', k: '앞 고리', kind: '방향 충돌', keep: 'formal' }],
          4: [{ from: 'are not like this', to: 'Instead 앞', k: '앞 고리', kind: '부정 대안 거꾸로', keep: 'science' }],
        },
      },
    },
    case_line: { cue: '과학자는 좋은 과학자가 되는 법을 공식적으로 배우지 않는다는 부정 뒤에 Instead 가 온다', evidence: [5], quotes: ['not formally instructed'] },
    open: open(
      ['「Instead 니까 대충 대조 나오는 자리겠지.」 이랬죠?', '여러분, Instead 는 아니다, 하지 않는다 바로 뒤에 와요.', '주어진 문장은 앞에서 부정을 받고, 뒤 문장으로 말을 넘겨요.'],
      ['지문에서 부정문을 찾고, 그 부정이 무엇을 하지 않는다고 하는지 봐요.', '그리고 뒤 문장이 주어진 문장의 말을 되받는지 확인해요.'],
    ),
    transform: transform(id, [
      ['sentence:4', ['제도화에도 두 얼굴이 있대요.', '규칙을 써 둔 공식적인 것.', '과학은 그렇지 않대요.']],
      ['sentence:5', [en('not formally instructed'), '좋은 과학자 되는 법은 안 배운대요.', '부정이에요.', '그럼 어떻게 배워요?', '동료에게서 흡수해요.']],
      ['sentence:6', ['그 뒤 these values 가 받아요.', '흡수한 도덕적 가치요.', '앞뒤가 다 맞아요.']],
    ], ['안 배운다 뒤에 Instead, 그리고 these values, 그 자리 하나예요.']),
    pause: '과학자가 무엇을 공식적으로 배우지 않는다고 말하는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「institutionalized 가 나왔으니 그 뒤에 넣자.」', '일 번 고른 친구들, 이랬죠. 낱말이 이어져 보였어요.'],
        ['this institutionalization 이 바로 앞 institutionalized 를 받아요. 둘을 가를 수 없어요.', '앞 문장도 긍정 서술이라 Instead 가 뒤집을 게 없어요.', `institutionalized 낱말에 끌린 ${T(id, 1)}이에요.`],
        [`두 문장이 붙어 있어야 해요, 그러니 이건 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:3',
        ['「규칙 써 둔 얘기 다음, 대조로 Instead.」', '이 번 고른 친구들, 이랬죠. 형식 다음 비형식이라고요.'],
        ['그 자리에 넣으면 this formal character 가 socialization 을 가리켜요.', '사회화는 형식적 성격이 아니에요.', '형식적 얼굴과 그 성격이 붙어 있어야 해요.', `this formal character 를 끊은 ${T(id, 2)}이에요.`],
        [`this formal character 가 앞을 받아요, 그러니 이건 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:4',
        ['「국가 기관 얘기 다음에 과학자 얘기로 넘어가자.」', '삼 번 고른 친구들, 이랬죠. 주제가 바뀌는 자리 같았어요.'],
        ['앞 문장은 공식적 성격을 보인다는 긍정 진술이에요.', 'Instead 가 받을 부정이 없어요.', '다음 문장 not like this 도 그 성격을 바로 받아야 해요.', `긍정 뒤에 Instead 를 놓은 ${T(id, 3)}이에요.`],
        [`앞이 긍정이에요, 그러니 이건 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:4',
        ['「not like this, 부정 나왔다. 바로 뒤!」', '사 번 고른 친구들, 이랬죠. 부정 찾기는 잘했어요.'],
        ['근데 그 부정은 형식적이지 않다는 데서 그쳐요.', '대안과 짝이 되는 부정, 공식적으로 안 배운다는 대안 뒤로 밀려요.', `부정과 대안 순서가 뒤집힌 ${T(id, 4)}이에요.`],
        [`짝이 되는 부정은 그 다음 문장이에요, 그러니 이건 ${T(id, 4)}이에요.`]),
    },
  })
}

// ── #39 R-INSERT ──────────────────────────────────────────────
{
  const id = 'M2406#39'
  items[id] = item(id, {
    but: '근데 이 숲에서 잘 자라는 건 일부뿐이에요.',
    note: {
      roles: ['given', 'claim', 'claim', 'claim', 'claim', 'example', 'reason', 'claim', 'example', 'conclusion'],
      frame: '일부는 광합성이 왕성 → As a result 잘 자람 · 오래 못 삶 → This is because 숲만큼만 강함',
      evidence: [6],
      support: [5, 7],
      lureSpots: { 1: [4, 5], 3: [6, 7], 4: [7, 8], 5: [8, 9] },
      lureHow: {
        1: 'they 가 Every tree 를 받아 모든 나무가 잘 자란다는 뜻이 된다',
        3: 'This is because 가 광합성을 설명하게 되어 이유가 어긋난다',
        4: 'they 가 losers 를 가리켜 뜻이 정반대가 된다',
        5: 'their decline 이 잘 자라는 개체를 가리키게 된다',
      },
      pairs: {
        answer: [
          { from: 'Some individuals photosynthesize like mad', to: 'they 가 받는 일부 나무', k: '앞 고리', hook: 'back' },
          { from: 'This is because a tree', to: '오래 못 사는 이유', k: '뒤 고리', hook: 'fwd' },
        ],
        lures: {
          1: [{ from: 'Every tree now grows', to: 'they = 모든 나무', k: '앞 고리', kind: '선행사 앞당김', keep: 'grow' }],
          3: [{ from: 'This is because', to: '광합성의 이유', k: '뒤 고리', kind: '선행사 끊김', keep: 'strong' }],
          4: [{ from: 'a lot of losers', to: 'they = 패자', k: '앞 고리', kind: '낱말 겹침', keep: 'fit' }],
          5: [{ from: 'their decline', to: '잘 자라는 개체', k: '뒤 고리', kind: '마무리 오판', keep: 'decline' }],
        },
      },
    },
    case_line: { cue: '나무 한 그루는 그를 둘러싼 숲만큼만 강하다는 이유가 오래 못 사는 까닭을 받는다', evidence: [6], quotes: ['This is because'] },
    open: open(
      ['「As a result, 결과니까 맨 끝쯤이겠지.」 이랬죠?', '여러분, 주어진 문장은 앞쪽 원인을 받고, 뒤로 이유를 넘겨요.', 'they 가 누구인지, 오래 못 사는 이유가 어디 있는지 봐요.'],
      ['they 가 받을 수 있는 무리를 지문에서 골라 두고,', '오래 못 산다는 말 뒤에 이유가 붙는지 확인해요.'],
    ),
    transform: transform(id, [
      ['sentence:5', ['일부 나무는 미친 듯 광합성을 해요.', '줄기에 당이 넘친대요.', '잘 자라겠죠?', '이게 they 예요.']],
      ['sentence:6', ['그런데 오래 못 산대요. 왜요?', en('This is because'), '숲만큼만 강하대요.', '이유가 바로 붙어요.', '숲이 사라졌으니 오래 못 가요.', '그루터기만 남았잖아요.', '뒤로도 걸려요.']],
    ], ['광합성 왕성한 일부 다음, This is because 앞, 그 자리 하나예요.']),
    pause: '오래 못 사는 이유를 말하는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:4',
        ['「Every tree now grows 다음, 자란다니까 이어지지.」', '일 번 고른 친구들, 이랬죠. grow 가 겹쳤어요.'],
        ['거기 넣으면 they 가 모든 나무를 받아요.', '앞 문장 결과는 생산성 차이지 튼튼해진다가 아니에요.', `모든 나무로 they 를 넓힌 ${T(id, 1)}이에요.`],
        [`they 는 일부 나무예요, 그러니 이건 ${T(id, 1)}이에요.`]),
      3: lure(3, 'sentence:6',
        ['「숲만큼 강하다, 그러니 결과적으로 잘 자란다.」', '삼 번 고른 친구들, 이랬죠. 결과가 이유 뒤에 와야 할 것 같았어요.'],
        ['그러면 This is because 가 광합성을 설명하게 돼요.', '숲만큼 강해서 광합성을 한다, 이유가 맞지 않아요.', `This 의 선행사를 끊은 ${T(id, 3)}이에요.`],
        [`This 는 오래 못 사는 걸 받아요, 그러니 이건 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:7',
        ['「losers 다음에 결과가 나오나 봐.」', '사 번 고른 친구들, 이랬죠. 결과라는 말이 이어 보였어요.'],
        ['그러면 they 가 패자를 가리켜요. 패자가 잘 자란대요?', '뜻이 정반대예요.', '약한 나무가 뒤처진다는 다음 문장과도 끊겨요.', `losers 낱말에 끌린 ${T(id, 4)}예요.`],
        [`패자가 잘 자랄 수 없어요, 그러니 이건 ${T(id, 4)}예요.`]),
      5: lure(5, 'sentence:8',
        ['「마지막 결과니까 맨 끝.」', '오 번 고른 친구들, 이랬죠. As a result 가 맺음처럼 들렸어요.'],
        ['their decline 은 약한 나무가 뒤처진다는 말을 바로 받는 맺음이에요.', '사이에 넣으면 잘 자라는 개체의 쇠퇴가 돼요.', '벌레와 균에 당하는 건 약한 나무 쪽이에요.', `맺음 자리를 잘못 본 ${T(id, 5)}이에요.`],
        [`their decline 은 약한 나무예요, 그러니 이건 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #40 R-SUMMARY ─────────────────────────────────────────────
{
  const id = 'M2406#40'
  items[id] = item(id, {
    but: '근데 필자는 꼭 맞는 짝처럼 보이는 것을 제약으로 다시 읽어요.',
    note: {
      roles: ['background', 'claim', 'claim', 'support', 'support', 'example', 'conclusion', 'summary'],
      frame: '지금 지닌 특성(A 장애) → 환경(B) 변화에 대처할 때',
      evidence: [6],
      support: [4, 5],
      lureSpots: { 1: [6], 3: [6, 0], 4: [6], 5: [4] },
      lureHow: {
        1: '(A) 제약 방향을 개선으로 뒤집고 (B) 를 코알라 먹이 하나로 좁혔다',
        3: '(A) 성공처럼 보이지만 제약이라는 반전을 놓치고 (B) 를 진화의 재료 유전자로 바꿨다',
        4: '(A) 제한 방향을 조절로 흐리고 (B) 를 지문에 없는 메커니즘으로 바꿨다',
        5: '(B) 자리에 제약을 주는 특성을 넣어 요약문 주어와 같은 대상이 됐다',
      },
      pairs: {
        answer: [
          { from: 'may equally be seen as constraints', to: 'obstacle', k: '(A)' },
          { from: 'its environment', to: 'surroundings', k: '(B)' },
        ],
        lures: {
          1: [{ from: 'constraints', to: 'improvement', k: '(A)', kind: '방향 뒤집힘', keep: 'diet' }],
          3: [{ from: 'constraints', to: 'advantage', k: '(A)', kind: '반전 놓침', keep: 'genes' }],
          4: [{ from: 'its environment', to: 'mechanisms', k: '(B)', kind: '지문 밖 대상', keep: 'regulator' }],
          5: [{ from: 'its environment', to: 'traits', k: '(B)', kind: '주체 바뀜', keep: 'guide' }],
        },
      },
    },
    case_line: { cue: '생물과 환경이 꼭 맞아 보이는 것도 똑같이 제약으로 볼 수 있다', evidence: [6], quotes: ['seen as constraints'] },
    open: open(
      ['「코알라가 유칼립투스로 잘 산다, 적응 잘했네.」 이랬죠?', '여러분, 필자는 바로 그 장면을 뒤집어 봐요.', '요약문 두 칸은 그 뒤집은 결론을 줄인 거예요.'],
      ['(A) 칸은 특성이 적응력에 어떤 쪽으로 작용하는지,', '(B) 칸은 변화가 어디서 일어나는지, 원문 말의 방향을 따로 잡아요.'],
    ),
    transform: transform(id, [
      ['sentence:4', ['먼 조상이 진화시킨 특성이 짐이 된대요.', '뒤의 진화를 묶어요.', '척추동물도 척추에 묶였대요.']],
      ['sentence:6', [en('may equally be seen as constraints'), '꼭 맞는 짝도 제약이래요.', '코알라는 유칼립투스 없이 못 살아요.', '(A)는 장애예요.', '어디서 변화가 와요?', 'its environment 요.', '(B)는 환경이에요.', '그 말을 바꾼 게 surroundings 예요.']],
    ], ['(A)는 장애, (B)는 환경, 칸마다 원문 방향과 맞아요.']),
    pause: '꼭 맞는 짝도 제약으로 볼 수 있다고 말하는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:6',
        ['「코알라 먹이 얘기 나왔잖아, diet.」', '일 번 고른 친구들, 이랬죠. 코알라가 눈에 남았어요.'],
        ['(A) improvement 는 제약 방향과 반대예요.', '(B) diet 도 코알라 예 하나의 세부예요. 변화의 장소는 환경 전체예요.', `${T(id, 1)}이에요.`],
        [`(A)는 제약 쪽이에요, 그러니 이건 ${T(id, 1)}이에요.`]),
      3: lure(3, 'sentence:0',
        ['「진화는 유전자, 생존 특성은 장점이지.」', '삼 번 고른 친구들, 이랬죠. 생물 시간 상식이 먼저 왔어요.'],
        ['성공처럼 보이지만 제약이라는 반전을 놓쳤어요.', '유전자는 진화가 작동하는 재료지, 대처할 변화가 일어나는 곳이 아니에요.', `${T(id, 3)}이에요.`],
        [`반전은 제약이에요, 그러니 이건 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:6',
        ['「regulator, 조절한다, 무난해 보여.」', '사 번 고른 친구들, 이랬죠. 중간쯤 되는 말을 골랐어요.'],
        ['조절자는 제한 방향을 담지 못해요.', 'mechanisms 는 지문에 아예 안 나와요. 장소는 its environment 예요.', '척추동물 예도 제한을 말할 뿐 조절을 말하지 않아요.', `${T(id, 4)} 선지예요.`],
        [`mechanisms 는 지문에 없어요, 그러니 이건 ${T(id, 4)} 선지예요.`]),
      5: lure(5, 'sentence:4',
        ['「traits, 특성 얘기 계속 나왔잖아.」', '오 번 고른 친구들, 이랬죠. 특성이 반복돼서 끌렸어요.'],
        ['특성은 제약을 주는 쪽이에요, 변화가 일어나는 곳이 아니에요.', '요약문 주어와 (B)에 같은 대상이 들어가 버려요.', '(A) guide 도 제약 방향과 반대예요.', `${T(id, 5)}이에요.`],
        [`특성은 주는 쪽이에요, 그러니 이건 ${T(id, 5)}이에요.`]),
    },
  })
}

module.exports = items
