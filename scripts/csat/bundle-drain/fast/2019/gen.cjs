// scripts/csat/bundle-drain/fast/2019/gen.cjs — 2019 수능 42 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = '2019'
const items = {}

items['2019#42'] = {
  type_id: 'X-VOCAB',
  note: {
    typeScene: { kind: 'vocab', clues: ['machinery running as long as possible', 'it was better to do this than'], need: '고용주가 피하려던 나쁜 쪽 — 작업이 끊김', word: 'promoted', says: '촉진된다', swap: 'disrupted' },
    roles: ['frame', 'case', 'point', 'case', 'point', 'case', 'frame', 'case', 'case', 'case', 'point'],
    evidence: [3],
    support: [1],
    lureSpots: { 1: [2], 3: [5], 4: [8], 5: [10] },
    lureHow: {
      1: '노동시간에 비노동 활동을 몰아낸 결과 여가가 일과 갈라졌으니 separated out 이 맞다 — 바르게 쓰인 낱말',
      3: '더 많은 여가를 원한 노동자와 휴일 권리를 준 법이 나란해 노동시간을 줄인 limited 가 맞다 — 바르게 쓰인 낱말',
      4: '여가의 상업화 뒤 입장료를 받는 경기가 나오니 노동자가 여가 활동에 돈을 내는 pay 가 맞다 — 바르게 쓰인 낱말',
      5: '여가 시장이 거대한 수요 · 고용 · 이윤의 원천이 된다는 말이 이어져 develop 이 맞다 — 바르게 쓰인 낱말',
    },
    frame: 'than 뒤 피하려던 쪽이 이득으로 뒤집혔다',
    pairs: {
      answer: [
        { from: 'keep their machinery running', to: '기계를 오래 돌리려는 고용주', k: '동기' },
        { from: 'better to do this than', to: 'than 뒤는 피하려던 나쁜 쪽', k: '비교' },
        { from: 'promoted', to: '작업이 끊기는(disrupted) 쪽이어야', k: '거꾸로 놓인 낱말' },
      ],
      lures: {
        1: [{ from: 'ruling out non-work activity', to: 'separated out(갈라냄)', k: '분리', kind: '그대로 맞음', keep: '여가와 일' }],
        3: [{ from: 'gave workers holiday entitlements', to: 'limited(줄임)', k: '노동시간', kind: '그대로 맞음', keep: '여가 확대' }],
        4: [{ from: 'charged for entry', to: 'pay(돈을 냄)', k: '상업화', kind: '그대로 맞음', keep: '여가 소비' }],
        5: [{ from: 'a huge source of consumer demand', to: 'develop(키움)', k: '시장 확대', kind: '그대로 맞음', keep: '여가 시장' }],
      },
    },
  },
  case_line: { cue: 'better 와 than 으로 견준 뒤쪽은 고용주가 피하려던 일인데, 제멋대로 쉬는 날이 작업을 돕는다면 피할 까닭이 없다', evidence: [3], quotes: ['better', 'than'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「밑줄 낱말 다섯 개가 다 자연스럽게 읽혀요.」 이랬죠? // 그럴 땐 누가 무엇을 원하는지부터 봐요.', '여러분, 이 글은 산업 자본주의가 일과 함께 여가를 만들었다는 이야기예요.', '공장 주인과 노동자, 두 쪽의 바람이 엇갈려요.']),
        cue('intro', 'ability', ['밑줄 낱말을 반대말로 바꿔 읽어 보고, 그 문장 주인의 바람과 어느 쪽이 맞는지 대요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '밑줄 낱말을 판단할 때 먼저 잡을 것은?', options: ['그 문장 주인의 바람', '낱말의 어려운 정도'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:1', ['공장 주인들이 뭘 원했어요? //', en('keep their machinery running'), '기계를 최대한 오래 돌리는 거예요.'], 700),
        cue('evidence', 'sentence:3', ['그래서 공장을 닫는 휴일을 따로 만들었대요. 왜요? // 그게 더 나았대요. 무엇보다요?', 'than 뒤에는 피하고 싶은 쪽이 와요. 제멋대로 쉬는 날 때문에 작업이 어떻게 되는 쪽이죠.', '그런데 밑줄은 작업이 촉진된다고 해요. 피할 이유가 없어져요.'], 700),
        cue('evidence', 'answer', ['기계를 계속 돌리고 싶은 주인에게 쉬는 날은 작업을 끊는 일이에요. disrupted 쪽이어야 비교가 서요.', line(E, '2019#42')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '공장 주인의 바람이 적힌 문장을 짚어 보세요', accept: [1] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', ['「여가를 일에서 떼어 냈다? 여가를 없앴다는 말 아닌가요?」', '일 번 고른 친구들, 이랬죠. 떼어 낸다를 없앤다로 읽었어요.', '앞을 봐요. 일하는 시간엔 쉬는 활동을 몰아냈대요.'], 600),
          cue('eliminate', 'reject:1', ['그러면 여가는 일과 다른 시간으로 갈라지죠. 뒤에서도 여가를 일과 구별된 시간이라고 받아요.', '떼어 낸 다음 그게 어디로 갔는지 뒤 문장에서 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['일하는 시간에서 여가를 갈라냈다, 뒤 문장이 받아 줘요.', '갈라낸 뒤 어디로 갔는지 봐요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:5', ['「노동시간을 제한했다고? 늘린 거 아닌가?」', '삼 번 고른 친구들, 이랬죠. 앞에서 오래 일을 시켰다는 말이 남았어요.', '이 문장은 노동자 쪽 이야기예요. 여가를 더 원했고, 노조가 싸웠대요.'], 600),
          cue('eliminate', 'reject:3', ['그 결과 만든 법이 휴일 권리도 줬어요. 노동시간을 줄인 법과 나란해요.', '같은 법이 한 일 두 가지가 and 로 묶이면 같은 편인지 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['노동자가 원한 법, 휴일 권리와 나란히 노동시간을 줄여요.', 'and 로 묶인 두 일을 대요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:8', ['「노동자가 돈을 낸다고? 받는 쪽 아닌가?」', '사 번 고른 친구들, 이랬죠. 노동자는 돈을 버는 쪽이라는 짐작이요.', '앞에서 화제를 바꿨어요. 여가의 상업화예요.'], 600),
          cue('eliminate', 'reject:4', ['뒤에선 경기장 입장료를 받을 수 있게 됐다고 해요. 노동자는 내는 쪽이 맞아요.', '돈 이야기는 화제가 일인지 여가인지부터 정해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['여가가 상품이 되니 노동자는 돈을 내요.', '화제가 일인지 여가인지 봐요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:10', ['「시장을 개발한다, 너무 평범해서 오히려 의심돼요.」', '오 번 고른 친구들, 이랬죠.', '바로 뒤를 봐요. 그 시장이 소비, 고용, 이윤의 거대한 원천이 될 거래요.'], 600),
          cue('eliminate', 'reject:5', ['새 산업이 생겨 시장을 키운다는 방향이라 develop 이 맞아요.', '평범한 낱말일수록 뒤에 붙은 결과와 같은 쪽인지만 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['시장이 거대한 원천이 되니 키운다가 맞아요.', '뒤 결과와 같은 쪽이면 둬요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
