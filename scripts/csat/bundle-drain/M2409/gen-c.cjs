// scripts/csat/bundle-drain/M2409/gen-c.cjs — M2409 #31~#37 item-v1 작성본(원천 input.json · 최신 발행 분석)
const { en, trap, open, transform, lure, item } = require('./lib.cjs')
const items = {}

// ── #31 R-BLANK ───────────────────────────────────────────────
{
  const id = 'M2409#31'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 차 이야기가 아니라 여가 이야기예요.',
    note: {
      gate: {
        stack: '교외 이주 · 자가용 의존 · 대중교통 쇠퇴 → 여가가 집 · 동네로 좁혀짐',
        frame: 'a ___ of leisure',
        flips: false,
        answer: { piece: '사유화', through: '변화와 함께 여가가 개인의 공간으로 들어왔다', agree: true },
        lures: {
          1: { piece: '몰락', through: '변화와 함께 여가가 몰락했다', agree: false },
          2: { piece: '획일화', through: '변화와 함께 여가가 서로 똑같아졌다', agree: false },
          3: { piece: '복원', through: '변화와 함께 여가가 예전으로 돌아왔다', agree: false },
          5: { piece: '맞춤화', through: '변화와 함께 여가가 각자 취향에 맞춰졌다', agree: false, vocab: true },
        },
      },
      roles: ['background', 'support', 'support', 'blank', 'claim', 'example', 'example'],
      evidence: [4],
      support: [1],
      lureSpots: { 1: [2], 2: [4], 3: [0], 5: [4] },
      lureHow: {
        1: '대중교통의 쇠퇴를 여가의 몰락으로 주어를 옮겼다',
        2: '교외 주택과 텔레비전이라는 소재에서 여가가 똑같아졌다는 인상을 끌어왔다',
        3: '새로 생긴 변화를 예전으로 돌아간 복원으로 뒤집었다',
        5: '자기 집이라는 말을 각자 취향에 맞춘 여가로 옮겼다',
      },
      pairs: {
        answer: [
          { from: 'centered around the home', to: 'privatization', k: '근거' },
          { from: 'With all of these changes', to: '변화가 여가를 사적인 쪽으로', k: '빈칸 틀', lid: 'a ___ of leisure' },
          { from: 'to private cars', to: '공에서 사로', k: '뒷받침' },
        ],
        lures: {
          1: [{ from: 'loss of public transportation', to: 'downfall', k: '대상', kind: '대상 바뀜', keep: 'decline' }],
          2: [{ from: '장소가 옮겨 감', to: 'uniformity', k: '관계', kind: '지문 밖 인상', keep: 'suburban' }],
          3: [{ from: '새로 생긴 변화', to: 'restoration', k: '방향', kind: '방향 뒤집힘', keep: 'post-World War II' }],
          5: [{ from: 'their own homes', to: 'customization', k: '대상', kind: '낱말 뜻 옮김', keep: 'own' }],
        },
      },
    },
    case_line: { cue: 'these changes 가 묶은 교외화와 자가용 의존이 여가를 centered around the home 으로 집 안에 모았다', evidence: [3, 4], quotes: ['these changes', 'centered around the home'] },
    open: open(
      ['「전후 교외 이야기네, 차가 많아졌대.」 이랬죠?', '여러분, 빈칸 문장은 앞의 변화를 한데 묶으라는 말로 시작해요.', '교외, 자가용, 대중교통의 쇠퇴예요.'],
      ['그 변화들이 여가를 어느 쪽으로 데려갔는지는 빈칸 바로 뒤 문장이 말해요.', '여가가 어디에서 이뤄지게 됐는지 장소를 따라가요.', '선지를 빈칸에 넣어 그 장소 이야기와 같은 뜻인지 봐요.'],
    ),
    transform: transform(id, [
      ['sentence:4', ['빈칸 뒤 문장을 봐요. 집을 가진 사람이 늘고, 안은 넓고 마당은 예뻐요.', en('centered around the home'), '여가가 집을 중심으로, 넓어 봐야 동네로 모였대요.']],
      ['sentence:1', ['앞에서 같은 축을 미리 깔아 뒀어요.', en('from primary dependence on public transportation'), '대중교통에서 개인 차로 옮겨 갔다. 공적인 것에서 사적인 것으로요.']],
    ], ['그래서 빈칸은 여가가 사적인 공간으로 들어온 것, 사유화예요.', '텔레비전 시청이 그 집 안 여가의 대표 장면이고요.']),
    pause: '여가가 어디로 모였는지 말한 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「쇠퇴, 사라짐. 지문에 그대로 있잖아.」', '일 번 고른 친구들, 이랬죠. 쇠퇴라는 말이 바로 앞에 있었어요.'],
        ['그런데 쇠퇴한 건 대중교통이지 여가가 아니에요.', '여가는 사라지지 않고 집으로 자리를 옮겼어요. 텔레비전을 보면서요.', `주어를 바꿔 낱말만 옮겨 온 ${T(1)}이에요.`],
        ['몰락한 건 대중교통이에요.', `여가에 붙이면 ${T(1)}이에요.`]),
      2: lure(2, 'sentence:4',
        ['「교외 주택이 다 비슷하고 다들 텔레비전 보니까, 똑같아졌겠지.」', '이 번 고른 친구들, 이랬죠. 상식적인 인상이 그럴듯했어요.'],
        ['지문에는 여가가 서로 비슷해졌다는 비교가 없어요.', '집과 마당, 장소가 옮겨 갔다는 말뿐이에요.', `인상으로 채운 ${T(2)}이에요.`],
        ['비슷해졌다는 비교는 지문에 없어요.', `인상으로 채우면 ${T(2)}이에요.`]),
      3: lure(3, 'sentence:0',
        ['「전쟁 뒤니까 회복, 복원이 어울리네.」', '삼 번 고른 친구들, 이랬죠. 시대 배경에 낱말을 맞췄어요.'],
        ['빈칸 문장이 묶는 건 새로 생긴 변화예요. 교외, 자가용, 대중교통의 상실.', '예전으로 돌아갔다는 말은 그 상실과 정면으로 부딪혀요.', `방향을 거꾸로 잡은 ${T(3)}이에요.`],
        ['묶이는 건 새 변화예요.', `되돌아갔다고 하면 ${T(3)}이에요.`]),
      5: lure(5, 'sentence:4',
        ['「자기 집, 자기 마당. 자기 것이니까 맞춤이겠지.」', '오 번 고른 친구들, 이랬죠. 자기 것이라는 느낌을 맞춤으로 옮겼어요.'],
        ['지문에는 여가를 각자 취향에 맞춘다는 말이 없어요.', '마지막 문장은 오히려 극장과 비슷한 오락을 집에서 본다고 해요. 내용은 같다는 거죠.', `장소 이야기를 취향 이야기로 바꾼 ${T(5)}이에요.`],
        ['좁혀진 건 장소지 취향이 아니에요.', `맞춤으로 옮기면 ${T(5)}이에요.`]),
    },
  })
}

// ── #32 R-BLANK ───────────────────────────────────────────────
{
  const id = 'M2409#32'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 태그가 다 해 주는 건 아니에요.',
    note: {
      gate: {
        stack: '태그는 사물 이름만 붙인다 → 누가 무엇을 하는지는 빠진다',
        frame: 'tags aren’t',
        flips: true,
        note: '부정문 — 태그가 해내지 못하는 일이 빈칸',
        answer: { piece: '벌어지는 일의 포괄적 묘사', through: '태그는 그림 속에서 벌어지는 일을 다 그려 주지 못한다', agree: true },
        lures: {
          1: { piece: '개별 사물을 찾게 해 주는 낱말', through: '태그는 사물을 찾게 해 주지 못한다', agree: false },
          3: { piece: '그림으로 정보를 분류하는 믿을 만한 자원', through: '태그는 믿을 만한 분류 자원이 아니다', agree: false, vocab: true },
          4: { piece: '낱말 순서를 정리하는 수단', through: '태그는 낱말 순서를 정하지 못한다', agree: false },
          5: { piece: '비슷한 그림을 거르는 필터', through: '태그는 비슷한 그림을 거르지 못한다', agree: false },
        },
      },
      roles: ['background', 'claim', 'support', 'support', 'support', 'blank', 'claim', 'example'],
      evidence: [6],
      support: [7],
      lureSpots: { 1: [4, 7], 3: [4], 4: [2, 4], 5: [1] },
      lureHow: {
        1: '태그가 실제로 해내는 사물 이름 붙이기를 부정문 빈칸에 넣어 못 하는 일로 뒤집었다',
        3: '태그를 만드는 수단인 분류를 태그가 못 하는 일처럼 가져왔다',
        4: '거듭 나온 낱말을 두고 지문에 없는 낱말 순서로 넘어갔다',
        5: '이미지 검색에서 떠오르는 비슷한 그림 거르기를 끌어왔다',
      },
      pairs: {
        answer: [
          { from: 'who is doing what', to: 'what is happening in an image', k: '근거' },
          { from: 'But tags aren’t', to: '태그가 못 하는 일', k: '빈칸 틀', lid: 'tags aren’t' },
          { from: 'leaves out the information', to: '빠진 장면', k: '뒷받침' },
        ],
        lures: {
          1: [{ from: 'object detection methods', to: 'identify an individual object', k: '방향', kind: '해내는 일을 못 하는 일로', keep: 'object' }],
          3: [{ from: 'image classification', to: 'categorizing information', k: '대상', kind: '수단을 결여로', keep: 'classification' }],
          4: [{ from: 'search using words', to: 'sequential order of words', k: '대상', kind: '지문 밖 화제', keep: 'words' }],
          5: [{ from: 'finding what you want', to: 'sorting similar images', k: '대상', kind: '지문 밖 기능', keep: 'image' }],
        },
      },
    },
    case_line: { cue: 'tags don’t capture this 가 가리키는 것은 누가 무엇을 하는지, 곧 그림 속에서 벌어지는 일이다', evidence: [6], quotes: ['tags don’t capture this'] },
    open: open(
      ['「태그 이야기네, 그림에 낱말을 붙인대.」 이랬죠?', '여러분, 빈칸 문장이 But 으로 시작하는 부정문이에요.', '그러니 빈칸에는 태그가 해내지 못하는 일이 들어가요.'],
      ['앞쪽은 태그를 만드는 방법이 꽤 간단하다고 설명해요.', '빈칸 뒤 문장이 태그에 무엇이 빠졌는지 말해요.', '선지를 넣어 그 빠진 것과 같은 말인지 봐요.'],
    ),
    transform: transform(id, [
      ['sentence:6', [en('It matters who is doing what'), '누가 무엇을 하고 있는지가 중요하대요.', en('tags don’t capture this'), '그런데 태그는 그걸 못 담는대요.']],
      ['sentence:7', ['고양이 예시가 같은 빈틈을 보여 줘요.', '고양이, 거리, 쓰레기통, 생선 뼈. 사물 이름은 다 붙었어요.', '그런데 고양이가 쓰레기통에서 생선 뼈를 끌어내고 있다는 장면은 빠졌대요.']],
    ], ['그러니 태그는 그림 속에서 벌어지는 일을 빠짐없이 말해 주지 못해요.', '부정문 빈칸이라 못 하는 일이 정답이에요.']),
    pause: '태그에 무엇이 빠졌는지 말한 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:4',
        ['「사물을 찾아 낱말을 붙인다, 지문 그대로네.」', '일 번 고른 친구들, 이랬죠. 사물 탐지라는 말이 바로 앞에 있었어요.'],
        ['그건 태그가 실제로 해내는 일이에요. 고양이도 거리도 제대로 붙었죠.', '해내는 일을 못 한다는 부정문 자리에 넣으면 거꾸로 돼요.', `할 수 있는 일을 못 한다로 뒤집은 ${T(1)}이에요.`],
        ['사물 이름 붙이기는 태그가 해내는 일이에요.', `못 한다고 넣으면 ${T(1)}이에요.`]),
      3: lure(3, 'sentence:4',
        ['「분류라는 말이 앞에 있었어, 분류 자원이 맞겠지.」', '삼 번 고른 친구들, 이랬죠. 이미지 분류라는 낱말이 겹쳤어요.'],
        ['분류는 태그를 만드는 수단으로 나왔어요. 태그가 못 하는 일이 아니에요.', '믿을 만한지 아닌지를 따진 문장도 없고요.', `낱말만 끌어온 ${T(3)}이에요.`],
        ['분류는 태그를 만드는 수단이에요.', `낱말만 맞추면 ${T(3)}이에요.`]),
      4: lure(4, 'sentence:2',
        ['「낱말로 검색하고, 낱말로 태그한다. 낱말 순서 얘기구나.」', '사 번 고른 친구들, 이랬죠. 낱말이 거듭 나와서 화제처럼 보였어요.'],
        ['지문의 낱말은 검색어와 태그일 뿐, 순서가 문제된 적은 없어요.', '차례나 순서를 뜻하는 표현이 한 번도 없죠.', `화제와 상관없는 쪽으로 간 ${T(4)}이에요.`],
        ['순서 이야기는 지문에 없어요.', `낱말 반복에 끌리면 ${T(4)} 선지예요.`]),
      5: lure(5, 'sentence:1',
        ['「이미지 검색이면 비슷한 그림 거르는 기능이지.」', '오 번 고른 친구들, 이랬죠. 익숙한 검색 기능이 떠올랐어요.'],
        ['지문이 말한 어려움은 원하는 걸 찾는 거예요.', '그 어려움을 누가 무엇을 하는지로 좁혀 가죠. 비슷한 그림 구별은 다룬 적이 없어요.', `아는 기능을 들여온 ${T(5)}이에요.`],
        ['비슷한 그림 거르기는 지문에 없어요.', `익숙한 기능을 넣으면 ${T(5)}이에요.`]),
    },
  })
}

// ── #33 R-BLANK ───────────────────────────────────────────────
{
  const id = 'M2409#33'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 이 글은 유전 법칙을 설명하지 않아요.',
    note: {
      gate: {
        stack: '좋은 혁신 = 아는 것에서 한 걸음 → 멘델은 너무 앞섰다가 과학이 따라옴',
        frame: 'Now his insights',
        flips: false,
        answer: { piece: '한 걸음 거리', through: '이제 그의 통찰은 딱 한 걸음 떨어져 있었다', agree: true },
        lures: {
          1: { piece: '현대 문제를 따라잡음', through: '이제 그의 통찰이 문제를 따라잡았다', agree: false },
          2: { piece: '더 많은 물음을 낳음', through: '이제 그의 통찰이 물음을 더 낳았다', agree: false },
          3: { piece: '과거와 현재를 다 다룸', through: '이제 그의 통찰이 과거와 현재를 다 다뤘다', agree: false },
          5: { piece: '대중의 인정을 되찾음', through: '이제 그의 통찰이 대중의 인정을 되찾았다', agree: false, vocab: true },
        },
      },
      roles: ['claim', 'claim', 'support', 'example', 'example', 'example', 'blank', 'example'],
      evidence: [1],
      support: [5],
      lureSpots: { 1: [2], 2: [5], 3: [4], 5: [3, 4] },
      lureHow: {
        1: '시대가 따라잡는다는 catches up 을 통찰이 따라잡았다로 주체를 바꿨다',
        2: '이미 있던 물음에 답한 통찰을 물음을 더 낳은 원인으로 돌렸다',
        3: '당대 문제를 설명하지 못한 이론을 과거와 현재를 다 다뤘다로 넓혔다',
        5: '받아들여진 적 없는 이론에 인정을 되찾았다를 붙이고 주체를 대중으로 바꿨다',
      },
      pairs: {
        answer: [
          { from: 'only the next step', to: 'only one step away', k: '근거' },
          { from: 'Now his insights', to: '이제는 기준 안', k: '빈칸 틀', lid: 'Now his insights' },
          { from: 'faced the urgent questions', to: '과학이 따라옴', k: '뒷받침' },
        ],
        lures: {
          1: [{ from: 'supporting ideas catches up', to: 'caught up to modern problems', k: '주체', kind: '주체 바뀜', keep: 'catch up' }],
          2: [{ from: 'faced the urgent questions', to: 'raised even more questions', k: '순서', kind: '인과 뒤집힘', keep: 'questions' }],
          3: [{ from: 'did not explain the problems', to: 'addressed past and current topics', k: '범위', kind: '범위 키움', keep: 'topics' }],
          5: [{ from: 'ignored for 35 years', to: 'regained acceptance of the public', k: '대상', kind: '낱말 뜻 · 주체 바뀜', keep: 'accepted' }],
        },
      },
    },
    case_line: { cue: '글머리의 only the next step 기준에 맞춰, 과학이 물음을 마주한 뒤 멘델의 발상이 한 걸음 거리로 들어왔다', evidence: [1, 5], quotes: ['only the next step'] },
    open: open(
      ['「멘델 이야기, 유명한 유전 법칙이네.」 이랬죠?', '여러분, 사례로 넘어가기 전에 이 글은 좋은 발명의 기준부터 세워요.', '너무 앞선 발명은 쓸모가 없대요.'],
      ['멘델 사례는 그 기준의 어느 쪽에 서 있다가 어디로 옮겨 가는지 봐요.', '빈칸 문장은 Now 로 시작해요. 수십 년 뒤 무엇이 달라졌는지가 열쇠예요.', '선지를 넣어 그 기준과 같은 말인지 맞대요.'],
    ),
    transform: transform(id, [
      ['sentence:1', [en('only the next step'), '이상적인 혁신은 아는 것에서 딱 한 걸음만 연대요.', en('move forward one hop'), '문화가 한 칸 뛰어 따라오게 한다는 거죠.']],
      ['sentence:5', ['멘델은 처음엔 그 기준 밖이었어요. 앞선 사람들조차 닿을 수 없었대요.', '그런데 수십 년 뒤 과학이 멘델이 답할 수 있는 급한 물음을 마주했어요.', '이제 그 발상은 아는 것에서 한 걸음 거리가 된 거예요.']],
    ], ['그래서 빈칸은 딱 한 걸음 떨어져 있었다예요.', '곧이어 세 과학자가 따로따로 멘델을 다시 찾아냈다는 것도 그 증거고요.']),
    pause: '좋은 혁신의 기준을 세운 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「따라잡는다, 지문에 그 동사가 있었어.」', '일 번 고른 친구들, 이랬죠. 동사가 그대로 보였거든요.'],
        ['그 문장에서 따라잡는 쪽은 뒷받침하는 생각의 생태계, 곧 시대예요.', '빈칸 문장 주어는 멘델의 통찰이죠. 따라잡힌 쪽이 따라잡은 쪽이 됐어요.', `누가 따라잡는지 바꾼 ${T(1)}이에요.`],
        ['따라잡는 건 시대예요.', `통찰을 주어로 세우면 ${T(1)}이에요.`]),
      2: lure(2, 'sentence:5',
        ['「재발견이 새 연구의 출발이니까, 물음을 더 낳았겠지.」', '이 번 고른 친구들, 이랬죠. 결말을 시작으로 읽었어요.'],
        ['바로 앞 문장을 봐요. 과학이 이미 급한 물음을 마주했고, 멘델이 거기 답할 수 있었대요.', '물음이 먼저고 통찰은 답하는 쪽이에요.', `물음과 답의 순서를 뒤집은 ${T(2)}이에요.`],
        ['물음이 먼저, 멘델은 답이에요.', `순서를 뒤집으면 ${T(2)}이에요.`]),
      3: lure(3, 'sentence:4',
        ['「옛 이론이 수십 년 뒤에도 통했으니, 과거와 현재를 다 다룬 거네.」', '삼 번 고른 친구들, 이랬죠. 오래 살아남은 걸 크게 부풀렸어요.'],
        ['멘델이 무시당한 까닭을 봐요. 당대 생물학자들의 문제를 설명하지 못했대요.', '과거 문제는 다루지 못한 거죠.', `한쪽만 맞는 걸 양쪽으로 넓힌 ${T(3)}예요.`],
        ['당대 문제는 설명하지 못했어요.', `과거까지 넓히면 ${T(3)}예요.`]),
      5: lure(5, 'sentence:4',
        ['「받아들여지지 않았다를 뒤집으면 다시 받아들여졌다, 딱이네.」', '오 번 고른 친구들, 이랬죠. 거부를 뒤집어 결말을 만들었어요.'],
        ['되찾으려면 한때 받아들여진 적이 있어야 해요. 지문은 삼십오 년 동안 무시됐다고 해요.', '다시 찾아낸 쪽도 대중이 아니라 세 과학자고요.', `낱말 뜻을 끝까지 따지지 않은 ${T(5)}이에요.`],
        ['인정받은 적이 없으니 되찾을 것도 없어요.', `뜻을 따지지 않으면 ${T(5)}이에요.`]),
    },
  })
}

// ── #34 R-BLANK ───────────────────────────────────────────────
{
  const id = 'M2409#34'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 앞이 비었다고 감으로 고르면 틀려요.',
    note: {
      gate: {
        stack: '그림은 느리고 옮기기 어렵고 한 점뿐 → 사진이 장소를 돌게 함',
        frame: 'Prior to photography',
        flips: false,
        answer: { piece: '장소가 잘 옮겨 다니지 못함', through: '사진 이전에는 장소가 잘 옮겨 다니지 못했다', agree: true },
        lures: {
          1: { piece: '그림만 자연과 이어짐', through: '사진 이전에는 그림만 자연과 이어졌다', agree: false },
          2: { piece: '회화가 주된 예술', through: '사진 이전에는 회화가 주된 예술이었다', agree: false },
          3: { piece: '예술이 세상을 비춤', through: '사진 이전에는 예술이 세상을 비췄다', agree: false },
          4: { piece: '여행 욕구가 약함', through: '사진 이전에는 여행 욕구가 약했다', agree: false, vocab: true },
        },
      },
      roles: ['blank', 'support', 'claim', 'claim', 'claim', 'claim', 'claim', 'claim'],
      evidence: [1],
      support: [7],
      lureSpots: { 1: [1], 2: [1], 3: [5], 4: [1, 7] },
      lureHow: {
        1: '뒤 문장의 그림을 주어로 이어 받아 지문에 없는 자연과의 연결을 붙였다',
        2: '옮길 수 있느냐는 축 대신 회화의 지위라는 역사 상식을 넣었다',
        3: '사진 이후 문장의 세상을 보이게 했다를 사진 이전 칸으로 끌어왔다',
        4: '장소의 이동을 사람의 여행 욕구로 바꿨다',
      },
      pairs: {
        answer: [
          { from: 'relatively difficult to transport', to: 'did not travel well', k: '근거' },
          { from: 'Prior to photography', to: '사진 이전', k: '빈칸 틀', lid: 'Prior to photography' },
          { from: 'circulation of places', to: '사진 뒤 장소가 돎', k: '뒷받침' },
        ],
        lures: {
          1: [{ from: 'paintings were time-consuming to produce', to: 'connected with nature', k: '대상', kind: '지문 밖 연결', keep: 'paintings' }],
          2: [{ from: 'one-of-a-kind', to: 'the major form of art', k: '축', kind: '축 바뀜', keep: 'painting' }],
          3: [{ from: 'made the world visible', to: 'held up a mirror to the world', k: '때', kind: '사진 뒤를 앞으로', keep: 'world' }],
          4: [{ from: 'transported them elsewhere', to: 'desire for travel', k: '대상', kind: '낱말 뜻 바뀜', keep: 'travel' }],
        },
      },
    },
    case_line: { cue: 'While 뒤에서 그림이 difficult to transport 하고 한 점뿐이라, 사진 이전엔 장소가 잘 옮겨 다니지 못했다', evidence: [1], quotes: ['While', 'difficult to transport'] },
    open: open(
      ['「사진 이전에는? 빈칸이 맨 앞이네.」 이랬죠?', '여러분, 빈칸이 글머리에 오면 앞에는 단서가 없어요. 바로 뒤 문장이 열쇠예요.', '그 문장은 While 로 시작해요. 양보하고 나서 진짜 말을 해요.'],
      ['화가가 무엇을 했는지 인정한 다음, 그림의 한계를 세 가지로 들어요.', '그 한계와 글 끝의 사진 이야기를 나란히 놓아 봐요.', '선지를 빈칸에 넣어 그 대비와 같은 뜻인지 봐요.'],
    ),
    transform: transform(id, [
      ['sentence:1', ['화가는 장소를 그 자리에서 들어 다른 곳으로 옮겨 놓기는 했대요.', '그런데 그림은 만들기 오래 걸리고,', en('relatively difficult to transport'), '옮기기 어렵고, 세상에 한 점뿐이었대요.']],
      ['sentence:7', ['글 끝은 그 반대 상태를 못 박아요.', en('dynamic vehicles for the spatiotemporal circulation'), '가볍고 작고 대량으로 찍은 사진이 장소를 시공간으로 돌게 하는 수단이 됐대요.']],
    ], ['그러니 사진 이전에는 장소가 잘 옮겨 다니지 못했다, 이게 빈칸이에요.', '옮겨 다니는 건 사람이 아니라 장소의 모습이라는 것도 챙겨요.']),
    pause: '그림의 한계를 늘어놓은 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「화가, 그림. 바로 뒤에 그림 이야기니까 그림을 주어로 하자.」', '일 번 고른 친구들, 이랬죠. 주어가 이어지는 것처럼 보였어요.'],
        ['그 문장이 그림에 대해 말한 건 셋뿐이에요. 제작 시간, 운반, 한 점뿐.', '자연과 이어졌다는 말은 어디에도 없어요.', `글의 대비와 상관없는 쪽으로 간 ${T(1)}이에요.`],
        ['자연 이야기는 지문에 없어요.', `그림 주어만 따라가면 ${T(1)}이에요.`]),
      2: lure(2, 'sentence:1',
        ['「사진 전엔 회화가 주된 미술이었지, 역사 상식이잖아.」', '이 번 고른 친구들, 이랬죠. 반박할 거리가 없어 보였어요.'],
        ['While 절이 비교하는 축은 미술사의 지위가 아니라 옮길 수 있느냐예요.', '주된, 지배적 같은 말도 지문에 없어요.', `맞는 상식이라도 글의 축이 아닌 ${T(2)}이에요.`],
        ['축은 지위가 아니라 운반이에요.', `역사 상식을 넣으면 ${T(2)}이에요.`]),
      3: lure(3, 'sentence:5',
        ['「세상을 보이게 했다, 뒤쪽에 거울 같은 말이 있었어.」', '삼 번 고른 친구들, 이랬죠. 세계를 보이게 했다는 표현이 지문에 있었어요.'],
        ['그 문장 주어는 사진이고, 때는 사진 이후예요.', '사진 이전이라는 빈칸에 사진 이후 진술을 넣으면 대비가 무너져요.', `뒤쪽 한 조각을 앞으로 끌어온 ${T(3)}이에요.`],
        ['세상을 보이게 한 건 사진이에요.', `사진 이전 칸에 넣으면 ${T(3)}이에요.`]),
      4: lure(4, 'sentence:1',
        ['「옮기고, 돌고. 이동 낱말이 많으니 여행 욕구 이야기네.」', '사 번 고른 친구들, 이랬죠. 옮겨 다닌다를 사람의 여행으로 읽었어요.'],
        ['옮겨 다니는 건 사람이 아니라 장소의 모습이에요.', '장소를 들어 다른 곳으로 옮겼다, 장소가 돈다. 여행 수요를 말한 문장은 없어요.', `낱말 뜻을 사람 쪽으로 돌린 ${T(4)}이에요.`],
        ['돌아다니는 건 장소를 담은 그림과 사진이에요.', `사람의 여행으로 읽으면 ${T(4)}이에요.`]),
    },
  })
}

// ── #35 R-IRRELEVANT ──────────────────────────────────────────
{
  const id = 'M2409#35'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 소재가 같다고 흐름까지 같은 건 아니에요.',
    note: {
      roles: ['topic', 'list', 'turn', 'off', 'support', 'conclusion'],
      frame: '장벽 → 그럼에도 확산 → 장벽을 줄일 요인',
      evidence: [3],
      support: [2, 4],
      lureSpots: { 1: [1], 2: [2], 4: [4], 5: [5] },
      lureHow: {
        1: 'a number of factors 를 받아 구체화하고 뒤 these limitations 가 다시 받는 목록을 곁가지처럼 보이게 했다',
        2: 'Despite 로 앞 제약을 받아 확산으로 넘기는 전환을 흐름을 거스르는 문장처럼 보이게 했다',
        4: '장벽을 줄일 요인을 같은 낱말 factors 로 불러 앞의 제약 목록 되풀이처럼 보이게 했다',
        5: '확산을 조직 차원에서 닫는 마무리를 새 이익을 꺼낸 홍보처럼 보이게 했다',
      },
      pairs: {
        answer: [
          { from: 'Despite these limitations', to: '장벽 → 확산', k: '앞 고리', link: 'cue' },
          { from: 'gradually reduce the current barriers', to: '확산을 받치는 요인', k: '뒤 고리', link: 'cue' },
          { from: 'select employees', to: '운영 지침 — 흐름 밖', k: '끼어든 문장' },
        ],
        lures: {
          1: [{ from: 'These factors include', to: '곁가지 목록', k: '지시', kind: '열거를 곁가지로', keep: 'factors' }],
          2: [{ from: 'Despite these limitations', to: '흐름 거스름', k: '연결사', kind: '방향 오판', keep: 'limitations' }],
          4: [{ from: 'only three of the many factors', to: '장벽 요인 되풀이', k: '어휘', kind: '같은 낱말 다른 역할', keep: 'factors' }],
          5: [{ from: 'increasingly of interest', to: '홍보 문구', k: '마무리', kind: '마무리 오판', keep: 'organizations' }],
        },
      },
    },
    case_line: { cue: 'Despite these limitations 로 확산을 연 흐름이 장벽을 줄일 요인으로 이어지는데, 직원 선발은 운영 지침이라 끼어든다', evidence: [2, 3], quotes: ['Despite these limitations'] },
    open: open(
      ['「재택근무 이야기, 다 관련 있어 보이는데.」 이랬죠?', '여러분, 흐름에서 벗어난 문장은 소재가 아니라 흐름으로 찾아요.', '이 글은 재택근무가 아직 여러 요인에 막혀 있다는 말로 시작해요.'],
      ['그 장벽이 무엇이고, 그럼에도 어떻게 퍼져 가는지가 흐름이에요.', '문장마다 이 흐름을 잇는지 봐요.', '의심 가는 문장을 빼고 앞뒤를 붙여 읽어 봐요.'],
    ),
    transform: transform(id, [
      ['sentence:2', [en('Despite these limitations'), '제약에도 불구하고, 언제 어디서나 일하는 문화가 떠오른대요.', '흐름이 장벽에서 확산으로 넘어갔어요.']],
      ['sentence:3', ['그다음 문장은 갑자기 직원을 잘 골라야 한다고 해요.', '퍼지느냐가 아니라 어떻게 운영하느냐, 다른 질문이에요.']],
      ['sentence:4', ['그 문장을 빼 볼게요. 확산 이야기 바로 뒤에, 장벽을 줄일 요인 셋이 와요.', en('gradually reduce the current barriers'), '떠오른다에서 점점 장벽을 줄인다로 매끄럽게 이어져요.']],
    ], ['직원 선발 문장만 흐름 밖이에요.']),
    pause: '흐름과 다른 질문을 꺼낸 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「목록이 길게 나열됐네, 세부에 치우친 문장이야.」', '일 번 고른 친구들, 이랬죠. 관리자 의존, 훈련 부족, 오해, 정보 부족이 길었어요.'],
        ['이 문장의 These factors 는 글머리의 여러 요인을 받아 풀어 줘요.', '그리고 다음 문장 these limitations 가 다시 이 목록을 받죠.', `빼면 these 가 받을 게 사라져요. ${T(1)}에 속은 거예요.`],
        ['목록은 앞뒤 지시어가 붙잡고 있어요.', `빼면 these 가 끊기는 ${T(1)} 자리예요.`]),
      2: lure(2, 'sentence:2',
        ['「Despite 로 앞 흐름을 뒤집네, 거스르는 문장이다.」', '이 번 고른 친구들, 이랬죠. 방향이 꺾이니 튀어 보였어요.'],
        ['꺾이는 게 바로 이 글의 흐름이에요. 제약을 받아 양보하고 확산으로 넘어가죠.', '뒤 문장들이 그 확산을 이어 가요.', `전환점을 이탈로 읽은 ${T(2)}이에요.`],
        ['Despite 는 흐름의 전환점이에요.', `이탈로 읽으면 ${T(2)}이에요.`]),
      4: lure(4, 'sentence:4',
        ['「factors 가 또 나오네, 앞 목록 되풀이 같아.」', '사 번 고른 친구들, 이랬죠. 같은 낱말이 곁가지로 보였어요.'],
        ['여기 요인은 장벽이 아니라 장벽을 줄일 쪽이에요. 정보 기술, 세계화, 일과 가정의 균형.', '떠오르는 문화를 떠받치는 근거죠. 같은 낱말이 반대 역할을 맡았어요.', `낱말만 보고 판단한 ${T(4)}이에요.`],
        ['이 요인은 장벽을 줄이는 쪽이에요.', `같은 낱말에 끌리면 ${T(4)}이에요.`]),
      5: lure(5, 'sentence:5',
        ['「비용 절감, 유연성, 생산성. 갑자기 홍보 문구 같네.」', '오 번 고른 친구들, 이랬죠. 새 이익이 툭 튀어나와 보였어요.'],
        ['이 문장은 확산 흐름을 조직 차원에서 닫아요. 점점 더 많은 조직이 관심을 보인대요.', '글머리의 조직이 프로그램을 내놓는다로 돌아가 글을 마무리하죠.', `닫는 문장을 끼어든 문장으로 본 ${T(5)}이에요.`],
        ['마지막 문장은 확산을 조직 쪽에서 닫아요.', `끼어든 문장으로 보면 ${T(5)}이에요.`]),
    },
  })
}

// ── #36 R-ORDER ───────────────────────────────────────────────
{
  const id = 'M2409#36'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 낱말이 같다고 바로 이어지는 건 아니에요.',
    note: {
      roles: ['given', 'A', 'A', 'B', 'B', 'C', 'C'],
      frame: '고정관념 받기 → 두 절차 → these tasks',
      evidence: [3],
      support: [1, 2, 5],
      lureSpots: { 1: [1, 3], 2: [0, 3], 3: [3, 4], 5: [3, 6] },
      lureHow: {
        1: 'these tasks 가 평가 단락을 건너뛰어 두 절차를 가리키게 했다',
        2: '능력 하나를 말한 주어진 글을 these tasks 의 선행사로 앞당겼다',
        3: '생각할 시간이 있어도 남는다는 결론을 그 기제보다 앞에 놓았다',
        5: '평가 단락 뒤에 these tasks 를 붙이고 먼저 분류 · 나중 검토 짝을 결론 뒤로 밀었다',
      },
      pairs: {
        answer: [
          { from: 'the word stereotype', to: '주어진 글의 고정관념을 받음', k: '주어진 글 → (C)', link: 'cue' },
          { from: 'we mentally sort things into groups', to: '첫 절차', k: '(C) → (A)', link: 'cue' },
          { from: 'these tasks', to: '(A)의 두 절차', k: '(A) → (B)', link: 'cue' },
        ],
        lures: {
          1: [{ from: 'these tasks', to: '평가 단락 건너뜀', k: '지시', kind: '선행사 끊김', keep: 'Intuitively' }],
          2: [{ from: 'classify and generalize', to: 'these tasks 의 선행사로', k: '지시', kind: '선행사 앞당김', keep: 'these tasks' }],
          3: [{ from: 'tendency to be preserved', to: '맨 앞 결론', k: '위치', kind: '결론 위치', keep: 'stereotypes' }],
          5: [{ from: 'not necessarily always negative', to: 'these tasks 의 앞', k: '병렬', kind: '짝 갈림', keep: 'Only afterwards' }],
        },
      },
    },
    case_line: { cue: 'these tasks 는 무리 짓기와 나중 검토라는 두 절차를 받아야 하니, 그 절차가 적힌 단락 바로 뒤에 선다', evidence: [3, 1, 2], quotes: ['these tasks'] },
    open: open(
      ['「일반화, 고정관념. 단락 셋이 다 비슷한 말이네.」 이랬죠?', '여러분, 순서 문제는 단락 첫머리가 앞에 무엇을 요구하는지 봐요.', '주어진 글은 분류하고 일반화하는 능력이 쓸모 있지만 대가가 크다고 해요.'],
      ['단락마다 지시어나 But 같은 표지를 찾아요.', '지시어는 받을 말이 앞에 이미 있어야 서요.', '받을 말이 있는 단락끼리 이어 붙여요.'],
    ),
    transform: transform(id, [
      ['sentence:3', [en('Our brain performs these tasks'), '우리 뇌가 이 과제들을 해낸대요. 과제들, 복수예요.', '그럼 앞에 뇌가 하는 절차가 둘 이상 적혀 있어야 해요.']],
      ['sentence:1', ['그런 절차를 적은 단락은 하나예요.', en('we mentally sort things into groups'), '먼저 직관적으로 무리를 짓고, 나중에야 증거를 살핀대요.', '그러니 그 단락 바로 뒤에 이 과제들 단락이 와요.']],
      ['sentence:5', ['남은 단락은 고정관념이라는 말이 부정적으로 들린다는 이야기예요.', '주어진 글의 고정관념을 바로 이어받아요. 그래서 맨 앞이에요.']],
    ], ['고정관념 이야기, 두 절차, 이 과제들 순으로 서요.']),
    pause: '앞에 절차가 있어야 서는 지시어 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「직관적으로, 주어진 글의 직관적 능력을 바로 받네.」', '일 번 고른 친구들, 이랬죠. 같은 낱말이 이어져 보였어요.'],
        ['그렇게 놓으면 these tasks 가 가운데 단락을 건너뛰어야 해요.', '가운데 단락은 부정적 함축과 원칙만 말해요. 뇌가 하는 과제가 하나도 없죠.', `지시가 덩어리를 건너뛰는 ${T(1)}이에요.`],
        ['these tasks 와 절차 사이가 벌어져요.', `건너뛰면 ${T(1)}이에요.`]),
      2: lure(2, 'sentence:0',
        ['「분류하고 일반화한다, 동사가 둘이니 these tasks 로 받겠네.」', '이 번 고른 친구들, 이랬죠. 주어진 글에 동사가 두 개 보였어요.'],
        ['주어진 글은 그걸 능력 하나로 묶어 쓸모와 대가만 말해요.', '뇌가 수행하는 절차는 그 뒤 단락에서야 나오죠.', `아직 안 나온 걸 가리키게 만든 ${T(2)}이에요.`],
        ['주어진 글에는 능력만 있고 절차는 없어요.', `these 를 앞당기면 ${T(2)}이에요.`]),
      3: lure(3, 'sentence:4',
        ['「일반 서술, 오해 정정, 기제 설명. 논리적으로 그럴듯하네.」', '삼 번 고른 친구들, 이랬죠. 전개가 매끄러워 보였어요.'],
        ['these tasks 단락을 맨 앞에 두면 받을 절차가 주어진 글에 없어요.', '게다가 시간이 있어도 고정관념이 남는다는 결론은 나중에 살핀다는 기제를 받아야 서요.', `결론 단락의 자리를 잘못 잡은 ${T(3)}이에요.`],
        ['결론은 기제를 받은 뒤에 와요.', `앞으로 당기면 ${T(3)}이에요.`]),
      5: lure(5, 'sentence:6',
        ['「고정관념 단락이 맨 앞인 건 맞았어. 그다음은 아무거나.」', '오 번 고른 친구들, 이랬죠. 고정관념 단락만 맞히고 나머지는 대충 놓았어요.'],
        ['그 단락 끝은 집단에 대한 일반화가 늘 부정적인 건 아니라는 평가예요.', '평가는 뇌가 하는 절차가 아니죠. these tasks 가 받을 게 없어요.', `먼저 분류, 나중 검토의 짝을 갈라놓은 ${T(5)}이에요.`],
        ['평가 뒤에는 these tasks 가 못 와요.', `두 절차를 갈라놓으면 ${T(5)}이에요.`]),
    },
  })
}

// ── #37 R-ORDER ───────────────────────────────────────────────
{
  const id = 'M2409#37'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 화제가 같아도 표지가 받을 말이 없으면 못 이어요.',
    note: {
      roles: ['given', 'given', 'A', 'A', 'B', 'B', 'C', 'C'],
      frame: '조건 표지 → 지시 표지 → 대조 표지',
      evidence: [7],
      support: [1, 4, 6],
      lureSpots: { 1: [2, 5], 2: [1, 4], 3: [1, 6], 4: [2, 5] },
      lureHow: {
        1: 'In contrast 가 맞세울 위험 감수 문장이 뒤 단락에 있는데 주어진 글 바로 뒤에 두었다',
        2: '정원사의 관찰을 연구 영역으로 보고 this area 를 바로 붙였다',
        3: '정원사 · 비료를 받아야 할 돌봐 줄 사람 조건을 연구 단락 뒤로 밀었다',
        4: '위험 감수와 위험 회피 대조쌍의 뒷짝을 앞짝보다 먼저 두었다',
      },
      pairs: {
        answer: [
          { from: 'does not have a caretaker', to: '정원사 · 비료를 받음', k: '주어진 글 → (C)', link: 'cue' },
          { from: 'Research in this area', to: '기억 이력이 세운 영역', k: '(C) → (B)', link: 'cue' },
          { from: 'In contrast', to: '위험 감수의 반대짝', k: '(B) → (A)', link: 'cue' },
        ],
        lures: {
          1: [{ from: 'In contrast', to: '앞짝 없음', k: '연결사', kind: '대조 짝 없음', keep: 'save energy' }],
          2: [{ from: 'Research in this area', to: '정원사 관찰을 영역으로', k: '지시', kind: '선행사 끊김', keep: 'adaptive responses' }],
          3: [{ from: 'does not have a caretaker', to: '앞짝과 떨어짐', k: '조건', kind: '조건 앞말 상실', keep: 'fertilizer' }],
          4: [{ from: 'risk averse', to: 'risk-taking 보다 먼저', k: '병렬', kind: '대조쌍 분리', keep: 'In contrast' }],
        },
      },
    },
    case_line: { cue: 'this area 는 식물이 memory 로 영양 이력에 반응한다는 말이 영역을 세운 뒤에야 가리킬 곳이 생긴다', evidence: [7, 4], quotes: ['this area', 'memory'] },
    open: open(
      ['「식물 영양 이야기, 단락이 다 식물이네.」 이랬죠?', '여러분, 단락 첫머리 표지가 앞에 무엇이 있어야 하는지 정해요.', '주어진 글은 정원사와 비료 이야기로 끝나요.'],
      ['맞세우는 말은 짝이, 가리키는 말은 영역이, 뒤집는 조건은 앞말이 필요해요.', '각 표지가 받을 말을 어느 단락 끝이 남겼는지 찾아요.', '그렇게 고리가 걸리는 차례를 세워요.'],
    ),
    transform: transform(id, [
      ['sentence:6', ['주어진 글 끝은 정원사가 비료가 필요하다고 알아본다는 말이에요.', en('does not have a caretaker'), '그런데 돌봐 줄 사람이 없다면, 이 조건이 바로 그 정원사를 받아요.']],
      ['sentence:7', ['이 단락 끝에서 연구 영역이 이름을 얻어요.', en('use their memory'), '식물이 기억으로 영양 변동의 이력에 반응한대요.']],
      ['sentence:4', [en('Research in this area'), '이 영역의 연구라는 말이 바로 그 기억 이야기를 받아요.', '그리고 변동을 겪은 식물은 위험을 감수한다는 짝이 나오죠.', '마지막 단락이 그 짝의 반대편, 풍부한 이력의 식물을 꺼내요.']],
    ], ['돌봐 줄 사람 없음, 이 영역의 연구, 그 대조. 고리가 차례로 걸려요.']),
    pause: '연구 영역의 이름을 세운 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「아끼고 위험을 피한다, 영양 이야기라 주어진 글과 바로 이어지겠네.」', '일 번 고른 친구들, 이랬죠. 같은 영양 화제라 붙여 버렸어요.'],
        ['In contrast 는 맞세울 짝이 바로 앞에 있어야 해요. 변동을 겪고 위험을 감수하는 식물이요.', '그 짝은 연구 단락 안에 있고, 주어진 글에는 풍부함도 위험도 없어요.', `이 배열이 걸린 곳은 ${T(1)}예요.`],
        ['대조할 앞짝이 주어진 글에 없어요.', `그래서 ${T(1)}에 걸려요.`]),
      2: lure(2, 'sentence:1',
        ['「적응 반응이 연구 결과처럼 들리네, 이 영역의 연구를 바로 붙이자.」', '이 번 고른 친구들, 이랬죠.'],
        ['주어진 글 끝은 정원사의 관찰이지 연구 분야가 아니에요.', 'this area 가 받을 영역이 아직 없는 거죠.', `가리킬 영역이 끊긴 ${T(2)}이에요.`],
        ['주어진 글에는 연구 영역이 없어요.', `this area 를 먼저 쓰면 ${T(2)}이에요.`]),
      3: lure(3, 'sentence:6',
        ['「연구, 사례, 대조. 순서가 매끄럽네.」', '삼 번 고른 친구들, 이랬죠. 배열이 자연스러워 보였어요.'],
        ['But if 조건절은 돌봐 주는 사람이 비료를 준다는 말을 바로 앞에서 받아야 해요.', '그 말은 주어진 글 끝에 있으니, 돌봐 줄 사람 단락은 주어진 글 바로 뒤예요.', `사이에 단락이 끼면 ${T(3)}가 생겨요.`],
        ['돌봐 줄 사람 조건은 정원사 바로 뒤에 붙어요.', `떨어뜨리면 ${T(3)}예요.`]),
      4: lure(4, 'sentence:2',
        ['「돌봐 줄 사람 단락이 첫자리인 건 확인했어, 다음은 대조.」', '사 번 고른 친구들, 이랬죠. 앞 이음매만 보고 굳혔어요.'],
        ['In contrast 의 위험 회피는 연구 단락의 위험 감수와 짝이에요.', '앞짝 없이 뒷짝만 먼저 나오고, 기억 이야기를 받을 연구 단락은 두 덩어리 뒤로 밀려요.', `짝을 갈라놓은 ${T(4)}이에요.`],
        ['위험 감수가 먼저, 위험 회피가 나중이에요.', `짝을 떼면 ${T(4)}이에요.`]),
    },
  })
}

module.exports = items
