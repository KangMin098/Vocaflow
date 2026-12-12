// scripts/csat/bundle-drain/fast/M2406/gen.cjs — 2024학년도 6월 모평 25 · 26 · 27 · 42 · 45 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다. 45 는 세트(43~45)의 다른 문항 판정(단락 순서 · 지칭)을 말하지 않는다.
// open 첫 문장 자리는 voice.cjs 가 채운다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = 'M2406'
const items = {}

items['M2406#25'] = {
  type_id: 'R-CHART',
  note: {
    typeScene: {
      kind: 'calc',
      source: 'chart',
      rows: [
        { choice: 'No Trips 다섯 연령대 모두 30 초과', cat: 'No Trips · 다섯 막대', unit: '비율', value: '31.1 · 31.1 · 35.5 · 37.3 · 52.6', how: '가장 낮은 31.1 도 30 위 — 맞다' },
        { choice: 'Outbound Only 25–34 > 35–44', cat: 'Outbound Only · 두 막대', unit: '비율', value: '15.2 · 11.8', how: '15.2 > 11.8 — 맞다' },
        { choice: '35–44 Domestic Only 34.2', cat: 'Domestic Only · 35–44', unit: '비율', value: '34.2', how: '도표 값 그대로 — 맞다' },
        { choice: 'Domestic & Outbound 45–54 < 55–64', cat: 'Domestic & Outbound · 두 막대', unit: '비율', value: '23.3 · 22.5', how: '23.3 > 22.5 — 비교가 반대', off: true },
        { choice: '65 이상 No Trips 50 초과', cat: 'No Trips · 65 이상', unit: '비율', value: '52.6', how: '52.6 > 50 — 맞다' },
      ],
      content: '빗금 조각 값은 45–54 가 23.3, 55–64 가 22.5 인데 더 낮다고 했다 — 범주는 맞고 비교 방향만 바뀌었다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    roles: ['intro', 'claim', 'claim', 'claim', 'claim', 'claim'],
    evidence: [4],
    lureSpots: { 1: [1], 2: [2], 3: [3], 5: [5] },
    lureHow: {
      1: 'No Trips 조각은 31.1 · 31.1 · 35.5 · 37.3 · 52.6 으로 가장 낮은 값도 30 을 넘어 맞는 진술이다',
      2: 'Outbound Only 조각은 25–34 가 15.2, 35–44 가 11.8 이라 higher 가 맞는 진술이다',
      3: '35–44 막대 맨 아래 Domestic Only 조각이 34.2 로 값 그대로라 맞는 진술이다',
      5: '65 이상 막대의 No Trips 조각이 52.6 이라 50 을 넘어 맞는 진술이다',
    },
    frame: '범주는 맞고 비교 방향만 바뀐 진술',
    cue: '빗금 조각 45–54 는 23.3, 55–64 는 22.5 — 앞쪽이 더 높다',
    pairs: {
      answer: [
        { from: 'Domestic & Outbound Trips category', to: '빗금 조각 — 같은 범주', k: '범주' },
        { from: 'was lower in the 45—54', to: '23.3 > 22.5 — 방향이 반대', k: '어긋난 값' },
      ],
      lures: {
        1: [{ from: 'over 30', to: '최저 31.1', k: '경계', kind: '참 진술', keep: '다섯 막대' }],
        2: [{ from: 'was higher in the 25—34', to: '15.2 > 11.8', k: '비교', kind: '참 진술', keep: 'Outbound Only' }],
        3: [{ from: 'was 34.2', to: '34.2', k: '값', kind: '참 진술', keep: '35–44' }],
        5: [{ from: 'more than 50', to: '52.6', k: '경계', kind: '참 진술', keep: '65 이상' }],
      },
    },
  },
  case_line: { cue: '빗금 조각은 45–54 가 23.3, 55–64 가 22.5 라, 45–54 가 더 낮다는 비교가 거꾸로다', evidence: [4], quotes: ['Domestic & Outbound Trips category'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 도표는 다섯 연령대 막대를 각각 네 조각으로 나눠 여행 유형 비율을 보여 줘요.', '조각마다 무늬가 달라요.']),
        cue('intro', 'ability', ['선지가 어느 조각 이야기인지 먼저 무늬로 정하고, 연령대 두 막대에서 그 조각 값만 꺼내요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '높다, 낮다 비교 선지에서 먼저 할 일은?', options: ['어느 조각인지 정하고 두 값 꺼내기', '막대 전체 높이 보기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:4', ['국내와 해외를 둘 다 간 조각, 빗금 조각이에요.', en('Domestic & Outbound Trips category'), '이 조각 값을 두 막대에서 꺼내요.'], 700),
        cue('evidence', 'sentence:4', ['45–54 는 얼마예요? // 23.3 이에요. 55–64 는요? 22.5 예요.', '23.3 이 더 커요. 그런데 선지는 45–54 쪽이 lower 래요.'], 700),
        cue('evidence', 'answer', ['차이가 0.8 뿐이라 눈으로는 같아 보여요. 숫자로 대야 방향이 잡혀요.', '두 막대 높이가 거의 같을 때일수록 조각 숫자를 꼭 읽어요.', line(E, 'M2406#25')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '빗금 조각을 비교한 진술을 짚어 보세요', accept: [4] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「다섯 개 다? 하나쯤은 30 아래 아닐까.」', '일 번 고른 친구들, 이랬죠.', '맨 위 흰 조각을 다섯 개 다 봐요. 31.1, 31.1, 35.5, 37.3, 52.6 이에요.'], 600),
          cue('eliminate', 'reject:1', ['가장 낮은 31.1 도 30 을 넘어요. 두 막대가 똑같이 31.1 이라 아슬아슬해 보였을 거예요.', 'each 가 보이면 가장 작은 값 하나만 경계와 대면 돼요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['가장 낮은 31.1 도 30 위예요.', 'each 는 최솟값으로 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「해외만 간 조각이 어느 거였지?」', '이 번 고른 친구들, 이랬죠. 무늬가 헷갈렸어요.', '진한 조각이에요. 25–34 는 15.2, 35–44 는 11.8 이에요.'], 600),
          cue('eliminate', 'reject:2', ['15.2 가 더 크니 higher 가 맞아요.', '조각 이름과 무늬를 범례에서 먼저 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['15.2 가 11.8 보다 커요.', '범례로 무늬를 먼저 짝지어요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「34.2 가 다른 막대 값 아니었어요?」', '삼 번 고른 친구들, 이랬죠. 숫자가 많아서요.', '35–44 막대 맨 아래 연한 조각을 봐요. 34.2 예요.'], 600),
          cue('eliminate', 'reject:3', ['바로 위 빗금 조각 22.9 와 헷갈리지 않으면 돼요. 선지 값과 같아요.', '값 하나를 말한 선지는 막대와 조각을 둘 다 정한 뒤에 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['35–44 맨 아래 조각이 34.2 예요.', '막대와 조각을 정해요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:5', ['「반이 넘게 여행을 안 갔다고? 너무 많은데.」', '오 번 고른 친구들, 이랬죠.', '65 이상 막대의 흰 조각을 봐요. 52.6 이에요.'], 600),
          cue('eliminate', 'reject:5', ['50 을 넘으니 more than 이 맞아요. 다른 연령대는 모두 40 아래라 이 막대만 유난히 커 보여요.', '느낌으로 의심하지 말고 경계 숫자와 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['65 이상 흰 조각은 52.6 이에요.', '경계 숫자와 대요.'], 400)),
      },
    },
  },
}

items['M2406#26'] = {
  type_id: 'R-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '주체', choice: '①', text: 'the son of the famous painter' },
        { k: '때', choice: '②', text: 'At the outbreak of World War I … serving' },
        { k: '때', choice: '③', text: 'In 1937, he made La Grande Illusion' },
        { k: '장소', choice: '④', text: 'went to Hollywood in the United States', off: true },
        { k: '대상', choice: '⑤', text: 'the Academy Honorary Award in 1975' },
      ],
      content: '선지 내용 — 2차 대전 동안 프랑스에 머물렀다고 했지만, 지문은 미국 할리우드로 가서 활동을 이어 갔다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [6],
    lureSpots: { 1: [1], 2: [3], 3: [4], 5: [7] },
    lureHow: {
      1: '유명 화가 Pierre-Auguste Renoir 의 아들이라는 말이 그대로라 맞는 진술이다',
      2: '1차 대전이 터졌을 때 프랑스군에서 복무 중이었다는 말이 때까지 같아 맞는 진술이다',
      3: '1937 년에 La Grande Illusion 을 만들었다는 말이 연도와 작품까지 같아 맞는 진술이다',
      5: '1975 년 아카데미 명예상을 받았다는 말이 들어 있어 맞는 진술이다',
    },
    frame: '종속절 나라 이름을 주절 장소로 바꾼 진술',
    cue: 'France 는 침공당한 나라 — 그는 미국으로 갔다',
    pairs: {
      answer: [
        { from: 'During World War II', to: '2차 대전 동안 — 같음', k: '때' },
        { from: 'went to Hollywood', to: '프랑스에 머묾 — 장소가 다름', k: '장소' },
      ],
      lures: {
        1: [{ from: 'the son of the famous painter', to: '유명 화가의 아들', k: '주체', kind: '참 진술', keep: '아버지' }],
        2: [{ from: 'was serving in the French army', to: '복무 중', k: '때', kind: '참 진술', keep: '1차 대전 발발' }],
        3: [{ from: 'In 1937, he made', to: '1937 년 제작', k: '때', kind: '참 진술', keep: '작품 이름' }],
        5: [{ from: 'Academy Honorary Award in 1975', to: '아카데미 명예상', k: '대상', kind: '참 진술', keep: '1975' }],
      },
    },
  },
  case_line: { cue: '2차 대전 때 France 는 침공당한 나라로만 나오고 주절은 went to Hollywood 라, 프랑스에 머물렀다는 말과 다르다', evidence: [6], quotes: ['went to Hollywood'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 글은 프랑스 영화감독의 일생을 두 번의 큰 전쟁을 축으로 따라가요.']),
        cue('intro', 'ability', ['선지 하나마다 때와 행동을 지문 문장과 대요.', 'when 절이 붙은 문장은 주절 동사가 그 사람의 행동이에요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: 'when 절이 붙은 문장에서 그 사람이 한 일은?', options: ['주절 동사', 'when 절 안 동사'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:6', ['2차 대전 문장을 봐요. when 절에 France 가 나와요. 누가 무엇을 했어요? //', '나치가 프랑스를 침공했어요. 그건 배경이에요.'], 700),
        cue('evidence', 'sentence:6', ['그럼 그는 뭘 했어요? //', en('went to Hollywood'), '미국 할리우드로 갔어요. 그리고 거기서 일을 이어 갔대요.'], 700),
        cue('evidence', 'answer', ['선지는 프랑스에 머물렀대요. 배경의 나라 이름을 그의 자리로 바꿨어요.', line(E, 'M2406#26')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '2차 대전 때 그가 한 일이 적힌 문장을 짚어 보세요', accept: [6] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「화가였던 건 본인 아니었어요?」', '일 번 고른 친구들, 이랬죠. Renoir 라는 이름이 둘이라서요.', '문장을 봐요. 그는 유명 화가 Pierre-Auguste Renoir 의 아들이에요.'], 600),
          cue('eliminate', 'reject:1', ['선지도 화가의 아들이라 했어요. 맞아요.', '이름이 같으면 the son of 처럼 관계를 나타내는 말로 사람을 나눠요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['그는 유명 화가의 아들이에요.', '관계 말로 사람을 나눠요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:3', ['「다쳤다잖아요. 그럼 복무 중이 아니지.」', '이 번 고른 친구들, 이랬죠.', '전쟁이 터졌을 때 그는 프랑스군에서 복무 중이었어요. 다친 건 그다음 이야기예요.'], 600),
          cue('eliminate', 'reject:2', ['선지는 발발 때 복무 중이었다고 했어요. 같아요.', 'but 뒤 일이 앞의 사실을 지우는지 따로 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['전쟁이 터질 때 프랑스군에 있었어요.', 'but 뒤는 따로 봐요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:4', ['「연도가 1937 이었나, 1940 이었나.」', '삼 번 고른 친구들, 이랬죠. 연도가 여럿이라서요.', '작품 문장을 봐요. 1937 년에 La Grande Illusion 을 만들었대요.'], 600),
          cue('eliminate', 'reject:3', ['1940 은 나치 침공 해예요. 선지 연도와 작품이 같아요. 크게 성공했지만 독일에선 상영이 막혔다는 뒷말도 있어요.', '연도가 여럿이면 연도마다 일어난 일을 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['1937 년에 그 영화를 만들었어요.', '연도마다 일을 짝지어요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:7', ['「상을 받았다는 건 너무 뻔한 말 같아요.」', '오 번 고른 친구들, 이랬죠.', '상 문장을 봐요. 1975 년 아카데미 명예상까지 받았대요.'], 600),
          cue('eliminate', 'reject:5', ['영화계 평생 업적으로 받은 상이에요. 여러 상 가운데 하나로 선지에 그대로 나와요.', 'including 뒤에 선지 낱말이 있는지 찾아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['1975 년 아카데미 명예상을 받았어요.', 'including 뒤를 찾아요.'], 400)),
      },
    },
  },
}

items['M2406#27'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: 'learn a variety of skills from the experts' },
        { k: '조건', choice: '②', text: '13—18 years, for beginners only' },
        { k: '때', choice: '③', text: 'Team Games: 2:30 p.m. — 1:00 은 Skill Drills', off: true },
        { k: '조건', choice: '④', text: 'Register online' },
        { k: '대상', choice: '⑤', text: 'A towel will be provided for free' },
      ],
      content: '선지 내용 — 팀 경기가 오후 1시에 시작한다고 했지만, 1시는 기술 훈련이고 팀 경기는 2시 30분이다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [2],
    lureSpots: { 1: [1], 2: [2], 4: [3], 5: [3] },
    lureHow: {
      1: '전문가들에게서 다양한 기술을 배우라는 말이 그대로라 맞는 진술이다',
      2: '나이와 수준 항목에 beginners only 가 있어 초급자만 대상이라는 말이 맞는 진술이다',
      4: '등록 항목에 온라인 주소로 등록하라고 해 맞는 진술이다',
      5: '참고 표시 줄에 수건을 무료로 준다고 해 맞는 진술이다',
    },
    frame: '활동과 시각의 짝을 바꾼 진술',
    cue: 'Team Games 옆 시각은 2:30 — 1:00 은 다른 활동이다',
    pairs: {
      answer: [
        { from: 'Team Games', to: '팀 경기 — 같은 활동', k: '대상' },
        { from: '2:30 p.m.', to: '오후 1시 — 시각이 다름', k: '때' },
      ],
      lures: {
        1: [{ from: 'a variety of skills', to: '다양한 기술', k: '대상', kind: '참 진술', keep: '전문가' }],
        2: [{ from: 'for beginners only', to: '초급자만', k: '조건', kind: '참 진술', keep: '13—18' }],
        4: [{ from: 'Register online', to: '온라인 등록', k: '조건', kind: '참 진술', keep: '주소' }],
        5: [{ from: 'provided for free', to: '무료 수건', k: '대상', kind: '참 진술', keep: '참고' }],
      },
    },
  },
  case_line: { cue: '활동 일정에서 Team Games 옆 시각은 2:30 이고 1:00 은 Skill Drills 의 시각이라, 짝이 바뀌었다', evidence: [2], quotes: ['Team Games'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 안내문은 장소와 날짜, 나이와 수준, 활동, 등록과 비용 칸으로 나뉘어요.', '활동 칸에는 이름과 시각이 줄줄이 붙어 있어요.']),
        cue('intro', 'ability', ['선지에 시각이 나오면 그 시각 바로 앞 이름이 무엇인지 확인해요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '일정표 선지를 확인하는 방법은?', options: ['이름과 시각을 한 쌍으로 대기', '시각만 찾기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:2', ['활동 칸을 봐요. 이름이 셋, 시각이 셋이에요.', '오후 1시 옆 이름은요? // Skill Drills, 기술 훈련이에요.'], 700),
        cue('evidence', 'sentence:2', [en('Team Games'), '팀 경기 옆 시각은 2:30 이에요.', '선지는 팀 경기가 1시에 시작한대요. 짝이 어긋났어요.'], 700),
        cue('evidence', 'answer', ['1시라는 시각은 안내문에 있으니 맞아 보여요. 하지만 다른 활동의 시각이에요.', line(E, 'M2406#27')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '활동 시각이 적힌 곳을 짚어 보세요', accept: [2] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「전문가한테 배운다는 말이 있었나?」', '일 번 고른 친구들, 이랬죠. 소개 문장이라 지나쳤어요.', 'Come and learn 문장을 봐요. 전문가에게서 다양한 기술을 배우래요.'], 600),
          cue('eliminate', 'reject:1', ['배우는 사람도, 가르치는 사람도 선지에 그대로 있어요.', '소개 문장도 선지 근거가 돼요. 맨 위부터 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['전문가에게서 여러 기술을 배워요.', '소개 문장도 읽어요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「나이 조건만 있고 수준 조건은 없었던 것 같은데.」', '이 번 고른 친구들, 이랬죠.', '나이와 수준 칸을 봐요. 13 세에서 18 세, 그리고 for beginners only 예요.'], 600),
          cue('eliminate', 'reject:2', ['only 까지 있으니 초급자만이 맞아요. 나이 조건 13 에서 18 세와 함께 붙어 있어요.', '칸 이름에 & 가 있으면 조건이 둘이에요. 둘 다 찾아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['초급자만 받는다고 했어요.', '& 칸은 조건이 둘이에요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:3', ['「현장에서 등록하는 거 아니었어요?」', '사 번 고른 친구들, 이랬죠.', '등록과 비용 칸을 봐요. 온라인 주소에서 등록하래요.'], 600),
          cue('eliminate', 'reject:4', ['온라인 등록은 선지와 맞아요. 등록할 때 전액을 내야 한다는 말은 이 선지와 상관없어요.', '선지가 묻는 칸만 골라 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['등록은 온라인으로 해요.', '묻는 칸만 대요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:3', ['「비용을 내니까 수건도 돈 내는 거 아닌가?」', '오 번 고른 친구들, 이랬죠.', '맨 끝 참고 표시를 봐요. 수건은 무료로 준대요.'], 600),
          cue('eliminate', 'reject:5', ['참가비와 수건은 따로예요. 수건이 공짜라는 선지가 맞아요.', '참고 표시 줄은 꼭 끝까지 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['수건은 무료예요.', '참고 표시 줄을 읽어요.'], 400)),
      },
    },
  },
}

items['M2406#42'] = {
  type_id: 'X-VOCAB',
  note: {
    typeScene: { kind: 'vocab', clues: ['mutually beneficial trade-offs', 'discuss the possibilities further', 'can also be negotiated'], need: '다른 쟁점을 찾으면 연봉 문제가 풀린다', word: 'block', says: '막다', swap: '돕다 · 풀리게 하다' },
    roles: ['frame', 'frame', 'point', 'case', 'case', 'point', 'case', 'case', 'case', 'case', 'point'],
    evidence: [4],
    support: [2],
    lureSpots: { 1: [2], 3: [5], 4: [8], 5: [10] },
    lureHow: {
      1: '통합적 해결이 없다고 믿으면 그것을 찾는 노력을 억누르게 되니 so 뒤 suppress 가 맞다 — 바르게 쓰인 낱말',
      3: '바로 뒤 실험이 목표를 보는 방식에 따라 고정 파이 인식이 달랐다고 보여 varies 가 맞다 — 바르게 쓰인 낱말',
      4: '가치에 집중한 쪽이 cooperatively 라 대비되는 개인 이득 쪽은 competitively 가 맞다 — 바르게 쓰인 낱말',
      5: '고정 파이 오인은 통합적 해결이 없다고 보니 덜 통합적인 합의로 이어져 less integrative 가 맞다 — 바르게 쓰인 낱말',
    },
    frame: '가정을 깨는 사례의 결과가 거꾸로 놓였다',
    pairs: {
      answer: [
        { from: 'mutually beneficial trade-offs', to: '서로 이익인 교환 — 고정 파이가 부정한 것', k: '기준' },
        { from: 'can also be negotiated', to: '교환 여지 발견', k: '사례' },
        { from: 'block', to: '풀리게 하는 쪽이어야', k: '거꾸로 놓인 낱말' },
      ],
      lures: {
        1: [{ from: 'no possibility for integrative settlements', to: 'suppress(억누르다)', k: '원인 → 결과', kind: '그대로 맞음', keep: 'so' }],
        3: [{ from: 'This was shown', to: 'varies(달라진다)', k: '실험이 보임', kind: '그대로 맞음', keep: '목표 보는 방식' }],
        4: [{ from: 'approach the situation cooperatively', to: 'competitively(경쟁적으로)', k: '대비', kind: '그대로 맞음', keep: '개인 이득 쪽' }],
        5: [{ from: 'this common misperception', to: 'less integrative(덜 통합적)', k: '오인의 결과', kind: '그대로 맞음', keep: '고정 파이' }],
      },
    },
  },
  case_line: { cue: '이사 비용과 시작일도 협상할 수 있다는 발견은 교환 여지라, 연봉 문제를 막는 게 아니라 풀리게 해야 한다', evidence: [4], quotes: ['can also be negotiated'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 글은 협상을 정해진 파이 나누기로만 보는 생각을 비판해요.', '비판하는 글에서 사례는 그 생각이 틀렸음을 보여 줘요.']),
        cue('intro', 'ability', ['밑줄 낱말을 반대말로 바꿔 읽고, 사례가 비판 방향과 맞는지 대요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '비판하는 글의 사례 속 밑줄을 볼 기준은?', options: ['사례가 비판 대상의 가정을 깨는 쪽인지', '밑줄이 부정적인 말인지'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:2', ['고정 파이를 믿는 사람은 무엇이 없다고 봐요? //', en('mutually beneficial trade-offs'), '서로 이익이 되는 교환이요.'], 700),
        cue('evidence', 'sentence:4', ['채용 사례에서 더 이야기해 보니 뭐가 드러나요? //', en('can also be negotiated'), '이사 비용, 시작일도 협상할 수 있대요. 교환 여지가 생긴 거예요.', '그러면 연봉 문제는 풀리기 쉬워져요. 그런데 밑줄은 막는대요.'], 700),
        cue('evidence', 'answer', ['막는다면 사례가 고정 파이 생각을 오히려 편들게 돼요.', line(E, 'M2406#42')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '다른 쟁점을 발견하는 장면을 짚어 보세요', accept: [4] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', ['「노력을 억누른다? 찾아야 좋은 거 아니에요?」', '일 번 고른 친구들, 이랬죠. 좋은 일을 억누른다니 이상해서요.', 'so 앞을 봐요. 통합적 해결의 가능성이 없다고 믿는대요.'], 600),
          cue('eliminate', 'reject:1', ['없다고 믿으면 찾으려 하지 않겠죠. 억누른다가 맞아요.', 'so 뒤 밑줄은 앞의 원인에서 자연스럽게 나오는지 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['없다고 믿으니 찾는 노력을 억눌러요.', 'so 앞 원인과 대요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:5', ['「경향이 달라진다? 늘 똑같은 거 아니에요?」', '삼 번 고른 친구들, 이랬죠.', '바로 뒤에 실험이 나와요. 목표를 어떻게 보느냐로 참가자를 나눴어요.'], 600),
          cue('eliminate', 'reject:3', ['개인 이득 쪽과 가치 쪽의 결과가 달랐어요. 달라진다가 맞아요.', 'This was shown 이 받는 앞 문장은 실험 결과와 같은 방향이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['실험에서 목표에 따라 결과가 달랐어요.', '실험 결과와 대요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:8', ['「경쟁적으로? 협상인데 협력해야죠.」', '사 번 고른 친구들, 이랬죠.', '바로 다음 문장을 봐요. 가치에 집중한 쪽은 cooperatively, 협력적으로래요.'], 600),
          cue('eliminate', 'reject:4', ['개인 이득 쪽은 그 반대, 경쟁적으로가 맞아요.', '두 집단을 대비하는 문장은 짝 문장의 낱말과 반대인지 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['가치 쪽이 협력적이니 이쪽은 경쟁적이에요.', '대비 짝과 봐요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:10', ['「덜 통합적? 스트레스가 합의를 바꾼다고?」', '오 번 고른 친구들, 이랬죠.', 'this common misperception 이 뭘 받아요? 고정 파이 생각이에요.'], 600),
          cue('eliminate', 'reject:5', ['그 생각은 통합적 해결이 없다고 봐요. 그러니 덜 통합적인 합의가 맞아요.', 'this 가 받는 말을 찾아 결과의 방향을 정해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['고정 파이 오인은 덜 통합적인 합의로 가요.', 'this 가 받는 말을 찾아요.'], 400)),
      },
    },
  },
}

items['M2406#45'] = {
  type_id: 'X-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: 'an English essay assignment I need to finish' },
        { k: '대상', choice: '②', text: 'strawberry … sold out · bought a yogurt', off: true },
        { k: '주체', choice: '③', text: 'a group of students came in' },
        { k: '행동', choice: '④', text: 'had joined the morning soccer club recently' },
        { k: '주체', choice: '⑤', text: 'she phoned the cafe' },
      ],
      content: '선지 내용 — 카페가 그 음료를 팔지 않았다고 했지만, 품절은 다른 음료였고 Ellen 은 그것을 실제로 샀다',
      pick: '적절하지 않은 것을 찾는다 → 이 선지가 답',
    },
    evidence: [7],
    support: [6],
    lureSpots: { 1: [1], 3: [9], 4: [16], 5: [22] },
    lureHow: {
      1: 'Ellen 이 끝내야 할 영어 과제가 있다고 말해 맞는 진술이다',
      3: '얼마 뒤 한 무리의 학생들이 카페에 들어왔다는 말과 같아 맞는 진술이다',
      4: '아버지가 최근 아침 축구 클럽에 가입했다는 말이 recently 까지 맞는 진술이다',
      5: '어머니 권유 뒤 Ellen 이 카페에 전화해 신발 가방을 물었으니 맞는 진술이다',
    },
    frame: '품절된 대상을 바꿔 붙인 진술',
    cue: 'sold out 은 다른 음료 — instead 로 산 것이 선지 음료다',
    pairs: {
      answer: [
        { from: 'it was sold out', to: '품절 — 딸기 쪽', k: '대상' },
        { from: 'bought a yogurt smoothie instead', to: '팔지 않음 — 실제로 샀다', k: '행동' },
      ],
      lures: {
        1: [{ from: 'English essay assignment', to: '영어 과제', k: '대상', kind: '참 진술', keep: '끝내야 함' }],
        3: [{ from: 'a group of students came in', to: '학생 무리 들어옴', k: '주체', kind: '참 진술', keep: '얼마 뒤' }],
        4: [{ from: 'joined the morning soccer club', to: '아침 축구 클럽 가입', k: '행동', kind: '참 진술', keep: '최근' }],
        5: [{ from: 'she phoned the cafe', to: 'Ellen 이 전화', k: '주체', kind: '참 진술', keep: '신발 가방' }],
      },
    },
  },
  case_line: { cue: '품절된 것은 딸기 쪽이고, Ellen 은 그 대신 선지의 음료를 샀다', evidence: [7], quotes: ['instead'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 글은 아버지 생신 선물을 사러 갔다가 물건을 두고 온 한 학생 이야기예요.']),
        cue('intro', 'ability', ['선지 하나마다 무엇이 그랬는지 대상을 지문 문장과 대요.', 'instead 가 보이면 원래 것과 바꾼 것을 나눠 적어요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: 'instead 가 있는 문장에서 할 일은?', options: ['원래 것과 대신한 것을 나누기', '앞 문장만 읽기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:6', ['Ellen 이 처음 원한 건 뭐예요? // 딸기 음료예요. 그런데 다 팔렸대요.'], 700),
        cue('evidence', 'sentence:7', ['그래서 뭘 했어요? //', en('instead'), '그 대신 다른 음료를 샀어요. 카페가 그 음료는 팔았다는 거예요.'], 700),
        cue('evidence', 'answer', ['선지는 그 음료를 카페가 팔지 않았대요. 품절을 산 쪽에 붙였어요.', '두 음료 이름이 한 줄씩 붙어 나와서 섞기 쉬워요.', line(E, 'M2406#45')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: 'Ellen 이 대신 산 장면을 짚어 보세요', accept: [7] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「과제가 영어였나, 다른 과목이었나.」', '일 번 고른 친구들, 이랬죠.', 'Ellen 의 대답을 봐요. 끝내야 할 영어 에세이 과제가 있대요.'], 600),
          cue('eliminate', 'reject:1', ['말한 사람도 Ellen, 과목도 영어예요. 그래서 도서관에 가려던 계획도 있었어요.', '따옴표 말은 누가 했는지부터 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['Ellen 에게 끝낼 영어 과제가 있어요.', '따옴표 말은 화자부터요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:9', ['「학생들이 처음부터 있었던 거 아니에요?」', '삼 번 고른 친구들, 이랬죠.', '카페가 한가했다는 말 뒤에 However 가 와요. 얼마 뒤 학생 무리가 들어왔대요.'], 600),
          cue('eliminate', 'reject:3', ['들어왔다는 선지와 맞아요. 큰 탁자가 모자라게 된 까닭이기도 해요.', 'However, after a while 은 장면이 바뀌는 신호예요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['얼마 뒤 학생 무리가 들어왔어요.', 'after a while 을 봐요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:16', ['「축구 클럽에 가입한 게 Ellen 이었나?」', '사 번 고른 친구들, 이랬죠. that 절 주어가 흔들렸어요.', 'Ellen 이 안 건 이거예요. 아버지가 최근 아침 축구 클럽에 가입했다는 것.'], 600),
          cue('eliminate', 'reject:4', ['가입한 사람은 아버지예요. 그래서 새 축구화가 필요했던 거예요.', 'knew that 뒤는 새 주어부터 찾아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['클럽에 가입한 건 아버지예요.', 'that 뒤 주어를 찾아요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:22', ['「전화하자고 한 건 어머니잖아요.」', '오 번 고른 친구들, 이랬죠. 권한 사람과 건 사람을 섞었어요.', '어머니가 전화해 보라고 했고, 실제로 건 사람은 she, Ellen 이에요.'], 600),
          cue('eliminate', 'reject:5', ['선지는 건 사람을 말했어요. 맞아요.', '권하다와 하다처럼 동사가 다르면 주어를 따로 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['카페에 전화를 건 건 Ellen 이에요.', '동사마다 주어를 봐요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
