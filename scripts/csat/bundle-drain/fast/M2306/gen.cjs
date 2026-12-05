// scripts/csat/bundle-drain/fast/M2306/gen.cjs — 2023학년도 6월 모평 27 · 42 · 45 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다. 45 는 세트(43~45)의 다른 문항 판정(단락 순서 · 지칭)을 말하지 않는다.
// open 첫 문장 자리는 voice.cjs 가 채운다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = 'M2306'
const items = {}

items['M2306#27'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: 'All profits — local children’s hospital' },
        { k: '장소', choice: '②', text: 'Place: Vision Hall' },
        { k: '주체', choice: '③', text: 'singer Jonas Collins, who graduated' },
        { k: '때', choice: '④', text: 'available to buy from 5 p.m.' },
        { k: '조건', choice: '⑤', text: 'on display, but not for purchase', off: true },
      ],
      content: '선지 내용 — 동아리 작품을 살 수 있다고 했지만, 안내문은 전시만 하고 팔지 않는다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [4],
    lureSpots: { 1: [1], 2: [4], 3: [4], 4: [4] },
    lureHow: {
      1: '수익금 전액이 지역 아동 병원에 기부된다는 줄이 All 까지 그대로라 맞는 진술이다',
      2: '장소 줄에 Sunbay 고등학교의 Vision Hall 이 그대로 있어 맞는 진술이다',
      3: '이 학교를 졸업한 가수 Jonas Collins 의 특별 공연이 있어 맞는 진술이다',
      4: '티켓을 오후 5시부터 Vision Hall 안내 데스크에서 살 수 있어 맞는 진술이다 — 공연 시작 6시와는 다른 시각이다',
    },
    frame: '허용 뒤 but 이 막은 것을 풀어 버린 진술',
    cue: '작품 줄은 on display 뒤에 but not for purchase — 보여 주기만 한다',
    pairs: {
      answer: [
        { from: 'club students’ artwork on display', to: '동아리 학생 전시 작품 — 같음', k: '대상' },
        { from: 'but not for purchase', to: '구입 가능 — 반대', k: '조건' },
      ],
      lures: {
        1: [{ from: 'All profits will be donated', to: '수익금 전액 기부', k: '대상', kind: '참 진술', keep: '지역 아동 병원' }],
        2: [{ from: 'Sunbay High School’s Vision Hall', to: 'Vision Hall', k: '장소', kind: '참 진술', keep: '장소' }],
        3: [{ from: 'who graduated from Sunbay High', to: '졸업한 가수', k: '주체', kind: '참 진술', keep: '특별 공연' }],
        4: [{ from: 'available to buy from 5', to: '오후 5시부터', k: '때', kind: '참 진술', keep: '티켓' }],
      },
    },
  },
  case_line: { cue: '동아리 작품 줄이 전시한다고 한 뒤 but not for purchase 로 막아, 살 수 있다는 말과 정반대다', evidence: [4], quotes: ['but not for purchase'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 안내문은 날짜, 장소, 공연, 티켓, 그 밖의 볼거리로 나뉘어요.']),
        cue('intro', 'ability', ['선지를 읽으면 항목 이름표를 붙이고, 그 줄에서 대상과 조건을 하나씩 대요.', '한 줄에 but 이 있으면 앞에서 허락한 걸 뒤에서 막는지 봐요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '한 줄 안에 but 이 보이면 볼 것은?', options: ['앞의 허락을 뒤에서 막는지', 'but 앞만 읽기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:4', ['그 밖의 볼거리 항목을 봐요. 동아리 학생들 작품이 어떻게 된대요? //', en('on display'), '전시돼요. 여기까지는 선지와 같아요.'], 700),
        cue('evidence', 'sentence:4', ['그런데 바로 뒤에 but 이 붙어요.', en('but not for purchase'), '살 수는 없대요. 선지는 구입이 가능하다고 했으니 정반대예요.'], 700),
        cue('evidence', 'answer', ['대상은 그대로 두고 but 뒤 조건만 뒤집었어요.', line(E, 'M2306#27')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '동아리 작품 이야기가 있는 곳을 짚어 보세요', accept: [4] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「전액이라니, 일부만 기부하는 거 아니에요?」', '일 번 고른 친구들, 이랬죠.', '수익금 줄을 봐요.', en('All profits will be donated'), 'All, 전부예요.'], 600),
          cue('eliminate', 'reject:1', ['받는 곳도 지역 아동 병원, 선지와 같아요.', '금액 쪽 말이 아니라 비율 쪽 말이라 더 헷갈렸을 거예요.', '전액, 모든 같은 말은 All 을 찾아 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['수익금 전부가 지역 아동 병원으로 가요.', '전액은 All 과 짝지어요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:4', ['「장소가 학교 강당이었나, 다른 건물이었나.」', '이 번 고른 친구들, 이랬죠. 건물 이름이 낯설어서요.', '장소 줄을 봐요. Sunbay 고등학교의 Vision Hall 이에요.'], 600),
          cue('eliminate', 'reject:2', ['티켓 파는 곳도 같은 Vision Hall 이라 한 번 더 확인돼요.', '장소 선지는 고유 이름을 철자째로 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['공연은 Vision Hall 에서 열려요.', '장소 이름을 철자째 대요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:4', ['「졸업한 사람이 가수였나, 다른 학생이었나.」', '삼 번 고른 친구들, 이랬죠. who 가 누구를 받는지 흔들렸어요.', '공연 항목을 봐요. 가수 Jonas Collins, 그 바로 뒤에 who graduated 가 붙어요.'], 600),
          cue('eliminate', 'reject:3', ['졸업한 사람이 그 가수예요. 특별 공연도 그 가수 거고요.', 'who 는 바로 앞 사람 이름을 받아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['이 학교를 졸업한 가수가 특별 공연을 해요.', 'who 는 바로 앞 사람을 받아요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', ['「공연이 6시니까 티켓도 6시부터겠지.」', '사 번 고른 친구들, 이랬죠. 시각이 둘이라 섞였어요.', '티켓 항목을 봐요. 오후 5시부터 Vision Hall 안내 데스크에서 산대요.'], 600),
          cue('eliminate', 'reject:4', ['6시는 공연 시작, 5시는 티켓 판매 시작이에요. 선지는 판매를 말했어요.', '시각이 둘이면 시각마다 붙은 일을 먼저 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['티켓은 오후 5시부터 팔아요.', '시각마다 일을 짝지어요.'], 400)),
      },
    },
  },
}

items['M2306#42'] = {
  type_id: 'X-VOCAB',
  note: {
    typeScene: { kind: 'vocab', clues: ['ordinarily we derive much valuable', 'But occasionally', 'a poor indication'], need: '가끔은 남들의 반응이 잘못 이끈다', word: 'accurate', says: '정확한', swap: '잘못 이끄는 쪽' },
    roles: ['frame', 'case', 'case', 'case', 'point', 'point', 'point', 'case', 'point', 'case', 'case', 'point', 'point', 'case'],
    evidence: [8],
    support: [6, 9],
    lureSpots: { 1: [1], 2: [7], 4: [11], 5: [12] },
    lureHow: {
      1: '연기가 불일 수도 누수일 수도 있다는 예가 이어져 응급이 늘 분명히 labeled 되지 않는다는 말이 맞다 — 바르게 쓰인 낱말',
      2: '차가 한 대도 없는 식당을 고르는 여행자는 드물다는 말이라 남의 행동에서 정보를 얻는다는 앞말과 맞다 — 바르게 쓰인 낱말',
      4: '공공장소에서 침착함을 잃는 게 창피해 각자 실제보다 태연해 보이니 unconcerned 가 맞다 — 바르게 쓰인 낱말',
      5: '군중이 수동성으로 응급이 아니라고 암시해 구성원에게 행동하지 않음을 강요하니 inaction 이 맞다 — 바르게 쓰인 낱말',
    },
    frame: 'But 이 세운 예외가 지워졌다',
    pairs: {
      answer: [
        { from: 'ordinarily we derive much valuable', to: '대개는 남의 반응이 유용', k: '기준' },
        { from: 'But occasionally', to: '가끔은 그 반대 — 예외', k: '대조' },
        { from: 'accurate', to: '잘못 이끄는 쪽이어야', k: '거꾸로 놓인 낱말' },
      ],
      lures: {
        1: [{ from: 'may merely indicate a leak', to: 'labeled(표시된)', k: '애매한 상황', kind: '그대로 맞음', keep: '두 가지 해석' }],
        2: [{ from: 'no other cars appear', to: 'rare(드문)', k: '남의 행동 참고', kind: '그대로 맞음', keep: '식당 고르기' }],
        4: [{ from: 'embarrassing to “lose your cool”', to: 'unconcerned(태연한)', k: '창피 피하기', kind: '그대로 맞음', keep: '실제보다 태연' }],
        5: [{ from: 'through its passivity', to: 'inaction(행동 안 함)', k: '군중의 수동성', kind: '그대로 맞음', keep: '응급 아님 암시' }],
      },
    },
  },
  case_line: { cue: 'But occasionally 가 대개는 유용하다는 앞말과 맞서야 하는데, 정확한 정보를 준다면 예외가 사라진다', evidence: [8], quotes: ['But occasionally'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 글은 응급 상황에서 사람들이 왜 주변을 둘러보는지 이야기해요.', '대개는 그게 도움이 되는데, 늘 그럴까요?']),
        cue('intro', 'ability', ['밑줄 낱말을 반대말로 바꿔 읽고, But, then 같은 연결말이 세운 방향과 대요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: 'But 뒤 밑줄을 판단하는 기준은?', options: ['앞말과 맞서는 쪽인지', '낱말이 긍정적인지'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:6', ['앞에서 기준을 세워요. 대개는 남들 행동에서 값진 정보를 얻는대요.', en('ordinarily we derive much valuable'), '대개는 쓸모 있다는 거예요.'], 700),
        cue('evidence', 'sentence:8', ['그다음 But occasionally 가 와요. 가끔은 어떻다는 거예요? //', '대개와 맞서려면 가끔은 잘못 이끈다는 쪽이어야 해요. 그런데 밑줄은 정확한 정보래요.'], 700),
        cue('evidence', 'answer', ['뒤 문장도 치과 환자들의 태연함이 속 불안을 잘 못 보여 준다고 해요. 예외 쪽이죠.', line(E, 'M2306#42')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: 'But 으로 예외를 세운 문장을 짚어 보세요', accept: [8] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「응급 상황이 분명히 표시된다? 당연한 말 아닌가요?」', '일 번 고른 친구들, 이랬죠. 앞에 not always 가 있는 걸 놓쳤어요.', '세미콜론 뒤를 봐요. 연기가 불일 수도 있고 그냥 증기관 누수일 수도 있대요.'], 600),
          cue('eliminate', 'reject:1', ['늘 분명히 표시되진 않는다는 말과 예가 맞아요.', 'not always 가 붙은 밑줄은 뒤의 예가 애매한지 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['응급이 늘 분명히 표시되진 않아요. 예가 받쳐 줘요.', 'not always 뒤 예를 봐요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:7', ['「드문 여행자? 무슨 말인지 모르겠어요.」', '이 번 고른 친구들, 이랬죠. 문장 짜임이 낯설었어요.', '주차장에 차가 한 대도 없는 식당을 고르는 여행자, 그런 사람은 드물대요.'], 600),
          cue('eliminate', 'reject:2', ['다들 차가 있는 식당을 고른다는 뜻이에요. 남의 행동에서 정보를 얻는다는 앞말의 예예요.', 'It’s a rare 로 시작하면 그런 사람이 거의 없다는 뜻으로 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['빈 식당을 고르는 사람은 드물어요. 앞말의 예예요.', 'rare 는 거의 없다로 읽어요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:11', ['「위급한데 태연해 보인다? 거꾸로 아닌가요?」', '사 번 고른 친구들, 이랬죠.', '앞 문장을 봐요. 사람들 앞에서 침착함을 잃는 건 창피하대요.'], 600),
          cue('eliminate', 'reject:4', ['그러니 다들 실제보다 더 태연한 척해요. unconcerned 가 맞아요.', 'then 이 보이면 앞 문장에서 이유를 찾아 이어 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['창피할까 봐 실제보다 태연해 보여요.', 'then 앞에서 이유를 찾아요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:12', ['「군중이 행동하지 않게 만든다? 군중이면 더 움직이지 않나요?」', '오 번 고른 친구들, 이랬죠.', '수단을 봐요.', en('through its passivity'), '군중의 수동성을 통해서래요.'], 600),
          cue('eliminate', 'reject:5', ['다들 가만있으면 응급이 아닌 것처럼 보여서, 아무도 움직이지 않아요.', 'through 뒤 수단이 밑줄 결과와 같은 쪽인지 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['군중의 수동성이 아무도 안 움직이게 해요.', 'through 뒤 수단과 대요.'], 400)),
      },
    },
  },
}

items['M2306#45'] = {
  type_id: 'X-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '때', choice: '①', text: 'the first day of the semester · disappointed' },
        { k: '행동', choice: '②', text: 'said it would make their room more unique' },
        { k: '때', choice: '③', text: 'After Steve woke up, they — 깬 뒤 · 둘이', off: true },
        { k: '대상', choice: '④', text: 'his brother Sammy had a big table' },
        { k: '주체', choice: '⑤', text: 'Steve and Noah both — 보드게임' },
      ],
      content: '선지 내용 — Steve 가 잠든 사이 Noah 혼자 옮겼다고 했지만, 지문은 Steve 가 깬 뒤 둘이 옮겼다',
      pick: '적절하지 않은 것을 찾는다 → 이 선지가 답',
    },
    evidence: [13],
    support: [12],
    lureSpots: { 1: [1], 2: [8], 4: [19], 5: [20] },
    lureHow: {
      1: '학기 첫날 기숙사 방을 둘러보고 실망했다는 말이 그대로라 맞는 진술이다',
      2: 'Noah 가 노란 탁자가 방을 더 독특하게 만들 거라고 말해 맞는 진술이다',
      4: 'Noah 가 형 Sammy 의 거실에 큰 탁자가 있던 것을 떠올려 맞는 진술이다',
      5: 'Steve 와 Noah 둘 다 보드게임을 정말 즐겼다는 말이 both 까지 맞는 진술이다',
    },
    frame: '때와 주체가 함께 바뀐 진술',
    cue: 'After Steve woke up, they — Steve 가 깬 뒤 둘이 옮겼다',
    pairs: {
      answer: [
        { from: 'After Steve woke up', to: 'Steve 가 잠든 사이 — 때가 다름', k: '때' },
        { from: 'they started to rearrange', to: 'Noah 혼자 — 주체가 다름', k: '주체' },
      ],
      lures: {
        1: [{ from: 'the first day of the semester', to: '학기 첫날', k: '때', kind: '참 진술', keep: '실망' }],
        2: [{ from: 'make their room more unique', to: '더 독특하게', k: '행동', kind: '참 진술', keep: '노란 탁자' }],
        4: [{ from: 'his brother Sammy had', to: 'Sammy 의 거실 탁자', k: '대상', kind: '참 진술', keep: '떠올림' }],
        5: [{ from: 'both really enjoyed playing', to: '둘 다 즐김', k: '주체', kind: '참 진술', keep: '보드게임' }],
      },
    },
  },
  case_line: { cue: '가구를 옮긴 때는 After Steve woke up 이고 주어도 they 라, 혼자 몰래 옮겼다는 말과 다르다', evidence: [13], quotes: ['After Steve woke up'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 글은 기숙사 방을 둘만의 공간으로 바꾸려는 두 룸메이트 이야기예요.']),
        cue('intro', 'ability', ['선지 하나마다 누가, 언제 했는지 두 칸을 지문과 대요.', '밤에 한 일과 아침에 한 일이 나뉘면 동사가 무엇인지 꼭 봐요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '이야기 일치 선지에서 대야 할 두 칸은?', options: ['누가 · 언제', '어디 · 왜'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:12', ['그날 밤 Noah 는 뭘 했어요? // 잠도 거의 안 자고 방 계획을 세웠어요. 계획이에요, 옮긴 게 아니고요.'], 700),
        cue('evidence', 'sentence:13', ['가구는 언제 옮겼어요? //', en('After Steve woke up'), 'Steve 가 깬 뒤예요. 주어도 they, 둘이에요.', '선지는 Steve 가 잠든 사이 Noah 가 옮겼대요. 때도 사람도 바뀌었어요.'], 700),
        cue('evidence', 'answer', ['밤새 계획한 것과 아침에 옮긴 것을 섞으면 맞아 보여요.', line(E, 'M2306#45')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '가구를 옮기기 시작한 때가 적힌 문장을 짚어 보세요', accept: [13] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「실망했다는 말이 있었나?」', '일 번 고른 친구들, 이랬죠. 첫머리라 지나쳤어요.', '학기 첫날, 방을 둘러보니 다른 방과 똑같아서 실망했대요.'], 600),
          cue('eliminate', 'reject:1', ['때도, 감정도 선지와 같아요.', '다른 방들과 똑같아 보였다는 이유까지 그대로예요.', '감정 선지는 그 감정이 생긴 장면과 때를 함께 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['학기 첫날 방을 보고 실망했어요.', '감정은 장면과 함께 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:8', ['「노란 탁자는 Steve 가 고른 거잖아요.」', '이 번 고른 친구들, 이랬죠. 고른 사람과 말한 사람을 섞었어요.', '고른 건 Steve, 방을 더 독특하게 만들 거라고 말한 건 Noah 예요.'], 600),
          cue('eliminate', 'reject:2', ['선지는 말한 사람을 Noah 로 했어요. 맞아요.', '고르다, 말하다처럼 동사가 다르면 주어도 따로 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['독특하게 만들 거라고 말한 건 Noah 예요.', '동사마다 주어를 봐요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:19', ['「큰 탁자가 Noah 집에 있던 거 아니에요?」', '사 번 고른 친구들, 이랬죠. his 가 누구인지 흔들렸어요.', '형 Sammy 가 자기 거실에 큰 탁자를 두었대요. Noah 는 그걸 떠올렸고요.'], 600),
          cue('eliminate', 'reject:4', ['떠올린 사람 Noah, 탁자 주인 Sammy. 선지와 같아요.', '소유를 말한 선지는 his, her 앞 이름을 다시 짚어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['Sammy 의 거실 탁자를 Noah 가 떠올렸어요.', '소유는 앞 이름으로 짚어요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:20', ['「보드게임은 Sammy 가 좋아한 거 아닌가?」', '오 번 고른 친구들, 이랬죠. 앞 문장 탁자 이야기와 섞였어요.', '이 문장 주어를 봐요. Steve and Noah both 예요.'], 600),
          cue('eliminate', 'reject:5', ['둘 다 정말 즐겼대요. 선지와 같아요.', '그래서 탁자를 게임 자리로 쓰자는 생각이 이어져요.', 'both 가 있으면 둘 다인지 선지와 한 번 더 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['Steve 와 Noah 둘 다 보드게임을 즐겼어요.', 'both 는 둘 다예요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
