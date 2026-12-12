// scripts/csat/bundle-drain/M2306/gen-b.cjs — M2306 #25 · #26 · #28~#31 item-v1 작성본(원천: input.json · 최신 발행 분석)
// #27 은 fast lane(scripts/csat/bundle-drain/fast/M2306) 작성분을 회차 파일에 그대로 둔다.
// #25 는 분석본 오답에 함정 이름이 없다 → noStamp. 도표 값은 분석 confirmed_at(원본 표 확인)에서만 옮긴다.
const { en, open, transform, lure } = require('./lib.cjs')
const items = {}

// ── #25 R-CHART (noStamp) ───────────────────────────────────────
items['M2306#25'] = {
  noStamp: true,
  note: {
    typeScene: {
      kind: 'calc',
      source: 'chart',
      rows: [
        { choice: '2009 상위 셋이 2019 에도 그대로', cat: '순위 · 두 해', unit: '위', value: 'Korea · Japan · Switzerland = 1 · 2 · 3', how: '두 해 모두 1 · 2 · 3위 — 맞다' },
        { choice: 'Germany 4위 891 → 5위 884', cat: 'Germany · 두 해', unit: '백만 명당 출원', value: '891 · 884', how: '순위와 두 값 모두 표와 같다 — 맞다' },
        { choice: 'U.S. 5위 → 6위, 값은 줄었다', cat: 'U.S. · 두 해', unit: '백만 명당 출원', value: '733 → 869', how: '순위는 맞지만 733 에서 869 로 늘었다 — 방향이 거꾸로', off: true },
        { choice: '2009 여섯 곳 중 2019 에 빠진 건 Finland 뿐', cat: '목록 · 두 해', unit: '곳', value: 'Finland 609 → 없음', how: '나머지 다섯은 2019 표에 다시 있다 — 맞다' },
        { choice: 'China 2009 에 없고 2019 4위 890', cat: 'China · 두 해', unit: '백만 명당 출원', value: '없음 → 890', how: '표와 같다 — 맞다' },
      ],
      content: '순위가 한 칸 내려간 건 맞는데, 값은 733 에서 869 로 늘어 줄었다는 말이 거꾸로다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    frame: '순위는 맞고 값의 변화 방향 하나가 바뀐 진술',
    roles: ['chart', 'intro', 'claim', 'claim', 'claim', 'claim', 'claim'],
    evidence: [4],
    lureSpots: { 1: [2], 2: [3], 4: [5], 5: [6] },
    lureHow: {
      1: '2009 년 1 · 2 · 3위 세 곳이 2019 년에도 1 · 2 · 3위라 맞는 진술이다',
      2: 'Germany 가 4위 891 에서 5위 884 로 간 것이 표와 같아 맞는 진술이다',
      4: '2009 년 여섯 곳 가운데 2019 년 표에 없는 곳은 Finland 하나라 맞는 진술이다',
      5: 'China 는 2009 년 표에 없고 2019 년 4위 890 이라 맞는 진술이다',
    },
    pairs: {
      answer: [
        { from: 'fell from fifth place', to: '5위 → 6위 — 맞음', k: '순위' },
        { from: 'showing a decrease', to: '733 → 869 늘어남 — 거꾸로', k: '어긋난 칸' },
      ],
      lures: {
        1: [{ from: 'maintained their rankings', to: '1 · 2 · 3위 그대로', k: '순위', kind: '그대로 맞음', keep: '세 곳' }],
        2: [{ from: 'fell to fifth place', to: '891 → 884', k: '값', kind: '그대로 맞음', keep: 'Germany' }],
        4: [{ from: 'Finland was the only origin', to: 'Finland 만 빠짐', k: '목록', kind: '그대로 맞음', keep: 'Finland' }],
        5: [{ from: 'sat fourth on the 2019 list', to: 'China 4위 890', k: '순위', kind: '그대로 맞음', keep: 'China' }],
      },
    },
  },
  case_line: { cue: '미국은 순위가 한 칸 내려갔지만 값은 733 에서 869 로 늘어, showing a decrease 와 거꾸로다', evidence: [4], quotes: ['showing a decrease'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「순위 맞네, 그럼 이 선지는 통과」 이렇게 넘기면 틀려요.', '한 문장에 순위랑 값이 같이 들어 있거든.', '표가 몇 개야? // 두 해, 두 개야. 단위는? // 백만 명당 출원 수. 순위만 봐도 돼? // 값까지 봐.'],
      ['도표 문제는 선지마다 칸을 둘로 나눠요. 순위 칸, 그리고 값의 변화 칸.', '변화를 말하면 두 해 값을 직접 빼 보고 늘었는지 줄었는지 정해요.'],
      ['선지가 늘었다, 줄었다를 말하면 할 일은?', ['두 해 값을 직접 맞대기', '순위만 확인하기']],
    ),
    transform: transform(
      'R-CHART',
      [
        [4, ['U.S. 줄을 볼게요. 순위부터. 2009 년엔 몇 위야? // 5위. 2019 년엔? // 6위.', en('fell from fifth place'), '여기까진 표와 같아.', '그럼 값은? // 직접 맞대 봐요.']],
        [0, ['2009 년 U.S. 는 733, 2019 년은 869. 늘었어, 줄었어? // 늘었어.', '그런데 문장 뒷부분은 뭐래요?', en('showing a decrease'), '줄었다는 거야. 방향이 거꾸로지.']],
        ['answer', ['순위는 내려갔는데 값은 올랐어요. 순위와 값은 따로 움직여.', '범주와 단위를 확인하고 직접 계산한다.', '그래서 일치하지 않는 건 U.S. 문장이야.']],
      ],
      ['값의 변화를 말하는 선지 문장을 짚어 보세요', [4]],
    ),
    lures: {
      1: lure(1, 2,
        ['「Japan 값이 줄었는데 순위 유지라니?」 일 번 고른 친구들, 이랬죠.', '문장이 뭘 말했어요? // 순위만이에요.'],
        ['출제자가 뭘 노렸어? // 값이 줄어든 Japan 을 넣어 순위 문장까지 의심하게 한 거예요.', '두 해 모두 Korea, Japan, Switzerland 가 1 · 2 · 3위라 이 문장은 그대로 맞아요.'],
        ['세 곳 모두 두 해 내내 1 · 2 · 3위라서 이 문장은 맞아요.']),
      2: lure(2, 3,
        ['「값이 줄었으니 뭔가 틀렸겠지?」 이 번 고른 친구들, 이랬죠.', en('fell to fifth place'), '순위 4위에서 5위, 값 891 에서 884. 표와 하나씩 맞대 봐요.'],
        ['값이 조금 줄었다는 건 사실이에요. 그런데 이 문장은 줄었다고 틀리게 말했어요? // 아니요, 숫자를 그대로 옮겼어요.', '순위 둘, 값 둘이 모두 표에 있는 그대로라 맞는 문장이에요.'],
        ['Germany 는 891 에서 884, 4위에서 5위로 표에 적힌 값 그대로예요.']),
      4: lure(4, 5,
        ['「빠진 곳이 정말 하나뿐이야?」 사 번 고른 친구들, 이랬죠.', '2009 년 여섯 곳을 2019 년 표에서 하나씩 찾아봐요. 남는 건 누구예요? // Finland 하나예요.', 'Finland 는 2009 년 6위, 609 였어요.'],
        ['Korea, Japan, Switzerland, Germany, U.S. 다섯은 2019 표에 다시 있어요.', '그러니 빠진 곳이 하나뿐이라는 only 가 맞아요.'],
        ['2019 표에서 사라진 곳은 Finland 하나라 맞는 문장이에요.']),
      5: lure(5, 6,
        ['「China 가 처음 나오네, 수상한데?」 오 번 고른 친구들, 이랬죠.', '2009 년 표에 China 있어요? // 없어요. 2019 년엔요? // 4위, 890 이에요.'],
        ['새로 등장한 곳이라 낯설 뿐이에요. 앞 해 목록에 없던 곳이 새로 들어온 거죠.', '순위와 값이 표와 그대로 맞으니 고를 까닭이 없어요.'],
        ['China 는 2009 표에 없다가 2019 년 4위 890 으로 들어와 맞는 문장이에요.']),
    },
  },
}

// ── #26 R-FACT ──────────────────────────────────────────────────
items['M2306#26'] = {
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: 'birthplace — rich with fossils' },
        { k: '주체', choice: '②', text: 'attending John Kidd’s lectures' },
        { k: '때', choice: '③', text: 'After Kidd resigned his position', off: true },
        { k: '행동', choice: '④', text: 'large-scale geological maps' },
        { k: '때', choice: '⑤', text: 'In 1824, he announced' },
      ],
      content: '선지 내용 — 사임 전에 임명됐다고 했지만, 지문은 사임한 뒤에 임명됐다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [4],
    support: [3],
    lureSpots: { 1: [1], 2: [3], 4: [5], 5: [6] },
    lureHow: {
      1: '태어난 곳이 화석이 풍부했다는 말을 그대로 옮겨 맞는 진술이다',
      2: 'Kidd 의 강의를 들은 사람이 Buckland 라는 점이 그대로라 맞는 진술이다',
      4: '표본과 지도 둘 가운데 지도만 옮겼지만 and 로 이어져 둘 다 참이라 맞는 진술이다',
      5: '1824 년에 거대 생물 뼈 발견을 발표했다는 연도 · 행동 · 대상이 그대로라 맞는 진술이다',
    },
    pairs: {
      answer: [
        { from: 'After Kidd resigned his position', to: '사임 전에 — 거꾸로', k: '때' },
        { from: 'was appointed his successor', to: '후임자로 임명 — 같음', k: '행동' },
      ],
      lures: {
        1: [{ from: 'was rich with fossils', to: '화석이 풍부', k: '대상', kind: '그대로 맞음', keep: '태어난 곳' }],
        2: [{ from: 'while attending John Kidd’s lectures', to: '강의를 들으며', k: '주체', kind: '그대로 맞음', keep: 'John Kidd' }],
        4: [{ from: 'large-scale geological maps', to: '대축척 지질학 지도', k: '대상', kind: '그대로 맞음', keep: '강의' }],
        5: [{ from: 'In 1824, he announced', to: '1824년에 발표', k: '때', kind: '그대로 맞음', keep: '거대 생물 뼈' }],
      },
    },
  },
  case_line: { cue: '임명 문장은 After Kidd resigned 로 시작해, 사임이 먼저고 후임 임명이 그 뒤다', evidence: [4], quotes: ['After Kidd resigned'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「낱말이 다 지문에 있네, 맞는 말이겠지」 이렇게 믿으면 틀려요.', '선지는 한 성분만 살짝 바꿔 놓거든.', '어디서 태어났어? // 영국이야. 대학은? // 옥스퍼드. 누구 강의를 들어? // 이름 하나 나와, 직접 봐.'],
      ['인물 일치 문제는 선지를 주체, 대상, 행동, 때로 쪼개요.', '특히 전에, 뒤에 같은 순서 말이 나오면 지문의 접속사와 꼭 맞대요.'],
      ['선지에 순서 말이 있으면 맞댈 것은?', ['지문의 After · Before 같은 말', '등장한 이름의 철자']],
    ),
    transform: transform(
      'R-FACT',
      [
        [3, ['Buckland 는 대학에서 Kidd 의 강의를 들었대.', en('while attending John Kidd’s lectures'), '이때 Kidd 는 아직 자리에 있어.', '그럼 언제 물러나? // 다음 문장이 말해.']],
        [4, ['문장 머리부터 봐요.', en('After Kidd resigned his position'), '사임한 뒤래. 그다음에 뭐가 돼? // 후임자로 임명돼.', '순서는? // 사임 먼저, 임명 나중.', '주체, 대상, 행동, 때를 하나씩 맞댄다.']],
        ['answer', ['선지는 후임자로 임명됐다는 건 그대로 두고 때만 사임 전으로 바꿨어요.', '때 하나 바뀐 게 전부야.']],
      ],
      ['임명 시점을 정하는 문장을 짚어 보세요', [4]],
    ),
    lures: {
      1: lure(1, 1,
        ['「rich 면 부자라는 거 아냐?」 일 번 고른 친구들, 이랬죠.', en('was rich with fossils'), 'rich with 는 무엇이 많다는 뜻이에요.'],
        ['출제자가 뭘 노렸어? // rich 를 재산으로 읽게 해서 맞는 선지를 의심하게 한 거예요.', '태어난 곳에 화석이 많았다, 그대로 맞아요. 낱말 뜻에 흔들린 어휘 함정이에요.'],
        ['rich with fossils 는 화석이 많다는 뜻이라 맞으니, 어휘 함정이에요.']),
      2: lure(2, 3,
        ['「Kidd 의 강의니까 Buckland 가 강의한 거 아냐?」 이 번 고른 친구들, 이랬죠.', '누가 들었어요? // He, 곧 Buckland 예요.'],
        ['강의한 사람은 Kidd, 들은 사람은 Buckland. 선지도 들으며라고 했어요.', '들은 쪽이 지식을 키웠다는 방향까지 같아요.', '소유격 때문에 사람을 바꿔 읽게 만든 주체 역전이에요.'],
        ['들은 사람은 Buckland 그대로라 맞고, 바꿔 읽으면 주체 역전이에요.']),
      4: lure(4, 5,
        ['「표본은 빠졌네, 반만 옮겼으니 틀렸지?」 사 번 고른 친구들, 이랬죠.', en('large-scale geological maps'), '표본과 지도가 and 로 나란히 있어요.'],
        ['둘 다 참이니 하나만 옮겨도 틀린 말이 아니에요. 지도를 썼다는 건 사실 그대로죠.', '절반만 옮겼다고 틀렸다 보는 범위 과소예요.'],
        ['and 로 이어진 둘 다 참이라 지도만 말해도 맞으니, 범위 과소예요.']),
      5: lure(5, 6,
        ['「1824 년엔 이름을 붙인 거 아냐?」 오 번 고른 친구들, 이랬죠.', en('In 1824, he announced'), '연도, 발표, 거대 생물 뼈, 셋 다 그 문장에 있어요.'],
        ['이름 붙인 건 같은 문장 뒤에 덧붙은 일이에요. 발표도 그해에 한 일이죠.', '한 조각에 끌려 다른 조각을 의심한 부분 사실이에요.'],
        ['연도와 발표와 뼈 발견이 다 그 문장에 있으니, 부분 사실이에요.']),
    },
  },
}

// ── #28 R-NOTICE ────────────────────────────────────────────────
items['M2306#28'] = {
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '조건', choice: '①', text: 'Online only', off: true },
        { k: '숫자', choice: '②', text: 'limited to 50', off: true },
        { k: '때', choice: '③', text: '8:00 p.m.: gather … move', off: true },
        { k: '조건', choice: '④', text: 'notice … via text message' },
        { k: '조건', choice: '⑤', text: 'Outside food and drinks are not allowed', off: true },
      ],
      content: '선지 내용 — 날씨로 취소되면 문자로 알린다는 줄과 조건 · 수단이 모두 같다',
      pick: '일치하는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [4],
    lureSpots: { 1: [2], 2: [2], 3: [3], 5: [4] },
    lureHow: {
      1: '온라인으로만 받는다는 only 를 흘려 현장 등록까지 되는 것처럼 넓혔다',
      2: '인원을 50 명으로 묶은 줄을 제한이 없다로 뒤집었다',
      3: '8시에 모여 옥상으로 가는 일을 9시 줄에 한 칸 밀어 붙였다',
      5: '바깥 음식과 음료를 막은 줄 대신 야외 행사라는 상식을 따랐다',
    },
    pairs: {
      answer: [
        { from: 'due to the weather conditions', to: '기상 상황으로 인한', k: '조건' },
        { from: 'via text message', to: '문자 메시지로', k: '수단' },
      ],
      lures: {
        1: [{ from: 'Online only', to: '현장 등록 가능', k: '조건', kind: '범위 넓힘', keep: '등록' }],
        2: [{ from: 'limited to 50', to: '제한이 없다', k: '숫자', kind: '방향 뒤집힘', keep: '참가 인원' }],
        3: [{ from: 'Participants will gather at the hall', to: '오후 9시에 모임', k: '때', kind: '시각 밀림', keep: '홀 → 옥상' }],
        5: [{ from: 'are not allowed', to: '허용된다', k: '조건', kind: '상식으로 바꿈', keep: '외부 음식 · 음료' }],
      },
    },
  },
  case_line: { cue: '주의 사항 줄이 날씨로 행사가 취소되면 알림을 via text message 로 준다고 적었다', evidence: [4], quotes: ['via text message'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「안내문 낱말이 보이면 다 맞는 거지」 이렇게 보면 틀려요.', '한정하는 말 하나가 참과 거짓을 가르거든.', '언제 하는 행사야? // 7월 24일이야. 어디서? // 과학관 옥상. 등록은 어떻게 해? // only 까지 읽어 봐.'],
      ['일치하는 것을 고르는 문제예요. 선지마다 안내문 항목 이름표부터 붙여요.', '등록, 일정, 주의 사항 가운데 어느 칸인지 정하고 그 줄의 숫자와 조건을 대요.'],
      ['선지 하나를 읽으면 먼저 할 일은?', ['안내문 어느 항목인지 정하기', '선지 낱말을 외우기']],
    ),
    transform: transform(
      'R-NOTICE',
      [
        [2, ['등록 항목부터. 어떻게 받아? // 온라인으로만. 몇 명까지? // 50 명.', '여기서 벌써 두 선지가 걸려.']],
        [3, ['일정 줄은 시각과 행동을 짝지어요. 8시엔 모여서 옥상으로 가. 9시부턴 경험을 나눠.', '시각이 한 칸 밀리면 안 돼요.']],
        [4, ['이제 주의 사항이에요. 날씨 때문에 취소되면?', en('via text message'), '문자로 알려 준대.', '바깥 음식은? // 안 된대.', '안내문은 대상 · 조건 · 숫자로 이뤄진다.']],
        ['answer', ['취소의 이유, 알리는 수단이 둘 다 같은 선지를 골라요.', '하나씩 맞댄 결과야.']],
      ],
      ['취소될 때 알리는 방법이 든 줄을 짚어 보세요', [4]],
    ),
    lures: {
      1: lure(1, 2,
        ['「온라인 등록이 있대, 현장도 되겠지」 일 번 고른 친구들, 이랬죠.', en('Online only'), 'only 가 붙어 있어요. 온라인 말고는 다 막은 거예요.'],
        ['출제자가 뭘 노렸어? // only 한 낱말을 흘리게 해서 등록 길을 넓힌 거예요.', '범위를 넓혀 읽게 한 범위 과대예요.'],
        ['Online only 라 현장 등록은 막혀 있으니, 범위 과대예요.']),
      2: lure(2, 2,
        ['「인원 얘기는 못 봤는데?」 이 번 고른 친구들, 이랬죠.', '등록 항목을 끝까지 내려가 봐요. 몇 명이에요? // 50 명으로 묶였어요.'],
        ['출제자는 방법과 기간 두 줄만 읽고 넘어가게 만들었어요.', '제한이 있는데 없다고 했으니 인원 줄을 거꾸로 옮긴 반대 진술이에요.'],
        ['참가는 50 명까지라서 제한이 없다는 건 반대 진술이에요.']),
      3: lure(3, 3,
        ['「9시에 모여서 옥상 가는 거 아니었어?」 삼 번 고른 친구들, 이랬죠.', '시각이 셋 잇달아 나와요. 모이고 옮기는 건 몇 시예요? // 8시예요.'],
        ['9시부터 11시 줄은 경험을 나누는 시간이에요. 8시 반엔 관측 방법을 듣고요.', '시각과 행동을 한 칸 밀어 붙인 어휘 함정이에요.'],
        ['모여서 옥상 가는 건 8시라서, 9시로 민 건 어휘 함정이에요.']),
      5: lure(5, 4,
        ['「밖에서 별 보는데 간식 정도는 되겠지」 오 번 고른 친구들, 이랬죠.', '주의 사항 마지막 줄을 봐요. 바깥 음식과 음료는 어떻대요? // 허용되지 않아요.'],
        ['허용되지 않는다를 허용된다로 바꿨어요. 근거는 지문이 아니라 야외 행사라는 느낌뿐이죠.', '줄을 건너뛰게 만든 지문 밖 상식이에요.'],
        ['바깥 음식과 음료는 안 된다고 적혀 있으니, 지문 밖 상식이에요.']),
    },
  },
}

// ── #29 R-GRAMMAR ───────────────────────────────────────────────
items['M2306#29'] = {
  note: {
    frame: '관계사 뒤 절에 주어와 동사가 다 있다 — 소유 관계를 잇는 자리',
    roles: ['topic', 'form', 'form', 'rel', 'example', 'claim', 'form', 'reason', 'form'],
    evidence: [3],
    lureSpots: { 1: [1], 2: [2], 4: [6], 5: [8] },
    lureHow: {
      1: '대용 대명사 수 일치: 되받는 명사가 communities and interactions(복수)라 those 가 맞다',
      2: '분사 후치 수식: 정동사 differ 가 따로 있어 governing 이 The processes 를 뒤에서 꾸민다',
      4: '독립분사구문: 정동사가 이미 있고 접속사가 없어 other things being equal 이 맞다',
      5: '목적격보어 to부정사: enable 은 목적어 뒤에 to부정사를 요구해 to survive 가 맞다',
    },
    pairs: {
      answer: [
        { from: 'which rhythmic time extends', to: '주어 rhythmic time · 동사 extends — 빈자리 없음', k: '구조' },
        { from: 'others', to: 'whose — others 의 리듬 시간', k: '관계사', kind: 'which → whose' },
      ],
      lures: {
        1: [{ from: 'those in the canopy', to: 'those — 복수 되받기', k: '수 일치', kind: '그대로 맞음', keep: 'those' }],
        2: [{ from: 'governing them differ', to: 'governing — 꾸밈', k: '정동사', kind: '그대로 맞음', keep: 'governing' }],
        4: [{ from: 'other things being equal', to: 'being — 독립분사', k: '분사구문', kind: '그대로 맞음', keep: 'being' }],
        5: [{ from: 'enable migratory species to survive', to: 'to survive', k: '목적격보어', kind: '그대로 맞음', keep: 'to survive' }],
      },
    },
  },
  case_line: { cue: '관계사 뒤 절에 주어 rhythmic time 과 동사 extends 가 다 있어, 빈자리를 메우는 말이 설 수 없다', evidence: [3], quotes: ['rhythmic time', 'extends'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「관계대명사는 앞에 사물이면 which 지」 이렇게 고르면 틀려요.', '뒤 절에 빈자리가 있는지가 먼저거든.', '밑줄이 몇 개야? // 다섯이야. 무엇부터 봐? // 그 자리 구조. 뜻으로 풀어? // 아니, 형태로 봐.'],
      ['어법 문제는 밑줄 자리가 요구하는 형태를 먼저 정해요.', '관계사가 나오면 뒤 절에서 주어나 목적어가 비었는지부터 세어 봐요.'],
      ['관계사 밑줄에서 먼저 볼 것은?', ['뒤 절에 빈자리가 있는지', '앞 명사가 사람인지']],
    ),
    transform: transform(
      'R-GRAMMAR',
      [
        [3, ['시간 리듬 이야기 문장이에요. 몇 분 만에 도는 계도 있고, 수백 년 가는 계도 있대.', en('which rhythmic time extends'), '뒤 절의 동사는? // extends 하나.', '주어는? // rhythmic time. 다 찼어.']],
        [3, ['빈자리가 없는데 which 가 들어갈 수 있어? // 없어.', '앞의 others 와 리듬 시간은 어떤 사이야? // 그 계가 가진 시간이지.', '그러니까 소유를 잇는 whose 가 와야 해요.', '밑줄 자리가 요구하는 형태를 먼저 정한다.']],
        ['answer', ['앞 문장의 that 뒤엔 주어가 비어 있었어요. 이 자리는 꽉 찼고요.', '그 차이가 답을 정해.']],
      ],
      ['관계사 뒤 절이 꽉 찬 문장을 짚어 보세요', [3]],
    ),
    lures: {
      1: lure(1, 1,
        ['일 번 고른 친구들, 바로 왼쪽 명사가 organisms 라 이상해 보였죠.', en('those in the canopy'), 'or 가 무엇과 무엇을 잇는지 봐요.'],
        ['출제자가 뭘 노렸어? // 가까운 명사에 눈을 붙잡아 되받는 대상을 헷갈리게 한 거예요.', '되받는 건 communities and interactions, 복수예요. 그래서 those 가 맞아요 — 대명사 수 일치예요.'],
        ['those 는 복수인 communities and interactions 를 받는 말이라서 그대로 맞아요.']),
      2: lure(2, 2,
        ['이 번 고른 친구들, 주어 바로 뒤라 동사 자리처럼 보였죠.', en('governing them differ'), '그 문장의 진짜 동사는 differ 예요.'],
        ['동사를 하나 더 넣으면 접속사 없이 절이 둘이 돼요.', 'governing them 은 The processes 를 뒤에서 꾸미는 분사구예요.', '과정이 생태계를 다스리는 거니까 능동 ing 도 맞아요.'],
        ['정동사 differ 가 따로 있으니 governing 은 꾸미는 분사로 맞아요.']),
      4: lure(4, 6,
        ['사 번 고른 친구들, 동사가 빠진 것처럼 보였죠.', en('other things being equal'), '그런데 이 문장엔 이미 will typically be found 가 있어요.'],
        ['being 을 are 로 바꾸면 접속사 없이 절이 둘이 돼요.', 'other things 라는 자기 주어를 따로 가진 독립분사구문이라 being 이 맞아요.', '다른 조건이 같다면, 이런 뜻으로 덧붙은 말이죠.'],
        ['정동사가 이미 있어서 being 그대로인 독립분사구문이 맞아요.']),
      5: lure(5, 8,
        ['오 번 고른 친구들, enable 을 make 처럼 다루고 싶었죠.', en('enable migratory species'), '정동사는 enable, 목적어는 철새들이에요.'],
        ['enable 은 make 나 let 과 달리 목적어 뒤에 to부정사를 요구해요.', 'allow 나 help 처럼 쓰는 동사죠. 원형으로 바꾸면 오히려 틀려요.', '안전한 통로가 철새를 살아남게 한다, 그래서 to survive 가 맞아요.'],
        ['enable 은 목적어 뒤에 to부정사를 쓰는 동사라서 to survive 그대로 맞아요.']),
    },
  },
}

// ── #30 R-VOCAB ─────────────────────────────────────────────────
items['M2306#30'] = {
  note: {
    typeScene: {
      kind: 'vocab',
      clues: ['managed rather than accommodated', 'more expensive or restricting it'],
      need: '값을 올리고 규칙으로 막는 일은 수요를 누르는 쪽이다',
      word: 'accommodating',
      says: '자동차 수요를 받아 준다',
      swap: 'managing',
    },
    frame: '받아 주기가 아니라 관리하기 — 첫머리의 대립 축',
    roles: ['claim', 'background', 'reason', 'result', 'method', 'method', 'reason'],
    evidence: [5],
    support: [0],
    lureSpots: { 1: [2], 2: [3], 3: [4], 5: [6] },
    lureHow: {
      1: '제약이 도로 확장을 막는다는 흐름 대신 수요가 늘면 도로를 늘린다는 상식을 끌어왔다',
      2: '고르게 만드는 전략을 너무 약한 수단으로 느끼게 해 강한 낱말을 기대하게 했다',
      3: '앞의 option 과 겹쳐 보이게 해 걷기 · 자전거 · 대중교통을 가리키는 낱말을 군더더기로 보게 했다',
      5: 'this imperative 가 받는 억제책을 도로 확장 요구로 바꿔 원인과 결과를 뒤집었다',
    },
    pairs: {
      answer: [
        { from: 'more expensive or restricting it', to: '수요를 누르는 억제책', k: '보어' },
        { from: 'accommodating', to: '관리(managing) 쪽이어야', k: '거꾸로 놓인 낱말' },
      ],
      lures: {
        1: [{ from: 'the physical constraints', to: 'limit', k: '방향', kind: '그대로 맞음', keep: '막는 쪽' }],
        2: [{ from: 'choose not to use cars', to: 'persuading', k: '방향', kind: '그대로 맞음', keep: '설득' }],
        3: [{ from: 'such as walking, cycling', to: 'alternative', k: '뜻', kind: '그대로 맞음', keep: '대안' }],
        5: [{ from: 'contribution of motorized travel', to: 'reinforces', k: '인과', kind: '그대로 맞음', keep: '강화' }],
      },
    },
  },
  case_line: { cue: '값을 올리거나 규칙으로 막는 방법은 수요를 누르는 쪽인데, 그 주어 자리가 받아 준다는 말로 놓였다', evidence: [5], quotes: [] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「교통 글이면 도로를 넓히자는 얘기겠지」 이렇게 들어가면 틀려요.', '첫 문장이 벌써 방향을 정해 두거든.', '자동차 수요를 어떻게 하재? // 받아 주지 말재. 그럼 뭘 해? // 관리하래. 밑줄은 이 축 어느 쪽이야? // 하나씩 대 봐.'],
      ['어휘 문제는 문맥이 낱말이 가야 할 방향을 정해요.', '밑줄 낱말을 반대말로 바꿔 넣어 보고, 어느 쪽이 첫머리 축과 맞는지 봐요.'],
      ['밑줄 낱말을 판정할 기준은?', ['첫 문장이 정한 받기 · 관리 축', '낱말의 어려움']],
    ),
    transform: transform(
      'R-VOCAB',
      [
        [0, ['첫 문장부터 축이 서요. 뭘 하재? //', en('managed rather than accommodated'), '받아 주기 말고 관리하기. 이 글은 관리 편이야.']],
        [5, ['However 문장이에요. 가장 직접적인 방법이 뭐래? //', en('more expensive or restricting it'), '값을 올리거나 규칙으로 막는 거래.', '그게 받아 주는 거야, 누르는 거야? // 누르는 거지.', '누가 눌러? // 도시가.', '그럼 주어 자리 낱말도 누르는 쪽이어야 해요.']],
        ['answer', ['그런데 거기 놓인 건 받아 준다는 accommodating 이에요. 반대말 managing 으로 바꿔 넣으면 딱 맞아.', '문맥이 낱말이 가야 할 방향을 정한다.', '방향이 뒤집힌 낱말은 이것 하나뿐이야.']],
      ],
      ['억제책을 말하는 문장을 짚어 보세요', [5]],
    ),
    lures: {
      1: lure(1, 2,
        ['「수요가 늘면 도로를 넓혀야지, limit 은 이상해」 일 번 고른 친구들, 이랬죠.', '주어의 머리가 뭐예요? // 제약이에요.'],
        ['출제자가 뭘 노렸어? // 주어 속 수요라는 낱말로 도로를 늘리는 상식을 끌어낸 거예요.', '제약은 막는 쪽이라 limit 이 맞아요 — 지문 밖 상식이에요.'],
        ['주어가 제약이니 limit 이 맞고, 도로를 늘린다는 건 지문 밖 상식이에요.']),
      2: lure(2, 3,
        ['「설득은 너무 약하지 않아?」 이 번 고른 친구들, 이랬죠.', '바로 뒤 문장이 그 전략의 내용을 말해요. 뭘 한대요? // 다른 수단의 질을 높인대요.'],
        ['질을 높여 스스로 고르게 하는 것, 그게 설득이에요. 강한 낱말을 기대하게 만든 어휘 함정이에요.'],
        ['질을 높여 고르게 하는 게 설득이라 맞으니, 어휘 함정이에요.']),
      3: lure(3, 4,
        ['「option 이 또 나오네, 되풀이 같은데?」 삼 번 고른 친구들, 이랬죠.', en('such as walking, cycling'), '그 자리에서 바로 무엇인지 풀어 줘요.'],
        ['걷기, 자전거, 대중교통 모두 차가 아닌 수단이에요. 그래서 대안이란 뜻이 맞아요.', '되풀이로 보이게 한 동어 반복 유인이에요.'],
        ['걷기 · 자전거 · 대중교통이 대안이라 맞으니, 동어 반복 유인이에요.']),
      5: lure(5, 6,
        ['「기후 변화가 그 요구를 약하게 하는 거 아냐?」 오 번 고른 친구들, 이랬죠.', '이 imperative 가 받는 게 뭐예요? // 바로 앞 억제책이에요.'],
        ['차가 기후 변화에 보태는 몫은 억제할 필요를 키워요. 그래서 reinforces 가 맞아요.', '원인과 결과를 뒤집어 읽은 인과 역전이에요.'],
        ['차가 기후에 보태는 몫이 억제 필요를 키우니, 인과 역전이에요.']),
    },
  },
}

// ── #31 R-BLANK ─────────────────────────────────────────────────
items['M2306#31'] = {
  note: {
    gate: {
      stack: '컴퓨터 예술가라는 호칭은 삼십 년 전 것이고, 지금은 아무도 그렇게 부르지 않는다',
      frame: 'the computer artist is finally',
      flips: false,
      note: '빈칸의 주어는 사람이 아니라 호칭 — finally 가 그 호칭의 끝을 표시한다',
      answer: { piece: '사라진', through: '컴퓨터 예술가라는 호칭이 마침내 사라졌다', agree: true },
      lures: {
        1: { piece: '깨어난', through: '그 호칭이 마침내 깨어났다', agree: false },
        2: { piece: '영향력 있는', through: '그 호칭이 마침내 영향력을 얻었다', agree: false },
        3: { piece: '뚜렷한', through: '그 호칭이 마침내 뚜렷해졌다', agree: false, vocab: true },
        4: { piece: '골칫거리인', through: '그 호칭이 마침내 골칫거리가 됐다', agree: false },
      },
    },
    roles: ['claim', 'example', 'example', 'contrast', 'support', 'blank'],
    evidence: [3],
    support: [0, 1],
    lureSpots: { 1: [5], 2: [4], 3: [3], 4: [3] },
    lureHow: {
      1: '기기가 널리 퍼졌다는 말에 깨어남의 어감을 붙였다',
      2: '커진 것은 디지털 기술인데 그 크기를 호칭의 영향력으로 옮겼다',
      3: '두 시대의 대비가 뚜렷하다는 marked 를 예술가 정체성이 뚜렷하다로 옮겼다',
      4: '삼십 년 전 비평가의 못마땅한 태도를 지금 시점의 빈칸에 끌어왔다',
    },
    pairs: {
      answer: [
        { from: 'rarely make reference to computers', to: '지금은 그렇게 안 부름', k: '근거' },
        { from: 'three decades ago', to: '호칭은 옛날 것', k: '근거' },
        { from: 'the computer artist is finally', to: 'extinct', k: '빈칸 틀', lid: 'is finally' },
      ],
      lures: {
        1: [{ from: 'surpassing personal computers', to: 'awake', k: '편', kind: '반대 편 낱말', keep: '기기 보급' }],
        2: [{ from: 'integrated, portable digital technologies', to: 'influential', k: '대상', kind: '대상 바뀜', keep: '커짐' }],
        3: [{ from: 'a marked contrast', to: 'distinct', k: '뜻', kind: '낱말 끌림', keep: '뚜렷함' }],
        4: [{ from: 'often disapprovingly', to: 'troublesome', k: '때', kind: '옛 태도 끌어옴', keep: '부정 어감' }],
      },
    },
  },
  case_line: { cue: '컴퓨터를 쓰는 예술가를 그렇게 부른 건 three decades ago 일이고, 지금은 그 호칭이 쓰이지 않는다', evidence: [3], quotes: ['three decades ago'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「디지털 기술이 퍼졌대, 컴퓨터 예술가가 대세가 됐겠네」 이렇게 넣으면 틀려요.', '빈칸의 주어는 사람이 아니라 이름이거든.', '요즘 작가들은 컴퓨터를 말해? // 거의 안 해. 스스로 그렇게 불러? // 안 불러. 그럼 그 이름은 어떻게 돼? // 끝까지 따라가.'],
      ['빈칸 문제는 지문에 이미 있는 말을 다시 찾아요.', '빈칸 앞의 finally 가 무엇의 끝을 말하는지, 앞 문장들이 쌓은 말로 정해요.'],
      ['빈칸 주어 the computer artist 는 여기서 무엇일까요?', ['예술가를 부르는 이름', '컴퓨터를 잘 다루는 사람 수']],
    ),
    transform: transform(
      'R-BLANK',
      [
        [1, ['한 작가 예가 나와요. 프린터로 작업하는데 스스로를 뭐라 안 불러? //', en('does not call himself'), '컴퓨터 예술가라 안 불러.']],
        [3, ['대비 문장이에요. 그 이름은 언제 쓰였대? //', en('three decades ago'), '삼십 년 전, 비평가들이 붙인 이름이래.', '지금은? // 아무도 신경 안 써.']],
        [5, ['빈칸 문장은 기기가 작아지고 바뀐 지금을 말해요.', en('is finally'), '마침내 어떻게 됐어? // 사라졌지.', '빈칸은 지문에 이미 있는 말을 다시 말한 자리.']],
        ['answer', ['넣어 읽어 봐요. 컴퓨터 예술가라는 이름이 마침내 멸종했다.', '앞에서 쌓은 말과 같은 뜻이야.']],
      ],
      ['그 이름이 쓰이던 때를 말하는 문장을 짚어 보세요', [3]],
    ),
    lures: {
      1: lure(1, 5,
        ['「기기가 퍼졌으니 다시 깨어난 거지」 일 번 고른 친구들, 이랬죠.', en('surpassing personal computers'), '이건 태블릿과 휴대폰이 널리 쓰인다는 말이에요.'],
        ['출제자가 뭘 노렸어? // 기기가 퍼진 이야기를 이름이 되살아났다로 이어 붙이게 한 거예요.', '언급이 드물다는 첫머리와 거꾸로 가요 — 흐름과 동떨어진 무관한 선지예요.'],
        ['퍼진 건 기기고, 이름은 거의 안 쓰이니 무관이에요.']),
      2: lure(2, 4,
        ['「기술이 다 스며들었대, 영향력이 커졌네」 이 번 고른 친구들, 이랬죠.', '커진 게 뭐예요? // 노트북 같은 디지털 기술이에요.'],
        ['빈칸 주어는 그 기술이 아니라 컴퓨터 예술가라는 이름이에요.', '커진 대상을 바꿔 끼운 부분 사실이에요.'],
        ['커진 건 기술이지 그 이름이 아니니, 부분 사실이에요.']),
      3: lure(3, 3,
        ['「marked 니까 뚜렷하다, distinct 맞네」 삼 번 고른 친구들, 이랬죠.', en('a marked contrast'), 'marked 가 꾸미는 건 대비, 두 시대의 차이예요.'],
        ['예술가 정체성이 뚜렷해졌다는 말은 없어요. 비평가도 컴퓨터 사용엔 관심이 적대요.', '구별이 오히려 흐려진 거예요.', '낱말에 끌린 어휘 함정이에요.'],
        ['marked 는 대비를 꾸밀 뿐이라, distinct 는 어휘 함정이에요.']),
      4: lure(4, 3,
        ['「못마땅하게 불렀대, 골칫거리구나」 사 번 고른 친구들, 이랬죠.', en('often disapprovingly'), '그 태도는 언제 것이에요? // 삼십 년 전이에요.'],
        ['지금 비평가는 별 관심이 없어요. 칭찬하면서도 컴퓨터 쓰는 건 신경 안 쓴대요.', '옛 태도를 지금 빈칸에 끌어온 지문 밖 상식이에요.'],
        ['못마땅함은 삼십 년 전 태도라, 골칫거리는 지문 밖 상식이에요.']),
    },
  },
}

module.exports = items
