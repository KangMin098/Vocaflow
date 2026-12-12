// scripts/csat/bundle-drain/fast/2018/gen.cjs — 2018 수능 25 · 26 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = '2018'
const items = {}

items['2018#25'] = {
  type_id: 'R-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: 'Grammy Trustees Award 를 받은 최초이자 유일한 사진작가' },
        { k: '때', choice: '②', text: '1959년에 직업 사진작가로 시작' },
        { k: '때', choice: '③', text: 'Rolling Stones 의 1972년 투어 촬영' },
        { k: '행동', choice: '④', text: '함께 일한 예술가들과 특별한 유대를 맺었다', off: true },
        { k: '숫자', choice: '⑤', text: '500개가 넘는 앨범 커버' },
      ],
      content: '선지 내용 — 유대를 맺지 않았다고 했지만, 지문은 유대를 맺었고 그 관계가 사진을 도왔다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [5],
    lureSpots: { 1: [1], 2: [2], 3: [4], 5: [6] },
    lureHow: {
      1: 'Grammy Trustees Award 를 받은 최초이자 유일한 사진작가라는 말이 그대로라 맞는 진술이다',
      2: '직업 사진작가로 시작한 해 1959 가 그대로라 맞는 진술이다',
      3: 'Rolling Stones 의 역사적인 1972년 투어를 찍었다는 말이 그대로라 맞는 진술이다',
      5: '50년 경력 동안 사진이 500개가 넘는 앨범 커버에 실렸다는 말이 more than 까지 맞는 진술이다',
    },
    frame: '술어의 긍정 · 부정이 뒤집힌 진술',
    cue: 'He formed special bonds — 유대를 맺었고, 그 관계가 사진을 도왔다',
    pairs: {
      answer: [
        { from: 'the artists he worked with', to: '함께 작업한 예술가들 — 같음', k: '대상' },
        { from: 'He formed special bonds', to: '유대 관계를 맺지 않았다 — 반대', k: '극성' },
      ],
      lures: {
        1: [{ from: 'the first and only photographer', to: '최초이자 유일한 사진작가', k: '대상', kind: '참 진술', keep: 'Grammy Trustees Award' }],
        2: [{ from: 'in 1959', to: '1959년 시작', k: '때', kind: '참 진술', keep: '직업 사진작가' }],
        3: [{ from: 'their historic 1972 tour', to: '1972년 투어 촬영', k: '때', kind: '참 진술', keep: 'Rolling Stones' }],
        5: [{ from: 'more than 500 album covers', to: '500개 넘는 앨범 커버', k: '숫자', kind: '참 진술', keep: 'more than' }],
      },
    },
  },
  case_line: { cue: '예술가들과 special bonds 를 맺었고 그 관계 덕에 인상 깊은 사진을 얻었다니, 유대가 없었다는 말과 반대다', evidence: [5], quotes: ['special bonds'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「유명한 사진작가 이야기, 다 대단하다는 말뿐이에요.」 이랬죠? // 칭찬 속에서도 성분을 봐요.', '여러분, 이 글은 한 사진작가의 상, 시작한 해, 찍은 가수들, 일하는 방식, 경력을 차례로 말해요.']),
        cue('intro', 'ability', ['선지 하나를 읽으면 그 이야기가 있는 문장으로 가서, 연도와 숫자, 그리고 했다 안 했다를 대요.', '않았다로 끝나는 선지는 지문에도 부정어가 있는지 찾아요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '않았다로 끝나는 선지에서 찾을 것은?', options: ['지문의 부정어', '지문의 연도'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:5', ['일하는 방식 문장으로 가요. 함께 일한 예술가들과 뭘 했대요? //', en('He formed special bonds'), '특별한 유대를 맺었어요.'], 700),
        cue('evidence', 'sentence:5', ['그리고 그 관계가 생생한 사진을 찍는 데 도움이 됐대요.', '선지는 유대를 맺지 않았다고 해요. 지문 그 문장 어디에도 not 이 없어요.', '했다가 안 했다로, 술어 하나가 뒤집혔어요. 관계가 사진을 도왔다는 뒷말과도 부딪혀요.'], 700),
        cue('evidence', 'answer', ['예술가, 특별한 유대, 낱말은 다 같아서 끝의 않았다만 놓치면 맞아 보여요.', line(E, '2018#25')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '예술가들과의 관계가 적힌 문장을 짚어 보세요', accept: [5] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「최초이자 유일한? 너무 센 말 아닌가?」', '일 번 고른 친구들, 이랬죠. 유일하다는 말에 걸렸어요.', '상 이야기 문장을 봐요.', en('the first and only photographer'), '그대로 있어요.'], 600),
          cue('eliminate', 'reject:1', ['상 이름 Grammy Trustees Award 도 같아요.', '센 말이 붙은 선지는 그 센 말이 지문에 있는지만 찾으면 돼요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['최초이자 유일한 사진작가, 지문 그대로예요.', '센 말은 지문에서 찾아요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「1959 가 맞았나, 1972 랑 헷갈려요.」', '이 번 고른 친구들, 이랬죠. 글에 연도가 둘이에요.', '시작한 해 문장은 1959, 투어 문장은 1972 예요.'], 600),
          cue('eliminate', 'reject:2', ['선지는 직업 사진작가로 시작한 해를 말했으니 1959 와 대야 해요. 맞아요.', '연도가 여럿이면 연도마다 붙은 일을 먼저 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['직업 사진작가로 시작한 해는 1959 예요.', '연도는 붙은 일과 짝지어요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:4', ['「Beatles 공연 얘기 아니었어요?」', '삼 번 고른 친구들, 이랬죠. 한 문장에 Beatles 와 Rolling Stones 가 같이 나와요.', 'also 뒤를 봐요. Rolling Stones 의 1972 년 투어도 찍었대요.'], 600),
          cue('eliminate', 'reject:3', ['shot 이 찍었다는 뜻이에요. 투어 연도도 1972, 선지와 같아요.', 'also 로 이어진 문장은 뒤쪽 일을 따로 떼어 선지와 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['also 뒤에 1972 년 Rolling Stones 투어 촬영이 있어요.', 'also 뒤를 따로 대요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:6', ['「500개라니, 그렇게 많았나?」', '오 번 고른 친구들, 이랬죠. 숫자가 커서 부풀린 말 같았어요.', '경력 문장을 봐요. 50년 동안 500개가 넘는 앨범 커버에 실렸대요.'], 600),
          cue('eliminate', 'reject:5', ['넘는다는 말도 more than 과 짝이에요. 그대로예요.', '큰 숫자는 의심 말고 숫자와 비교어를 함께 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['500개가 넘는 앨범 커버, 지문 그대로예요.', '숫자와 비교어를 함께 대요.'], 400)),
      },
    },
  },
}

items['2018#26'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: 'a camp for high school students' },
        { k: '방식', choice: '②', text: 'trained based on their levels' },
        { k: '때', choice: '③', text: '연습 경기는 1 p.m. – 4 p.m., 오전은 일대일 훈련', off: true },
        { k: '대상', choice: '④', text: 'a volleyball and a camp T-shirt' },
        { k: '때', choice: '⑤', text: 'on the final day — 대학 배구 선수 방문' },
      ],
      content: '선지 내용 — 연습 경기를 오전에 한다고 했지만, 일정표에서 연습 경기는 오후다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [1],
    lureSpots: { 1: [0], 2: [1], 4: [1], 5: [1] },
    lureHow: {
      1: '캠프 소개 줄에 고등학생을 위한 캠프라고 있어 맞는 진술이다',
      2: '훈련 프로그램 줄에 간단한 실력 시험 뒤 수준에 따라 훈련한다고 있어 맞는 진술이다',
      4: '참고 줄에 배구공과 캠프 티셔츠를 받는다고 두 가지가 그대로 있어 맞는 진술이다',
      5: '참고 끝 줄에 캠프 마지막 날 대학 배구 선수들이 찾아온다고 있어 맞는 진술이다',
    },
    frame: '시간대 짝이 바뀐 진술',
    cue: '하루 일정은 오전 일대일 훈련, 오후 연습 경기 — 두 줄의 짝을 바꿨다',
    pairs: {
      answer: [
        { from: 'practice game sessions', to: '연습 경기 — 같음', k: '대상' },
        { from: '1 p.m. － 4 p.m.', to: '오전에 — 시간대가 다름', k: '때' },
      ],
      lures: {
        1: [{ from: 'for high school students', to: '고등학생 대상', k: '대상', kind: '참 진술', keep: '캠프' }],
        2: [{ from: 'based on their levels', to: '수준에 따라', k: '방식', kind: '참 진술', keep: '훈련' }],
        4: [{ from: 'a volleyball and a camp', to: '배구공과 티셔츠', k: '대상', kind: '참 진술', keep: '받을 물건' }],
        5: [{ from: 'on the final day', to: '마지막 날', k: '때', kind: '참 진술', keep: '대학 배구 선수' }],
      },
    },
  },
  case_line: { cue: '하루 일정에서 practice game 줄은 오후 시간대에 붙어 있고, 오전 줄은 일대일 실력 훈련이다', evidence: [1], quotes: ['practice game'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「캠프 안내문은 다 비슷하게 생겼잖아요.」 이랬죠? // 그래서 줄마다 이름표를 붙여요.', '여러분, 이 안내문은 캠프 소개, 훈련 프로그램, 하루 일정, 참고 사항으로 나뉘어요.']),
        cue('intro', 'ability', ['선지를 읽으면 어느 항목 이야기인지 붙이고, 그 줄에서 대상, 때, 받는 것을 하나씩 대요.', '일정표는 시간과 활동이 한 줄씩 짝이에요. 짝을 바꾸지 않게 줄째로 읽어요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '일정표를 읽을 때 지킬 것은?', options: ['시간과 활동을 한 줄째로 짝짓기', '활동 이름만 훑기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:1', ['하루 일정 항목을 봐요. 줄이 둘이에요.', '아침 9시부터 11시까지는 뭘 해요? // 일대일 실력 훈련이에요.', '오후 1시부터 4시까지는요? //', en('practice game sessions'), '연습 경기예요.'], 700),
        cue('evidence', 'sentence:1', ['선지는 연습 경기를 오전에 한대요. 연습 경기라는 활동은 있어요.', '그런데 붙은 시간대가 오후예요. 두 줄의 짝을 바꿔 놓았어요.'], 700),
        cue('evidence', 'answer', ['활동 이름만 찾고 멈추면 시간을 놓쳐요.', '고등학생, 수준별 훈련, 받는 물건, 마지막 날 방문을 말한 넷은 줄 그대로였어요.', line(E, '2018#26')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '연습 경기 시간이 적힌 곳을 짚어 보세요', accept: [1] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', ['「대학 배구 리그가 여는데 고등학생 대상이라고?」', '일 번 고른 친구들, 이랬죠. 주최와 대상을 섞었어요.', '소개 줄을 봐요. 대학 리그가 여는 고등학생을 위한 캠프예요.'], 600),
          cue('eliminate', 'reject:1', ['여는 쪽은 대학 리그, 오는 쪽은 고등학생이에요. 선지는 대상을 말했어요.', '주최와 대상이 함께 나오면 for 뒤를 대상으로 잡아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['고등학생을 위한 캠프, 소개 줄 그대로예요.', 'for 뒤가 대상이에요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:1', ['「실력 시험을 본다고 했는데, 수준별 훈련이 맞나?」', '이 번 고른 친구들, 이랬죠. 시험 이야기에 눈이 멈췄어요.', '훈련 프로그램 줄을 봐요. 간단한 시험 뒤에 수준에 따라 훈련한대요.'], 600),
          cue('eliminate', 'reject:2', ['기초와 고급, 두 수준이 아래에 나와요. 선지와 같아요.', '앞 절차가 붙은 줄은 뒤의 본 내용까지 읽고 선지와 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['시험 뒤 수준에 따라 훈련해요.', '절차 뒤 본 내용까지 읽어요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:1', ['「참가비 100달러 얘기만 기억나요.」', '사 번 고른 친구들, 이랬죠. 참고 사항 첫 줄만 봤어요.', '그다음 줄을 봐요. 배구공과 캠프 티셔츠를 받는대요.'], 600),
          cue('eliminate', 'reject:4', ['받는 물건 둘이 선지에 그대로 옮겨졌어요.', '참고 사항은 줄마다 다른 정보예요. 첫 줄에서 멈추지 말아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['배구공과 티셔츠를 받아요.', '참고 사항은 줄마다 대요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:1', ['「대학 선수가 온다는 날이 첫날이었나?」', '오 번 고른 친구들, 이랬죠. 날짜를 정확히 못 잡았어요.', '참고 사항 끝 줄을 봐요.', en('on the final day'), '마지막 날이에요.'], 600),
          cue('eliminate', 'reject:5', ['오는 사람도 대학 배구 선수, 선지와 같아요.', '방문 선지는 누가, 언제 두 칸을 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['캠프 마지막 날 대학 선수들이 와요.', '누가, 언제를 대요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
