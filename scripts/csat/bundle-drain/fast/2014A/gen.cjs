// scripts/csat/bundle-drain/fast/2014A/gen.cjs — 2014 수능 A형 29 (분석본 함정 이름 없음 → noStamp)
// 발문이 「일치하는 것」이라 정답이 맞는 진술, 오답 넷은 한 성분이 어긋난 진술이다. 값은 input.json 에서만 옮긴다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = '2014A'
const items = {}

items['2014A#29'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '조건', choice: '①', text: 'for an additional fee — 추가 비용 있음', off: true },
        { k: '때', choice: '②', text: '평일 9–6 · 주말 9–5 — 주말이 짧다', off: true },
        { k: '때', choice: '③', text: 'the first Monday of every month — 매달 첫 월요일', off: true },
        { k: '숫자', choice: '④', text: 'Children under 12: Free', off: true },
        { k: '조건', choice: '⑤', text: 'A parking discount is available' },
      ],
      content: '선지 내용 — 방문객은 주차 할인을 받을 수 있다. 도장 받는 절차는 조건일 뿐이다',
      pick: '일치하는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [5],
    support: [6],
    lureSpots: { 1: [2], 2: [3, 4], 3: [4], 4: [5] },
    lureHow: {
      1: '접시 · 컵 만들기는 for an additional fee, 추가 비용이 있어 비용 없이라는 말과 어긋난다',
      2: '마감이 평일 6시 · 주말 5시라 차이 1시간은 맞지만 주말이 더 짧아 방향이 어긋난다',
      3: '휴관은 매달 첫째 월요일뿐이라 매주 월요일이라는 주기가 어긋난다',
      4: '12세 미만은 무료이고 5달러는 일반 입장료라 금액이 붙는 대상이 어긋난다',
    },
    frame: '세 성분이 다 맞는 진술',
    cue: 'Parking 줄은 방문객 · 주차 할인 · is available 세 성분이 선지와 같다',
    pairs: {
      answer: [
        { from: 'museum visitors', to: '방문객', k: '대상' },
        { from: 'A parking discount', to: '주차 요금 할인', k: '대상' },
        { from: 'is available', to: '받을 수 있다', k: '가능' },
      ],
      lures: {
        1: [{ from: 'for an additional fee', to: '추가 비용 없이', k: '조건', kind: '조건 뒤집기', keep: '접시나 컵 만들기' }],
        2: [{ from: 'Weekends: 9:00 a.m.', to: '주말이 1시간 더 길다', k: '때', kind: '방향 뒤집기', keep: '1시간 차이' }],
        3: [{ from: 'the first Monday of every month', to: '매주 월요일', k: '때', kind: '주기 바꾸기', keep: '월요일 휴관' }],
        4: [{ from: 'Children under 12: Free', to: '어린이 5달러', k: '숫자', kind: '대상 바꾸기', keep: '12세 미만' }],
      },
    },
  },
  case_line: { cue: '주차 항목이 방문객에게 parking discount 가 열려 있다고 적고, 도장은 그 할인을 받는 절차일 뿐이다', evidence: [5], quotes: ['parking discount'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「일치하는 것을 고르는 문제네.」 이번엔 하나만 맞고 넷이 틀려요. // 틀린 넷을 지워 가요.', '여러분, 이 안내문은 박물관 소개, 관람 시간, 그리고 그 아래 몇 개 항목으로 나뉘어요.']),
        cue('intro', 'ability', ['선지를 읽으면 항목 이름표를 붙이고, 비용, 요일, 금액, 대상을 하나씩 대요.', '별표나 각주처럼 작은 글씨 줄이 조건을 바꿔요. 끝까지 읽어요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '안내문의 별표 각주는 어떻게 다뤄요?', options: ['조건으로 보고 끝까지 읽기', '덧붙인 말이라 건너뛰기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:5', ['요금 항목 뒤 주차 줄을 봐요. 박물관 방문객에게 무엇이 있대요? //', en('A parking discount is available'), '주차 할인이 있어요.'], 700),
        cue('evidence', 'sentence:6', ['그다음 줄은 할인 받는 법이에요. 안내 데스크에서 주차권에 도장을 받아야 해요.', '이건 할인을 막는 말이 아니라 받는 절차예요. 할인을 받을 수 있다는 말은 그대로 서요.'], 700),
        cue('evidence', 'answer', ['방문객, 주차 할인, 받을 수 있다. 세 칸이 다 맞는 선지는 이것뿐이에요.', '나머지 넷은 비용, 방향, 주기, 대상 가운데 한 칸씩 어긋났어요.', line(E, '2014A#29')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '주차 이야기가 있는 곳을 짚어 보세요', accept: [5] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', ['「접시 만들기 체험이 있다고 했으니 맞겠지.」', '일 번 고른 친구들, 이랬죠. 체험이 있다는 데서 멈췄어요.', '그 문장 끝을 봐요.', en('for an additional fee'), '돈을 더 내야 해요. 요금표에도 체험 10달러가 있어요.'], 600),
          cue('eliminate', 'reject:1', ['추가 비용 없이라는 말이 비용 조건을 뒤집었어요.', '체험 선지는 할 수 있는지와 돈이 드는지 두 칸을 따로 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['체험은 따로 10달러를 내요.', '할 수 있는지와 비용을 따로 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:4', ['「한 시간 차이가 나는 건 맞잖아요.」', '이 번 고른 친구들, 이랬죠. 숫자 차이만 맞춰 봤어요.', '평일은 오후 6시, 주말은 오후 5시에 닫아요. 여는 시간은 같아요.'], 600),
          cue('eliminate', 'reject:2', ['주말이 한 시간 짧아요. 길다는 말은 방향이 반대예요.', '시간 차이 선지는 몇 시간인지와 어느 쪽이 긴지를 둘 다 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['주말이 한 시간 더 짧아요.', '차이와 방향을 둘 다 봐요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:4', ['「월요일에 쉰다고 했으니 맞는 거 아닌가?」', '삼 번 고른 친구들, 이랬죠. 월요일이라는 낱말만 짝지었어요.', '별표 각주를 봐요.', en('the first Monday of every month'), '매달 첫 월요일뿐이에요.'], 600),
          cue('eliminate', 'reject:3', ['매주가 아니라 한 달에 한 번이에요. 쉬는 주기가 바뀌었어요.', '요일 선지는 매주인지, 몇째 주인지까지 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['휴관은 매달 첫 월요일만이에요.', '요일은 주기까지 대요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:5', ['「어린이 줄 근처에 5달러가 있었어요.」', '사 번 고른 친구들, 이랬죠. 금액이 위아래로 붙어 있었어요.', '요금표를 줄째로 읽어요. 일반 입장 5달러, 12세 미만 무료.'], 600),
          cue('eliminate', 'reject:4', ['5달러는 윗줄 일반 입장에 붙은 금액이에요. 어린이는 무료예요.', '요금표는 이름과 금액을 같은 줄에서만 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['12세 미만은 무료, 5달러는 일반 입장이에요.', '요금은 같은 줄에서 짝지어요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
