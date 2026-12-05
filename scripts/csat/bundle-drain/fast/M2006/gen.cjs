// scripts/csat/bundle-drain/fast/M2006/gen.cjs — 2020학년도 6월 모평 26 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = 'M2006'
const items = {}

items['M2006#26'] = {
  type_id: 'R-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '장소', choice: '①', text: 'Along the coast of British Columbia' },
        { k: '대상', choice: '②', text: 'about the size of Ireland or Nova Scotia — 둘 중 하나 크기', off: true },
        { k: '대상', choice: '③', text: 'the Kermode bear 가 산다' },
        { k: '주체', choice: '④', text: 'Salmon — a vital role' },
        { k: '대상', choice: '⑤', text: 'home to the Western Red Cedar' },
      ],
      content: '선지 내용 — 두 지역을 합친 크기라 했지만, 지문은 or 로 둘 중 하나의 크기다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [1],
    lureSpots: { 1: [0, 1], 3: [3], 4: [6], 5: [7] },
    lureHow: {
      1: 'British Columbia 해안을 따라 놓인 땅을 다음 문장이 이 숲으로 받아 맞는 진술이다',
      3: '이 지역에 사는 특별한 동물 하나로 Kermode 곰을 들어 맞는 진술이다',
      4: '연어가 이 지역 생태계에서 vital, 중요한 역할을 한다는 말이 그대로라 맞는 진술이다',
      5: '이 숲이 Western Red Cedar 의 터전이라는 말이 home to 그대로라 맞는 진술이다',
    },
    frame: '접속사 하나가 바뀐 진술',
    cue: 'Ireland or Nova Scotia — or 는 둘 중 어느 하나의 크기',
    pairs: {
      answer: [
        { from: 'about the size of', to: '크기 비교 — 같음', k: '대상' },
        { from: 'Ireland or Nova Scotia', to: '합친 크기 — or 가 and 로 바뀜', k: '접속' },
      ],
      lures: {
        1: [{ from: 'Along the coast of British Columbia', to: '해안가를 따라', k: '장소', kind: '참 진술', keep: 'British Columbia' }],
        3: [{ from: 'the Kermode bear', to: 'Kermode 곰', k: '대상', kind: '참 진술', keep: '사는 동물' }],
        4: [{ from: 'play a vital role', to: '중요한 역할', k: '주체', kind: '참 진술', keep: '연어' }],
        5: [{ from: 'home to the Western Red Cedar', to: '서식지', k: '대상', kind: '참 진술', keep: 'Western Red Cedar' }],
      },
    },
  },
  case_line: { cue: '넓이를 견준 말이 Ireland 와 Nova Scotia 를 or 로 이어, 둘 중 하나만 한 크기지 둘을 더한 크기가 아니다', evidence: [1], quotes: ['or'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「숲 소개 글이라 동물 이름만 잘 대면 되겠지.」 이랬죠? // 크기를 견주는 말도 성분이에요.', '여러분, 이 글은 한 숲의 위치, 넓이, 사는 동물, 물고기, 나무를 차례로 말해요.']),
        cue('intro', 'ability', ['선지 하나를 읽으면 그 이야기가 있는 문장으로 가서 대상과 정도를 대요.', '두 이름이 이어져 있으면 and 인지 or 인지까지 봐요. 그 작은 말이 뜻을 바꿔요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '두 이름이 이어진 말에서 확인할 것은?', options: ['and 인지 or 인지', '이름의 철자'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:1', ['넓이 문장으로 가요. 숲이 640만 헥타르래요. 그게 무엇만 하대요? //', en('about the size of Ireland'), '그리고 바로 뒤에 or 가 와요. 두 이름을 or 로 이었어요.'], 700),
        cue('evidence', 'sentence:1', ['or 는 둘 중 하나예요. Ireland 만 하거나, Nova Scotia 만 하다는 뜻이죠.', '선지는 두 곳을 합친 크기래요. or 가 and 로 바뀌었어요.'], 700),
        cue('evidence', 'answer', ['지명 둘이 그대로 나와서 낱말만 짝지으면 맞아 보여요. 넓이 숫자에 신경 쓰느라 or 를 놓치기도 쉬워요.', '위치, 곰, 연어, 삼나무를 말한 넷은 문장마다 그대로 옮겨졌어요.', line(E, 'M2006#26')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '숲의 넓이가 적힌 문장을 짚어 보세요', accept: [1] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', ['「첫 문장엔 숲 이름이 없는데 위치가 맞나?」', '일 번 고른 친구들, 이랬죠.', '첫머리는 해안을 따라 놓인 땅이라고만 해요. 다음 문장이 그 땅을 이 숲이라고 받아요.'], 600),
          cue('eliminate', 'reject:1', ['두 문장을 이으면 British Columbia 해안을 따라 있는 숲이에요.', '이름이 늦게 나오면 앞 문장의 this, it 이 무엇을 받는지 이어 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['해안을 따라 놓인 땅이 곧 이 숲이에요.', 'this 가 받는 말을 이어요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「곰이 드물다고 했으니 지금은 없는 거 아닌가?」', '삼 번 고른 친구들, 이랬죠. 희귀하다를 없다로 읽었어요.', '곰 문장을 봐요. 이 지역에 사는 특별한 동물 하나가 Kermode 곰이래요.'], 600),
          cue('eliminate', 'reject:3', ['드물어도 살고 있어요. 선지와 같아요.', '드물다와 없다는 달라요. 지문 술어 그대로만 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['Kermode 곰이 이 지역에 살아요.', '드물다는 없다가 아니에요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:6', ['「중요한 역할을 하는 게 연어였나, 사람이었나?」', '사 번 고른 친구들, 이랬죠. 문장에 사람도 나와서요.', '주어 They 는 앞 문장의 연어예요.', en('play a vital role'), '연어가 중요한 역할을 해요.'], 600),
          cue('eliminate', 'reject:4', ['사람은 연어를 먹는 쪽으로 나와요. 선지와 주어가 같아요.', '대명사 주어는 앞 문장의 명사로 바꿔 놓고 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['They 는 연어, 생태계에서 중요한 역할을 해요.', '대명사는 명사로 바꿔요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:7', ['「서식지라는 말은 동물한테만 쓰는 거 아닌가요?」', '오 번 고른 친구들, 이랬죠. 나무에 서식지라는 말이 어색했어요.', '나무 문장을 봐요.', en('home to the Western Red Cedar'), 'home to 가 터전이에요.'], 600),
          cue('eliminate', 'reject:5', ['이 숲에 그 나무가 자란다는 말이니 선지와 같아요.', 'home to 가 나오면 그곳에 무엇이 사는지로 옮겨 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['home to, 그 나무가 이 숲에서 자라요.', 'home to 는 터전으로 읽어요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
