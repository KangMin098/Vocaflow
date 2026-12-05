// scripts/csat/bundle-drain/2026/crew-s/gen.cjs
// 2026 수능 25 · 26 · 27 · 29 · 30 — 최신 분석에 오답 함정 이름이 비어 있어 도장 없는(noStamp) item-v1 로 쓴다.
// 원천: input.json(case-line-export, 읽기 전용). 출력: items.out.json. 적재: node ../crew-a/merge.cjs 와 같은 방식(merge.cjs).
// 값은 분석본(choice_analysis · confirmed_at) · 지문에 있는 것만 쓴다. 오답 조각은 함정 이름 · 「함정」을 말하지 않는다.
const fs = require('fs')
const path = require('path')

const DIR = __dirname
const src = JSON.parse(fs.readFileSync(path.join(DIR, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))

const en = (t) => ({ en: t })
const cue = (r, t, s, p = 500) => ({ r, t, p, s })
const frag = (...cues) => ({ cues })
const LINE = {
  'R-CHART': '선지는 도표 값을 비교 · 순위로 말한다. 범주와 단위를 확인하고 직접 계산한다.',
  'R-FACT': '선지는 지문 진술의 한 성분을 바꾼다. 주체 · 대상 · 행동 · 때를 하나씩 맞댄다.',
  'R-NOTICE': '안내문은 대상 · 조건 · 숫자로 이뤄진다. 선지 항목을 안내문 항목에 하나씩 맞댄다.',
  'R-GRAMMAR': '밑줄 자리가 요구하는 형태를 먼저 정한다. 뜻이 아니라 구조로 맞댄다.',
  'R-VOCAB': '문맥이 낱말이 가야 할 방향을 정한다. 밑줄 낱말을 반대말로 바꿔 읽어 본다.',
}

const items = {}

// ── 2026#25 R-CHART ─────────────────────────────────────────────
// 값: confirmed_at — Every Day/Less Often: 문자 55/13 · 전화 19/41 · 이메일 6/43 · 화상 7/37
items['2026#25'] = {
  type_id: 'R-CHART',
  noStamp: true,
  note: {
    typeScene: {
      kind: 'calc',
      source: 'chart',
      rows: [
        { choice: 'Every Day 문자가 최고', cat: 'Every Day · 네 방식', unit: '%', value: '55 · 19 · 6 · 7', how: '55 가 가장 크다 — 맞다' },
        { choice: 'Less Often 전화가 문자의 두 배 넘음', cat: 'Less Often · 전화 · 문자', unit: '%', value: '41 · 13', how: '13 × 2 = 26, 41 > 26 — 맞다' },
        { choice: '전화 Every Day < Less Often', cat: '전화 · 두 범주', unit: '%', value: '19 · 41', how: '19 < 41 — 맞다' },
        { choice: 'Less Often 이메일이 2위', cat: 'Less Often · 네 방식', unit: '%', value: '13 · 41 · 43 · 37', how: '43 이 가장 커서 이메일은 1위, 2위는 전화 41 — 순위가 어긋났다', off: true },
        { choice: '화상 채팅 Less Often > Every Day', cat: '화상 채팅 · 두 범주', unit: '%', value: '37 · 7', how: '37 > 7 — 맞다' },
      ],
      content: 'Less Often 칸에서 이메일 순위가 진술과 어긋나 도표와 맞지 않는다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    roles: ['intro', 'claim', 'claim', 'claim', 'claim', 'claim'],
    evidence: [4],
    lureSpots: { 1: [1], 2: [2], 3: [3], 5: [5] },
    lureHow: {
      1: 'Every Day 칸 문자 55 가 전화 19 · 이메일 6 · 화상 7 보다 커서 도표와 맞는 진술이다',
      2: 'Less Often 칸 전화 41 은 문자 13 의 두 배인 26 보다 커서 도표와 맞는 진술이다',
      3: '전화는 Every Day 19 가 Less Often 41 보다 작아 도표와 맞는 진술이다',
      5: '화상 채팅은 Less Often 37 이 Every Day 7 보다 커서 도표와 맞는 진술이다',
    },
    frame: '순위가 한 칸 내려간 진술',
    cue: 'Less Often 칸을 크기 순으로 세우면 이메일 43 이 맨 위다 — 2위라는 진술은 순위를 한 칸 내렸다',
    pairs: {
      answer: [
        { from: 'In the category of Less Often', to: 'Less Often 칸 — 꺼낼 범주', k: '범주' },
        { from: 'emailing', to: '이메일 43 — 넷 중 최고', k: '값' },
        { from: 'the second highest', to: '2위는 전화 41 — 순위가 어긋남', k: '어긋난 칸' },
      ],
      lures: {
        1: [{ from: 'the highest percentage', to: '55 가 넷 중 최고', k: '순위', kind: '참 진술', keep: 'Every Day 칸' }],
        2: [{ from: 'more than twice', to: '41 > 13 × 2 = 26', k: '배수', kind: '참 진술', keep: 'Less Often 칸' }],
        3: [{ from: 'lower than', to: '19 < 41', k: '비교', kind: '참 진술', keep: '전화 막대' }],
        5: [{ from: 'higher than', to: '37 > 7', k: '비교', kind: '참 진술', keep: '화상 채팅 막대' }],
      },
    },
  },
  case_line: { cue: 'Less Often 칸 숫자를 줄 세우면 이메일 43 이 전화 41 을 넘어, 2위라는 진술이 순위를 한 칸 내렸다', evidence: [4], quotes: ['Less Often'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「막대가 길면 크겠지.」 이랬죠? // 도표는 눈대중이 아니라 숫자로 봐요.', '여러분, 도표 문제는 선지 하나마다 계산 한 번이에요.', '이 도표는 연락 방식 넷을 매일과 가끔, 두 범주로 나눠 보여 줘요.']),
        cue('intro', 'ability', ['선지를 읽으면 어느 범주 이야기인지 먼저 정하고, 그 칸 숫자만 꺼내요.', '가장 높다, 두 배다, 더 낮다. 말마다 필요한 계산이 달라요.', '이번엔 일치하지 않는 것을 찾으니, 계산이 틀어지는 선지는 하나예요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '도표 선지를 읽고 먼저 정할 것은?', options: ['어느 범주 칸인지', '막대 전체 길이'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:4', ['이 선지는 가끔 범주, Less Often 칸 이야기예요. 거기 숫자를 꺼내 봐요.', '문자 13, 전화 41, 이메일 43, 화상 채팅 37. // 제일 큰 게 뭐예요?', '이메일 43이에요. 전화 41보다 둘 더 커요.'], 700),
        cue('evidence', 'sentence:4', ['그런데 선지는 이메일을 뭐라고 했어요? //', en('the second highest'), '2위래요. 실제로는 1위죠. 2위 자리는 전화 41이 차지해요.'], 700),
        cue('evidence', 'answer', ['왜 헷갈리냐면, 이메일은 매일 칸이 6 이라 막대 전체가 짧아 보여요.', '범주를 나눠 숫자로 줄 세우면 순위 한 칸이 바로 드러나요.', LINE['R-CHART']], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '이메일 순위를 말한 진술을 짚어 보세요', accept: [4] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「제일 높다는 말, 너무 뻔해서 오히려 틀렸겠지.」', '일 번 고른 친구들, 이랬죠. 뻔해 보이니까 의심부터 했어요.', '매일 칸 숫자를 꺼내 봐요. 문자 55, 전화 19, 이메일 6, 화상 7.'], 600),
          cue('eliminate', 'reject:1', ['55가 나머지 셋보다 훨씬 커요. 문자가 최고, 도표 그대로예요.', '출제자가 뭘 노렸어? // 쉬운 진술을 일부러 의심하게 만드는 거예요.', '다음에 최고나 최저가 나오면 그 범주 숫자 넷을 다 적고 맨 위만 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['매일 칸 문자 55, 넷 중 제일 커요.', '뻔한 진술도 숫자 넷을 적고 맨 위를 확인해요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「두 배라고? 그렇게까지 차이 나나.」', '이 번 고른 친구들, 이랬죠. 배수를 눈으로 재면 꼭 흔들려요.', '가끔 칸에서 전화는 41, 문자는 13이에요.'], 600),
          cue('eliminate', 'reject:2', ['13의 두 배가 몇이에요? // 26이에요.', '41은 26보다 크니까, 두 배가 넘는다는 말이 맞아요.', '다음에 배수가 나오면 작은 값에 곱해서 큰 값과 대 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['전화 41, 문자 13의 두 배는 26. 41이 더 커요.', '배수는 작은 쪽에 곱하고 나서 맞대요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「매일 하는 쪽이 더 많을 텐데, 더 낮다고?」', '삼 번 고른 친구들, 이랬죠. 전화는 매일 한다는 짐작이 끼었어요.', '전화 막대를 봐요. 매일 19, 가끔 41.'], 600),
          cue('eliminate', 'reject:3', ['19가 41보다 작아요. 매일 쪽이 더 낮다는 진술, 그대로 맞아요.', '출제자가 뭘 노렸어? // 내 생활로 도표를 읽는 습관이요.', '다음에 한 방식의 두 범주를 비교하면 그 두 숫자만 꺼내요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['전화는 매일 19, 가끔 41이에요.', '두 범주 비교는 짐작 말고 두 숫자로 해요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:5', ['「화상 채팅은 둘 다 작던데, 어느 쪽이 큰지 모르겠어.」', '오 번 고른 친구들, 이랬죠. 작은 막대라서 대충 넘겼어요.', '화상 채팅은 가끔 37, 매일 7이에요.'], 600),
          cue('eliminate', 'reject:5', ['37이 7보다 커요. 가끔 쪽이 더 높다는 말이 맞아요.', '출제자가 뭘 노렸어? // 짧은 막대는 대충 보는 습관이요.', '다음엔 짧은 막대도 숫자를 꼭 꺼내 적어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['화상 채팅은 가끔 37, 매일 7. 가끔이 더 커요.', '짧은 막대도 숫자로 읽어요.'], 400)),
      },
    },
  },
}

// ── 2026#26 R-FACT ──────────────────────────────────────────────
items['2026#26'] = {
  type_id: 'R-FACT',
  noStamp: true,
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '장소', choice: '①', text: 'Zurich, Switzerland 에서 태어났다' },
        { k: '때', choice: '②', text: '박사 학위는 1924년 — 1920 은 졸업' },
        { k: '때', choice: '③', text: 'Borden 은 1952 · Morrison 은 a year later', off: true },
        { k: '대상', choice: '④', text: '독일어 · 폴란드어 · 스페인어 · 일본어로 번역' },
        { k: '주체', choice: '⑤', text: '대학생 · 대학원생 모두에게 인기 있는 선생님' },
      ],
      content: '선지 내용 — 두 상을 같은 해로 묶었는데, Morrison 상은 한 해 뒤다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [4],
    lureSpots: { 1: [1], 2: [2], 4: [5], 5: [6] },
    lureHow: {
      1: '태어난 곳 Zurich, Switzerland 가 그대로 옮겨진 맞는 진술이다',
      2: '앞의 1920 은 졸업 연도이고, 박사 학위 연도 1924 는 그대로라 맞는 진술이다',
      4: '번역된 언어 넷이 열거되어, 여러 언어로 번역되었다는 말과 맞는다',
      5: '뛰어난 선생님 · 대학생과 대학원생 모두에게 인기가 그대로 옮겨진 맞는 진술이다',
    },
    frame: '때 성분 하나가 바뀐 진술',
    cue: 'In 1952 는 Borden Award 에만 걸리고, Morrison Award 앞에는 a year later 가 따로 있다',
    pairs: {
      answer: [
        { from: 'In 1952', to: 'Borden Award 받은 해', k: '때' },
        { from: 'a year later', to: 'Morrison Award 는 1953', k: '때' },
        { from: 'the Morrison Award', to: '1952년 수상 — 해가 바뀜', k: '어긋난 성분' },
      ],
      lures: {
        1: [{ from: 'born in Zurich, Switzerland', to: 'Zurich 에서 태어남', k: '장소', kind: '참 진술', keep: '출생지' }],
        2: [{ from: 'earned his doctoral degree in 1924', to: '1924년 박사 학위', k: '때', kind: '참 진술', keep: '학위 연도' }],
        4: [{ from: 'translated into German, Polish', to: '여러 언어로 번역', k: '대상', kind: '참 진술', keep: '번역' }],
        5: [{ from: 'an outstanding teacher', to: '뛰어난 선생님', k: '주체', kind: '참 진술', keep: '대학생과 대학원생' }],
      },
    },
  },
  case_line: { cue: 'a year later 가 Morrison Award 를 한 해 뒤로 밀어, 두 상은 같은 해에 받은 것이 아니다', evidence: [4], quotes: ['a year later', 'Morrison Award'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「인물 소개 글, 다 맞는 말 같아.」 이랬죠? // 낱말이 같아도 성분 하나는 바뀌어 있어요.', '여러분, 인물 글 일치 문제는 연도와 이름을 붙잡고 읽어요.', '이 글은 태어난 곳, 학위, 연구, 상, 책, 가르친 일 차례로 흘러가요.']),
        cue('intro', 'ability', ['선지 하나 읽으면 그 말이 있는 문장으로 가서, 누가 · 무엇을 · 언제를 하나씩 대요.', '연도가 둘 이상 붙은 문장은 어느 연도가 어느 일에 붙는지 끝까지 따라가요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '연도가 둘 붙은 문장에서 할 일은?', options: ['연도마다 붙은 일을 짝짓기', '앞 연도로 다 읽기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:4', ['상 이야기 문장으로 가요. 상이 몇 개예요? // 둘이에요.', 'Borden 상 앞에는 1952 가 붙어 있어요. 그럼 Morrison 상은? //', en('a year later'), '한 해 뒤예요. 1953년이죠.'], 700),
        cue('evidence', 'sentence:4', ['선지는 두 상을 다 같은 해에 받았다고 해요.', '상 이름도, 연도도 지문에 있는 말이라 낱말만 짝지으면 맞아 보여요.', '바뀐 건 Morrison 상이 붙은 해, 성분 하나예요.'], 700),
        cue('evidence', 'answer', ['상 이름 둘과 1952 는 맞고, Morrison 상의 해 하나만 틀렸어요.', 'and 로 이어 붙인 두 사건에 연도가 하나만 보이면, 뒤 사건의 때를 따로 찾아요.', LINE['R-FACT']], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '두 상의 해가 적힌 문장을 짚어 보세요', accept: [4] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「Zurich 이 스위스였나, 헷갈리네.」', '일 번 고른 친구들, 이랬죠. 도시 이름이 낯설어 의심했어요.', '태어난 곳 문장을 봐요.', en('born in Zurich, Switzerland'), '도시도 나라도 그대로예요.'], 600),
          cue('eliminate', 'reject:1', ['낯선 지명이어도 지문에 그 철자 그대로 있으면 맞는 진술이에요.', '다음에 장소 선지가 나오면 도시와 나라를 한 글자씩 대 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['출생지 Zurich, Switzerland, 지문 그대로예요.', '낯선 지명은 철자부터 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「학위 받은 해가 1920이었던 것 같은데.」', '이 번 고른 친구들, 이랬죠. 한 문장에 연도가 둘이에요.', '1920은 졸업한 해, 1924는 박사 학위를 받은 해예요.'], 600),
          cue('eliminate', 'reject:2', ['선지는 박사 학위 연도를 말했으니 1924와 대야 해요. 맞아요.', '출제자가 뭘 노렸어? // 앞 연도를 먼저 잡는 습관이요.', '다음엔 연도마다 붙은 일을 먼저 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['박사 학위는 1924년, 졸업이 1920년이에요.', '연도 옆의 일부터 짝지어요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:5', ['「번역됐다는 말, 본 것 같기도 하고.」', '사 번 고른 친구들, 이랬죠. 책 문장을 끝까지 안 읽었어요.', '책 문장 끝에 언어가 넷 나와요. 독일어, 폴란드어, 스페인어, 일본어.'], 600),
          cue('eliminate', 'reject:4', ['넷이면 여러 언어 맞죠. 그대로 맞는 진술이에요.', '다음에 여러, 많은 같은 말이 나오면 지문에서 열거된 수를 세어 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['번역 언어가 넷, 여러 언어 맞아요.', '여러라는 말은 열거를 세어 확인해요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:6', ['「인기 있는 선생님, 대학원생 얘기도 있었나?」', '오 번 고른 친구들, 이랬죠. 대상이 둘이라 하나를 놓쳤어요.', en('undergraduates and graduate students alike'), '대학생과 대학원생 둘 다예요.'], 600),
          cue('eliminate', 'reject:5', ['뛰어난 선생님, 두 대상 모두에게 인기. 선지 그대로예요.', '다음에 대상이 둘 묶인 선지면 지문에서 and 양쪽을 다 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['대학생, 대학원생 둘 다에게 인기였어요.', '대상이 둘이면 and 양쪽을 봐요.'], 400)),
      },
    },
  },
}

// ── 2026#27 R-NOTICE ────────────────────────────────────────────
items['2026#27'] = {
  type_id: 'R-NOTICE',
  noStamp: true,
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '주제', choice: '①', text: 'Happy School Life — 행복한 학교생활' },
        { k: '대상', choice: '②', text: '모든 학년 학생이 참가' },
        { k: '장소', choice: '③', text: '학교 웹사이트에 올린다' },
        { k: '숫자', choice: '④', text: '뽑는 종소리는 Three — 셋', off: true },
        { k: '대상', choice: '⑤', text: '우승자마다 무선 스피커' },
      ],
      content: '선지 내용 — 투표 방식은 맞는데, 뽑는 수가 셋이 아니라 넷이다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [3],
    lureSpots: { 1: [1], 2: [2], 3: [2], 5: [4] },
    lureHow: {
      1: '주제 Happy School Life 가 행복한 학교생활로 그대로 옮겨진 맞는 진술이다',
      2: '참가 대상인 Wakeville 고등학교 모든 학년 학생이 그대로라 맞는 진술이다',
      3: '업로드 장소 학교 웹사이트가 그대로다 — 1MB 제한은 선지가 말하지 않는다',
      5: '우승자가 각자 무선 스피커를 받는다는 시상이 그대로라 맞는 진술이다',
    },
    frame: '수량 하나가 바뀐 진술',
    cue: '선정 방법 줄은 방식(학생 투표)과 수(Three)를 함께 적었다 — 방식만 맞고 수가 바뀌었다',
    pairs: {
      answer: [
        { from: 'selected by student vote', to: '학생 투표 — 방식은 같음', k: '방식' },
        { from: 'Three school bell sounds', to: '네 개 — 수량이 바뀜', k: '숫자' },
      ],
      lures: {
        1: [{ from: 'Happy School Life', to: '행복한 학교생활', k: '주제', kind: '참 진술', keep: '주제' }],
        2: [{ from: 'students of all grades', to: '모든 학년 학생', k: '대상', kind: '참 진술', keep: '참가 대상' }],
        3: [{ from: 'Upload entries to our school website', to: '학교 웹사이트에 업로드', k: '장소', kind: '참 진술', keep: '제출 방법' }],
        5: [{ from: 'each get a wireless speaker', to: '무선 스피커', k: '혜택', kind: '참 진술', keep: '우승자' }],
      },
    },
  },
  case_line: { cue: '선정 방법 줄의 Three 가 뽑힐 종소리를 셋으로 정해, 투표 방식이 맞아도 수가 어긋난다', evidence: [3], quotes: ['Three'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「안내문은 훑기만 해도 다 맞아 보여요.」 이랬죠? // 항목 이름표부터 붙여요.', '여러분, 이 안내문은 주제, 마감, 참가 대상, 제출 방법, 뽑는 방법, 상으로 나뉘어 있어요.', '선지 하나는 이 가운데 한 항목만 건드려요.']),
        cue('intro', 'ability', ['선지를 읽고 항목을 정하면, 그 항목에서 방식, 대상, 숫자를 하나씩 대요.', '셋 가운데 하나만 바뀌어도 어긋난 선지예요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '안내문 선지를 읽고 먼저 붙일 것은?', options: ['항목 이름표', '전체 인상'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:3', ['뽑는 방법 항목을 봐요. 어떻게 뽑아요? //', en('by student vote'), '학생 투표예요. 선지도 투표라고 했죠. 여기까진 맞아요.'], 700),
        cue('evidence', 'sentence:3', ['그럼 몇 개를 뽑아요? //', en('Three school bell sounds'), '셋이에요. 선지는 넷이라고 했어요. 숫자 하나만 바뀌었어요.'], 700),
        cue('evidence', 'answer', ['방식이 맞는 걸 보고 멈추면 이 숫자를 놓쳐요.', '주제, 대상, 업로드, 상을 말한 넷은 항목 그대로였어요.', '선정 방법 줄 하나에 방식과 수, 두 성분이 함께 들어 있었던 거예요.', LINE['R-NOTICE']], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '뽑는 수가 적힌 항목을 짚어 보세요', accept: [3] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「주제가 영어라 뜻이 애매했어.」', '일 번 고른 친구들, 이랬죠. 영어 주제를 우리말로 옮기다 멈췄어요.', en('Happy School Life'), '행복한 학교생활, 말 그대로예요.'], 600),
          cue('eliminate', 'reject:1', ['주제 항목을 그대로 옮긴 선지라 맞아요.', '다음에 영어 제목이 우리말로 바뀐 선지면 낱말 셋을 하나씩 대 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['주제는 행복한 학교생활, 안내문 그대로예요.', '영어 제목은 낱말마다 옮겨 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「참가 대상이 일부 학년만 아니었나?」', '이 번 고른 친구들, 이랬죠. 학교 대회는 학년 제한이 흔하다는 짐작이요.', '참가 대상 항목을 봐요.', en('students of all grades'), '모든 학년이에요.'], 600),
          cue('eliminate', 'reject:2', ['학년 제한, 안내문 어디에도 없어요. 선지와 같아요.', '다음에 대상 선지가 나오면 all, only 같은 범위 말부터 찾아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['참가는 모든 학년 학생이에요.', '범위 말 all 부터 찾아요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:2', ['「파일 크기 제한 얘기가 빠졌으니 틀린 거 아냐?」', '삼 번 고른 친구들, 이랬죠. 선지에 없는 조건을 찾아다녔어요.', '제출 항목에는 올릴 곳이 학교 웹사이트라고 적혀 있어요.'], 600),
          cue('eliminate', 'reject:3', ['1MB 제한은 선지가 말하지 않았어요. 말하지 않은 건 어긋날 수도 없어요.', '선지가 말한 장소만 대면 맞는 진술이에요.', '다음엔 선지가 말한 것만 대고, 빠진 조건은 신경 쓰지 않아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['올릴 곳은 학교 웹사이트, 선지 그대로예요.', '선지에 없는 조건은 판단에 넣지 않아요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:4', ['「스피커는 한 명만 받는 거 아닌가?」', '오 번 고른 친구들, 이랬죠. 상은 한 사람이 받는다는 짐작이요.', '상 항목을 봐요.', en('each get a wireless speaker'), '우승자마다 하나씩이에요.'], 600),
          cue('eliminate', 'reject:5', ['선지는 우승자가 무선 스피커를 받는다고만 했어요. 맞아요.', '다음에 상 선지가 나오면 누가, 무엇을 받는지 두 칸만 대 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['우승자는 각자 무선 스피커를 받아요.', '상은 받는 사람과 받는 것, 두 칸만 대요.'], 400)),
      },
    },
  },
}

// ── 2026#29 R-GRAMMAR ───────────────────────────────────────────
items['2026#29'] = {
  type_id: 'R-GRAMMAR',
  noStamp: true,
  note: {
    roles: ['context', 'form', 'form', 'rel', 'form', 'rel'],
    evidence: [2],
    lureSpots: { 1: [1], 3: [3], 4: [4], 5: [5] },
    lureHow: {
      1: '형용사 + enough 뒤에 이어지는 to부정사 구문이라 to 가 맞다',
      3: 'live 는 목적어를 받지 않아, 선행사 환경을 받으려면 전치사 + 관계사가 맞다',
      4: '우리는 동기를 부여받는 쪽이고 뒤에 목적어가 없어 수동 분사가 맞다',
      5: 'that 은 복수 pools 를 받아 exceed 가 맞고, greatly 는 동사를 꾸미는 부사다',
    },
    frame: '정동사 자리가 비었다',
    pairs: {
      answer: [
        { from: 'The package of tools', to: '주어(단수)', k: '주어' },
        { from: 'used by any group of foragers', to: '주어를 꾸미는 분사구 — 동사 아님', k: '수식' },
        { from: 'being', to: 'is — 정동사 자리', k: '동사 자리', kind: '준동사 → 정동사' },
      ],
      lures: {
        1: [{ from: 'smart enough', to: 'to solve(to부정사)', k: 'enough + to', kind: '그대로 맞음', keep: 'to부정사' }],
        3: [{ from: 'environments … we live', to: 'in which', k: '전치사 + 관계사', kind: '그대로 맞음', keep: '완전한 절' }],
        4: [{ from: 'we are motivated to learn', to: 'motivated(수동)', k: '분사', kind: '그대로 맞음', keep: '수동 분사' }],
        5: [{ from: 'pools of adaptive information', to: 'exceed(복수) · greatly(부사)', k: '부사', kind: '그대로 맞음', keep: '부사' }],
      },
    },
  },
  case_line: { cue: 'used 는 주어를 꾸미는 말일 뿐이라, 긴 주어 뒤 술어 자리에 being 이 서면 문장에 정동사가 없다', evidence: [2], quotes: ['used', 'being'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「우리말로 옮기면 다 말이 되는데요.」 이랬죠? // 어법은 뜻이 아니라 자리예요.', '여러분, 밑줄 다섯 개마다 그 자리가 어떤 형태를 받는지부터 정해요.', '이 글은 사람이 혼자서는 모자라고, 남에게 배워서 적응한다는 이야기예요.']),
        cue('intro', 'ability', ['주어가 길게 늘어난 문장이 나오면, 주어가 어디서 끝나는지 손으로 끊어요.', '그다음 그 문장에 진짜 동사가 있는지 세어 봐요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '밑줄을 보면 먼저 정할 것은?', options: ['그 자리가 받는 형태', '우리말 뜻'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:2', ['도구 꾸러미 문장으로 가요. 주어가 어디까지예요? //', en('The package of tools'), '도구, 채집 기술, 생태 지식, 사회 관계까지 길게 이어져요.', '이 긴 덩어리 전체가 주어 하나예요.'], 700),
        cue('evidence', 'sentence:2', [en('used by any group of foragers'), '이 used, 동사처럼 보이죠? // 아니죠, 주어를 뒤에서 꾸미는 분사예요.', '그럼 이 문장 동사는 어디 있어요? // 없어요. being 은 정동사가 못 돼요.'], 700),
        cue('evidence', 'answer', ['주어는 꾸러미 하나, 단수죠. 앞뒤가 현재로 일반 사실을 말하니 is 로 고쳐요.', LINE['R-GRAMMAR']], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '동사 자리가 빈 문장을 짚어 보세요', accept: [2] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「to 가 왜 여기 있지? 동사가 와야 할 것 같은데.」', '일 번 고른 친구들, 이랬죠.', en('smart enough as individuals'), '형용사 enough 뒤에 to부정사가 이어지는 구문이에요. 풀 만큼 똑똑하다, 이 뜻이죠.'], 600),
          cue('eliminate', 'reject:1', ['이 문장 동사는 are 로 이미 있어요. 그러니 to부정사가 제자리예요.', '다음에 enough 가 보이면 뒤에 to 가 오는지부터 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['enough 뒤 to부정사, 바른 형태예요.', 'enough 가 보이면 to 부터 찾아요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「in which, 그냥 which 면 안 되나?」', '삼 번 고른 친구들, 이랬죠.', en('in which we live'), 'live 는 목적어를 받지 않아요. 환경 안에서 사는 거죠.', '그래서 전치사 in 이 관계사 앞에 와야 해요.'], 600),
          cue('eliminate', 'reject:3', ['in which 뒤가 we live 로 완전한 절이에요. 형태가 맞아요.', '다음엔 관계사 뒤 절에 빈자리가 있는지 세어 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['live 는 목적어가 없어 in which 가 맞아요.', '관계사 뒤 절의 빈자리를 세요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', ['「동기를 주는 거니까 motivating 아냐?」', '사 번 고른 친구들, 이랬죠.', '우리가 동기를 주는 쪽이에요, 받는 쪽이에요? // 받는 쪽이에요.', 'motivate 는 목적어가 필요한데 뒤에 목적어가 없어요. 그래서 수동 분사예요.'], 600),
          cue('eliminate', 'reject:4', ['be 동사 뒤 motivated, 바른 형태예요.', '다음에 분사가 나오면 주어가 하는 쪽인지 당하는 쪽인지 먼저 정해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['우리는 동기를 받는 쪽, motivated 가 맞아요.', '분사는 주어가 하는지 받는지부터 정해요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:5', ['「greatly 가 아니라 great 여야 하나?」', '오 번 고른 친구들, 이랬죠.', 'that 이 받는 건 정보 웅덩이, pools 예요. 복수라 exceed 가 맞아요.', 'greatly 는 그 동사 exceed 를 꾸며요. 동사를 꾸미는 건 부사죠.'], 600),
          cue('eliminate', 'reject:5', ['형용사 great 로는 동사를 꾸밀 수 없어요. 형태가 바르게 놓였어요.', '다음엔 밑줄 낱말이 무엇을 꾸미는지 화살표로 이어 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['greatly 는 동사 exceed 를 꾸미는 부사예요.', '꾸미는 대상부터 화살표로 이어요.'], 400)),
      },
    },
  },
}

// ── 2026#30 R-VOCAB ─────────────────────────────────────────────
items['2026#30'] = {
  type_id: 'R-VOCAB',
  noStamp: true,
  note: {
    typeScene: { kind: 'vocab', clues: ['the end goal of winning', 'get away with'], need: '경쟁 이점을 얻으려 한다', word: 'abandon', says: '버린다', swap: 'gain' },
    roles: ['frame', 'frame', 'frame', 'case', 'case', 'case', 'case', 'point'],
    evidence: [6],
    support: [7],
    lureSpots: { 1: [1], 2: [2], 3: [5], 4: [6] },
    lureHow: {
      1: '버린다는 casting aside 의 대상이 보편 기준이라, 절대적 도덕 기준이 그대로 맞는다 — 바르게 쓰인 낱말',
      2: '결과가 중요하다는 말에 so 로 이어져, 목적이 수단을 정당화한다는 결론이 맞다 — 바르게 쓰인 낱말',
      3: '친구를 아끼고 계속 함께 경기하고 싶은 마음이 스스로 반칙을 인정하는 이유라 맞다 — 바르게 쓰인 낱말',
      4: '친선 경기의 반칙 인정이 곧 상대 배려라, 공식 경기에서 승리보다 뒤로 밀린 것이 배려라는 대조가 맞다 — 바르게 쓰인 낱말',
    },
    frame: '승리 목표가 낱말의 방향을 정한다',
    pairs: {
      answer: [
        { from: 'the end goal of winning', to: '승리라는 목표', k: '목표' },
        { from: 'get away with as many actions', to: '반칙을 감춰 이기려 함', k: '행동' },
        { from: 'abandon', to: '얻는다(gain) 쪽이어야', k: '거꾸로 놓인 낱말' },
      ],
      lures: {
        1: [{ from: 'casting aside', to: 'absolute 기준을 버림', k: '버리는 대상', kind: '그대로 맞음', keep: '기준 없음' }],
        2: [{ from: 'what matters is the outcome', to: 'justifies', k: '결과 중심 결론', kind: '그대로 맞음', keep: '결과 중심' }],
        3: [{ from: 'Caring about', to: 'keep playing', k: '정직의 이유', kind: '그대로 맞음', keep: '친구 관계' }],
        4: [{ from: 'more important than expressing', to: 'concern(배려)', k: '승리와 대조되는 값', kind: '그대로 맞음', keep: '상대 배려' }],
      },
    },
  },
  case_line: { cue: '승리라는 end goal 을 위해 반칙을 감추는 선수가 경쟁 이점을 버린다면 앞뒤가 거꾸로다', evidence: [6, 7], quotes: ['end goal'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「낱말 뜻은 다 아는데, 뭐가 이상한지 모르겠어요.」 이랬죠? // 뜻 말고 방향을 봐요.', '여러분, 이 글은 상황 윤리, 결과가 좋으면 된다는 생각을 다뤄요.', '그리고 친구끼리 하는 농구와 심판이 있는 경기를 맞세워요.']),
        cue('intro', 'ability', ['밑줄 낱말마다 반대말로 바꿔 읽어 보고, 앞뒤 목적과 어느 쪽이 맞는지 대요.', '누가 무엇을 원하는지, 낱말이 그 목적 쪽을 따라가는지 확인해요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '밑줄 낱말을 보면 먼저 할 일은?', options: ['반대말로 바꿔 읽기', '사전 뜻 떠올리기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:6', ['But 뒤 공식 경기 문장으로 가요. 선수들에게 제일 중요한 게 뭐예요? //', en('the end goal of winning'), '이기는 거예요. 상대를 배려하는 것보다 중요하대요.'], 700),
        cue('evidence', 'sentence:7', ['글 끝 문장도 같은 방향이에요. 반칙을 최대한 들키지 않고 넘어가려 해요.', '왜요? // 이기려고요. 그런데 그 목적이 뭐라고 적혀 있어요? //', en('abandon competitive advantages'), '경쟁 이점을 버린다고요. 거꾸로죠.'], 700),
        cue('evidence', 'answer', ['반대말 gain 으로 바꿔 읽으면 이기려는 목적과 딱 맞아요.', LINE['R-VOCAB']], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '승리가 목표라고 말한 문장을 짚어 보세요', accept: [6] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「상황 윤리가 절대 기준을 버린다고? 거꾸로 아냐?」', '일 번 고른 친구들, 이랬죠.', en('casting aside'), '버린다는 뜻이에요. 무엇을 버려요? //', '바로 뒤에서 보편 기준이 없다고 다시 말해요. 버리는 건 절대적인 기준이 맞아요.'], 600),
          cue('eliminate', 'reject:1', ['absolute 를 반대말로 바꾸면 상대적 기준을 버린다가 돼요. 글과 안 맞죠.', '다음엔 버리는 대상이 무엇인지 뒤 문장에서 다시 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['버리는 건 절대 기준, absolute 가 맞아요.', '반대말로 읽어 어색하면 원래 낱말이 맞아요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「정당화한다, 너무 센 말 같아.」', '이 번 고른 친구들, 이랬죠.', '세미콜론 앞을 봐요. 중요한 건 결과래요. 그리고 so 로 결론을 이어요.', '결과가 중요하면 목적이 수단을 정당화하죠.'], 600),
          cue('eliminate', 'reject:2', ['justifies 를 반대로 바꾸면 결과 중심 이론과 부딪혀요. 바르게 쓰였어요.', '다음에 so 가 보이면 앞 이유와 같은 방향인지 대 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['결과가 중요하니 목적이 수단을 정당화해요.', 'so 앞뒤 방향을 맞대요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:5', ['「계속 같이 경기하는 게 반칙 인정이랑 무슨 상관이야?」', '삼 번 고른 친구들, 이랬죠.', '친구끼리 농구에서는 스스로 반칙을 말하죠. 그 이유가 이 문장이에요.', '친구를 아끼고, 그 무리와 계속 놀고 싶으니까 정직하게 굴어요.'], 600),
          cue('eliminate', 'reject:3', ['keep playing 을 그만둔다로 바꾸면 이유가 사라져요. 제자리에 놓인 낱말이에요.', '다음엔 these actions 같은 말이 무엇을 받는지 먼저 찾아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['계속 함께 경기하고 싶어서 정직해요.', 'these actions 가 받는 행동부터 찾아요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:6', ['「배려가 이기는 것보다 덜 중요하다니, 이상한데?」', '사 번 고른 친구들, 이랬죠.', 'But 이 친선 경기와 공식 경기를 갈라요.', '친선 경기에서 반칙을 인정한 게 바로 상대를 배려한 행동이었어요.', '공식 경기에선 그 배려보다 승리가 앞서요.'], 600),
          cue('eliminate', 'reject:4', ['concern 을 반대말로 바꾸면 But 의 대조가 무너져요.', '다음에 But 이 나오면 앞뒤가 무엇을 맞바꾸는지 먼저 적어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['공식 경기에선 배려보다 승리가 앞서요.', 'But 앞뒤가 맞바꾸는 값을 적어요.'], 400)),
      },
    },
  },
}

// 결속은 원천에서 그대로 옮긴다
const out = { exam: '2026', spec: 'item-v1', items: {} }
for (const [id, it] of Object.entries(items)) {
  const b = bind[id]
  if (!b) throw new Error(`원천에 ${id} 없음`)
  const { type_id, noStamp, ...rest } = it
  out.items[id] = { type_id, noStamp, analysis_version: b.bind.version, passage_sha: b.bind.passage_sha, ...rest }
}
fs.writeFileSync(path.join(DIR, 'items.out.json'), JSON.stringify(out, null, 2) + '\n')
console.log(Object.keys(out.items).join(' '))
