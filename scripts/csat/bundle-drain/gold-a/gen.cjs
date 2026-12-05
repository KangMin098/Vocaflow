// scripts/csat/bundle-drain/gold-a/gen.cjs
// 지시 10 P1 금표본 A조 — 빈 유형 7개(R-TOPIC · R-TITLE · X-TITLE · R-MOOD · X-BLANK · R-BLANK2 · X-BLANK2) 문항 자료 · 단독 강의 작성본.
// 원천: input.json(case-line-export, 읽기 전용). 출력: items.out.json(item-v1). 적재는 merge.cjs.
const fs = require('fs')
const path = require('path')

const DIR = __dirname
const src = JSON.parse(fs.readFileSync(path.join(DIR, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))

const en = (t) => ({ en: t })
const cue = (r, t, s, p = 500) => ({ r, t, p, s })
const frag = (...cues) => ({ cues })

const T = {
  'R-TOPIC': '필자가 거듭 돌아오는 말이 주제. 선지는 대상 · 관점 · 범위를 다 맞댄다.',
  TITLE: '제목은 필자가 거듭 돌아오는 말을 줄인 것. 비유 제목은 풀어서 주장과 맞댄다.',
  'R-MOOD': '사건이 바뀌는 지점에서 감정이 바뀐다. 앞뒤 감정 표현을 따로 모아 맞댄다.',
  BLANK: '빈칸은 지문에 이미 있는 말을 다시 말한 자리. 넣어 읽어 그 말과 같은 뜻인지 본다.',
  BLANK2: '두 빈칸은 각자 다른 조건을 건다. 두 칸이 다 맞는 쌍만 남긴다.',
}

const items = {}

// ── 2026#23 R-TOPIC ─────────────────────────────────────────────
items['2026#23'] = {
  type_id: 'R-TOPIC',
  note: {
    roles: ['background', 'claim', 'support', 'support', 'support', 'support', 'support', 'conclusion'],
    evidence: [7],
    support: [1, 5, 6],
    lureSpots: { 1: [5], 2: [7], 4: [0, 2], 5: [0] },
    lureHow: {
      1: '거듭 나온 빈도라는 낱말은 두고, 빈도를 중시하라는 관점을 빈도를 조정한 결과로 바꿨다',
      2: '마지막 문장에 잠깐 나온 노선도를 글 전체의 대상으로 삼았다',
      4: '필자가 흔한 실수라고 한 속도 중시를 주제로 올려 방향을 뒤집었다',
      5: '출퇴근 노선이라는 말을 가져와, 글이 다루지 않는 개선 방법으로 바꿨다',
    },
    pairs: {
      answer: [
        { from: 'speed is worthless without frequency', to: '빈도를 중시하는 것의 중요성', k: '관점' },
        { from: 'transit has to exist', to: '대중교통', k: '대상' },
      ],
      lures: {
        1: [{ from: '빈도가 있어야 속도도 쓸모', to: '빈도 조정의 결과', k: '관점', kind: '관점 바뀜', keep: 'frequency' }],
        2: [{ from: '대중교통 전반', to: '노선도 설계', k: '범위', kind: '범위 좁힘', keep: 'transit map' }],
        4: [{ from: '속도보다 빈도', to: '고속 체계', k: '방향', kind: '방향 뒤집힘', keep: 'public transportation' }],
        5: [{ from: '무엇을 중시할지', to: '둘 다 높이는 방법', k: '대상', kind: '대상 바뀜', keep: 'commute services' }],
      },
    },
  },
  case_line: { cue: '정해진 시각에 맞춰 살 게 아니면 speed is worthless without frequency, 곧 자주 와야 빠름도 쓸모가 있다', evidence: [7], quotes: ['speed is worthless without frequency'] },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', ['여러분, 이 글은 속도 이야기로 시작해요.', '그런데 첫 문장부터 조건이 붙어 있어요.', '시간표에 맞춰 움직이는 경우라면, 속도를 앞세워도 된다는 거예요.']),
      cue('intro', 'ability', ['다음 문장에서 필자는 그 밖의 경우를 뭐라고 부를까요? // 흔한 운전자의 실수라고 해요.', '그럼 필자가 거듭 돌아오는 말은 속도일까요, 다른 것일까요?', '끝 문장까지 가서 정해 봅시다.']),
    ),
    transform: frag(
      cue('evidence', 'sentence:7', ['근거는 마지막 문장이에요.', en('speed is worthless without frequency'), '빈도가 없으면 속도는 쓸모가 없다는 말이죠.'], 700),
      cue('evidence', 'map', ['앞 문장들도 같은 곳으로 돌아와요.', '도로는 늘 거기 있지만, 대중교통은 곧 와야만 있는 거예요.', '안 오면 기다리는 시간이 빨라진 시간을 지워 버려요.']),
      cue('evidence', 'answer', ['그러니 대상은 대중교통, 관점은 빈도를 중시하라는 쪽이에요.', '범위도 글 전체와 같아요. // 세 가지가 다 맞는 선지가 하나 남아요.', T['R-TOPIC']], 900),
    ),
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:5', ['빈도라는 낱말이 보여서 고른 분, 이해해요.', '지문에 frequency 는 여러 번 나오거든요.', '그런데 이 선지는 빈도를 조정하면 무엇이 생기는지를 말해요.']),
          cue('eliminate', 'reject:1', ['필자는 빈도를 바꾼 결과를 보여 주지 않아요.', '속도보다 빈도를 먼저 봐야 한다고 판단할 뿐이에요.', '같은 낱말을 다른 관점에 붙인 어휘 함정이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['빈도라는 낱말만 같아요.', '조정한 결과가 아니라 중시하라는 관점이라, 어휘 함정이에요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:7', ['노선도가 마지막 문장에 나와서 끌렸을 거예요.', '그런데 노선도는 그 문장 끝에 잠깐 붙은 예예요.', '속도만 크게 외치는 노선도는 혼란을 심는다는 말이죠.']),
          cue('eliminate', 'reject:2', ['글 전체는 대중교통에서 무엇을 중시할지를 다뤄요.', '노선도 설계 하나로 좁히면 나머지 문장이 다 빠져요.', '글보다 좁게 잡은 범위 과소예요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['노선도는 끝에 잠깐 나온 예예요.', '글 전체를 그 하나로 좁힌 범위 과소예요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:0', ['첫 문장이 속도를 앞세우는 경우로 시작하죠.', '그래서 고속 교통이 주제처럼 보였을 거예요.', '그런데 바로 다음 문장이 그 밖에서는 실수라고 해요.']),
          cue('eliminate', 'reject:4', ['필자는 속도를 앞세우는 쪽을 경계해요.', '빈도 없는 속도는 쓸모가 없다고 끝맺죠.', '필자가 물리친 쪽을 주제로 세운 반대 진술이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['필자는 속도 중시를 실수라고 해요.', '그 쪽을 주제로 올린 반대 진술이에요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:0', ['첫 문장에 출퇴근 노선이 나와서 골랐을 수 있어요.', '속도와 빈도가 둘 다 들어 있으니 넓어 보이기도 하고요.', '그런데 글은 둘을 높이는 방법을 말하지 않아요.']),
          cue('eliminate', 'reject:5', ['필자는 둘 가운데 무엇을 먼저 볼지 판단할 뿐이에요.', '개선 방법은 지문 어디에도 없어요.', '글이 다루지 않는 쪽으로 간 무관한 선지예요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['개선 방법은 글에 없어요.', '무엇을 중시할지와 상관없는 무관한 선지예요.'], 400)),
      },
    },
  },
}

// ── 2026#24 R-TITLE ─────────────────────────────────────────────
items['2026#24'] = {
  type_id: 'R-TITLE',
  note: {
    roles: ['background', 'support', 'claim', 'support', 'conclusion', 'background', 'conclusion'],
    evidence: [4],
    support: [2, 6],
    lureSpots: { 1: [0, 1], 3: [0], 4: [5], 5: [4, 6] },
    lureHow: {
      1: '상업화라는 말은 두고, 위험은 빼고 이익 쪽만 제목으로 올렸다',
      3: '문화가 오락과 묶이는 이야기를, 오락이 문화가 되려는 야망으로 주체를 뒤집었다',
      4: '사회 변화가 새 문화를 낳고 새 문화가 새 체험을 낳는데, 체험이 새 문화를 낳는다고 원인과 결과를 바꿨다',
      5: '균형이라는 낱말과 오락 산업을 가져와, 이익과 원래 뜻의 균형을 투자의 균형으로 바꿨다',
    },
    pairs: {
      answer: [
        { from: 'balance against potential financial gain', to: 'Cash or Soul?', k: '저울 양쪽' },
        { from: 'losing its original ‘message’', to: 'Soul', k: '잃을 수 있는 쪽' },
      ],
      lures: {
        1: [{ from: '이익과 위험의 저울', to: '뜻밖의 이익', k: '범위', kind: '한쪽만', keep: 'Commercialization' }],
        3: [{ from: '문화가 오락과 묶인다', to: '오락이 문화가 되려 한다', k: '주체', kind: '주체 뒤집힘', keep: 'Culturtainment' }],
        4: [{ from: '새 문화가 새 체험을 낳는다', to: '체험이 새 문화를 낳는다', k: '인과', kind: '인과 뒤집힘', keep: 'New Cultures' }],
        5: [{ from: '이익과 원래 뜻의 균형', to: '투자의 균형', k: '대상', kind: '대상 바뀜', keep: 'Balanced · Entertainment Industry' }],
      },
    },
  },
  case_line: { cue: 'balance against potential financial gain 은 이익과 원래 메시지를 저울 양쪽에 올려 둔 결론이다', evidence: [4], quotes: ['balance against potential financial gain'] },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', ['여러분, 이 글은 문화 축제가 돈이 된다는 말로 시작해요.', '정치인도 정책 담당자도 반긴다고 하죠.', '그런데 셋째 문장이 However 로 방향을 틀어요.']),
      cue('intro', 'ability', ['상업화하면 무엇을 잃을 수 있다고 할까요?', '그리고 넷째 문장은 둘을 어떻게 다루라고 할까요?', '제목은 그 결론을 줄인 말이어야 해요.']),
    ),
    transform: frag(
      cue('evidence', 'sentence:2', ['셋째 문장이 한쪽을 세워요.', en('losing its original ‘message’'), '원래 전하던 뜻을 잃을 수 있다는 거죠.'], 700),
      cue('evidence', 'sentence:4', ['넷째 문장이 저울을 꺼내요.', en('balance against potential financial gain'), '그 위험을 돈이 되는 이익과 맞대어 따져야 한대요.']),
      cue('evidence', 'answer', ['돈은 이익 쪽, 영혼은 원래 뜻 쪽이에요.', '물음 꼴 제목을 풀면, 둘 중 무엇을 지킬지 묻는 말이 돼요.', '글의 결론과 같은 저울이죠.', T.TITLE], 900),
    ),
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', ['상업화와 이익, 둘 다 지문에 있는 말이에요.', '첫 두 문장이 이익을 길게 설명하거든요.', '그래서 이 제목이 맞아 보였을 거예요.']),
          cue('eliminate', 'reject:1', ['그런데 그 뒤에 원래 뜻을 잃는 위험이 와요.', '결론은 이익과 위험을 함께 저울에 올리는 거예요.', '한쪽만 제목으로 키운 부분 사실이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['이익은 저울의 한쪽뿐이에요.', '위험을 뺀 부분 사실이에요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:0', ['컬처테인먼트라는 낱말이 제목에 그대로 있죠.', '그래서 글의 대상과 같아 보였을 거예요.', '그런데 누가 무엇이 되려 하는지를 보세요.']),
          cue('eliminate', 'reject:3', ['글은 문화 행사가 오락 산업과 묶이는 이야기예요.', '선지는 오락이 문화가 되려 한다고 해요.', '움직이는 쪽을 바꾼 주체 역전이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['문화가 오락과 묶이는 거예요.', '오락이 문화가 되려 한다는 건 주체 역전이에요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:5', ['여섯째 문장에 새 문화가 나와서 끌렸을 거예요.', '그런데 그 문장의 순서를 따라가 보세요.', '사회 변화가 새 문화를 낳고, 새 문화가 새 체험을 낳아요.']),
          cue('eliminate', 'reject:4', ['선지는 새 문화가 컬처테인먼트의 열매라고 해요.', '낳는 쪽과 나오는 쪽이 바뀌었죠.', '원인과 결과를 맞바꾼 인과 역전이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['새 문화가 새 체험을 낳아요.', '거꾸로 이은 인과 역전이에요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:4', ['균형이라는 말이 넷째 문장에 있죠.', '오락 산업도 마지막 문장에 나와요.', '낱말 둘이 다 보여서 골랐을 거예요.']),
          cue('eliminate', 'reject:5', ['그런데 지문의 균형은 투자를 고르게 나누는 게 아니에요.', '원래 뜻과 돈이 되는 이익 사이의 균형이죠.', '같은 낱말로 다른 것을 말한 어휘 함정이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['균형이라는 낱말만 같아요.', '투자 이야기로 바꾼 어휘 함정이에요.'], 400)),
      },
    },
  },
}

// ── 2026#41 X-TITLE ─────────────────────────────────────────────
items['2026#41'] = {
  type_id: 'X-TITLE',
  note: {
    roles: ['claim', 'support', 'background', 'support', 'support', 'support', 'conclusion', 'support', 'conclusion'],
    evidence: [6],
    support: [0, 1, 7],
    lureSpots: { 1: [2], 3: [5], 4: [2], 5: [7] },
    lureHow: {
      1: '옷이 눈으로 보는 대상이라는 말을 두고, 글에 없는 지금 기록하라는 권유로 바꿨다',
      3: '소장품을 전시하기 어렵다는 대목에서, 수집가가 무엇을 원하는지라는 글 밖 이야기로 넘어갔다',
      4: '17세기 무렵부터 남은 옷의 역사를, 인류가 옷을 입기 시작한 기원으로 넓혔다',
      5: '삽화라는 말을 가져와, 옷 역사의 증거를 옷 디자인의 삽화로 바꿨다',
    },
    pairs: {
      answer: [
        { from: 'do not provide an uninterrupted flow', to: 'Gaps', k: '빈자리' },
        { from: 'painted, printed, photographed and filmed sources', to: 'Visual Sources', k: '메우는 것' },
      ],
      lures: {
        1: [{ from: '남은 옷의 빈자리', to: '지금 옷을 기록하라', k: '대상', kind: '대상 바뀜', keep: 'Visual Arts' }],
        3: [{ from: '전시의 어려움', to: '수집가의 욕구', k: '대상', kind: '지문 밖', keep: 'collections' }],
        4: [{ from: '17세기 이후 옷의 역사', to: '인류 의복의 기원', k: '범위', kind: '범위 키움', keep: 'dress history' }],
        5: [{ from: '옷 역사의 증거', to: '옷 디자인의 삽화', k: '대상', kind: '대상 바뀜', keep: 'illustrative' }],
      },
    },
  },
  case_line: { cue: 'caught in movement 인 그림과 사진이, 몸 위에서 움직이던 옷의 끊긴 증거를 메운다', evidence: [6], quotes: ['caught in movement'] },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', ['여러분, 장문은 단락마다 화제가 바뀌는 것처럼 보여요.', '옷의 역사, 미술, 전시, 그림과 사진까지 나오죠.', '그래서 제목이 여러 개로 갈려 보여요.']),
      cue('intro', 'ability', ['첫 문장이 세운 문제는 무엇일까요?', '남은 옷만으로는 증거가 이어지지 않는다는 거예요.', '그 빈자리를 무엇이 메우는지 끝까지 따라가 봅시다.']),
    ),
    transform: frag(
      cue('evidence', 'sentence:0', ['첫 문장이 빈자리를 세워요.', en('do not provide an uninterrupted flow'), '실제 옷은 끊김 없이 남아 있지 않다는 거죠.'], 700),
      cue('evidence', 'sentence:6', ['여섯째 문장이 그 자리를 메워요.', '그리고, 찍고, 인쇄한 자료가 많다고 하죠.', en('caught in movement'), '움직이는 몸 위의 옷이 거기 담겨 있어요.']),
      cue('evidence', 'answer', ['빈자리는 옷 역사의 끊긴 증거, 메우는 것은 시각 자료예요.', '두 축을 다 담은 제목이 하나 남아요.', T.TITLE], 900),
    ),
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', ['옷은 눈으로 보는 대상이라는 말이 있죠.', '그래서 시각 예술이라는 제목이 가까워 보였을 거예요.', '그런데 뒤에 붙은 말을 보세요. 지금 입는 옷을 기록하래요.']),
          cue('eliminate', 'reject:1', ['글은 지난 옷의 증거가 어떻게 채워지는지를 말해요.', '지금 옷을 기록하라는 권유는 어디에도 없어요.', '글과 상관없는 데로 간 무관한 제목이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['지금 옷을 기록하라는 말은 없어요.', '무관한 제목이에요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:5', ['소장품을 전시하기 어렵다는 대목이 있어요.', '그래서 수집가 이야기로 읽혔을 수 있어요.', '그런데 수집가가 무엇을 원하는지는 글에 없어요.']),
          cue('eliminate', 'reject:3', ['알려지지 않은 옷을 찾는다는 말도 나오지 않아요.', '그럴 것 같다는 생각은 지문 밖에서 왔죠.', '글 밖의 짐작을 끌어온 지문 밖 상식이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['수집가의 바람은 글에 없어요.', '지문 밖 상식이에요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:2', ['옷의 역사라는 말이 계속 나와요.', '그래서 옷 문화 전체를 다룬 제목이 그럴듯해 보여요.', '그런데 지문은 남은 옷이 17세기 무렵부터라고 해요.']),
          cue('eliminate', 'reject:4', ['인류가 처음 옷을 입은 기원은 다루지 않아요.', '증거가 끊긴 자리를 무엇이 메우는지만 말하죠.', '글보다 넓게 잡은 범위 과대예요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['옷의 기원까지는 가지 않아요.', '넓게 잡은 범위 과대예요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:7', ['일곱째 문장에 삽화 같은 예가 나와요.', '보는 것이 믿는 것이라는 말도 시각 자료와 닮았죠.', '그런데 무엇을 위한 삽화인지 보세요.']),
          cue('eliminate', 'reject:5', ['지문의 그림은 옷을 어떻게 입었는지 보여 주는 증거예요.', '선지는 그걸 옷 디자인에 쓰는 삽화로 바꿨어요.', '같은 낱말로 다른 것을 말한 어휘 함정이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['그림은 디자인이 아니라 역사의 증거예요.', '어휘 함정이에요.'], 400)),
      },
    },
  },
}

// ── 2026#19 R-MOOD ─────────────────────────────────────────────
items['2026#19'] = {
  type_id: 'R-MOOD',
  note: {
    evidence: [10, 11],
    support: [4, 5],
    lureSpots: { 2: [4], 3: [4, 10], 4: [4, 5], 5: [10] },
    lureHow: {
      2: '어색하게 둘러봤다는 말을 당황한 마음으로 끌어오고, 앞 감정은 자신감으로 바꿨다',
      3: '헤매다 반가워지는 흐름을, 들뜸에서 불안으로 가는 쪽으로 뒤집었다',
      4: '처음의 불안한 마음은 있었지만, 그것을 뒤로 보내 순서를 바꿨다',
      5: '끝의 기쁨은 맞지만, 조용히 웃는 반응을 들뜬 흥분으로 키우고 앞은 지루함으로 바꿨다',
    },
    pairs: {
      answer: [
        { from: 'unsure about which way to go', to: 'confused', k: '앞 감정' },
        { from: 'smiled brightly', to: 'pleased', k: '뒤 감정' },
      ],
      lures: {
        2: [{ from: '길을 몰라 어색하게', to: '당황한', k: '뒤 감정', kind: '낱말 끌어옴', keep: 'awkwardly' }],
        3: [{ from: '헤매다 반가움', to: '들뜸에서 불안', k: '방향', kind: '방향 뒤집힘', keep: '감정이 바뀐다' }],
        4: [{ from: '불안 → 기쁨', to: '안도 → 초조', k: '순서', kind: '순서 뒤집힘', keep: '불안한 마음' }],
        5: [{ from: '조용히 웃음', to: '들뜬 흥분', k: '강도', kind: '강도 키움', keep: '긍정으로 끝남' }],
      },
    },
  },
  case_line: { cue: 'awkwardly looked around 하던 주인공이 벽의 꽃 그림을 알아보고 smiled brightly 로 바뀐다', evidence: [4, 10], quotes: ['awkwardly looked around', 'smiled brightly'] },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', ['여러분, 심경 문제는 사건이 바뀌는 자리를 먼저 찾아요.', '주인공은 십 년 넘게 떠나 있던 마을에 와 있어요.', '마을이 많이 바뀌어서 길을 잘 몰라요.']),
      cue('intro', 'ability', ['그러다 무언가를 보게 되죠. 거기서 무엇이 바뀔까요?', '바뀌기 전 감정과 바뀐 뒤 감정을 따로 모아 봅시다.']),
    ),
    transform: frag(
      cue('evidence', 'sentence:4', ['앞쪽 감정 표현부터 모아요.', en('Uncertain'), '그리고', en('unsure about which way to go'), '어디로 갈지 몰라 헤매는 마음이에요.'], 700),
      cue('evidence', 'sentence:6', ['여섯째 문장에서 사건이 바뀌어요.', '낯익은 풍경, 어릴 때 아버지와 그린 꽃 벽이 보이죠.']),
      cue('evidence', 'sentence:10', ['뒤쪽 반응을 보세요.', en('smiled brightly'), '고개를 끄덕이고 밝게 웃어요. 마침내 집을 찾았다고 하죠.', '헤매던 마음에서 기쁜 마음으로 가는 짝이 남아요.', T['R-MOOD']], 900),
    ),
    lures: {
      2: {
        long: frag(
          cue('trap', 'sentence:4', ['awkwardly 가 보여서 당황한 마음을 떠올렸을 거예요.', '그런데 그 낱말이 어디에 있는지 보세요.', '사건이 바뀌기 전, 길을 헤매던 자리예요.']),
          cue('eliminate', 'reject:2', ['끝에서 주인공은 밝게 웃어요. 당황하지 않아요.', '앞도 자신감이 아니라 길을 몰라 헤매는 마음이죠.', '낱말 하나를 엉뚱한 자리로 옮긴 어휘 함정이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['awkwardly 는 앞쪽 낱말이에요.', '끝에서는 웃어요. 어휘 함정이에요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:10', ['감정이 바뀐다는 것까지는 맞게 잡았어요.', '그런데 어느 쪽에서 어느 쪽으로 가는지 보세요.', '처음에는 길을 몰라 헤매요. 들떠 있지 않죠.']),
          cue('eliminate', 'reject:3', ['끝에서는 집을 찾고 밝게 웃어요.', '불안으로 끝나지 않아요.', '흐름의 방향을 거꾸로 놓은 반대 진술이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['헤매다 웃음으로 가요.', '방향을 뒤집은 반대 진술이에요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:5', ['불안한 마음은 정말 지문에 있어요.', '길을 몰라 머뭇거리는 대목이죠.', '그래서 이 선지가 맞아 보였을 거예요.']),
          cue('eliminate', 'reject:4', ['그런데 그 마음은 앞쪽이에요. 선지는 뒤에 놓았죠.', '안도한 마음에서 시작하지도 않아요.', '맞는 조각을 틀린 자리에 둔 부분 사실이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['불안은 앞쪽 마음이에요.', '자리를 바꾼 부분 사실이에요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:10', ['끝이 기쁜 쪽이라는 건 맞게 봤어요.', '그런데 반응의 크기를 보세요.', '고개를 끄덕이고 밝게 웃는 정도예요.']),
          cue('eliminate', 'reject:5', ['소리치며 들뜬 흥분까지는 가지 않아요.', '앞도 지루함이 아니라 헤매는 마음이죠.', '감정의 세기를 키운 강도 과장이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['조용히 웃는 기쁨이에요.', '흥분으로 키운 강도 과장이에요.'], 400)),
      },
    },
  },
}

// ── 2018#42 X-BLANK ─────────────────────────────────────────────
items['2018#42'] = {
  type_id: 'X-BLANK',
  note: {
    evidence: [13],
    support: [8, 9],
    gate: {
      stack: '자기 경험을 남에게 옮겨야 객관성을 얻는다',
      frame: 'almost no one can',
      flips: true,
      note: '틀이 뒤집는다 — 들어간 말은 작가가 자기에게 갖지 못하는 것',
      answer: { piece: '객관적으로', through: '자신을 객관적으로 볼 수 있는 사람은 거의 없다', agree: true },
      lures: {
        2: { piece: '직관적으로', through: '자신을 직관적으로 볼 수 있는 사람은 거의 없다', agree: false },
        3: { piece: '헌신적으로', through: '자신을 헌신적으로 볼 수 있는 사람은 거의 없다', agree: false },
        4: { piece: '감정적으로', through: '자신을 감정적으로 볼 수 있는 사람은 거의 없다', agree: false, vocab: true },
        5: { piece: '호의적으로', through: '자신을 호의적으로 볼 수 있는 사람은 거의 없다', agree: false },
      },
    },
    lureSpots: { 2: [9], 3: [6], 4: [4], 5: [9] },
    lureHow: {
      2: '너무 가까워 갖지 못하는 거리 자리에, 거리 없이 곧바로 아는 직관을 넣어 방향을 뒤집었다',
      3: '자기 경험을 소설에 쓴 작가 예와 엮을 수 있지만, 글이 다루지 않는 헌신의 정도로 바꿨다',
      4: '앞 단락에 거듭 나온 감정이라는 말을 끌어와, 가까움의 문제를 감정의 문제로 바꿨다',
      5: '사람은 자기를 좋게 본다는 상식을 끌어왔지만, 지문의 이유는 너무 가깝다는 것뿐이다',
    },
    pairs: {
      answer: [
        { from: 'gain an objectivity and control', to: 'objectively', k: '빈칸 틀', lid: 'almost no one can' },
        { from: 'too close', to: '거리를 둘 수 없다', k: '근거' },
      ],
      lures: {
        2: [{ from: '거리를 두고 본다', to: '직관으로 본다', k: '방향', kind: '방향 뒤집힘', keep: 'view himself' }],
        3: [{ from: '볼 수 없는 방식', to: '헌신의 정도', k: '대상', kind: '대상 바뀜', keep: 'view himself' }],
        4: [{ from: '객관성', to: '감정', k: '낱말', kind: '낱말 끌어옴', keep: 'emotions' }],
        5: [{ from: '너무 가까움', to: '자기를 좋게 봄', k: '이유', kind: '지문 밖', keep: 'view himself' }],
      },
    },
  },
  case_line: { cue: 'too close 라서 자기를 그대로 못 보고, 다른 인물로 옮겨야 an objectivity and control 을 얻는다', evidence: [9, 13], quotes: ['too close', 'an objectivity and control'] },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', ['여러분, 이 글은 작가가 자기 삶을 소설에 쓰는 이야기예요.', '빈칸 문장을 먼저 보세요. 거의 아무도 할 수 없다는 부정문이에요.']),
      cue('intro', 'ability', ['그러니 빈칸에는 작가가 자기 자신에게 갖지 못하는 것이 들어가요.', '그게 무엇인지 지문이 이미 이름을 붙여 둔 데가 있어요.', '끝 문장까지 가서 찾아봅시다.']),
    ),
    transform: frag(
      cue('evidence', 'sentence:9', ['바로 다음 문장이 이유를 대요.', en('too close'), '작가는 자기 자신에게 너무 가깝다는 거예요.'], 700),
      cue('evidence', 'sentence:13', ['그럼 멀어지면 무엇을 얻을까요? 마지막 문장이 이름을 대요.', en('gain an objectivity and control'), '다른 인물에게 경험을 옮기면 객관성을 얻는대요.']),
      cue('evidence', 'answer', ['자기에게는 못 갖는 것, 남에게 옮기면 얻는 것, 둘 다 객관성이에요.', '빈칸에 그 부사를 넣으면 부정문과 딱 맞아요.', T.BLANK], 900),
    ),
    lures: {
      2: {
        long: frag(
          cue('trap', 'sentence:9', ['자기 일은 누구보다 잘 안다는 생각에서 골랐을 거예요.', '그런데 지문은 너무 가까운 게 문제라고 해요.', '가까워서 생기는 것은 곧바로 아는 직관 쪽이죠.']),
          cue('eliminate', 'reject:2', ['빈칸은 작가가 갖지 못하는 것이에요.', '거리를 두고 보는 힘이 없다는 말이죠.', '그 자리에 거리의 반대를 넣은 반대 진술이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['못 갖는 건 거리예요.', '직관은 그 반대라서 반대 진술이에요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:6', ['자기 경험을 소설로 쓴 작가 예가 나오죠.', '그래서 자기에게 헌신한다는 말이 그럴듯했을 거예요.', '그런데 지문은 헌신을 말한 적이 없어요.']),
          cue('eliminate', 'reject:3', ['빈칸 문장 앞뒤는 보는 거리만 다뤄요.', '얼마나 정성을 쏟느냐는 글과 상관이 없어요.', '글이 다루지 않는 말을 넣은 무관한 선지예요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['헌신은 글에 없는 말이에요.', '무관한 선지예요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', ['앞 단락에 감정이라는 말이 여러 번 나와요.', '인물의 감정은 작가의 감정에서 온다고 하죠.', '그래서 감정적으로가 눈에 익었을 거예요.']),
          cue('eliminate', 'reject:4', ['그런데 빈칸은 작가가 자기에게 갖지 못하는 거예요.', '마지막 문장은 그걸 객관성이라고 불러요.', '눈에 익은 낱말을 끌어온 어휘 함정이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['감정은 앞 단락의 말이에요.', '빈칸은 객관성이라 어휘 함정이에요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:9', ['사람은 자기를 좋게 보기 마련이라는 생각, 익숙하죠.', '그래서 호의적으로 못 본다는 말이 끌렸을 거예요.', '그런데 지문이 대는 이유는 하나예요. 너무 가깝다는 것이죠.']),
          cue('eliminate', 'reject:5', ['자기를 좋게 보느냐는 지문 어디에도 없어요.', '익숙한 생각을 밖에서 들여왔죠.', '글 밖의 생각을 끌어온 지문 밖 상식이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['좋게 본다는 말은 글에 없어요.', '지문 밖 상식이에요.'], 400)),
      },
    },
  },
}

// ── 2015#34 R-BLANK2 ─────────────────────────────────────────────
items['2015#34'] = {
  type_id: 'R-BLANK2',
  note: {
    evidence: [2],
    support: [4],
    gate: {
      stack: '정의로 옛 매체와 새 매체를 가른다',
      frame: '(A) 개별 매체 대입 · (B) 앞에 없던 정보 더하기',
      flips: false,
      note: '두 칸이 다른 조건 — (A)는 일반 진술 뒤 사례, (B)는 다른 매체의 정보 추가',
      answer: { piece: 'For example · Additionally', through: '정의를 텔레비전에 대 보고, 새 전화의 정보를 더한다', agree: true },
      lures: {
        2: { piece: 'Nevertheless · In other words', through: '정의에 맞서고, 앞말을 되풀이한다', agree: false },
        3: { piece: 'Therefore · Additionally', through: '텔레비전 판정이 정의의 결과가 된다', agree: false },
        4: { piece: 'For example · In other words', through: '(A)는 맞고, 새 정보를 되풀이로 묶는다', agree: false },
        5: { piece: 'Nevertheless · Consequently', through: '정의에 맞서고, 앞 문장의 결과가 된다', agree: false },
      },
    },
    lureSpots: { 2: [2], 3: [2], 4: [4], 5: [2, 4] },
    lureHow: {
      2: '(A)를 역접으로 두어, 정의를 텔레비전에 적용하는 흐름을 정의에 맞서는 말로 뒤집었다',
      3: '(B)는 맞지만, (A)를 귀결 표지로 두어 일반 진술 뒤의 사례를 그 결과처럼 이었다',
      4: '(A)는 맞지만, (B) 뒤 문장이 앞에 없던 정보를 더하는데 같은 말을 되풀이하는 표지를 두었다',
      5: '두 칸 모두 앞뒤 관계와 맞지 않는 역접과 귀결 표지로 채웠다',
    },
    pairs: {
      answer: [
        { from: 'it is easy to identify media', to: 'For example', k: '(A) 조건' },
        { from: 'adds interactivity and digital code', to: 'Additionally', k: '(B) 조건' },
      ],
      lures: {
        2: [{ from: '정의를 적용한다', to: '정의에 맞선다', k: '(A) 관계', kind: '방향 뒤집힘', keep: '두 칸 모두 표지' }],
        3: [{ from: '일반 → 사례', to: '원인 → 결과', k: '(A) 관계', kind: '관계 바뀜', keep: 'Additionally' }],
        4: [{ from: '새 정보 더하기', to: '같은 말 되풀이', k: '(B) 관계', kind: '관계 바뀜', keep: 'For example' }],
        5: [{ from: '사례 · 추가', to: '역접 · 귀결', k: '두 칸 관계', kind: '관계 바뀜', keep: '두 칸 모두 표지' }],
      },
    },
  },
  case_line: { cue: '정의를 텔레비전에 대 보는 문장 앞에는 사례 표지가, 다른 전화의 기능을 더하는 문장 앞에는 추가 표지가 온다', evidence: [2, 4], quotes: [] },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', ['여러분, 이 글은 새 매체를 네 가지 특징으로 정의해요.', '그리고 그 정의로 옛 매체와 새 매체를 가를 수 있다고 하죠.', '빈칸이 둘이에요.']),
      cue('intro', 'ability', ['두 칸은 각자 다른 조건을 걸어요.', '(A) 뒤 문장은 앞 문장과 어떤 관계일까요?', '(B) 뒤 문장은 또 어떤 관계일까요? 하나씩 따로 정해 봅시다.']),
    ),
    transform: frag(
      cue('evidence', 'sentence:2', ['(A)부터 봐요.', en('it is easy to identify media'), '매체 전체를 가를 수 있다는 일반 진술이죠.', '바로 뒤는 텔레비전 하나에 정의를 대 봐요. 사례예요.'], 700),
      cue('evidence', 'sentence:4', ['(B) 앞 문장은 양방향 텔레비전을 말해요.', en('adds interactivity and digital code'), '(B) 뒤는 다른 매체인 새 전화를 꺼내요.', '문자, 사진, 인터넷까지, 앞에 없던 정보를 더하죠.']),
      cue('evidence', 'answer', ['(A)는 사례, (B)는 추가. 두 칸이 다 맞는 쌍은 하나예요.', T.BLANK2], 900),
    ),
    lures: {
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['텔레비전은 새 매체가 아니라는 말이 나오죠.', '그래서 앞말과 어긋난다고 느꼈을 거예요.', '그런데 앞 문장은 정의로 가를 수 있다는 말이에요.']),
          cue('eliminate', 'reject:2', ['텔레비전을 옛 매체로 가른 건 정의를 그대로 쓴 결과예요.', '맞서는 게 아니라 적용한 거죠.', '관계를 거꾸로 놓은 반대 진술이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['정의를 적용한 거예요.', '역접으로 뒤집은 반대 진술이에요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:4', ['(B)의 추가 표지는 맞게 골랐어요.', '그런데 (A)를 보세요.', '앞 문장이 원인이고 뒤 문장이 그 결과일까요?', '한 칸이 맞았다고 거기서 멈추면 걸려요.']),
          cue('eliminate', 'reject:3', ['뒤 문장은 새 주장을 끌어내지 않아요.', '정의를 텔레비전 하나에 대 볼 뿐이죠.', '사례를 결과로 바꿔 이은 인과 역전이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['(A) 뒤는 결과가 아니라 사례예요.', '인과 역전이에요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', ['(A)의 사례 표지는 맞게 골랐어요.', '그래서 한 칸 맞자 바로 골랐을 수 있어요.', '그런데 (B) 뒤 문장을 보세요.', '(A)만 보고 멈추면 여기서 걸려요.']),
          cue('eliminate', 'reject:4', ['앞은 텔레비전, 뒤는 새 전화예요. 같은 말이 아니죠.', '앞에 없던 정보를 더해요.', '한 칸만 맞는 부분 사실이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['(B)는 바꿔 말하기가 아니라 더하기예요.', '부분 사실이에요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:2', ['두 칸 모두 그럴듯한 연결어가 들어 있어요.', '연결어만 보면 문장이 이어지는 것 같죠.', '그런데 앞뒤 문장이 실제로 무슨 관계인지 보세요.']),
          cue('eliminate', 'reject:5', ['(A)는 사례, (B)는 추가인데 둘 다 맞지 않아요.', '두 칸의 관계와 상관없는 표지를 넣었죠.', '앞뒤 관계와 무관한 선지예요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['두 칸 다 관계가 맞지 않아요.', '무관한 선지예요.'], 400)),
      },
    },
  },
}

// ── 2017#42 X-BLANK2 ─────────────────────────────────────────────
items['2017#42'] = {
  type_id: 'X-BLANK2',
  note: {
    evidence: [3],
    support: [1, 2, 12],
    gate: {
      stack: '물리 시계는 정확, 심리 시계는 서툴다',
      frame: '(A) 심리 시계의 성질 · (B) 4초 간격의 빠르기',
      flips: false,
      note: '두 칸이 다른 조건 — (A)는 precise 의 반대, (B)는 5초보다 짧은 간격',
      answer: { piece: 'imprecise · faster', through: '부정확한 심리 시계, 더 빠른 템포', agree: true },
      lures: {
        1: { piece: 'delayed · faster', through: '심리 시계가 늦다', agree: false },
        2: { piece: 'internal · slower', through: '4초 간격이 느리다', agree: false },
        3: { piece: 'accurate · slower', through: '심리 시계가 정확하고 템포는 느리다', agree: false },
        5: { piece: 'mysterious · slower', through: '심리 시계가 신비롭다', agree: false },
      },
    },
    lureSpots: { 1: [3], 2: [12], 3: [2, 12], 5: [5] },
    lureHow: {
      1: '(B)는 맞지만, (A)를 시계가 늦다는 말로 바꿨다. 지문은 늦다가 아니라 서툴다고 한다',
      2: '심리 시계가 안쪽에 있다는 것은 맞지만, 4초 간격을 느린 템포로 뒤집었다',
      3: '두 칸을 모두 뒤집어, 심리 시계를 정확하다고 하고 빠른 템포를 느리다고 했다',
      5: '마음의 시계는 신비롭다는 상식을 끌어왔다. 지문은 정확하지 않다는 대비만 세운다',
    },
    pairs: {
      answer: [
        { from: 'a considerably clumsier operation', to: 'imprecise', k: '(A) 조건' },
        { from: 'approaching every four seconds', to: 'faster', k: '(B) 조건' },
      ],
      lures: {
        1: [{ from: '서툰 측정', to: '늦어짐', k: '(A) 성질', kind: '성질 바뀜', keep: 'faster' }],
        2: [{ from: '더 빠르다', to: '더 느리다', k: '(B) 방향', kind: '방향 뒤집힘', keep: 'internal' }],
        3: [{ from: '서툰 측정', to: '정확함', k: '(A) 방향', kind: '방향 뒤집힘', keep: '두 칸 모두 형용사' }],
        5: [{ from: '서툰 측정', to: '신비로움', k: '(A) 성질', kind: '지문 밖', keep: 'psychological clock' }],
      },
    },
  },
  case_line: { cue: 'precise 와 대비된 clumsier operation 이 (A)를, every four seconds 가 (B)를 정한다', evidence: [2, 3, 12], quotes: ['precise', 'clumsier operation', 'every four seconds'] },
  lecture: {
    spec: 'v2.2',
    open: frag(
      cue('intro', 'head', ['여러분, 이 글은 시간의 길이를 두 시계로 나눠 봐요.', '물리학자의 시계와 마음속 시계예요.', '빈칸이 둘인데, 칸마다 다른 근거가 있어요.']),
      cue('intro', 'ability', ['(A)는 마음속 시계가 어떤 시계인지를 묻고,', '(B)는 야구공 예에서 첫 타자의 빠르기를 물어요.', '한 칸이 먼저 정해져도 끝내지 말고, 다른 칸도 대 봅시다.']),
    ),
    transform: frag(
      cue('evidence', 'sentence:3', ['(A)는 대비가 정해요. 물리학자의 일초는 정확하대요.', '그런데 however 뒤에 마음의 시간은', en('a considerably clumsier operation'), '훨씬 서툴다고 하죠. 정확의 반대가 (A)예요.'], 700),
      cue('evidence', 'sentence:12', ['(B)는 수가 정해요. 공은 오 초마다 던져져요.', '첫 타자는 그걸', en('approaching every four seconds'), '사 초마다로 느껴요. 간격이 짧으면 빨라요.']),
      cue('evidence', 'answer', ['정확하지 않은 시계, 더 빠른 템포. 두 칸이 다 맞는 쌍은 하나예요.', T.BLANK2], 900),
    ),
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:12', ['(B)의 빠르다는 맞게 골랐어요.', '그래서 한 칸 맞자 바로 골랐을 수 있어요.', '그런데 (A)를 보세요. 마음의 시계가 늦다고 해요.']),
          cue('eliminate', 'reject:1', ['지문은 늦다고 하지 않아요. 서툴다고 하죠.', '정확한 시계와 맞서는 성질이 (A)예요.', '한 칸만 맞는 부분 사실이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['(A)는 늦은 게 아니라 서툰 거예요.', '부분 사실이에요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:5', ['마음속 시계라는 말이 (A) 자리에 그럴듯하죠.', '시계가 마음 안쪽에 있으니까요.', '그런데 (B)를 보세요. 느리다고 해요.', '(A)만 보고 멈추면 여기서 걸려요.']),
          cue('eliminate', 'reject:2', ['첫 타자는 오 초 간격을 사 초로 느껴요.', '간격이 짧아졌으니 빠른 거죠.', '한 칸만 그럴듯한 부분 사실이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['사 초 간격은 빠른 거예요.', '(B)가 틀린 부분 사실이에요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:2', ['정확하다는 말이 지문에 있어서 끌렸을 거예요.', '그런데 그 말은 물리학자의 시계에 붙어 있어요.', '마음의 시계는 however 뒤에서 서툴다고 하죠.']),
          cue('eliminate', 'reject:3', ['(B)도 느린 게 아니라 빨라요.', '두 칸을 다 거꾸로 놓았어요.', '방향을 뒤집은 반대 진술이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['정확은 물리 시계 쪽이에요.', '두 칸 다 뒤집은 반대 진술이에요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:5', ['마음속 시계는 신비롭다, 그럴듯한 말이죠.', '그런데 지문이 그렇게 말한 적이 있나요?', '지문은 정확한 시계와 서툰 시계를 맞세울 뿐이에요.']),
          cue('eliminate', 'reject:5', ['신비롭다는 건 글 밖에서 가져온 느낌이에요.', '(B)도 빠른 템포가 아니라 느리다고 했죠.', '글 밖 생각을 끌어온 지문 밖 상식이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['신비롭다는 말은 글에 없어요.', '지문 밖 상식이에요.'], 400)),
      },
    },
  },
}

// ── 길이 보강: 근거→정답 정리 · 오답 되짚기(lureHow · lureSpots 에서) · 짧은 판 되돌아가기 ──
const ORD = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째', '아홉째', '열째', '열한째', '열두째', '열셋째', '열넷째']
const polite = (s) =>
  s
    .split(/\.\s*/)
    .filter(Boolean)
    .map((x) => x.replace(/었다$/, '었어요').replace(/았다$/, '았어요').replace(/였다$/, '였어요').replace(/했다$/, '했어요').replace(/뿐이다$/, '뿐이에요').replace(/운다$/, '워요').replace(/한다$/, '해요').replace(/([가-힣])다$/, (m, c) => ((c.charCodeAt(0) - 0xac00) % 28 === 20 ? c + '어요' : m)) + '.')
const MORE = {
  '2026#23': ['선지 다섯을 대상, 관점, 범위로 하나씩 대 보세요.', '셋이 다 맞는 건 하나뿐이에요.'],
  '2026#24': ['이익만 말한 제목도, 위험만 말한 제목도 이 결론을 다 담지 못해요.', '둘을 마주 세운 제목만 남아요.'],
  '2026#41': ['앞 단락은 빈자리를, 뒤 단락은 메우는 자료를 말해요.', '장문이라도 두 단락이 한 줄로 이어지죠.'],
  '2026#19': ['앞은 헤매는 마음, 뒤는 기쁜 마음이에요.', '두 표현을 선지의 앞 낱말, 뒤 낱말에 각각 대 봐요.'],
  '2018#42': ['빈칸 문장이 부정이니, 부정을 걷어 내 보세요.', '작가에게 모자란 것이 보이죠. 그게 객관성이에요.'],
  '2015#34': ['(A)는 일반 진술 뒤의 사례예요.', '(B)는 다른 매체로 넘어가며 더하는 정보예요.'],
  '2017#42': ['(A)만 맞는 쌍도, (B)만 맞는 쌍도 있어요.', '두 칸을 다 대 봐야 하나가 남아요.'],
}
const OPEN_MORE = ['먼저 혼자 판단해 보고, 그다음 함께 확인해요.']
for (const [id, it] of Object.entries(items)) {
  const tr = it.lecture.transform.cues
  tr.splice(tr.length - 1, 0, cue('evidence', 'map', MORE[id], 600))
  if (['2026#24', '2026#19', '2015#34', '2017#42'].includes(id)) it.lecture.open.cues.push(cue('intro', 'ability', OPEN_MORE, 500))
  for (const [n, l] of Object.entries(it.lecture.lures)) {
    const spot = (it.note.lureSpots[n] ?? [])[0]
    const where = spot != null ? `${ORD[spot]} 문장` : '근거 문장'
    l.long.cues.push(cue('eliminate', `reject:${n}`, ['정리해 볼게요.', ...polite(it.note.lureHow[n]), '근거 문장과 끝까지 같은 말인지 한 번 더 맞대 보세요.'], 400))
    l.short.cues[0].s.push(`${where}으로 돌아가 근거와 다시 맞대 보세요.`, '답은 근거와 끝까지 같은 쪽이에요.')
  }
}

const out = { exam: 'gold-a', spec: 'item-v1', items: {} }
for (const [id, it] of Object.entries(items)) {
  const b = bind[id]
  out.items[id] = { type_id: it.type_id, analysis_version: b.bind.version, passage_sha: b.bind.passage_sha, note: it.note, case_line: it.case_line, lecture: it.lecture }
}
fs.writeFileSync(path.join(DIR, 'items.out.json'), JSON.stringify(out, null, 2) + '\n')
console.log(Object.keys(out.items).length)
