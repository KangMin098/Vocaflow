// scripts/csat/bundle-drain/M2309/gen-b.cjs — M2309 #28 · #29 · #31~#34 item-v1 작성본(원천 input.json · 최신 발행 분석)
const { en, C, F, trap, open, transform, lure, item, bind } = require('./lib.cjs')
const T = (id, n) => trap(id, n)
const items = {}

// ── #28 R-NOTICE ──────────────────────────────────────────────
{
  const id = 'M2309#28'
  items[id] = item(id, {
    but: '근데 그럴 것 같다는 느낌은 안내문에 없는 말이에요.',
    note: {
      typeScene: {
        kind: 'calc',
        source: 'notice',
        rows: [
          { choice: '①', cat: '참여 대상', unit: '대상', value: 'students only', how: '재학생만 ↔ 학부모도', off: true },
          { choice: '②', cat: '정원', unit: '명', value: 'Limited to 50 students', how: '50명 제한 ↔ 제한 없음', off: true },
          { choice: '③', cat: '신청 방법', unit: '방법', value: 'Scan the QR code', how: 'QR 스캔 · 신청서 = 같음' },
          { choice: '④', cat: '음료', unit: '허용', value: 'is not permitted', how: '금지 ↔ 허용', off: true },
          { choice: '⑤', cat: '책 증정', unit: '범위', value: 'All participants', how: '전원 ↔ 일부', off: true },
        ],
        content: '신청 방법 줄 하나만 안내문과 맞는다',
        pick: '일치하는 것을 찾는다 → 이 선지가 답',
      },
      evidence: [2],
      lureSpots: { 1: [2], 2: [2], 4: [3], 5: [3] },
      lureHow: {
        1: '재학생만이라는 한정을 지우고 학부모까지 대상을 넓혔다',
        2: '50명으로 정한 정원을 제한 없음으로 뒤집었다',
        4: '금지한다는 끝말을 지우고 앞부분만 읽어 허용으로 바꿨다',
        5: '참석자 전원에게 주는 책을 일부에게만 준다로 좁혔다',
      },
      pairs: {
        answer: [
          { from: 'Scan the QR code', to: 'QR 코드를 스캔하여', k: '수단' },
          { from: 'fill in the application form', to: '신청서를 작성한다', k: '결과' },
        ],
        lures: {
          1: [{ from: 'students only', to: '학부모도 참여', k: '대상', kind: '대상 넓힘', keep: '참여' }],
          2: [{ from: 'Limited to 50 students', to: '제한이 없다', k: '숫자', kind: '조건 뒤집힘', keep: '참석 인원' }],
          4: [{ from: 'is not permitted', to: '마실 수 있다', k: '허용', kind: '금지를 허용으로', keep: '음료수' }],
          5: [{ from: 'All participants', to: '일부만', k: '범위', kind: '범위 좁힘', keep: '무료 책' }],
        },
      },
    },
    case_line: { cue: 'Registration 줄이 Scan the QR code 로 신청 수단과 할 일을 함께 정해 그 선지만 안내문과 맞는다', evidence: [2], quotes: ['Registration', 'Scan the QR code'] },
    open: open(
      ['「진로 강연이면 보호자도 오겠지, 책도 몇 명만 주겠지.」 이랬죠?', '여러분, 안내문은 항목 이름이 답을 찾는 지도예요.', '대상, 정원, 시간과 장소, 신청, 주의 사항이 줄마다 나뉘어 있어요.'],
      ['선지마다 어느 항목 줄인지 먼저 정해요.', '그 줄의 only, all, not 같은 짧은 말까지 맞대요.'],
    ),
    transform: transform(id, [
      ['sentence:2', ['신청 줄을 봐요.', en('Registration'), '여기예요.', en('Scan the QR code'), '스캔하래요.', '그리고 신청서를 채우래요.', '수단과 할 일이 다 있죠.']],
      ['sentence:2', ['다른 줄엔 신청 절차가 없어요.', '이 줄 하나로 끝나요.', '선지와 글자까지 겹쳐요.']],
    ], ['그래서 안내문과 맞는 건 QR 코드로 신청서를 작성한다는 선지예요.', '나머지는 짧은 말 하나씩이 어긋나요.']),
    pause: '신청 방법을 정한 줄을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「진로 강연이니까 부모님도 같이 오시겠지.」', '일 번 고른 친구들, 이랬죠. 확인 안 한 자리를 통념이 채웠어요.'],
        ['참여 줄에 학교 이름 뒤 only 가 붙어 있어요.', '대상이 재학생으로 딱 묶여요.', `대상을 넓혀 버린 ${T(id, 1)}예요.`],
        ['only 가 대상을 재학생으로 묶어요.', `학부모까지 넓히면 ${T(id, 1)}예요.`]),
      2: lure(2, 'sentence:2',
        ['「도서관이면 넉넉하겠지, 인원 제한 없겠네.」', '이 번 고른 친구들, 이랬죠. 장소만 보고 짐작했어요.'],
        ['참여 줄 둘째 칸에 Limited to 50 students 가 있어요.', '정원이 50명으로 정해져 있죠.', '장소가 넓어 보여도 숫자가 먼저예요.', `있는 제한을 없다고 뒤집은 ${T(id, 2)}이에요.`],
        ['정원은 50명이에요.', `제한 없음은 ${T(id, 2)}이에요.`]),
      4: lure(4, 'sentence:3',
        ['「Drinking beverages 로 시작하네, 마셔도 된다는 거구나.」', '사 번 고른 친구들, 이랬죠. 줄 앞부분만 읽었어요.'],
        ['그 줄 끝에 is not permitted 가 붙어요.', '강연 중엔 음료를 못 마신다는 금지예요.', '안내문 줄은 끝말까지 읽어야 뜻이 서요.', `앞부분만 보고 허용으로 읽은 ${T(id, 4)}이에요.`],
        ['줄 끝이 금지예요.', `허용으로 읽으면 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:3',
        ['「책 공짜면 보통 선착순 몇 명이잖아.」', '오 번 고른 친구들, 이랬죠. 경험이 범위를 정했어요.'],
        ['주의 사항 셋째 칸이 All participants 로 시작해요.', '참석자 전원이 책을 받아요.', '선착순이라는 말도, 몇 명이라는 말도 없고요.', `전원을 일부로 좁힌 ${T(id, 5)}예요.`],
        ['받는 사람은 참석자 전원이에요.', `일부로 좁히면 ${T(id, 5)}예요.`]),
    },
  })
}

// ── #29 R-GRAMMAR ─────────────────────────────────────────────
{
  const id = 'M2309#29'
  items[id] = item(id, {
    but: '근데 뜻만 따라 읽으면 다섯 군데 다 멀쩡해 보여요.',
    note: {
      roles: ['claim', 'form', 'form', 'form', 'form', 'context', 'context', 'form'],
      frame: '정동사 requires 앞 덩어리 전체가 주어 — 동사원형은 주어가 못 된다',
      evidence: [2],
      support: [1, 3],
      lureSpots: { 1: [1], 3: [3], 4: [4], 5: [7] },
      lureHow: {
        1: '조동사 뒤 수동태 — may 뒤 원형 be 에 과거분사가 붙어 행동이 평가받는 쪽이다',
        3: '병렬 구조 — or 가 rely 와 have 를 이어 when to 뒤 원형이 된다',
        4: '주격 관계대명사 — that 이 gray areas 를 받고 복수 동사 create 가 맞는다',
        5: '명사구 목적어 — whether 에 to부정사가 붙어 decide 의 목적어가 된다',
      },
      pairs: {
        answer: [
          { from: 'requires not only', to: '정동사는 requires', k: '동사 자리' },
          { from: 'how to choose from alternatives', to: '앞 덩어리 = 주어', k: '주어 자리' },
          { from: 'Learn', to: 'Learning — 동명사 주어', k: '고칠 형태', kind: '동사원형 → 동명사' },
        ],
        lures: {
          1: [{ from: 'may be evaluated', to: '조동사 + 원형 수동', k: '수동태', kind: '원형 가능', keep: 'be' }],
          3: [{ from: 'when to rely on', to: 'rely · have 병렬', k: '병렬', kind: '원형 병렬', keep: 'have' }],
          4: [{ from: 'gray areas that create', to: '주격 관계대명사', k: '관계사', kind: '선행사 있음', keep: 'that' }],
          5: [{ from: 'decide whether to ask', to: 'whether + to부정사', k: '목적어', kind: '명사구', keep: 'whether' }],
        },
      },
    },
    case_line: { cue: 'requires 가 이 문장의 정동사라, 그 앞 Learn 으로 시작한 덩어리는 주어 자리인데 동사원형으로 서 있다', evidence: [2], quotes: ['requires', 'Learn'] },
    open: open(
      ['「Learn 으로 시작하네, 명령문이구나.」 이랬죠?', '여러분, 어법은 밑줄 자리가 무슨 성분인지부터 정해요.', '뜻이 아니라 구조로 봐요.'],
      ['한 문장에 동사가 몇 개인지, 어느 게 진짜 동사인지 세요.', '진짜 동사가 정해지면 그 앞이 주어인지 아닌지 보여요.'],
    ),
    transform: transform(id, [
      ['sentence:2', ['문장 가운데쯤 이 동사가 있어요.', en('requires not only'), '진짜 동사예요.', '하나뿐이죠.', '그럼 앞은 뭐예요?']],
      ['sentence:2', [en('how to choose from alternatives'), '대안 중에 고르는 법을 배우는 일.', '이 덩어리가 주어예요.', '주어 자리에 동사원형?', '못 서요.', '배우는 일이라는 명사가 돼야 해요.']],
    ], ['그래서 Learning 으로 고쳐야 해요. 단수 동사 requires 와도 맞죠.', '틀린 곳은 동사원형으로 시작한 주어예요.']),
    pause: '이 문장의 진짜 동사가 든 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「be 가 원형으로 덩그러니 있네, 이상한데.」', '일 번 고른 친구들, 이랬죠. 원형 be 가 낯설었어요.'],
        ['바로 앞에 조동사 may 가 있어요.', '조동사 뒤엔 원형이 오고, 행동은 평가받는 쪽이라 be 에 과거분사가 붙어요.', '조동사 뒤 수동태 자리라 맞아요.'],
        ['may 뒤 원형 be 는 맞는 자리예요.', '조동사 뒤 수동태로 평가받는 쪽이에요.']),
      3: lure(3, 'sentence:3',
        ['「have 앞에 to 도 없고 주어도 없네.」', '삼 번 고른 친구들, 이랬죠. 홀로 선 have 가 걸렸어요.'],
        ['밑줄 앞에 when to rely on, 그리고 or 가 나와요.', 'or 가 rely 와 have 를 나란히 이어요.', '둘 다 when to 뒤 원형이라 병렬 구조로 맞아요.', '정책에 기대거나, 동료와 의논하거나. 뜻도 나란하죠.'],
        ['when to 뒤에 원형 둘이 나란히 서요.', '병렬 구조라 have 가 맞아요.']),
      4: lure(4, 'sentence:4',
        ['「that 이 접속사인지 관계사인지 헷갈리네.」', '사 번 고른 친구들, 이랬죠. that 이 두 얼굴이라 그래요.'],
        ['that 앞에 gray areas 가 있고, 뒤엔 주어 없이 create 가 와요.', '주어 빠진 절이니 주격 관계대명사예요.', '복수 선행사에 맞춰 create 도 복수형이에요.', '주격 관계대명사 자리라 맞아요.'],
        ['주어 빠진 절, 주격 관계대명사예요.', 'create 도 복수로 맞아요.']),
      5: lure(5, 'sentence:7',
        ['「whether 뒤에 주어 동사가 와야 하지 않나.」', '오 번 고른 친구들, 이랬죠. 절만 떠올렸어요.'],
        ['whether 는 to부정사와 붙어 명사구가 될 수 있어요.', '그 명사구가 decide 의 목적어 자리를 채워요.', '도움을 청할지 말지를 정한다는 뜻이죠.', '명사구 목적어라 맞아요.'],
        ['whether 와 to부정사, 명사구예요.', 'decide 의 목적어로 맞아요.']),
    },
  })
}

// ── #31 R-BLANK ───────────────────────────────────────────────
{
  const id = 'M2309#31'
  items[id] = item(id, {
    but: '근데 영역 얘기라고 남과의 경계를 떠올리면 틀려요.',
    note: {
      gate: {
        stack: '방마다 다른 기능 · 단칸집도 같은 내부 분화 · 요리 · 잠 · 도구 · 쓰레기 자리',
        frame: 'We keep ___',
        flips: false,
        answer: { piece: '기능별 정돈', through: '우리는 자리마다 기능을 나눈 정돈을 유지한다', agree: true },
        lures: {
          1: { piece: '이웃 관심', through: '우리는 가까운 이웃에 대한 관심을 유지한다', agree: false },
          3: { piece: '비상 비축', through: '우리는 비상 물자를 쌓아 둔다', agree: false },
          4: { piece: '경쟁자와 거리', through: '우리는 경쟁자와 거리를 둔다', agree: false },
          5: { piece: '하루 일과', through: '우리는 엄격한 하루 일과를 지킨다', agree: false },
        },
      },
      roles: ['claim', 'background', 'support', 'support', 'example', 'blank', 'support', 'example'],
      evidence: [3],
      support: [4, 7],
      lureSpots: { 1: [0], 3: [4], 4: [0], 5: [4] },
      lureHow: {
        1: '영역이라는 말에서 지문에 없는 이웃 관계를 끌어왔다',
        3: '원시 거처 목록에 없는 비상 비축을 넣었다',
        4: '영역 안을 나누는 일을 남과 경계를 긋는 일로 읽었다',
        5: '자리를 나누는 축을 시간을 나누는 하루 일과로 넓혔다',
      },
      pairs: {
        answer: [
          { from: 'separate functions to separate rooms', to: 'functional organization', k: '근거' },
          { from: 'the same internal specialization', to: 'neat', k: '뒷받침' },
          { from: 'We keep', to: '목록을 닫는 요약', k: '빈칸 틀', lid: 'We keep ___' },
        ],
        lures: {
          1: [{ from: 'partition them', to: 'close neighbors', k: '대상', kind: '지문 밖 관계', keep: 'territories' }],
          3: [{ from: 'this part is for cooking', to: 'emergency supplies', k: '목록', kind: '목록 밖 항목', keep: 'cave' }],
          4: [{ from: 'an internal arrangement', to: 'distance from rivals', k: '방향', kind: '안을 밖으로', keep: 'partition' }],
          5: [{ from: 'that part is for waste', to: 'daily routine', k: '축', kind: '자리를 시간으로', keep: 'keep' }],
        },
      },
    },
    case_line: { cue: '방마다 separate functions 를 주고 단칸집에서도 자리를 나누니, 빈칸은 기능별로 나눠 둔 정돈이다', evidence: [3], quotes: ['separate functions'] },
    open: open(
      ['「동물 영역 얘기네, 남이랑 거리 두는 거겠지.」 이랬죠?', '여러분, 빈칸은 지문에 이미 있는 말을 다시 부르는 자리예요.', '이 글은 동물 얘기 사이에 사람 집 얘기를 끼워요.'],
      ['빈칸 앞에 목록이 길게 나와요. 그 목록의 공통점을 한 마디로 줄여요.', '줄인 말을 넣어 읽어서 같은 뜻인지 봐요.'],
    ),
    transform: transform(id, [
      ['sentence:3', ['사람 집부터 봐요.', en('separate functions to separate rooms'), '방마다 할 일이 달라요.', '단칸집도 그래요.']],
      ['sentence:4', ['오두막, 흙집, 동굴까지.', '여긴 요리, 저긴 잠, 저긴 쓰레기.', '자리를 나눠요.', '기능별로요.']],
      ['sentence:7', ['빈칸 뒤 동물도 똑같아요.', en('a part for sleeping'), '먹는 곳, 자는 곳.']],
    ], ['그래서 빈칸은 깔끔하게 기능별로 나눈 정돈이에요.', '넣어 읽으면 방마다 할 일을 나눈 말과 같은 뜻이에요.']),
    pause: '사람이 방마다 할 일을 나눈다고 한 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:0',
        ['「영역이면 이웃이 있겠지.」', '일 번 고른 친구들, 이랬죠. 영역에서 이웃을 떠올렸어요.'],
        ['글 첫머리가 화제를 영역 안을 나누는 일로 못 박아요.', '이웃이라는 말은 어디에도 없어요.', `영역에서 이웃을 지어낸 ${T(id, 1)}이에요.`],
        ['화제는 영역 안 나누기예요.', `이웃을 끌어오면 ${T(id, 1)}이에요.`]),
      3: lure(3, 'sentence:4',
        ['「동굴, 흙집이면 비상식량 쌓아 뒀겠지.」', '삼 번 고른 친구들, 이랬죠. 원시 생활이 떠올랐어요.'],
        ['목록을 다시 세요. 요리, 잠, 도구와 베 짜기, 쓰레기.', '비축은 목록에 없어요.', '빈칸은 이 넷을 덮는 말이어야 해요.', `목록 밖 항목을 넣은 ${T(id, 3)} 선지예요.`],
        ['목록에 비축이 없어요.', `비축은 ${T(id, 3)} 선지예요.`]),
      4: lure(4, 'sentence:0',
        ['「partition 이면 경계 긋기, 경쟁자랑 거리네.」', '사 번 고른 친구들, 이랬죠. 나눈다를 밖으로 읽었어요.'],
        ['나누는 대상은 남이 아니라 자기 영역 안이에요.', '그 뒤 문장이 내부 배치, 내부 분화라고 풀어 줘요.', `안을 밖으로 읽은 ${T(id, 4)}이에요.`],
        ['나누는 건 영역 안의 기능이에요.', `경계로 읽으면 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:4',
        ['「기능이 나뉘면 하루 일과도 정해지겠지.」', '오 번 고른 친구들, 이랬죠. 한 걸음 더 나갔어요.'],
        ['지문이 나누는 축은 전부 자리예요. 이쪽, 저쪽, 방.', '시간을 나눈다는 말은 없어요.', '아침, 저녁 같은 때 낱말도 안 나와요.', `자리를 시간으로 키운 ${T(id, 5)}예요.`],
        ['나누는 축은 시간이 아니라 자리예요.', `일과로 넓히면 ${T(id, 5)}예요.`]),
    },
  })
}

// ── #32 R-BLANK ───────────────────────────────────────────────
{
  const id = 'M2309#32'
  items[id] = item(id, {
    but: '근데 스타가 나오는 건 But 앞쪽뿐이에요.',
    note: {
      gate: {
        stack: '개인 팬 서술 → But, more often → 같은 애착을 가진 다른 사람들과 어울림 → 공연장 군중 → 서로 간의 애착',
        frame: 'Much of the pleasure of fandom ___',
        flips: true,
        answer: { piece: '다른 팬과 이어짐', through: '팬덤의 즐거움은 다른 팬들과 이어지는 데서 온다', agree: true },
        lures: {
          1: { piece: '스타끼리 합작', through: '팬덤의 즐거움은 스타들의 협업으로 커진다', agree: false },
          2: { piece: '스타와 잦은 만남', through: '팬덤의 즐거움은 스타와 자주 만나는 데서 온다', agree: false },
          3: { piece: '함께 나이 듦', through: '팬덤의 즐거움은 아이돌과 함께 나이 들며 깊어진다', agree: false },
          5: { piece: '미디어 출연', through: '팬덤의 즐거움은 스타의 방송 출연으로 커진다', agree: false },
        },
      },
      roles: ['background', 'background', 'background', 'example', 'turn', 'blank', 'example', 'conclusion'],
      evidence: [4],
      support: [6, 7],
      lureSpots: { 1: [4], 2: [3], 3: [6], 5: [3, 7] },
      lureHow: {
        1: '팬덤이라는 소재에서 지문에 없는 스타끼리의 협업을 끌어왔다',
        2: '개인 팬 서술의 스타와의 연결을 즐거움의 상대로 옮겼다',
        3: '1800년대라는 시대 표지를 함께 나이 든다는 시간 경과로 읽었다',
        5: 'But 앞 구간의 스타라는 낱말을 빈칸으로 끌어와 방송 출연을 붙였다',
      },
      pairs: {
        answer: [
          { from: 'other people with shared attachments', to: 'other fans', k: '근거' },
          { from: 'socialize around the object', to: 'being connected', k: '관계' },
          { from: 'Much of the pleasure of fandom', to: 'But 뒤를 요약', k: '빈칸 틀', lid: 'pleasure of fandom ___' },
        ],
        lures: {
          1: [{ from: 'social contexts', to: 'collaborations between stars', k: '주체', kind: '지문 밖 주체', keep: 'fandom' }],
          2: [{ from: 'idealized connection with a star', to: 'personal contact with a star', k: '상대', kind: 'But 앞 구간', keep: 'star' }],
          3: [{ from: 'Bostonians of the 1800s', to: 'age together', k: '축', kind: '시대를 나이로', keep: 'deepens' }],
          5: [{ from: 'the object of their fandom', to: 'media appearances', k: '대상', kind: 'But 앞 낱말', keep: 'stars' }],
        },
      },
    },
    case_line: { cue: 'But, more often 뒤로 팬 경험을 같은 애착을 지닌 other people 과의 어울림에 두니, 빈칸은 팬끼리 이어지는 즐거움이다', evidence: [4], quotes: ['But, more often', 'other people'] },
    open: open(
      ['「팬덤이면 당연히 스타가 중심이지.」 이랬죠?', '여러분, 빈칸 바로 앞에 방향을 트는 말이 있으면 빈칸은 그 뒤쪽 편이에요.', '이 글은 혼자 좋아하는 팬 얘기로 시작해요.'],
      ['그 뒤에 어떤 말이 방향을 틀고, 튼 뒤에 무엇이 남는지 봐요.', '빈칸은 그 남은 쪽을 줄인 말이에요.'],
    ),
    transform: transform(id, [
      ['sentence:3', ['처음엔 개인 팬이에요. 스타와의 이상적인 연결, 추억, 수집.', '혼자 하는 거죠.']],
      ['sentence:4', [en('But, more often'), '방향이 틀어져요.', en('other people with shared attachments'), '같은 걸 좋아하는 사람들.', '그들과 어울려요.']],
      ['sentence:6', ['뒤 예시도 같아요. 공연장 군중 속에 있는 게 즐거움이었대요.', '사람들이요.']],
      ['sentence:7', [en('less the object of their fandom'), '대상보다 덜하대요.', '스타보다 서로래요.']],
    ], ['그래서 빈칸은 다른 팬들과 이어지는 데서 온다예요.', '넣어 읽으면 But 뒤 어울림과 같은 뜻이에요.']),
    pause: '방향을 튼 뒤 팬 경험이 어디에 놓인다고 한 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:4',
        ['「팬덤이면 스타들 합동 무대 같은 거?」', '일 번 고른 친구들, 이랬죠. 소재에서 바로 떠올렸어요.'],
        ['여덟 문장 어디에도 스타끼리 협업은 없어요.', 'But 뒤가 말하는 건 팬들 사이의 사회적 맥락이에요.', `소재에서 지어낸 ${T(id, 1)} 선지예요.`],
        ['스타끼리 협업은 지문에 없어요.', `합작은 ${T(id, 1)} 선지예요.`]),
      2: lure(2, 'sentence:3',
        ['「connection with a star, 스타랑 이어지는 거네.」', '이 번 고른 친구들, 이랬죠. 연결이라는 말에 끌렸어요.'],
        ['그 말은 But 앞, 혼자 좋아하는 팬 구간에 있어요.', 'But 이 무게를 다른 사람들 쪽으로 옮겼어요.', '빈칸은 그 But 뒤를 줄이는 자리예요.', `연결의 상대를 스타로 바꾼 ${T(id, 2)}이에요.`],
        ['즐거움의 상대는 스타가 아니라 다른 팬이에요.', `스타로 돌리면 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:6',
        ['「1800년대 보스턴? 세월이 흘러 같이 늙는 거네.」', '삼 번 고른 친구들, 이랬죠. 시대가 나이를 떠올리게 했어요.'],
        ['그 문장이 말하는 건 시대가 아니라 공연장 군중이에요.', '같이 있던 사람들이 즐거움이었대요.', `시대 표지를 나이로 읽은 ${T(id, 3)}이에요.`],
        ['그 예시는 군중 얘기예요.', `나이 듦으로 읽으면 ${T(id, 3)}이에요.`]),
      5: lure(5, 'sentence:7',
        ['「스타가 TV 나오면 팬들 신나잖아.」', '오 번 고른 친구들, 이랬죠. 상식과도 맞았어요.'],
        ['스타가 나오는 자리는 전부 But 앞이에요.', '끝 문장은 팬이 사랑하는 게 대상보다 서로라고 낮춰요.', '방송이라는 말도 지문에 없어요.', `But 앞 낱말을 끌어온 ${T(id, 5)}이에요.`],
        ['끝 문장이 스타 쪽을 낮춰요.', `방송 출연은 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #33 R-BLANK ───────────────────────────────────────────────
{
  const id = 'M2309#33'
  items[id] = item(id, {
    but: '근데 패션 글이라고 산업 얘기는 아니에요.',
    note: {
      gate: {
        stack: '옛날 — 손님이 주인 · 재단사는 무명 장인 → 19세기 말 — 예술가 디자이너가 칭송받음 → 남성 예술가와 같은 창작자',
        frame: 'Instead of the old rule that dressmaking is a craft, ___ was invented',
        flips: true,
        answer: { piece: '옷 짓기와 예술의 연결', through: '공예라는 옛 규칙 대신 옷 디자인과 예술의 연결이 새로 생겼다', agree: true },
        lures: {
          1: { piece: '패스트 패션 산업', through: '공예 대신 돈 되는 패스트 패션 산업이 생겼다', agree: false },
          2: { piece: '마케팅 존중', through: '공예 대신 마케팅 기술에 대한 존중이 생겼다', agree: false },
          3: { piece: '전통 보존 기관', through: '공예 대신 전통 디자인을 지키는 기관이 생겼다', agree: false },
          5: { piece: '값싼 생산 체계', through: '공예 대신 싼 옷을 만드는 체계가 생겼다', agree: false },
        },
      },
      roles: ['background', 'background', 'background', 'turn', 'claim', 'blank'],
      evidence: [4],
      support: [3, 5],
      lureSpots: { 1: [4], 2: [3], 3: [1], 5: [5] },
      lureHow: {
        1: '패션이라는 소재에서 지문에 없는 산업 · 수익을 끌어왔다',
        2: '무명 장인이 유명해진 흐름을 홍보의 성공으로 읽었다',
        3: '옛 시절 서술이 길다는 점을 들어 전에 없던 것이라는 조건을 거슬렀다',
        5: '공예의 반대항을 대량 생산으로 잡아 지위 이야기를 생산 이야기로 바꿨다',
      },
      pairs: {
        answer: [
          { from: 'the same sort of creator', to: 'connection between dress-design and art', k: '근거' },
          { from: 'had not been there before', to: 'modern', k: '조건' },
          { from: 'Instead of the old rule', to: '공예 → 새 연결', k: '빈칸 틀', lid: 'Instead of craft, ___' },
        ],
        lures: {
          1: [{ from: 'became celebrated', to: 'profitable industry', k: '대상', kind: '지문 밖 화제', keep: 'fashion' }],
          2: [{ from: 'his inspired attention', to: 'marketing skills', k: '원인', kind: '원인 바꿈', keep: 'respect' }],
          3: [{ from: 'had not been there before', to: 'preserving traditional designs', k: '조건', kind: '조건 뒤집힘', keep: 'designs' }],
          5: [{ from: 'creator', to: 'producing affordable clothing', k: '축', kind: '지위를 생산으로', keep: 'clothing' }],
        },
      },
    },
    case_line: { cue: '무명 장인이던 옷 짓는 이가 the same sort of creator 로 꽃피니, 빈칸은 옷 디자인과 예술의 새 연결이다', evidence: [4], quotes: ['the same sort of creator'] },
    open: open(
      ['「패션 얘기니까 유행이나 산업이겠지.」 이랬죠?', '여러분, 빈칸 문장에 Instead of 가 있으면 옛것과 새것이 맞서요.', '옛 규칙은 빈칸 문장 안에 이미 적혀 있어요.'],
      ['새것은 바로 앞 문장들이 이미 말해 줘요.', '거기에 전에 없던 것이라는 조건까지 맞는지 봐요.'],
    ),
    transform: transform(id, [
      ['sentence:1', ['옛날엔 손님이 주인이었어요.', '재단사는 무명 장인이었죠.', '그냥 공예예요.']],
      ['sentence:3', ['십구 세기 말, 판이 바뀌어요.', en('the artistic male couturier'), '예술가 디자이너예요.', '칭송받는 쪽이 바뀌었죠.']],
      ['sentence:4', [en('the same sort of creator'), '남성 예술가와 같은 창작자래요.', '옷이 예술이 된 거죠.']],
      ['sentence:5', ['빈칸 문장 끝엔 전에 없던 것이라는 조건이 있어요.', '새로운 거예요.']],
    ], ['그래서 빈칸은 옷 디자인과 예술 사이의 현대적 연결이에요.', '넣어 읽으면 같은 창작자라는 말과 같은 뜻이에요.']),
    pause: '옷 짓는 이가 어떤 사람으로 꽃폈다고 한 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:4',
        ['「패션이면 패스트 패션, 돈 되는 산업이지.」', '일 번 고른 친구들, 이랬죠. 소재가 산업을 불렀어요.'],
        ['생산량, 속도, 수익을 말하는 표현이 하나도 없어요.', '지문이 다루는 건 디자이너의 지위예요. 칭송받고, 창작자가 되고.', `소재에서 산업을 지어낸 ${T(id, 1)}이에요.`],
        ['산업 얘기는 지문에 없어요.', `패스트 패션은 지어낸 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:3',
        ['「무명이 유명해졌다, 홍보를 잘한 거네.」', '이 번 고른 친구들, 이랬죠. 성공을 마케팅으로 읽었어요.'],
        ['지위가 오른 까닭은 영감 어린 손길과 예술가를 향한 감탄이래요.', '판매나 홍보라는 말은 없어요.', `원인을 홍보로 바꾼 ${T(id, 2)}이에요.`],
        ['지위 상승의 원인은 홍보가 아니에요.', `마케팅으로 읽으면 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:1',
        ['「옛날 얘기가 길잖아, 전통이 화제네.」', '삼 번 고른 친구들, 이랬죠. 앞쪽 분량에 끌렸어요.'],
        ['빈칸 문장 끝을 봐요. 전에 없던 것이어야 해요.', '전통을 지키는 건 그 조건과 정면으로 부딪혀요.', '옛날에도 남자가 옷을 지었다고 이미 말했죠.', `조건을 뒤집은 ${T(id, 3)}이에요.`],
        ['빈칸은 전에 없던 새것이에요.', `전통 보존은 ${T(id, 3)}이에요.`]),
      5: lure(5, 'sentence:5',
        ['「공예의 반대면 공장식 대량 생산이지.」', '오 번 고른 친구들, 이랬죠. 반대말을 스스로 골랐어요.'],
        ['공예를 대신한 게 무엇인지 앞 문장이 이미 말했어요. 같은 창작자.', '값이나 생산 체계는 지문의 축이 아니에요.', `지위를 생산으로 바꿔 끼운 ${T(id, 5)}이에요.`],
        ['공예 대신 들어온 건 예술가 지위예요.', `생산 체계는 엉뚱한 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #34 R-BLANK ───────────────────────────────────────────────
{
  const id = 'M2309#34'
  items[id] = item(id, {
    but: '근데 심리학이 잘하는 걸 더 하라는 글이 아니에요.',
    note: {
      gate: {
        stack: '심리학 = 정원(패턴 · 규칙 · 질서) ↔ 문학 = 황야(제멋대로 · 길들지 않음) → 질서만 좇으면 아이의 상상적 사고를 놓친다',
        frame: 'The psychologist … may have to ___',
        flips: true,
        answer: { piece: '황야로 더 자주 들어가기', through: '심리학자는 아이를 알려면 길들지 않은 쪽으로 더 들어가야 한다', agree: true },
        lures: {
          2: { piece: '소중한 기억 회상', through: '심리학자는 아이들의 소중한 기억을 떠올리게 도와야 한다', agree: false },
          3: { piece: '부모 역할 이해', through: '심리학자는 부모 노릇의 어려움을 이해해야 한다', agree: false },
          4: { piece: '아동 소설 특징 무시', through: '심리학자는 아동 소설의 특징을 무시해야 한다', agree: false },
          5: { piece: '발달 경로 표준화', through: '심리학자는 아이 발달 경로를 표준화해야 한다', agree: false },
        },
      },
      roles: ['claim', 'support', 'support', 'turn', 'problem', 'support', 'blank'],
      evidence: [0],
      support: [4, 5],
      lureSpots: { 2: [0, 3], 3: [5], 4: [5], 5: [1, 4] },
      lureHow: {
        2: '기억이라는 처음 화제를 남겨 아이의 사고로 옮겨 간 화제를 놓쳤다',
        3: '아이가 나오니 지문에 없는 양육을 끌어왔다',
        4: '질서 밖 사고를 뜻하던 문학을 아동 소설 장르로 읽었다',
        5: '결함으로 지목된 질서 만들기를 더 밀라는 처방으로 뒤집었다',
      },
      pairs: {
        answer: [
          { from: 'literature is a wilderness', to: 'into the wilderness', k: '근거' },
          { from: 'too bent on identifying', to: 'a little more often', k: '처방 방향' },
          { from: 'may have to', to: '심리학자에게 내리는 처방', k: '빈칸 틀', lid: 'may have to ___' },
        ],
        lures: {
          2: [{ from: 'autobiographical memory', to: 'recall precious memories', k: '화제', kind: '옮겨 간 화제 놓침', keep: 'memory' }],
          3: [{ from: 'young children’s minds', to: 'parental duty', k: '대상', kind: '지문 밖 대상', keep: 'children' }],
          4: [{ from: 'literary scholar', to: 'children’s fiction', k: '대상', kind: '뜻 옮김', keep: 'literature' }],
          5: [{ from: 'we may miss', to: 'standardize the paths', k: '방향', kind: '방향 뒤집힘', keep: 'psychological' }],
        },
      },
    },
    case_line: { cue: '심리학은 정원, 문학은 wilderness 라는 비유에서 질서만 좇는 심리학자에게 길들지 않은 쪽으로 가라는 처방이 나온다', evidence: [0], quotes: ['wilderness'] },
    open: open(
      ['「심리학자에게 하는 말이니, 패턴을 더 잘 찾으라는 거겠지.」 이랬죠?', '여러분, 첫머리 비유가 두 편에 이름을 붙이면 빈칸은 그중 한 편을 가리켜요.', '이 글은 두 학문을 두 장소에 빗대요.'],
      ['어느 편이 결함으로 지목되는지 먼저 봐요.', '처방은 그 반대편이에요.'],
    ),
    transform: transform(id, [
      ['sentence:0', ['비유부터 봐요.', en('Psychology is a garden'), '심리학은 정원.', '문학은 황야.']],
      ['sentence:1', ['정원은 패턴, 규칙, 질서.', '황야는 제멋대로예요.', '길들지 않았죠.']],
      ['sentence:4', ['그런데 질서만 좇으면', en('we may miss'), '놓친대요.', '아이의 상상적 사고를요.']],
    ], ['그래서 처방은 황야 쪽으로 조금 더 자주 가 보라예요.', '넣어 읽으면 비유의 반대편과 같은 뜻이에요.']),
    pause: '두 학문을 두 장소에 빗댄 문장을 짚어 보세요',
    lures: {
      2: lure(2, 'sentence:3',
        ['「기억 얘기로 시작했잖아, 기억 떠올리기네.」', '이 번 고른 친구들, 이랬죠. 처음 화제가 남았어요.'],
        ['기억에 대한 말을 아이들의 마음으로 넓힌다고 화제를 옮겨요.', '빈칸 문장의 목적도 아이가 어떻게 생각하는가예요.', `옮겨 간 화제를 놓친 ${T(id, 2)}이에요.`],
        ['화제는 기억에서 아이의 사고로 옮겨 가요.', `기억 회상은 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:5',
        ['「어린아이가 나오면 부모 얘기 나오겠지.」', '삼 번 고른 친구들, 이랬죠. 흔한 연결이에요.'],
        ['일곱 문장 어디에도 부모나 양육은 없어요.', '맞서는 두 편은 심리학자와 작가예요.', '양육은 이 대비 어디에도 끼지 않아요.', `흔한 연결로 메운 ${T(id, 3)}이에요.`],
        ['부모 얘기는 지문에 없어요.', `양육을 붙이면 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:5',
        ['「문학이 두 번 나오네, 아동 문학이다.」', '사 번 고른 친구들, 이랬죠. 낱말을 장르로 읽었어요.'],
        ['여기서 문학은 질서에 얽매이지 않는 사고방식을 가리켜요.', '아이를 위한 소설 장르는 나오지 않아요.', '빈칸은 심리학자가 할 일을 말하는 자리고요.', `낱말을 장르로 바꾼 ${T(id, 4)} 선지예요.`],
        ['문학은 장르가 아니라 사고방식이에요.', `아동 소설은 ${T(id, 4)} 선지예요.`]),
      5: lure(5, 'sentence:4',
        ['「심리학은 패턴 학문, 그걸 더 하라는 거지.」', '오 번 고른 친구들, 이랬죠. 정원 쪽이 자연스러웠어요.'],
        ['바로 그 습관을 필자는 너무 매달린다고 불러요.', '그러면 놓친다고 경고까지 하죠.', '결함으로 찍힌 쪽을 더 하라는 처방은 맞지 않아요.', `결함을 더 밀라는 ${T(id, 5)}이에요.`],
        ['질서 좇기는 결함으로 지목됐어요.', `표준화는 거꾸로 간 ${T(id, 5)}이에요.`]),
    },
  })
}

module.exports = items
