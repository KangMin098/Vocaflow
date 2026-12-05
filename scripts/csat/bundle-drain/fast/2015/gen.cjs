// scripts/csat/bundle-drain/fast/2015/gen.cjs — 2015 수능 27 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = '2015'
const items = {}

items['2015#27'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: 'FREE program for local teens' },
        { k: '조건', choice: '②', text: 'fewer than 20 applicants — 취소' },
        { k: '장소', choice: '③', text: 'All classes — Simpson Building' },
        { k: '방식', choice: '④', text: 'must be sent by email — 이메일 제출', off: true },
        { k: '방식', choice: '⑤', text: 'visit our website or send an email' },
      ],
      content: '선지 내용 — 신청서를 찾아가 내야 한다고 했지만, 안내문은 이메일로 보내라고 한다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [4],
    lureSpots: { 1: [1], 2: [2], 3: [3], 5: [6] },
    lureHow: {
      1: '지역 십 대를 위한 무료 프로그램이라는 말이 대상과 요금 모두 그대로라 맞는 진술이다',
      2: '신청자가 20명보다 적은 수업은 취소된다는 줄이 그대로라 맞는 진술이다',
      3: '모든 수업이 Simpson Building 에서 열린다는 줄이 All 까지 그대로라 맞는 진술이다',
      5: '더 알고 싶으면 웹사이트를 보거나 이메일을 보내라고 해 맞는 진술이다',
    },
    frame: '제출 수단이 바뀐 진술',
    cue: '신청 방법 줄은 신청서를 이메일로 보내라고 정한다 — 방문 제출 줄은 없다',
    pairs: {
      answer: [
        { from: 'Registration forms must be sent', to: '등록 신청서를 제출해야 — 같음', k: '대상' },
        { from: 'by email', to: '직접 방문하여 — 수단이 다름', k: '방식' },
      ],
      lures: {
        1: [{ from: 'FREE program for local teens', to: '지역 십 대 무료', k: '대상', kind: '참 진술', keep: 'FREE' }],
        2: [{ from: 'fewer than 20 applicants', to: '20명 미만 취소', k: '조건', kind: '참 진술', keep: '취소' }],
        3: [{ from: 'All classes will take place', to: '모든 수업', k: '장소', kind: '참 진술', keep: 'Simpson Building' }],
        5: [{ from: 'visit our website or send', to: '웹사이트나 이메일', k: '방식', kind: '참 진술', keep: '추가 정보' }],
      },
    },
  },
  case_line: { cue: '신청 방법 줄이 신청서를 by email 로 보내라고 못 박아, 찾아가 내야 한다는 말과 수단이 다르다', evidence: [4], quotes: ['by email'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「센터에서 하는 프로그램이니 신청도 센터에서 하겠지.」 이랬죠? // 장소와 신청 방법은 다른 줄이에요.', '여러분, 이 안내문은 수업, 시간과 장소, 신청 방법 세 항목이 핵심이에요.']),
        cue('intro', 'ability', ['선지를 읽으면 항목 이름표를 붙이고, 그 항목 줄에서 대상, 조건, 방법을 하나씩 대요.', '해야 한다는 선지는 지문의 must 줄을 찾아 무엇을 어떻게 해야 하는지 끝까지 봐요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '해야 한다는 선지에서 찾을 줄은?', options: ['must 가 있는 줄', '프로그램 소개 줄'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:4', ['신청 방법 항목을 봐요. must 가 있어요. 신청서를 어떻게 내야 해요? //', en('must be sent by email'), '이메일로 보내야 해요. 11월 28일 저녁 6시까지요.'], 700),
        cue('evidence', 'sentence:4', ['선지는 직접 찾아가서 내야 한대요. 해야 한다는 의무는 같고 수단만 바뀌었어요.', '찾아가서 내도 된다는 줄은 안내문 어디에도 없어요.'], 700),
        cue('evidence', 'answer', ['수업이 센터 건물에서 열린다는 줄이 신청 장소처럼 읽혀서 헷갈려요.', '신청서는 웹사이트에서 내려받고, 내는 건 이메일이에요. 어디에도 방문은 없어요.', line(E, '2015#27')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '신청서 내는 법이 적힌 곳을 짚어 보세요', accept: [4] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「무료라는 말이 대문자라 오히려 수상했어요.」', '일 번 고른 친구들, 이랬죠.', '센터 소개 줄을 봐요.', en('our FREE program for local teens'), '지역 십 대를 위한 무료 프로그램이에요.'], 600),
          cue('eliminate', 'reject:1', ['대상도 요금도 선지와 같아요.', '대문자는 강조일 뿐이에요. 뜻이 같은지만 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['동네 십 대 대상, 요금 없음. 맞아요.', 'FREE 는 뜻만 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「20명 미만이면 취소, 20명 이하였나?」', '이 번 고른 친구들, 이랬죠. 미만과 이하가 흔들렸어요.', '수업 항목에서 취소 조건 줄을 봐요.', en('fewer than 20 applicants'), 'fewer than 이 미만이에요. 20명이 딱 차면 취소되지 않아요.'], 600),
          cue('eliminate', 'reject:2', ['취소된다는 결과도 같아요.', '경계 숫자는 fewer than, more than 같은 비교어와 함께 옮겨요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['fewer than 20, 20명 미만이면 취소예요.', '경계는 비교어와 함께 봐요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「수업마다 장소가 다르지 않을까?」', '삼 번 고른 친구들, 이랬죠. 미술, 음악, 태권도가 한 건물이라는 게 어색했어요.', '시간과 장소 항목을 봐요. All classes, 모든 수업이 Simpson Building 이래요.'], 600),
          cue('eliminate', 'reject:3', ['선지의 모든 수업이 All 과 짝이에요. 장소도 같아요.', '모든이 붙은 선지는 지문에도 All 이 있는지 찾아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['모든 수업이 Simpson Building 에서 열려요.', '모든은 All 과 짝지어요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:6', ['「추가 정보는 전화로 묻는 거 아니었나?」', '오 번 고른 친구들, 이랬죠. 안내문엔 보통 전화번호가 있으니까요.', '마지막 줄을 봐요. 웹사이트를 보거나 이메일을 보내래요.'], 600),
          cue('eliminate', 'reject:5', ['or 로 묶인 두 길이 선지와 같아요.', '문의 방법 선지는 or 앞뒤를 둘 다 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['웹사이트나 이메일, 마지막 줄 그대로예요.', 'or 앞뒤를 둘 다 봐요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
