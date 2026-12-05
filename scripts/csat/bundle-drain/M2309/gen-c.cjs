// scripts/csat/bundle-drain/M2309/gen-c.cjs — M2309 #35~#40 item-v1 작성본(원천 input.json · 최신 발행 분석)
const { en, C, F, trap, open, transform, lure, item, bind } = require('./lib.cjs')
const T = (id, n) => trap(id, n)
const items = {}

// ── #35 R-IRRELEVANT ──────────────────────────────────────────
{
  const id = 'M2309#35'
  items[id] = item(id, {
    but: '근데 식물 얘기라고 다 같은 흐름은 아니에요.',
    note: {
      roles: ['topic', 'question', 'claim', 'support', 'support', 'example', 'off', 'conclusion'],
      frame: '재해 뒤 회복 → 분열 조직 → 번개 맞은 나무 → 재파종으로도 회복',
      evidence: [7],
      support: [4, 5],
      lureSpots: { 1: [3], 2: [4], 3: [5], 5: [7] },
      lureHow: {
        1: '앞 문장의 새 기관을 만드는 능력을 받는 This ability 를 낯선 용어 탓에 떠 보이게 했다',
        2: '분열 조직을 조건 주어로 받아 첫머리의 회복을 회수하는 문장을 조건절이라 떠 보이게 했다',
        3: '회복 현상을 작은 규모로 보여 주는 예를 어조가 다르다는 이유로 이탈처럼 보이게 했다',
        5: '재생 이야기를 이름 붙여 받는 마무리를 새 소재로 갈아탄 문장처럼 보이게 했다',
      },
      pairs: {
        answer: [
          { from: 'new branches', to: '재생 이야기의 끝', k: '앞 고리', link: 'cue' },
          { from: 'In addition to regeneration', to: '재생을 받아 더함', k: '뒤 고리', link: 'cue' },
          { from: 'regulate the cycling of water', to: '물 순환 · 대기 — 회복 축 밖', k: '끼어든 문장' },
        ],
        lures: {
          1: [{ from: 'This ability', to: '앞 능력을 받음', k: '지시', kind: '선행사 있음', keep: 'meristems' }],
          2: [{ from: 'If meristems are not damaged', to: '회복을 회수', k: '조건', kind: '조건-귀결 이어짐', keep: 'recover' }],
          3: [{ from: 'on a smaller scale', to: '각론 표시', k: '예시', kind: '예시 표지 있음', keep: 'lightning' }],
          5: [{ from: 'disturbed areas', to: '첫머리 축 회수', k: '마무리', kind: '같은 축', keep: 'reseeding' }],
        },
      },
    },
    case_line: { cue: 'In addition to regeneration 이 앞의 재생 이야기를 받아야 하는데, 그 사이 물 순환 문장이 끼어 고리를 끊는다', evidence: [7], quotes: ['In addition to regeneration'] },
    open: open(
      ['「전부 식물 얘기네, 빠질 문장이 없는데.」 이랬죠?', '여러분, 무관한 문장은 소재가 아니라 흐름으로 찾아요.', '이 글의 축은 재해 뒤에 식물이 다시 살아나는 힘이에요.'],
      ['문장마다 앞 문장의 무엇을 받는지 표시해요.', '하나를 뺐을 때 앞뒤 고리가 더 잘 붙으면 그게 답이에요.'],
    ),
    transform: transform(id, [
      ['sentence:5', ['번개 맞은 나무가 흉터에서 새 가지를 내요.', en('new branches'), '재생이죠.', '여기서 재생 얘기가 한 번 끝나요.']],
      ['sentence:7', ['끝 문장이 이걸 받아요.', en('In addition to regeneration'), '재생에 더해서래요.', '그럼 바로 앞이 재생이어야죠.']],
      ['sentence:6', ['그런데 그 사이에 끼어든 말이 있어요. 숲과 초원이 물 순환을 조절한다.', '회복 얘기가 아니에요.', '빼 봐요.', '붙죠?']],
    ], ['나무 새 가지 다음에 재생에 더해서가 곧장 이어져요.', '그래서 빼야 할 문장은 물 순환과 대기 문장이에요.']),
    pause: '앞의 재생 이야기를 이름 붙여 받는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:3',
        ['「분열 조직? 갑자기 생물 용어가 튀어나오네.」', '일 번 고른 친구들, 이랬죠. 낯선 낱말이 다른 글 같았어요.'],
        ['첫머리 This ability 가 바로 앞 새 기관을 만드는 능력을 받아요.', '이걸 빼면 다음 문장이 분열 조직을 소개 없이 쓰게 돼요.', `받을 말이 있는데 끊어 본 ${T(id, 1)}이에요.`],
        ['This ability 가 앞 능력을 받아요.', `빼면 고리가 끊기는 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:4',
        ['「If 로 시작하네, 사실이 아니라 가정이니 떠 있다.」', '이 번 고른 친구들, 이랬죠. 조건절이 낯설었어요.'],
        ['조건의 주어가 바로 앞에서 소개한 분열 조직이에요.', '귀결인 회복과 변화가 첫머리의 손상된 환경 되살리기를 회수해요.', `조건과 귀결을 갈라 본 ${T(id, 2)}이에요.`],
        ['그 조건절이 첫머리 회복을 회수해요.', `조건만 보고 떼면 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:5',
        ['「You can see? 갑자기 말투가 바뀌었네.」', '삼 번 고른 친구들, 이랬죠. 구체적인 번개 장면이 튀었어요.'],
        ['this phenomenon 이 앞의 회복을 받아요.', '작은 규모로라는 말이 예시라는 걸 스스로 밝히죠.', '말투가 달라도 같은 줄기 안이에요.', `예시를 큰 줄기 밖으로 본 ${T(id, 3)}이에요.`],
        ['작은 규모 예시라고 스스로 밝혀요.', `예시를 떼면 ${T(id, 3)}이에요.`]),
      5: lure(5, 'sentence:7',
        ['「재파종? 끝에 새 방법을 꺼냈으니 이탈이네.」', '오 번 고른 친구들, 이랬죠. 새 소재가 눈에 띄었어요.'],
        ['재생에 더해서라는 말이 앞 논의를 이름 붙여 회수해요.', '훼손된 지역이 회복된다는 말도 첫머리와 같은 축이에요.', `마무리를 이탈로 잘못 본 ${T(id, 5)}이에요.`],
        ['끝 문장은 첫머리 축을 회수해요.', `이탈로 보면 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #36 R-ORDER ───────────────────────────────────────────────
{
  const id = 'M2309#36'
  items[id] = item(id, {
    but: '근데 절차부터 시작하면 문이 소개도 없이 나와요.',
    note: {
      roles: ['given', 'A', 'A', 'A', 'B', 'B', 'B', 'C', 'C', 'C'],
      frame: '높이 차 문제 → 갑문 소개 · 문 한 쌍 → 상행 절차 → 상행 끝 · 하행은 반대',
      evidence: [9],
      support: [4, 2],
      lureSpots: { 1: [1, 9], 2: [4, 7], 3: [1, 9], 4: [2, 4] },
      lureHow: {
        1: '정관사로 부르는 위쪽 문을 소개 전 첫 자리에 두었다',
        2: '갑문의 이름과 정의를 주는 단락을 절차 뒤로 밀었다',
        3: '한 단계가 끝나야 하는 Then 이 정적인 형태 서술을 받게 했다',
        4: '상행 절차가 서술되기 전에 반대 방향 하행을 두었다',
      },
      pairs: {
        answer: [
          { from: 'a pair of gates', to: '(C) 문 첫 소개', k: '고리', hook: 'fwd' },
          { from: 'the upper gates stay closed', to: '(B) 정관사로 받음', k: '고리', hook: 'back' },
          { from: 'the opposite way', to: '(A) 상행 뒤라야', k: '고리', hook: 'back' },
        ],
        lures: {
          1: [{ from: 'Then the upper gates open', to: '소개 전 정관사', k: '첫 등장', kind: '첫 등장 앞섬', keep: 'Then' }],
          2: [{ from: 'called locks', to: '정의가 절차 뒤로', k: '총론', kind: '총론 밀림', keep: 'upstream' }],
          3: [{ from: 'Then', to: '정적 서술을 받음', k: '절차', kind: '단계 없음', keep: 'gates' }],
          4: [{ from: 'For downstream passage', to: '상행 전 하행', k: '대조', kind: '짝 갈림', keep: '(C) 첫 자리' }],
        },
      },
    },
    case_line: { cue: '문은 a pair of gates 로 처음 소개된 뒤에야 정관사로 불리고, 하행의 반대 방향은 상행 절차 뒤에 온다', evidence: [9], quotes: ['a pair of gates'] },
    open: open(
      ['「Then 이 보이네, 절차가 바로 시작되는구나.」 이랬죠?', '여러분, 순서 문제는 단락 첫 말이 앞에 무엇을 요구하는지부터 봐요.', '이 글은 운하를 놓을 때 물 높이가 다른 문제를 꺼내요.'],
      ['the 가 붙은 장치가 처음 소개된 자리를 찾아요.', '그리고 반대로라는 말이 무엇의 반대인지 봐요.'],
    ),
    transform: transform(id, [
      ['sentence:7', ['높이 차를 메우려고 물 계단을 만든대요.', en('called locks'), '이름이 여기서 나와요.', '소개죠.']],
      ['sentence:9', ['생김새도 알려 줘요.', en('a pair of gates'), '양 끝에 문 한 쌍.', '부정관사예요.']],
      ['sentence:4', ['그다음 단락은 그 문을 정관사로 불러요.', en('the upper gates stay closed'), '위쪽 문이 닫힌 채 배가 올라가요.', '상행이에요.']],
      ['sentence:2', ['마지막 단락이 위쪽 문을 열고, 이렇게 말해요.', en('the opposite way'), '반대 방향.', '상행이 먼저 있어야죠.']],
    ], ['소개, 상행, 그리고 상행 끝과 하행.', '그래서 순서는 (C), (B), (A)예요.']),
    pause: '문이 처음 소개된 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「Then 이 시간 순서 표지니까 문제 제기 뒤 바로 절차지.」', '일 번 고른 친구들, 이랬죠. Then 이 이어 주는 말처럼 보였어요.'],
        ['그 단락은 위쪽 문을 이미 아는 것처럼 정관사로 불러요.', '문이 처음 소개되는 건 양 끝 문 한 쌍이라는 문장이에요.', `${T(id, 1)}이에요.`],
        ['위쪽 문이 소개 전에 나와요.', `정관사가 먼저 서는 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:4',
        ['「위로 가는 배, 절차의 첫 단계 같은데.」', '이 번 고른 친구들, 이랬죠. When 이 출발처럼 보였어요.'],
        ['그 단락을 첫 자리에 두면 문과 갑문이 소개 없이 정관사로 나와요.', '갑문의 이름과 정의를 주는 단락이 절차 뒤로 밀려요.', `${T(id, 2)}이에요.`],
        ['정의 단락이 뒤로 밀려요.', `정의가 절차 뒤에 서는 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:1',
        ['「절차, 설명, 나머지 절차. 설명을 끼우면 되겠네.」', '삼 번 고른 친구들, 이랬죠. 가운데 설명이 그럴듯했어요.'],
        ['Then 은 바로 앞에 한 단계가 끝나 있어야 해요.', '그 앞에 문 생김새 설명을 두면 무엇 다음인지가 사라져요.', `${T(id, 3)}이에요.`],
        ['Then 이 받을 단계가 없어요.', `설명을 끼우면 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:2',
        ['「(C) 가 첫 자리는 맞잖아, 그다음 (A) 겠지.」', '사 번 고른 친구들, 이랬죠. 첫 단락만 맞히고 멈췄어요.'],
        ['(A) 안의 반대 방향은 상행 절차가 먼저 나와야 뜻이 서요.', '상행은 위로 가는 배 단락에 있어요. 그러니 (A) 는 그 뒤예요.', `${T(id, 4)}이에요.`],
        ['반대 방향은 상행 뒤라야 해요.', `대조쌍을 가르면 ${T(id, 4)}이에요.`]),
    },
  })
}

// ── #37 R-ORDER ───────────────────────────────────────────────
{
  const id = 'M2309#37'
  items[id] = item(id, {
    but: '근데 however 가 바로 붙는다고 첫 자리는 아니에요.',
    note: {
      roles: ['given', 'A', 'A', 'B', 'B', 'C', 'C', 'C'],
      frame: '의식하는 쪽 · 덜 의식하는 쪽 → 의식적 선택(도구) → 드라이버 비유 → however 덜 의식하는 쪽',
      evidence: [4],
      support: [3, 5, 1],
      lureSpots: { 1: [1, 4], 2: [1, 5], 4: [5, 4], 5: [4, 3] },
      lureHow: {
        1: '드라이버 구체화를 도구 진술보다 앞에 두고, 의식하는 쪽 전개 전에 however 로 넘겼다',
        2: '덜 의식하는 관념 단락 뒤에 의식적 선택을 두어 the cultural notion 의 대상을 어긋나게 했다',
        4: '도구 비유를 세우는 문장보다 드라이버 비유를 앞에 두었다',
        5: 'In such situations 가 받을 상황을 소개하기 전에 비유를 앞세웠다',
      },
      pairs: {
        answer: [
          { from: 'offer an account of our actions', to: '(B) 의식하는 쪽 상황', k: '고리', hook: 'fwd' },
          { from: 'use a particular tool', to: '(C) 드라이버로 구체화', k: '고리', hook: 'fwd' },
          { from: 'In some cases, however', to: '(A) 덜 의식하는 쪽', k: '고리', hook: 'back' },
        ],
        lures: {
          1: [{ from: 'In some cases, however', to: '맨 앞 전환', k: '총론', kind: '총론-각론 뒤바뀜', keep: 'however' }],
          2: [{ from: 'the cultural notion', to: '덜 의식하는 관념을 받음', k: '지시', kind: '선행사 끊김', keep: '(B) 첫 자리' }],
          4: [{ from: 'select a screwdriver', to: '도구 진술보다 앞', k: '비유', kind: '첫 등장 앞섬', keep: 'select' }],
          5: [{ from: 'In such situations', to: '상황 소개 전', k: '조건', kind: '상황 끊김', keep: 'tool' }],
        },
      },
    },
    case_line: { cue: '설명을 대야 할 상황에서 a particular tool 처럼 관념을 쓴다는 말이 먼저 서야 드라이버 비유가 그 뒤를 잇는다', evidence: [4], quotes: ['a particular tool'] },
    open: open(
      ['「however 가 주어진 글의 덜 의식한다를 받네, 그게 먼저겠다.」 이랬죠?', '여러분, 주어진 글이 두 쪽을 내놓으면 먼저 내놓은 쪽부터 풀어요.', '이 글은 의식하는 방식과 덜 의식하는 방식을 나란히 꺼내요.'],
      ['비유가 나오면 그 비유를 세우는 문장이 어디 있는지 찾아요.', 'the 가 붙은 말은 앞에서 소개됐는지 봐요.'],
    ),
    transform: transform(id, [
      ['sentence:3', ['먼저 의식하는 쪽.', en('offer an account of our actions'), '변명을 대야 할 때.', '골라 쓰죠.']],
      ['sentence:4', [en('use a particular tool'), '도구처럼 쓴대요.', '비유가 여기서 서요.']],
      ['sentence:5', ['다음 단락이 그 도구를 드라이버로 바꿔요.', en('select a screwdriver'), '구체화예요.', '숨겨진 게 아니래요.']],
      ['sentence:1', ['그리고 마지막에 방향을 틀어요.', en('In some cases, however'), '덜 의식하는 쪽이에요.']],
    ], ['의식하는 쪽, 그 비유, 그리고 however.', '그래서 순서는 (B), (C), (A)예요.']),
    pause: '관념을 도구처럼 쓴다는 비유가 처음 선 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「however 가 주어진 글 뒷부분을 바로 받잖아.」', '일 번 고른 친구들, 이랬죠. 이음매 하나만 봤어요.'],
        ['그러면 도구라는 일반 진술이 드라이버 구체화보다 뒤에 와요.', '주어진 글이 먼저 내놓은 의식하는 쪽은 풀리기도 전에 넘어가고요.', `${T(id, 1)}이에요.`],
        ['도구 진술이 드라이버보다 뒤로 가요.', `however 를 앞세우면 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:5',
        ['「(B) 가 첫 자리는 맞으니 다음은 however 겠지.」', '이 번 고른 친구들, 이랬죠. 앞 이음매만 보고 굳혔어요.'],
        ['그러면 드라이버 단락의 the cultural notion 이 의식 못 하는 관념을 받게 돼요.', '그런데 그 단락은 골라 끼우는 의식적 선택을 말해요.', `${T(id, 2)}이에요.`],
        ['the cultural notion 이 받을 말이 어긋나요.', `가운데를 바꾸면 ${T(id, 2)}이에요.`]),
      4: lure(4, 'sentence:5',
        ['「We select 가 일반 진술 같아, 첫 자리네.」', '사 번 고른 친구들, 이랬죠. 뒤에 however 를 붙이면 대조도 생겼고요.'],
        ['첫 자리에 두면 the cultural notion 이 소개 없이 나와요.', '드라이버 비유가 그걸 세워 주는 도구 문장보다 먼저 서고요.', `${T(id, 4)}이에요.`],
        ['드라이버가 도구 진술보다 먼저 서요.', `비유를 앞세우면 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:3',
        ['「비유 다음에 그 비유의 적용, 그럴듯한데.」', '오 번 고른 친구들, 이랬죠. 순서가 자연스러워 보였어요.'],
        ['In such situations 는 변명을 대야 할 때라는 상황을 받아요.', '드라이버를 앞에 두면 상황이 소개되기 전에 공구가 먼저 나와요.', `${T(id, 5)}이에요.`],
        ['그런 상황이 받을 말이 사라져요.', `상황 앞에 비유를 두면 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #38 R-INSERT ──────────────────────────────────────────────
{
  const id = 'M2309#38'
  items[id] = item(id, {
    but: '근데 정의문이라고 예시 바로 앞에 끼우면 안 돼요.',
    note: {
      roles: ['given', 'background', 'claim', 'claim', 'example', 'example', 'conclusion'],
      frame: '더 정확히 쓴다(예고) → 주어진 문장(정의) → this sense of mutual interaction',
      evidence: [3],
      support: [2],
      lureSpots: { 1: [1, 2], 3: [3, 4], 4: [4, 5], 5: [5, 6] },
      lureHow: {
        1: 'group · people 겹침으로 통념 문장 뒤, However 앞에 끼워 정의의 they 가 받을 대상을 없앴다',
        3: '정의 뒤 예시라는 배치에 끌려 this sense 뒤에 두어 그 지시가 받을 내용을 잃게 했다',
        4: 'interact with each other 겹침으로 반례와 정례 짝 사이에 끼웠다',
        5: '정의문끼리 붙이려 팀 정의 앞에 두어 they 가 먼 앞으로 건너가게 했다',
      },
      pairs: {
        answer: [
          { from: 'use this term more precisely', to: '정의를 예고', k: '앞 고리', hook: 'back' },
          { from: 'exert mutual influences on', to: 'this sense 가 받을 내용', k: '뒤 고리', hook: 'fwd' },
        ],
        lures: {
          1: [{ from: 'any collection of people', to: 'group 겹침', k: '앞 고리', kind: '낱말 겹침', keep: 'group' }],
          3: [{ from: 'this sense of mutual interaction', to: '받을 내용 앞섬', k: '뒤 고리', kind: '선행사 끊김', keep: 'For example' }],
          4: [{ from: 'By contrast', to: '대조할 사례 끊김', k: '병렬', kind: '짝 갈림', keep: 'interact' }],
          5: [{ from: 'defines a “team”', to: '정의끼리 붙임', k: '마무리', kind: '위치 오판', keep: 'common objective' }],
        },
      },
    },
    case_line: { cue: '더 정확히 쓴다는 예고 뒤에 정의가 와야 this sense of mutual interaction 이 받을 상호작용이 생긴다', evidence: [3], quotes: ['this sense of mutual interaction'] },
    open: open(
      ['「정의문이니까 For example 앞에 두면 되겠네.」 이랬죠?', '여러분, 끼워 넣을 문장은 앞뒤 두 고리를 다 봐요.', '주어진 문장의 they 가 누구인지, 그리고 뒤에 누가 그 내용을 받는지.'],
      ['this 가 붙은 말이 나오면 그 앞에 받을 내용이 실제로 있는지 확인해요.', '두 고리가 다 걸리는 자리는 하나예요.'],
    ),
    transform: transform(id, [
      ['sentence:2', ['통념 다음에 반전이 와요.', en('use this term more precisely'), '더 정확히 쓴대요.', '예고뿐이죠.', '정의는 아직 없어요.']],
      ['sentence:3', ['그다음 문장이 이렇게 시작해요.', en('this sense of mutual interaction'), '이 상호작용의 의미.', '무슨 상호작용?', '아직 안 나왔어요.']],
      ['sentence:0', ['주어진 문장이 그걸 대요.', en('exert mutual influences on'), '서로 영향을 주고받는다.', 'they 는 사회 심리학자죠.']],
    ], ['예고와 this sense 사이, 거기가 두 고리가 다 걸리는 자리예요.', '정답은 이 번 자리예요.']),
    pause: '앞에 받을 내용이 없는 this sense 가 든 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「group, people 이 겹치네, 여기다.」', '일 번 고른 친구들, 이랬죠. 겹치는 낱말을 따라갔어요.'],
        ['그 자리까지 복수 주체는 we 뿐이라 정의를 내리는 they 가 받을 대상이 없어요.', 'However 는 통념 문장을 바로 뒤집어야 하고요.', `겹치는 낱말을 따라간 ${T(id, 1)}이에요.`],
        ['they 가 받을 대상이 없어요.', `겹침만 따라가면 ${T(id, 1)}이에요.`]),
      3: lure(3, 'sentence:3',
        ['「정의 다음 For example, 딱 맞는 배치네.」', '삼 번 고른 친구들, 이랬죠. 정의와 예시를 붙이고 싶었어요.'],
        ['그러면 this sense of mutual interaction 이 주어진 문장보다 앞에 남아요.', '더 정확히 쓴다는 예고만으로는 상호작용이 서술되지 않아요.', `정의와 예시를 붙이려다 생긴 ${T(id, 3)}이에요.`],
        ['this sense 가 받을 내용이 뒤로 가요.', `예시 앞에 끼우면 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:4',
        ['「서로 상호작용 안 한다는 말이랑 겹치네.」', '사 번 고른 친구들, 이랬죠. interact 가 같았어요.'],
        ['그 두 문장은 집단이 아닌 수영객과 집단인 선수단, 반례와 정례 짝이에요.', '정의문을 끼우면 By contrast 가 대조할 앞 사례가 끊겨요.', `수영객 두 무리를 가른 ${T(id, 4)}이에요.`],
        ['반례와 정례 짝이 갈라져요.', `짝 사이에 끼우면 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:6',
        ['「팀 정의 앞에 집단 정의, 정의끼리 붙이자.」', '오 번 고른 친구들, 이랬죠. 마무리 근처가 끌렸어요.'],
        ['팀 문장의 this sense 는 바로 앞 선수단의 공동 목표를 받아요.', '여기 넣으면 they 가 네 문장 앞 심리학자까지 건너가야 하고요.', `정의끼리 붙이려 한 ${T(id, 5)}이에요.`],
        ['팀 정의는 바로 앞 선수단을 받아요.', `끝에 두면 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #39 R-INSERT ──────────────────────────────────────────────
{
  const id = 'M2309#39'
  items[id] = item(id, {
    but: '근데 화제가 같다고 아무 데나 들어가진 않아요.',
    note: {
      roles: ['given', 'claim', 'example', 'claim', 'claim', 'list', 'support', 'conclusion'],
      frame: '보안 장치 열거 → they all … burden → 주어진 문장(전화) → such calls',
      evidence: [7],
      support: [6],
      lureSpots: { 1: [2, 3], 2: [3, 4], 3: [4, 5], 4: [5, 6] },
      lureHow: {
        1: 'transactions 겹침으로 카드 사례 하나 뒤에 두어 복수 hurdles 를 채우지 못하게 했다',
        2: 'burdensome 과 hurdles 의 방향이 같다는 점으로 This obstacle 앞에 두었다',
        3: '여러 층위 예고 뒤에 곧장 붙여 총론과 각론을 갈랐다',
        4: '사기 화제가 같다는 점으로 열거와 they all 사이에 끼웠다',
      },
      pairs: {
        answer: [
          { from: 'they all inevitably add a burden', to: 'hurdles 가 받을 열거', k: '앞 고리', hook: 'back' },
          { from: 'the phone call asking', to: 'such calls 의 선행', k: '뒤 고리', hook: 'fwd' },
        ],
        lures: {
          1: [{ from: 'slightly slowed down transactions', to: '사례 하나', k: '앞 고리', kind: '낱말 겹침', keep: 'transactions' }],
          2: [{ from: 'This obstacle', to: '전화를 가리키게 됨', k: '뒤 고리', kind: '선행사 끊김', keep: 'burdensome' }],
          3: [{ from: 'applies at several levels', to: '총론 · 각론 갈림', k: '앞 고리', kind: '총론-각론 뒤바뀜', keep: 'levels' }],
          4: [{ from: 'But they all', to: '열거와 평가 갈림', k: '뒤 고리', kind: '짝 갈림', keep: 'fraudsters' }],
        },
      },
    },
    case_line: { cue: '끝 문장의 such calls 는 앞에 전화가 나와야 하는데, 주어진 문장 말고는 call 이 어디에도 없다', evidence: [7], quotes: ['such calls'] },
    open: open(
      ['「보안 얘기니까 비밀번호 나오는 근처겠지.」 이랬죠?', '여러분, 주어진 문장 첫머리와 그 안의 새 명사, 둘이 고리예요.', '이 문장엔 앞을 받는 말과 처음 나오는 명사가 하나씩 있어요.'],
      ['처음 나오는 명사를 뒤에서 누가 이미 아는 것처럼 부르는지 찾아요.', '앞을 받는 말이 무엇을 묶는지도 봐요.'],
    ),
    transform: transform(id, [
      ['sentence:7', ['끝 문장부터 봐요.', en('too many such calls'), '이런 전화.', '어떤 전화요?', '본문엔 처음이죠.']],
      ['sentence:0', ['주어진 문장이 그 전화를 내놔요.', en('the phone call asking'), '수상한 거래를 했냐고 묻는 전화.', '유일하죠.']],
      ['sentence:6', ['주어진 문장 첫머리는 장애물들 위에 더해서래요.', en('they all inevitably add a burden'), '열거를 한 줄로 묶어요.', '복수죠.']],
    ], ['열거를 묶은 문장과 such calls 사이, 두 고리가 다 걸려요.', '정답은 오 번 자리예요.']),
    pause: '앞에 나온 적 없는 전화를 이미 아는 듯 부르는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「transactions 가 겹치네, 여기다.」', '일 번 고른 친구들, 이랬죠. 불편이라는 화제도 같았어요.'],
        ['그 앞엔 카드를 칩으로 바꾼 사례 하나뿐이라 복수 hurdles 를 못 채워요.', '서비스가 너무 번거로우면 떠난다는 경고는 그 사례에서 나온 거라 둘을 못 갈라요.', `카드 사례 하나에 매달린 ${T(id, 1)}이에요.`],
        ['사례 하나로는 hurdles 를 못 채워요.', `겹침을 따라가면 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:4',
        ['「burdensome 이랑 hurdles, 방향이 같잖아.」', '이 번 고른 친구들, 이랬죠. 부담이라는 말이 이어 보였어요.'],
        ['다음 문장 This obstacle 은 번거로움을 받아요.', '사이에 넣으면 그게 전화 확인을 가리키게 돼 비밀번호 열거와 안 맞아요.', '부담의 방향만 같을 뿐 고리는 안 걸려요.', `This obstacle 을 엉뚱하게 만든 ${T(id, 2)}이에요.`],
        ['This obstacle 이 엉뚱한 걸 가리켜요.', `그 앞에 두면 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:5',
        ['「여러 층위라 했으니 전화 확인도 한 층위지.」', '삼 번 고른 친구들, 이랬죠. 예고 바로 뒤가 끌렸어요.'],
        ['여러 층위의 각론은 다음 문장, 비밀번호와 생체 인식 열거예요.', '거기 넣으면 총론과 각론이 갈리고, 장애물들 위에 더해서가 받을 열거도 아직 없어요.', `예고 바로 뒤에 붙인 ${T(id, 3)}이에요.`],
        ['받을 열거가 아직 안 나왔어요.', `예고 뒤에 두면 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:6',
        ['「fraudsters 가 나오네, 사기 의심 전화랑 같은 화제야.」', '사 번 고른 친구들, 이랬죠. 화제가 겹쳐 보였어요.'],
        ['다음 문장 they all 은 비밀번호와 생체 인식 열거를 받아요.', '사이에 넣으면 they all 이 전화나 계좌 주인 쪽으로 끌려가요.', `열거와 그 평가를 가른 ${T(id, 4)}이에요.`],
        ['they all 이 열거에서 떨어져요.', `열거 사이에 끼우면 ${T(id, 4)}이에요.`]),
    },
  })
}

// ── #40 R-SUMMARY ─────────────────────────────────────────────
{
  const id = 'M2309#40'
  items[id] = item(id, {
    but: '근데 디자이너 개성을 칭찬하는 글로 끝나지 않아요.',
    note: {
      roles: ['background', 'background', 'support', 'claim', 'claim', 'claim', 'support', 'summary'],
      frame: '작은 물건 ↔ 큰 프로젝트(A) → 팀 작업엔 조직 · 절차를 다루는 능력(B)',
      evidence: [6],
      support: [2, 3, 5],
      lureSpots: { 2: [2], 3: [6], 4: [6], 5: [2, 3] },
      lureHow: {
        2: '기술적 복잡도와 조직 · 절차라는 낱말을 비용과 체계화로 바꿨다',
        3: '앞 칸 크기는 같고, 조직과 절차를 다루는 능력을 파악하는 능력으로 약하게 바꿨다',
        4: '비용과 혁신이라는 디자인 글의 흔한 짝으로 두 칸을 다 바꿨다',
        5: '크기로 나눈 프로젝트를 목적으로, 다루는 능력을 조사로 바꿨다',
      },
      pairs: {
        answer: [
          { from: 'In larger-scale projects', to: 'size', k: '(A)' },
          { from: 'management organization and processes', to: 'coordinate', k: '(B)' },
        ],
        lures: {
          2: [{ from: 'relatively small objects', to: 'cost', k: '(A)', kind: '기준 바뀜', keep: 'systematize' }],
          3: [{ from: 'equally as relevant', to: 'identify', k: '(B)', kind: '능력 약해짐', keep: 'size' }],
          4: [{ from: 'designers’ creativity', to: 'innovate', k: '(B)', kind: '흔한 짝', keep: 'cost' }],
          5: [{ from: 'larger-scale projects', to: 'goal', k: '(A)', kind: '기준 바뀜', keep: 'investigate' }],
        },
      },
    },
    case_line: { cue: '팀으로 일하는 경우엔 management organization 이 창의성만큼 중요하다고 하니, 칸은 크기와 조직을 다루는 능력이다', evidence: [6], quotes: ['management organization'] },
    open: open(
      ['「디자이너 개성이 중요하다는 글이네.」 이랬죠?', '여러분, 요약문 두 칸은 글의 결론을 줄인 거예요.', '이 글은 처음엔 개성을 인정하다가 however 로 꺾어요.'],
      ['프로젝트를 무엇으로 가르는지가 앞 칸이에요.', '팀 작업에서 디자이너에게 무슨 능력이 필요한지가 뒤 칸이에요.'],
    ),
    transform: transform(id, [
      ['sentence:2', ['개인의 멋이 꼭 필요한 곳은', en('relatively small objects'), '작은 물건이래요.', '가구, 조명 같은 거요.']],
      ['sentence:3', [en('In larger-scale projects, however'), '큰 프로젝트는 달라요.', '크기로 갈라요.']],
      ['sentence:6', ['팀으로 일하는 경우엔', en('management organization and processes'), '조직과 절차가', '창의성만큼 중요해요.', '그걸 다뤄야죠.']],
    ], ['앞 칸은 크기, 뒤 칸은 조직과 절차를 조율하는 능력이에요.', '그래서 답은 크기와 조율하다 짝이에요.']),
    pause: '팀 작업에서 무엇이 창의성만큼 중요하다고 한 문장을 짚어 보세요',
    lures: {
      2: lure(2, 'sentence:2',
        ['「기술적 복잡도면 돈 문제지, 체계화도 절차랑 겹치고.」', '이 번 고른 친구들, 이랬죠. 낱말이 두 칸 다 그럴듯했어요.'],
        ['지문이 두 부류를 가른 기준은 작은 물건과 큰 프로젝트, 크기예요.', '비용을 말한 문장은 하나도 없어요.', `${T(id, 2)}이에요.`],
        ['가른 기준은 비용이 아니라 크기예요.', `비용으로 읽으면 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:6',
        ['「앞 칸 크기 맞고, 팀 환경을 파악한다도 무난하네.」', '삼 번 고른 친구들, 이랬죠. 앞 칸에서 걸러지지 않았어요.'],
        ['뒤 칸이 요구하는 건 파악이 아니라 조직과 절차를 다루는 능력이에요.', '창의성만큼 중요하다는 말이 바로 그 자리예요.', `${T(id, 3)}이에요.`],
        ['파악만으론 조직을 다루지 못해요.', `뒤 칸을 약하게 바꾼 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:6',
        ['「디자인이면 비용이랑 혁신이지.」', '사 번 고른 친구들, 이랬죠. 흔한 짝이라 어색하지 않았어요.'],
        ['비용을 말한 문장이 없어요.', '팀 작업에 필요하다고 든 것도 혁신이 아니라 조직과 절차예요.', '앞 칸 뒤 칸 모두 지문 밖 말이에요.', `흔한 짝에 기댄 ${T(id, 4)} 선지예요.`],
        ['두 칸 다 지문에 근거가 없어요.', `흔한 짝은 ${T(id, 4)} 선지예요.`]),
      5: lure(5, 'sentence:2',
        ['「프로젝트는 목적 따라 다르잖아, 조사도 연구 같고.」', '오 번 고른 친구들, 이랬죠. 통념이 앞 칸을 받쳤어요.'],
        ['지문이 든 예, 가구 조명 가전 생활용품은 목적이 아니라 크기로 묶여요.', '그 반대편이 큰 프로젝트고요.', `${T(id, 5)}이에요.`],
        ['예는 크기로 묶여 있어요.', `목적으로 읽으면 ${T(id, 5)}이에요.`]),
    },
  })
}

module.exports = items
