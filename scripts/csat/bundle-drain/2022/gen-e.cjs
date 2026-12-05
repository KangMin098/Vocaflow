// scripts/csat/bundle-drain/2022/gen-e.cjs
// 2022 수능 41~45 item-v1 작성본(장문 두 세트). 원천: input.json(최신 발행 분석 · 읽기 전용). 적재: merge.cjs.
// 42 는 최신 분석에 오답 함정 이름이 비어 있어 noStamp. 세트 안 다른 문항의 정답 · 판정은 말하지 않는다(SCENE_DATA_SPEC §5 장문 세트).
const { en, item } = require('./lib.cjs')

const items = {}

// ── 2022#41 X-TITLE ───────────────────────────────────────────────
items['2022#41'] = item('2022#41', {
  note: {
    roles: ['topic', 'example', 'example', 'contrast', 'claim', 'example', 'support', 'support', 'support', 'support', 'claim'],
    evidence: [4],
    support: [10],
    lureHow: {
      1: '앞쪽 슈퍼마켓 예시와 말 배우기 장면 한 줄만 엮었다. 판매 전략은 지문에 없다',
      3: '분류를 수단 삼아 언어의 여러 문제를 탐구한다고 넓혔다. 지문은 분류가 언어 안에 있다는 것만 말한다',
      4: '이미 만들어진 분류 체계라는 낱말은 그대로인데, 지문은 그것의 우열을 재지 않는다',
      5: '아이가 말을 배우는 회상을 언어 교육의 딜레마로 바꿨다. 교실 · 교수법 이야기는 없다',
    },
    pairs: {
      answer: [
        { from: 'a ready-made system of classification', to: 'Classification · Inherent', k: '대상' },
        { from: 'embodied in our language', to: 'Characteristic of Language', k: '관점' },
        { from: 'at the core of our language', to: '언어의 본래 속성', k: '뒷받침' },
      ],
      lures: {
        1: [{ from: 'Imagine trying to shop', to: 'Sales', k: '범위', kind: '예시로 좁힘', keep: '언어 학습' }],
        3: [{ from: 'embodied in our language', to: 'Exploring Linguistic Issues', k: '범위', kind: '범위 넓힘', keep: 'Categorization' }],
        4: [{ from: 'also a ready-made system', to: 'Truly Better?', k: '관점', kind: '낱말만 같음', keep: 'Ready-Made Classification System' }],
        5: [{ from: 'As a child learning to speak', to: 'Language Education', k: '대상', kind: '글에 없는 내용', keep: '배우기' }],
      },
    },
  },
  case_line: { cue: '누군가 설계한 가게 분류와 달리, 이미 만들어진 분류 체계가 우리말 안에 담겨 있다고 But 이 꺾는다', evidence: [4], quotes: ['embodied in our language'] },
  open: [
    ['여러분, 이 글은 물건이 아무렇게나 놓인 가게를 상상하게 하면서 시작해요. 수프 옆에 빵, 전구 옆에 수프.', '예가 생생하니 가게 이야기가 글의 몸통처럼 보여요.'],
    ['예시가 언제 닫히고 필자가 어디로 넘어가는지, 꺾는 말을 찾아요.', '마지막 문장에서 필자가 다시 돌아오는 말과 맞대면 제목이 나와요.'],
  ],
  tr: [
    ['sentence:3', ['가게의 경우엔 누군가 분류 체계를 만들어야 했대요. 사람이 짠 분류예요.']],
    ['sentence:4', ['가게 이야기가 But 하나로 닫혀요.', en('embodied in our language'), '이미 만들어진 분류 체계가 우리말 안에 들어 있대요.', '개라는 낱말이 어떤 동물들을 묶고 다른 동물과 가른다는 예가 이어져요.']],
    ['sentence:10', ['마지막 문장, 분류의 원리를 배우면 우리말의 핵심 구조를 배우는 거래요.', '분류가 언어 안에 원래 들어 있는 속성이라는 말, 그대로 줄인 건 이 번이에요.']],
  ],
  trAsk: ['예시를 닫고 언어 속 분류로 넘어가는 문장을 짚어 보세요', [4]],
  lures: {
    1: [
      1,
      ['일 번, 여기 tomato soup, light bulbs 같은 가게 낱말이 앞을 꽉 채워요.', '뒤에 말 배우기 장면도 있으니 「판매와 언어 학습이 닮았다」로 읽혔죠.'],
      ['그 가게는 Imagine 으로 연 가정 예시이고, But 문장에서 닫혀요.', '판매 전략은 아예 나오지 않아요. 예시 한 토막으로 글을 좁힌 범위 과소예요.'],
      ['가게는 가정 예시일 뿐 판매 전략은 없어요. 예시로 좁힌 범위 과소예요.'],
    ],
    3: [
      4,
      ['삼 번, Categorization 은 분류의 다른 말이고 Linguistic 은 언어의 형용사예요. 핵심어 둘을 다 담은 것 같죠.', '그런데 여기 But 문장은 분류가 언어 안에 들어 있다고만 해요.'],
      ['분류를 도구 삼아 언어의 여러 문제를 파헤치는 문장은 없어요.', '언어 속 분류 하나를 언어 문제 탐구 전반으로 키운 범위 과대 함정이에요.'],
      ['분류로 언어 문제를 탐구한다는 말은 없어요. 넓게 키운 범위 과대예요.'],
    ],
    4: [
      4,
      ['사 번, 여기 a ready-made system of classification 의 낱말을 그대로 옮겼어요.', '근거 문장을 잘 찾은 친구일수록 「이거 그대로네.」 하고 끌려요.'],
      ['그런데 그 문장은 그런 체계가 있다고만 할 뿐 더 나은지 재지 않아요.', '정말 더 나은가라는 물음은 지문에 없는 비교예요. 낱말을 그대로 둔 어휘 함정이에요.'],
      ['이미 만들어진 체계가 있다고만 했지 우열은 없어요, 어휘 함정이에요.'],
    ],
    5: [
      7,
      ['오 번, 여기 As a child learning to speak 가 배우는 장면이라 언어 교육처럼 느껴져요.', '「부모가 가르치려 했대, 교육 이야기네.」'],
      ['그 장면은 우리가 분류 체계를 이미 익혔다는 근거로 든 회상이에요.', '교실이나 교수법, 딜레마에 해당하는 말은 하나도 없어요, 무관 함정이에요.'],
      ['아이 시절 회상은 근거일 뿐, 교육의 딜레마는 지문에 없어요, 무관이에요.'],
    ],
  },
})

// ── 2022#42 X-VOCAB (noStamp) ─────────────────────────────────────
items['2022#42'] = item('2022#42', {
  noStamp: true,
  note: {
    evidence: [6],
    typeScene: {
      kind: 'vocab',
      clues: ['already mastered the word', 'this is only because'],
      need: '낱말을 이미 익혀서 생기는 인상 — 너무 당연하고 자연스러움',
      word: 'abstract',
      says: '분류라 부르기엔 너무 추상적이다',
      swap: 'natural · obvious — 너무 당연해서',
    },
    lureHow: {
      1: '무작위로 놓인 가게에서 원하는 걸 찾는 일이니, 몹시 어렵다는 말과 나란히 시간이 많이 든다가 맞다',
      2: '이미 만들어진 언어 속 분류와 맞서려면 가게 분류는 누군가 설계해야 했던 것이라 design 이 맞다',
      4: '열심히 애써야 했고 부모가 가르치려 했으니, 아이는 분류 체계를 배우는 쪽이라 learn 이 맞다',
      5: '말을 못 배웠다면 세상은 무작위 진열 가게 같을 테니, 정리되지 않은 가게가 맞다',
    },
    pairs: {
      answer: [
        { from: 'already mastered the word', to: '익숙해서 당연해 보임', k: '이유' },
        { from: 'abstract', to: '→ 자연스러운 · 당연한', k: '낱말 방향' },
      ],
      lures: {
        1: [{ from: 'extremely difficult, if not impossible', to: 'time-consuming', k: '낱말 방향', kind: '방향 맞음', keep: '찾는 일' }],
        2: [{ from: 'a ready-made system', to: 'design', k: '낱말 방향', kind: '방향 맞음', keep: 'someone had to' }],
        4: [{ from: 'work hard to', to: 'learn', k: '낱말 방향', kind: '방향 맞음', keep: 'trying to teach you' }],
        5: [{ from: 'hadn’t learned to speak', to: 'unorganized', k: '낱말 방향', kind: '방향 맞음', keep: 'supermarket' }],
      },
    },
  },
  case_line: { cue: '개라는 낱말의 무리 짓기가 분류로 안 느껴지는 까닭을 낱말을 이미 익혔다는 데 두니, 인상은 추상이 아니라 당연함이다', evidence: [6], quotes: ['already mastered the word'] },
  open: [
    ['여러분, 밑줄 다섯 개가 가게 예시와 말 배우기 장면에 흩어져 있어요.', '밑줄마다 그 문장 안에서 방향을 정해 주는 말을 먼저 찾아요.'],
    ['특히 but 이나 because 로 이유가 붙은 문장은, 이유가 만들어 내는 인상이 밑줄과 같은 쪽인지 봐요.', '밑줄 낱말을 반대말로 넣어 읽어서 더 매끄러우면 그 낱말이 어색한 거예요.'],
  ],
  tr: [
    ['sentence:6', ['개라는 낱말로 묶는 것이 분류라고 부르기엔 너무 추상적으로 보일 수 있대요.', '그런데 but 뒤 이유를 봐요.', en('already mastered the word'), '이미 그 낱말을 익혔기 때문일 뿐이래요.']],
    ['sentence:6', ['익숙해서 생기는 인상이 뭐예요? // 어렵고 추상적인 게 아니라 너무 당연하고 자연스러운 거죠.', '추상적을 당연한으로 바꿔 넣으면? // 너무 당연해서 분류라 부르기 어렵다, 매끄러워요.']],
    ['answer', ['이유와 맞지 않는 낱말은 (c), 그래서 삼 번이에요.', '아이 때 고양이를 개라고 부른 실수도, 배우기 전엔 이 분류가 당연하지 않았다는 걸 보여 줘요.']],
  ],
  trAsk: ['밑줄 낱말의 이유가 붙은 문장을 짚어 보세요', [6]],
  lures: {
    1: [
      2,
      ['(a) time-consuming, 「시간 든다? 그 정도가 아니라 불가능할 텐데.」 하고 흔들렸죠.', '같은 문장에 extremely difficult, if not impossible 이 나란히 있어요.'],
      ['무작위로 놓인 가게에서 원하는 걸 찾는 일, 시간이 많이 들고 몹시 어렵죠.', '무질서한 진열의 결과로 방향이 맞아요. 가게가 엉망이면 찾는 데 오래 걸리는 건 당연하죠.'],
      ['무작위 진열 가게에서 찾는 일, 시간이 많이 드는 게 맞아요.'],
    ],
    2: [
      3,
      ['(b) design, 「가게 분류를 설계해? 그냥 놓는 거 아냐?」', '바로 다음 문장이 But 으로 이미 만들어진 체계를 꺼내요.'],
      ['이미 만들어진 것과 맞서려면 가게 쪽은 누군가 짜야 했던 분류여야 해요.', '그래서 설계해야 했다가 맞아요. 사람이 짠 분류와 원래 들어 있는 분류가 맞서는 구도예요.'],
      ['이미 만들어진 언어 분류와 맞서는 쪽이라 설계가 맞아요.'],
    ],
    4: [
      7,
      ['(d) learn 에서는 「배운다는 너무 평범한데?」 하고 멈칫했을 거예요.', '앞에 had to work hard to, 뒤에 부모가 가르치려 했다가 있어요.'],
      ['애써서, 부모가 가르치는 걸, 아이가 하는 일은 배우기예요.', '다음 문장의 고양이를 개라고 부른 실수도 배우는 과정이고요. 실수하며 익혀 간 거예요.'],
      ['애쓰고 부모가 가르치니, 아이는 배우는 쪽이 맞아요.'],
    ],
    5: [
      9,
      ['(e) unorganized, 「말을 배웠으면 세상이 정리돼야지, 왜 정리 안 된 가게?」', '(e) 가 든 문장 머리는 If you hadn’t learned to speak, 말을 못 배웠다면이에요.'],
      ['분류 체계가 없다고 가정하니 세상은 무작위로 놓인 가게 같겠죠.', '뒤의 모든 게 새롭고 낯선 아기의 처지도 같은 쪽이에요. 앞의 무작위 진열 가게를 되받는 말이죠.'],
      ['말을 못 배웠다는 가정이라 정리 안 된 가게가 맞아요.'],
    ],
  },
})

// ── 2022#43 X-ORDER ───────────────────────────────────────────────
items['2022#43'] = item('2022#43', {
  note: {
    roles: [...Array(7).fill('A'), ...Array(8).fill('B'), ...Array(7).fill('C'), ...Array(8).fill('D')],
    evidence: [15],
    support: [21, 22, 14],
    typeScene: {
      kind: 'chain',
      links: [
        { from: '(A)', to: '(C)', by: '사건', tail: 'are you waiting for Cora?', head: 'answered the question' },
        { from: '(C)', to: '(D)', by: '사건', tail: 'never showed up again', head: 'had missed several practices' },
        { from: '(D)', to: '(B)', by: '사건', tail: 'the door swung open', head: 'Cora walked in' },
      ],
    },
    lureHow: {
      1: '기다리던 사람이 들어오는 장면을 바로 붙였지만, 사과하는 눈빛이 그 원인인 비난보다 앞서게 된다',
      2: '나타나지 않았다 뒤에 들어오는 장면을 반전으로 붙였지만, 사과할 비난이 아직 없다',
      4: '결석이 이어진 뒤의 대화를 앞세워, 새 회원의 소개와 결석의 시작보다 먼저 오게 했다',
      5: '비난 섞인 물음을 the question 의 대상으로 당겼지만, 그 물음엔 이미 말로 답했다',
    },
    pairs: {
      answer: [
        { from: 'answered the question', to: '(A) → (C)', k: '고리', hook: 'are you waiting for Cora?', link: 'answered the question' },
        { from: 'had missed several practices', to: '(C) → (D)', k: '고리', hook: 'never showed up again', link: 'had missed several practices' },
        { from: 'the door swung open', to: '(D) → (B)', k: '고리', hook: 'the door swung open', link: 'Cora walked in' },
      ],
      lures: {
        1: [{ from: 'an apologetic look', to: '(B) 먼저', k: '고리', kind: '차례 뒤집힘', keep: '기다림' }],
        2: [{ from: 'never showed up again', to: '(C) 뒤 (B)', k: '고리', kind: '원인 빠짐', keep: '(C) 첫 자리' }],
        4: [{ from: 'had missed several practices', to: '(D) 먼저', k: '고리', kind: '소개보다 먼저', keep: '결석' }],
        5: [{ from: 'Still waiting for her, huh?', to: '(D) 뒤 (C)', k: '고리', kind: '받을 물음 당김', keep: '(B) 맨 뒤' }],
      },
    },
  },
  case_line: { cue: '(C) 첫 문장의 the question 이 (A) 끝 Jane 의 물음을 받아, 대답이 고개 끄덕임으로 이어진다', evidence: [15], quotes: ['answered the question'] },
  open: [
    ['여러분, 태권도 동아리 체육관 이야기예요. Anna 가 자꾸 문 쪽을 본대요. 누군가를 기다리는 거죠.', '단락 넷에는 물음, 대답, 결석, 등장, 사과 같은 사건이 흩어져 있어요.'],
    ['이야기 단락은 일이 일어난 차례로 서요. 단락 끝의 사건을 바로 받는 머리를 찾아 이어요.', '특히 사과처럼 원인이 있어야 하는 행동은 원인이 앞에 왔는지 꼭 봐요.'],
  ],
  tr: [
    ['sentence:15', ['(A) 끝에서 Jane 이 묻죠. Cora 기다려?', en('answered the question'), '(C) 첫 문장이 그 물음에 고개 끄덕임으로 답해요. (A) 다음은 (C)예요.']],
    ['sentence:21', ['(C) 끝, Cora 가 한 번 나오고 다시는 안 나타났대요.', '(D) 머리가 여러 번 빠진 걸 받아요. 그래서 (C) 다음 (D).', '(D)에서 Jane 은 잊어버리라고 몰아세우는데, 그때 문이 활짝 열려요.']],
    ['sentence:14', ['(B)에서 Cora 가 붕대를 감고 들어오고, 사고 사정을 들은 Jane 이 Anna 에게 미안한 눈빛을 보내요.', '사과의 원인인 비난이 (D)에 있으니 (B)는 맨 뒤. (C), (D), (B), 삼 번이에요.']],
  ],
  trAsk: ['Jane 의 물음을 받는 단락 머리를 짚어 보세요', [15]],
  lures: {
    1: [
      14,
      ['일 번은 기다리던 Cora 가 들어오는 (B)를 (A) 바로 뒤에 붙였어요. 장면이 이어지는 듯하죠.', '그런데 (B)에 이 문장, Jane 이 Anna 에게 미안한 눈빛을 보내요.'],
      ['무엇이 미안해요? // Cora 를 잊으라던 (D)의 비난이요.', '사과가 그 원인보다 앞서게 만든 시간·인과 순서 역전이에요.'],
      ['미안한 눈빛의 원인은 (D)의 비난이에요. 시간·인과 순서 역전이에요.'],
    ],
    2: [
      21,
      ['이 번은 (C)를 첫 자리로 맞혔어요. 그다음 여기 never showed up again 뒤에 Cora 가 들어오는 (B)를 반전처럼 붙였죠.', '「안 온다더니 왔네!」'],
      ['그런데 (B)에서 Jane 이 미안해하려면 그 앞에 미안할 말이 있어야 해요.', '그 말은 (D)에 있어요. 조건이 빠진 채 귀결만 온 조건-귀결 절단이에요.'],
      ['미안해할 말이 (D)에 있는데 건너뛰었어요. 조건-귀결 절단이에요.'],
    ],
    4: [
      22,
      ['사 번은 (D)를 맨 앞에 뒀어요. 여기 여러 번 빠졌다는 말이 기다리는 상황을 바로 설명하는 것 같죠.', '그런데 Cora 가 누구인지는 (C)에서 처음 소개돼요.'],
      ['Anna 가 직접 불러들인 새 회원이고, 결석도 (C) 끝에서 시작돼요.', '(D)는 결석이 이어진 뒤의 대화라, 앞세우면 첫 등장 위반이에요.'],
      ['Cora 소개와 결석의 시작은 (C)에 있어요. (D)를 앞세운 첫 등장 위반이에요.'],
    ],
    5: [
      23,
      ['오 번은 (B)를 맨 뒤에 둔 건 맞혔어요. 그런데 여기 Still waiting for her 도 물음이라 the question 의 대상으로 당겼죠.', '「이 물음에 고개를 끄덕였구나.」'],
      ['그 물음엔 Anna 가 이미 Well, I know 하며 말로 대답했어요.', '말없는 끄덕임이 받을 물음은 (A) 끝의 물음이라, (D)의 물음을 당겨 온 건 지시어 선행사 앞당김이에요.'],
      ['고개 끄덕임은 (A) 끝 물음의 대답이에요. 말로 답한 물음을 당긴 지시어 선행사 앞당김이에요.'],
    ],
  },
})

// ── 2022#44 X-REFER ───────────────────────────────────────────────
items['2022#44'] = item('2022#44', {
  note: {
    evidence: [18],
    support: [17, 19],
    typeScene: {
      kind: 'refer',
      marks: [
        { n: '(a)', word: 'her', act: '쉬러 간 사람에게 Jane 이 다가감', owner: 'Anna' },
        { n: '(b)', word: 'she', act: 'Jane 의 어깨를 다정하게 두드림', owner: 'Anna' },
        { n: '(c)', word: 'her', act: 'Anna 가 정말 좋아한 사람', owner: 'Cora', odd: true },
        { n: '(d)', word: 'you', act: 'Jane 의 말을 듣는 사람', owner: 'Anna' },
        { n: '(e)', word: 'her', act: 'Jane 이 되받아 말하려던 상대', owner: 'Anna' },
      ],
    },
    lureHow: {
      1: '가장 가까운 이름 Jane 에 붙게 했지만, 다가간 사람이 Jane 이라 그 도착점은 쉬러 간 사람이다',
      2: '앞 절 주어 Jane 을 이어 읽게 했지만, Jane 의 어깨를 두드리는 사람은 Jane 일 수 없다',
      4: '인용부호 안 you 를 말하는 사람 쪽으로 붙이게 했지만, 말하는 사람이 Jane 이라 you 는 듣는 사람이다',
      5: '바로 앞에 언급된 다른 여성에게 잇게 했지만, 되받으려던 상대는 방금 대답한 사람이다',
    },
    pairs: {
      answer: [
        { from: 'Anna really liked (c) her', to: '좋아한 대상 — 주어 Anna 가 아님', k: '행동의 주인' },
        { from: 'Cora was a new member', to: '앞 문장이 세운 사람', k: '뒷받침' },
      ],
      lures: {
        1: [{ from: 'when Anna took a break', to: '(a) 다가간 대상', k: '행동의 주인', kind: '가까운 이름', keep: 'Jane came over' }],
        2: [{ from: 'pat on Jane’s shoulder', to: '(b) 두드린 사람', k: '행동의 주인', kind: '주어 이어 읽기', keep: 'Jane gave Anna' }],
        4: [{ from: 'Jane, on the other hand', to: '(d) 듣는 사람', k: '행동의 주인', kind: '인칭 전환', keep: '인용 속 you' }],
        5: [{ from: 'Anna replied', to: '(e) 되받을 상대', k: '행동의 주인', kind: '단락 앞 이름', keep: 'her' }],
      },
    },
  },
  case_line: { cue: '좋아하는 사람이 주어이고 목적어가 herself 가 아니니, 밑줄은 바로 앞에서 새 회원으로 소개된 다른 사람이다', evidence: [17, 18], quotes: ['Anna really liked', 'a new member'] },
  open: [
    ['여러분, 이 이야기엔 여자 셋이 나와요. 그래서 her, she 가 나올 때마다 헷갈려요.', '대명사는 가까운 이름이 아니라 그 행동을 한 사람, 받은 사람을 따라가요.'],
    ['밑줄마다 그 문장에서 누가 무엇을 하는지 동사부터 봐요.', '인용부호 안의 you 는 말하는 사람이 누구인지 먼저 확인해요.'],
  ],
  tr: [
    ['sentence:17', ['(C) 단락 앞, Cora 는 Anna 가 직접 불러들인 새 회원이었대요. 새 사람이 화제로 섰어요.', '여기까지 이 단락에 나온 여자는 둘, 끄덕인 Anna 와 새로 소개된 Cora 예요.']],
    ['sentence:18', [en('Anna really liked'), '주어가 Anna, 좋아하는 대상이 밑줄이에요.', '자기 자신이면 herself 라고 했겠죠. 그러니 Anna 가 아닌 사람, 바로 앞에서 세운 Cora 예요.']],
    ['sentence:19', ['다음 문장도 Anna 가 Cora 에게 도복을 사 줬다고 두 이름을 따로 적어요.', '나머지 넷은 다가간 곳, 어깨를 두드린 사람, 듣는 사람, 되받을 상대로 모두 Anna 예요.', '그래서 가리키는 대상이 다른 건 삼 번이에요.']],
  ],
  trAsk: ['밑줄이 좋아하는 대상으로 나오는 문장을 짚어 보세요', [18]],
  lures: {
    1: [
      6,
      ['(a), 밑줄 바로 앞 주어가 Jane 이라 가장 가까운 이름에 붙이면 Jane 이 돼요.', '여기 이 문장 머리를 봐요. when Anna took a break, Anna 가 쉬러 갔대요.'],
      ['Jane 이 다가간 거니까 도착점은 Jane 자신일 수 없어요. 쉬러 간 Anna 예요.', '이어지는 Cora 기다려라는 물음도 문을 힐끔대던 Anna 에게 하는 말이죠.', '가까운 이름에 끌린 최근접 명사 이끌림이에요.'],
      ['다가간 사람이 Jane 이니 도착점은 Anna 예요. 최근접 명사 이끌림이에요.'],
    ],
    2: [
      14,
      ['(b), 앞 절 주어가 Jane 이라 and 뒤의 she 도 Jane 으로 이어 읽기 쉬워요.', '이 문장 끝을 봐요. a friendly pat on Jane’s shoulder.'],
      ['Jane 의 어깨를 두드리는 사람이 Jane 일 수는 없죠. 미안한 눈빛을 받은 Anna 가 답한 거예요.', '사과하는 눈빛 다음에 다정한 응답이 오는 흐름도 그 방향이에요.', '주어가 바뀌는 걸 놓친 주어 교대 이끌림이에요.'],
      ['Jane 의 어깨를 두드린 건 Anna 예요. 주어 교대 이끌림이에요.'],
    ],
    4: [
      24,
      ['(d), 인용부호 안의 you 라 그냥 일반적인 너로 흘려 읽기 쉬워요.', '이 말을 여는 쪽을 봐요. Jane 이 실망해서 따지듯 말했대요.'],
      ['말하는 사람이 Jane 이니 you 는 듣는 사람이에요. 바로 뒤 Anna replied 가 확인해 줘요.', '인용 속 인칭을 놓친 직접화법 인칭 전환이에요.'],
      ['말하는 쪽이 Jane 이라 you 는 Anna 예요. 직접화법 인칭 전환이에요.'],
    ],
    5: [
      28,
      ['(e), 바로 앞 단락에서 이름으로 불린 여성이 Cora 라서 her 를 Cora 로 잇기 쉬워요.', '이 문장 바로 앞 문장은 Anna replied 예요.'],
      ['Jane 이 되받아 말하려던 상대는 방금 대답한 Anna 예요. Cora 는 이때 아직 문밖이고요.', '단락 안 이름의 차례를 잘못 짚은 단락 순서 오판이에요.'],
      ['되받으려던 상대는 방금 대답한 Anna 예요. 단락 순서 오판이에요.'],
    ],
  },
})

// ── 2022#45 X-FACT ────────────────────────────────────────────────
items['2022#45'] = item('2022#45', {
  note: {
    evidence: [8],
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '주체', choice: '①', text: '신입 회원에게 기본 동작을 가르친 사람은 Anna' },
        { k: '행동', choice: '②', text: 'Cora 를 보고 놀라서 눈을 크게 떴다', off: true },
        { k: '행동', choice: '③', text: '예산이 빠듯했지만 도복을 사 주었다' },
        { k: '때', choice: '④', text: '한 번 오고 다시 안 나와 여러 번 빠짐' },
        { k: '대상', choice: '⑤', text: 'Cora 는 다를 거라고 생각했다' },
      ],
      content: '선지 내용 — 놀라지 않았다는데, 지문은 놀람을 두 번 겹쳐 적는다',
      pick: '적절하지 않은 것을 찾는다 → 이 선지가 답',
    },
    lureHow: {
      1: '바로 뒤 Jane 이 돕는 문장 때문에 가르친 사람을 Jane 으로 옮기기 쉽지만, 가르친 사람은 Anna 다',
      3: 'Although 의 빠듯한 예산만 보면 못 사 준 듯 읽히지만, 뒤 절은 사 주었다',
      4: '한 번은 나왔다는 조각만 보면 과장 같지만, 그 뒤 다시 안 나와 여러 번 빠졌다',
      5: '대부분의 신입은 약속을 안 지킨다는 앞 절만 남기면 뒤집히지만, but 뒤에 Cora 는 다를 거라 했다',
    },
    pairs: {
      answer: [
        { from: 'Surprised, Anna and Jane', to: '놀라지 않았다 — 반응이 뒤집힘', k: '어긋난 성분' },
        { from: 'with their eyes wide open', to: '놀람 한 번 더', k: '뒷받침' },
      ],
      lures: {
        1: [{ from: 'was teaching the new members', to: 'Anna 가 가르침', k: '주체', kind: '참 진술', keep: '신입 회원' }],
        3: [{ from: 'Anna bought Cora a taekwondo uniform', to: '도복을 사 줌', k: '행동', kind: '참 진술', keep: '도복' }],
        4: [{ from: 'never showed up again', to: '여러 번 빠짐', k: '때', kind: '참 진술', keep: '연습' }],
        5: [{ from: 'Cora would be different', to: '다를 거라 생각', k: '대상', kind: '참 진술', keep: '신입 회원' }],
      },
    },
  },
  case_line: { cue: 'Cora 가 붕대를 감고 들어오자 두 사람은 놀라 눈을 크게 뜨고 바라만 본다', evidence: [8], quotes: ['Surprised', 'with their eyes wide open'] },
  open: [
    ['여러분, 장문 내용 일치는 선지 하나마다 그 사건이 있는 단락으로 가서 대요.', '이 선지들은 누가 가르쳤나, 어떤 반응이었나, 무엇을 사 줬나, 얼마나 빠졌나, 어떻게 생각했나를 물어요.'],
    ['Although, but 이 붙은 문장은 앞 절만 보고 판단하면 뒤집혀요. 뒤 절까지 읽어요.', '반응을 묻는 선지는 그 장면의 묘사를 직접 찾아 대요.'],
  ],
  tr: [
    ['sentence:8', ['Cora 가 붕대를 감고 들어오는 장면으로 가요.', en('Surprised, Anna and Jane'), '두 사람이 놀랐대요. 그리고', en('with their eyes wide open'), '눈을 크게 뜨고 바라만 봤대요. 놀람을 두 번 겹쳐 적었어요.']],
    ['answer', ['선지는 놀라지 않았다고 해요. 사람도 장면도 같은데 반응만 거꾸로 뒤집혔죠.', '반응을 묻는 선지는 사람, 장면, 반응 세 성분을 따로 대 보면 바뀐 하나가 드러나요.', '놀람이 두 번이나 적힌 장면을 뒤집은 선지, 적절하지 않은 건 이 번이에요.']],
  ],
  trAsk: ['Cora 가 들어온 순간의 반응이 적힌 문장을 짚어 보세요', [8]],
  lures: {
    1: [
      2,
      ['일 번, (A)에서 Jane 이 Anna 를 돕는 문장이 바로 뒤에 나와 Jane 도 가르친 것처럼 읽혀요.', '여기 동아리 회장 Anna 가 신입 회원에게 기본 동작을 가르치고 있었대요.'],
      ['가르친 사람은 Anna, 돕는 사람이 Jane 이에요.', '가르친 사람을 Jane 으로 옮겨 기억하면 맞는 선지를 지우게 돼요. 주체 역전을 노린 자리예요.'],
      ['가르친 건 회장 Anna 예요. 돕는 Jane 과 바꾼 주체 역전 자리예요.'],
    ],
    3: [
      19,
      ['삼 번, 여기 Although her budget was tight 를 보면 「돈이 빠듯했다, 못 사 줬겠네.」 하고 미끄러져요.', '그런데 Although 는 뒤 절을 부정하지 않아요.'],
      ['뒤 절이 Anna 가 Cora 에게 도복을 사 줬다고 해요.', '예산이 빠듯했는데도 사 줬으니 그만큼 Cora 를 아꼈다는 뜻이에요.', '빠듯한 예산이라는 앞 절 낱말에 끌리면 거꾸로 읽는 어휘 함정이에요.'],
      ['예산이 빠듯했어도 도복을 사 줬어요, 어휘 함정이에요.'],
    ],
    4: [
      21,
      ['사 번, 여기 came to practice only once 만 보면 「나오긴 했네.」 해서 여러 번 빠졌다가 과장처럼 보여요.', '그 뒤가 중요해요. never showed up again.'],
      ['한 번 오고 다시 안 나왔고, (D) 첫머리도 여러 번 연습을 빠졌다고 해요.', 'only once 의 초점은 나왔다가 아니라 그 뒤로 끊겼다는 데 있어요.', '나왔다는 조각만 보면 흔들리는 부분 사실 자리예요.'],
      ['한 번 오고 다시 안 나와 여러 번 빠졌어요. 부분 사실 자리예요.'],
    ],
    5: [
      26,
      ['오 번, 여기 Anna 의 대사 앞부분은 대부분의 신입은 약속을 안 지킨다는 일반론이에요.', '앞 절만 읽으면 Anna 도 Cora 를 똑같이 봤다는 뜻으로 뒤집혀요.'],
      ['but 뒤에 Cora 는 다를 거라 생각했다가 와요.', '긴 대사에서 앞뒤를 헷갈리게 한 단락 순서 교란이에요.'],
      ['but 뒤 Cora 는 다를 거라 생각했어요. 단락 순서 교란이에요.'],
    ],
  },
})

module.exports = items
