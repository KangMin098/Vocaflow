// scripts/csat/bundle-drain/M2606/part2.cjs — M2606 25~31 item-v1 작성본(값은 지문 · 최신 발행 분석에서만)
// 25 · 26 · 27 은 최신 분석에 오답 함정 이름이 비어 있어(25 는 ①만 있음) 도장 없는 문항(noStamp)으로 쓴다.
// 25 도표 값: 분석 choice_analysis 의 확인값 — 네덜란드 64 · 65, 독일 52 · 60, 2022 스페인 49, 이탈리아 42 · 36, 그리스 17 · 17
const { en, cue, frag, LINE, pick } = require('./common.cjs')
const items = {}

// ── M2606#25 R-CHART (noStamp) ─────────────────────────────────
items['M2606#25'] = {
  type_id: 'R-CHART',
  noStamp: true,
  note: {
    roles: ['intro', 'choice', 'choice', 'choice', 'choice', 'choice'],
    evidence: [4],
    frame: '비교 방향 하나만 뒤집힌 진술',
    lureSpots: { 1: [1], 2: [2], 3: [3], 5: [5] },
    lureHow: {
      1: '네덜란드는 2016년 64, 2022년 65로 두 해 모두 다른 나라보다 높아 맞는 진술이다',
      2: '독일은 2016년 52에서 2022년 60으로 올라 맞는 진술이다',
      3: '2022년 스페인 49는 독일 60보다 낮아 맞는 진술이다',
      5: '그리스는 두 해 모두 17로 20보다 작아 맞는 진술이다',
    },
    pairs: {
      answer: [
        { from: 'in 2016 was lower than', to: '2016년 42 · 2022년 36', k: '비교 방향' },
        { from: 'In Italy', to: '이탈리아 막대 두 개', k: '범주' },
      ],
      lures: {
        1: [{ from: '64 · 65 가 각 해 최고', to: 'the highest in each year', k: '순위', kind: '값과 일치', keep: 'Netherlands' }],
        2: [{ from: '52 → 60', to: 'higher than that in 2016', k: '비교', kind: '값과 일치', keep: 'Germany' }],
        3: [{ from: '49 < 60', to: 'lower in Spain than in Germany', k: '비교', kind: '값과 일치', keep: 'In 2022' }],
        5: [{ from: '17 · 17', to: 'less than 20', k: '기준값', kind: '값과 일치', keep: 'Greece' }],
      },
    },
    typeScene: {
      kind: 'calc',
      source: 'chart',
      rows: [
        { choice: '네덜란드가 두 해 모두 최고', cat: '각 해 · 다섯 나라', unit: '%', value: '64 · 65', how: '두 해 모두 다른 나라보다 크다 — 맞다' },
        { choice: '독일 2022 > 2016', cat: '독일 · 두 해', unit: '%', value: '52 · 60', how: '60 > 52 — 맞다' },
        { choice: '2022 스페인 < 독일', cat: '2022 · 스페인 · 독일', unit: '%', value: '49 · 60', how: '49 < 60 — 맞다' },
        { choice: '이탈리아 2016 < 2022', cat: '이탈리아 · 두 해', unit: '%', value: '42 · 36', how: '42 > 36 — 방향이 거꾸로', off: true },
        { choice: '그리스 두 해 모두 20 미만', cat: '그리스 · 두 해', unit: '%', value: '17 · 17', how: '17 < 20 — 맞다' },
      ],
      content: '선지 내용 — 이탈리아는 2016년이 더 높은데, 낮았다고 한다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
  },
  case_line: {
    cue: '이탈리아 막대는 2016년 42, 2022년 36인데 진술은 was lower than that in 2022 로 방향을 뒤집었다',
    evidence: [4],
    quotes: ['was lower than that in 2022'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 도표 문제는 눈대중으로 넘기면 꼭 하나를 놓쳐요.',
        '이 도표는 다섯 나라 성인이 교육과 훈련에 참여한 비율이에요. 해는 2016과 2022, 두 개.',
      ]),
      cue('intro', 'ability', [
        '선지마다 어느 나라, 어느 해인지 먼저 고르고요.',
        '그다음 숫자를 직접 대서 크다, 작다를 확인해 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:0', [
          en('in 2016 and 2022'),
          '막대는 나라마다 둘씩. 비교는 늘 같은 나라 안, 또는 같은 해 안에서 해요.',
'선지마다 그 둘 중 어느 비교인지 먼저 정하세요.',
        ], 500),
        cue('evidence', 'sentence:4', [
          '이탈리아를 봐요.',
          en('in 2016 was lower than'),
          '2016년이 더 낮았다는 진술이에요.',
          '값은? // 2016년 42, 2022년 36.',
        ], 700),
        cue('evidence', 'answer', [
          '42가 36보다 크죠. 실제로는 2016년이 여섯 높아요.',
'진술은 2016년이 낮고 2022년이 높다고 해요. 숫자와 정반대 방향이에요.',
'나라도 맞고 해도 맞는데, lower 한 낱말만 거꾸로 섰어요.',
          '비교 방향 하나만 거꾸로 쓴 진술, 사 번이 일치하지 않아요.',
          LINE['R-CHART'],
        ], 900),
      ],
      pauses: [pick([4], '숫자를 대 보면 방향이 거꾸로인 진술을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', [
            '일 번은 각 해에 가장 높다는 순위 진술이에요.',
            en('the highest in each year'),
            '네덜란드는 2016년 64, 2022년 65.',
          ], 600),
          cue('eliminate', 'reject:1', [
            '같은 해 다른 나라 중 제일 큰 독일이 52, 60이에요.',
            '두 해 다 네덜란드가 위예요.',
'각 해마다라는 말이 붙으면 해를 하나씩 따로 확인해야 해요. 2016년도, 2022년도.',
'둘 다 통과했으니 일치하는 선지로 지워요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['네덜란드 64, 65가 두 해 모두 맨 위예요. 독일보다 높아요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', [
            '이 번은 독일 안에서 두 해를 견줘요.',
            en('in 2022 was higher than'),
            '독일은 2016년 52, 2022년 60.',
          ], 600),
          cue('eliminate', 'reject:2', [
            '60이 52보다 크니 2022년이 높다, 그대로 맞아요.',
            '같은 나라 안 비교는 막대 두 개만 보면 돼요. 오른쪽이 더 길죠.',
            '비교 말 higher 와 숫자 방향이 같은 쪽이에요.',
'여덟 늘었으니 오른 폭도 분명하죠.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['독일은 52에서 60으로 올랐어요. 2022년이 더 높아요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', [
            '삼 번은 같은 해 두 나라 비교예요.',
            en('lower in Spain than in Germany'),
            '2022년 스페인 49, 독일 60.',
          ], 600),
          cue('eliminate', 'reject:3', [
            '49가 60보다 작으니 스페인이 낮아요.',
            '해를 2022로 먼저 고정하고 대면 금방 보여요.',
            '여기서 2016년 막대를 보면 헷갈려요. 문장이 정한 해만 봐요.',
'나라 두 개, 해 하나. 그 칸만 읽으면 끝이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['그 해 스페인은 49, 독일보다 열하나 낮아요. 진술대로예요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:5', [
            '오 번은 기준값 20과 견주는 진술이에요.',
            en('less than 20'),
            '그리스는 두 해 모두 17.',
          ], 600),
          cue('eliminate', 'reject:5', [
            'In each year listed, 해마다라는 조건이니 둘 다 확인해야 해요.',
            '17, 17, 둘 다 20 아래예요.',
            '한 해라도 20을 넘었으면 틀렸겠지만, 두 해 모두 기준 아래예요.',
'다섯 나라 중 가장 낮은 막대이기도 해요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['그리스는 두 해 다 17, 기준값 20에 셋씩 못 미쳐요.'], 400)),
      },
    },
  },
}

// ── M2606#26 R-FACT (noStamp) ──────────────────────────────────
items['M2606#26'] = {
  type_id: 'R-FACT',
  noStamp: true,
  note: {
    evidence: [3],
    support: [2],
    frame: '대상 성분 하나가 옆 문장 것과 바뀐 진술',
    lureSpots: { 1: [1], 3: [5], 4: [7], 5: [9] },
    lureHow: {
      1: '중학생 때 Albert Einstein 을 만났다는 문장과 때 · 대상이 같아 맞는 진술이다',
      3: 'Harlem 에서 과학 교육 프로그램을 이끌었다는 문장과 장소 · 행동이 같아 맞는 진술이다',
      4: '1990년에 The Process of Knowing 을 냈다는 문장과 해 · 책 제목이 같아 맞는 진술이다',
      5: '과학 교육 분야의 이끄는 인물로 기억되었다는 마지막 문장과 같아 맞는 진술이다',
    },
    pairs: {
      answer: [
        { from: 'in science education', to: '동물학으로', k: '대상' },
        { from: 'doctorate degree', to: '박사 학위', k: '학위' },
        { from: 'zoology', to: '석사 학위에 붙은 말', k: '자리' },
      ],
      lures: {
        1: [{ from: 'middle school student', to: '중학생', k: '때', kind: '그대로 일치', keep: 'Albert Einstein' }],
        3: [{ from: 'directed a science education program', to: '감독했다', k: '행동', kind: '그대로 일치', keep: 'Harlem' }],
        4: [{ from: 'In 1990, she published', to: '1990년에 출판', k: '때', kind: '그대로 일치', keep: 'The Process of Knowing' }],
        5: [{ from: 'one of the leading figures', to: '선도적인 인물', k: '평가', kind: '그대로 일치', keep: 'science education' }],
      },
    },
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '때', choice: '①', text: '중학생 때 Einstein 을 만났다' },
        { k: '대상', choice: '②', text: '1964 박사는 과학 교육 — 동물학은 석사', off: true },
        { k: '장소', choice: '③', text: 'Harlem 의 과학 교육 프로그램을 이끌었다' },
        { k: '때', choice: '④', text: '1990년에 책을 냈다' },
        { k: '평가', choice: '⑤', text: '과학 교육의 이끄는 인물로 기억되었다' },
      ],
      content: '선지 내용 — 박사 학위의 분야를 석사 학위의 분야로 바꿨다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
  },
  case_line: {
    cue: '1964년 박사 학위는 in science education 이고, 동물학은 그 앞 석사 학위에 붙은 분야다',
    evidence: [3],
    quotes: ['in science education'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 인물 일치 문제는 선지 순서대로 지문을 따라가면 돼요.',
        '이 글은 과학 교육자 한 사람의 일생이에요. 학위가 두 번 나와요.',
      ]),
      cue('intro', 'ability', [
        '선지 하나를 읽으면 그 문장으로 가서, 언제, 무엇을, 어디서를 한 칸씩 대 봅시다.',
        '해와 분야가 서로 다른 문장에 있을 때 특히 조심하고요.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:2', [
          en('a master’s degree in zoology'),
          '1954년, 버클리에서 받은 건 석사. 분야는 동물학.',
        ], 600),
        cue('evidence', 'sentence:3', [
          '그다음 1964년.',
          en('her doctorate degree in science education'),
          '박사 학위 분야는 과학 교육이에요.',
'학교도 달라요. 석사는 버클리, 박사는 스탠퍼드.',
'학위 둘이 나란히 있으니 해, 학위, 분야를 짝지어 두세요.',
        ], 700),
        cue('evidence', 'answer', [
          '선지는 1964년 박사 학위에 동물학을 붙였어요. 앞 문장 석사의 분야를 옮겨 온 거죠.',
          '해와 학위는 맞고 분야 한 칸이 틀린 이 번이 답이에요.',
          LINE['R-FACT'],
        ], 900),
      ],
      pauses: [pick([3], '1964년에 받은 학위의 분야가 나온 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', [
            '일 번은 만난 때를 말해요.',
            en('she was a middle school student'),
            '중학생 때 Einstein 을 만났대요. 선지와 그대로예요.',
            '그 만남에서 과학을 공부할 마음을 얻었다는 말까지 붙어 있죠.'
          ], 600),
          cue('eliminate', 'reject:1', ['때도 대상도 같으니 지우고 넘어가요.', '때를 묻는 선지는 학생, 해, 나이 같은 말을 문장에서 바로 찾으면 빨라요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['중학생 시절 Einstein 과 만났다는 문장 그대로예요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:5', [
            '삼 번은 장소와 행동이에요.',
            en('directed a science education program'),
            '이끌었다는 directed, 그리고 in Harlem.',
'일생 가운데 언제였는지는 During her career, 경력 동안이라고만 해요.',
          ], 600),
          cue('eliminate', 'reject:3', ['감독했다와 directed 가 맞물리고 장소도 같아요.', '행동 칸과 장소 칸, 두 칸을 다 대 봤으니 이 선지는 지워요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['Harlem 에서 과학 교육 프로그램을 이끌었어요. 일치해요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:7', [
            '사 번은 해와 책 제목이에요.',
            en('In 1990, she published'),
            '1990년, 책 제목도 선지와 똑같아요.',
'제목은 영어 그대로 옮겨 왔으니 철자만 확인하면 돼요.',
          ], 600),
          cue('eliminate', 'reject:4', ['숫자가 들어간 선지는 해를 꼭 대 보세요. 여기는 1990 그대로예요.', '이 글엔 해가 넷이나 나와요. 1954, 1964, 1990, 1996. 섞이기 쉬워요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['1990년에 낸 책이 맞아요. 해도 제목도 지문과 그대로예요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:9', [
            '오 번은 마지막 평가예요.',
            en('one of the leading figures'),
            '과학 교육 분야의 이끄는 인물로 기억됐대요.',
'첫 문장의 과학 교육 업적과도 이어져요.',
          ], 600),
          cue('eliminate', 'reject:5', ['선도적인 인물과 leading figures, 분야도 같아요.', '세상을 떠난 1996년의 평가라는 것까지 확인하면 끝이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['과학 교육의 leading figures 로 기억됐어요. 그대로예요.'], 400)),
      },
    },
  },
}

// ── M2606#27 R-NOTICE (noStamp) ────────────────────────────────
items['M2606#27'] = {
  type_id: 'R-NOTICE',
  noStamp: true,
  note: {
    evidence: [3],
    frame: '금지(do not)를 의무로 뒤집은 진술',
    lureSpots: { 1: [1], 2: [1], 3: [1], 4: [2] },
    lureHow: {
      1: 'Theme 항목이 한옥의 아름다움이라 맞는 진술이다',
      2: 'Applicants 항목이 예술가와 사회적 기업이라 맞는 진술이다',
      3: 'Benefit 항목이 한옥 마을 기념품점 판매라 맞는 진술이다',
      4: 'Schedule 의 Application 줄이 웹사이트에서 양식을 내려받으라고 해 맞는 진술이다',
    },
    pairs: {
      answer: [
        { from: 'do not send it by post', to: '우편으로 제출해야 한다', k: '방법' },
        { from: 'Bring the product in person', to: '직접 가져온다', k: '방법' },
      ],
      lures: {
        1: [{ from: 'The beauty of Hanok', to: '한옥의 아름다움', k: '주제', kind: '그대로 일치', keep: 'Theme' }],
        2: [{ from: 'Artists and social enterprises', to: '예술가와 사회적 기업', k: '대상', kind: '그대로 일치', keep: 'Applicants' }],
        3: [{ from: 'Hanok village souvenir shops', to: '한옥 마을 기념품점', k: '혜택', kind: '그대로 일치', keep: 'Selected products' }],
        4: [{ from: 'Download the application form', to: '양식을 다운로드', k: '방법', kind: '그대로 일치', keep: 'website' }],
      },
    },
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '주제', choice: '①', text: 'Theme — 한옥의 아름다움' },
        { k: '대상', choice: '②', text: 'Applicants — 예술가 · 사회적 기업' },
        { k: '혜택', choice: '③', text: '선정 작품은 한옥 마을 기념품점에서 판매' },
        { k: '방법', choice: '④', text: '신청 양식은 웹사이트에서 내려받기' },
        { k: '방법', choice: '⑤', text: '작품은 직접 가져오고 우편은 안 된다', off: true },
      ],
      content: '선지 내용 — 우편 금지를 우편 의무로 뒤집었다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
  },
  case_line: {
    cue: '작품은 사무실로 직접 가져오라 하고 do not send it by post 로 우편을 막아 두었다',
    evidence: [3],
    quotes: ['do not send it by post'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 안내문은 항목 이름이 길잡이예요. 주제, 응모 대상, 혜택, 일정.',
        '이 안내문은 한옥에서 영감을 얻은 문화 상품 공모전이에요.',
      ]),
      cue('intro', 'ability', [
        '선지가 어느 항목 이야기인지 먼저 정하고, 그 줄만 읽어서 맞대요.',
        '특히 not 이 붙은 줄은 허용인지 금지인지 꼭 짚고 가요.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:3', [
          '일정표의 작품 제출 줄이에요. 7월 14일부터 18일.',
          en('Bring the product in person'),
          '사무실로 직접 가져오래요. 그리고 바로 뒤.',
          en('do not send it by post'),
          '우편으로는 보내지 말래요.',
'직접 가져오기는 해야 할 일, 우편은 하지 말 일. 허용과 금지가 한 줄에 같이 있어요.',
        ], 800),
        cue('evidence', 'answer', [
          '선지는 우편으로 내야 한다, 금지를 의무로 뒤집었죠.',
          '방법 한 칸이 거꾸로 된 오 번이 일치하지 않아요.',
'not 하나가 의무가 되느냐 금지가 되느냐를 가르죠.',
          LINE['R-NOTICE'],
        ], 900),
      ],
      pauses: [pick([3], '작품을 어떻게 내는지 말하는 줄을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', [
            '일 번은 주제 항목.',
            en('The beauty of Hanok'),
            '한옥의 아름다움, 선지와 그대로예요.',
'공모전 이름에 붙은 한옥과도 같은 쪽이죠.',
          ], 600),
          cue('eliminate', 'reject:1', ['항목 이름 Theme 에서 바로 찾았죠. 지워요.', '안내문 맨 위 세 항목, 주제, 대상, 혜택이 한 줄에 몰려 있어요. 차례로 대면 돼요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['Theme 줄에 한옥의 아름다움이라고 적혀 있어요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:1', [
            '이 번은 누가 낼 수 있느냐예요.',
            en('Artists and social enterprises'),
            '예술가와 사회적 기업, 둘 다 들어 있어요.',
'학생이나 일반인 같은 다른 대상은 적혀 있지 않아요.',
          ], 600),
          cue('eliminate', 'reject:2', ['응모 대상 줄과 그대로 겹쳐요.', '대상 선지는 빠진 사람이 없는지도 봐요. 둘 다 있으니 통과예요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['Applicants 줄에 예술가와 사회적 기업, 두 대상이 다 있어요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:1', [
            '삼 번은 혜택이에요.',
            en('Hanok village souvenir shops'),
            '선정된 작품은 한옥 마을 기념품점에서 팔린대요.',
'실용적인 상품을 디자인하라는 첫 줄과도 맞물려요.',
          ], 600),
          cue('eliminate', 'reject:3', ['Benefit 줄의 판매 장소가 선지와 같아요. 일치해요.', '선정된 작품만이라는 조건도 선지에 그대로 살아 있어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['선정 작품을 기념품점에서 판다는 혜택, 그대로예요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:2', [
            '사 번은 신청 방법이에요.',
            en('Download the application form'),
            '양식은 웹사이트에서 내려받아 채워서 올리래요.',
'받는 곳도 올리는 곳도 웹사이트예요.',
          ], 600),
          cue('eliminate', 'reject:4', ['어디서 받느냐까지 같아요.', '신청 기간 6월 10일부터 15일은 선지에 없으니 따질 필요가 없죠. 지워요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['신청 양식은 웹사이트에서 내려받아요. 일치해요.'], 400)),
      },
    },
  },
}

// ── M2606#28 R-NOTICE ──────────────────────────────────────────
items['M2606#28'] = {
  type_id: 'R-NOTICE',
  note: {
    evidence: [2],
    frame: '일치하는 것 — 항목마다 숫자 · 조건을 맞댄다',
    lureSpots: { 1: [1], 3: [3], 4: [4], 5: [4] },
    lureHow: {
      1: '9시 시작은 맞게 두고, 11시 30분에 끝나는 일정을 세 시간으로 늘렸다',
      3: '예약이 필요하다는 줄을 예약하지 않아도 된다는 말로 뒤집었다',
      4: '참가비 20달러는 맞게 두고, 괄호 안 not 을 지워 점심이 들어 있다고 했다',
      5: '맨 먼저 다 마친 한 사람만 받는 메달을 참가자 모두에게로 넓혔다',
    },
    pairs: {
      answer: [
        { from: 'Start the first mission', to: '첫 번째 미션을 시작한다', k: '행동' },
        { from: 'at the main gate', to: '정문에서', k: '장소' },
      ],
      lures: {
        1: [{ from: '11:30 a.m.', to: '3시간', k: '숫자', kind: '숫자 바뀜', keep: '9시 시작' }],
        3: [{ from: 'reservation is required', to: '예약하지 않아도 된다', k: '조건', kind: '조건 뒤집힘', keep: 'Online' }],
        4: [{ from: 'lunch not included', to: '점심 포함', k: '조건', kind: 'not 지움', keep: '$20' }],
        5: [{ from: 'Only the first participant', to: '모든 참가자', k: '대상', kind: '대상 넓힘', keep: 'medal' }],
      },
    },
    typeScene: {
      kind: 'calc',
      source: 'notice',
      rows: [
        { choice: '①', cat: '일시', unit: '진행 시간', value: '9:00 a.m.—11:30 a.m.', how: '2시간 30분 ≠ 3시간', off: true },
        { choice: '②', cat: '진행 방법', unit: '첫 미션 장소', value: 'Start the first mission at the main gate', how: '정문 = 정문' },
        { choice: '③', cat: '예약', unit: '필요 여부', value: 'Online reservation is required', how: '필요 ↔ 필요 없다', off: true },
        { choice: '④', cat: '참가비', unit: '점심 포함', value: 'lunch not included', how: '불포함 ↔ 포함', off: true },
        { choice: '⑤', cat: '메달', unit: '받는 사람', value: 'Only the first participant', how: '한 명 ↔ 모두', off: true },
      ],
      content: '선지 내용 — 첫 미션은 정문에서 시작한다',
      pick: '일치하는 것을 찾는다 → 이 선지가 답',
    },
  },
  case_line: {
    cue: '진행 방법 줄이 지도를 받은 다음 첫 미션을 at the main gate 에서 시작하라고 출발 장소를 정해 둔다',
    evidence: [2],
    quotes: ['at the main gate'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 이번엔 일치하는 것을 골라요. 넷은 어딘가 틀렸다는 뜻이죠.',
        '과학 게임 대회 안내문이에요. 시간, 진행 방법, 예약, 참가비, 메달 줄이 있어요.',
      ]),
      cue('intro', 'ability', [
        '숫자는 직접 계산하고, 괄호와 Only 같은 작은 말까지 맞대 봅시다.',
'틀린 넷을 지우고 남는 하나가 답이에요.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:1', [
          '시간부터. 오전 9시에 시작해 11시 30분에 끝나요.',
          '두 시간 반이에요. 세 시간이 아니죠.',
        ], 500),
        cue('evidence', 'sentence:2', [
          '진행 방법 줄. 지도를 내려받고, 그다음.',
          en('Start the first mission'),
          '어디서? // 정문에서.',
          '다섯 미션을 다 마치면 다시 정문으로 돌아오래요.',
        ], 700),
        cue('evidence', 'sentence:4', [
          '참가비 20달러, 점심은 빠져 있고, 메달은 맨 먼저 끝낸 사람만.',
'예약 줄은 required, 온라인 예약이 꼭 있어야 해요.',
        ], 500),
        cue('evidence', 'answer', [
          '나머지 넷이 다 걸리고, 출발 장소가 그대로 맞는 건 이 번이에요.',
          LINE['R-NOTICE'],
        ], 900),
      ],
      pauses: [pick([2], '첫 미션을 어디서 시작하는지 말하는 줄을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', [
            '일 번 고른 친구들, 시작 시각이 맞아서 안심했죠.',
            en('11:30 a.m.'),
            '끝을 대충 정오로 잡으면 세 시간이 나와요.',
          ], 600),
          cue('eliminate', 'reject:1', [
            '직접 빼 보면 9시부터 11시 반, 두 시간 반이에요.',
            '끝나는 시각을 직접 읽지 않으면 놓쳐요.',
'앞이 맞아서 뒤까지 믿게 만든 부분 사실이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['9시에서 11시 반, 두 시간 반이에요. 부분 사실.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', [
            '삼 번은 지도만 받으면 그냥 참여하는 것처럼 느껴져서 골라요.',
            en('Online reservation is required'),
            '근데 required, 꼭 해야 한대요.',
          ], 600),
          cue('eliminate', 'reject:3', [
            '지도를 받는 것과 예약하는 것은 따로예요. 둘 다 해야 하죠.',
'예약 줄은 짧지만 조건은 분명해요.',
'필요하다를 필요 없다로 뒤집었어요. 반대 진술이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['온라인 예약은 required, 반드시 해 둬야 해요. 반대 진술.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', [
            '사 번은 괄호 안을 대충 읽으면 걸려요.',
            en('lunch not included'),
            '20달러는 맞아요. 근데 괄호 안에 not 이 있죠.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '점심과 included 만 보고 포함으로 읽은 거예요.',
'괄호는 작아도 조건이 들어 있는 자리예요.',
'점심은 따로 챙겨야 하는 거죠.',
            '작은 not 하나를 놓치게 한 어휘 함정이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['괄호 안 not included, 점심은 참가비에 빠져요. 어휘 함정.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:4', [
            '오 번은 메달 얘기만 보고 골라요.',
            en('Only the first participant'),
            '근데 맨 앞에 Only, 그리고 the first 예요.',
          ], 600),
          cue('eliminate', 'reject:5', [
            '다섯 미션을 가장 먼저 마친 한 사람만 받아요.',
'다 마치기만 하면 받는 게 아니라, 순서까지 맨 앞이어야 해요.',
            '한 명을 전원으로 넓혔죠. 범위 과대예요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['메달은 맨 먼저 다 끝낸 한 사람만 받아요. 범위 과대.'], 400)),
      },
    },
  },
}

// ── M2606#29 R-GRAMMAR ─────────────────────────────────────────
items['M2606#29'] = {
  type_id: 'R-GRAMMAR',
  note: {
    roles: ['claim', 'example', 'support', 'support', 'support', 'support', 'claim', 'support', 'support'],
    evidence: [5],
    frame: '가목적어 it + 형용사 + for 의미상 주어 → to 부정사',
    lureSpots: { 1: [0], 2: [2], 4: [7], 5: [8] },
    lureHow: {
      1: '수일치 — 주어는 복수 Changes 이고 in the degree of closeness 는 전치사구라 are 가 맞다',
      2: '보어 자리 — make + 목적어 + 보어 구조에서 보어는 형용사라 real 이 맞다',
      4: '분사 후치수식 — settings 는 떨어뜨려진 쪽이라 과거분사 distanced 가 맞다',
      5: '태 — 폭력은 떼어지는 쪽이라 be + 과거분사 removed 가 맞다',
    },
    pairs: {
      answer: [
        { from: 'make it easier for us', to: '가목적어 it', k: '구조' },
        { from: 'perceive', to: 'to perceive', k: '형태' },
      ],
      lures: {
        1: [{ from: 'Changes ... are', to: 'are 유지', k: '수일치', kind: '가까운 명사 유인', keep: 'closeness' }],
        2: [{ from: 'more real', to: 'real 유지', k: '보어', kind: '부사 자리 오인', keep: 'making' }],
        4: [{ from: 'settings safely distanced', to: 'distanced 유지', k: '분사', kind: '정동사 오인', keep: 'settings' }],
        5: [{ from: 'it is removed', to: 'removed 유지', k: '태', kind: '능동 오인', keep: 'it is' }],
      },
    },
  },
  case_line: {
    cue: 'make it easier for us 는 it 이 가목적어라서 뒤의 진짜 목적어 자리에 to 부정사가 와야 한다',
    evidence: [5],
    quotes: ['make it easier for us'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 어법은 밑줄 낱말 뜻을 보는 게 아니라 그 자리를 봐요.',
        '이 글은 텔레비전이 거리감을 조절해 감정의 세기를 다룬다는 이야기예요.',
      ]),
      cue('intro', 'ability', [
        '밑줄마다 이 자리가 주어의 동사인지, 보어인지, 꾸미는 말인지 먼저 정하고요.',
        '그 자리에 맞는 꼴인지 하나씩 확인해 봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:5', [
          en('make it easier for us'),
          '여기 it 은 뭘까요? // 뒤에 올 진짜 목적어를 대신 세운 가목적어예요.',
          'for us 는 의미상 주어. 그럼 그 뒤 진짜 목적어는 to 부정사 자리죠.',
        ], 700),
        cue('evidence', 'answer', [
          'make 를 사역동사로 보면 원형이 맞아 보여요. 근데 목적어가 it 이고 easier 가 보어예요.',
          '그래서 perceive 는 to perceive 로 고쳐야 해요. 삼 번이 틀렸어요.',
'원형이 오는 건 make 바로 뒤 목적어가 행동하는 사람일 때예요. 여기 목적어는 사람이 아니라 it 이죠.',
'이 글에서 거리감이 하는 일은 이야기를 진짜처럼 느끼게 쉽게 만드는 것. 그 느끼는 행동이 to 부정사로 들어가요.',
          LINE['R-GRAMMAR'],
        ], 900),
      ],
      pauses: [pick([5], '가목적어 it 이 든 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', [
            '일 번 고른 친구들, 바로 왼쪽 낱말만 봤죠.',
            en('the degree of closeness'),
            '「closeness 는 단수, 그럼 is.」',
          ], 600),
          cue('eliminate', 'reject:1', [
            '문장 맨 앞부터 읽어요. 주어는 Changes, 복수예요.',
            '전치사구를 지우면 Changes are, 수일치가 맞아요.',
'밑줄 동사를 보면 손가락으로 전치사구를 가리고 주어를 찾아요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['주어는 복수 Changes, 전치사구를 지우면 수일치로 are 가 맞아요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', [
            '이 번은 앞에 making 이 있어서 부사가 와야 할 것 같죠.',
            en('the fictional environment more real'),
            '근데 make 뒤에 목적어, 그 뒤가 보어 자리예요.',
          ], 600),
          cue('eliminate', 'reject:2', [
            '환경이 더 진짜처럼 되는 거니 보어는 형용사 real.',
            'more 는 비교급 표지일 뿐이에요.',
'부사를 넣으면 무엇이 진짜처럼 되는지가 사라져요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['make 의 목적어 뒤 보어 자리라서 형용사 real 이 맞아요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:7', [
            '사 번은 동사가 빠진 것처럼 보여서 끌려요.',
            en('settings safely distanced from'),
            '「are 를 넣어야 하나?」',
          ], 600),
          cue('eliminate', 'reject:4', [
            '이 문장의 동사는 이미 앞의 tends to place 예요.',
            'settings 를 뒤에서 꾸미는 분사, 장소는 떨어뜨려진 쪽이라 과거분사가 맞아요.',
'which are 가 빠진 꼴이라고 보면 쉬워요.',
'정동사가 둘이면 오히려 문장이 깨져요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['동사는 앞에 있고, settings 를 꾸미는 과거분사 자리예요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:8', [
            '오 번은 it is 뒤라서 능동처럼 읽으면 걸려요.',
            en('it is removed from'),
            '「그것이 제거한다, 그럼 removing.」',
          ], 600),
          cue('eliminate', 'reject:5', [
            '폭력이 평범한 시민의 삶에서 떼어지는 쪽이에요.',
            'be 동사에 과거분사, 수동태로 맞아요.',
'뒤에 from 이 따라오는 것도 떼어 낸다는 수동의 짝이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['폭력은 시민의 삶에서 떼어지는 쪽, 수동 removed 가 맞아요.'], 400)),
      },
    },
  },
}

// ── M2606#30 R-VOCAB ───────────────────────────────────────────
items['M2606#30'] = {
  type_id: 'R-VOCAB',
  note: {
    roles: ['claim', 'example', 'example', 'support', 'support', 'support', 'claim'],
    evidence: [6],
    support: [1],
    frame: '브랜드는 기억에 남게 → 목소리도 오래 남는 인상',
    lureSpots: { 1: [2], 2: [3], 3: [4], 4: [5] },
    lureHow: {
      1: '경쟁자와 구별되려면 겨냥할 독자를 좁혀야 하므로 pinpointing 이 맞는데, 넓히는 앞 문장과 거꾸로 보이게 했다',
      2: 'While 과 initially 가 처음 인상을 양보로 세우므로 alien 이 맞는데, 뒤 절과 어긋나 보이게 했다',
      3: '빈틈은 기존 연구 쪽인데, 자기 연구의 약점으로 읽혀 어색해 보이게 했다',
      4: '독자가 저자를 알아보게 하는 목소리를 기르는 일인데, 학술 글은 개성을 숨겨야 한다는 통념으로 흔들었다',
    },
    pairs: {
      answer: [
        { from: 'makes them memorable', to: '오래 기억된다', k: '조건' },
        { from: 'a unique voice', to: '남는 인상', k: '목적' },
        { from: 'temporary', to: 'lasting 이 와야 할 자리', k: '밑줄' },
      ],
      lures: {
        1: [{ from: 'distinct from their competitors', to: '좁혀 겨냥', k: '방향', kind: '방향 오인', keep: 'pinpointing' }],
        2: [{ from: 'While ... initially', to: '처음엔 낯설다', k: '양보', kind: '양보 오인', keep: 'alien' }],
        3: [{ from: 'in existing research', to: '기존 연구의 빈틈', k: '대상', kind: '대상 오인', keep: 'gaps' }],
        4: [{ from: 'this sounds like', to: '저자다운 목소리', k: '근거', kind: '통념 끼어듦', keep: 'cultivating' }],
      },
    },
    typeScene: {
      kind: 'vocab',
      clues: ['makes them memorable', 'a unique voice'],
      need: '독자에게 오래 남는 인상을 남긴다',
      word: 'temporary',
      says: '잠깐 남는 인상',
      swap: 'lasting',
    },
  },
  case_line: {
    cue: '브랜드도 기억에 남으려 하고 목소리도 저자다운 것이니, a unique voice 가 남길 인상은 오래가야 한다',
    evidence: [6],
    quotes: ['a unique voice'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 낱말 쓰임 문제는 밑줄 낱말이 글이 가는 방향과 같은 쪽인지 봐요.',
        '이 글은 기업가의 브랜드 만들기와 학자의 글쓰기를 나란히 놓아요.',
      ]),
      cue('intro', 'ability', [
        '브랜드가 무엇을 노리는지 먼저 잡고, 그게 글쓰기 목소리에도 그대로 가는지 봅시다.',
        '밑줄마다 반대말을 넣어 읽어 보면 어느 쪽이 맞는지 드러나요.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:1', [
          en('makes them memorable'),
          '브랜드는 기억에 남고 남과 달라 보이게 하는 거래요.',
        ], 600),
        cue('evidence', 'sentence:5', [
          '목소리도 마찬가지. 독자가 「아, 이 사람 글이네.」 하게 만드는 거예요.',
        ], 500),
        cue('evidence', 'sentence:6', [
          en('a unique voice'),
          '그 목소리가 남기는 인상이 잠깐 가는 거라고요?',
          '기억에 남게 하려는 글에서 잠깐은 방향이 거꾸로죠. 오래가는 쪽이어야 해요.',
        ], 700),
        cue('evidence', 'answer', [
          '그래서 temporary 는 lasting 으로 바꿔야 맞아요. 오 번이 어색해요.',
'브랜드와 목소리, 둘 다 남는 것을 노린다는 짝이 근거예요.',
          LINE['R-VOCAB'],
        ], 900),
      ],
      pauses: [pick([6], '목소리가 남길 인상을 말하는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', [
            '일 번 고른 친구들, 앞 문장은 고객을 끌어모은다고 넓혔는데 여기는 좁혀서 이상했죠.',
            en('pinpointing their target audience'),
          ], 600),
          cue('eliminate', 'reject:1', [
            '근데 브랜드는 경쟁자와 구별돼야 해요. 그러려면 겨냥할 독자를 콕 집어야죠.',
            '넓히기와 좁히기를 거꾸로 본 범위 확대-축소 착시예요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['구별되려면 겨냥을 좁혀야 해요. 범위 확대-축소 착시.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:3', [
            '이 번 고른 친구들, 뒤에서 비슷한 일을 한다니까 낯설다가 모순처럼 들렸죠.',
            en('might initially find these'),
          ], 600),
          cue('eliminate', 'reject:2', [
            '문장 앞의 While, 그리고 initially. 처음엔 낯설어도 실은 하고 있다는 양보예요.',
            '처음 느낌과 실제가 엇갈려야 양보가 서죠.',
'앞뒤가 반대여야 맞는 자리, 양보절 어긋남 오인이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['While 과 initially 가 만든 양보, 낯설다가 맞아요. 양보절 어긋남 오인.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:4', [
            '삼 번 고른 친구들은 빈틈을 내 연구의 약점으로 읽었어요.',
            en('gaps in existing research'),
            '「서두에서 왜 약점을 말해?」',
          ], 600),
          cue('eliminate', 'reject:3', [
            '근데 빈틈은 기존 연구 쪽이에요. 나는 그걸 메우는 사람으로 서죠.',
            '누구의 빈틈인지 잘못 잡은 지시 대상 혼동이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['빈틈은 기존 연구 쪽이에요. 지시 대상 혼동.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:5', [
            '사 번은 학교에서 들은 말과 부딪쳐요.',
            en('cultivating a distinctive voice'),
            '「논문은 개성을 숨겨야 하는데?」',
          ], 600),
          cue('eliminate', 'reject:4', [
            '근데 같은 문장이 독자가 저자를 알아보게 하는 게 과제라고 못 박아요.',
            'Labaree 의 말도 생각만이 아니라 목소리까지 길러야 한다는 쪽이에요.',
'글 밖 통념으로 흔든 지문 밖 상식 개입이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['저자다운 목소리를 기르는 게 과제예요. 지문 밖 상식 개입.'], 400)),
      },
    },
  },
}

// ── M2606#31 R-BLANK ───────────────────────────────────────────
items['M2606#31'] = {
  type_id: 'R-BLANK',
  note: {
    gate: {
      stack: '가르친다는 말은 모델 쪽에 무언가가 있어야 한다 — 동물에게서 재기 어려운 것',
      frame: 'a level of',
      flips: false,
      note: '틀은 뒤집지 않는다 — 사례들이 묻는 것은 그 행동의 목적',
      answer: { piece: '의도성', through: '가르침은 모델 쪽의 의도가 있어야 해서 동물에게 쓰기 어렵다', agree: true },
      lures: {
        1: { piece: '편안함', through: '가르침은 모델 쪽의 편안함이 있어야 한다', agree: false },
        2: { piece: '용기', through: '가르침은 모델 쪽의 용기가 있어야 한다', agree: false },
        3: { piece: '좌절', through: '가르침은 모델 쪽의 좌절이 있어야 한다', agree: false },
        4: { piece: '창의성', through: '가르침은 모델 쪽의 창의성이 있어야 한다', agree: false },
      },
    },
    roles: ['blank', 'turn', 'example', 'example', 'support'],
    evidence: [3],
    support: [2],
    lureSpots: { 1: [2], 2: [3], 3: [3], 4: [3] },
    lureHow: {
      1: '몸을 맞대는 개미 행동을 편안함으로 읽게 했는데, 그 목적은 길을 익히도록 돕는 것이다',
      2: '물범 사냥 장면에서 용감함을 떠올리게 했는데, 지문이 묻는 것은 위험이 아니라 목적이다',
      3: '같은 사냥을 되풀이하는 장면을 답답함으로 읽게 했는데, 좌절이라는 감정은 지문에 없다',
      4: '같은 기술을 되풀이하는 행동을 새것을 지어내는 능력으로 뒤집었다',
    },
    pairs: {
      answer: [
        { from: 'if they were not planning', to: 'intentionality', k: '근거' },
        { from: 'presumably to assist', to: '도우려는 목적', k: '뒷받침' },
        { from: 'difficult to measure in animals', to: '동물에게서 재기 어려운 것', k: '빈칸 틀' },
      ],
      lures: {
        1: [{ from: '길을 익히도록 돕는다', to: '편안함', k: '대상', kind: '감정으로 바꿈', keep: 'touch their bodies' }],
        2: [{ from: '왜 되풀이하나', to: '용기', k: '쟁점', kind: '상식 끼어듦', keep: 'seal hunting' }],
        3: [{ from: '기술을 보여 준다', to: '좌절', k: '대상', kind: '감정으로 바꿈', keep: 'repeat' }],
        4: [{ from: '같은 기술 반복', to: '창의성', k: '방향', kind: '방향 뒤집힘', keep: 'technique' }],
      },
    },
  },
  case_line: {
    cue: '먹지도 않을 물범을 왜 놓아주는지 묻는 if they were not planning 은 행동의 목적을 따진다',
    evidence: [3],
    quotes: ['if they were not planning'],
  },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', [
        '여러분, 빈칸이 글 첫 문장에 있어요. 그럼 답은 뒤 사례가 대신 말해 줘요.',
        '동물도 가르치느냐는 이야기예요. 개미와 범고래가 나와요.',
      ]),
      cue('intro', 'ability', [
        '빈칸 문장은 가르친다는 말이 모델 쪽에 무엇을 요구한다고 해요. 동물에게서 재기 어려운 것.',
        '사례에서 연구자들이 계속 묻는 질문이 뭔지 찾아봅시다.',
      ]),
    ),
    transform: {
      cues: [
        cue('evidence', 'sentence:0', [
          en('difficult to measure in animals'),
          '가르침에는 모델 쪽 무언가가 있어야 하는데, 동물에게선 재기 어렵대요.',
        ], 600),
        cue('evidence', 'sentence:2', [
          '개미는 신참 몸에 자기 몸을 대며 길을 남겨요.',
          en('presumably to assist the newcomer'),
          '아마도 도우려고. 목적을 짐작하는 말이죠.',
        ], 600),
        cue('evidence', 'sentence:3', [
          '범고래는 새끼 앞에서 사냥을 되풀이해요. 먹지도 않으면서.',
          en('if they were not planning'),
          '왜 그러는지, 무슨 뜻으로 하는지를 묻는 거예요.',
        ], 700),
        cue('evidence', 'answer', [
          '연구자가 재기 어렵다는 건 그 행동에 담긴 의도. 의도성이 들어가는 오 번이에요.',
          LINE['R-BLANK'],
        ], 900),
      ],
      pauses: [pick([3], '행동의 목적을 묻는 문장을 짚어 보세요')],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', [
            '일 번 고른 친구들, 몸을 맞대는 장면이 포근해 보였죠.',
            en('touch their bodies'),
            '「붙어 있으니 편안하겠다.」',
          ], 600),
          cue('eliminate', 'reject:1', [
            '근데 그 행동은 길을 익히도록 돕는 거예요.',
            '화학 흔적을 깔며 신참이 길을 배우게 하죠.',
'모델이 편안하냐는 얘기는 지문에 없어요. 무관이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['몸을 맞대는 건 길 학습을 돕는 일, 편안함은 없어요. 무관.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:3', [
            '이 번은 물범 사냥 장면이 용맹해 보여서 끌려요.',
            en('the same seal hunting technique'),
            '「사냥은 용감해야지.」',
          ], 600),
          cue('eliminate', 'reject:2', [
            '근데 연구자의 질문은 위험이 아니라, 먹지도 않을 사냥을 왜 되풀이하느냐예요.',
            '사냥 하면 떠오르는 상식을 끼워 넣은 지문 밖 상식이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['질문은 왜 되풀이하느냐, 용기가 아니에요. 지문 밖 상식.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', [
            '삼 번 고른 친구들, 같은 걸 자꾸 되풀이하니 잘 안 풀려 답답해 보였죠.',
            en('repeatedly catch and release a seal'),
          ], 600),
          cue('eliminate', 'reject:3', [
            '근데 그 반복은 새끼 앞에서 기술을 보여 주는 거예요.',
            '연구자는 그 이유를 가르침일지 모른다고 짐작해요.',
'좌절이라는 감정은 어디에도 안 나와요. 무관.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['되풀이는 기술 보여 주기, 답답함은 지문에 없어요. 무관.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:3', [
            '사 번은 가르치는 능력이 영리함과 어울려 보여서 골라요.',
            en('repeat the same seal hunting technique'),
            '근데 뭘 되풀이해요? // 같은 기술이요.',
          ], 600),
          cue('eliminate', 'reject:4', [
            '같은 걸 반복하는 건 새것을 지어내는 것과 정반대예요.',
            '쟁점도 새 방법이 아니라 왜 그 행동을 하느냐예요.',
'방향을 뒤집은 반대 진술이에요.',
          ], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['같은 기술의 반복, 새로 지어내는 것과 거꾸로예요. 반대 진술.'], 400)),
      },
    },
  },
}

module.exports = items
