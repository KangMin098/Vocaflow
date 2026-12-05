// scripts/csat/bundle-drain/M2309/gen-d.cjs — M2309 #41~#45 item-v1 작성본(원천 input.json · 최신 발행 분석)
const { en, C, F, trap, open, transform, lure, item, bind } = require('./lib.cjs')
const T = (id, n) => trap(id, n)
const items = {}

// ── #41 X-TITLE ───────────────────────────────────────────────
{
  const id = 'M2309#41'
  items[id] = item(id, {
    but: '근데 재난이 무섭다는 글이 아니에요.',
    note: {
      roles: ['claim', 'claim', 'support', 'turn', 'support', 'support', 'conclusion', 'example'],
      evidence: [6],
      support: [0, 2],
      lureSpots: { 1: [1, 4], 2: [4], 4: [2], 5: [4] },
      lureHow: {
        1: '논지를 보강하려 인용된 여러 인물을 서로 다른 태도로 읽고 화제를 쟁점 일반으로 넓혔다',
        2: '느리다는 앞 절반은 기후 변화의 진행 방식인데 뒤 절반을 생태 운동의 역사로 바꿨다',
        4: '소설에 담기지 못하는 재난 목록을 생생한 위협이라는 반대 극성으로 바꿨다',
        5: '한 문장의 인용 출처를 사조의 흥망이라는 글 전체 화제로 넓혔다',
      },
      pairs: {
        answer: [
          { from: 'evades our imagination', to: 'The Silence of Imagination', k: '사실' },
          { from: 'significant representational challenges', to: 'in Representing Climate Change', k: '이유' },
        ],
        lures: {
          1: [{ from: 'have pointed out', to: 'Differing Attitudes', k: '관계', kind: '보강을 대립으로', keep: 'Climate Issues' }],
          2: [{ from: 'environmentalists and ecocritics', to: 'History of Ecological Movements', k: '화제', kind: '출처를 화제로', keep: 'Slow' }],
          4: [{ from: 'too “improbable”', to: 'Vivid Threats', k: '극성', kind: '극성 뒤집힘', keep: 'Disasters' }],
          5: [{ from: 'from Rachel Carson to Rob Nixon', to: 'Rise and Fall', k: '범위', kind: '출처를 사조사로', keep: 'Ecocriticism' }],
        },
      },
    },
    case_line: { cue: '기후 변화가 evades our imagination 하는 까닭을 재현하기 어려움에서 찾아, 상상이 그것을 담지 못한다고 정리한다', evidence: [6], quotes: ['evades our imagination'] },
    open: open(
      ['「태풍, 홍수, 재난이 나오네, 기후 재난 경고 글이구나.」 이랬죠?', '여러분, 제목은 필자가 거듭 돌아오는 말을 줄인 거예요.', '이 글은 소설과 상상 이야기로 시작해서 한 문장으로 이유를 봉해요.'],
      ['인물이 여럿 나오지만, 그들이 누구 말을 거드는지 봐요.', '비유가 든 제목은 풀어서 그 봉한 문장과 맞대요.'],
    ),
    transform: transform(id, [
      ['sentence:0', ['출발은 이거예요. 기후 위기는 상상의 위기래요.', en('a crisis of the imagination'), '상상이요.']],
      ['sentence:2', ['소설에 기후 변화가 없는 이유.', '재난이 일상 이야기엔 너무 그럴 법하지 않아 보여서래요.', '빠졌죠.']],
      ['sentence:6', ['그리고 이유를 한 줄로 봉해요.', en('evades our imagination'), '상상을 빠져나간대요.', en('representational challenges'), '그려 내기 어려워서요.', '담기지 않죠.']],
    ], ['상상이 침묵하는 것, 기후 변화를 그려 내는 데서요.', '그래서 제목은 기후 변화를 재현하는 데서 상상의 침묵이에요.']),
    pause: '기후 변화가 상상을 빠져나가는 이유를 한 줄로 밝힌 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「작가, 생태 비평가, 다큐 감독. 태도가 서로 다르겠지.」', '일 번 고른 친구들, 이랬죠. 이름이 많아 견주는 글로 보였어요.'],
        ['인용된 사람들은 모두 같은 논지를 거드는 쪽으로만 쓰여요.', '태도가 다르다는 문장은 하나도 없어요.', `${T(id, 1)} 선지예요.`],
        ['인물들은 서로 맞서지 않아요.', `태도 비교는 ${T(id, 1)} 선지예요.`]),
      2: lure(2, 'sentence:4',
        ['「느리지만 중요하다, 앞 절반은 딱 맞네.」', '이 번 고른 친구들, 이랬죠. 콜론 앞만 봤어요.'],
        ['콜론 뒤가 문제예요. 생태 운동의 역사.', '환경 운동가들은 논지를 받치는 인용 출처일 뿐이에요.', '느린 건 운동이 아니라 기후 변화죠.', `뒤 절반을 바꾼 ${T(id, 2)}이에요.`],
        ['느린 건 기후 변화예요.', `운동사로 읽으면 ${T(id, 2)}이에요.`]),
      4: lure(4, 'sentence:2',
        ['「태풍, 홍수, 재앙이 몰려 있잖아.」', '사 번 고른 친구들, 이랬죠. 재난 목록이 화제로 남았어요.'],
        ['그 재난들은 그럴 법하지 않아 소설에 못 담긴다고 말하는 자리예요.', '필자는 기후 변화가 눈에 잘 띄지 않는다고 해요.', `생생함으로 뒤집은 ${T(id, 4)}이에요.`],
        ['글은 눈에 안 띈다고 해요.', `생생한 위협은 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:4',
        ['「environmentalists, ecocritics 가 그대로 나오네.」', '오 번 고른 친구들, 이랬죠. 낱말의 명사형처럼 보였어요.'],
        ['그 이름들은 한 문장의 인용 출처로만 쓰여요.', '사조가 일어나고 저물었다는 시간 서술은 없어요.', `한 문장 출처를 글 전체로 키운 ${T(id, 5)}예요.`],
        ['사조의 흥망은 지문에 없어요.', `사조사로 넓히면 ${T(id, 5)}예요.`]),
    },
  })
}

// ── #42 X-VOCAB ───────────────────────────────────────────────
{
  const id = 'M2309#42'
  items[id] = item(id, {
    but: '근데 기후 변화가 빠르다는 상식으로 읽으면 놓쳐요.',
    note: {
      typeScene: { kind: 'vocab', clues: ['can be “imperceptible”', 'only occasionally producing'], need: '감지되지 않을 만큼 느리게 진행한다', word: 'rapidly', says: '빠르게 진행한다', swap: 'slowly' },
      evidence: [4],
      support: [5, 7],
      lureSpots: { 1: [1, 2], 2: [3, 2], 4: [5], 5: [7] },
      lureHow: {
        1: '문학을 다루는 글이니 소설을 옹호하리라는 짐작으로 fails 를 어색하게 보이게 했다',
        2: 'But 이 낱말 극성을 뒤집는다고 보아 extraordinary 를 반대말 자리로 읽게 했다',
        4: '앞 절 부정에 끌려 but 뒤 조건이 바뀐 것을 놓치게 했다',
        5: '사례가 무엇을 보이려는지 놓쳐 highlight 를 과장처럼 보이게 했다',
      },
      pairs: {
        answer: [
          { from: 'can be “imperceptible”', to: '감지되지 않음', k: '조건' },
          { from: 'only occasionally producing', to: '폭발적 사건은 드묾', k: '한정' },
          { from: 'rapidly', to: '느리게 쪽이어야', k: '밑줄' },
        ],
        lures: {
          1: [{ from: 'largely absent from contemporary fiction', to: 'fails 와 짝', k: '이유', kind: '주체 짐작', keep: 'fails' }],
          2: [{ from: 'does not only reveal itself', to: '범위 넓힘', k: '극성', kind: '역접 오독', keep: 'extraordinary' }],
          4: [{ from: 'accumulated impacts', to: '누적되면 보임', k: '조건', kind: '조건 놓침', keep: 'visible' }],
          5: [{ from: 'changes that occurred gradually', to: '드러내기', k: '용도', kind: '예시 대응 놓침', keep: 'highlight' }],
        },
      },
    },
    case_line: { cue: '세미콜론 앞이 imperceptible 이라 뒤는 그것을 풀어야 하니, 감지되지 않는 진행은 빠를 수 없다', evidence: [4], quotes: ['imperceptible'] },
    open: open(
      ['「기후 변화는 빠르게 진행된다, 뉴스에서 늘 듣잖아.」 이랬죠?', '여러분, 낱말 문제는 문맥이 그 낱말이 가야 할 방향을 정해요.', '상식 말고 같은 문장 안 앞뒤 말로 판단해요.'],
      ['세미콜론이나 but 같은 이음 표지가 앞뒤를 어떻게 묶는지 봐요.', '밑줄 낱말을 반대말로 바꿔 읽어서 더 자연스러우면 그게 답이에요.'],
    ),
    transform: transform(id, [
      ['sentence:4', ['세미콜론 앞부터 봐요.', en('can be “imperceptible”'), '감지되지 않는대요.', '안 보인다는 거죠.']],
      ['sentence:4', ['세미콜론 뒤는 그걸 풀어 쓰는 자리예요.', '그런데 밑줄이 빠르게래요.', '이상하죠?', '안 보이려면 느려야죠.', en('only occasionally producing'), '폭발적 사건은 가끔이래요.', '또 느림이에요.']],
    ], ['밑줄 자리엔 느리게가 와야 해요.', '그래서 쓰임이 적절하지 않은 건 (c)예요.']),
    pause: '감지되지 않는다는 말과 밑줄이 한 문장에 있는 곳을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「소설을 다루는 글인데 소설이 실패한다고?」', '일 번 고른 친구들, 이랬죠. 글이 소설 편일 줄 알았어요.'],
        ['같은 문장 주절이 인간이 기후 변화에 대응하지 못했다고 해요.', '다음 문장이 기후 변화가 요즘 소설에 거의 없다고 확인하고요.', `그 부재의 이유를 댄 자리라 ${T(id, 1)}이에요.`],
        ['소설에 없다는 말이 fails 를 받쳐요.', `주체를 짐작하면 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:3',
        ['「But 으로 시작하니 앞 말을 뒤집어야지.」', '이 번 고른 친구들, 이랬죠. But 만 보고 반대말을 찾았어요.'],
        ['앞 문장이 재난들을 그럴 법하지 않다고 했으니 비범한 사건은 그 말을 받아요.', 'But 이 뒤집는 건 그것만은 아니라는 범위예요.', `낱말 극성까지 뒤집은 ${T(id, 2)}이에요.`],
        ['But 은 범위를 넓혀요.', `낱말을 뒤집으면 ${T(id, 2)}이에요.`]),
      4: lure(4, 'sentence:5',
        ['「앞에서 관찰이 안 된다며, 그럼 뒤도 안 보여야지.」', '사 번 고른 친구들, 이랬죠. 앞 절에 끌렸어요.'],
        ['두 절을 잇는 건 but 이고 조건이 달라요.', '날마다는 안 보이고, 쌓인 영향을 마주하면 보여요.', `조건이 바뀐 걸 놓친 ${T(id, 4)}이에요.`],
        ['날마다와 쌓였을 때, 조건이 달라요.', `앞 절에 끌리면 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:7',
        ['「다큐 사진이 끝에 붙었네, 강조한다는 건 과장 같은데.」', '오 번 고른 친구들, 이랬죠. 사례의 쓸모를 놓쳤어요.'],
        ['강조의 대상이 서서히 일어난 변화예요.', '사람의 시간으로는 볼 수 없으니 몇 달 간격 사진으로 드러내는 거예요.', `사례 쓸모를 놓친 ${T(id, 5)}이에요.`],
        ['안 보이는 변화를 드러내는 쓰임이에요.', `과장으로 보면 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #43 X-ORDER ───────────────────────────────────────────────
{
  const id = 'M2309#43'
  items[id] = item(id, {
    but: '근데 However 가 있다고 바로 반전이 오진 않아요.',
    note: {
      roles: [
        'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A',
        'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B',
        'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C',
        'D', 'D', 'D', 'D', 'D', 'D', 'D',
      ],
      typeScene: {
        kind: 'chain',
        links: [
          { from: '(A)', to: '(D)', by: '장소', tail: 'finally at the National Gallery', head: 'Upon entering the National Gallery' },
          { from: '(D)', to: '(C)', by: '사건', tail: 'see his masterpiece in person', head: 'couldn’t find van Gogh’s masterpiece' },
          { from: '(C)', to: '(B)', by: '사건', tail: 'for a special exhibition', head: 'Don’t lose hope yet' },
        ],
      },
      evidence: [29],
      support: [8, 9, 21, 31],
      lureSpots: { 1: [8, 7], 2: [21, 31], 3: [31, 21], 4: [9, 29] },
      lureHow: {
        1: '좌절 뒤에만 쓰는 격려를 꿈이 이뤄진 기쁨 바로 뒤에 두었다',
        2: '모든 전시실을 다 본 장면을 입장 장면보다 앞에 두었다',
        3: '못 찾은 뒤 다시 입장하는 것으로 읽어 그림 소개보다 그 그림을 찾는 장면을 앞세웠다',
        4: '두 단락의 같은 그림 이름에 끌려 특별전 소개보다 그 특별전을 묻는 말을 앞세웠다',
      },
      pairs: {
        answer: [
          { from: 'Upon entering the National Gallery', to: '(A) 도착 → (D) 입장', k: '고리', hook: 'fwd' },
          { from: 'after searching all the exhibition rooms', to: '(D) 기대 → (C) 못 찾음', k: '고리', hook: 'fwd' },
          { from: 'Which gallery is the special exhibition', to: '(C) 특별전 → (B) 어디서', k: '고리', hook: 'back' },
        ],
        lures: {
          1: [{ from: 'Don’t lose hope yet!', to: '기쁨 뒤 격려', k: '감정', kind: '꺾임 없는 격려', keep: 'Sunflowers' }],
          2: [{ from: 'However, after searching', to: '입장 전 수색', k: '때', kind: '시간 거꾸로', keep: 'However' }],
          3: [{ from: 'van Gogh’s masterpiece', to: '소개 전 찾기', k: '인물', kind: '첫 등장 앞섬', keep: '(C) 첫 자리' }],
          4: [{ from: 'the special exhibition', to: '소개 전 정관사', k: '사건', kind: '낱말 겹침', keep: '(D) 첫 자리' }],
        },
      },
    },
    case_line: { cue: 'a special exhibition 으로 그림이 빌려 갔다는 좌절이 먼저 나와야 그 특별전이 어디냐는 격려의 물음이 이어진다', evidence: [29], quotes: ['a special exhibition'] },
    open: open(
      ['「(C) 에 However 가 있네, 들뜬 (A) 바로 뒤에 반전이겠다.」 이랬죠?', '여러분, 이야기 단락은 사건이 일어난 차례로 서요.', '두 사람이 미술관 앞에 막 도착한 데서 이야기가 시작해요.'],
      ['단락마다 첫 문장이 어디에 있는 사람의 말인지 봐요. 밖인지, 안인지.', 'the 가 붙은 말은 앞에서 처음 소개됐는지 확인해요.'],
    ),
    transform: transform(id, [
      ['sentence:31', ['도착 다음은 입장이에요.', en('Upon entering the National Gallery'), '들어서자마자.', '먼저 갈 곳이 있대요.']],
      ['sentence:21', ['그다음 장면.', en('after searching all the exhibition rooms'), '다 뒤졌는데 없대요.', '입장 뒤라야 하죠.']],
      ['sentence:29', ['앱을 보니', en('for a special exhibition'), '다른 곳에 빌려 갔대요.', '좌절이에요.']],
      ['sentence:9', ['이 물음이 그걸 받아요.', en('Which gallery is the special exhibition'), '그 특별전.', '정관사예요.', '격려도 붙고요.']],
    ], ['도착, 입장, 못 찾음, 그리고 다음 계획.', '그래서 순서는 (D), (C), (B)예요.']),
    pause: '그림이 다른 곳에 있다는 사실이 처음 나온 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:8',
        ['「아직 희망을 잃지 마, 들뜬 대화가 이어지는 거네.」', '일 번 고른 친구들, 이랬죠. 격려가 기쁨 뒤에도 붙을 것 같았어요.'],
        ['희망을 잃지 말라는 말은 희망이 꺾인 뒤에만 써요.', '꺾이는 장면은 그림이 없다는 탄식이에요. 도착 장면은 기쁨뿐이고요.', `${T(id, 1)}이에요.`],
        ['격려가 받을 좌절이 없어요.', `기쁨 뒤 격려는 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:21',
        ['「However 가 앞 기대를 꺾으니 바로 반전이지.」', '이 번 고른 친구들, 이랬죠. However 를 표지로 봤어요.'],
        ['그 문장은 이미 모든 전시실을 다 돌아본 뒤예요.', '입장하는 장면은 들어서자마자로 시작하는 단락에 있어요.', `${T(id, 2)}이에요.`],
        ['전시실 수색은 입장 뒤예요.', `수색을 앞세우면 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:31',
        ['「못 찾고 나서 다시 들어가 다른 그림을 보는 거 아냐?」', '삼 번 고른 친구들, 이랬죠. 장면을 이어 붙였어요.'],
        ['들어서자마자는 처음 들어가는 순간이에요.', '찾지 못한 그 걸작도 입장 단락에서 해바라기로 먼저 소개돼야 해요.', `${T(id, 3)}이에요.`],
        ['그 걸작은 입장 단락에서 소개돼요.', `소개 전에 찾으면 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:9',
        ['「두 단락에 다 Sunflowers 가 있네, 이어지는 거다.」', '사 번 고른 친구들, 이랬죠. 같은 그림 이름에 끌렸어요.'],
        ['그 특별전이라는 정관사는 앞에 특별전이 소개돼야 해요.', '소개는 앱을 확인하고 탄식하는 단락에만 있어요. 입장 단락은 아직 기대에 차 있고요.', `${T(id, 4)}이에요.`],
        ['특별전 소개가 먼저 와야 해요.', `이름만 따라가면 ${T(id, 4)}이에요.`]),
    },
  })
}

// ── #44 X-REFER ───────────────────────────────────────────────
{
  const id = 'M2309#44'
  items[id] = item(id, {
    but: '근데 따옴표 안 you 는 말하는 사람이 아니에요.',
    note: {
      typeScene: {
        kind: 'refer',
        marks: [
          { n: 'a', word: 'Your', act: '꿈이 이뤄짐 — 레일라가 말을 건 상대', owner: 'Emilia' },
          { n: 'b', word: 'you', act: '렘브란트 그림을 보고 싶어 함 — 에밀리아가 말을 건 상대', owner: 'Layla', odd: true },
          { n: 'c', word: 'you', act: '공지를 놓침 — 레일라가 말을 건 상대', owner: 'Emilia' },
          { n: 'd', word: 'I', act: '확인 안 한 걸 후회 — 앱을 본 사람', owner: 'Emilia' },
          { n: 'e', word: 'She', act: '손을 잡고 끌고 감 — 먼저 갈 곳을 아는 사람', owner: 'Emilia' },
        ],
      },
      evidence: [17],
      accept_evidence: [17, 18],
      support: [7, 25, 27, 31],
      lureSpots: { 1: [7, 6], 3: [25, 27], 4: [28, 30], 5: [32, 31] },
      lureHow: {
        1: '인용을 여는 문장의 주어 Layla 를 소유격 Your 의 임자로 잡게 했다',
        3: '밑줄 문장에서 가장 가까운 주어 Layla 를 you 로 잡게 했다',
        4: '바로 앞 인용의 화자 Layla 를 다음 인용의 I 로 이어 읽게 했다',
        5: '같은 문장 안 목적어 Layla 를 주어 She 로 잡게 했다',
      },
      pairs: {
        answer: [
          { from: 'Emilia, now relieved, responded', to: '화자 = 에밀리아', k: '화자' },
          { from: 'Let’s do that first, Layla!', to: 'you = 레일라', k: '청자' },
        ],
        lures: {
          1: [{ from: 'Layla laughed and responded', to: 'Your = 에밀리아', k: '화자', kind: '화자 청자 바뀜', keep: 'Your' }],
          3: [{ from: 'Layla kept calm and said', to: 'you = 에밀리아', k: '청자', kind: '가까운 주어 따라감', keep: 'you' }],
          4: [{ from: 'Emilia checked it quickly', to: 'I = 에밀리아', k: '화자', kind: '단락 경계 화자', keep: 'I' }],
          5: [{ from: 'grabbed Layla’s hand', to: 'She = 에밀리아', k: '행동 주인', kind: '목적어를 주어로', keep: 'Layla' }],
        },
      },
    },
    case_line: { cue: '에밀리아가 말하는 인용 안 you 는 듣는 사람이고, 바로 Layla 를 이름으로 불러 그 사람이 레일라로 닫힌다', evidence: [17, 18], quotes: ['Layla'] },
    open: open(
      ['「you 니까 그 문장에 나온 사람이겠지.」 이랬죠?', '여러분, 따옴표 안의 I 는 말하는 사람, you 는 듣는 사람이에요.', '그래서 밑줄마다 누가 누구에게 하는 말인지부터 정해요.'],
      ['인용을 여는 문장의 주어가 화자예요.', '청자는 대화 상대예요. 이름을 부르면 그걸로 확정해요.'],
    ),
    transform: transform(id, [
      ['sentence:17', ['밑줄이 든 인용을 여는 말을 봐요.', en('Emilia, now relieved, responded'), '화자는 에밀리아.', '그럼 you 는?', '상대죠.']],
      ['sentence:18', ['같은 인용 안에서 이름을 불러요.', en('Let’s do that first, Layla!'), '레일라래요.', '닫혔어요.']],
      ['sentence:25', ['나머지도 같은 식이에요. 레일라가 말한 you, 앱을 본 에밀리아의 I.', '손을 끄는 She 도 에밀리아예요.', '다 그쪽이죠.']],
    ], ['넷은 에밀리아, 하나만 레일라예요.', '그래서 가리키는 대상이 다른 건 (b)예요.']),
    pause: '밑줄 인용을 누가 여는지 보이는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:7',
        ['「Layla 가 말했으니 Your 도 Layla 거.」', '일 번 고른 친구들, 이랬죠. 여는 문장 주어를 그대로 가져왔어요.'],
        ['인용 안 2인칭은 늘 듣는 사람이에요.', '바로 앞에서 마침내 미술관이라고 외친 건 에밀리아고, 레일라는 대답하는 쪽이에요.', `${T(id, 1)}이에요.`],
        ['Your 는 듣는 에밀리아의 것이에요.', `여는 주어를 임자로 잡으면 ${T(id, 1)}이에요.`]),
      3: lure(3, 'sentence:25',
        ['「바로 앞 주어가 Layla, 그러니 you 도.」', '삼 번 고른 친구들, 이랬죠. 가장 가까운 이름을 잡았어요.'],
        ['말하는 쪽이 레일라니까 you 는 그 반대편이에요.', '바로 뒤에 에밀리아가 앱을 확인해요. 지시를 받은 쪽이죠.', `${T(id, 3)}이에요.`],
        ['앱을 확인한 에밀리아가 you 예요.', `가까운 이름을 따라가면 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:28',
        ['「앞 인용이 Layla 였으니 이 I 도 Layla.」', '사 번 고른 친구들, 이랬죠. 화자를 그대로 이어 갔어요.'],
        ['그 사이에 에밀리아가 앱을 확인하고 한숨 쉬어요. 화자가 바뀌었어요.', '확인 안 한 걸 후회하는 건 앱을 본 사람이고요.', `${T(id, 4)}이에요.`],
        ['한숨 쉰 에밀리아가 I 예요.', `화자를 이어 가면 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:32',
        ['「Layla 가 문장에 있잖아, She 가 Layla 지.」', '오 번 고른 친구들, 이랬죠. 같은 문장 이름을 붙였어요.'],
        ['레일라는 손을 잡히고 끌려가는 목적어로만 나와요.', '앞 문장에서 먼저 갈 곳을 아는 건 에밀리아고, 그 그림도 에밀리아가 좋아하는 거예요.', `${T(id, 5)}이에요.`],
        ['레일라는 끌려가는 쪽이에요.', `목적어를 주어로 잡으면 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #45 X-FACT ────────────────────────────────────────────────
{
  const id = 'M2309#45'
  items[id] = item(id, {
    but: '근데 기차 얘기에서 때를 나타내는 말 하나를 놓치기 쉬워요.',
    note: {
      typeScene: {
        kind: 'fact',
        rows: [
          { choice: '①', part: '때 · 장소', text: 'European summer trip', ok: true },
          { choice: '②', part: '주체', text: 'Layla stated … Why don’t we take it?', ok: true },
          { choice: '③', part: '때', text: 'after lunch', ok: false },
          { choice: '④', part: '대상', text: 'Sunflowers isn’t here!', ok: true },
          { choice: '⑤', part: '대상', text: 'Emilia’s favorite painting', ok: true },
        ],
      },
      evidence: [19],
      support: [17],
      lureSpots: { 1: [1], 2: [13, 16], 4: [28], 5: [33] },
      lureHow: {
        1: '런던과 리버풀만 나와 유럽 여행이 크게 들리게 했지만 원문이 여행을 유럽 여름 여행으로 규정한다',
        2: '리버풀을 먼저 말한 에밀리아에게 제안을 붙이게 했지만 제안 화자는 레일라다',
        4: '없었다에 맞는 낱말이 원문에 그대로 없어 망설이게 했지만 못 찾음과 대여가 함께 없음을 확정한다',
        5: '근거가 뒤쪽 단락에 있어 못 찾게 했지만 가장 좋아하는 그림이라는 문장이 있다',
      },
      pairs: {
        answer: [
          { from: 'after lunch', to: '점심 식사 전에', k: '때' },
          { from: 'we can catch the next train', to: '기차를 타자', k: '행동' },
        ],
        lures: {
          1: [{ from: 'European summer trip', to: '유럽 여행 중', k: '때 · 장소', kind: '참 진술', keep: '유럽' }],
          2: [{ from: 'Why don’t we take it?', to: 'Layla 가 제안', k: '주체', kind: '참 진술', keep: 'Liverpool' }],
          4: [{ from: 'Sunflowers isn’t here!', to: '없었다', k: '대상', kind: '참 진술', keep: 'Sunflowers' }],
          5: [{ from: 'Emilia’s favorite painting', to: '좋아했다', k: '대상', kind: '참 진술', keep: 'van Gogh' }],
        },
      },
    },
    case_line: { cue: '에밀리아는 렘브란트를 먼저 보고 after lunch 에 다음 기차를 타자고 해, 기차 탈 때를 점심 뒤로 미룬다', evidence: [19], quotes: ['after lunch'] },
    open: open(
      ['「누가 한 말인지만 맞으면 되겠다.」 이랬죠?', '여러분, 일치 선지는 지문 진술의 한 성분만 바꿔요.', '주체, 대상, 행동, 때를 하나씩 따로 맞대요.'],
      ['선지 말 하나하나를 지문 문장 하나에 대요.', '특히 전, 후, 처음, 마지막 같은 때 말은 그대로 옮겨 왔는지 봐요.'],
    ),
    transform: transform(id, [
      ['sentence:17', ['리버풀 가는 기차 얘기가 나오자 에밀리아가 말해요.', '렘브란트부터 보자고요.', '순서를 정하죠.']],
      ['sentence:19', ['그다음이에요.', en('after lunch'), '점심 먹고 나서.', '그때 다음 기차를 타재요.', '뒤예요.', '전이 아니죠.']],
    ], ['화자와 행동은 맞는데 때가 뒤집혔어요.', '그래서 적절하지 않은 건 점심 식사 전에 타자고 했다는 선지예요.']),
    pause: '에밀리아가 기차 탈 때를 정한 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「런던이랑 리버풀만 나오는데 유럽 여행? 너무 큰데.」', '일 번 고른 친구들, 이랬죠. 영국 안에서만 움직였거든요.'],
        ['도착 단락에 여행 자체를 유럽 여름 여행이라고 적어 둬요.', '둘째 날이라는 말까지 붙어 있죠.', `참인데 크게 들린 ${T(id, 1)}이에요.`],
        ['원문이 유럽 여름 여행이라고 해요.', `크게 들려도 참이라 ${T(id, 1)} 선지는 답이 아니에요.`]),
      2: lure(2, 'sentence:16',
        ['「리버풀을 먼저 말한 건 Emilia 잖아.」', '이 번 고른 친구들, 이랬죠. 지명이 처음 나온 자리를 기억했어요.'],
        ['제안하는 말은 레일라가 해요. 기차로 두 시간, 다음 기차를 타자고.', '제안 화자가 레일라로 적혀 있어요.', `제안자를 바꿔 본 ${T(id, 2)}이에요.`],
        ['타자고 제안한 건 레일라예요.', `지명만 기억하면 ${T(id, 2)}이에요.`]),
      4: lure(4, 'sentence:28',
        ['「없었다는 말이 지문에 딱 없는데.」', '사 번 고른 친구들, 이랬죠. 같은 낱말을 찾았어요.'],
        ['모든 전시실을 뒤져도 못 찾았고, 다른 미술관에 빌려 갔대요.', '두 말이 함께 그림이 없었다를 확정해요.', `낱말이 달라 흔들린 ${T(id, 4)}이에요.`],
        ['못 찾음과 대여가 없음을 확정해요.', `낱말만 찾으면 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:33',
        ['「좋아했다는 근거가 어디 있지?」', '오 번 고른 친구들, 이랬죠. 근거를 못 찾았어요.'],
        ['입장 단락에 가장 좋아하는 그림이었고 화가가 되게 해 준 그림이래요.', '밝은 색과 빛을 사랑했다는 말도 있어요.', `근거 단락을 지나친 ${T(id, 5)}이에요.`],
        ['입장 단락이 선호를 확정해요.', `근거를 지나치면 ${T(id, 5)}이에요.`]),
    },
  })
}

module.exports = items
