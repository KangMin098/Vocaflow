// scripts/csat/bundle-drain/M2406/gen-d.cjs — M2406 #41 · #43 · #44 item-v1 작성본(원천 input.json · 최신 발행 분석)
// 세트 문항: 41 은 42(낱말) 판정을, 43 은 44(지칭) 판정을, 44 는 43(순서) 판정을 말하지 않는다.
const { en, trap, open, transform, lure, item } = require('./lib.cjs')
const T = (id, n) => trap(id, n)
const items = {}

// ── #41 X-TITLE ───────────────────────────────────────────────
{
  const id = 'M2406#41'
  items[id] = item(id, {
    but: '근데 필자는 그 생각을 처음부터 신화, 잘못된 인식이라고 불러요.',
    note: {
      roles: ['claim', 'claim', 'claim', 'example', 'example', 'claim', 'example', 'example', 'support', 'support', 'conclusion'],
      evidence: [2],
      support: [9, 10],
      lureSpots: { 1: [1], 2: [3], 4: [9], 5: [10] },
      lureHow: {
        1: '잘못된 접근으로 서술한 제로섬 시각을 성공의 열쇠로 뒤집었다',
        2: '급여만이 쟁점이라는 생각을 깨는 사례를 거꾸로 제목에 올렸다',
        4: '공정함을 중시한 쪽이 고정 파이에서 가장 멀었다는 결과를 뒤집었다',
        5: '줄여야 할 효과를 키울 대안을 찾는 글로 바꿨다',
      },
      pairs: {
        answer: [
          { from: 'the mythical fixed pie', to: 'Myth of the Fixed Pie', k: '대상' },
          { from: 'this common misperception', to: 'Wake Up from', k: '관점' },
          { from: 'Negotiators', to: 'Negotiators', k: '범위' },
        ],
        lures: {
          1: [{ from: 'zero-sum situations', to: 'A Key to Success', k: '관점', kind: '평가 뒤집힘', keep: 'Zero-sum' }],
          2: [{ from: 'salary is the only issue', to: 'Biggest Salary', k: '범위', kind: '사례 하나로 좁힘', keep: 'Salary' }],
          4: [{ from: 'least likely to see', to: 'Stick to the Fixed Pie', k: '관점', kind: '결과 뒤집힘', keep: 'Jail Sentence' }],
          5: [{ from: 'less integrative agreements', to: 'Maximize', k: '관점', kind: '지문 밖 목적', keep: 'Fixed-pie' }],
        },
      },
    },
    case_line: { cue: '고정 파이를 믿는 사람은 양쪽 이익이 맞선다고 여겨 함께 이득 볼 길을 찾지 않는다', evidence: [2], quotes: ['the mythical fixed pie'] },
    open: open(
      ['「고정 파이, 협상 전략 이름인가 보다.」 이랬죠?', '여러분, 필자가 그 말 앞에 붙이는 형용사를 봐요.', '그 형용사가 제목의 관점을 정해요.'],
      ['고정 파이를 좋게 보는지 나쁘게 보는지 형용사와 명사로 판정하고,', '실험 결과가 어느 쪽을 지지하는지 확인해요.'],
    ),
    transform: transform(id, [
      ['sentence:2', [en('the mythical fixed pie'), '신화 같은 파이래요.', '믿는 건 착각이에요.', '그래서 함께 이득 볼 길을 안 찾는대요.']],
      ['sentence:9', ['실험은요?', '가치를 본 쪽이 가장 덜 빠졌대요.', '협력했대요.']],
      ['sentence:10', ['끝 문장도 common misperception 이래요.', '흔한 잘못된 인식.', '덜 통합적인 합의로 이어진대요.']],
    ], ['협상가여, 고정 파이라는 신화에서 깨어나라, 필자 관점 그대로예요.']),
    pause: '고정 파이를 신화라고 부르는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「zero-sum, 지문에 있는 말이네.」', '일 번 고른 친구들, 이랬죠. 낱말이 그대로 나오니까요.'],
        ['그 문장은 협상가들이 흔히 잘못 접근한다는 서술이에요.', '성공의 열쇠라는 긍정 평가는 신화, 잘못된 인식과 정면으로 부딪혀요.', `낱말만 같은 ${T(id, 1)}이에요.`],
        [`필자는 고정 파이를 착각이라 불러요, 그러니 이건 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:3',
        ['「연봉 협상 사례 나왔잖아.」', '이 번 고른 친구들, 이랬죠. 숫자가 눈에 띄었어요.'],
        ['그 사례는 급여만 쟁점이라는 생각을 깨려고 나와요.', '이사 비용, 시작 날짜도 협상할 수 있었대요.', '급여 하나에 매달리면 안 된다는 쪽이에요.', `사례 하나를 거꾸로 올린 ${T(id, 2)}예요.`],
        [`연봉 사례는 생각을 깨는 재료예요, 그러니 이건 ${T(id, 2)}예요.`]),
      4: lure(4, 'sentence:9',
        ['「형량, 공정함, 실험에 나왔지.」', '사 번 고른 친구들, 이랬죠. 실험 장면이 기억났어요.'],
        ['공정함을 본 쪽이 고정 파이에서 가장 멀었대요.', '고정 파이를 고수하라는 건 결과와 정반대예요.', '개인 이득을 본 쪽이 가장 많이 빠졌어요.', `실험 결과를 뒤집은 ${T(id, 4)}이에요.`],
        [`가치를 본 쪽이 가장 덜 빠졌어요, 그러니 이건 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:10',
        ['「효과를 키우는 대안, 실용적이네.」', '오 번 고른 친구들, 이랬죠. 그럴듯한 질문형이었어요.'],
        ['끝 문장은 그 인식이 덜 통합적인 합의로 간다고 경고해요.', '효과는 줄여야 할 대상이에요. 키울 대안은 없어요.', `지문과 상관없는 목적을 세운 ${T(id, 5)} 선지예요.`],
        [`효과는 줄일 대상이에요, 그러니 이건 ${T(id, 5)} 선지예요.`]),
    },
  })
}

// ── #43 X-ORDER ───────────────────────────────────────────────
{
  const id = 'M2406#43'
  items[id] = item(id, {
    but: '근데 이야기 단락은 사건이 일어난 차례, 장소가 옮겨 간 차례로 서요.',
    note: {
      roles: ['A', 'A', 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'C', 'C', 'C', 'C', 'C', 'D', 'D', 'D', 'D', 'D', 'D'],
      typeScene: {
        kind: 'chain',
        links: [
          { from: '(A)', to: '(C)', by: '장소', tail: 'go to the shopping mall', head: 'Upon arrival at the shopping center' },
          { from: '(C)', to: '(B)', by: '사건', tail: 'do my assignment in the cafe', head: 'Ellen settled at a large table' },
          { from: '(B)', to: '(D)', by: '사건', tail: 'leaving the shoe bag behind', head: 'It must be in the cafe' },
        ],
      },
      evidence: [18],
      support: [5, 14, 8, 13, 19],
      lureSpots: { 1: [13, 17], 3: [19, 13], 4: [19], 5: [19, 18] },
      lureHow: {
        1: '두고 온 신발 가방이 그 신발을 사는 장면보다 앞선다',
        3: '선물을 잃어버리는 장면보다 분실을 알아채는 장면이 앞선다',
        4: '아직 사지 않은 선물을 잃어버렸다고 한다',
        5: '돌아보는 카페와 앞으로 갈 카페를 같은 낱말로 묶었다',
      },
      pairs: {
        answer: [
          { from: 'go to the shopping mall', to: '(C) 쇼핑센터 도착', k: '고리', hook: 'fwd' },
          { from: 'do my assignment in the cafe', to: '(B) 카페에서 과제', k: '고리', hook: 'fwd' },
          { from: 'leaving the shoe bag behind', to: '(D) 귀가 뒤 분실 발견', k: '고리', hook: 'fwd' },
        ],
        lures: {
          1: [{ from: 'the shoe bag', to: '신발 사기 전', k: '때', kind: '시간 거꾸로', keep: 'cafe' }],
          3: [{ from: 'was missing', to: '두고 오기 전', k: '사건', kind: '귀결 앞섬', keep: 'gift' }],
          4: [{ from: 'the gift for her father', to: '선물 사기 전', k: '첫 등장', kind: '첫 등장 앞섬', keep: 'gift' }],
          5: [{ from: 'It must be in the cafe', to: '카페 가기 전', k: '장소', kind: '낱말 겹침', keep: 'cafe' }],
        },
      },
    },
    case_line: { cue: '선물을 산 뒤 엄마가 쇼핑하는 동안 카페에서 과제를 하겠다고 예고한다', evidence: [18], quotes: ['do my assignment in the cafe'] },
    open: open(
      ['「카페가 (B)에도 (D)에도 나오네, 아무 데나 붙여도 되겠다.」 이랬죠?', '여러분, 같은 장소라도 가기 전, 가서, 다녀온 뒤가 달라요.', '이야기 단락은 사건이 일어난 차례로 서요.'],
      ['(A)가 어디로 가기로 하며 끝나는지 보고,', '단락마다 첫 장면이 어디서 무엇을 하는지 표시해요.'],
    ),
    transform: transform(id, [
      ['sentence:14', ['(A)는 엄마와 쇼핑몰에 가기로 하며 끝나요.', '(C)가 도착으로 이어요.', '쇼핑센터에 왔대요.', '축구화를 골라요.']],
      ['sentence:18', [en('do my assignment in the cafe'), '이제 카페 간대요.', '예고예요.', '(B)가 이어 가요.', '카페에서 과제를 펴요.']],
      ['sentence:19', ['(B) 끝에 가방을 두고 나와요.', '(D)는 집이에요.', '선물이 없대요.']],
    ], ['(C), (B), (D), 쇼핑센터, 카페, 집 차례로 이어져요.']),
    pause: '카페에서 과제를 하겠다고 예고하는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:13',
        ['「카페 단락 먼저, 스무디부터 사고.」', '일 번 고른 친구들, 이랬죠. 카페가 먼저 떠올랐어요.'],
        ['(B)에서 두고 나온 건 신발 가방이에요.', '그 신발은 (C)에서 사요. 사기 전에 둘 수 없어요.', `산 물건을 사기 전에 둔 ${T(id, 1)}이에요.`],
        [`신발은 (C)에서 사요, 그러니 이건 ${T(id, 1)}이에요.`]),
      3: lure(3, 'sentence:19',
        ['「(C) 다음 바로 집, 그리고 카페로 돌아가는 거지.」', '삼 번 고른 친구들, 이랬죠. 첫 자리는 잡았어요.'],
        ['(D)에서 귀가 뒤 선물이 없다고 알아채요.', '그런데 잃어버리는 장면은 (B)에 있어요.', '카페에서 가방을 두고 나오는 장면이요.', `잃기 전에 분실을 발견한 ${T(id, 3)}이에요.`],
        [`두고 오는 건 (B)예요, 그러니 이건 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:19',
        ['「It must be, 강렬한 첫 대사로 시작하는 단락.」', '사 번 고른 친구들, 이랬죠. 대사가 첫머리 같았어요.'],
        ['the gift for her father 는 이미 산 선물이에요.', '선물을 고르고 사는 건 (C)예요.', '쇼핑하자는 엄마 말 바로 뒤에 집에 온 장면이 올 수 없어요.', `없어질 선물이 아직 없는 ${T(id, 4)}이에요.`],
        [`선물은 (C)에서 생겨요, 그러니 이건 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:19',
        ['「(D)도 카페, (B)도 카페. 카페 얘기는 붙여 두자.」', '오 번 고른 친구들, 이랬죠. 같은 낱말에 끌렸어요.'],
        ['(D)의 카페는 가방을 두고 온 곳으로 돌아보는 거예요.', '(C)의 카페는 앞으로 갈 곳이에요.', '가기 전에 돌아볼 수는 없어요.', `카페 낱말로 묶은 ${T(id, 5)}이에요.`],
        [`(D)의 카페는 돌아보는 곳이에요, 그러니 이건 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #44 X-REFER ───────────────────────────────────────────────
{
  const id = 'M2406#44'
  items[id] = item(id, {
    but: '근데 이야기에 나오는 여자가 엘렌 하나만은 아니에요.',
    note: {
      typeScene: {
        kind: 'refer',
        marks: [
          { n: 'a', word: 'she', act: '도서관 과제 계획을 바꾸고 쇼핑몰에 가기로 함', owner: 'Ellen' },
          { n: 'b', word: 'you', act: '학생이 자리를 옮겨 달라고 부탁한 상대', owner: 'Ellen' },
          { n: 'c', word: 'I', act: '축구화를 사 드리고 싶다고 대답함', owner: 'Ellen' },
          { n: 'd', word: 'she', act: '귀가 뒤 선물이 없어진 걸 알아챔', owner: 'Ellen' },
          { n: 'e', word: 'she', act: '가방을 막 찾았다고 다시 전화로 알림', owner: 'manager', odd: true },
        ],
      },
      evidence: [22, 23],
      support: [5, 10, 15, 19],
      lureSpots: { 1: [5, 1], 2: [10, 11], 3: [15, 14], 4: [19] },
      lureHow: {
        1: '과제 계획을 바꾸고 엄마와 함께 가는 쪽은 엘렌이다',
        2: '학생이 말을 건 상대는 엘렌이고, 엘렌이 대답한다',
        3: '엄마의 물음에 대답하는 쪽은 질문받은 엘렌이다',
        4: '주절 Ellen exclaimed 와 when 절의 she 가 같은 사람이다',
      },
      pairs: {
        answer: [
          { from: 'the manager said that she', to: 'she = 매니저', k: '행동 주인' },
          { from: 'she called back and told Ellen', to: '전화한 쪽 = 매니저 · 듣는 쪽 = 엘렌', k: '화자' },
        ],
        lures: {
          1: [{ from: 'altered her original plan', to: 'she = 엘렌', k: '행동 주인', kind: '단락 전환 착각', keep: 'mother' }],
          2: [{ from: 'came over to Ellen’s table', to: 'you = 엘렌', k: '청자', kind: '청자 오인', keep: 'students' }],
          3: [{ from: 'She quickly replied', to: 'I = 엘렌', k: '화자', kind: '화자 청자 혼동', keep: 'mother' }],
          4: [{ from: 'Ellen suddenly exclaimed', to: 'she = 엘렌', k: '행동 주인', kind: '단락 전환 착각', keep: 'father' }],
        },
      },
    },
    case_line: { cue: '확인해 보겠다던 매니저가 다시 전화해 엘렌에게 가방을 찾았다고 알린다', evidence: [22, 23], quotes: ['called back and told Ellen'] },
    open: open(
      ['「주인공이 엘렌이니까 she 는 다 엘렌이겠지.」 이랬죠?', '여러분, 대명사는 가까운 이름이 아니라 그 행동을 한 사람을 따라가요.', '그래서 밑줄마다 동사를 먼저 봐요.'],
      ['밑줄 대명사 옆 동사에 줄을 긋고,', '그 행동을 한 사람이 누구인지 앞뒤 문장에서 찾아요.', '대사 속 I 와 you 는 누가 누구에게 말하는지로 정해요.'],
    ),
    transform: transform(id, [
      ['sentence:22', ['엘렌이 카페에 전화해요.', '누가 받아요?', '매니저예요.', '확인해 보고 알려 준대요.', '이 she 가 매니저예요.']],
      ['sentence:23', ['몇 분 뒤 다시 전화해요.', '누가요?', '확인한다던 그 사람이요.', en('called back and told Ellen'), '엘렌에게 말해요.', '그러니 찾은 사람도 매니저예요.']],
    ], ['행동을 따라가면 하나만 매니저, 나머지는 엘렌이에요.']),
    pause: '다시 전화해서 엘렌에게 알리는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:5',
        ['「엄마 말이 길었으니 she 는 엄마일 수도.」', '일 번 고른 친구들, 이랬죠. 바로 앞 대사가 엄마 거라서요.'],
        ['she 가 바꾼 건 도서관에서 과제할 계획이에요.', '과제를 끝내야 한다고 한 사람은 엘렌이에요.', '엄마와 함께 가는 쪽도 엘렌이고요.', `앞 대사 화자를 따라간 ${T(id, 1)}이에요.`],
        [`계획을 바꾼 건 엘렌, 그러니 이건 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:10',
        ['「you, 학생들끼리 하는 말 아냐?」', '이 번 고른 친구들, 이랬죠. 학생 무리가 들어와서요.'],
        ['그 학생은 엘렌 자리로 와서 물어요.', '바로 다음 Ellen replied 가 상대를 확인해 줘요.', '자리를 옮겨 달라는 부탁을 받은 사람이 대답해요.', `말을 건 상대를 놓친 ${T(id, 2)}이에요.`],
        [`대답한 건 엘렌, 그러니 이건 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:15',
        ['「선물 정했냐고 물은 엄마가 I 아냐?」', '삼 번 고른 친구들, 이랬죠. 대사가 이어져서 헷갈렸어요.'],
        ['엄마가 묻고, She quickly replied 로 대답해요.', '대답하는 쪽은 질문받은 엘렌이에요. 축구화를 고르는 사람도 엘렌이에요.', `묻는 쪽과 답하는 쪽을 섞은 ${T(id, 3)}이에요.`],
        [`대답한 건 엘렌, 그러니 이건 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:19',
        ['「(D) 단락 처음이니까 새 사람일지도.」', '사 번 고른 친구들, 이랬죠. 단락이 바뀌어서요.'],
        ['주절이 Ellen suddenly exclaimed 예요.', 'when 절의 she 는 같은 장면 같은 사람이에요.', '아빠 선물을 산 사람도 엘렌이었죠.', `단락 첫머리에서 사람을 바꿔 읽은 ${T(id, 4)}이에요.`],
        [`주절 주어가 엘렌이에요, 그러니 이건 ${T(id, 4)}이에요.`]),
    },
  })
}

module.exports = items
