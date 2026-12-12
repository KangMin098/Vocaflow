// scripts/csat/bundle-drain/fast/2020/gen.cjs — 2020 수능 25 · 26 · 27 · 42 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis(confirmed_at) 에서만 옮긴다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = '2020'
const items = {}

// 도표 값(confirmed_at, with/without): 1997 rural 64/36 · urban 95/5 · total 78/22 — 2017 rural 79/21 · urban 97/3 · total 89/11
items['2020#25'] = {
  type_id: 'R-CHART',
  note: {
    typeScene: {
      kind: 'calc',
      source: 'chart',
      rows: [
        { choice: 'total 접근 11 포인트 증가', cat: 'total · with · 두 해', unit: '%', value: '78 · 89', how: '89 − 78 = 11 — 맞다' },
        { choice: 'rural 80 미만 · urban 90 초과', cat: 'with · 두 해 네 칸', unit: '%', value: '64 · 79 / 95 · 97', how: '네 칸 모두 조건을 만족 — 맞다' },
        { choice: '1997 without rural 36 · urban 5', cat: '1997 · without', unit: '%', value: '36 · 5', how: '도표 값 그대로 — 맞다' },
        { choice: 'rural without 20 포인트 감소', cat: 'rural · without · 두 해', unit: '%', value: '36 · 21', how: '36 − 21 = 15 — 차이 값이 다르다', off: true },
        { choice: 'urban without 5 → 3', cat: 'urban · without · 두 해', unit: '%', value: '5 · 3', how: '줄었다 — 맞다' },
      ],
      content: 'rural without 칸 차이는 15 인데 20 이라고 했다 — 방향은 맞고 차이 값만 바뀌었다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    roles: ['intro', 'claim', 'claim', 'claim', 'claim', 'claim'],
    evidence: [4],
    lureSpots: { 1: [1], 2: [2], 3: [3], 5: [5] },
    lureHow: {
      1: 'total 막대의 접근 비율이 78 에서 89 로 11 포인트 올라 맞는 진술이다',
      2: 'rural 접근 64 · 79 는 80 아래, urban 접근 95 · 97 은 90 위라 네 칸 모두 맞는 진술이다',
      3: '1997 미접근 비율이 rural 36 · urban 5 로 도표 값 그대로라 맞는 진술이다',
      5: 'urban 미접근 비율이 5 에서 3 으로 줄어 값과 방향이 모두 맞는 진술이다',
    },
    frame: '방향은 맞고 차이 값만 바뀐 진술',
    cue: 'rural 막대 윗부분은 36 에서 21 — 빼면 15 다',
    pairs: {
      answer: [
        { from: 'the rural population without electricity access', to: 'rural 막대 윗부분 36 · 21', k: '범주' },
        { from: '20 percentage points lower', to: '36 − 21 = 15 — 차이 값이 다름', k: '어긋난 값' },
      ],
      lures: {
        1: [{ from: '11 percentage points higher', to: '89 − 78 = 11', k: '차이', kind: '참 진술', keep: 'total 막대' }],
        2: [{ from: 'less than 80%', to: '64 · 79 < 80, 95 · 97 > 90', k: '경계', kind: '참 진술', keep: '두 해 네 칸' }],
        3: [{ from: 'In 1997, 36%', to: 'rural 36 · urban 5', k: '값', kind: '참 진술', keep: '1997 윗부분' }],
        5: [{ from: 'decreased from 5%', to: '5 → 3', k: '방향', kind: '참 진술', keep: 'urban 윗부분' }],
      },
    },
  },
  case_line: { cue: 'rural 막대의 without 부분은 두 해에 36 과 21 이라, 줄어든 폭은 20 이 아니라 15 다', evidence: [4], quotes: ['without'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「줄었다는 방향만 맞으면 되겠지.」 이랬죠? // 도표 선지는 얼마나까지 말해요.', '여러분, 이 도표는 두 해의 전기 접근을 시골, 도시, 전체로 나눠 보여 줘요.', '막대 하나가 접근한 부분과 못 한 부분, 두 칸으로 쪼개져 있어요.']),
        cue('intro', 'ability', ['선지가 전기가 있는 쪽 이야기인지 없는 쪽 이야기인지 먼저 정하고, 막대의 어느 칸인지 골라요.', '포인트 차이가 나오면 두 값을 꺼내 직접 빼요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '포인트 차이를 말한 선지에서 할 일은?', options: ['두 값을 꺼내 직접 빼기', '막대 높이를 눈으로 비교하기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:4', ['시골 인구, 그중 전기가 없는 쪽 이야기예요. 막대 윗부분이죠.', '1997 은 36, 2017 은 21 이에요. 몇 포인트 줄었어요? //', '36 빼기 21, 15 예요.'], 700),
        cue('evidence', 'sentence:4', ['선지는 얼마나 낮다고 했어요? //', en('20 percentage points lower'), '20 이래요. 낮아진 방향은 맞는데 차이 값이 다섯이나 커졌어요.'], 700),
        cue('evidence', 'answer', ['lower 가 맞으니 숫자를 안 빼고 넘어가기 쉬워요. 시골 막대가 눈에 띄게 줄어 보여서 더 그래요.', '방향과 크기는 따로 확인해요. 방향이 맞아도 크기는 틀릴 수 있어요.', line(E, '2020#25')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '시골 미접근 차이를 말한 진술을 짚어 보세요', accept: [4] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「전체 막대가 11 이나 올랐나?」', '일 번 고른 친구들, 이랬죠. 전체 막대는 변화가 작아 보여서요.', '전체 막대의 아랫부분을 꺼내요. 1997 은 78, 2017 은 89.'], 600),
          cue('eliminate', 'reject:1', ['89 빼기 78, 딱 11 이에요. 포인트 차이도 방향도 도표 그대로예요.', '전체 막대도 따로 숫자를 꺼내서 빼 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['전체 접근은 78 에서 89, 11 올랐어요.', '전체 칸도 직접 빼요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「시골 2017 이 80 에 가까운데, 넘은 거 아냐?」', '이 번 고른 친구들, 이랬죠. 79 가 경계에 바짝 붙어 있었어요.', '시골 접근은 64 와 79, 도시 접근은 95 와 97 이에요.'], 600),
          cue('eliminate', 'reject:2', ['79 는 80 아래예요. 도시 두 칸은 90 위고요. 네 칸 모두 조건을 지켜요.', '경계 숫자가 나오면 바로 옆 값을 한 칸씩 대 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['79 는 80 아래, 도시는 둘 다 90 위예요.', '경계는 한 칸씩 대요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「36 이 전기 있는 쪽 아니었나?」', '삼 번 고른 친구들, 이랬죠. 막대 위아래 칸을 바꿔 읽었어요.', 'did not have, 없는 쪽이에요. 1997 시골 윗부분 36, 도시 윗부분 5.'], 600),
          cue('eliminate', 'reject:3', ['두 값 모두 막대 위 숫자와 같아요.', '부정어가 붙은 선지면 막대의 반대쪽 칸으로 옮겨 가요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['1997 미접근은 시골 36, 도시 5 예요.', 'not 이 붙으면 반대 칸을 봐요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:5', ['「도시는 거의 다 전기가 있으니 변화가 없지 않나?」', '오 번 고른 친구들, 이랬죠. 작은 칸이라 대충 봤어요.', '도시 막대 윗부분이 1997 은 5, 2017 은 3 이에요.'], 600),
          cue('eliminate', 'reject:5', ['5 에서 3 으로 줄었어요. 값도 방향도 맞아요.', '작은 칸일수록 막대 위 숫자를 그대로 옮겨 적어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['도시 미접근은 5 에서 3 으로 줄었어요.', '작은 칸도 숫자를 적어요.'], 400)),
      },
    },
  },
}

items['2020#26'] = {
  type_id: 'R-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '장소', choice: '①', text: 'primarily — 주로 Nile River Valley 에 거주' },
        { k: '대상', choice: '②', text: '소와 관련된 다양한 용어' },
        { k: '대상', choice: '③', text: '기르는 소의 이름으로 불리기를 선호' },
        { k: '대상', choice: '④', text: '가장 흔한 일상 음식은 유제품' },
        { k: '결과', choice: '⑤', text: '자녀 수를 세면 misfortune — 불운', off: true },
      ],
      content: '선지 내용 — 자녀 수를 세는 일이 행운을 부른다고 했지만, 지문은 불운을 부른다고 한다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [7],
    lureSpots: { 1: [0], 2: [2], 3: [3], 4: [4] },
    lureHow: {
      1: 'primarily residing 이 주로 거주한다로 그대로 옮겨진 맞는 진술이다',
      2: '소와 관련된 여러 용어를 가졌다는 말이 그대로라 맞는 진술이다',
      3: '자기가 기르는 소의 이름으로 불리기를 좋아한다는 말이 그대로라 맞는 진술이다',
      4: '가장 흔한 일상 음식이 유제품이라는 말이 그대로라 맞는 진술이다',
    },
    frame: '결과 하나가 반대로 뒤집힌 진술',
    cue: '자녀 수를 세는 일의 결과는 misfortune — 그래서 실제보다 적게 말한다',
    pairs: {
      answer: [
        { from: 'counting the number of children', to: '자녀 수를 세는 것 — 같음', k: '행동' },
        { from: 'could result in misfortune', to: '행운을 가져온다 — 반대', k: '결과' },
      ],
      lures: {
        1: [{ from: 'primarily residing', to: '주로 거주', k: '장소', kind: '참 진술', keep: 'Nile River Valley' }],
        2: [{ from: 'various terms related to cattle', to: '소 관련 다양한 용어', k: '대상', kind: '참 진술', keep: '용어' }],
        3: [{ from: 'the names of the cattle', to: '소의 이름으로 불림', k: '대상', kind: '참 진술', keep: '선호' }],
        4: [{ from: 'The commonest daily foods', to: '가장 일반적인 일상 음식', k: '대상', kind: '참 진술', keep: '유제품' }],
      },
    },
  },
  case_line: { cue: '아이 수를 세면 misfortune 이 올 수 있다고 믿어 일부러 적게 말하니, 행운을 믿는 것과 정반대다', evidence: [7], quotes: ['misfortune'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「처음 듣는 부족 이야기라 다 그럴듯해요.」 이랬죠? // 낯선 문화일수록 짐작을 빼요.', '여러분, 이 글은 한 부족의 사는 곳, 소, 이름, 음식, 수를 세는 풍습을 차례로 말해요.']),
        cue('intro', 'ability', ['선지 하나를 읽으면 그 이야기가 있는 문장으로 가서 행동과 결과를 하나씩 대요.', '믿는다는 말이 나오면 무엇을 믿는지, 좋은 쪽인지 나쁜 쪽인지까지 따라가요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '믿음을 말한 선지에서 끝까지 볼 것은?', options: ['믿는 결과가 좋은지 나쁜지', '믿는 사람 이름'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:7', ['수를 세는 풍습 문장으로 가요. 이 부족은 가족 가운데 나이 든 사람만 센대요.', '아이 수를 세면 어떻게 된다고 믿어요? //', en('could result in misfortune'), '불운이 올 수 있대요.'], 700),
        cue('evidence', 'sentence:7', ['그래서 어떻게 해요? // 실제보다 아이를 적게 말해요.', '선지는 세는 일이 행운을 가져온다고 믿는대요. 결과가 정반대로 뒤집혔어요.'], 700),
        cue('evidence', 'answer', ['아이 수를 센다는 행동은 같아서 낱말만 짝지으면 맞아 보여요.', '적게 보고한다는 뒷말까지 읽으면 좋은 결과일 수가 없다는 게 보여요.', line(E, '2020#26')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '아이 수를 세는 믿음이 적힌 문장을 짚어 보세요', accept: [7] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', ['「주로라는 말이 지문에 있었나?」', '일 번 고른 친구들, 이랬죠. 선지의 주로를 지어낸 말로 봤어요.', '첫머리 문장을 봐요.', en('primarily residing in the Nile'), 'primarily 가 주로예요.'], 600),
          cue('eliminate', 'reject:1', ['사는 곳도 Nile River Valley, 그대로예요.', '정도를 말하는 부사는 지문에서 짝이 되는 영어 낱말을 찾아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['primarily, 주로 Nile River Valley 에 살아요.', '정도 부사는 짝 낱말을 찾아요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「수백 가지 소를 구별한다는 건 들었는데, 용어도?」', '이 번 고른 친구들, 이랬죠. 문장 뒤쪽 숫자에 눈이 갔어요.', '그 문장 앞머리를 봐요.', en('various terms related to cattle'), '소에 관한 여러 용어예요.'], 600),
          cue('eliminate', 'reject:2', ['선지는 그 앞머리를 그대로 옮겼어요.', '긴 문장은 선지가 어느 쪽 반을 옮겼는지부터 정해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['소에 관한 여러 용어, 지문 앞머리 그대로예요.', '선지가 옮긴 반쪽을 찾아요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「사람이 소 이름으로 불린다고? 거꾸로 아닌가?」', '삼 번 고른 친구들, 이랬죠. 소가 사람 이름을 받을 것 같았어요.', '이름 문장을 봐요. 그들이 불리기를 좋아하는 이름이 뭐예요? //', '자기가 기르는 소의 이름이에요.'], 600),
          cue('eliminate', 'reject:3', ['낯설어도 지문이 그렇게 말해요. 선지와 같아요.', '이상하게 들리는 선지일수록 지문 문장으로 바로 가서 주어를 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['소의 이름으로 불리길 좋아해요. 지문 그대로예요.', '낯설면 주어부터 확인해요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', ['「소를 기르니 고기를 제일 많이 먹지 않을까?」', '사 번 고른 친구들, 이랬죠. 소를 기른다는 데서 고기를 떠올렸어요.', '음식 문장을 봐요.', en('The commonest daily foods'), '가장 흔한 음식은 유제품이래요.'], 600),
          cue('eliminate', 'reject:4', ['아이는 우유, 어른은 발효 우유를 먹어요. 선지와 같아요.', '음식 선지는 배경 지식 말고 지문의 음식 목록으로 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['가장 흔한 일상 음식은 유제품이에요.', '음식은 지문 목록으로 대요.'], 400)),
      },
    },
  },
}

items['2020#27'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: 'brand-new green tea products — 신제품 녹차 포장 상자' },
        { k: '조건', choice: '②', text: 'Lokota County residents only' },
        { k: '방식', choice: '③', text: 'submitted by email — 이메일 제출', off: true },
        { k: '조건', choice: '④', text: 'Evaluation Criteria — Creativity' },
        { k: '대상', choice: '⑤', text: '1등의 서명이 포장 상자에 인쇄' },
      ],
      content: '선지 내용 — 직접 방문 제출이라 했지만 안내문은 이메일 제출이다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [2],
    lureSpots: { 1: [0], 2: [2], 4: [3], 5: [3] },
    lureHow: {
      1: '새로 나올 녹차 제품의 포장 상자를 디자인하는 대회라 맞는 진술이다',
      2: '참가 자격 줄에 Lokota County 주민만이 only 까지 그대로라 맞는 진술이다',
      4: '평가 기준 셋 가운데 Creativity 가 있어 맞는 진술이다',
      5: '시상 아래 괄호에 1등 수상자의 서명이 상자에 인쇄된다고 있어 맞는 진술이다',
    },
    frame: '제출 수단 하나가 바뀐 진술',
    cue: '출품작 줄은 JPG 파일을 이메일로 보내라고 한다',
    pairs: {
      answer: [
        { from: 'Entries', to: '출품작 — 같음', k: '대상' },
        { from: 'submitted by email', to: '직접 방문하여 제출 — 수단이 다름', k: '방식' },
      ],
      lures: {
        1: [{ from: 'brand-new green tea products', to: '신제품 녹차', k: '대상', kind: '참 진술', keep: '포장 상자' }],
        2: [{ from: 'Lokota County residents only', to: '주민들만', k: '조건', kind: '참 진술', keep: 'only' }],
        4: [{ from: 'Creativity', to: '창의성', k: '조건', kind: '참 진술', keep: '평가 기준' }],
        5: [{ from: 'signature will be printed', to: '서명 인쇄', k: '대상', kind: '참 진술', keep: '1등 수상자' }],
      },
    },
  },
  case_line: { cue: '세부 사항의 출품 줄이 by email 로 보내라고 정해, 찾아가서 낸다는 말과 수단이 다르다', evidence: [2], quotes: ['by email'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「디자인 대회면 작품을 들고 가겠지.」 이랬죠? // 안내문은 짐작이 아니라 줄로 읽어요.', '여러분, 이 안내문은 마감, 참가 자격, 세부 사항, 평가 기준, 시상으로 나뉘어 있어요.']),
        cue('intro', 'ability', ['선지를 읽으면 항목 이름표를 붙이고, 그 항목 줄에서 대상, 조건, 방법을 하나씩 대요.', '방법을 말한 선지는 어떻게, 어디로를 끝까지 확인해요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '방법을 말한 선지에서 끝까지 볼 것은?', options: ['어떻게 · 어디로', '대회 이름'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:2', ['세부 사항 항목을 봐요. 회사 이름, 주제, 그리고 출품작 줄이 있어요.', '출품작은 어떻게 내요? //', en('submitted by email'), '이메일로 보내요. 파일도 JPG 만 받아요.'], 700),
        cue('evidence', 'sentence:2', ['선지는 직접 찾아가서 내야 한다고 했어요.', '출품작이라는 대상은 같고, 내는 수단 하나만 바뀌었어요. 이메일 주소까지 줄 끝에 적혀 있어요.'], 700),
        cue('evidence', 'answer', ['디자인 작품이니 들고 간다는 짐작이 이메일 줄을 가려요.', '대회 대상, 자격, 평가, 시상을 말한 넷은 항목 줄 그대로였어요.', line(E, '2020#27')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '출품작 내는 법이 적힌 곳을 짚어 보세요', accept: [2] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', ['「녹차 대회인데 포장 디자인이라고?」', '일 번 고른 친구들, 이랬죠. 녹차와 포장이 한 대회라는 게 어색했어요.', '대회 소개 줄을 봐요.', en('the packaging box for brand-new'), '새 제품의 포장 상자예요.'], 600),
          cue('eliminate', 'reject:1', ['brand-new 가 신제품과 짝이에요. 선지 그대로예요.', '대회 성격을 말한 선지는 제목 아래 소개 줄과 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['신제품 녹차의 포장 상자 대회예요.', '대회 성격은 소개 줄과 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「주민만이라니, 아무나 낼 수 있는 거 아닌가?」', '이 번 고른 친구들, 이랬죠. 공모전은 누구나 낸다는 짐작이요.', '참가 자격 줄 끝을 봐요. only 가 붙어 있어요.'], 600),
          cue('eliminate', 'reject:2', ['Lokota County 주민만, 선지의 주민들만과 같아요. 다른 지역 사람은 낼 수 없어요.', '자격 선지는 only, all 같은 범위 말을 먼저 찾아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['참가는 Lokota County 주민만이에요.', '자격은 범위 말부터 찾아요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:3', ['「평가 기준이 친환경이었지, 창의성도 있었나?」', '사 번 고른 친구들, 이랬죠. 녹차 대회라 친환경만 기억에 남았어요.', '평가 기준 항목을 봐요. 기능성, 창의성, 친환경성 셋이에요.'], 600),
          cue('eliminate', 'reject:4', ['Creativity 가 들어 있어요. 포함된다는 선지가 맞아요.', '목록 항목은 하나만 기억하지 말고 다 세어 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['평가 기준 셋에 창의성이 있어요.', '목록은 다 세어요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:3', ['「서명이 인쇄된다는 말은 못 봤는데.」', '오 번 고른 친구들, 이랬죠. 괄호 속 문장을 건너뛰었어요.', '시상 아래 괄호를 봐요. 1등 수상자의 서명이 포장 상자에 찍힌대요.'], 600),
          cue('eliminate', 'reject:5', ['주체도, 찍히는 곳도 선지와 같아요.', '괄호는 덤이 아니라 항목 내용이에요. 끝까지 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['괄호에 1등의 서명이 상자에 찍힌다고 있어요.', '괄호도 끝까지 읽어요.'], 400)),
      },
    },
  },
}

items['2020#42'] = {
  type_id: 'X-VOCAB',
  note: {
    typeScene: { kind: 'vocab', clues: ['missing ingredient', 're-creation of concepts', 'can bring this about'], need: '권하는 과정이 낳는 좋은 결과', word: 'Uncertainty', says: '불확실성', swap: '확실성 쪽' },
    roles: ['frame', 'case', 'case', 'point', 'point', 'case', 'case', 'point', 'point'],
    evidence: [5],
    support: [4],
    lureSpots: { 1: [1], 2: [2], 3: [4], 5: [7] },
    lureHow: {
      1: '손으로 하는 활동에서 물건을 다루는 일이라, 활동 참여와 나란히 놓인 manipulating 이 맞다 — 바르게 쓰인 낱말',
      2: '지식이 재료 자체가 아니라 사고에 있다는 not … but 대비라 inherent 가 맞다 — 바르게 쓰인 낱말',
      3: 'hands-on 만으로는 위험하다는 말 뒤에 그동안 빠져 있던 minds-on 을 짚으니 missing 이 맞다 — 바르게 쓰인 낱말',
      5: '학생에게 필요한 것이 손 활동을 훨씬 넘어선다는 far beyond 라 extends 가 맞다 — 바르게 쓰인 낱말',
    },
    frame: '권하는 과정이 낳는 결과가 거꾸로 놓였다',
    pairs: {
      answer: [
        { from: 'The (c) missing ingredient', to: 'minds-on 이 빠진 재료', k: '권하는 것' },
        { from: 'can bring this about', to: '그 과정이 이것을 낳는다', k: '결과' },
        { from: 'Uncertainty', to: '좋은 결과라면 확실성 쪽이어야', k: '거꾸로 놓인 낱말' },
      ],
      lures: {
        1: [{ from: 'merely engaging in activities', to: 'manipulating(조작)', k: '손 활동', kind: '그대로 맞음', keep: 'hands-on' }],
        2: [{ from: 'not (b) inherent in the materials', to: 'inherent(내재)', k: 'not … but 대비', kind: '그대로 맞음', keep: '사고에 있는 지식' }],
        3: [{ from: 'a dangerous phrase', to: 'missing(빠진)', k: '빠진 재료', kind: '그대로 맞음', keep: 'minds-on' }],
        5: [{ from: 'far beyond', to: 'extends(넘어섬)', k: '범위', kind: '그대로 맞음', keep: '손 활동 너머' }],
      },
    },
  },
  case_line: { cue: '빠진 재료라던 minds-on 과정이 can bring this about 으로 낳는 것이 불확실성이라면 앞뒤가 맞지 않는다', evidence: [4, 5], quotes: ['can bring this about'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「낱말이 다 어려워서 어느 게 이상한지 모르겠어요.」 이랬죠? // 뜻보다 방향을 봐요.', '여러분, 이 글은 손으로 하는 과학 활동과 머리로 하는 활동을 맞세워요.', '글쓴이가 어느 쪽을 더 권하는지 먼저 잡아요.']),
        cue('intro', 'ability', ['밑줄 낱말마다 반대말로 바꿔 읽어 보고, 글쓴이가 권하는 방향과 어느 쪽이 맞는지 대요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '밑줄 낱말을 판단하기 전에 잡을 것은?', options: ['글쓴이가 권하는 방향', '낱말의 사전 뜻'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:4', ['빠진 재료를 말한 문장으로 가요. 무엇이 빠졌대요? //', en('the “minds-on” part'), '머리로 하는 부분이에요. 글쓴이가 권하는 쪽이죠.'], 700),
        cue('evidence', 'sentence:5', ['다음 문장은 그 과정을 풀어요. 개념을 다시 만들고, 토론하고, 자기 선입견을 따져 봐요.', '그런 과정이 무엇을 낳는다고 해요? //', en('can bring this about'), '그런데 그 this 가 불확실성이래요.'], 700),
        cue('evidence', 'answer', ['권하는 과정이 불확실성을 낳는다면 권할 이유가 없어요. 확실성 쪽이어야 앞뒤가 맞아요.', line(E, '2020#42')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '빠진 재료를 말한 문장을 짚어 보세요', accept: [4] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「조작한다, 나쁜 뜻 아닌가요?」', '일 번 고른 친구들, 이랬죠. manipulate 를 속인다는 뜻으로 읽었어요.', '여기선 손 활동 이야기예요. 활동에 참여하고 물건을 손으로 다루는 거죠.'], 600),
          cue('eliminate', 'reject:1', ['활동 참여와 나란히 묶인 손 동작이라 맞아요.', '낱말의 나쁜 뜻이 떠오르면 and 로 나란한 말과 같은 결인지 먼저 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['물건을 손으로 다룬다는 뜻, 손 활동과 같은 결이에요.', 'and 로 나란한 말과 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「지식이 재료에 들어 있다, 이게 맞는 말인가?」', '이 번 고른 친구들, 이랬죠. 앞에 not 이 있는 걸 놓쳤어요.', '문장 짜임을 봐요. 재료 자체에 있는 게 아니라, 사고와 메타인지에 있대요.'], 600),
          cue('eliminate', 'reject:2', ['not 다음 자리라서 inherent 가 그대로 맞아요.', 'not 다음 but 이 보이면 두 자리를 반대로 세워 놓고 낱말을 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['재료가 아니라 사고에 있다, not 뒤라 맞아요.', 'not 과 but 을 함께 봐요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:4', ['「빠졌다고? 오히려 핵심 재료라는 말 아닐까?」', '삼 번 고른 친구들, 이랬죠. missing 을 거꾸로 바꿔 읽고 싶었어요.', '바로 앞에서 hands-on 은 위험한 말이라고 했어요.'], 600),
          cue('eliminate', 'reject:3', ['그러니 그동안 빠져 있던 게 minds-on 이라는 말이 이어져요. 맞아요.', '빠졌다, 부족하다 같은 말은 앞에서 무엇을 비판했는지와 대 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['그동안 빠진 재료가 minds-on, 맞아요.', '앞에서 비판한 것과 대요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:7', ['「넘어선다고? 손 활동이면 충분하다는 말 아닌가?」', '오 번 고른 친구들, 이랬죠.', '그 문장 뒤를 봐요.', en('far beyond a “hands-on activity.”'), '손 활동을 훨씬 넘어선대요.'], 600),
          cue('eliminate', 'reject:5', ['글 끝도 배움은 의미를 만드는 데서 온다고 해요. 손 활동 너머예요.', 'far beyond 같은 정도 말은 글 끝 결론과 같은 쪽인지 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['손 활동을 훨씬 넘어선다, 글 결론과 같아요.', '정도 말은 결론과 대요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
