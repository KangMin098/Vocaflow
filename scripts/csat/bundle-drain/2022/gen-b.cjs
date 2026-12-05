// scripts/csat/bundle-drain/2022/gen-b.cjs
// 2022 수능 23~28 item-v1 작성본. 원천: input.json(최신 발행 분석 · 읽기 전용). 적재: merge.cjs.
// 25 · 26 · 27 은 최신 분석에 오답 함정 이름이 비어 있어 noStamp(SCENE_DATA_SPEC §2).
const { en, item } = require('./lib.cjs')

const items = {}

// ── 2022#23 R-TOPIC ───────────────────────────────────────────────
items['2022#23'] = item('2022#23', {
  note: {
    roles: ['claim', 'support', 'support', 'support', 'claim', 'quote', 'quote'],
    evidence: [4],
    support: [0, 3],
    lureHow: {
      2: '패러다임의 역할이라는 말은 같지만, 믿음이 같을 필요가 없다는 문장을 생각이 같은 사람끼리 묶는다로 뒤집었다',
      3: '패러다임이 새로 생겨나는 요인은 글이 다루지 않는 이야기다',
      4: '믿음이라는 낱말이 여러 번 나오지만 모두 부정어를 달고 있는데, 그 영향이 크다로 바꿨다',
      5: '패러다임이 새 이론을 막는다는 통념을 얹었다. 끝 인용은 해석이 없어도 연구를 이끈다고 한다',
    },
    pairs: {
      answer: [
        { from: 'one role of a paradigm', to: 'functional aspects', k: '관점' },
        { from: 'work successfully', to: '연구에서 하는 일', k: '대상' },
        { from: 'use paradigms rather than believing', to: '믿음 아닌 쓰임', k: '범위' },
      ],
      lures: {
        2: [{ from: 'need not presuppose any comparable unity', to: 'grouping like-minded researchers', k: '관점', kind: '방향 뒤집힘', keep: 'roles of a paradigm' }],
        3: [{ from: '쓰임과 기능', to: 'rise of innovative paradigms', k: '대상', kind: '글에 없는 소재', keep: 'paradigm' }],
        4: [{ from: 'rather than believing them', to: 'influence of personal beliefs', k: '관점', kind: '낱말만 같음', keep: 'beliefs' }],
        5: [{ from: 'will not prevent a paradigm', to: 'difficulty in drawing novel theories', k: '관점', kind: '지문 밖 통념', keep: 'paradigm' }],
      },
    },
  },
  case_line: { cue: '패러다임은 믿음을 해명하지 않고도 과학자가 일을 해내게 해 주는 장치로 규정된다', evidence: [4], quotes: ['one role of a paradigm', 'work successfully'] },
  open: [
    ['여러분, 이 글은 첫 줄부터 대비를 세워요. 과학자는 패러다임을 믿는 게 아니라 쓴대요.', '믿음이라는 낱말이 계속 나오는데, 매번 뭔가가 붙어 있어요.'],
    ['주제를 잡을 때는 대상 하나, 그 대상을 보는 관점 하나를 따로 세워요.', '대상은 금방 보여요. 관점은 필자가 그 대상을 무엇이라고 규정하는지에서 나와요.'],
  ],
  tr: [
    ['sentence:0', ['첫 문장, 쓴다 대 믿는다. 쓰는 쪽에 무게가 실렸어요.', '이어서 공유하는 개념, 도구, 절차를 쓰는 법만 알면 된대요.']],
    ['sentence:4', [en('one role of a paradigm'), '패러다임의 역할 하나가 나와요.', '무엇을 하게 해 주느냐면, 자기가 무얼 하는지 자세히 설명하지 않고도', en('work successfully'), '일을 잘 해내게 해 준대요. 이게 기능이에요.']],
    ['answer', ['끝의 Kuhn 인용도 해석이 합의되지 않아도 연구를 이끈다고 받쳐 줘요.', '대상은 패러다임, 관점은 연구에서 하는 기능. 둘 다 맞는 선지는 일 번이에요.']],
  ],
  trAsk: ['패러다임이 무엇을 하게 해 주는지 규정한 문장을 짚어 보세요', [4]],
  lures: {
    2: [
      3,
      ['이 번, roles of a paradigm 은 글자 그대로 겹쳐요. 「역할 맞네.」 하고 멈추죠.', '그런데 여기 need not presuppose 문장, 과학자들의 믿음이 같을 필요가 없대요.'],
      ['생각이 같은 사람끼리 묶는다는 건 그 말을 정면으로 거꾸로 세운 거예요.', '역할이라는 낱말은 살리고 방향을 뒤집은 반대 진술 함정이에요.'],
      ['믿음이 같을 필요 없다는 말을 같은 생각끼리 묶는다로 뒤집은 반대 진술이에요.'],
    ],
    3: [
      6,
      ['삼 번은 새 패러다임이 떠오르는 요인이래요. 과학사에서 익숙한 물음이죠.', '마지막 인용까지 봐도 패러다임은 이미 있는 것으로 쓰여요.'],
      ['새로 생겨나는 계기나 요인을 말한 문장, 하나라도 있어요? // 없어요.', '패러다임이라는 소재만 같고 글이 다루지 않는 이야기, 무관 함정이에요.'],
      ['패러다임이 생겨나는 요인은 글에 없어요. 소재만 같은 무관이에요.'],
    ],
    4: [
      3,
      ['사 번은 beliefs 가 여러 번 나온다는 데 기댔어요. 「믿음 얘기 많네, 개인 신념이 중요하구나.」', '그런데 여기 need not presuppose 처럼 믿음 앞에는 매번 부정이 붙어요.'],
      ['필자는 믿음이 없어도 된다는 쪽이에요. 영향이 크다는 말과는 거꾸로예요.', '낱말 겹침만 세면 끌리는 어휘 함정이에요.'],
      ['beliefs 가 나올 때마다 부정이 붙으니, 믿음의 영향을 세운 건 어휘 함정이에요.'],
    ],
    5: [
      6,
      ['오 번은 패러다임이 새 이론을 막는다는 통념이에요.', '여기 Lack of a standard interpretation 이 보이면 한계를 말하는 글처럼 읽혀요.'],
      ['그런데 그 문장 끝은 연구를 이끄는 걸 막지 못한다예요. 걸림돌이 아니라는 말이죠.', '새 이론 끌어내기 어렵다는 건 바깥 통념을 가져온 지문 밖 상식 함정이에요.'],
      ['해석이 없어도 연구를 이끈대요. 새 이론의 어려움은 지문 밖 상식이에요.'],
    ],
  },
})

// ── 2022#24 R-TITLE ───────────────────────────────────────────────
items['2022#24'] = item('2022#24', {
  note: {
    roles: ['claim', 'background', 'background', 'contrast', 'claim', 'quote', 'quote', 'quote'],
    evidence: [4],
    support: [0, 7],
    lureHow: {
      1: '산업화를 수리하는 쪽 주어로 세웠다. 지문에서 산업화는 제작을 기계 관리인에게 넘긴 쪽이다',
      2: '주문 제작을 풀던 세 낱말을 수리 절차의 단계처럼 옮겼다',
      3: '창의성을 말한 첫 문장 하나만 덮고, 산업화 뒤 제작과 수리가 갈라진 대비를 담지 못했다',
      4: '시대 흐름은 맞지만, 수리 기술은 바뀐 게 아니라 그대로 남았다',
    },
    pairs: {
      answer: [
        { from: 'repair continued to require', to: 'Still Left', k: '때' },
        { from: 'a larger grasp of design', to: 'The Art of Repair', k: '대상' },
        { from: 'The preindustrial blacksmith', to: 'Modern Blacksmith', k: '비유' },
      ],
      lures: {
        1: [{ from: '산업화가 제작을 넘김', to: 'Industrialization 이 고침', k: '주체', kind: '주체 바뀜', keep: 'Mend' }],
        2: [{ from: '주문 제작의 세 낱말', to: '수리 절차의 단계', k: '대상', kind: '낱말만 같음', keep: 'modifying or transforming' }],
        3: [{ from: '제작과 수리의 대비', to: '창의적 수리 요령', k: '범위', kind: '범위 좁힘', keep: 'creativity' }],
        4: [{ from: 'continued', to: 'evolved', k: '서술', kind: '일부만 맞음', keep: '시대 흐름' }],
      },
    },
  },
  case_line: { cue: '제작이 기계 몫으로 넘어간 뒤에도 수리만은 설계와 재료를 꿰는 손기술로 남았다고 But 이 갈라 놓는다', evidence: [4], quotes: ['repair continued to require'] },
  open: [
    ['여러분, 이 글은 대장간에서 공장으로, 다시 백 년도 더 된 수리 안내서로 시대를 건너요.', '시대가 바뀌니 역사 개관처럼 보이죠. 그런데 필자가 붙잡는 건 하나예요.'],
    ['제작과 수리가 언제 갈라지는지, 그 뒤 수리는 어떻게 되는지를 봐요.', '제목에 비유가 있으면 풀어서 그 갈림과 맞대 봐요.'],
  ],
  tr: [
    ['sentence:3', ['먼저 옛날 대장장이는 손님 맞춤으로 만들고, 고장 나면 고쳐 주는 것까지 한 일이었어요.', '산업화와 대량 생산 뒤로, 만드는 일은 지식이 적은 기계 관리인 몫이 됐대요.']],
    ['sentence:4', ['But 으로 갈라져요.', en('repair continued to require'), '수리는 여전히 설계와 재료, 전체에 대한 이해, 만든 이의 의도까지 요구했대요.', '끝 인용도 기계는 고장 난 걸 못 고친다고 받쳐요.']],
    ['answer', ['여전히 남은 것, 그건 수리의 기술. 옛 대장장이 일이 오늘까지 남았다는 비유예요.', '그래서 오 번이에요.']],
  ],
  trAsk: ['제작과 수리를 But 으로 가르는 문장을 짚어 보세요', [4]],
  lures: {
    1: [
      3,
      ['일 번엔 산업화와 고친다가 같이 들어 있어요. 「핵심어 둘 다 있네.」', '여기 With industrialization 문장을 봐요. 산업화는 만드는 일을 기계 관리인에게 넘긴 쪽이에요.'],
      ['고치는 쪽은 산업화가 아니라 손으로 하는 수리예요.', '산업화를 고치는 주어 자리에 올린 주체 역전 함정이에요.'],
      ['산업화는 고치는 쪽이 아니라 제작을 넘긴 쪽이에요. 주체 역전이에요.'],
    ],
    2: [
      1,
      ['이 번의 Create, Modify, Transform, 여기 대장장이 문장에 비슷한 세 낱말이 그대로 있어요.', '「지문에서 뽑은 제목이네.」'],
      ['그 낱말들은 손님 맞춤으로 만들던 옛 대장장이의 일을 풀던 말이에요.', '수리 절차의 단계가 아니죠. 낱말을 옮겨 붙인 어휘 함정이에요.'],
      ['세 낱말은 맞춤 제작의 말이지 수리 단계가 아니에요, 어휘 함정이에요.'],
    ],
    3: [
      0,
      ['삼 번은 첫 문장의 creativity 를 받아 창의적인 수리공이 되는 요령이래요.', '수리를 높게 친다는 방향은 맞아 보여요.'],
      ['그런데 첫 문장 하나만 덮어요. 산업화 뒤 제작과 수리가 갈라졌다는 큰 줄기가 빠졌죠.', '요령과 팁을 알려 주는 문장도 없어요. 범위 과소 함정이에요.'],
      ['창의성 한 줄만 덮고 제작과 수리의 갈림을 놓친 범위 과소예요.'],
    ],
    4: [
      1,
      ['사 번, 글이 산업화 이전 대장장이부터 시대를 밟아 가니 역사 개관 틀이 맞아 보여요.', '여기 preindustrial 부터 시작하죠.'],
      ['But 문장의 동사는 continued, 남았다예요. 수리 기술은 변한 게 아니에요.', '변한 건 제작 쪽이고, 시대 흐름 조각만 맞는 부분 사실 함정이에요.'],
      ['수리 기술은 변한 게 아니라 남았어요. 흐름 조각만 맞는 부분 사실이에요.'],
    ],
  },
})

// ── 2022#25 R-CHART (noStamp) ─────────────────────────────────────
items['2022#25'] = item('2022#25', {
  noStamp: true,
  note: {
    evidence: [4],
    typeScene: {
      kind: 'calc',
      source: 'chart',
      rows: [
        { choice: '①', cat: 'Asia Pacific', unit: '2015 → 2025 비율', value: '46 → 60', how: '늘어남, 두 값 일치' },
        { choice: '②', cat: 'Asia Pacific · Europe', unit: '2025 비율', value: '60 · 16', how: '16의 세 배 48보다 60이 크다' },
        { choice: '③', cat: 'Europe · North America', unit: '2015 → 2025 비율', value: '24 → 16 · 11 → 8', how: '둘 다 줄어듦' },
        { choice: '④', cat: 'Central and South America', unit: '2015 → 2025 비율', value: '9 → 7', how: '줄어드는데 변화 없다고 함', off: true },
        { choice: '⑤', cat: 'Middle East and North Africa · sub-Saharan Africa', unit: '두 해 비율', value: '6 · 4', how: '두 해 모두 앞이 크다' },
      ],
      content: '변화 없다는 진술이 9에서 7로 줄어드는 값과 어긋난다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    lureHow: {
      1: 'Asia Pacific 칸의 두 값 46 · 60 과 늘어나는 방향이 도표와 같아 맞는 진술이다',
      2: '2025년 Europe 16의 세 배는 48, Asia Pacific 60은 그보다 커서 세 배 이상이 성립한다',
      3: 'Europe 24에서 16, North America 11에서 8, 네 값과 줄어드는 방향이 다 맞다',
      5: '두 해 모두 Middle East and North Africa 6, sub-Saharan Africa 4라 앞이 크다는 말이 맞다',
    },
    pairs: {
      answer: [
        { from: 'not expected to change', to: '변화 없음', k: '방향' },
        { from: 'Central and South America', to: '9 → 7 줄어듦', k: '값' },
      ],
      lures: {
        1: [{ from: '46 percent in 2015', to: '46 → 60', k: '값', kind: '참 진술', keep: 'Asia Pacific' }],
        2: [{ from: 'more than three times', to: '60 > 48', k: '배수', kind: '참 진술', keep: 'Europe' }],
        3: [{ from: 'both projected to decrease', to: '둘 다 줄어듦', k: '방향', kind: '참 진술', keep: 'North America' }],
        5: [{ from: 'as it was in 2015', to: '두 해 모두 6 > 4', k: '비교', kind: '참 진술', keep: 'sub-Saharan Africa' }],
      },
    },
  },
  case_line: { cue: 'Central and South America 칸은 9에서 7로 내려가는데 선지는 그대로라고 말한다', evidence: [4], quotes: ['Central and South America'] },
  open: [
    ['여러분, 도표 문제는 선지 하나마다 범주와 해를 먼저 정하고 칸으로 가요.', '이 도표는 여섯 지역의 중산층 몫을 두 해로 나란히 놓았어요.', '배수, 증감, 크기 비교가 섞여 나와요.'],
    ['배수가 나오면 작은 값에 곱해 큰 값과 대 보고, 증감은 두 해 값을 나란히 놓아요.', '변하지 않는다는 말이 나오면 두 칸 값이 정말 같은지 봐요.'],
  ],
  tr: [
    ['sentence:4', ['사 번 진술의 범주는 Central and South America, 해는 2015와 2025. 그 칸으로 가요.', '2015년 9, 2025년 7이에요.', '두 값이 같아요? // 줄어들어요.', en('not expected to change'), '그런데 선지는 바뀌지 않을 거래요. 방향이 어긋났어요.']],
    ['answer', ['값이 그대로인 지역은 따로 있어요. Middle East and North Africa 와 sub-Saharan Africa 예요.', '옆 칸의 그대로를 중남미 칸에 옮겨 붙인 셈이죠.', '줄어든 폭이 크지 않아서 눈대중으로는 같아 보이기 쉬운 칸이에요.', '도표와 어긋난 진술은 중남미 칸을 말한 사 번이에요.']],
  ],
  trAsk: ['두 해 값이 어긋나는 진술을 짚어 보세요', [4]],
  lures: {
    1: [
      1,
      ['일 번은 Asia Pacific 이 늘어난대요. 칸으로 가 볼까요?', '2015년 46, 2025년 60. 두 값도 방향도 그대로예요.'],
      ['숫자가 크게 뛰니 과장처럼 보였을 수 있어요.', '두 값을 하나씩 대면 끝나는 맞는 진술이에요.', '증가 선지는 시작 값, 끝 값, 방향 세 가지를 차례로 확인해요.'],
      ['Asia Pacific 46에서 60으로, 값도 늘어나는 방향도 도표 그대로예요.'],
    ],
    2: [
      2,
      ['이 번은 세 배 이상이래요. 「세 배? 너무 큰데.」 하고 계산을 미뤘죠.', '2025년 Europe 은 16이에요. 세 배 하면 48.'],
      ['Asia Pacific 60은 48보다 커요. 그래서 세 배 이상이 맞아요.', '배수가 나오면 작은 쪽에 곱해서 큰 쪽과 대 보면 돼요.', '가장 크다는 말도 여섯 지역 중 60이 제일 크니 맞아요.'],
      ['Europe 16의 세 배는 48이고, Asia Pacific 60이 그보다 커서 세 배 이상이 맞아요.'],
    ],
    3: [
      3,
      ['삼 번은 숫자가 넷이라 길어요. 길면 어딘가 틀렸을 것 같죠.', 'Europe 24에서 16, North America 11에서 8.'],
      ['네 값 모두 도표 칸과 같고, 둘 다 줄어든다는 방향도 맞아요.', '긴 선지는 값을 짝지어 하나씩 지우면 돼요.', '지역 둘에 해가 둘이면 값 네 개를 표에 적듯 나란히 놓아요.'],
      ['Europe 24에서 16, North America 11에서 8, 네 값 모두 도표와 같고 둘 다 줄어요.'],
    ],
    5: [
      5,
      ['오 번은 두 아프리카 지역 비교예요. 이름이 길어 칸을 헷갈리기 쉬워요.', 'Middle East and North Africa 6, sub-Saharan Africa 4.'],
      ['2015년에도 2025년에도 6이 4보다 커요. as it was 까지 맞는 진술이에요.', '이름이 긴 범주는 칸 이름부터 정확히 짚어요.', '두 해 비교는 해마다 크기 순서가 그대로인지 따로 봐요.'],
      ['두 해 모두 6이 4보다 커서, 2015년처럼이라는 말까지 맞아요.'],
    ],
  },
})

// ── 2022#26 R-FACT (noStamp) ──────────────────────────────────────
items['2022#26'] = item('2022#26', {
  noStamp: true,
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '주체', choice: '①', text: 'Piero della Francesca 의 조수로 일함' },
        { k: '장소', choice: '②', text: 'Milan 에서 새 양식의 교회들' },
        { k: '행동', choice: '③', text: '건축이 주된 관심 — 그림은 그만두지 않음', off: true },
        { k: '대상', choice: '④', text: 'Pope Julius II 의 Rome 재개발 계획 참여' },
        { k: '대상', choice: '⑤', text: '다른 건축가들에게 수 세기 영향' },
      ],
      content: '선지 내용 — 그림을 포기했다는데, 지문은 포기하지 않았다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [5],
    frame: '행동 성분 하나의 부정이 뒤집힌 진술',
    lureHow: {
      1: '조수로 일한 사람과 그 스승 이름이 그대로 옮겨진 맞는 진술이다',
      2: 'Milan · 새 양식 · 교회들, 장소와 대상이 그대로인 맞는 진술이다',
      4: 'renewal 을 재개발로 옮겼을 뿐 계획에 참여했다는 말이 그대로다',
      5: 'for centuries 만 빠졌고 다른 건축가에게 영향을 줬다는 말은 그대로다',
    },
    pairs: {
      answer: [
        { from: 'Architecture became his main interest', to: '건축에 주된 관심', k: '때' },
        { from: 'did not give up painting', to: '그림을 포기했다 — 부정이 사라짐', k: '어긋난 성분' },
      ],
      lures: {
        1: [{ from: 'an assistant of Piero della Francesca', to: '조수로 일함', k: '주체', kind: '참 진술', keep: 'Piero della Francesca' }],
        2: [{ from: 'churches in a new style', to: '새 양식의 교회들', k: '장소', kind: '참 진술', keep: 'Milan' }],
        4: [{ from: 'the renewal of Rome', to: 'Rome 재개발 계획', k: '대상', kind: '참 진술', keep: 'Pope Julius II' }],
        5: [{ from: 'influenced other architects', to: '영향을 끼침', k: '대상', kind: '참 진술', keep: '다른 건축가' }],
      },
    },
  },
  case_line: { cue: '건축이 주된 관심이 된 뒤에도 but 이 이어 그림을 놓지 않았다고 못 박는다', evidence: [5], quotes: ['did not give up painting'] },
  open: [
    ['여러분, 인물 글 일치는 선지 하나 읽고 그 말이 있는 문장으로 바로 가요.', '이 글은 태어난 곳, 스승, 교회, 친구, 로마, 성당, 죽음, 영향 차례로 흘러가요.'],
    ['선지의 주체, 대상, 행동을 지문 문장에 하나씩 대요.', '특히 but 이 붙은 문장은 앞뒤 행동이 어떻게 엇갈리는지 끝까지 읽어요.'],
  ],
  tr: [
    ['sentence:5', ['건축 문장으로 가요. 건축이 주된 관심이 됐대요. 여기까지는 선지와 같아요.', '그런데 but 이 이어 붙어요.', en('did not give up painting'), '그림은 포기하지 않았대요.']],
    ['answer', ['선지는 그림 그리기를 포기했다고 해요. 행동 하나의 부정이 사라졌죠.', '건축이라는 말이 맞으니 뒤까지 맞다고 넘기기 쉬운 자리예요.', '앞 절이 맞아도 but 뒤의 not 하나가 진술 전체를 뒤집어요. 건축가가 된 뒤에도 붓은 계속 잡았던 거예요.', '그래서 Bramante 글과 어긋나는 건 삼 번이에요.']],
  ],
  trAsk: ['건축과 그림이 함께 나오는 문장을 짚어 보세요', [5]],
  lures: {
    1: [
      2,
      ['일 번은 Piero della Francesca 의 조수래요. 이름이 길어 낯설죠.', '여기 Urbino 문장에 an assistant of 가 그대로 있어요.'],
      ['일한 사람도, 스승 이름도 지문과 똑같아요.', '긴 이름이 나오면 철자부터 맞대면 금방 지워요.', '스승 이름이 맞으면 조수로 일했다는 관계까지 한 번 더 봐요.'],
      ['Urbino 에서 Piero della Francesca 의 조수로 일했어요, 지문 그대로예요.'],
    ],
    2: [
      3,
      ['이 번은 Milan 의 교회 이야기예요. 「교회를 지었나, 그림을 그렸나?」', '여기 Around 1480 문장에 built several churches 가 있어요.'],
      ['장소 Milan, 대상 교회들, 새 양식까지 다 대응해요.', '연도가 붙은 문장이지만 선지는 연도를 말하지 않으니 장소와 대상만 대면 돼요.', '교회를 지은 일은 그림이 아니라 건축 쪽 이야기예요.'],
      ['Milan 에서 새 양식으로 교회 여러 채를 지었어요, 그대로예요.'],
    ],
    4: [
      6,
      ['사 번의 재개발이라는 말이 지문엔 renewal 로 나와요.', '「재개발이 renewal 맞나?」 하고 망설였죠.'],
      ['로마를 새롭게 하는 계획, 그게 재개발이에요. 참여했다는 행동도 그대로고요.', '한국어로 옮긴 말은 뜻이 같은지만 보면 돼요.', '교황 이름 Julius II 와 로마라는 도시도 선지와 같아요.'],
      ['renewal 이 재개발이에요. 교황의 로마 계획에 참여한 것도 맞아요.'],
    ],
    5: [
      9,
      ['오 번은 수 세기라는 말이 빠졌어요. 「빠지면 틀린 거 아냐?」', '여기 마지막 문장에 influenced other architects 가 그대로 있어요.'],
      ['기간을 빼도 영향을 줬다는 내용은 그대로예요.', '말이 줄어든 선지는 남은 말이 맞는지만 보면 돼요.', '주체가 그의 건축물이라는 것도 His buildings 와 같아요.'],
      ['for centuries 를 뺐을 뿐, 다른 건축가에게 준 영향은 맞아요.'],
    ],
  },
})

// ── 2022#27 R-NOTICE (noStamp) ────────────────────────────────────
items['2022#27'] = item('2022#27', {
  noStamp: true,
  note: {
    typeScene: {
      kind: 'calc',
      source: 'notice',
      rows: [
        { choice: '①', cat: '참여 방법', unit: '할 일', value: 'record a video · tumbler', how: '텀블러 쓰는 동영상을 찍는다' },
        { choice: '②', cat: '참여 방법', unit: '올릴 곳', value: 'school website', how: '학교 웹사이트에 올린다' },
        { choice: '③', cat: '참여 방법', unit: '시작하는 사람', value: 'student council president', how: '학생회장이 시작한다' },
        { choice: '④', cat: '추가 정보', unit: '기간', value: 'two weeks', how: '수는 같고 단위가 주 ↔ 달', off: true },
        { choice: '⑤', cat: '추가 정보', unit: '받는 사람', value: 'All participants', how: '참가자 전원이 티셔츠' },
      ],
      content: '두 달은 단위가 바뀌었다 — 안내문은 두 주',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [4],
    lureHow: {
      1: '텀블러를 쓰는 동영상을 찍는다는 참여 방법이 그대로 옮겨졌다',
      2: '동영상을 올릴 곳이 학교 웹사이트라는 줄과 그대로 맞는다',
      3: '도전을 시작하는 사람이 학생회장이라는 별표 줄과 맞는다',
      5: 'All participants 가 전원으로, 티셔츠를 받는다는 줄이 그대로 옮겨졌다',
    },
    pairs: {
      answer: [
        { from: 'last for two weeks', to: '두 달 동안', k: '기간 단위' },
      ],
      lures: {
        1: [{ from: 'record a video', to: '동영상을 찍는다', k: '할 일', kind: '참 진술', keep: 'tumbler' }],
        2: [{ from: 'our school website', to: '학교 웹사이트', k: '장소', kind: '참 진술', keep: '업로드' }],
        3: [{ from: 'The student council president', to: '학생회장', k: '주체', kind: '참 진술', keep: '시작' }],
        5: [{ from: 'All participants', to: '참가자 전원', k: '대상', kind: '참 진술', keep: 'T-shirts' }],
      },
    },
  },
  case_line: { cue: '추가 정보 첫 줄이 기간을 two weeks 로 정해, 수는 같아도 달이 아니라 주다', evidence: [4], quotes: ['two weeks'] },
  open: [
    ['여러분, 안내문은 항목 이름표부터 봐요. 참여 방법, 추가 정보, 문의처.', '선지 하나를 읽으면 어느 항목 줄인지 정하고 그 줄로 가요.'],
    ['숫자가 나오면 수와 단위를 따로 대요. 수가 같아도 단위가 바뀌면 다른 말이에요.', '누가, 어디에, 얼마 동안. 이 셋을 하나씩 맞댑니다.'],
  ],
  tr: [
    ['sentence:4', ['추가 정보 항목 첫 줄로 가요.', en('will last for two weeks'), '이 도전은 두 주 동안 이어진대요.', '그 아래로 참가자 전원 티셔츠, 문의 이메일이 이어져요.']],
    ['answer', ['선지는 두 달 동안이래요. 수 둘은 같은데, 주가 달로 바뀌었어요.', '두라는 말이 같으니 눈이 단위를 건너뛰기 쉬운 자리예요.', '시작 날짜가 12월 1일이라 달이라는 말이 머리에 남기도 해요. 기간 줄의 단위를 다시 읽어야 해요.', '기간 단위가 바뀐 선지, 사 번이 안내문과 어긋나요.']],
  ],
  trAsk: ['도전 기간이 적힌 줄을 짚어 보세요', [4]],
  lures: {
    1: [
      3,
      ['일 번은 텀블러 쓰는 영상이에요. 「종이컵 줄이기인데 텀블러 영상?」 하고 갸웃했죠.', '참여 방법 첫 줄에 record a video 와 tumbler 가 같이 있어요.'],
      ['찍는 사람이 자기 자신, 텀블러를 쓰는 모습. 그대로예요.', '종이컵 대신 텀블러를 쓰는 걸 보여 주는 게 이 도전의 방식이에요.'],
      ['텀블러 쓰는 자기 영상을 찍는 게 첫 단계 맞아요.'],
    ],
    2: [
      3,
      ['이 번은 업로드할 곳이에요.', '참여 방법 끝 단계에 Upload the video 가 있고, 올릴 곳은 our school website 예요.'],
      ['학교 웹사이트, 장소가 그대로예요. 24시간 안이라는 조건은 선지가 말하지 않았을 뿐이에요.', '선지가 말한 성분만 줄에 대 보면 돼요.', '선지에 없는 조건 때문에 맞는 진술을 버리지 않아요.'],
      ['영상을 올릴 곳은 학교 웹사이트, 참여 방법 줄 그대로예요.'],
    ],
    3: [
      3,
      ['삼 번은 짧아서 오히려 불안하죠. 「누가 시작한다는 거였지?」', '참여 방법 끝 별표 줄에 The student council president 가 있어요.'],
      ['시작하는 사람이 학생회장, 주체와 행동이 같아요.', '날짜는 선지에 없으니 대지 않아도 돼요.', '짧은 선지는 주체 하나만 맞으면 끝나요.'],
      ['별표 줄에 학생회장이 시작한대요. 맞아요.'],
    ],
    5: [
      4,
      ['오 번은 전원이 티셔츠를 받는대요. 「전원? 너무 넓은데.」', '기간 줄 바로 아래에 All participants 가 그대로 있어요.'],
      ['All 이 전원이에요. 받는 물건 티셔츠도 맞고요.', '전원 같은 센 말은 지문에 같은 세기의 말이 있는지 보면 돼요.', '여기선 All 이 있으니 센 말이 그대로 옮겨진 거예요.'],
      ['All participants 가 전원이에요. 티셔츠까지 그대로예요.'],
    ],
  },
})

// ── 2022#28 R-NOTICE ──────────────────────────────────────────────
items['2022#28'] = item('2022#28', {
  note: {
    typeScene: {
      kind: 'calc',
      source: 'notice',
      rows: [
        { choice: '①', cat: '참가 대상', unit: '나이', value: '8 to 12', how: '7세 이하는 구간 밖', off: true },
        { choice: '②', cat: '때', unit: '요일', value: 'Saturdays · Sundays', how: '주말만', off: true },
        { choice: '③', cat: '참가비', unit: '포함 항목', value: 'dinner and breakfast included', how: '아침 식사 포함' },
        { choice: '④', cat: '참고', unit: '장소', value: 'indoors', how: '실내', off: true },
        { choice: '⑤', cat: '참고', unit: '사진 시간', value: 'not allowed from 10 p.m.', how: '밤 시간 제한', off: true },
      ],
      content: '일치하는 것을 찾는다 — 참가비 괄호 속 포함 항목',
      pick: '일치하는 것을 찾는다 → 맞는 줄이 답',
    },
    evidence: [4],
    lureHow: {
      1: '어린이 대상이라는 인상을 넓혀 7세 이하까지 넣었다. 하한은 8세다',
      2: '요일 낱말을 건너뛰게 해 주말만 하는 프로그램을 평일로 뒤집었다',
      4: 'indoors 를 바닷속 시설이라는 그림으로 덮어 야외로 바꿔 읽게 했다',
      5: '사진 시간이 있다는 건 맞지만, 밤 시간 제한을 빼고 언제든지로 늘렸다',
    },
    pairs: {
      answer: [
        { from: '$50 per person', to: '참가비', k: '항목' },
        { from: 'dinner and breakfast included', to: '아침 식사가 포함', k: '포함' },
      ],
      lures: {
        1: [{ from: 'Children ages 8 to 12', to: '7세 이하', k: '나이', kind: '범위 넓힘', keep: '어린이' }],
        2: [{ from: 'Saturdays 5 p.m.', to: '평일', k: '때', kind: '방향 뒤집힘', keep: '진행' }],
        4: [{ from: 'take place indoors', to: '야외', k: '장소', kind: '비슷한 말 바꿔 끼움', keep: '모든 활동' }],
        5: [{ from: 'not allowed from 10 p.m.', to: '언제든지', k: '때', kind: '일부만 맞음', keep: '사진 촬영' }],
      },
    },
  },
  case_line: { cue: '참가비 줄 괄호 속 included 가 저녁과 함께 breakfast 를 비용 안에 넣는다', evidence: [4], quotes: ['breakfast included'] },
  open: [
    ['여러분, 이번 발문은 일치하는 것이에요. 맞는 줄 하나를 찾는 문제예요.', '바닷속 하룻밤 체험 안내문이고, 대상, 때, 활동, 비용, 참고 항목으로 나뉘어요.'],
    ['선지마다 어느 항목인지 정하고 그 줄의 낱말과 숫자를 그대로 대요.', '괄호와 작은 글씨까지 읽어야 하는 안내문이에요.'],
  ],
  tr: [
    ['sentence:4', ['비용 항목으로 가요. 한 사람에 50달러래요.', '그 뒤 괄호에', en('dinner and breakfast included'), '저녁과 아침이 들어 있대요.']],
    ['answer', ['선지는 참가비에 아침 식사가 포함된대요. 항목도, 포함이라는 말도 같아요.', '식사를 말하는 자리는 이 괄호 하나뿐이에요. 따로 돈을 낸다는 줄도 없고요.', '침낭 같은 개인 물건은 안 준다는 줄이 있어서, 식사도 안 줄 거라 착각하기 쉬워요. 주지 않는 건 침낭과 개인 물건뿐이에요.', '비용 괄호와 맞는 선지는 삼 번이에요.']],
  ],
  trAsk: ['식사 이야기가 들어 있는 줄을 짚어 보세요', [4]],
  lures: {
    1: [
      3,
      ['일 번 고른 친구들은 Children 이라는 낱말만 크게 봤어요. 「어린이 대상이네, 일곱 살도 되겠지.」', '여기 Children ages 8 to 12, 나이가 정해져 있어요.'],
      ['아래로는 8세부터예요. 7세 이하는 구간 밖이에요.', '어린이라는 인상을 더 어린 나이까지 넓힌 범위 과대 함정이에요.'],
      ['8세부터 12세까지예요. 7세 이하로 넓힌 범위 과대예요.'],
    ],
    2: [
      4,
      ['이 번은 시각만 봤어요. 오후 5시부터 오전 10시까지, 「하룻밤이니 평일에도 하겠지.」', '그런데 때 항목에 Saturdays 와 Sundays 가 붙어 있어요.'],
      ['토요일에 시작해 일요일에 끝나요. 주말만이에요.', '평일은 그 정반대 말, 반대 진술 함정이에요.', '시각만 보고 요일을 건너뛰면 이렇게 걸려요.'],
      ['토요일에서 일요일, 주말만 해요. 평일은 반대 진술이에요.'],
    ],
    4: [
      4,
      ['사 번은 SeaWorld, underwater 같은 낱말 때문에 바깥 풍경이 먼저 떠올라요.', '참고 항목에 All activities take place indoors 가 있어요.'],
      ['indoors 는 실내예요. in 과 out 한 글자 차이를 눈으로만 훑으면 놓쳐요.', '비슷한 생김새의 낱말로 뜻을 뒤바꾼 어휘 함정이에요.', '바닷속 쇼도 건물 안 수족관에서 하는 거예요.'],
      ['모든 활동이 안에서 열려요. 야외로 읽게 한 어휘 함정이에요.'],
    ],
    5: [
      4,
      ['오 번, 활동에 인어와 사진 찍기가 있어요. 사진이 되는 건 맞죠.', '그런데 참고 항목 끝에 Taking photos is not allowed 가 있어요.'],
      ['밤 10시부터 아침 7시까지는 못 찍어요. 언제든지는 아니에요.', '찍을 수 있다는 조각만 맞는 부분 사실 함정이에요.', '언제든지 같은 말은 시간 제한 줄이 있는지 꼭 찾아봐요.'],
      ['밤 10시부터 아침 7시까지는 촬영 금지예요. 언제든지가 틀린 부분 사실이에요.'],
    ],
  },
})

module.exports = items
