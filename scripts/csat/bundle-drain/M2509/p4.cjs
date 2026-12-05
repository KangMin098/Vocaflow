// scripts/csat/bundle-drain/M2509/p4.cjs — M2509 #38~#45
const { en, lure, open, tf } = require('./h.cjs')
const I = {}

// ── #38 R-INSERT ────────────────────────────────────────────────
I['M2509#38'] = {
  note: {
    roles: ['given', 'claim', 'claim', 'example', 'example', 'example', 'condition', 'result'],
    evidence: [6],
    support: [7],
    frame: '요건 문장 → If not → 실패 결과',
    lureSpots: { 1: [2, 3], 2: [3, 4], 3: [4, 5], 4: [5, 6] },
    lureHow: {
      1: '부정 조건 Without 뒤라 If not 이 붙을 듯하지만, the robot 과 the blocks 가 아직 나오지 않은 자리다',
      2: '로봇과 블록이 막 나와 자연스러워 보이지만, If not 이 부정할 요건이 아직 없다',
      3: '요건을 말한 문장 뒤라 그럴듯하지만, 다음 문장이 장비를 갖추는 가정으로 넘어가 귀결이 끊긴다',
      4: '눈과 팔을 단 가정 뒤라 그럴듯하지만, 성공 요건이 아직 나오지 않아 조건과 귀결이 갈린다',
    },
    pairs: {
      answer: [
        { from: 'To be successful', to: 'If not 이 부정할 요건', k: '앞 고리', hook: 'If not', link: 'built-in system' },
        { from: 'circular, self-centered acts', to: 'chase itself 를 풀어 씀', k: '뒤 고리', hook: 'chase itself', link: 'Your robot would' },
      ],
      lures: {
        1: [{ from: '로봇 · 블록 첫 등장 전', to: '아직 나오지 않은 대상', k: '앞 고리', kind: '첫 등장 앞섬', keep: 'Without such an ability' }],
        2: [{ from: 'If not', to: '부정할 요건 없음', k: '앞 고리', kind: '연결사 방향', keep: 'blocks' }],
        3: [{ from: 'be able to discriminate', to: '귀결이 장비 가정으로 끊김', k: '뒤 고리', kind: '조건 · 귀결 끊김', keep: 'discriminate' }],
        4: [{ from: 'an artificial arm', to: '요건보다 앞선 자리', k: '앞 고리', kind: '조건 · 귀결 끊김', keep: 'arm' }],
      },
    },
  },
  case_line: {
    cue: 'To be successful 로 자기 팔과 블록을 가리는 장치를 요건으로 세운 뒤라야 If not 이 그 요건을 부정할 수 있다',
    evidence: [6, 0],
    quotes: ['To be successful', 'If not'],
  },
  lecture: {
    open: open(
      ['여러분, 문장 넣기에서 If not 이 보이면 아무 부정 문장 뒤에나 붙이죠?', 'If not 은 바로 앞에 갖춰야 할 조건이 있어야 써요.', '블록을 쌓는 로봇을 만든다고 상상해 보는 글이에요.'],
      ['주어진 문장에는 정관사 the robot, the blocks 도 있어요. 둘 다 앞에 나와 있어야 해요.', '앞 고리와 뒤 고리, 둘이 다 걸리는 틈 하나를 찾아요.'],
    ),
    transform: tf(
      [6, [en('To be successful'), '성공하려면 블록을 보는 것과 자기 팔을 보는 것을 가리는 장치가 있어야 한대요.', '요건이 여기서 처음 또렷해져요. 그럼 다음은? // 그 장치가 없으면.']],
      [7, ['로봇은 빙빙 도는 자기중심적 행동을 해서 목표에서 멀어진대요.', '이건 주어진 문장의 자기 자신을 끝없이 쫓는다를 넓혀 말한 거예요.']],
      [null, ['앞에는 장치라는 요건, 사이에 그게 없으면 자기를 쫓는다, 뒤에는 그 결과의 풀이.', '두 고리가 다 걸리는 곳은 마지막 틈 하나예요.']],
    ),
    lures: {
      1: lure(1, 2, ['「Without 이 부정 조건이니 If not 이 바로 붙겠다.」', '일 번 고른 친구들, 부정끼리 붙였어요.', '그런데 이 자리 앞에는 로봇도 블록도 아직 안 나왔어요.'], ['the robot, the blocks 가 처음 나오기 전에 정관사로 받을 수는 없어요.', '처음 나올 말보다 받는 말을 앞세운 첫 등장 위반이에요.', '정관사가 보이면 그 명사가 처음 나오는 문장을 먼저 찾아요.'], ['로봇과 블록이 아직 안 나온 자리예요.', '첫 등장 위반이에요.']),
      2: lure(2, 4, ['「로봇과 블록이 막 나왔으니 여기 넣으면 되겠다.」', '이 번 고른 친구들, 정관사 조건은 채웠어요.', '그런데 If not 은 앞의 무엇을 부정해요?'], ['이 자리 앞은 블록을 찾아 쌓는 로봇을 만들자는 상상뿐이에요. 부정할 요건이 없어요.', '앞 내용과 맞지 않는 방향으로 연결사를 붙인 연결사 방향 충돌이에요.', 'If not 앞에는 해야 한다, 할 수 있어야 한다가 있어야 해요.'], ['If not 이 부정할 요건이 아직 없어요.', '상상 장면 뒤 연결사 방향 충돌이에요.']),
      3: lure(3, 4, ['「가려낼 수 있어야 한다, 요건이 있네. 여기다.」', '삼 번 고른 친구들, 앞 고리는 걸었어요.', '그런데 뒤 문장을 봐요. 눈과 팔을 달아 준다고 가정해 보래요.'], ['자기를 쫓는다는 귀결 뒤에 갑자기 장비 이야기가 오면 끊겨요.', '조건과 그 귀결을 갈라놓은 조건-귀결 절단이에요.', '뒤 고리도 꼭 확인해요. 주어진 문장의 결과를 받는 말이 와야 해요.'], ['뒤 문장이 장비 가정으로 넘어가요.', '조건-귀결 절단이에요.']),
      4: lure(4, 5, ['「눈과 팔을 달았다, 팔이 자기를 쫓는 거 아냐?」', '사 번 고른 친구들, 팔이 나오자 붙였어요.', '그런데 그 뒤 문장이 성공하려면 가리는 장치가 있어야 한다는 요건이에요.'], ['요건이 나오기도 전에 If not 으로 그걸 부정하면 앞뒤가 뒤집혀요.', '조건보다 귀결을 먼저 둔 조건-귀결 절단이에요.', '요건 문장 뒤, 결과 문장 앞. 이 순서를 지켜요.'], ['요건이 그 뒤에야 나와요.', '조건보다 귀결이 앞선 조건-귀결 절단이에요.']),
    },
  },
}

// ── #39 R-INSERT ────────────────────────────────────────────────
I['M2509#39'] = {
  note: {
    roles: ['given', 'claim', 'support', 'support', 'claim', 'example', 'example'],
    evidence: [5],
    support: [4],
    frame: '예측이 필요하다 → Unfortunately 예측 불가 → this 를 예시',
    lureSpots: { 1: [1, 2], 2: [2, 3], 3: [3, 4], 5: [5, 6] },
    lureHow: {
      1: 'future 라는 낱말이 겹쳐 보이지만, 예측이 필요하다는 말이 나오기도 전에 반전을 넣었다',
      2: '관리 실무 설명과 자신감 이야기가 한 덩어리인데 그 사이를 끊었다',
      3: '짧은 문장 뒤라 끊기는 자리처럼 보이지만, This traditional approach 가 앞 덩어리를 요약해 받아야 한다',
      5: '불확실성이라는 말이 이어져 보이지만, 예시 뒤에 일반 진술을 넣어 차례를 뒤집었다',
    },
    pairs: {
      answer: [
        { from: 'a high degree of predictive ability', to: 'Unfortunately 가 뒤집을 요구', k: '앞 고리', hook: 'Unfortunately', link: 'predictive ability' },
        { from: 'To illustrate this', to: 'this = 예측 불가', k: '뒤 고리', hook: 'unpredictable', link: 'this' },
      ],
      lures: {
        1: [{ from: 'what future ecosystems would be', to: '반전이 너무 이름', k: '앞 고리', kind: '주제어 먼저 들임', keep: 'future' }],
        2: [{ from: 'Managers need confidence', to: '한 덩어리 사이', k: '앞 고리', kind: '덩어리 끊음', keep: 'management actions' }],
        3: [{ from: 'This traditional', to: '요약 지시어가 받을 말 끊김', k: '뒤 고리', kind: '요약 지시어 끊음', keep: 'confidence' }],
        5: [{ from: 'Comparable uncertainties', to: '예시 뒤 일반 진술', k: '뒤 고리', kind: '예시 · 일반화 순서', keep: 'uncertainties' }],
      },
    },
  },
  case_line: {
    cue: 'predictive ability 가 필요하다는 말을 Unfortunately 가 꺾고, To illustrate this 가 그걸 받는다',
    evidence: [4, 0, 5],
    quotes: ['predictive ability', 'Unfortunately', 'To illustrate this'],
  },
  lecture: {
    open: open(
      ['여러분, Unfortunately 로 시작하는 문장은 기대를 꺾는 말이에요.', '그럼 바로 앞에는? // 꺾일 기대가 있어야 해요.', '보호 구역 관리자가 생태계에 손을 댈지 말지 정하는 이야기예요.'],
      ['주어진 문장 뒤에는 그 말을 받는 지시어가 와야 해요.', '앞 고리와 뒤 고리, 두 개를 다 거는 틈을 찾아요.'],
    ),
    transform: tf(
      [4, ['관리자는 개입 결과에 자신이 있어야 하고, 이 전통적 방식은 높은 예측 능력을 요구한대요.', en('a high degree of predictive ability'), '알맞은 공간과 시간 규모로, 대개 좁은 곳 가까운 앞날을 내다봐야 하고요.']],
      [5, ['그런데 주어진 문장은 Unfortunately, 그 규모에서 미래는 전례도 없고 예측도 안 된대요.', en('To illustrate this'), '그 예측 불가를 이것으로 받아, 기후 변화 예측의 불확실성을 예로 들어요.']],
      [null, ['앞에는 예측해야 한다, 사이에 그런데 예측이 안 된다, 뒤에는 그 예시.', '두 고리가 다 걸리는 틈이 여기 하나예요.']],
    ),
    lures: {
      1: lure(1, 1, ['「future 가 앞 문장에도 있으니 이어지겠다.」', '일 번 고른 친구들, 낱말이 겹쳐 붙였어요.', '그런데 아직 예측이 왜 필요한지 다 말하지도 않았어요.'], ['꺾을 기대가 쌓이기 전에 예측 불가라는 핵심을 먼저 던진 셈이에요.', '주제어를 너무 일찍 넣은 주제어 조기 투입이에요.', '반전 문장은 기대가 다 쌓인 뒤에 와요.'], ['예측이 필요하다는 말이 아직 덜 나왔어요.', '주제어 조기 투입이에요.']),
      2: lure(2, 2, ['「목표 상태를 정한다, 여기서 반전하면 되겠다.」', '이 번 고른 친구들, 이랬죠. 그럴듯한 틈이에요.', '그런데 앞뒤가 한 덩어리예요. 목표를 향해 관리하고, 그 결과에 자신이 있어야 한다.'], ['그 사이를 갈라 반전을 넣으면 논증이 끊겨요.', '한 덩어리를 쪼갠 논증 블록 절단이에요.', '틈 앞뒤 문장이 같은 이야기를 이어 가면 그 틈은 건너뛰어요.'], ['앞뒤가 한 덩어리로 이어져요.', '논증 블록 절단이에요.']),
      3: lure(3, 3, ['「자신감이 필요하다, 짧게 끝나니까 여기서 끊자.」', '삼 번 고른 친구들, 짧은 문장 뒤를 골랐어요.', '그런데 그 뒤 문장이 This traditional approach 예요.'], ['이 전통적 방식이 바로 앞의 관리 방식을 요약해 받아요. 사이에 끼우면 받을 말이 멀어져요.', '요약하는 지시어와 그 대상을 갈라놓은 요약 지시어 절단이에요.', 'This 로 시작하는 문장 앞 틈은 대개 비워 둬요.'], ['This traditional approach 가 앞을 받아요.', '요약 지시어 절단이에요.']),
      5: lure(5, 5, ['「불확실성이 이어지니 마지막에 넣으면 되겠다.」', '오 번 고른 친구들, uncertainties 와 unpredictable 을 이었어요.', '그런데 앞 문장이 이미 기후 변화라는 예시예요.'], ['예시가 다 나온 뒤에 예측 불가라는 일반 진술을 넣으면 차례가 뒤집혀요.', '일반 말이 먼저, 예시가 나중인데 그걸 거꾸로 한 예시-일반화 순서 역전이에요.', 'To illustrate 는 앞의 일반 진술을 요구해요.'], ['예시 뒤에 일반 진술이 올 수 없어요.', '예시-일반화 순서 역전이에요.']),
    },
  },
}

// ── #40 R-SUMMARY ───────────────────────────────────────────────
I['M2509#40'] = {
  note: {
    typeScene: {
      kind: 'blank2',
      slots: [
        { label: '(A)', cond: '울음 하나가 메시지 하나를 나타낸다', keep: [1, 2, 4] },
        { label: '(B)', cond: '서른에서 마흔 개, 개수가 정해진 소리', keep: [1, 3] },
      ],
      pairs: [
        { n: 1, a: 'represents', b: 'finite' },
        { n: 2, a: 'symbolizes', b: 'universal' },
        { n: 3, a: 'distorts', b: 'fixed' },
        { n: 4, a: 'expresses', b: 'novel' },
        { n: 5, a: 'records', b: 'complex' },
      ],
    },
    roles: ['background', 'claim', 'support', 'support', 'support', 'claim', 'support', 'support', 'support', 'summary'],
    evidence: [5],
    support: [1, 6],
    frame: '동물: 소리 하나 = 메시지 하나 / 사람: 정해진 소리 → 무한한 메시지',
    lureSpots: { 2: [7], 3: [5], 4: [1], 5: [8] },
    lureHow: {
      2: '(A)는 맞아 보이게 두고, (B)에 지문이 다루지 않는 보편성을 넣었다',
      3: '(B)는 정해진 개수와 겹쳐 보이지만, (A)에 메시지를 비튼다는 뜻을 넣었다',
      4: '(A)는 맞아 보이게 두고, 메시지에 붙는 새로움을 소리 쪽으로 옮겼다',
      5: '적은 수의 소리를 복잡한 소리로 바꿔 제한된 수와 반대로 갔다',
    },
    pairs: {
      answer: [
        { from: 'one call for one message', to: '(A) represents', k: '(A)' },
        { from: 'a restricted number of sounds', to: '(B) finite', k: '(B)' },
      ],
      lures: {
        2: [{ from: 'thirty or forty', to: 'universal', k: '(B)', kind: '근거 없는 성질', keep: 'symbolizes' }],
        3: [{ from: 'one call for one message', to: 'distorts', k: '(A)', kind: '뜻 바꿈', keep: 'fixed' }],
        4: [{ from: 'an unlimited number of messages', to: 'novel sounds', k: '(B)', kind: '성질 옮김', keep: 'expresses' }],
        5: [{ from: 'a restricted number of sounds', to: 'complex', k: '(B)', kind: '방향 뒤집힘', keep: 'set of sounds' }],
      },
    },
  },
  case_line: {
    cue: '동물은 one call for one message 이고, 사람은 restricted number of sounds 로 끝없는 말을 만든다',
    evidence: [1, 5],
    quotes: ['one call for one message', 'restricted number of sounds'],
  },
  lecture: {
    open: open(
      ['여러분, 요약문 두 칸은 하나만 맞으면 고르고 싶죠?', '두 칸 다 지문 말과 방향이 맞아야 해요.', '사람 말과 동물 울음이 어떻게 다른지 다룬 글이에요.'],
      ['(A)는 동물 울음 하나와 메시지 하나의 관계, (B)는 사람이 쓰는 소리의 개수예요.', '칸마다 지문에서 같은 뜻의 말을 찾아 맞대요.'],
    ),
    transform: tf(
      [1, [en('one call for one message'), '동물은 울음 하나로 메시지 하나를 나타낸대요.', '그래서 메시지 수가 아주 좁고, 새 메시지엔 새 소리가 있어야 하죠.', '(A)는 울음이 메시지를 나타낸다, 대응하는 관계예요.']],
      [5, [en('a restricted number of sounds'), '사람 말은 제한된 수의 소리를 엮어 무한한 메시지를 만든대요.', '보통 언어엔 서른에서 마흔 개의 소리가 있고요.']],
      [6, ['(B)는 그 소리의 개수, 정해져 끝이 있는 수예요.', '나타낸다와 유한한, 두 칸이 다 맞는 쌍이 답이에요.']],
    ),
    lures: {
      2: lure(2, 7, ['「symbolizes, 상징한다. (A)는 되겠는데.」', '이 번 고른 친구들, (A)만 보고 골랐어요.', '(B)는 universal, 어디서나 같은 소리라는 뜻이에요.'], ['지문은 소리 개수가 정해졌다고 할 뿐, 보편적인지는 말하지 않아요. 언어마다 같다는 말도 없고요.', '(B)에 글이 다루지 않는 성질을 넣은 무관 선지예요.'], ['보편성은 지문에 없어요.', '(B)가 무관이에요.']),
      3: lure(3, 5, ['「fixed, 정해진. 제한된 수와 비슷하네.」', '삼 번 고른 친구들, (B)에 끌렸어요.', '그런데 (A)는 distorts, 비튼다예요.'], ['울음 하나가 메시지 하나를 비튼다? 지문은 하나씩 대응한다고 했어요. 비튼다는 말은 없어요.', '그럴듯한 낱말 하나에 다른 뜻을 끼운 어휘 함정이에요.'], ['(A) 비튼다가 지문과 어긋나요.', '어휘 함정이에요.']),
      4: lure(4, 1, ['「expresses, 표현한다. novel, 새로운 메시지가 무한하니까.」', '사 번 고른 친구들, 이랬죠. (A)는 그럴듯해요.', '그런데 새로운 건 무엇이에요? 메시지예요.'], ['(B) 칸은 소리 쪽이에요. 소리는 새롭지 않고 수가 정해져 있어요.', '메시지의 성질을 소리로 옮긴 주체 역전이에요.'], ['새로운 건 소리가 아니라 메시지예요.', '주체 역전이에요.']),
      5: lure(5, 8, ['「사람 말이 훨씬 뛰어나다니, 소리가 복잡하겠지.」', '오 번 고른 친구들, 우월하다는 인상에 끌렸어요.', '지문은 소리 수가 제한돼 있다고 해요. 서른에서 마흔 개.'], ['복잡한 소리 세트는 그 제한과 반대 방향이에요. (A) records 도 맞지 않고요.', '제한을 뒤집은 반대 진술이에요.'], ['소리 수는 제한돼 있어요.', '복잡하다는 건 반대 진술이에요.']),
    },
  },
}

// ── #41 X-TITLE ─────────────────────────────────────────────────
I['M2509#41'] = {
  note: {
    roles: ['background', 'support', 'contrast', 'claim', 'support', 'claim', 'support', 'conclusion'],
    evidence: [3],
    support: [5, 7],
    lureSpots: { 2: [4], 3: [4], 4: [3], 5: [0] },
    lureHow: {
      2: '바닷가 파도 비유에서 자연을 끌어와 지문에 없는 영감 이야기를 만들었다',
      3: 'sound of waves 를 자연의 소리로 읽어 비유를 소재로 바꿨다',
      4: '시인이 일상어를 다루는 방향을 일상어가 시를 인용하는 방향으로 돌렸다',
      5: '구술시가 나오는 글머리 한 줄을 글 전체 화제로 키웠다',
    },
    pairs: {
      answer: [
        { from: 'find new possibilities', to: 'Make It New', k: '핵심' },
        { from: 'the same raw materials', to: 'Everyday Language', k: '대상' },
        { from: 'listen to language once again', to: 'Refreshes', k: '효과' },
      ],
      lures: {
        2: [{ from: 'people living at the seashore', to: 'Inspiration from Nature', k: '대상', kind: '근거 없는 화제', keep: 'poets' }],
        3: [{ from: 'the sound of waves', to: 'Natural Sounds', k: '대상', kind: '비유를 소재로', keep: 'sound' }],
        4: [{ from: 'manipulates the same raw materials', to: 'Cite Poetic Expressions', k: '주체', kind: '방향 뒤집힘', keep: 'everyday speech' }],
        5: [{ from: 'the oral poetry', to: 'Return of Oral Poetry', k: '범위', kind: '한 조각 키움', keep: 'oral poetry' }],
      },
    },
  },
  case_line: {
    cue: '시인은 the same raw materials 를 쓰되 새 가능성을 찾으니, 시는 익숙한 말을 새로 들리게 한다',
    evidence: [3],
    quotes: ['the same raw materials'],
  },
  lecture: {
    open: open(
      ['여러분, 시는 일상 말과 다르다, 다들 그렇게 느끼죠?', '글은 그 느낌을 인정하는 데서 출발해요. 그런데 곧 But 이 와요.', '필자가 거듭 돌아오는 말이 무엇인지 찾아요.'],
      ['시인이 쓰는 재료가 무엇이고, 그 재료로 무엇을 하는지 봐요.', '비유 제목이 있으면 풀어서 그 생각과 맞대요.'],
    ),
    transform: tf(
      [3, ['시를 아예 다른 종류의 말로 보는 사람은 시인의 진짜 솜씨를 못 듣는대요.', en('the same raw materials'), '시인은 일상 말과 같은 재료를 솜씨 있게 다뤄, 이미 있는 자원에서 새 가능성을 찾는대요.']],
      [5, ['시의 한 가지 일은 세상을 새로운 눈으로 그려, 우리가 말을 다시 듣게 하는 거래요.', en('listen to language once again')]],
      [7, ['그렇다고 너무 멀리 가지는 않아요. 시인은 여전히 말을 전하는 사람이래요.', '새롭게 하라, 시가 일상 말을 되살린다. 이 제목이 거듭 돌아오는 말을 줄였어요.']],
    ),
    lures: {
      2: lure(2, 4, ['「바닷가, 파도, 자연이 나오네. 시인과 자연.」', '이 번 고른 친구들, 흔한 짝을 떠올렸어요.', '바닷가는 익숙해서 못 듣게 된다는 비유로 나왔을 뿐이에요.'], ['시인이 자연에서 영감을 찾느냐는 말은 지문 어디에도 없어요.', '글이 다루지 않는 화제를 물은 무관 선지예요.'], ['자연 영감은 지문에 없어요.', '무관 선지예요.']),
      3: lure(3, 4, ['「sound of waves, 자연의 소리가 시에 영향을 준다?」', '삼 번 고른 친구들, 소리라는 낱말을 그대로 따라갔어요.', '파도 소리는 비유예요. 너무 익숙하면 안 들린다는 걸 보여 주려고요.'], ['자연의 소리가 시 표현에 영향을 준다는 이야기가 아니에요.', '비유 낱말을 소재로 바꿔 읽은 어휘 함정이에요.'], ['파도 소리는 비유예요.', '소재로 읽은 어휘 함정이에요.']),
      4: lure(4, 3, ['「일상 말과 같은 재료, 일상에서 시를 인용하는 법?」', '사 번 고른 친구들, 같은 낱말이 겹쳐 끌렸어요.', '그런데 누가 누구를 다뤄요? 시인이 일상 말을 재료로 써요.'], ['일상 말이 시를 가져다 쓰는 게 아니에요.', '다루는 쪽과 다뤄지는 쪽을 바꾼 주체 역전이에요.'], ['일상 말은 시인이 다루는 재료예요.', '방향을 바꾼 주체 역전이에요.']),
      5: lure(5, 0, ['「구술시가 나왔잖아, 그게 돌아온다는 거겠지.」', '오 번 고른 친구들, 글머리 한 줄에서 멈췄어요.', '구술시는 글로 쓴 시와 나란히 예로 든 거예요.'], ['구술시가 다시 살아난다는 말은 없어요.', '한 줄 조각을 제목으로 키운 부분 사실이에요.'], ['구술시는 글머리 예일 뿐이에요.', '조각을 키운 부분 사실이에요.']),
    },
  },
}

// ── #42 X-VOCAB ─────────────────────────────────────────────────
I['M2509#42'] = {
  note: {
    typeScene: {
      kind: 'vocab',
      clues: ['so accustomed to the sound', 'no longer hear it'],
      need: '쏟아지는 말에 무뎌졌다',
      word: 'sensitive',
      says: '예민해졌다',
      swap: 'insensitive',
    },
    roles: ['background', 'support', 'contrast', 'claim', 'point', 'claim', 'support', 'conclusion'],
    evidence: [4],
    support: [5],
    frame: '파도 소리 비유 — 익숙해서 더는 듣지 못한다',
    lureSpots: { 1: [1], 2: [2], 4: [5], 5: [6] },
    lureHow: {
      1: 'strange 가 깎아내리는 말처럼 들려 부정으로 뒤집고 싶게 했다',
      2: '다음 문장의 Rather 를 이 낱말에 걸어 different 가 뒤집힌 것처럼 보이게 했다',
      4: '같은 문장의 strange 와 fresh 가 부딪히는 것처럼 보이게 했다',
      5: '부정이 겹친 구조라 follow 의 방향이 흐릿해 보이게 했다',
    },
    pairs: {
      answer: [
        { from: 'no longer hear it', to: '들리지 않음 → 무뎌짐', k: '근거' },
        { from: 'In much the same way', to: '직유 — 앞뒤 상태가 같아야', k: '틀' },
      ],
      lures: {
        1: [{ from: 'actually expect to find', to: '기대하는 특징', k: '부호', kind: '극성 오판', keep: 'strange' }],
        2: [{ from: 'are deaf to', to: '그렇게 보는 사람이 틀렸다', k: '역접 대상', kind: '역접 오귀속', keep: 'different' }],
        4: [{ from: 'to make it strange', to: '낯설게 = 새롭게', k: '같은 뜻', kind: '반복 낱말 유인', keep: 'fresh' }],
        5: [{ from: 'never departs so far', to: '따라올 수 있게', k: '구조', kind: '국소 어색함', keep: 'follow' }],
      },
    },
  },
  case_line: {
    cue: '바닷가 사람들이 파도에 익숙해 no longer hear it 하듯, 우리도 쏟아지는 말에 둔해져야 직유가 맞는다',
    evidence: [4],
    quotes: ['no longer hear it'],
  },
  lecture: {
    open: open(
      ['여러분, 어휘 문제에서 낱말 하나를 떼어 보면 다 말이 돼요.', '그럼 무엇으로 판정할까요? // 그 낱말을 둘러싼 틀로요.', '시와 일상 말의 관계를 다룬 글이에요.'],
      ['In much the same way 처럼 견주는 틀이면 앞뒤 상태가 같아야 해요.', '밑줄을 반대말로 바꿔 넣어 보고, 틀과 맞는 쪽을 골라요.'],
    ),
    transform: tf(
      [4, [en('In much the same way'), '바닷가 사람들은 파도 소리에 너무 익숙해서 더는 못 듣는대요.', en('no longer hear it'), '그것과 똑같이, 우리도 매일 고막을 때리는 수백만 낱말에 어떻게 됐다는 걸까요?']],
      [4, ['익숙해서 안 들린다와 같아야 하니, 무뎌졌다가 맞아요.', '그런데 밑줄은 예민해졌다, sensitive 예요. 방향이 반대죠.']],
      [5, ['바로 뒤에서 시가 세상을 새롭게 그려 말을 다시 듣게 한대요.', '다시 듣게 하려면 지금은 무뎌져 있어야 하죠. 반대말을 넣으니 흐름이 맞아요.']],
    ),
    lures: {
      1: lure(1, 1, ['「strange, 이상한. 시를 깎아내리는 말 아닌가?」', '일 번 고른 친구들, 낱말의 느낌으로 판정했어요.', '같은 문장에서 듣는 사람들은 이런 걸 시에서 기대한대요.'], ['기대하는 특징이니 낯선 쓰임은 시다운 장점이에요. strange 가 맞아요.', '낱말 느낌만으로 부호를 뒤집은 극성 반전 오판이에요.'], ['듣는 사람들이 기대하는 특징이에요.', '극성 반전 오판이에요.']),
      2: lure(2, 2, ['「다음 문장이 Rather, 같은 재료래. 그럼 different 가 틀렸지.」', '이 번 고른 친구들, Rather 를 이 낱말에 걸었어요.', 'But 이 뒤집는 건 시를 다른 말로 보는 사람들의 생각이에요.'], ['그 사람들이 다르게 본다, different 는 그 생각을 그대로 옮긴 말이라 맞아요.', '역접이 뒤집는 대상을 잘못 짚은 역접 표지 오귀속이에요.'], ['Rather 는 그 사람들의 생각을 뒤집어요.', '역접 표지 오귀속이에요.']),
      4: lure(4, 5, ['「fresh 와 strange 가 한 문장에? 서로 부딪히는데.」', '사 번 고른 친구들, 낱말이 두 번 나와 헷갈렸어요.', '여기서 낯설게 만든다는 새롭게 본다를 풀어 쓴 말이에요.'], ['신선한 눈으로 그려 낯설게 해서 다시 듣게 한다, 같은 방향이에요.', '되풀이된 낱말에 걸린 어휘 반복 유인이에요.'], ['낯설게는 새롭게 본다의 풀이예요.', '어휘 반복 유인이에요.']),
      5: lure(5, 6, ['「never 하고 none 이 겹쳐서 follow 가 맞는지 모르겠어.」', '오 번 고른 친구들, 부정이 겹쳐 흔들렸어요.', '풀어 보면, 성공한 시인은 아무도 못 따라올 만큼 멀리 가지 않는대요.'], ['뒤 문장도 시인은 여전히 말을 전하는 사람이래요. 따라온다가 맞아요.', '좁은 자리만 보고 어색하다고 느낀 국소 어색함이에요.'], ['아무도 못 따라올 만큼 가지 않는다는 뜻이에요.', '국소 어색함이에요.']),
    },
  },
}

// ── #43 X-ORDER ─────────────────────────────────────────────────
I['M2509#43'] = {
  note: {
    typeScene: {
      kind: 'chain',
      links: [
        { from: '(A)', to: '(C)', by: '인물', tail: 'a seller named Anna', head: 'Helen immediately messaged the seller' },
        { from: '(C)', to: '(B)', by: '장소', tail: 'meet you in front of the building', head: 'Arriving at the building' },
        { from: '(B)', to: '(D)', by: '대화', tail: 'take it too, if you like', head: 'Yes, I would love to' },
      ],
    },
    roles: [...Array(6).fill('A'), ...Array(10).fill('B'), ...Array(9).fill('C'), ...Array(8).fill('D')],
    evidence: [20],
    support: [16, 21, 6, 25],
    lureSpots: { 1: [6, 5], 3: [19, 25], 4: [28, 25], 5: [5, 16] },
    lureHow: {
      1: '공고의 오늘 가지러 오라는 말에 끌려, Julia 가 누구인지 알려 주는 단락보다 Julia 를 만나는 단락을 앞세웠다',
      3: '집 앞에서 만나자는 메시지 다음에 만남 장면이 아니라 그 뒤의 대답을 붙여 주고받는 말을 끊었다',
      4: '감사 인사와 거래 마무리가 담긴 단락을 이야기 중간에 두었다',
      5: '반값이라는 가격 이야기 뒤에 바로 거래 장면을 두어, 연락과 만남 차례를 뒤집었다',
    },
    pairs: {
      answer: [
        { from: 'a seller named Anna', to: '판매자에게 바로 메시지', k: '(A) → (C)', link: 'cue' },
        { from: 'in front of the building', to: '건물에 도착', k: '(C) → (B)', link: 'cue' },
        { from: 'if you’d like', to: 'Yes, 기꺼이', k: '(B) → (D)', link: 'cue' },
      ],
      lures: {
        1: [{ from: 'Julia 가 처음 나오는 (C)', to: '(B)가 먼저', k: '(B) 머리', kind: '첫 등장 앞섬', keep: 'Julia' }],
        3: [{ from: '만나자는 메시지 → 만남', to: '대답이 먼저', k: '(C) → (D)', kind: '대화 짝 끊김', keep: 'messaged' }],
        4: [{ from: '거래 마무리', to: '이야기 중간', k: '(D) 자리', kind: '마무리 자리 바뀜', keep: 'handed over the cash' }],
        5: [{ from: '연락 → 만남 → 거래', to: '거래가 먼저', k: '(A) → (D)', kind: '사건 차례 바뀜', keep: 'half the market rate' }],
      },
    },
  },
  case_line: {
    cue: 'Anna 가 답장에 Julia 를 처음 소개하며 건물 앞에서 만나자 하니, 그 만남 장면과 그 뒤 대답이 차례로 이어진다',
    evidence: [20, 21],
    quotes: [],
  },
  lecture: {
    open: open(
      ['여러분, 이야기 순서 문제에서 감동적인 장면을 먼저 놓고 싶죠?', '사건은 일어난 차례대로 서요.', '중고 앱에서 오래 찾던 화분을 발견한 Helen 이야기예요.'],
      ['인물이 처음 나오는 곳, 만나는 장소, 주고받는 말의 짝을 표지로 삼아요.', '처음 나오는 이름은 반드시 소개가 먼저예요.'],
    ),
    transform: tf(
      [16, ['(A)에서 판매자 Anna 의 공고를 봤어요. 그럼 다음 할 일은? // 연락이죠.', '(C)에서 Helen 이 곧장 판매자에게 메시지를 보내요. 십 분이면 갈 수 있다고요.']],
      [20, ['Anna 는 지금 일하는 중이라, 함께 사는 Julia 가 건물 앞에서 만나 준대요.', 'Julia 가 여기서 처음 소개돼요. 건물 앞이라는 장소도요.']],
      [6, ['(B)는 건물에 도착하는 장면으로 열려요. Julia 가 작은 화분 하나를 더 가져가도 된다고 하죠.', '(D)가 그 말에 기꺼이 받겠다고 대답해요. 그래서 (C), (B), (D) 순이에요.']],
    ),
    lures: {
      1: lure(1, 5, ['「오늘 가지러 오면 된다니, 바로 만나러 가겠네.」', '일 번 고른 친구들, (B)를 바로 붙였어요.', '그런데 (B)에서 Helen 은 이미 Julia 를 알아봐요. Julia 는 누구죠?'], ['Julia 가 누구인지는 (C)의 답장에서 처음 알려 줘요. Anna 의 집 친구라고요.', '소개 전에 이름을 앞세운 첫 등장 위반이에요.'], ['Julia 소개는 (C)에 있어요.', '(B)를 앞세운 건 첫 등장 위반이에요.']),
      3: lure(3, 19, ['「메시지를 주고받고, 감사 인사로 이어지면 되겠다.」', '삼 번 고른 친구들, (C) 다음에 (D)를 붙였어요.', '(C) 끝은 건물 앞에서 만나자, 지금 출발한다예요.'], ['그 다음엔 만나는 장면이 와야죠. (D)의 기꺼이 받겠다는 대답은 (B)의 제안 뒤에 와요.', '주고받는 말의 짝을 끊은 대화 인접쌍 절단이에요.'], ['(D)의 대답은 (B)의 제안에 붙어요.', '대화 인접쌍 절단이에요.']),
      4: lure(4, 28, ['「감사하다, 상태가 좋다, 이게 앞에 와도 되겠는데.」', '사 번 고른 친구들, (D)를 맨 앞에 뒀어요.', '(D)에는 돈을 건네며 거래를 끝내는 장면이 있어요.'], ['아직 연락도 안 했는데 거래가 끝날 수는 없어요.', '끝맺는 단락을 앞에 둔 마무리 문장 위치 오판이에요.'], ['(D)는 거래를 끝내는 단락이에요.', '마무리 문장 위치 오판이에요.']),
      5: lure(5, 5, ['「반값이라니, 바로 사겠다고 했겠지.」', '오 번 고른 친구들, 가격 이야기에 끌렸어요.', '그런데 (D)는 이미 만나서 화분을 받는 장면이에요.'], ['연락, 만남, 거래 순인데 거래를 먼저 놓으면 사건 차례가 뒤집혀요.', '그래서 시간·인과 순서 역전이에요.'], ['연락과 만남이 거래보다 먼저예요.', '시간·인과 순서 역전이에요.']),
    },
  },
}

// ── #44 X-REFER ─────────────────────────────────────────────────
I['M2509#44'] = {
  note: {
    typeScene: {
      kind: 'refer',
      marks: [
        { n: '(a)', word: 'I', act: '아끼는 화분을 판다고 공고를 올림', owner: 'Anna' },
        { n: '(b)', word: 'She', act: '가방 든 사람에게 Julia 냐고 물음', owner: 'Helen', odd: true },
        { n: '(c)', word: 'My housemate', act: '작은 화분도 가져가라고 함', owner: 'Anna' },
        { n: '(d)', word: 'your', act: '판매자의 화분', owner: 'Anna' },
        { n: '(e)', word: 'her', act: '조언을 해 줄 사람', owner: 'Anna' },
      ],
    },
    evidence: [8],
    support: [6],
    lureSpots: { 1: [4], 3: [15], 4: [18], 5: [30] },
    lureHow: {
      1: '글을 여는 Helen 을 공고 속 I 로 넣게 해, 공고를 올린 사람을 바꿨다',
      3: '지금 말하는 Julia 를 가리키는 My 에 걸려 밑줄 전체를 Julia 로 읽게 했다',
      4: '먼저 인쇄된 (B)의 Julia 가방을 떠올려 메시지 속 your 를 Julia 로 읽게 했다',
      5: '말하는 Julia 자신을 her 로 읽게 해, 조언할 사람을 바꿨다',
    },
    pairs: {
      answer: [
        { from: 'You must be Julia', to: '상대를 알아보는 사람 = Helen', k: '말한 사람' },
        { from: 'Helen could identify Julia', to: '알아본 사람 = Helen', k: '행동의 주인' },
      ],
      lures: {
        1: [{ from: 'The posting read', to: '공고를 쓴 사람 = Anna', k: '말한 사람', kind: '공고 화자 바뀜', keep: 'I' }],
        3: [{ from: 'My housemate said', to: '말하는 Julia 의 집 친구 = Anna', k: '가리킴', kind: '소유격과 명사구 혼동', keep: 'My' }],
        4: [{ from: 'Helen immediately messaged the seller', to: '메시지 받는 사람 = Anna', k: '듣는 사람', kind: '인용 청자 바뀜', keep: 'your' }],
        5: [{ from: 'Why don’t you message', to: '메시지 보낼 대상 = Anna', k: '가리킴', kind: '말하는 사람 자기 지시', keep: 'her' }],
      },
    },
  },
  case_line: {
    cue: 'You must be Julia 는 가방 든 사람을 알아본 쪽이 건넨 말이라, 이 She 만 화분 판매자 쪽이 아니다',
    evidence: [8],
    quotes: ['You must be Julia'],
  },
  lecture: {
    open: open(
      ['여러분, 지칭 문제에서 가장 가까운 이름에 대명사를 붙이죠?', '그보다 그 말을 한 사람, 그 행동을 한 사람을 따라가요.', '인용 속 I, my, your 는 누가 누구에게 하는 말인지부터 정해요.'],
      ['공고는 누가 썼는지, 메시지는 누가 누구에게 보냈는지, 대화는 누가 하는지.', '밑줄마다 행동 하나와 그 주인을 짝지어 봐요.'],
    ),
    transform: tf(
      [6, ['건물에 도착한 사람은 Helen, 종이 가방을 든 사람을 알아봐요.', '잎이 삐져나온 가방이었대요. 그 가방을 든 사람이 Julia 예요.']],
      [8, [en('You must be Julia'), '이 말은 상대를 알아보고 건네는 확인이에요. 말하는 쪽은 알아본 사람, Helen 이죠.', '대답하는 웃는 여자가 Julia 고요. 이 She 만 사는 쪽, Helen 을 가리켜요.']],
      [null, ['나머지는 공고를 쓴 사람, 집 친구로 불린 사람, 메시지를 받은 판매자, 조언해 줄 사람. 넷 다 Anna 예요.', '그래서 가리키는 대상이 다른 하나는 이 She 예요.']],
    ),
    lures: {
      1: lure(1, 4, ['「글이 Helen 으로 시작하니 이 I 도 Helen.」', '일 번 고른 친구들, 주인공에게 붙였어요.', '그런데 이 말은 공고 속 문장이에요. 공고를 올린 사람은 판매자 Anna 죠.'], ['아끼는 화분을 판다, 해외로 이사 간다. 다 판매자 사정이에요.', '공고 속 화자를 잘못 잡은 게시글 화자 오인이에요.'], ['공고 속 I 는 판매자 Anna 예요.', '게시글 화자 오인이에요.']),
      3: lure(3, 15, ['「My 는 Julia 니까 밑줄 전체가 Julia.」', '삼 번 고른 친구들, My 에서 멈췄어요.', '밑줄은 My housemate, Julia 의 집 친구예요.'], ['그 집 친구가 바로 Anna 죠. 작은 화분도 가져가라고 한 사람이에요. Julia 는 그 말을 전할 뿐이고요.', '소유격만 보고 명사구 전체를 놓친 소유격 vs 명사구 혼동이에요.'], ['My housemate 는 Julia 의 집 친구 Anna 예요.', '소유격 vs 명사구 혼동이에요.']),
      4: lure(4, 18, ['「앞에서 Julia 가 가방을 들고 있었으니 your plant 는 Julia 것.」', '사 번 고른 친구들, 인쇄된 차례로 읽었어요.', '이 메시지는 Helen 이 판매자에게 보낸 거예요.'], ['메시지를 받는 사람, 화분 주인은 판매자 Anna 예요.', '인용의 듣는 사람을 잘못 잡은 직접인용 청자 오인이에요.'], ['your 는 메시지를 받는 판매자 Anna 예요.', '직접인용 청자 오인이에요.']),
      5: lure(5, 30, ['「Julia 가 조언 요청을 받았으니 her 도 Julia.」', '오 번 고른 친구들, 말하는 사람에게 붙였어요.', '그런데 Julia 는 자기 대신 그 사람에게 물어보라고 해요.'], ['화분을 직접 키워 온 사람, Anna 에게 메시지를 보내라는 거죠.', '말하는 사람이 자기를 가리킨다고 본 화자 자기지시 오인이에요.'], ['her 는 화분을 키운 Anna 예요.', '화자 자기지시 오인이에요.']),
    },
  },
}

// ── #45 X-FACT (도장 없음) ───────────────────────────────────────
I['M2509#45'] = {
  noStamp: true,
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: '중고 거래 앱에서 알림을 받았다' },
        { k: '대상', choice: '②', text: 'Julia 가 큰 종이 가방을 들고 있었다' },
        { k: '행동', choice: '③', text: 'Helen 이 판매자에게 메시지, Anna 가 답장' },
        { k: '행동', choice: '④', text: '검은 야구 모자를 쓰겠다고 답했다' },
        { k: '행동', choice: '⑤', text: '전문가가 아니라고 했다 — not 이 빠졌다', off: true },
      ],
      content: '선지 내용 — 부정어가 빠져 말한 내용이 뒤집혔다',
      pick: '적절하지 않은 것을 찾는다 → 이 선지가 답',
    },
    evidence: [29],
    lureSpots: { 1: [0], 2: [6], 3: [16, 20], 4: [24] },
    lureHow: {
      1: '중고 거래 앱 알림을 받고 기뻐했다는 문장과 맞는 진술이다',
      2: '큰 종이 가방을 든 사람을 보고 Julia 를 알아봤다는 문장과 맞는 진술이다',
      3: 'Helen 이 판매자에게 메시지를 보내고 Anna 가 답장했다는 문장과 맞는 진술이다',
      4: '검은 야구 모자를 쓰겠다고 답장했다는 문장과 맞는 진술이다',
    },
    frame: '부정어 하나가 빠진 진술',
    cue: 'I’m not a plant expert 의 not 이 선지에서 빠졌다',
    pairs: {
      answer: [
        { from: 'not a plant expert', to: '전문가가 아니다 — not 이 빠짐', k: '바뀐 성분' },
        { from: 'Julia replied', to: '말한 사람 = Julia', k: '주체' },
      ],
      lures: {
        1: [{ from: 'received a notification', to: '앱 알림', k: '대상', kind: '참 진술', keep: 'second-hand shopping app' }],
        2: [{ from: 'the large paper bag', to: '큰 종이 가방', k: '대상', kind: '참 진술', keep: 'holding' }],
        3: [{ from: 'immediately messaged the seller', to: '판매자와 메시지', k: '행동', kind: '참 진술', keep: 'Anna replied' }],
        4: [{ from: 'a black baseball cap', to: '야구 모자', k: '행동', kind: '참 진술', keep: 'wear' }],
      },
    },
  },
  case_line: {
    cue: 'Julia 는 가방을 건네며 not a plant expert 라고 했으니, 선지는 부정어를 빼서 말을 뒤집었다',
    evidence: [29],
    quotes: ['not a plant expert'],
  },
  lecture: {
    open: open(
      ['여러분, 이야기 일치 문제는 선지 순서가 대체로 이야기 순서를 따라가요.', '선지마다 해당 장면을 찾아 주체, 대상, 행동을 대 봐요.', '특히 누가 한 말을 옮긴 선지는 그 말에 not 이 있었는지 꼭 확인해요.'],
      ['Helen 이 중고 앱에서 오래 찾던 화분을 사는 이야기예요.', '알림, 메시지, 만남, 건네받기. 장면마다 선지가 하나씩 걸려 있어요.'],
    ),
    transform: tf(
      [29, ['이 선지는 Julia 가 한 말을 옮겼어요. 가방을 건네는 장면을 찾아가요.', en('not a plant expert'), 'Julia 는 전문가가 아니라고 했어요. 그래도 Anna 가 창가를 피했다는 건 안대요.']],
      [29, ['그런데 선지는 Julia 가 자기를 전문가라고 했대요.', '낱말은 거의 같은데 not 하나가 빠져서 말이 정반대가 됐어요.']],
      [null, ['그래서 이 선지가 글과 맞지 않아요.', '누군가의 말을 옮긴 선지는 부정어부터 짚어요.', '말한 사람이 맞아도 말한 내용이 뒤집혔으면 틀린 진술이에요.']],
    ),
    lures: {
      1: lure(1, 0, ['「알림을 받았다, 너무 당연해서 의심스러운데.」', '일 번 고른 친구들, 첫 장면이라 대충 넘겼어요.', 'Helen 은 Anna 라는 판매자에게서 중고 거래 앱 알림을 받고 신났대요.'], ['몇 달 동안 찾던 화분이었죠. 선지와 어긋나는 곳이 없어요.', '첫 장면 선지도 문장 하나와 꼭 맞대 봐요.'], ['Helen 은 중고 앱 알림을 받았어요.', '글 그대로예요.']),
      2: lure(2, 6, ['「가방을 든 사람이 Julia 였나, Helen 이었나?」', '이 번 고른 친구들, 누가 들었는지 헷갈렸어요.', 'Helen 은 큰 종이 가방을 보고 Julia 를 알아봤대요. 가방을 든 쪽이 Julia 죠.'], ['위로 잎이 삐져나온 가방이에요. 크기도, 종이라는 재질도 선지와 맞아요.', '누가 들었는지는 she was holding 의 she 로 정해요.'], ['큰 종이 가방을 든 사람은 Julia 예요.', '선지와 맞아요.']),
      3: lure(3, 16, ['「메시지를 주고받았다, 한 번만 보낸 거 아닌가?」', '삼 번 고른 친구들, 주고받았다는 말이 걸렸어요.', 'Helen 이 판매자에게 메시지를 보냈고, Anna 가 답장했어요.'], ['Helen 이 다시 답을 보내기까지 했죠. 주고받은 게 맞아요.', '주고받았다는 선지는 양쪽 말이 다 있는지 확인해요.'], ['Helen 이 보내고 Anna 가 답했어요.', '주고받은 게 맞아요.']),
      4: lure(4, 24, ['「모자를 쓰겠다고 한 사람이 Helen 이었나?」', '사 번 고른 친구들, 누가 한 말인지 흔들렸어요.', 'Helen 이 신나서 답장하며 검은 야구 모자를 쓰겠다고 했어요.'], ['상대가 자기를 알아보게 하려는 말이죠. 선지와 맞아요.', '약속하는 말은 그 메시지를 쓴 사람이 주인이에요.'], ['Helen 이 야구 모자를 쓰겠다고 했어요.', '선지와 맞아요.']),
    },
  },
}

module.exports = I
