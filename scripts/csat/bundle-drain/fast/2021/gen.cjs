// scripts/csat/bundle-drain/fast/2021/gen.cjs — 2021 수능 25 · 26 · 27 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis(confirmed_at) 에서만 옮긴다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = '2021'
const items = {}

// 도표 값(confirmed_at): UK 10.6/19.7 · U.S. 9.7/16.5 · Netherlands 5.7/9.9 · France 5.4/10.9 · Spain 2.0/5.4 · Italy 1.5/3.7
items['2021#25'] = {
  type_id: 'R-CHART',
  note: {
    typeScene: {
      kind: 'calc',
      source: 'chart',
      rows: [
        { choice: '여섯 나라 모두 2019 이 더 큼', cat: '나라별 두 해', unit: '%', value: '10.6→19.7 · 9.7→16.5 · 5.7→9.9 · 5.4→10.9 · 2.0→5.4 · 1.5→3.7', how: '여섯 쌍 모두 늘었다 — 맞다' },
        { choice: '2019 UK 최고 19.7', cat: '2019 · 여섯 나라', unit: '%', value: '19.7 · 16.5 · 9.9 · 10.9 · 5.4 · 3.7', how: '19.7 이 가장 크다 — 맞다' },
        { choice: '2019 U.S. 2위 16.5', cat: '2019 · 여섯 나라', unit: '%', value: '19.7 · 16.5 · 10.9', how: '19.7 다음이 16.5 — 맞다' },
        { choice: 'Netherlands · France 순위 역전', cat: '두 나라 · 두 해', unit: '%', value: '5.7 · 5.4 / 9.9 · 10.9', how: '2012 은 5.7 > 5.4, 2019 은 9.9 < 10.9 — 맞다' },
        { choice: 'Spain · Italy 두 해 모두 5.0 미만', cat: '두 나라 · 두 해 네 칸', unit: '%', value: '2.0 · 5.4 · 1.5 · 3.7', how: 'Spain 2019 이 5.4 로 5.0 을 넘는다', off: true },
      ],
      content: '네 칸 모두 5.0 아래라는 조건을 Spain 2019 한 칸이 깬다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    roles: ['intro', 'intro', 'claim', 'claim', 'claim', 'claim', 'claim'],
    evidence: [6],
    lureSpots: { 1: [2], 2: [3], 3: [4], 4: [5] },
    lureHow: {
      1: '여섯 나라 모두 2019 값이 2012 값보다 커서 도표와 맞는 진술이다',
      2: '2019 막대 가운데 UK 19.7 이 가장 커서 순위와 값이 모두 맞는 진술이다',
      3: '2019 값을 줄 세우면 UK 19.7 다음이 U.S. 16.5 라 맞는 진술이다',
      4: '2012 은 Netherlands 5.7 이 France 5.4 보다 크고 2019 은 9.9 대 10.9 로 뒤집혀 맞는 진술이다',
    },
    frame: '네 칸에 걸린 조건 하나가 깨진 진술',
    cue: 'both 는 Spain · Italy 의 두 해, 네 칸 모두에 걸린다 — Spain 2019 이 5.4 다',
    pairs: {
      answer: [
        { from: 'Spain and Italy', to: '두 나라 — 네 칸을 꺼낸다', k: '범주' },
        { from: 'both in 2012 and in 2019', to: '두 해 모두 — 한 칸도 넘으면 안 됨', k: '조건' },
        { from: 'less than 5.0%', to: 'Spain 2019 은 5.4 — 조건이 깨짐', k: '어긋난 칸' },
      ],
      lures: {
        1: [{ from: 'For each country', to: '여섯 쌍 모두 증가', k: '범위', kind: '참 진술', keep: '나라별 두 해' }],
        2: [{ from: 'the largest online share', to: 'UK 19.7 최고', k: '순위', kind: '참 진술', keep: '2019 막대' }],
        3: [{ from: 'the second largest', to: '19.7 다음 16.5', k: '순위', kind: '참 진술', keep: '2019 막대' }],
        4: [{ from: 'the reverse was true', to: '5.7 > 5.4 → 9.9 < 10.9', k: '역전', kind: '참 진술', keep: '두 나라' }],
      },
    },
  },
  case_line: { cue: 'both 가 Spain 과 Italy 의 두 해를 다 묶는데, Spain 의 2019 막대 하나가 5.0 을 넘어선다', evidence: [6], quotes: ['both'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「막대 위 숫자만 맞으면 되겠지.」 이랬죠? // 도표 선지는 숫자에 조건을 붙여요.', '여러분, 이 도표는 여섯 나라의 온라인 판매 비중을 두 해로 나눠 보여 줘요.', '한 나라에 막대가 둘씩, 모두 열두 칸이에요.']),
        cue('intro', 'ability', ['선지마다 어느 나라, 어느 해 칸인지 먼저 정하고 그 숫자만 꺼내요.', '모두, 각각 같은 말이 붙으면 꺼낼 칸 수가 늘어나요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '모두라는 말이 붙은 선지에서 할 일은?', options: ['걸린 칸을 전부 꺼내기', '눈에 띄는 칸 하나만 보기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:6', ['Spain 과 Italy 이야기예요. 두 해 모두라고 했으니 꺼낼 칸이 몇 개예요? //', '넷이에요. Spain 2.0 과 5.4, Italy 1.5 와 3.7.'], 700),
        cue('evidence', 'sentence:6', ['조건은 5.0 아래예요. 네 칸을 하나씩 대 봐요.', '2.0, 1.5, 3.7 은 아래예요. 그런데 Spain 2019 은요? //', '5.4 예요. 5.0 을 넘었어요. 한 칸이 깨지면 진술 전체가 틀려요.'], 700),
        cue('evidence', 'answer', ['세 칸이 맞으니 맞는 말처럼 들렸던 거예요. Spain 2019 막대가 Italy 막대들보다 높다는 것만 봤어도 멈출 수 있었어요.', '조건이 여러 칸에 걸리면 맞는 칸이 아니라 깨지는 칸을 찾아요.', line(E, '2021#25')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '두 나라 두 해를 묶은 진술을 짚어 보세요', accept: [6] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', ['「여섯 나라나 되는데, 하나쯤은 줄었겠지.」', '일 번 고른 친구들, 이랬죠. 범위가 넓으니 의심부터 했어요.', '쌍마다 대 봐요. 10.6 에서 19.7, 9.7 에서 16.5, 5.7 에서 9.9.'], 600),
          cue('eliminate', 'reject:1', ['France 5.4 에서 10.9, Spain 2.0 에서 5.4, Italy 1.5 에서 3.7.', '여섯 쌍이 다 늘었어요. 도표 그대로예요.', '각 나라라는 말이 나오면 쌍을 빠짐없이 적어 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['여섯 나라 모두 2019 쪽이 커요.', '각 나라는 쌍을 다 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:3', ['「UK 가 제일 크다고? 미국 아니었어요?」', '이 번 고른 친구들, 이랬죠. 큰 나라가 클 거라는 짐작이 끼었어요.', '2019 막대만 꺼내요. UK 19.7, U.S. 16.5.'], 600),
          cue('eliminate', 'reject:2', ['19.7 이 여섯 가운데 가장 커요. 값도 막대 위 숫자와 같아요.', '순위 선지는 짐작 말고 그해 막대를 줄 세워요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['2019 최고는 UK 19.7 이에요.', '순위는 그해 막대로만 정해요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:4', ['「2위가 France 였던 것 같은데.」', '삼 번 고른 친구들, 이랬죠. France 가 2019 에 많이 올라서 눈에 띄었어요.', '2019 값을 크기 순으로 세워요. 19.7, 16.5, 10.9.'], 600),
          cue('eliminate', 'reject:3', ['U.S. 16.5 가 UK 다음이에요. France 10.9 는 그 뒤예요. 값도 막대 위 숫자와 같아요.', '많이 오른 막대와 큰 막대는 다른 이야기예요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['2019 이위는 U.S. 16.5 예요.', '오른 폭이 아니라 값으로 줄 세워요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:5', ['「the reverse 가 뭘 뒤집는다는 건지 모르겠어.」', '사 번 고른 친구들, 이랬죠. 뒤집혔다는 말을 따라가다 놓쳤어요.', '2012 은 Netherlands 5.7, France 5.4. Netherlands 가 커요.'], 600),
          cue('eliminate', 'reject:4', ['2019 은 Netherlands 9.9, France 10.9. 이번엔 France 가 커요.', '대소가 실제로 바뀌었으니 맞는 진술이에요.', '반대였다는 말은 두 해의 대소를 따로 적고 비교해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['5.7 대 5.4 에서 9.9 대 10.9 로 뒤집혔어요.', '역전은 두 해를 따로 적어 봐요.'], 400)),
      },
    },
  },
}

items['2021#26'] = {
  type_id: 'R-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '주체', choice: '①', text: '20세기의 가장 영향력 있는 경제학자 중 한 명' },
        { k: '장소', choice: '②', text: '경력 대부분을 University of Chicago 에서' },
        { k: '주체', choice: '③', text: '노벨상은 Knight 가 아니라 그의 학생들 몇 명' },
        { k: '대상', choice: '④', text: 'Risk, Uncertainty and Profit 의 저자' },
        { k: '행동', choice: '⑤', text: '은퇴 뒤에도 teaching · writing 둘 다 활발', off: true },
      ],
      content: '선지 내용 — 은퇴 뒤 가르치는 일을 그만뒀다고 했지만, 지문은 가르치는 일도 계속했다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [8],
    lureSpots: { 1: [0], 2: [2], 3: [3], 4: [4] },
    lureHow: {
      1: '20세기 가장 영향력 있는 경제학자 중 한 명이라는 소개가 그대로 옮겨진 맞는 진술이다',
      2: '여러 대학을 거쳤지만 경력 대부분은 Chicago 에서 보냈다고 따로 적혀 있어 맞는 진술이다',
      3: '노벨상을 받은 것은 Chicago 의 학생 몇 명이고 선지도 학생을 주체로 써서 맞는 진술이다',
      4: 'Risk, Uncertainty and Profit 의 저자로 알려졌다는 문장이 그대로라 맞는 진술이다',
    },
    frame: '병렬 두 일 가운데 하나가 뒤집힌 진술',
    cue: '은퇴 뒤 문장은 teaching 과 writing 을 and 로 묶어 둘 다 활발했다고 한다',
    pairs: {
      answer: [
        { from: 'After retiring in 1952', to: '은퇴 후 — 때는 같음', k: '때' },
        { from: 'remained active in teaching', to: '가르치는 일은 하지 않고 — 반대', k: '행동' },
        { from: 'and writing', to: '글 쓰는 일 — 같음', k: '행동' },
      ],
      lures: {
        1: [{ from: 'one of the most influential economists', to: '가장 영향력 있는 경제학자 중 한 명', k: '주체', kind: '참 진술', keep: '20세기' }],
        2: [{ from: 'spent most of his career', to: '경력의 대부분', k: '장소', kind: '참 진술', keep: 'University of Chicago' }],
        3: [{ from: 'Some of his students', to: '학생들 중 몇 명', k: '주체', kind: '참 진술', keep: '노벨상' }],
        4: [{ from: 'known as the author', to: '저자로 알려짐', k: '대상', kind: '참 진술', keep: '책 제목' }],
      },
    },
  },
  case_line: { cue: '은퇴 뒤에도 teaching 과 writing 을 함께 활발히 했으니, 가르치는 일을 그만뒀다는 말과 부딪힌다', evidence: [8], quotes: ['teaching', 'writing'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「경제학자 이야기라 어려운 말이 많아요.」 이랬죠? // 일치 문제는 어려운 말보다 성분을 봐요.', '여러분, 이 글은 한 경제학자의 학위, 대학, 학생, 책, 사상, 은퇴 뒤를 차례로 말해요.']),
        cue('intro', 'ability', ['선지 하나를 읽으면 그 이야기가 있는 문장으로 가서 누가, 무엇을, 언제를 대요.', 'and 로 두 가지를 묶은 문장이면 두 쪽을 다 확인해요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '두 가지를 and 로 묶은 문장에서 할 일은?', options: ['양쪽을 다 선지와 대기', '앞쪽만 보고 넘기기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:8', ['은퇴 이야기 문장으로 가요. 1952 년에 은퇴했어요. 그 뒤에 뭘 했어요? //', en('remained active in teaching and writing'), '가르치는 일과 쓰는 일, 둘 다 계속했어요.'], 700),
        cue('evidence', 'sentence:8', ['선지는 쓰는 일에 전념했다고 해요. 여기까진 맞아요.', '그런데 가르치는 일은 하지 않았대요. 지문은요? // 가르치는 일도 활발했어요.', '두 일 가운데 한쪽만 거꾸로 뒤집혔어요.'], 700),
        cue('evidence', 'answer', ['은퇴 시점과 글쓰기는 맞으니 끝까지 안 보면 그냥 넘어가요.', '학위, 대학, 학생, 책을 말한 넷은 문장마다 그대로 옮겨졌어요.', line(E, '2021#26')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '은퇴 뒤 한 일이 적힌 문장을 짚어 보세요', accept: [8] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', ['「가장 영향력 있다니, 너무 센 말 아닌가?」', '일 번 고른 친구들, 이랬죠. 최상급이 붙어서 의심했어요.', '첫머리 소개 문장을 봐요.', en('one of the most influential economists'), '그중 한 명이라고 했어요.'], 600),
          cue('eliminate', 'reject:1', ['선지도 중 한 명이라고 했어요. 범위까지 같아요.', '최상급 선지는 of 뒤 범위가 같은지만 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['영향력 있는 경제학자 중 한 명, 지문 그대로예요.', '최상급은 범위를 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「Cornell, Iowa, Chicago 세 곳에서 가르쳤는데, 대부분이 Chicago?」', '이 번 고른 친구들, 이랬죠. 대학이 셋이라 헷갈렸어요.', '그 뒤 문장이 따로 말해요. 경력 대부분은 Chicago 였다고요.'], 600),
          cue('eliminate', 'reject:2', ['여러 곳을 거친 것과 대부분을 보낸 곳은 다른 정보예요. 선지는 뒤쪽을 말했어요.', '대부분, 주로 같은 말은 그 말이 들어 있는 문장에서 찾아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['경력 대부분은 Chicago 라고 따로 적혀 있어요.', '대부분은 그 말이 있는 문장으로 가요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「노벨상을 Knight 가 받은 거 아니었어요?」', '삼 번 고른 친구들, 이랬죠. 인물 글이니 상도 그 사람 거라고 봤어요.', '상 받은 사람이 누구예요? //', en('Some of his students'), '그의 학생 몇 명이에요.'], 600),
          cue('eliminate', 'reject:3', ['선지도 그의 학생들 중 몇 명이라고 했어요. 주체가 같아요.', '상 이야기는 누가 받았는지 주어부터 짚어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['노벨상은 그의 학생들이 받았어요. 선지와 같아요.', '상은 주어부터 봐요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', ['「책이 두 권 나와서 어느 게 저자 책인지 헷갈려요.」', '사 번 고른 친구들, 이랬죠.', '저자로 알려진 책 문장을 봐요. 제목이 Risk, Uncertainty and Profit 이에요.'], 600),
          cue('eliminate', 'reject:4', ['다른 책 The Economic Organization 도 그가 썼어요. 그건 경제학 입문서예요.', '선지 제목은 저자로 알려진 앞 책과 같아요.', '책 제목 선지는 제목 낱말을 하나씩 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['Risk, Uncertainty and Profit 의 저자, 맞아요.', '책 제목은 낱말마다 대요.'], 400)),
      },
    },
  },
}

items['2021#27'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '조건', choice: '①', text: 'Payment — only by credit card' },
        { k: '숫자', choice: '②', text: 'Fee — Free for the first 30 minutes' },
        { k: '방식', choice: '③', text: 'Use — scan the QR code' },
        { k: '조건', choice: '④', text: 'Use — Helmets are not provided', off: true },
        { k: '방식', choice: '⑤', text: 'Return — pressing the OK button' },
      ],
      content: '선지 내용 — 헬멧은 제공되지 않는다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [3],
    lureSpots: { 1: [2], 2: [3], 3: [3], 5: [4] },
    lureHow: {
      1: '결제는 신용 카드로만 할 수 있다는 줄이 only 까지 그대로라 맞는 진술이다',
      2: '요금 줄에 처음 30분 무료가 그대로 있어 맞는 진술이다',
      3: '이용 줄에 자전거를 골라 QR 코드를 스캔한다고 있어 맞는 진술이다',
      5: '반납 줄에 자전거의 OK 버튼을 눌러 반납을 마친다고 있어 맞는 진술이다',
    },
    frame: '부정어 하나가 빠진 진술',
    cue: '이용 항목에 헬멧 줄이 따로 있고, are not 이 제공을 부정한다',
    pairs: {
      answer: [
        { from: 'Helmets', to: '헬멧 — 대상은 같음', k: '대상' },
        { from: 'are not provided', to: '제공된다 — 부정이 빠짐', k: '극성' },
      ],
      lures: {
        1: [{ from: 'only by credit card', to: '신용 카드 결제만', k: '조건', kind: '참 진술', keep: 'only' }],
        2: [{ from: 'Free for the first 30 minutes', to: '처음 30분 무료', k: '숫자', kind: '참 진술', keep: '요금' }],
        3: [{ from: 'scan the QR code', to: 'QR 코드 스캔', k: '방식', kind: '참 진술', keep: '이용' }],
        5: [{ from: 'pressing the OK button', to: 'OK 버튼 누르기', k: '방식', kind: '참 진술', keep: '반납' }],
      },
    },
  },
  case_line: { cue: '이용 항목의 헬멧 줄에 not 이 붙어 있어, 헬멧을 받을 수 있다는 말과 정반대다', evidence: [3], quotes: ['not'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「자전거 빌리는 안내문, 상식대로 읽으면 되겠지.」 이랬죠? // 상식 말고 줄을 봐요.', '여러분, 이 안내문은 빌리기, 요금, 이용, 반납 네 항목으로 나뉘어요.']),
        cue('intro', 'ability', ['선지를 읽으면 어느 항목 이야기인지 먼저 붙이고, 그 항목 줄을 하나씩 대요.', '짧은 줄일수록 not, only 같은 작은 말이 뜻을 정해요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '짧은 안내 줄에서 놓치기 쉬운 것은?', options: ['not · only 같은 작은 말', '항목 제목'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:3', ['이용 항목을 봐요. 자전거를 골라 QR 코드를 찍는 줄이 먼저 나와요.', '그다음 줄이 헬멧이에요. 헬멧을 줘요? //', en('Helmets are not provided'), '안 줘요.'], 700),
        cue('evidence', 'sentence:3', ['선지는 헬멧이 제공된다고 했어요. 대상은 같고 not 하나만 빠졌어요.', '자전거를 빌리면 헬멧도 줄 거라는 상식이 이 not 을 덮어 버려요.'], 700),
        cue('evidence', 'answer', ['결제, 요금, 스캔, 반납을 말한 넷은 항목 줄과 그대로 맞았어요.', '안내문 일치는 상식이 아니라 줄에 적힌 말로만 판단해요.', line(E, '2021#27')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '헬멧 이야기가 있는 항목을 짚어 보세요', accept: [3] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', ['「신용 카드만이라니, 현금도 되지 않을까?」', '일 번 고른 친구들, 이랬죠. 결제 수단이 하나뿐이라 의심했어요.', '빌리기 항목 끝 줄을 봐요.', en('only by credit card'), 'only 가 있어요.'], 600),
          cue('eliminate', 'reject:1', ['선지의 만이 only 와 맞아요. 그대로예요.', '선지에 만, 오직이 있으면 안내문에서 only 를 찾아 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['결제는 only 신용 카드, 선지와 같아요.', '만은 only 와 짝지어요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:3', ['「30분 무료였나, 1달러였나.」', '이 번 고른 친구들, 이랬죠. 요금 줄에 숫자가 둘이라 섞였어요.', '처음 30분은 무료, 그다음 30분마다 1달러예요.'], 600),
          cue('eliminate', 'reject:2', ['선지는 처음 30분이 무료라고만 했어요. 요금 줄 앞쪽과 같아요.', '숫자가 둘인 줄은 숫자마다 붙은 조건을 따로 적어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['처음 30분 무료, 요금 줄 그대로예요.', '숫자마다 조건을 붙여요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「앱으로 등록한다고 했는데 QR 코드는 어디서 나왔지?」', '삼 번 고른 친구들, 이랬죠. 빌리기와 이용 항목을 섞었어요.', '이용 항목 첫 줄을 봐요.', en('scan the QR code'), '자전거에 붙은 코드를 찍어요.'], 600),
          cue('eliminate', 'reject:3', ['앱은 등록, QR 코드는 이용이에요. 선지는 이용을 말했으니 맞아요.', '방법 선지는 어느 항목의 방법인지 이름표부터 붙여요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['이용할 때 자전거의 QR 코드를 찍어요.', '방법은 항목 이름표부터 붙여요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:4', ['「반납은 앱에서 하는 거 아닌가?」', '오 번 고른 친구들, 이랬죠. 앱이 자주 나와서 반납도 앱일 거라 봤어요.', '반납 항목 끝 줄을 봐요.', en('pressing the OK button'), '자전거 버튼이에요.'], 600),
          cue('eliminate', 'reject:5', ['앱은 반납 장소를 보여 줄 뿐이에요. 마무리는 자전거 버튼이라 선지와 같아요.', '반납 선지는 어디로, 어떻게 두 줄을 나눠 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['반납은 자전거의 OK 버튼으로 마쳐요.', '장소 줄과 방법 줄을 나눠요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
