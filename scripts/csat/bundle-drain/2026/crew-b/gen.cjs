// scripts/csat/bundle-drain/2026/crew-b/gen.cjs
// 지시 10 P2 작성조 B — 2026#32 · 33 · 36 · 37 · 39 item-v1 자료 · 단독 강의를 items/2026.json 에 합친다(다른 문항은 건드리지 않는다).
//   node scripts/csat/bundle-drain/2026/crew-b/gen.cjs
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '../../../../..')
const FILE = path.join(ROOT, 'apps/web/src/lib/csat/items/2026.json')
const input = JSON.parse(fs.readFileSync(path.join(__dirname, 'input.json'), 'utf8'))
const src = Object.fromEntries(input.items.map((i) => [i.id, i]))
const trap = (id, n) => src[id].choice_analysis.find((c) => c.n === n).trap

const BLANK = '빈칸은 지문에 이미 있는 말을 다시 말한 자리. 넣어 읽어 그 말과 같은 뜻인지 본다.'
const ORDER = '각 단락은 앞에 올 말을 요구한다. 앞 단락 끝이 남긴 말을 받는 단락을 잇는다.'
const INSERT = '주어진 문장은 앞을 받고, 뒤로 넘긴다. 두 고리가 다 걸리는 자리 하나.'

const cue = (r, t, s, p = 500) => ({ r, t, p, s })
const lure = (longCues, shortCues) => ({ long: { cues: longCues }, short: { cues: shortCues } })
const bind = (id) => ({ type_id: src[id].type_id, analysis_version: src[id].bind.version, passage_sha: src[id].bind.passage_sha })

const items = {}

// ── 2026#32 빈칸: 자리에 없는 독자의 반응 ────────────────────────────
{
  const id = '2026#32'
  const T = (n) => trap(id, n)
  items[id] = {
    ...bind(id),
    note: {
      gate: {
        stack: '글에는 즉각적 반응이 없다 → 독자 몫까지 상상해야 한다',
        frame: 'in effect',
        flips: false,
        answer: { piece: '자리에 없는 독자의 반응을 미리 짐작', through: '글쓴이는 없는 독자의 반응을 미리 짐작해야 한다', agree: true },
        lures: {
          1: { piece: '글과 대화의 한계를 인식', through: '글과 대화 둘 다의 한계를 알아야 한다', agree: false },
          2: { piece: '문체 있는 글에 대한 독자 선호', through: '독자가 멋 부린 문체를 좋아한다고 상상해야 한다', agree: false, vocab: true },
          3: { piece: '더 많은 지식에 대한 독자 욕구', through: '독자가 더 많은 지식을 원한다고 그려야 한다', agree: false },
          4: { piece: '독자와 함께 쓰는 글', through: '독자와 함께 글을 써야 한다', agree: false },
        },
      },
      roles: ['claim', 'support', 'claim', 'example', 'support', 'support', 'blank'],
      evidence: [5, 6],
      support: [1, 2],
      lureSpots: { 1: [5], 2: [0, 1], 3: [3], 4: [1, 6] },
      lureHow: {
        1: '글에만 즉각적 반응이 없다는 말을, 글과 대화 둘 다의 한계로 넓혔다',
        2: '실용적인 문체라는 낱말만 남기고, 독자가 멋 부린 문체를 좋아한다는 말을 새로 붙였다',
        3: '정보가 너무 많아도 적어도 흥미를 잃는다는 말을, 독자가 더 많은 지식을 원한다는 쪽으로 틀었다',
        4: '대화의 두 쪽을 혼자 상상하는 글쓴이의 일을, 독자와 함께 쓰는 일로 바꿨다',
      },
      frame: '근거 → 바꿔 말하기(in effect)',
      pairs: {
        answer: [
          { from: 'immediate feedback', to: '글에는 즉각 반응이 없다', k: '근거' },
          { from: 'imagine both halves', to: '독자 몫까지 상상', k: '빈칸 틀', lid: 'in effect' },
        ],
        lures: {
          1: [{ from: '글만의 약점', to: '글과 대화 둘 다의 한계', k: '범위', kind: '범위 넓힘', keep: '글과 대화' }],
          2: [{ from: '협력을 쉽게 하는 문체', to: '독자가 좋아하는 문체', k: '낱말', kind: '뜻 바뀜', keep: 'style' }],
          3: [{ from: '알맞은 양의 정보', to: '더 많은 지식', k: '방향', kind: '방향 뒤집힘', keep: '정보' }],
          4: [{ from: '글쓴이 혼자 상상', to: '독자와 함께 씀', k: '주체', kind: '주체 뒤집힘', keep: '독자' }],
        },
      },
      accept_evidence: [5],
    },
    case_line: {
      cue: '글에는 immediate feedback 이 없어 독자 몫의 대화까지 상상해야 하니, 빈칸에는 곁에 없는 독자의 반응을 미리 짚는 말이 든다',
      evidence: [5, 6],
      quotes: ['immediate feedback'],
    },
    lecture: {
      spec: 'v2.2',
      open: {
        cues: [
          cue('intro', 'head', ['여러분, 이 지문에 대화라는 말이 잔뜩 보이죠. 「대화 얘기니까 대화 쪽 선지.」 이러죠?', '정말? // 아니에요. 이 글은 글쓰기를 말하려고 대화를 빌려 와요.', '대화에는 있고 글에는 없는 게 뭔지 봅니다.']),
          cue('intro', 'ability', ['잡을 것은 뭐다? // 글쓴이에게 빠져 있는 것.', '그게 빠지면 글쓴이가 대신 떠맡을 일이 생겨요.', '빈칸은 바로 그 일을 묻는 자리예요.']),
        ],
        pauses: [{ after: 'c1', ask: 'pick-option', prompt: '이 빈칸에서 찾아야 하는 것은 무엇일까요?', options: ['글과 대화가 공통으로 가진 약점', '대화와 달리 글쓴이가 대신 떠맡아야 하는 일'], accept: 1 }],
      },
      transform: {
        cues: [
          cue('evidence', 'sentence:6', ['빈칸 문장부터 봐요.', { en: 'imagine both halves' }, '가상 대화의 두 쪽을 다 상상해야 한대요. 한 쪽은 글쓴이, 다른 쪽은? // 독자죠.', '그 독자, 지금 곁에 있어요? 왜 상상해야 하는지 찾아봐요.'], 600),
          cue('evidence', 'sentence:5', [{ en: 'immediate feedback' }, '글에는 몸짓도, 바로 돌아오는 반응도 없대요.', { en: 'may be even more important' }, '그래서 이런 배려가 글에서 더 중요할 수도 있다, may 가 붙었어요. 단정은 아니죠.'], 700),
          cue('evidence', 'answer', [{ en: 'the absent reader’s response' }, '곁에 없는 독자가 어떻게 받아들일지 미리 짐작한다.', '넣어 읽으면 두 쪽을 다 상상한다는 말과 같은 뜻이죠. 정답은 오 번입니다.', BLANK], 900),
        ],
        pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '글쓴이가 독자 몫까지 상상해야 하는 까닭을 말한 문장을 짚어 보세요', accept: [5] }],
      },
      lures: {
        1: lure(
          [
            cue('trap', 'sentence:5', ['일 번 고른 친구들, 여기 이 문장에 글과 대화가 나란히 나오죠.', { en: 'in writing than in conversation' }, '「글도 대화도 한계가 있네.」 이랬죠?', '근데 여러분, 반응이 안 돌아오는 건 어느 쪽이야? // 글 쪽만이에요. 대화엔 몸짓도 반응도 있어요.'], 600),
            cue('eliminate', 'reject:1', ['출제자는 글의 약점을 대화까지 넓혀 둘 다의 한계로 만들었어요.', `${T(1)} 함정이에요. 한계를 알기만 하면 독자 몫을 상상하게 돼? // 아니죠. 빈칸은 할 일을 묻는 자리예요.`], 400),
          ],
          [cue('eliminate', 'reject:1', ['글에만 있는 약점을 대화까지 넓혀, 둘 다의 한계로 만들었어요.', `${T(1)}. 반응이 안 돌아오는 건 어디야? // 글 쪽.`], 400)],
        ),
        2: lure(
          [
            cue('trap', 'sentence:1', ['이 번은 여기 이 문장의 말을 데려왔어요.', { en: 'a polished practical style' }, '「문체, 지문에 있던 말이네.」 이랬지.', '근데 여러분, 이 문체는 무엇을 쉽게 해 줘? // 협력이요. 독자가 좋아하는 멋이 아니에요.'], 600),
            cue('eliminate', 'reject:2', ['출제자는 문체라는 낱말만 남기고, 독자가 멋 부린 글을 좋아한다는 말을 새로 붙였어요.', `${T(2)}이에요. 지문에 독자가 화려한 문체를 바란다는 말 있어? // 없어요.`], 400),
          ],
          [cue('eliminate', 'reject:2', ['문체라는 낱말은 지문에 있지만, 독자가 그런 글을 좋아한다는 말은 없어요.', `${T(2)}. 지문의 문체는 뭘 쉽게 해 줘? // 협력.`], 400)],
        ),
        3: lure(
          [
            cue('trap', 'sentence:3', ['삼 번, 여기 이 문장 봐 봐요.', { en: 'too much or too little information' }, '「정보 얘기 나왔으니, 독자는 지식을 더 원하겠지.」 이랬죠?', '근데 여러분, 이 사람이 흥미를 잃는 건 언제야? // 정보가 너무 적을 때만이 아니라 너무 많을 때도요.'], 600),
            cue('eliminate', 'reject:3', ['지문은 알맞은 양을 말하는데, 삼 번은 더 많이 달라는 쪽으로 틀었어요.', `${T(3)} 함정이에요. 넘치게 주면 듣는 사람이 어떻게 돼? // 흥미를 잃어요.`], 400),
          ],
          [cue('eliminate', 'reject:3', ['알맞은 양을 말한 자리를, 독자가 지식을 더 원한다는 쪽으로 틀었어요.', `${T(3)}. 많아도 흥미를 잃는다고 했죠? // 네.`], 400)],
        ),
        4: lure(
          [
            cue('trap', 'sentence:6', ['사 번, 「독자와 함께 쓴다, 협력 얘기 나왔으니 이거네.」 이랬지.', { en: 'a virtual conversation' }, '근데 여러분, 이 대화 진짜 대화야? // 가상이에요. 독자는 그 자리에 없어요.'], 600),
            cue('eliminate', 'reject:4', ['두 쪽을 다 해내는 사람은 글쓴이 혼자인데, 사 번은 독자가 같이 쓰는 걸로 바꿨어요.', `${T(4)} 함정이에요. 독자 몫을 상상하는 사람은 누구? // 글쓴이 혼자.`], 400),
          ],
          [cue('eliminate', 'reject:4', ['두 쪽을 혼자 상상하는 건 글쓴이인데, 독자가 함께 쓰는 걸로 바꿨어요.', `${T(4)}. 독자가 지금 곁에 있어요? // 없어요.`], 400)],
        ),
      },
    },
  }
}

// ── 2026#33 빈칸: 설계 과정에서 의견을 물었다 ─────────────────────────
{
  const id = '2026#33'
  const T = (n) => trap(id, n)
  items[id] = {
    ...bind(id),
    note: {
      gate: {
        stack: '쓰는 사람마다 설계안에 보이는 반응을 알면 더 나은 건물',
        frame: 'are likely to … if they',
        flips: false,
        answer: { piece: '설계 과정에서 의견을 물어봤다', through: '설계 과정에서 의견을 들은 사람은 더 만족하기 쉽다', agree: true },
        lures: {
          1: { piece: '설계 연수에 여러 번 참여', through: '설계 연수를 받은 사람이 더 만족한다', agree: false },
          2: { piece: '직접 새 설계를 그릴 기회', through: '직접 설계를 그린 사람이 더 만족한다', agree: false },
          3: { piece: '설계자와 쌓은 신뢰', through: '설계자를 믿게 된 사람이 더 만족한다', agree: false },
          5: { piece: '서로 나눈 관점', through: '사용자끼리 관점을 나누면 더 만족한다', agree: false, vocab: true },
        },
      },
      roles: ['claim', 'claim', 'example', 'example', 'example', 'support', 'blank', 'support'],
      evidence: [5],
      support: [1],
      lureSpots: { 1: [0], 2: [0, 5], 3: [1], 5: [3, 5] },
      lureHow: {
        1: '설계라는 말에 연수를 붙여, 지문이 꺼낸 적 없는 교육 이야기를 만들었다',
        2: '설계안에 반응하던 사용자를, 설계를 직접 그리는 사람으로 바꿨다',
        3: '믿음이 쌓이면 만족한다는 일반 상식을 빌려 와 지문의 조건을 바꿔 끼웠다',
        5: '관점이라는 낱말만 남기고, 설계자에게 가야 할 관점을 사용자끼리 나누는 말로 바꿨다',
      },
      frame: '조건(if) — 앞의 근거를 다시 말하기',
      pairs: {
        answer: [
          { from: 'involving prospective building users', to: '쓸 사람을 끌어들인다', k: '근거' },
          { from: 'how each reacts', to: '설계안에 대한 반응을 듣는다', k: '근거' },
          { from: 'more satisfied', to: '의견을 물었다면', k: '빈칸 틀', lid: 'if they' },
        ],
        lures: {
          1: [{ from: '반응할 기회', to: '설계 연수', k: '내용', kind: '없는 말', keep: 'design' }],
          2: [{ from: '설계안에 반응', to: '설계안을 그림', k: '주체', kind: '주체 뒤집힘', keep: '설계' }],
          3: [{ from: '설계에 의견 반영', to: '설계자와 신뢰', k: '근거', kind: '상식으로 바꿈', keep: '설계자' }],
          5: [{ from: '설계자에게 가는 관점', to: '사용자끼리 나눈 관점', k: '낱말', kind: '뜻 바뀜', keep: 'perspectives' }],
        },
      },
    },
    case_line: {
      cue: 'how each reacts 로 쓰는 사람마다 설계안에 보이는 반응을 알면 건물이 나아진다니, 빈칸에는 그들의 의견을 구했다는 말이 든다',
      evidence: [5],
      quotes: ['how each reacts'],
    },
    lecture: {
      spec: 'v2.2',
      open: {
        cues: [
          cue('intro', 'head', ['여러분, 빈칸 문장에 만족이라는 말이 보이면 「사이좋으면 만족하지.」 이렇게 상식으로 채우죠?', '정말? // 아니에요. 만족의 조건은 이 지문이 이미 말해 놨어요.', '이 글은 병원 같은 큰 건물을 설계하는 사람 얘기예요.']),
          cue('intro', 'ability', ['잡을 것은 뭐다? // 누가, 언제, 무엇을 해야 더 나은 건물이 되는지.', '설계자가 혼자 그리는지, 건물을 쓸 사람이 끼어드는지 봐요.', { en: 'are likely to' }, '도 붙어 있어요. 반드시가 아니라 그럴 가능성이 높다는 말이죠.']),
        ],
        pauses: [{ after: 'c1', ask: 'pick-option', prompt: '이 빈칸의 조건은 어디서 찾아야 할까요?', options: ['사람이 만족하는 일반적인 이유', '지문이 앞에서 말한 설계의 조건'], accept: 1 }],
      },
      transform: {
        cues: [
          cue('evidence', 'sentence:1', ['먼저 여기 이 문장.', { en: 'involving prospective building users' }, '고객만이 아니라 앞으로 건물을 쓸 사람까지 끌어들이는 게 길게 보면 더 값지대요.'], 600),
          cue('evidence', 'sentence:5', [{ en: 'how each reacts' }, '의사, 간호사, 환자까지 저마다 설계안에 어떻게 반응하는지 알면 더 나은 건물이 나온대요.', '누가 반응해? // 쓰는 사람들. 언제? // 설계가 진행되는 동안.'], 700),
          cue('evidence', 'sentence:6', ['이제 빈칸 문장.', { en: 'are likely to be more satisfied' }, '만족하기 쉽다, 단정이 아니죠. 어떤 조건에서?'], 500),
          cue('evidence', 'answer', [{ en: 'consulted in the design process' }, '설계하는 동안 의견을 물었다면, 앞에서 쌓은 말을 다시 한 거예요. 정답은 사 번입니다.', BLANK], 900),
        ],
        pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '더 나은 건물이 나오는 조건을 말한 문장을 짚어 보세요', accept: [5] }],
      },
      lures: {
        1: lure(
          [
            cue('trap', 'sentence:0', ['일 번 고른 친구들, 여기 이 문장에 설계와 직업적 성공이 나오죠.', '「설계를 잘하려면 연수를 받아야지.」 이랬죠?', '근데 여러분, 지문 어디에 연수가 나와? // 안 나와요. 나오는 건 반응할 기회예요.'], 600),
            cue('eliminate', 'reject:1', ['출제자는 설계라는 말에 교육을 붙여, 지문이 꺼낸 적 없는 이야기를 만들었어요.', `${T(1)} 함정이에요. 연수를 몇 번 받았는지와 건물 만족 사이에 이어진 말 있어? // 없어요.`], 400),
          ],
          [cue('eliminate', 'reject:1', ['설계라는 말에 연수를 붙였는데, 지문은 교육을 꺼낸 적이 없어요.', `${T(1)}. 지문이 말한 건 연수야, 반응할 기회야? // 반응할 기회.`], 400)],
        ),
        2: lure(
          [
            cue('trap', 'sentence:5', ['이 번, 여기 이 문장에', { en: 'your prospective designs' }, '가 있죠. 설계안은 누가 내놔? // 설계자예요.', '「쓰는 사람이 직접 설계하면 더 만족하겠지.」 이랬지.'], 600),
            cue('eliminate', 'reject:2', ['쓰는 사람은 설계안에 반응하는 쪽인데, 이 번은 그 사람이 설계를 그리는 쪽으로 뒤집었어요.', `${T(2)} 함정이에요. 그리는 사람과 반응하는 사람, 자리가 바뀌었죠? // 바뀌었어요.`], 400),
          ],
          [cue('eliminate', 'reject:2', ['쓰는 사람은 반응하는 쪽인데, 직접 설계를 그리는 쪽으로 자리를 바꿨어요.', `${T(2)}. 설계안을 내놓는 사람은? // 설계자.`], 400)],
        ),
        3: lure(
          [
            cue('trap', 'sentence:1', ['삼 번, 「건축가랑 믿음이 쌓이면 당연히 만족하지.」 그럴듯하죠.', '여기 이 문장이 더 값지다고 한 건 뭐야? // 쓸 사람을 끌어들이는 것.', '신뢰라는 말, 지문에 한 번이라도 나와요? // 안 나와요.'], 600),
            cue('eliminate', 'reject:3', ['출제자는 사람 사이의 흔한 상식을 빌려 와 지문의 조건을 바꿔 끼웠어요.', `신뢰를 끌어온 ${T(3)} 함정이에요. 이 글이 내건 조건은 뭐다? // 설계하는 동안 쓰는 사람의 반응을 듣는 것.`], 400),
          ],
          [cue('eliminate', 'reject:3', ['믿음이 쌓이면 만족한다는 건 그럴듯한 상식일 뿐, 지문의 조건이 아니에요.', `${T(3)}. 지문이 내건 조건은? // 쓰는 사람의 반응.`], 400)],
        ),
        5: lure(
          [
            cue('trap', 'sentence:3', ['오 번, 여기 이 문장 봐 봐요.', { en: 'the perspectives of administration personnel' }, '「관점, 지문에 있던 말이네.」 이랬지.', '근데 여러분, 이 관점들은 누구에게 전해져야 해? // 설계자에게요. 사용자끼리 나누는 게 아니에요.'], 600),
            cue('eliminate', 'reject:5', ['출제자는 관점이란 낱말만 남기고, 쓰는 사람들끼리 나누는 이야기로 바꿨어요.', `${T(5)}이에요. 서로 얘기만 나누면 설계가 바뀌어? // 안 바뀌어요.`], 400),
          ],
          [cue('eliminate', 'reject:5', ['관점이란 낱말은 지문에 있지만, 그걸 사용자끼리 나눈다는 말은 없어요.', `${T(5)}. 관점은 누구에게 가야 해? // 설계자.`], 400)],
        ),
      },
    },
  }
}

// ── 2026#36 순서: 시계는 반복하는 과정 ─────────────────────────────
{
  const id = '2026#36'
  const T = (n) => trap(id, n)
  items[id] = {
    ...bind(id),
    note: {
      roles: ['given', 'given', 'A', 'A', 'A', 'B', 'B', 'C', 'C'],
      evidence: [7, 2, 5],
      lureSpots: { 1: [2], 2: [5], 3: [5, 7], 5: [4, 5] },
      lureHow: {
        1: '(A)의 Indeed 를 주어진 글에 바로 붙여, 이 말이 다질 넓은 정의(C)를 양초 이야기 뒤로 밀었다',
        2: '(B)의 another 와 like this 가 받을 양초 사례가 아직 없는 자리에 (B)를 먼저 뒀다',
        3: '또 하나의 예라고 받는 (B)를 시계의 넓은 정의(C)보다 앞에 둬, 처음 나와야 할 말의 자리를 뒤집었다',
        5: '처음엔 가려진 반복이라는 (A)의 예고와 그것을 like this 로 받는 (B)를 갈라 순서를 뒤집었다',
      },
      frame: '정의 표지 → 강조 표지 → 지시 표지',
      pairs: {
        answer: [
          { from: 'any process that repeats itself', to: '반복 과정이면 다 시계', k: '주어진 글 → (C)', link: 'cue' },
          { from: 'Indeed', to: '반복 없는 시계는 없다', k: '(C) → (A)', link: 'cue' },
          { from: 'another', to: '양초에 이은 또 하나', k: '(A) → (B)', link: 'cue' },
        ],
        lures: {
          1: [{ from: '정의를 다짐', to: '덧붙임', k: '(A) 머리', kind: '표지 방향 바뀜', keep: 'Indeed' }],
          2: [{ from: '양초 사례', to: '아직 안 나옴', k: '(B) 머리', kind: '받을 말 없음', keep: 'like this' }],
          3: [{ from: '정의 뒤의 예', to: '정의 앞의 예', k: '(B) 머리', kind: '첫 등장 뒤집힘', keep: 'another' }],
          5: [{ from: '가려진 반복 → 이렇게 보이는 시계', to: '응답이 앞섬', k: '(A) → (B)', kind: '예고와 응답 갈림', keep: 'although at first masked' }],
        },
      },
      accept_evidence: [7, 2],
    },
    case_line: {
      cue: '(B)의 another 가 (A)의 양초를 받아 매끄러워 보이는 시계를 하나 더 들고, Indeed 는 (C)의 넓은 정의를 다진다',
      evidence: [2, 5],
      quotes: ['another', 'Indeed'],
    },
    lecture: {
      spec: 'v2.2',
      open: {
        cues: [
          cue('intro', 'head', ['여러분, 순서 문제에서 「Indeed 는 강조니까 주어진 글 바로 뒤.」 이러죠?', '정말? // 아니에요. 강조하려면 강조할 말이 먼저 있어야 해요.', '이 글은 시계를 물건이 아니라 되풀이되는 과정으로 봐요.']),
          cue('intro', 'ability', ['잡을 건 뭐다? // 단락 머리가 무엇을 받는지.', '앞을 가리키는 말이 있으면, 가리킬 대상이 먼저 나와 있어야 해요.', '그 대상이 어느 단락 끝에 있는지 찾아요.']),
        ],
        pauses: [{ after: 'c1', ask: 'pick-option', prompt: '주어진 글 바로 다음에 와야 할 말은 무엇일까요?', options: ['무엇이 시계가 될 수 있는지 넓혀 정의하는 말', '반복 없는 시계는 없다고 다지는 말'], accept: 0 }],
      },
      transform: {
        cues: [
          cue('evidence', 'sentence:1', [{ en: 'a process embodied in a machine' }, '시계는 기계에 담긴 과정이고, 그 과정은 되풀이된대요.', '그럼 다음엔? // 그 과정이 무엇인지 넓혀 주는 말.'], 600),
          cue('evidence', 'sentence:7', [{ en: 'almost any process that repeats itself' }, '거의 어떤 반복 과정이든 시계가 될 수 있대요. 물시계, 수정 진동까지.'], 600),
          cue('evidence', 'sentence:2', [{ en: 'Indeed' }, '실제로 반복에 기대지 않는 시계는 떠올리기 어렵다, 정의를 다지죠.', '예외처럼 보이는 양초도, 처음엔 가려졌을 뿐 반복이래요.'], 600),
          cue('evidence', 'sentence:5', [{ en: 'another, much longer scale clock' }, '또 하나, 매끄러워 보이지만 실은 반복인 시계예요. 정답은 사 번입니다.', ORDER], 900),
        ],
        pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '(B)의 like this 가 받는 말이 든 문장을 짚어 보세요', accept: [4] }],
      },
      lures: {
        1: lure(
          [
            cue('trap', 'sentence:2', ['일 번 고른 친구들, 여기 이 단락 머리.', { en: 'Indeed' }, '「반복이라 했고, 실제로 반복 없는 시계는 없다, 딱 이어지네.」 이랬죠?', '근데 여러분, 그러면 양초 얘기 다음에 갑자기 시계란 뭐다가 나와요. 흐름 괜찮아? // 끊겨요.'], 600),
            cue('eliminate', 'reject:1', ['출제자는 Indeed 를 그냥 덧붙이는 말로 읽게 했어요. 이 말은 넓은 정의를 실제로 다지는 표지예요.', `${T(1)} 함정이에요. 다질 정의는 어디 있어? // (C)에요.`], 400),
          ],
          [cue('eliminate', 'reject:1', ['Indeed 를 주어진 글에 바로 붙였지만, 이 말이 다질 넓은 정의는 (C)에 있어요.', `${T(1)}. 다질 말이 먼저 나와야죠? // 네.`], 400)],
        ),
        2: lure(
          [
            cue('trap', 'sentence:5', ['이 번, 여기 이 단락 머리 봐요.', { en: 'also appears to be like this' }, '「긴 시계 얘기, 주어진 글 다음에 와도 되겠네.」 이랬지.', '근데 여러분, like this 가 가리키는 건 뭐야? // 처음엔 가려진 반복, 양초요.'], 600),
            cue('eliminate', 'reject:2', ['주어진 글에는 가려진 반복의 예가 아직 없는데, 이 번은 (B)를 맨 앞에 뒀어요.', `like this 가 갈 곳 없는 ${T(2)} 함정이에요. another 와 this 가 받을 말이 없으면? // 그 단락은 앞에 못 와요.`], 400),
          ],
          [cue('eliminate', 'reject:2', ['(B)의 another 와 like this 는 양초를 받는데, 맨 앞에 두면 받을 말이 없어요.', `${T(2)}. 양초는 어디 있어? // (A)에.`], 400)],
        ),
        3: lure(
          [
            cue('trap', 'sentence:7', ['삼 번, 여기 이 단락.', { en: 'A clock can be' }, '무엇이 시계가 될 수 있는지 처음 넓혀 주는 말이죠.', '「예시 먼저, 정의는 나중.」 이랬지. 근데 여러분, (B)의 예는 또 하나라고 했어요. 처음이야? // 아니에요.'], 600),
            cue('eliminate', 'reject:3', ['출제자는 처음 나와야 할 정의와, 또 하나라고 받는 예시의 자리를 뒤집었어요.', `another 를 앞세운 ${T(3)} 함정이에요. another 가 첫 예시가 될 수 있어? // 못 돼요.`], 400),
          ],
          [cue('eliminate', 'reject:3', ['또 하나라는 (B)를 정의보다 앞에 둬, 처음 나올 말의 자리를 뒤집었어요.', `${T(3)}. another 가 처음이 될 수 있어요? // 아니요.`], 400)],
        ),
        5: lure(
          [
            cue('trap', 'sentence:4', ['오 번은 거의 다 왔어요. 여기 이 문장 끝.', { en: 'although at first masked' }, '처음엔 가려져 있지만 반복이다, 이게 예고예요.', '「(C) 다음에 긴 시계, 그다음 양초.」 이랬지. 근데 여러분, like this 가 받는 건? // 바로 이 가려진 반복이에요.'], 600),
            cue('eliminate', 'reject:5', ['출제자는 예고하는 (A)와 그걸 받는 (B)를 갈라 앞뒤를 뒤집었어요.', `가려진 반복과 긴 시계를 가른 ${T(5)} 함정이에요. 받을 말이 뒤에 오면? // 응답이 허공에 떠요.`], 400),
          ],
          [cue('eliminate', 'reject:5', ['(B)는 (A)의 가려진 반복을 받는데, (B)를 먼저 둬 예고와 응답을 갈랐어요.', `${T(5)}. like this 가 받는 건? // 양초.`], 400)],
        ),
      },
    },
  }
}

// ── 2026#37 순서: 철학과 경험 연구의 협력 ────────────────────────────
{
  const id = '2026#37'
  const T = (n) => trap(id, n)
  items[id] = {
    ...bind(id),
    note: {
      roles: ['given', 'given', 'A', 'B', 'B', 'C', 'C'],
      evidence: [5, 4, 2],
      lureSpots: { 1: [2], 2: [2, 6], 3: [2, 4], 4: [2, 4] },
      lureHow: {
        1: '(A)의 This 가 받을 협력 이야기(B)가 아직 없는 주어진 글 뒤에 (A)를 붙였다',
        2: '철학이 경험에 기대지 않는다는 말이 처음 나오는 (C)를, 그 빈 곳을 보완하자는 (A) 뒤로 보냈다',
        3: '협력이 필요하다는 (B)와 그 뜻을 This means that 으로 푸는 (A) 사이에 (C)를 끼워 넣었다',
        4: '경험 자료로 보완해야 한다는 결론 (A)를 가운데 두고, 근거인 (B)로 글을 닫았다',
      },
      frame: '학제 간 역할 → 대조 표지 → 지시 표지',
      pairs: {
        answer: [
          { from: 'interdisciplinary efforts', to: '큰 그림 → 학제 간 역할', k: '주어진 글 → (C)', link: 'cue' },
          { from: 'However', to: '질문하는 철학 → 협력 필요', k: '(C) → (B)', link: 'cue' },
          { from: 'This means that', to: '협력 필요 → 경험 자료로 보완', k: '(B) → (A)', link: 'cue' },
        ],
        lures: {
          1: [{ from: '협력이 필요하다', to: '아직 안 나옴', k: '(A) 머리', kind: '받을 말 없음', keep: 'This' }],
          2: [{ from: '경험에 기대지 않음', to: '보완 뒤에 처음 나옴', k: '(C) 자리', kind: '첫 등장 뒤집힘', keep: 'non-empirical' }],
          3: [{ from: '협력 → 그 뜻', to: '사이에 (C)', k: '(B) → (A)', kind: '예고와 응답 갈림', keep: 'This means that' }],
          4: [{ from: '보완 결론으로 닫음', to: '협력 근거로 닫음', k: '글의 끝', kind: '결론 자리 바뀜', keep: 'However' }],
        },
      },
      accept_evidence: [5, 2],
    },
    case_line: {
      cue: '(A)의 This means that 이 (B)의 협력이 필요하다는 말을 받아, 철학을 경험 자료로 채워야 한다고 글을 맺는다',
      evidence: [2],
      quotes: ['This means that'],
    },
    lecture: {
      spec: 'v2.2',
      open: {
        cues: [
          cue('intro', 'head', ['여러분, 철학 지문 순서, 「칭찬 다음엔 칭찬, 비판은 맨 끝.」 이렇게 분위기로 줄 세우죠?', '정말? // 아니에요. 분위기 말고 단락 머리가 무엇을 받는지 봐요.', '이 글은 철학이 어디까지 해 주고, 어디서 도움이 필요한지 말해요.']),
          cue('intro', 'ability', ['잡을 건 뭐다? // 앞을 가리키는 This, 방향을 트는 However.', '가리키는 말은 대상보다 먼저 나올 수 없어요.', '방향을 트는 말 뒤에 무엇이 남는지도 봐요.']),
        ],
        pauses: [{ after: 'c1', ask: 'pick-option', prompt: '큰 그림을 본다는 철학의 장점을 이어 받는 말은 무엇일까요?', options: ['여러 분야를 잇는 연구에서 특히 중요하다', '확답보다 질문을 내는 경향이 있다'], accept: 0 }],
      },
      transform: {
        cues: [
          cue('evidence', 'sentence:1', [{ en: 'the bigger picture' }, '철학은 더 큰 그림을 보고, 지식 영역 사이의 관계를 짚는대요.', '그 장점이 특히 어디서 쓰여? // 여러 분야가 만나는 곳.'], 600),
          cue('evidence', 'sentence:5', [{ en: 'interdisciplinary efforts of cognitive science' }, '인지과학처럼 여러 분야를 잇는 곳에서 특히 중요하대요.', '그리고 철학은 경험에 기대지 않는 방식이라고 덧붙여요.'], 600),
          cue('evidence', 'sentence:4', [{ en: 'However' }, '철학자는 확답보다 질문을 내는 경향이 있는데, 의식을 더 온전히 알려면? // 신경과학과 긴밀히 협력해야 한대요.'], 600),
          cue('evidence', 'sentence:2', [{ en: 'This means that' }, '이 말이 받는 건 바로 그 협력. 철학을 경험 자료로 보완해야 한다고 맺어요. 정답은 오 번입니다.', ORDER], 900),
        ],
        pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '(A)의 This 가 받는 말이 든 문장을 짚어 보세요', accept: [4] }],
      },
      lures: {
        1: lure(
          [
            cue('trap', 'sentence:2', ['일 번 고른 친구들, 여기 이 단락 머리.', { en: 'This means that' }, '「철학이 큰 그림을 본다, 이건 곧, 자연스럽네.」 이랬죠?', '근데 여러분, 경험 자료로 보완하자는 결론이 큰 그림 칭찬에서 나와? // 안 나와요. 협력이 필요하다는 말에서 나와요.'], 600),
            cue('eliminate', 'reject:1', ['출제자는 This 가 받을 협력 이야기를 뒤로 보내고, (A)를 주어진 글에 붙였어요.', `This 가 허공에 뜬 ${T(1)} 함정이에요. This 가 가리킬 말이 앞에 없으면? // 그 자리에 못 와요.`], 400),
          ],
          [cue('eliminate', 'reject:1', ['(A)의 This 는 (B)의 협력 이야기를 받는데, 주어진 글 뒤엔 그 말이 없어요.', `${T(1)}. This 가 가리키는 건? // 협력이 필요하다는 말.`], 400)],
        ),
        2: lure(
          [
            cue('trap', 'sentence:6', ['이 번, 여기 이 문장.', { en: 'a non-empirical approach' }, '철학이 경험에 기대지 않는다는 말이 여기서 처음 나와요.', '「보완 얘기 뒤에 덧붙이면 되겠지.」 이랬지. 근데 여러분, 보완은 무엇이 비었는지 나온 뒤에 와야죠? // 맞아요.'], 600),
            cue('eliminate', 'reject:2', ['출제자는 경험 쪽이 비어 있다는 말이 처음 나오는 (C)를 맨 뒤로 보냈어요.', `비어 있는 쪽을 늦게 꺼낸 ${T(2)} 함정이에요. 처음 소개할 말이 결론보다 늦게 오면? // 순서가 뒤집혀요.`], 400),
          ],
          [cue('eliminate', 'reject:2', ['경험에 기대지 않는다는 말은 (C)에서 처음 나오는데, 그 (C)를 보완 뒤로 보냈어요.', `${T(2)}. 빈 곳이 먼저 나와야죠? // 네.`], 400)],
        ),
        3: lure(
          [
            cue('trap', 'sentence:4', ['삼 번, 여기 이 문장.', { en: 'close collaboration' }, '협력이 필요하다, 이게 예고예요. 그 뜻을 풀 말이 바로 뒤에 붙어야죠.', '「협력 다음에 학제 간 얘기, 이어지네.」 이랬지. 근데 여러분, 이 협력의 뜻을 푸는 단락은? // (A)예요.'], 600),
            cue('eliminate', 'reject:3', ['출제자는 예고한 (B)와 그걸 풀어 주는 (A) 사이에 (C)를 끼워 넣었어요.', `협력과 그 뜻을 가른 ${T(3)} 함정이에요. This 가 바로 앞의 협력을 못 받으면? // 응답이 떠 버려요.`], 400),
          ],
          [cue('eliminate', 'reject:3', ['협력이 필요하다는 (B)와 그 뜻을 푸는 (A) 사이에 (C)를 끼워 갈라 놓았어요.', `${T(3)}. (A)는 무엇 바로 뒤에 와야 해? // (B).`], 400)],
        ),
        4: lure(
          [
            cue('trap', 'sentence:2', ['사 번은 출제자가 끝을 건드렸어요. 여기 이 단락.', { en: 'to reach a more comprehensive understanding' }, '더 온전한 이해에 이르려면 경험 자료로 보완해야 한다, 글 전체의 결론이에요.', '「However 로 끝나면 반전 마무리네.」 이랬지. 근데 여러분, (B)가 끝에 오면 (A)의 This 는 뭘 받아? // 받을 게 없어요.'], 600),
            cue('eliminate', 'reject:4', ['출제자는 결론 단락을 가운데로 넣고, 근거인 (B)로 글을 닫았어요.', `${T(4)} 함정이에요. 이 글을 닫는 말은 어느 단락이야? // 보완을 말하는 (A).`], 400),
          ],
          [cue('eliminate', 'reject:4', ['경험 자료로 보완한다는 결론 (A)를 가운데 두고, (B)로 글을 닫았어요.', `${T(4)}. 결론 단락은? // (A).`], 400)],
        ),
      },
    },
  }
}

// ── 2026#39 넣기: 현실과 같은 점 뒤의 차이 ──────────────────────────
{
  const id = '2026#39'
  const T = (n) => trap(id, n)
  items[id] = {
    ...bind(id),
    note: {
      roles: ['given', 'claim', 'claim', 'claim', 'mechanism', 'mechanism', 'claim'],
      evidence: [3, 4],
      lureSpots: { 1: [1, 2], 2: [2, 3], 4: [4, 5], 5: [5, 6] },
      lureHow: {
        1: 'The difference 는 같은 점과 맞서는 말인데, 이 자리 앞에는 게임이 따로 있다는 소개뿐 같은 점이 없다',
        2: '현실처럼 지각엔 행동이 필요하다는 같은 점보다 차이를 먼저 둬, 비교의 앞뒤를 뒤집었다',
        4: '플레이어가 아바타의 행동까지 지각을 넓힌다는 문장이 받을 아바타의 가상 몸 이야기와 그 문장 사이를 끊었다',
        5: '지각 체계 전체가 넓혀졌다는 정리 뒤에 새 차이를 붙여, 닫힌 글을 다시 열었다',
      },
      frame: '같은 점 → 차이 표지 → 이어받기',
      pairs: {
        answer: [
          { from: 'As in the real world', to: '현실과 같은 점', k: '앞 고리', hook: 'back' },
          { from: 'Players extend their perceptual field', to: '아바타를 거쳐 넓힌 지각', k: '뒤 고리', hook: 'fwd' },
        ],
        lures: {
          1: [{ from: '같은 점 뒤의 차이', to: '같은 점 없는 차이', k: '앞 고리', kind: '맞설 말 없음', keep: 'The difference' }],
          2: [{ from: '같은 점 → 차이', to: '차이 → 같은 점', k: '앞 고리', kind: '앞뒤 뒤집힘', keep: 'The difference' }],
          4: [{ from: '아바타의 가상 몸', to: '받을 말 끊김', k: '뒤 고리', kind: '이어진 두 문장 끊음', keep: 'the avatar' }],
          5: [{ from: '정리로 닫힌 글', to: '새 차이로 다시 엶', k: '글의 끝', kind: '마무리 뒤 덧붙임', keep: 'The difference' }],
        },
      },
      accept_evidence: [4],
    },
    case_line: {
      cue: 'As in the real world 로 같은 점을 말한 뒤라야 The difference is that 이 게임만의 다른 점을 꺼낸다',
      evidence: [0, 3],
      quotes: ['As in the real world', 'The difference is that'],
    },
    lecture: {
      spec: 'v2.2',
      open: {
        cues: [
          cue('intro', 'head', ['여러분, 문장 넣기에서 「아바타 나오는 문장 옆이면 되겠다.」 낱말 겹치는 자리 찾죠?', '정말? // 아니에요. 아바타는 이 글 곳곳에 나와서 낱말로는 못 골라요.', '이 글은 게임 속 지각이 현실과 어떻게 같고 다른지 말해요.']),
          cue('intro', 'ability', ['잡을 건 뭐다? // 주어진 문장 머리의 차이라는 말.', '다르다고 하려면 같은 점이 먼저 나와 있어야 해요.', '그리고 뒤 문장이 그 다른 점을 이어받는지 봐요.']),
        ],
        pauses: [{ after: 'c1', ask: 'pick-option', prompt: '차이를 꺼내는 문장 바로 앞에는 무엇이 있어야 할까요?', options: ['게임과 현실이 같은 점', '게임 장면을 정리하는 말'], accept: 0 }],
      },
      transform: {
        cues: [
          cue('evidence', 'sentence:0', [{ en: 'The difference is that' }, '차이는 이거다, 게임 속 행동은 아바타의 가상 몸을 거쳐서만 탐색된대요. only 가 붙었죠.', '차이를 말하려면 앞에 뭐가 와야 해? // 같은 점.'], 600),
          cue('evidence', 'sentence:3', [{ en: 'As in the real world' }, '현실에서처럼 지각엔 행동이 필요하다. 바로 같은 점이죠. 앞 고리가 걸려요.'], 600),
          cue('evidence', 'sentence:4', [{ en: 'extend their perceptual field' }, '플레이어는 아바타가 할 수 있는 행동까지 지각을 넓힌대요. 가상 몸을 거친다는 말을 이어받죠.', '두 고리 다 걸려? // 걸려요. 정답은 삼 번입니다.', INSERT], 900),
        ],
        pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '주어진 문장의 차이와 짝을 이루는 같은 점을 짚어 보세요', accept: [3] }],
      },
      lures: {
        1: lure(
          [
            cue('trap', 'sentence:1', ['일 번 고른 친구들, 여기 이 문장.', { en: 'its own model of reality' }, '「현실과 떨어진 게임 세계, 차이 얘기네. 바로 뒤에 넣자.」 이랬죠?', '근데 여러분, 차이는 같은 점과 맞서는 말이에요. 여기 앞에 같은 점 있어? // 없어요. 게임 소개뿐이에요.'], 600),
            cue('eliminate', 'reject:1', ['출제자는 다른 점을 꺼내는 말을, 같은 점이 아직 없는 자리에 놓게 했어요.', `${T(1)} 함정이에요. 차이를 말하려면 무엇이 먼저야? // 같은 점.`], 400),
          ],
          [cue('eliminate', 'reject:1', ['차이를 꺼내는 말은 같은 점 뒤에 와야 하는데, 이 자리 앞엔 같은 점이 없어요.', `${T(1)}. 같은 점은 어디서 나와? // 현실처럼이라는 문장.`], 400)],
        ),
        2: lure(
          [
            cue('trap', 'sentence:3', ['이 번, 이 자리에 넣으면 바로 뒤에', { en: 'As in the real world' }, '가 와요.', '「아바타 몸 얘기 다음에 차이, 그럴듯하네.」 이랬지.', '근데 여러분, 차이를 먼저 말하고 같은 점을 나중에 말해? // 순서가 거꾸로예요.'], 600),
            cue('eliminate', 'reject:2', ['출제자는 같은 점과 다른 점의 앞뒤를 바꿔 놓았어요.', `${T(2)} 함정이에요. 무엇이 먼저 와야 해? // 지각엔 행동이 필요하다는 같은 점.`], 400),
          ],
          [cue('eliminate', 'reject:2', ['다른 점을 같은 점보다 앞에 둬, 비교의 앞뒤를 뒤집었어요.', `${T(2)}. 같은 점은 어느 쪽에 와야 해? // 앞.`], 400)],
        ),
        4: lure(
          [
            cue('trap', 'sentence:4', ['사 번, 여기 이 문장 봐 봐요.', { en: 'the available actions of the avatar' }, '플레이어가 아바타의 행동까지 지각을 넓힌다, 가상 몸을 거친다는 말을 받는 문장이에요.', '「피드백 고리 앞이면 차이 넣기 좋네.」 이랬지. 근데 여러분, 이 문장은 무엇을 받아야 해? // 아바타를 거친다는 말.'], 600),
            cue('eliminate', 'reject:4', ['출제자는 주어진 문장과 그걸 받는 문장 사이를 끊어 놓았어요.', `가상 몸과 넓힌 지각을 가른 ${T(4)} 함정이에요. 넓힌다는 말이 받을 앞말이 멀어지면? // 고리가 끊겨요.`], 400),
          ],
          [cue('eliminate', 'reject:4', ['플레이어가 넓히는 지각은 아바타를 거친다는 말을 받는데, 그 사이를 갈랐어요.', `${T(4)}. 이 문장이 받는 말은? // 아바타의 가상 몸.`], 400)],
        ),
        5: lure(
          [
            cue('trap', 'sentence:6', ['오 번, 여기 이 문장.', { en: 'The entire perceptual system' }, '지각 체계 전체가 게임 속으로 넓혀졌다, 글을 닫는 정리예요.', '「차이는 마지막에 덧붙이는 말이지.」 이랬지. 근데 여러분, 정리 뒤에 새 차이를 꺼내면? // 글이 다시 열려요.'], 600),
            cue('eliminate', 'reject:5', ['출제자는 글을 닫는 정리 뒤에 새 논점을 다시 붙이게 했어요.', `정리 뒤에 차이를 붙인 ${T(5)} 함정이에요. 차이는 어디서 꺼내야 해? // 같은 점 바로 뒤.`], 400),
          ],
          [cue('eliminate', 'reject:5', ['지각 체계 전체가 넓혀졌다는 정리 뒤에 새 차이를 붙이면 글이 다시 열려요.', `${T(5)}. 차이가 붙을 자리는? // 같은 점 뒤.`], 400)],
        ),
      },
    },
  }
}

// ── 합치기: 다른 조의 문항은 그대로 둔다(쓰기 직전에 다시 읽는다) ─────────
const file = JSON.parse(fs.readFileSync(FILE, 'utf8'))
for (const [id, it] of Object.entries(items)) file.items[id] = it
fs.writeFileSync(FILE, JSON.stringify(file, null, 2) + '\n')
console.log('합침', Object.keys(items).join(', '))
