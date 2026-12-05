// scripts/csat/bundle-drain/fast/M1809/gen.cjs — 2018학년도 9월 모평 25 · 26 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = 'M1809'
const items = {}

items['M1809#25'] = {
  type_id: 'R-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: 'a large head with sticking-out eyes' },
        { k: '대상', choice: '②', text: 'usually — light brown background' },
        { k: '숫자', choice: '③', text: '알에서 나올 때 about 38 centimeters' },
        { k: '때', choice: '④', text: 'Shortly after World War Ⅱ — 대전 직후', off: true },
        { k: '장소', choice: '⑤', text: 'in Guam — at the top of its food chain' },
      ],
      content: '선지 내용 — 대전 이전에 들어왔다고 했지만, 지문은 대전 직후다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [5],
    lureSpots: { 1: [0], 2: [2], 3: [3], 5: [6] },
    lureHow: {
      1: '머리가 크고 눈이 튀어나왔다는 생김새가 그대로라 맞는 진술이다',
      2: '몸 바탕이 대개 연한 갈색이라는 말이 usually 까지 맞는 진술이다',
      3: '알에서 나올 때 약 38센티미터라는 말이 그대로고 1~2미터는 다 자란 뒤라 맞는 진술이다',
      5: 'Guam 에서 잡아먹는 동물이 없어 먹이 사슬 맨 위에 있다는 말이 그대로라 맞는 진술이다',
    },
    frame: '때를 가리키는 말 하나가 뒤집힌 진술',
    cue: 'Shortly after World War Ⅱ — 대전 뒤에 우연히 들어왔다',
    pairs: {
      answer: [
        { from: 'accidentally brought into Guam', to: 'Guam 으로 우연히 유입 — 같음', k: '행동' },
        { from: 'Shortly after World War Ⅱ', to: '대전 이전에 — 반대', k: '때' },
      ],
      lures: {
        1: [{ from: 'large head with sticking-out eyes', to: '큰 머리와 돌출된 눈', k: '대상', kind: '참 진술', keep: '생김새' }],
        2: [{ from: 'a light brown background', to: '연한 갈색 바탕', k: '대상', kind: '참 진술', keep: 'usually' }],
        3: [{ from: 'about 38 centimeters', to: '약 38센티미터', k: '숫자', kind: '참 진술', keep: '알에서 나올 때' }],
        5: [{ from: 'at the top of its food', to: '먹이 사슬 최상위', k: '장소', kind: '참 진술', keep: 'Guam' }],
      },
    },
  },
  case_line: { cue: 'Guam 에 들어온 때를 Shortly after 로 적어 대전 뒤라고 하니, 대전 이전이라는 말과 반대다', evidence: [5], quotes: ['Shortly after'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「뱀 생김새 이야기라 다 비슷하게 들려요.」 이랬죠? // 생김새, 크기, 때를 따로 잡아요.', '여러분, 이 글은 한 뱀의 생김새, 몸 색, 길이, 그리고 한 섬에 들어온 사연을 말해요.']),
        cue('intro', 'ability', ['선지 하나를 읽으면 그 이야기가 있는 문장으로 가서 숫자와 때를 대요.', '전쟁, 사건 이름이 나오면 그 앞인지 뒤인지 전치사를 꼭 확인해요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '사건 이름 옆에서 확인할 것은?', options: ['before 인지 after 인지', '사건 이름의 철자'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:5', ['섬에 들어온 사연 문장으로 가요. 언제 들어왔어요? //', en('Shortly after World War Ⅱ'), '대전이 끝나고 얼마 안 돼서예요.'], 700),
        cue('evidence', 'sentence:5', ['어떻게 들어왔어요? // 배나 비행기에 몰래 실려, 우연히요.', '선지는 우연히 들어왔다는 건 맞게 말했어요. 그런데 때를 대전 이전이라고 했어요.'], 700),
        cue('evidence', 'answer', ['after 가 before 로 바뀐 거예요. 사건 이름이 같으니 그냥 지나치기 쉬워요.', '생김새, 몸 색, 길이, 먹이 사슬을 말한 넷은 문장마다 그대로였어요.', line(E, 'M1809#25')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '섬에 들어온 때가 적힌 문장을 짚어 보세요', accept: [5] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', ['「눈이 튀어나왔다는 말이 있었나?」', '일 번 고른 친구들, 이랬죠. 첫머리라 대충 읽었어요.', '첫 문장을 봐요.', en('a large head'), '큰 머리에 튀어나온 눈이에요.'], 600),
          cue('eliminate', 'reject:1', ['선지와 낱낱이 같아요.', '생김새 선지는 형용사 하나하나를 지문 낱말과 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['큰 머리, 튀어나온 눈. 첫 문장 그대로예요.', '형용사마다 짝지어요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「어두운 무늬가 있다고 했으니 갈색이 아닐 수도.」', '이 번 고른 친구들, 이랬죠. 무늬와 바탕을 섞었어요.', '몸 색 문장을 봐요. 바탕은 대개 연한 갈색, 그 위에 어두운 무늬예요.'], 600),
          cue('eliminate', 'reject:2', ['선지는 바탕색을 말했어요. 일반적으로도 usually 와 짝이에요.', '색 선지는 바탕인지 무늬인지 먼저 갈라요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['바탕은 대개 연한 갈색이에요.', '바탕과 무늬를 갈라요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「1에서 2미터라고 했는데 38센티미터?」', '삼 번 고른 친구들, 이랬죠. 길이가 둘이라 하나가 틀렸다고 봤어요.', '길이 문장을 봐요. 알에서 나올 때 약 38센티미터, 다 크면 1에서 2미터.'], 600),
          cue('eliminate', 'reject:3', ['선지는 알에서 나올 때를 말했으니 38 과 대야 해요. 맞아요.', '숫자가 둘이면 when 뒤 때와 함께 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['알에서 나올 때는 약 38센티미터예요.', '숫자는 when 과 짝지어요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:6', ['「뱀이 먹이 사슬 맨 위? 독수리 같은 게 잡아먹지 않나요?」', '오 번 고른 친구들, 이랬죠. 상식으로 판단했어요.', '마지막 문장을 봐요. Guam 에선 이 뱀을 잡아먹는 동물이 없대요.'], 600),
          cue('eliminate', 'reject:5', ['그래서 맨 위에 있고, 수가 크게 늘었어요. 장소도 Guam, 선지와 같아요.', '먹이 사슬 선지는 어디에서의 이야기인지 장소까지 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['Guam 에선 천적이 없어 맨 위예요.', '먹이 사슬은 장소까지 대요.'], 400)),
      },
    },
  },
}

items['M1809#26'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: 'to help local students' },
        { k: '대상', choice: '②', text: 'Clothes, bags, books, and small electronics' },
        { k: '대상', choice: '③', text: '품목 목록에 현금 없음 · gently-used items', off: true },
        { k: '방식', choice: '④', text: 'Put all items into a box' },
        { k: '때', choice: '⑤', text: 'From September 18' },
      ],
      content: '선지 내용 — 현금을 받는다고 했지만, 기부 품목은 쓰던 물건 넷뿐이다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [2],
    support: [1],
    lureSpots: { 1: [0], 2: [2], 4: [3], 5: [5] },
    lureHow: {
      1: '지역 학생들을 돕기 위한 모금이라는 첫 줄이 그대로라 맞는 진술이다',
      2: '기부 품목 넷 옷 · 가방 · 책 · 작은 전자 기기가 그대로라 맞는 진술이다',
      4: '모든 물건을 상자에 넣으라는 기부 방법 줄이 all 까지 맞는 진술이다',
      5: '기부 기간이 9월 18일부터라 맞는 진술이다',
    },
    frame: '기부 대상이 바뀐 진술',
    cue: '기부 품목 줄은 물건 넷만 들고, 앞 줄은 쓰던 물건을 받는다고 한정한다',
    pairs: {
      answer: [
        { from: 'Clothes, bags, books, and small electronics', to: '품목 넷 — 현금 없음', k: '대상' },
        { from: 'gently-used items', to: '현금을 기부받는다 — 대상이 바뀜', k: '대상' },
      ],
      lures: {
        1: [{ from: 'to help local students', to: '지역 학생 돕기', k: '대상', kind: '참 진술', keep: '목적' }],
        2: [{ from: 'Clothes, bags, books', to: '의류 · 가방 · 책', k: '대상', kind: '참 진술', keep: '품목' }],
        4: [{ from: 'Put all items into a box', to: '모든 물품 상자에', k: '방식', kind: '참 진술', keep: 'all' }],
        5: [{ from: 'From September 18', to: '9월 18일부터', k: '때', kind: '참 진술', keep: '기부 기간' }],
      },
    },
  },
  case_line: { cue: '무엇을 낼지 적은 줄이 옷과 가방, 책, electronics 까지 물건만 들어, 돈을 받는다는 말은 근거가 없다', evidence: [2], quotes: ['electronics'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「모금이면 돈도 받겠지.」 이랬죠? // 안내문이 적은 것만 받는다고 봐요.', '여러분, 이 안내문은 무엇을, 어떻게, 언제 낼지 세 줄로 나뉘어 있어요.']),
        cue('intro', 'ability', ['선지를 읽으면 그 세 줄 가운데 어디인지 이름표를 붙이고, 대상과 방법과 날짜를 하나씩 대요.', '목록이 나오면 선지의 낱말이 목록 안에 정말 있는지 하나씩 짚어요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '목록이 나오면 할 일은?', options: ['선지 낱말이 목록에 있는지 짚기', '목록 길이만 보기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:2', ['무엇을 낼지 적은 줄을 봐요. 품목이 몇 개예요? //', '옷, 가방, 책, 작은 전자 기기. 넷이에요.', '이 가운데 돈이 있어요? // 없어요.'], 700),
        cue('evidence', 'sentence:1', ['앞 줄도 받는 걸 한정해요. 쓰던 물건, 곱게 쓴 물건이래요.', '선지는 현금을 기부받는대요. 받는 대상이 물건에서 돈으로 바뀌었어요.'], 700),
        cue('evidence', 'answer', ['모금이라는 말이 돈을 떠올리게 해서 목록을 확인하지 않고 넘어가요.', '게다가 별표 줄은 현금은 받지 않는다고 따로 밝혀요. 돈은 빠진 게 아니라 막혀 있어요.', line(E, 'M1809#26')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '기부 품목이 적힌 곳을 짚어 보세요', accept: [2] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', ['「학교 행사니까 학교를 돕는 거 아닌가?」', '일 번 고른 친구들, 이랬죠. 돕는 대상을 학교로 짐작했어요.', '첫 줄을 봐요.', en('to help local students'), '지역 학생들을 돕기 위해서예요.'], 600),
          cue('eliminate', 'reject:1', ['목적이 선지와 같아요.', '목적 선지는 to 뒤 누구를 돕는지까지 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['지역 학생들을 돕는 모금이에요.', 'to 뒤 대상을 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「전자 기기도 받는다고? 크기 제한은?」', '이 번 고른 친구들, 이랬죠.', '품목 줄을 봐요. small electronics, 작은 전자 기기예요.'], 600),
          cue('eliminate', 'reject:2', ['선지도 소형 전자 기기라고 했어요. 품목 넷이 같은 차례로 다 있어요. 하나도 빠지거나 더해지지 않았어요.', '품목 선지는 꾸밈말 small 까지 하나씩 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['옷, 가방, 책, 작은 전자 기기. 넷 다 있어요.', '꾸밈말까지 대요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:3', ['「상자에 넣는 건 큰 물건만 아닌가?」', '사 번 고른 친구들, 이랬죠. 모든이라는 말에 걸렸어요.', '기부 방법 줄을 봐요.', en('Put all items into a box'), 'all, 모든 물건이에요.'], 600),
          cue('eliminate', 'reject:4', ['이름도 상자에 적으라고 해요. 선지가 말한 상자는 그대로예요.', '모든이 붙은 선지는 지문의 all 을 찾아 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['모든 물건을 상자에 넣어요.', '모든은 all 을 찾아 짝지어요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:5', ['「18일부터였나, 22일부터였나.」', '오 번 고른 친구들, 이랬죠. 날짜가 둘이라 섞였어요.', '언제 줄을 봐요. 9월 18일부터 22일까지예요.'], 600),
          cue('eliminate', 'reject:5', ['시작이 18일이에요. 선지는 시작을 말했으니 맞아요.', '기간 선지는 From 과 to 를 나눠 어느 쪽을 말했는지 정해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['기부는 9월 18일부터예요.', 'From 쪽인지 to 쪽인지 봐요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
