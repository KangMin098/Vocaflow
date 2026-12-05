// scripts/csat/bundle-drain/2026/crew-a/gen.cjs
// 지시 10 P2 작성조 A — 2026 수능 남은 문항(25 · 26 · 27 · 29 · 30 · 31) 중 쓸 수 있는 문항의 item-v1 작성본.
// 원천: input.json(case-line-export, 읽기 전용). 출력: items.out.json. 적재: merge.cjs.
// 25 · 26 · 27 · 29 · 30 은 최신 분석에 오답 함정 이름이 비어 있어 제외(../excluded.json).
const fs = require('fs')
const path = require('path')

const DIR = __dirname
const src = JSON.parse(fs.readFileSync(path.join(DIR, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))

const en = (t) => ({ en: t })
const cue = (r, t, s, p = 500) => ({ r, t, p, s })
const frag = (...cues) => ({ cues })
const TAKE = '빈칸은 지문에 이미 있는 말을 다시 말한 자리. 넣어 읽어 그 말과 같은 뜻인지 본다.'

const items = {}

// ── 2026#31 R-BLANK ─────────────────────────────────────────────
items['2026#31'] = {
  type_id: 'R-BLANK',
  note: {
    gate: {
      stack: '양쪽 시장의 수요 · 공급을 아는 것 = 회사의 장사',
      frame: 'key to their',
      flips: false,
      note: '틀은 뒤집지 않는다 — 비밀로 지킬 만한 열쇠가 무엇인지가 빈칸',
      answer: { piece: '수익성', through: '정보는 돈을 버는 열쇠라 비밀로 했다', agree: true },
      lures: {
        2: { piece: '통합', through: '정보는 하나로 합치는 열쇠라 비밀로 했다', agree: false, vocab: true },
        3: { piece: '혁신', through: '정보는 새 방법의 열쇠라 비밀로 했다', agree: false },
        4: { piece: '평판', through: '정보는 이름을 알리는 열쇠라 비밀로 했다', agree: false, vocab: true },
        5: { piece: '도덕성', through: '정보는 도덕의 열쇠라 비밀로 했다', agree: false, vocab: true },
      },
    },
    roles: ['claim', 'blank', 'support', 'support', 'support', 'support', 'claim'],
    evidence: [0],
    support: [6],
    lureSpots: { 2: [5], 3: [2], 4: [1], 5: [1] },
    lureHow: {
      2: 'within a single firm 이 「하나로 합친다」로 읽히게 두고, 위험 관리 방식 이야기를 정보가 무엇의 열쇠인지로 옮겼다',
      3: 'futures markets 가 새 제도처럼 보이게 두고, 회사가 그 시장에서 이득을 봤다는 말을 회사가 새로 만들었다로 바꿨다',
      4: 'trust 와 loyalty 를 빈칸 문장 안에 두어, 비밀 유지가 기댄 바탕을 정보가 여는 목적으로 바꿨다',
      5: 'trust 와 loyalty 를 도덕의 낱말로 읽게 해, 지문에 없는 도덕 이야기로 넘어가게 했다',
    },
    pairs: {
      answer: [
        { from: 'made it their business', to: '수익성', k: '근거' },
        { from: 'in relative secrecy', to: '남과 나눌 수 없는 이득', k: '빈칸 틀', lid: 'key to their' },
        { from: 'easily cover the risks', to: '손실을 덮는 정보', k: '뒷받침' },
      ],
      lures: {
        2: [{ from: '위험을 한 회사 안에서 관리', to: '정보는 통합의 열쇠', k: '대상', kind: '대상 바뀜', keep: 'single firm' }],
        3: [{ from: '새 시장에서 이득을 봤다', to: '정보는 혁신의 열쇠', k: '주체', kind: '주체 바뀜', keep: 'futures markets' }],
        4: [{ from: '비밀 유지가 신뢰에 기댄다', to: '정보는 평판의 열쇠', k: '관계', kind: '관계 뒤집힘', keep: 'trust' }],
        5: [{ from: '사업 논리만 다룬다', to: '정보는 도덕의 열쇠', k: '범위', kind: '범위 밖', keep: 'loyalty' }],
      },
    },
  },
  case_line: {
    cue: '양쪽 시장을 아는 일을 made it their business 라 했으니, 몰래 지킨 그 정보는 돈을 버는 열쇠다',
    evidence: [0],
    quotes: ['made it their business'],
  },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', [
          '여러분, 빈칸에 「지문에 나온 낱말 고르면 끝.」 이렇게 생각하죠?',
          '그럴까? // 아니에요. 이 글엔 그럴듯한 낱말이 빈칸 바로 옆에 깔려 있어요.',
          '곡물 무역 회사 이야기예요.',
        ]),
        cue('intro', 'ability', [
          '정확하게 얘기합시다. 빈칸 문장은 이유를 말해요, 왜 비밀로 했냐.',
          '그럼 볼 건 뭐다? // 비밀로 지킬 만큼 값진 게 뭔지.',
          '빈칸 앞뒤만 보지 말고, 회사가 무엇을 업으로 삼았는지 찾아요.',
        ]),
      ],
      pauses: [
        {
          after: 'c1',
          ask: 'pick-option',
          prompt: '이 빈칸을 풀 때 먼저 찾아야 하는 것은 무엇일까요?',
          options: ['빈칸 문장 안에 나온 낱말', '회사가 정보를 비밀로 지킨 이유'],
          accept: 1,
        },
      ],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:1', [
          '여기 이 문장이 빈칸 문장.',
          en('the key to their'),
          '뒤가 비었어요. 그리고 바로 이어서 뭐래? // 그래서 비밀로 일했다.',
          '비밀로 지킨다는 건, 남이 알면 잃는 게 있다는 뜻이죠.',
        ], 600),
        cue('evidence', 'sentence:0', [
          '그 정보가 뭔지는 여기 첫 문장.',
          en('made it their business'),
          '양쪽 시장의 수요와 공급을 아는 걸 장사로 삼았대요.',
          '장사로 삼았다. // 장사로 삼았다. 이게 핵심이에요.',
        ], 700),
        cue('evidence', 'sentence:6', [
          '끝 문장도 같은 쪽으로 받쳐요. 정보 덕에 위험을 쉽게 덮었대.',
          '덮으면 뭐가 지켜져? // 돈. 손실을 안 보니까.',
        ], 600),
        cue('evidence', 'answer', [
          en('profitability'),
          '는 수익성. 남이 알면 사라지는 이득, 그래서 비밀.',
          '장사로 삼은 정보, 돈을 버는 열쇠. 정답은 일 번입니다.',
          TAKE,
        ], 900),
      ],
      pauses: [
        {
          after: 'c1',
          ask: 'pick-sentence',
          prompt: '회사가 정보를 무엇으로 삼았는지 말하는 문장을 짚어 보세요',
          accept: [0],
        },
      ],
    },
    lures: {
      2: {
        long: frag(
          cue('trap', 'sentence:5', [
            '이 번 고른 친구들, 왜 그랬는지 알아요. 여기 이 문장.',
            en('within a single firm'),
            '「한 회사로 합쳤네, 통합!」 이랬죠?',
            '근데 이 문장이 말하는 게 뭐야? // 위험을 어디서 관리하느냐예요.',
            '정보가 통합의 열쇠라서 비밀로 했다? // 그런 말은 없어요.',
          ], 600),
          cue('eliminate', 'reject:2', [
            '출제자가 뭘 했어? // 위험 관리 방식 이야기를 빈칸 자리로 옮겼어요.',
            '어휘 함정이에요. 낱말이 닮아서 끌린 거죠.',
            '합치는 게 비밀일 이유가 돼? // 안 돼요. 남이 알아도 잃는 게 없으니까.',
          ], 400),
        ),
        short: frag(
          cue('eliminate', 'reject:2', [
            '한 회사 안에서 위험을 관리한다는 말을 통합으로 읽게 한 어휘 함정.',
            '합치는 게 비밀일 이유야? // 아니죠.',
          ], 400),
        ),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:2', [
            '삼 번 고른 친구들, 여기 이 문장 보고 골랐죠.',
            en('commodities futures markets'),
            '「새 시장이 생겼네, 혁신이다.」 그렇게 들리죠.',
            '근데 회사가 그 시장을 만들었대? // 아니요.',
            en('benefit from the rise'),
            ', 생겨난 시장에서 이득을 봤다, 거기까지예요.',
          ], 600),
          cue('eliminate', 'reject:3', [
            '출제자가 뭘 했어? // 남이 만든 시장을 회사가 만든 것처럼 읽게 했어요.',
            '새 시장이면 혁신이겠지, 그 지문 밖 상식이 끼어든 거예요.',
            '지문의 정보는 뭐였어? // 수요와 공급 현황. 새 방법이 아니에요.',
          ], 400),
        ),
        short: frag(
          cue('eliminate', 'reject:3', [
            '회사는 새 시장에서 이득을 봤을 뿐, 만든 게 아니에요.',
            '혁신은 지문 밖 상식이 채운 말. 지문의 정보는 뭐였죠? // 수요와 공급 현황.',
          ], 400),
        ),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:1', [
            '사 번 고른 친구들, 빈칸 문장 바로 안에서 낚였어요.',
            en('trust, and loyalty'),
            '「신뢰, 충성, 그럼 평판이지.」 이랬지?',
            '근데 그 말이 어디 붙어 있어? // built on, 비밀 유지가 무엇에 기대 세워졌는지.',
            '정보가 여는 목적이 아니라, 비밀을 받친 바탕이에요.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '출제자가 뭘 했어? // 바탕을 목적 자리로 끌어올렸어요.',
            '부분 사실 함정이에요. 신뢰는 지문에 있지만, 정보의 열쇠는 아니죠.',
            '평판은 알려져야 생겨요. 비밀이랑 방향이 맞아? // 거꾸로예요.',
          ], 400),
        ),
        short: frag(
          cue('eliminate', 'reject:4', [
            '신뢰와 충성은 비밀 유지가 기댄 바탕, 정보가 여는 목적이 아니에요.',
            '평판은 알려져야 생기는데 비밀이랑 맞아? // 거꾸로, 부분 사실.',
          ], 400),
        ),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:1', [
            '오 번 고른 친구들, 여기 이 문장의 낱말이 착하게 들렸죠.',
            en('trust, and loyalty'),
            '「믿음, 의리, 도덕적인 회사네.」 그렇게 넘어간 거예요.',
            '근데 이 글이 도덕을 말해? // 한 번도 안 해요.',
            '정보 독점, 위험 관리, 그게 다예요.',
          ], 600),
          cue('eliminate', 'reject:5', [
            '출제자가 뭘 했어? // 착한 낱말 두 개로 글 밖의 도덕 이야기를 열었어요.',
            '무관 함정이에요. 지문이 다루지 않는 주제죠.',
            '몰래 이득을 지키는 게 도덕의 열쇠야? // 오히려 이익 보호예요.',
          ], 400),
        ),
        short: frag(
          cue('eliminate', 'reject:5', [
            '지문은 정보와 위험 관리라는 사업 이야기만 해요.',
            '도덕은 어디 나와? // 안 나와요, 무관.',
          ], 400),
        ),
      },
    },
  },
}

const out = { items: {} }
for (const [id, it] of Object.entries(items)) {
  const b = bind[id].bind
  out.items[id] = { type_id: it.type_id, analysis_version: b.version, passage_sha: b.passage_sha, ...it }
  delete out.items[id].type_id
  out.items[id] = { type_id: it.type_id, ...out.items[id] }
}
fs.writeFileSync(path.join(DIR, 'items.out.json'), JSON.stringify(out, null, 2) + '\n')
console.log(Object.keys(out.items).join(' '))
