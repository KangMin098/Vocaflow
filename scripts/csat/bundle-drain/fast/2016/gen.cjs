// scripts/csat/bundle-drain/fast/2016/gen.cjs — 2016 수능 25 · 27 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = '2016'
const items = {}

items['2016#25'] = {
  type_id: 'R-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '주체', choice: '①', text: 'an ancient Greek painter' },
        { k: '장소', choice: '②', text: '태어난 곳 Caunus · 산 곳 대부분 Rhodes' },
        { k: '숫자', choice: '③', text: 'Ialysus 에 대략 7년' },
        { k: '장소', choice: '④', text: 'in the middle of the enemy’s camp — 적진 한가운데', off: true },
        { k: '숫자', choice: '⑤', text: 'Satyr 완성 때 약 70세라고 전해짐' },
      ],
      content: '선지 내용 — 적진과 멀리 떨어진 곳이라 했지만, 지문은 적진 한가운데다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [9],
    lureSpots: { 1: [0], 2: [1], 3: [5], 5: [10] },
    lureHow: {
      1: '고대 그리스 화가였다는 소개가 그대로라 맞는 진술이다',
      2: '태어난 곳은 Caunus 지만 일생 대부분은 Rhodes 에서 살았다고 따로 적혀 맞는 진술이다',
      3: 'Ialysus 를 그리는 데 대략 7년을 썼다는 말이 approximately 까지 맞는 진술이다',
      5: 'Satyr 를 마쳤을 때 약 일흔 살이었다고 전해진다는 말이 그대로라 맞는 진술이다',
    },
    frame: '장소가 반대로 뒤집힌 진술',
    cue: 'Satyr 를 그린 정원은 in the middle of the enemy’s camp — 적진 한가운데다',
    pairs: {
      answer: [
        { from: 'he painted the Satyr', to: 'Satyr 를 그렸다 — 같음', k: '행동' },
        { from: 'in the middle of', to: '멀리 떨어진 곳 — 반대', k: '장소' },
      ],
      lures: {
        1: [{ from: 'an ancient Greek painter', to: '고대 그리스 화가', k: '주체', kind: '참 진술', keep: '화가' }],
        2: [{ from: 'lived most of his life', to: '일생의 대부분', k: '장소', kind: '참 진술', keep: 'Rhodes' }],
        3: [{ from: 'approximately seven years', to: '대략 7년', k: '숫자', kind: '참 진술', keep: 'Ialysus' }],
        5: [{ from: 'about seventy years of age', to: '약 70세', k: '숫자', kind: '참 진술', keep: '전해진다' }],
      },
    },
  },
  case_line: { cue: 'Satyr 를 그린 정원이 적의 camp 한가운데 있었다니, 적진에서 멀리 떨어진 곳이 아니다', evidence: [9], quotes: ['camp'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「옛날 화가 이야기라 이름이 다 낯설어요.」 이랬죠? // 낯선 이름은 표지판으로만 써요.', '여러분, 이 글은 한 고대 화가의 출신, 사는 곳, 그리고 두 대표작 이야기를 해요.']),
        cue('intro', 'ability', ['선지 하나를 읽으면 작품 이름으로 문장을 찾아가서, 때와 곳과 숫자를 하나씩 대요.', 'Interestingly 같은 말 뒤에는 뜻밖의 사실이 와요. 그 뜻밖을 그대로 받아들여요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: 'Interestingly 뒤 내용은 어떻게 읽어요?', options: ['뜻밖이어도 그대로 받아들이기', '상식에 맞게 고쳐 읽기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:9', ['Satyr 를 그린 곳 이야기로 가요. 정원이었대요. 그 정원이 어디 있었어요? //', en('in the middle of'), '적의 진영, 그 한가운데예요.'], 700),
        cue('evidence', 'sentence:9', ['선지는 적진과 멀리 떨어진 곳에서 그렸대요. 정반대죠.', '전쟁 중이면 안전한 데서 그렸겠지 하는 상식이 위치를 뒤집어 버려요.'], 700),
        cue('evidence', 'answer', ['글쓴이가 Interestingly 를 붙인 이유가 바로 그 뜻밖의 위치예요.', '그린 작품 이름 Satyr 는 맞으니, 위치 한 칸만 남기고 다 맞는 선지였어요.', '위치를 말한 선지는 in, near, far 같은 말을 지문과 하나씩 대요.', line(E, '2016#25')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: 'Satyr 를 그린 곳이 적힌 문장을 짚어 보세요', accept: [9] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', ['「그리스 화가였나, 로마 화가였나.」', '일 번 고른 친구들, 이랬죠. 글 뒤쪽에 로마가 나와서 섞였어요.', '첫머리 소개 문장을 봐요.', en('an ancient Greek painter'), '그리스예요.'], 600),
          cue('eliminate', 'reject:1', ['로마는 작품이 옮겨 간 곳이에요. 화가의 출신과는 다른 정보예요.', '나라 이름이 여럿이면 누구에게 붙은 나라인지 갈라요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['고대 그리스 화가, 첫머리 그대로예요.', '나라는 붙은 대상을 갈라요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:1', ['「태어난 곳이 Caunus 인데 Rhodes 에서 지냈다고?」', '이 번 고른 친구들, 이랬죠. 지명이 둘이라 하나가 틀렸다고 봤어요.', '같은 문장에 둘 다 있어요. 태어난 건 Caunus, 일생 대부분은 Rhodes.'], 600),
          cue('eliminate', 'reject:2', ['선지는 지낸 곳을 말했으니 Rhodes 와 대야 해요. 맞아요.', 'but 으로 이은 두 지명은 각각 무엇에 붙는지 먼저 갈라요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['일생 대부분은 Rhodes 에서 지냈어요.', 'but 앞뒤 지명을 갈라요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:5', ['「7년이었나, 200년이었나.」', '삼 번 고른 친구들, 이랬죠. Ialysus 이야기에 숫자가 둘이에요.', '대략 7년은 그리는 데 쓴 시간, 200년은 그림이 Rhodes 에 머문 시간이에요.'], 600),
          cue('eliminate', 'reject:3', ['선지는 그리는 데 쓴 시간이니 7년이 맞아요.', '숫자가 둘이면 숫자마다 무슨 일의 길이인지 붙여요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['Ialysus 를 그리는 데 대략 7년이에요.', '숫자마다 일을 붙여요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:10', ['「일흔 살에 완성했다? 확실하지 않은 거 아닌가?」', '오 번 고른 친구들, 이랬죠. 전해진다는 말에 걸렸어요.', '마지막 문장을 봐요. is said to, 전해진다예요. 나이는 약 일흔.'], 600),
          cue('eliminate', 'reject:5', ['선지도 전해진다고 했어요. 확실성 정도까지 같아요.', '전해진다, 알려져 있다 같은 말은 지문의 said, known 과 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['약 일흔 살이었다고 전해져요. 선지 그대로예요.', 'said 와 전해진다를 짝지어요.'], 400)),
      },
    },
  },
}

items['2016#27'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '숫자', choice: '①', text: 'the 20th Virginia Art Show' },
        { k: '대상', choice: '②', text: 'Works by famous artists' },
        { k: '때', choice: '③', text: 'on the first day — Virginia Philharmonic 공연' },
        { k: '때', choice: '④', text: 'Dates: November 1 – 30 — 한 달', off: true },
        { k: '조건', choice: '⑤', text: 'Free admission for Virginia residents' },
      ],
      content: '선지 내용 — 두 달 동안이라 했지만, 기간은 11월 한 달이다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [3],
    lureSpots: { 1: [0], 2: [1], 3: [2], 5: [3] },
    lureHow: {
      1: 'the 20th 가 스무 번째 행사라는 말과 그대로 맞는 진술이다',
      2: '유명 예술가 셋의 작품이 전시된다고 이름까지 들어 맞는 진술이다',
      3: '공연 주체 Virginia Philharmonic 과 때 첫날이 모두 같아 맞는 진술이다',
      5: '요금 항목 끝에 Virginia 주민 무료입장이 있어 맞는 진술이다',
    },
    frame: '기간 길이 하나가 바뀐 진술',
    cue: '날짜 줄은 November 1 에서 30 — 시작과 끝이 같은 달이다',
    pairs: {
      answer: [
        { from: 'Dates: November 1 － 30', to: '두 달 동안 — 기간이 다름', k: '때' },
      ],
      lures: {
        1: [{ from: 'the 20th Virginia Art Show', to: '스무 번째', k: '숫자', kind: '참 진술', keep: '행사' }],
        2: [{ from: 'Works by famous artists', to: '유명 예술가 작품', k: '대상', kind: '참 진술', keep: '전시' }],
        3: [{ from: 'on the first day', to: '행사 첫날', k: '때', kind: '참 진술', keep: 'Virginia Philharmonic' }],
        5: [{ from: 'Free admission for Virginia residents', to: '주민 무료입장', k: '조건', kind: '참 진술', keep: 'Virginia 주민' }],
      },
    },
  },
  case_line: { cue: '날짜 줄의 November 가 시작과 끝을 한 달 안에 묶어, 두 달에 걸쳐 열린다는 말과 맞지 않는다', evidence: [3], quotes: ['November'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「행사 소개 글은 길어서 숫자를 놓쳐요.」 이랬죠? // 숫자는 붙은 이름과 함께 잡아요.', '여러분, 이 안내문은 행사 소개 문장 몇 개와 날짜, 시간, 장소, 요금 줄로 되어 있어요.']),
        cue('intro', 'ability', ['선지를 읽으면 소개 문장인지 항목 줄인지 먼저 정하고, 숫자와 대상을 대요.', '기간을 말한 선지는 시작과 끝을 둘 다 꺼내 길이를 직접 재요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '기간을 말한 선지에서 할 일은?', options: ['시작과 끝을 꺼내 길이 재기', '시작 날짜만 보기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:3', ['날짜 줄을 봐요. 언제부터 언제까지예요? //', en('November 1 － 30'), '11월 1일부터 30일까지예요.'], 700),
        cue('evidence', 'sentence:3', ['시작도 끝도 같은 달이에요. 길이를 재면 한 달이죠.', '선지는 두 달 동안 열린대요. 행사가 열린다는 건 맞고 길이만 바뀌었어요.'], 700),
        cue('evidence', 'answer', ['날짜 줄이 짧아서 달 이름을 확인하지 않고 지나가기 쉬워요. 한 달 내내 열리니 길게 느껴지기도 하고요.', '시간 줄의 오전, 오후 숫자도 같은 덩어리에 있어 날짜와 섞이기 쉬워요.', line(E, '2016#27')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '행사 날짜가 적힌 곳을 짚어 보세요', accept: [3] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', ['「스무 번째라는 말이 어디 있었지?」', '일 번 고른 친구들, 이랬죠. 숫자가 행사 이름 사이에 끼어 있었어요.', '첫 문장을 봐요.', en('the 20th Virginia Art Show'), '스무 번째예요.'], 600),
          cue('eliminate', 'reject:1', ['20th 가 스무 번째와 짝이에요. 그대로예요.', '서수 숫자는 행사 이름 앞에 붙는 경우가 많아요. 이름 앞을 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['20th, 스무 번째 행사예요.', '행사 이름 앞 숫자를 봐요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:1', ['「유명한 예술가라는 건 그냥 홍보 문구 아니에요?」', '이 번 고른 친구들, 이랬죠.', '작품 문장을 봐요. 유명한 예술가들, 이름 셋까지 들고 전시된다고 했어요.'], 600),
          cue('eliminate', 'reject:2', ['홍보 문구여도 안내문에 적힌 말이면 일치예요.', '선지 판단은 사실 여부가 아니라 안내문과 같은지로만 해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['유명 예술가들의 작품이 전시돼요.', '안내문과 같은지로만 판단해요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:2', ['「공연은 마지막 날이었던 것 같은데.」', '삼 번 고른 친구들, 이랬죠. 첫날인지 마지막 날인지 흐렸어요.', '공연 문장을 봐요.', en('on the first day of the'), '첫날이에요.'], 600),
          cue('eliminate', 'reject:3', ['공연하는 쪽도 Virginia Philharmonic, 선지와 같아요.', '공연 선지는 누가, 언제 두 칸을 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['첫날 Virginia Philharmonic 이 공연해요.', '공연은 누가, 언제를 대요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:3', ['「어른 15달러, 어린이 7달러였는데 무료가 있었나?」', '오 번 고른 친구들, 이랬죠. 요금 숫자만 보고 멈췄어요.', '요금 항목 끝 줄을 봐요. Virginia 주민은 무료입장이래요.'], 600),
          cue('eliminate', 'reject:5', ['대상도 조건도 선지와 같아요.', '요금 줄은 숫자 뒤 예외 줄까지 끝까지 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['Virginia 주민은 무료입장이에요.', '요금 줄은 예외까지 읽어요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
