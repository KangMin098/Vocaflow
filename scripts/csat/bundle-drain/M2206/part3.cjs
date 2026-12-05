// scripts/csat/bundle-drain/M2206/part3.cjs — M2206 32~38 item-v1 작성본(값은 지문 · 최신 발행 분석에서만)
const { en, item, pick } = require('./common.cjs')
const items = {}

items['M2206#32'] = item('M2206#32', {
  note: {
    roles: ['claim', 'blank', 'example', 'example', 'support', 'support'],
    evidence: [1],
    support: [0],
    gate: {
      stack: '현재 쪽으로 기운 사람은 즐거운 활동을 말리는 정보를 내일로 미룬다',
      frame: 'they might avoid information that would ___',
      flips: false,
      note: '틀은 뒤집지 않는다 — avoid 가 붙어 빈칸은 피하고 싶은 정보의 성격',
      answer: { piece: '지금 활동을 덜 끌리게', through: '지금 활동을 덜 끌리게 할 정보를 피한다', agree: true },
      lures: {
        1: { piece: '좋아하는 활동의 값어치를 드러내', through: '좋아하는 활동의 값어치를 드러낼 정보를 피한다', agree: false },
        3: { piece: '과거 활동에 대한 애착을 끊어', through: '과거 활동에 대한 애착을 끊을 정보를 피한다', agree: false },
        4: { piece: '더 많은 활동을 즐기게', through: '더 즐기게 해 줄 정보를 피한다', agree: false },
        5: { piece: '남에게 알려지게', through: '남에게 알려질 정보를 피한다', agree: false },
      },
    },
    lureSpots: { 1: [0], 3: [1], 4: [3], 5: [1, 3, 5] },
    lureHow: {
      1: '정의의 pleasurable activities 와 낱말을 겹쳐, 피할 정보를 값어치를 높이는 정보로 뒤집었다',
      3: 'present-biased 를 과거에 매인 것으로 읽게 해 글에 없는 과거 활동을 끌어왔다',
      4: '즐거움을 더 누리고 싶다는 상식으로 피할 정보를 반길 정보로 뒤집었다',
      5: '수치심에서 남의 눈을 떠올리게 해 글에 없는 타인을 세웠다',
    },
    pairs: {
      answer: [
        { from: 'counsel against engaging in such activities', to: 'make current activities less attractive', k: '근거' },
        { from: 'produce guilt or shame', to: '덜 끌리게', k: '뒷받침' },
        { from: 'they might avoid information', to: '피하는 정보', k: '빈칸 틀' },
      ],
      lures: {
        1: [{ from: 'pleasurable activities', to: 'highlight the value', k: '방향', kind: '방향 뒤집힘', keep: 'activities' }],
        3: [{ from: 'present-biased', to: 'past activities', k: '때', kind: '낱말 뜻 바꿈', keep: 'activities' }],
        4: [{ from: 'avoid', to: 'enjoy more activities', k: '방향', kind: '방향 뒤집힘', keep: 'activities' }],
        5: [{ from: 'let me know', to: 'known to others', k: '대상', kind: '없는 타인', keep: 'guilt or shame' }],
      },
    },
  },
  cl: ['avoid 뒤 빈칸의 이유절이 그 활동을 말린다고 하니, 빈칸은 활동을 덜 끌리게 하는 정보다', [1], ['avoid']],
  O: [
    ['여러분, 빈칸 앞에 avoid 가 있어요. 「정보는 좋은 거니까 도움 되는 쪽이겠지」 하면 틀려요.', '피하는 정보거든. 반가운 정보면 왜 피해?', '그럼 빈칸은 어떤 정보야? // 듣기 싫은 정보. // 왜 싫은지는 빈칸 뒤가 말해 줘.'],
    ['빈칸 뒤에 perhaps because 가 두 번 나와요.', '이유가 둘이면? // 둘 다 맞아야죠.'],
  ],
  T: [
    ['sentence:0', ['먼저 정의. 즐거운 활동에 빠지려고 모르는 척을 핑계로 쓴대.', '미래의 나한테 해로울 수 있는 활동이야.']],
    ['sentence:1', ['빈칸 문장. 현재 쪽으로 기운 사람은 어떤 정보를 피해? //', '빈칸 뒤 이유 둘을 봐. 죄책감이나 수치심. // 그리고 하나 더.', en('counsel against engaging in such activities'), '그 활동 하지 말라고 권한대.', '그럼 그 정보는 지금 활동을 어떻게 만들어? // 덜 끌리게.']],
    ['sentence:3', ['위험은 알려 주되 내일. // 지금 즐거움을 깨지 말라는 거지.', '빈칸에 넣으면, 지금 활동을 덜 끌리게 하는 정보를 피한다. // 앞뒤가 맞아.']],
    ['answer', ['빈칸은 지문에 이미 있는 말을 다시 말한 자리.', '그 활동을 말리는 정보, 그 말을 다시 한 선지가 들어가요.']],
  ],
  TP: pick([1], '피하는 까닭을 두 가지로 대는 문장을 짚어 보세요'),
  L: {
    1: { k: 0, long: [['「preferred activities, 즐거운 활동이랑 겹치네」 일 번 고른 친구들이죠.', '빈칸 앞 동사가 뭐였어요? // avoid, 피한다.', '값어치를 짚어 주는 정보면 왜 피해요?'], ['출제자는 즐거운 활동과 낱말을 겹쳐 방향을 뒤집었어요.', '반대 진술 함정이에요, 피할 정보는 그 활동을 깎는 정보예요.']], short: ['일 번은 활동의 값을 높이는 쪽이라 피할 까닭이 없어요, 반대 진술 함정이에요.'] },
    3: { k: 1, long: [['「attachment, 심리 용어 같고 그럴듯해」 삼 번 고른 친구들이에요.', 'present-biased 가 과거에 매인다는 뜻이에요? // 아니요, 지금 쪽으로 기운다는 뜻.', '이 글의 시간은 오늘과 내일뿐이에요.'], ['출제자는 그럴듯한 심리 낱말로 시간 축을 과거로 돌렸어요.', '어휘 함정이에요, 과거 활동은 글에 나오지 않아요.']], short: ['삼 번은 과거 활동을 끌어온 어휘 함정이에요. 글의 시간은 오늘과 내일이에요.'] },
    4: { k: 3, long: [['「즐거움을 더 누리고 싶겠지」 사 번 고른 친구들, 상식대로 갔죠.', '근데 그런 정보면 피할까요, 찾을까요? // 찾죠.', '위험을 내일 알려 달라는 말과도 어긋나요.'], ['출제자는 피하는 정보를 반기는 정보로 뒤집었어요.', '반대 진술 함정이에요, 더 즐기게 해 주는 정보는 회피 대상이 아니에요.']], short: ['사 번은 반길 정보를 피할 정보 자리에 넣은 반대 진술 함정이에요.'] },
    5: { k: 1, long: [['「부끄러우면 남이 알까 봐 그렇지」 오 번 고른 친구들이에요.', '이 글에 남이 나와요? // 안 나와요. 정보를 받는 건 처음부터 끝까지 나.', 'let me know, tell me, 다 나한테 알려 달라는 말이에요.'], ['출제자는 수치심이면 남의 눈이라는 익숙한 연결을 썼어요.', '지문 밖 상식 함정이에요, 타인에게 알려진다는 축은 글에 없어요.']], short: ['오 번은 남의 눈을 끌어온 지문 밖 상식 함정이에요. 정보를 받는 건 나예요.'] },
  },
})

items['M2206#33'] = item('M2206#33', {
  note: {
    roles: ['claim', 'support', 'support', 'support', 'concession', 'blank', 'example'],
    evidence: [6],
    support: [4],
    gate: {
      stack: '사자가 무엇을 먹는지는 못 정해도, 어디서 먹는지는 사람이 정한다',
      frame: 'But the context for ecological interactions ___',
      flips: true,
      note: '틀이 뒤집힌다 — But 앞은 사람 개입과 무관한 자연, 빈칸은 사람이 정하는 맥락',
      answer: { piece: '점점 사람이 정해 왔다', through: '생태 상호작용의 맥락은 점점 사람이 정해 왔다', agree: true },
      lures: {
        1: { piece: '친환경 정책을 지지해 왔다', through: '맥락이 친환경 정책을 지지해 왔다', agree: false },
        3: { piece: '창의적 문화 활동에 영감을 준다', through: '맥락이 문화 활동에 영감을 준다', agree: false },
        4: { piece: '너무 자주 바뀌어 조절할 수 없다', through: '맥락은 조절할 수 없다', agree: false },
        5: { piece: '여러 자연 조건의 영향을 받아 왔다', through: '맥락은 자연 조건이 정해 왔다', agree: false },
      },
    },
    lureSpots: { 1: [6], 3: [0], 4: [4, 6], 5: [4] },
    lureHow: {
      1: '사람이 관여한다는 방향은 살리고 글에 없는 환경 정책을 얹었다',
      3: '자연 개념을 만드는 쪽인 문화를, 맥락에서 영감을 받는 쪽으로 바꿨다',
      4: '꺾이기 전 not necessarily stable 을 이어 받아 조절된다는 결론을 뒤집었다',
      5: 'But 앞 양보 구간만 남기고 사람이 정하는 맥락을 뺐다',
    },
    pairs: {
      answer: [
        { from: 'we certainly can regulate', to: 'set by humanity', k: '근거' },
        { from: 'where the lion feeds', to: 'the context', k: '뒷받침' },
        { from: 'independent of human intervention', to: 'But 으로 꺾인 앞', k: '빈칸 틀' },
      ],
      lures: {
        1: [{ from: '사자가 먹는 장소', to: 'environment-friendly policies', k: '대상', kind: '없는 내용', keep: '사람 관여' }],
        3: [{ from: 'cultural statements', to: 'inspires creative cultural practices', k: '주체', kind: '주체 뒤집힘', keep: 'cultural' }],
        4: [{ from: 'can regulate', to: 'too frequently to be regulated', k: '방향', kind: '방향 뒤집힘', keep: 'regulate' }],
        5: [{ from: '사람이 정한다', to: 'natural conditions', k: '범위', kind: '범위 좁힘', keep: 'own logic' }],
      },
    },
  },
  cl: ['사자가 어디서 먹을지는 사람이 정한다는 문장이, But 뒤 빈칸의 맥락이 누구 손에 있는지 밝힌다', [6], []],
  O: [
    ['여러분, 빈칸 앞에 But 이 있어요. 「자연은 스스로 돌아간대, 그럼 빈칸도 자연 얘기지」 하면 틀려요.', 'But 은 앞을 꺾거든.', '앞은 뭐라고 했어? // 사람 손 없이도 돌아가는 자연. // 그럼 But 으로 꺾으면 어디로 가?'],
    ['빈칸 바로 뒤에 사자가 나와요. // 그 사자가 증거예요.'],
  ],
  T: [
    ['sentence:4', ['But 앞 문장부터. 생태 관계엔 나름의 논리가 있대.', '사람 개입과 상관없이 돌아가는 흐름이래.']],
    ['sentence:5', ['그런데 But. // 맥락은? // 빈칸.', '꺾었으니 이번엔 사람이 들어와야 해. 진짜 사람이 들어와? // regulate 문장이 확인해 줘.']],
    ['sentence:6', [en('we certainly can regulate'), '사자가 무엇을 어떻게 먹는지는 못 정해도, 어디서 먹는지는 정한대.', '어디서, 곧 맥락. // 그걸 정하는 건 누구? // 우리, 사람.']],
    ['answer', ['빈칸은 지문에 이미 있는 말을 다시 말한 자리.', '사람이 장소를 정한다를 다시 말한 선지, 그게 빈칸이에요.']],
  ],
  TP: pick([6], '사람이 정할 수 있는 것을 말하는 문장을 짚어 보세요'),
  L: {
    1: { k: 6, long: [['「사람이 관여하니까, 환경 정책이네」 일 번 고른 친구들이죠.', '방향은 맞아요. 근데 지문에 정책, 법, 보호 같은 말 있어요? // 없어요.', '예로 든 건 사자가 먹는 장소예요.'], ['출제자는 맞는 방향 위에 글에 없는 정책을 얹었어요.', '무관 함정이에요, 지지한다는 말도 근거가 없어요.']], short: ['일 번은 사람이 관여한다는 방향에 정책을 얹은 무관 함정이에요.'] },
    3: { k: 0, long: [['「cultural statements, 문화가 열쇳말이구나」 삼 번 고른 친구들이에요.', '이 문장에서 문화는 뭘 해요? // 자연 개념을 만드는 쪽.', '빈칸 자리의 주어는 생태 상호작용의 맥락이에요.'], ['출제자는 만드는 쪽과 영향받는 쪽을 바꿔 놨어요.', '주체 역전 함정이에요, 맥락이 문화에 영감을 준다는 말은 없어요.']], short: ['삼 번은 문화와 맥락의 자리를 바꾼 주체 역전 함정이에요.'] },
    4: { k: 4, long: [['「not necessarily stable, 자주 바뀐다는 거네」 사 번 고른 친구들이죠.', '그건 But 앞, 꺾이기 전 말이에요. 뒤 문장은 뭐래요? // 분명히 조절할 수 있다.', '조절할 수 있는데 조절이 안 된다? 말이 엉켜요.'], ['출제자는 조절된다는 결론을 조절할 수 없다로 뒤집었어요.', '반대 진술 함정이에요, regulate 된다는 말과 정면으로 부딪혀요.']], short: ['사 번은 조절된다를 조절 못 한다로 뒤집은 반대 진술 함정이에요.'] },
    5: { k: 4, long: [['「자연 조건이 맥락을 정한다, 앞 문장이랑 이어지네」 오 번 고른 친구들이에요.', '이어지는 게 문제예요. But 이 무엇을 꺾는다고 했죠? // 바로 그 앞 문장.', '꺾은 뒤에 같은 말을 하면 But 이 할 일이 없어요.'], ['출제자는 꺾이기 전 양보 구간만 남기고 사람 쪽을 뺐어요.', '범위 과소 함정이에요, 사람이 정하는 맥락이 빠졌어요.']], short: ['오 번은 양보 구간만 남긴 범위 과소 함정이에요. 사람 쪽이 빠졌어요.'] },
  },
})

items['M2206#34'] = item('M2206#34', {
  note: {
    roles: ['background', 'support', 'support', 'support', 'turn', 'claim', 'blank'],
    evidence: [5],
    support: [4],
    gate: {
      stack: '같은 이웃 노래도 다른 경계에서 틀면 낯선 새 소리로 대한다 — 노래는 자리와 묶여 있다',
      frame: 'Not only does this result demonstrate that ___',
      flips: false,
      note: '틀은 뒤집지 않는다 — this result 는 바로 앞 두 문장의 경계 실험 결과',
      answer: { piece: '익숙한 노래를 장소와 묶는다', through: '새는 익숙한 노래를 장소와 묶어 듣는다', agree: true },
      lures: {
        1: { piece: '노래가 다양하고 복잡하다', through: '결과는 노래가 복잡하다는 것을 보여 준다', agree: false },
        2: { piece: '음량이 공격 행동에 영향을 준다', through: '결과는 음량이 공격성을 바꾼다는 것을 보여 준다', agree: false },
        3: { piece: '영역 감각이 무딘 것이 생존 열쇠다', through: '결과는 영역 감각이 무디다는 것을 보여 준다', agree: false },
        5: { piece: '녹음된 노래에 덜 반응한다', through: '결과는 녹음에 덜 반응한다는 것을 보여 준다', agree: false },
      },
    },
    lureSpots: { 1: [1], 2: [4], 3: [5], 5: [2] },
    lureHow: {
      1: 'Despite 뒤 전제인 노래의 다양함을 실험 결과 자리로 옮겼다',
      2: '스피커에서 음량을 떠올리게 했지만, 바꾼 것은 놓인 위치뿐이다',
      3: '경계마다 다르게 판단한 정밀함을 무딘 영역 감각으로 뒤집었다',
      5: '자주 나오는 recording 을 결론처럼 세웠지만, 새는 녹음에 더 많이 노래했다',
    },
    pairs: {
      answer: [
        { from: 'played at another boundary', to: 'locality', k: '근거' },
        { from: 'treated as the call', to: 'associate', k: '뒷받침' },
        { from: 'the same neighbor’s song', to: 'familiar songs', k: '빈칸 틀' },
      ],
      lures: {
        1: [{ from: 'Despite the large and complex', to: 'variety and complexity', k: '때', kind: '전제를 결과로', keep: 'complex' }],
        2: [{ from: 'placed at the boundary', to: 'song volume', k: '변인', kind: '없는 변인', keep: 'loudspeaker' }],
        3: [{ from: '경계마다 다른 판단', to: 'poor territorial sense', k: '방향', kind: '방향 뒤집힘', keep: 'territory' }],
        5: [{ from: 'sang more songs', to: 'less responsive', k: '낱말', kind: '낱말 뜻 바꿈', keep: 'recorded' }],
      },
    },
  },
  cl: ['같은 이웃 노래가 다른 경계에서 낯선 새 소리로 취급되니, 새는 노래를 자리와 묶어 듣는다', [5], []],
  O: [
    ['여러분, 실험 글 빈칸을 「새가 노래를 구별했대, 그게 결론이네」 하고 끝내면 틀려요.', '그건 출발이거든. However 뒤가 진짜 결과야.', '결과에서 바뀐 변인이 뭐야? // 노래? // 아니면 스피커 자리? // 하나만 바뀌었어.'],
    ['실험 글은 무엇을 바꿨고 무엇이 달라졌는지만 보면 돼요.'],
  ],
  T: [
    ['sentence:4', ['However 문장.', '이웃과 낯선 새를 가르는 반응이 언제만 나왔대? //', '그 이웃 영역과의 경계에서 틀 때만.']],
    ['sentence:5', ['같은 이웃 노래를 다른 경계에서 틀면? //', en('treated as the call'), '낯선 새 소리로 대했대.', '같은 노래, 다른 경계.', '노래는 그대로, 바뀐 건 자리. // 판정이 뒤집혔지.']],
    ['sentence:6', ['그러니 결과가 보여 주는 건? // 익숙한 노래를 장소와 묶어 기억한다는 것.', '빈칸에 넣어 봐요. 앞의 실험과 딱 맞지.']],
    ['answer', ['빈칸은 지문에 이미 있는 말을 다시 말한 자리.', '자리가 바뀌니 판정이 바뀌었다, 그걸 다시 한 선지예요.']],
  ],
  TP: pick([5], '같은 노래를 다른 경계에서 튼 결과를 말하는 문장을 짚어 보세요'),
  L: {
    1: { k: 1, long: [['「large and complex, 다양하고 복잡하대」 일 번 고른 친구들이죠.', '그 말 앞에 Despite 가 있어요. 결과예요, 전제예요? // 전제.', '빈칸이 받는 건 this result, 실험 결과예요.'], ['출제자는 양보구 속 낱말을 결과 자리로 옮겼어요.', '부분 사실 함정이에요, 지문에 있는 말이지만 실험 결과는 아니에요.']], short: ['일 번은 Despite 뒤 전제를 결과로 옮긴 부분 사실 함정이에요.'] },
    2: { k: 4, long: [['「스피커로 틀었대, 소리 크기가 문제겠네」 이 번 고른 친구들이에요.', '스피커에 대해 바뀐 게 뭐예요? // 놓인 자리.', '음량 얘기는 한 번도 안 나와요.'], ['출제자는 스피커 하면 음량이라는 생활 감각을 건드렸어요.', '지문 밖 상식 함정이에요, 조작한 건 위치뿐이에요.']], short: ['이 번은 음량을 끌어온 지문 밖 상식 함정이에요. 바뀐 건 위치예요.'] },
    3: { k: 5, long: [['「낯선 새로 대했대, 영역 감각이 무디네」 삼 번 고른 친구들이죠.', '새가 헷갈린 거예요? // 아니요, 경계마다 다르게 판단한 거예요.', '오히려 영역 감각이 정밀하다는 증거예요.'], ['출제자는 정밀한 판단을 무딘 감각으로 뒤집었어요.', '반대 진술 함정이에요, 생존 열쇠라는 말도 글에 없어요.']], short: ['삼 번은 정밀한 영역 판단을 무딘 감각으로 뒤집은 반대 진술 함정이에요.'] },
    5: { k: 2, long: [['「녹음, 재생이 자꾸 나오네, 녹음엔 덜 반응한대」 오 번 고른 친구들이에요.', '녹음을 틀었더니 새가 어땠어요? // 더 빨리, 더 많이 노래했어요.', '반응이 약하다는 말과 거꾸로예요.'], ['출제자는 자주 나오는 낱말 recording 을 결론처럼 세웠어요.', '어휘 함정이에요, 녹음은 실험 도구일 뿐이에요.']], short: ['오 번은 recording 에 기댄 어휘 함정이에요. 새는 오히려 더 노래했어요.'] },
  },
})

items['M2206#35'] = item('M2206#35', {
  note: {
    roles: ['claim', 'example', 'term', 'definition', 'condition', 'off', 'contrast'],
    evidence: [4],
    support: [6],
    lureSpots: { 1: [2], 2: [3], 3: [4], 5: [6] },
    lureHow: {
      1: '고유명사가 갑자기 나와 끼어든 말처럼 보이지만, 앞 행동에 처음 이름을 붙이는 문장이다',
      2: '정의를 되풀이하는 듯 길지만, It 이 방금 붙인 용어를 받고 근접 얘기로 다리를 놓는다',
      3: '용어가 겹쳐 군더더기로 보이지만, 근접이 필요 없다는 조건을 더하는 대비의 앞 고리다',
      5: '전통 가족이라는 새 대상이 나와 이탈로 보이지만, 근접 얘기를 대비로 닫는다',
    },
    pairs: {
      answer: [
        { from: 'does not require geographical proximity', to: '대비가 받을 앞 고리', k: '흐름', hook: 'does not require', link: 'In contrast to' },
        { from: 'makes the decisions', to: '흐름 밖 문장', k: '흐름', hook: 'The oldest member', link: '거리 얘기와 무관한 결정권' },
      ],
      lures: {
        1: [{ from: 'this pattern of behaviour', to: '끼어든 고유명사', k: '흐름', kind: '첫 등장', keep: 'Eugene Litwak' }],
        2: [{ from: 'It is an extended family', to: '정의 되풀이', k: '흐름', kind: '지시어', keep: 'It' }],
        3: [{ from: 'does not require', to: '군더더기', k: '흐름', kind: '낱말 반복', keep: 'modified extended family' }],
        5: [{ from: 'In contrast to', to: '다른 대상으로 이탈', k: '흐름', kind: '마무리', keep: 'traditional extended family' }],
      },
    },
  },
  cl: ['가까울 필요가 없다는 문장을 대비 문장이 받아야 하는데, 그 사이 결정권 얘기가 고리를 끊는다', [4, 5], []],
  O: [
    ['여러분, 가족 얘기 글이에요. 「가족 얘기는 다 가족 얘기니까 다 이어지지」, 이 생각이 함정의 문이에요.', '소재가 같아도 흐름이 끊길 수 있거든.', '흐름이 뭐야? // 앞 문장이 남긴 말을 뒤 문장이 받는 것. // 그 고리를 따라가.'],
    ['이 글의 열쇳말은 거리예요. 같이 사느냐, 떨어져 사느냐.'],
  ],
  T: [
    ['sentence:4', ['수정 확대가족의 특징부터. 가까이 살아도 되지만, 가까울 필요는 없대.', en('does not require geographical proximity'), '멀리 떨어져도 유대는 그대로래. // 그다음엔 뭐가 와야 해? // 떨어져 사는 얘기.']],
    ['sentence:6', ['뒤 문장을 봐. 전통 확대가족과 대비하지.', '늘 가까이 사는 전통 가족, 자유롭게 떠나는 수정 가족.', '이 대비는 바로 앞 근접 얘기를 받아야 서.']],
    ['sentence:5', ['그 사이에 낀 문장. 가장 나이 많은 사람이 결정한대.', '거리 얘기야? // 아니, 권한 얘기. // 빼 봐. 앞뒤가 바로 붙지.']],
    ['answer', ['소재가 아니라 흐름으로 본다.', '근접 얘기가 대비로 넘어가는 고리를 끊는 문장 하나. // 그게 흐름 밖이에요.']],
  ],
  TP: pick([4], '가까이 살 필요가 없다고 말하는 문장을 짚어 보세요'),
  L: {
    1: { k: 2, long: [['「Eugene Litwak, 갑자기 사람 이름이 나오네」 일 번 고른 친구들이죠.', 'this pattern of behaviour 가 뭘 받아요? // 모이고, 전화하고, 돕는 일.', '그 행동에 처음 이름을 붙이는 문장이에요.'], ['출제자는 처음 나오는 이름을 끼어든 말처럼 보이게 했어요.', '첫 등장 위반 함정이에요, 용어가 여기서 처음 나와야 뒤가 그걸 받아요.']], short: ['일 번은 용어가 처음 나오는 자리라 빼면 안 돼요, 첫 등장 위반 함정이에요.'] },
    2: { k: 3, long: [['「It is 로 길게 정의만 되풀이하네」 이 번 고른 친구들이에요.', '첫머리 It 이 뭘 받아요? // 방금 이름 붙인 수정 확대가족.', '함께 살지 않는다는 말이 뒤 근접 얘기로 이어져요.'], ['출제자는 지시어가 받는 말을 놓치게 문장을 길게 늘였어요.', '지시어 선행사 절단 함정이에요, 이 문장을 빼면 용어와 근접 얘기 사이 다리가 사라져요.']], short: ['이 번은 It 이 용어를 바로 받는 문장이에요, 지시어 선행사 절단 함정이에요.'] },
    3: { k: 4, long: [['「modified extended family 를 또 말하네, 군더더기다」 삼 번 고른 친구들이죠.', '되풀이 말고 새 정보가 있어요? // 가까울 필요가 없다는 조건.', '뒤 대비 문장이 바로 이 조건을 받아요.'], ['출제자는 같은 낱말이 겹친다는 이유로 빼고 싶게 했어요.', '어휘 반복 유인 함정이에요, 겹쳐도 이 문장이 대비의 앞 고리예요.']], short: ['삼 번은 겹치는 낱말만 보고 빼게 한 어휘 반복 유인 함정이에요.'] },
    5: { k: 6, long: [['「traditional, 새 대상이 나오네, 다른 얘기로 샜다」 오 번 고른 친구들이에요.', 'In contrast to 는 무슨 표지예요? // 대비.', '대비의 다른 쪽은 결국 수정 확대가족이에요.'], ['출제자는 새 대상이 나오면 흐름 밖이라고 믿게 했어요.', '마무리 문장 위치 오판 함정이에요, 이 문장은 근접 얘기를 대비로 닫아요.']], short: ['오 번은 대비로 닫는 문장을 이탈로 본 마무리 문장 위치 오판 함정이에요.'] },
  },
})

items['M2206#36'] = item('M2206#36', {
  note: {
    roles: ['given', 'given', 'A', 'A', 'B', 'B', 'C', 'C', 'C'],
    evidence: [6],
    support: [2, 4],
    frame: '실험 절차(A) → the 발견(C) → this 비대칭 해석(B)',
    lureSpots: { 2: [4], 3: [4, 2], 4: [6], 5: [6, 4] },
    lureHow: {
      2: '원리 낱말로 (B)를 앞세우게 했지만, This asymmetry 가 받을 비대칭이 앞에 없다',
      3: '실험 절차를 맨 뒤로 보내 절차와 결과의 차례를 뒤바꿨다',
      4: '생생한 에펠탑 예시로 (C)를 당기게 했지만, the 가 받을 실험이 아직 없다',
      5: '결과와 해석의 진짜 짝을 먼저 세워 실험 소개를 맨 뒤로 밀었다',
    },
    pairs: {
      answer: [
        { from: 'researchers first collect', to: '(A) 첫머리', k: '절차', hook: 'In a paradigm', link: 'landmarks are themselves' },
        { from: 'The remarkable finding', to: '(A) → (C)', k: '결과', hook: 'The remarkable finding', link: 'estimate the distances' },
        { from: 'This asymmetry', to: '(C) → (B)', k: '해석', hook: 'This asymmetry', link: 'judged shorter' },
      ],
      lures: {
        2: [{ from: 'This asymmetry', to: '(B) 맨 앞', k: '지시어', kind: '선행사 없음', keep: 'Euclidean distance' }],
        3: [{ from: 'researchers first collect', to: '(A) 맨 뒤', k: '차례', kind: '절차 뒤로', keep: '(B) 원리' }],
        4: [{ from: 'The remarkable finding', to: '(C) 맨 앞', k: '지시어', kind: '선행사 없음', keep: 'Eiffel Tower' }],
        5: [{ from: 'In a paradigm', to: '(A) 맨 뒤', k: '첫 등장', kind: '소개 뒤로', keep: '(C) → (B) 짝' }],
      },
    },
  },
  cl: ['The remarkable finding 의 the 가 앞선 실험 절차를 요구해, 절차 단락 뒤에 결과가 선다', [6], ['The remarkable finding']],
  O: [
    ['여러분, 순서 문제에서 「원리가 먼저, 사례가 뒤지」 하고 짜면 틀려요.', '단락마다 앞에 와야 할 말을 요구하거든.', '그 요구를 뭐로 알아? // the, this 같은 표지, 이미 나온 걸 받는 말.'],
    ['단락 첫머리 표지를 하나씩 보고, 그 표지가 받을 말을 찾아요.', '표지가 길잡이예요.'],
  ],
  T: [
    ['sentence:2', ['(A)는 실험 절차예요. 연구자들이 목록을 모으고, 다른 학생들에게 거리를 묻지.']],
    ['sentence:6', [en('The remarkable finding'), 'the 가 붙은 finding. 무슨 finding? // 앞에 나온 실험의.', '그러니 (C)는 (A) 뒤. // 절차 다음 결과.']],
    ['sentence:4', [en('This asymmetry of distance estimates'), 'this 비대칭. // 무슨 비대칭? // 랜드마크로 가는 길이 더 짧다는 것.', '그건 (C)에 있지. 그러니 (B)는 (C) 뒤.']],
    ['answer', ['각 단락은 앞에 올 말을 요구한다.', '절차, 결과, 해석. // 표지 둘이 이 차례를 잠가요.']],
  ],
  TP: pick([6], '앞에 실험이 나와 있어야 쓸 수 있는 표현이 든 문장을 짚어 보세요'),
  L: {
    2: { k: 4, long: [['「Euclidean distance, 원리부터 말하니 총론이네」 이 번 고른 친구들이죠.', '(B) 첫머리가 뭐예요? // This asymmetry.', 'this 는 앞에 비대칭이 이미 나와 있어야 써요.'], ['출제자는 원리 낱말로 (B)를 맨 앞에 세우고 싶게 했어요.', '지시어 선행사 절단 함정이에요, 받을 비대칭이 앞에 없어요.']], short: ['이 번은 This asymmetry 가 받을 말이 없는 지시어 선행사 절단 함정이에요.'] },
    3: { k: 2, long: [['「원리 다음에 결과, 그리고 실험이면 깔끔하지」 삼 번 고른 친구들이에요.', '(A)를 맨 뒤로 보내면 (C)의 발견은 어디서 나와요? // 절차보다 먼저 나와 버려요.', '결과가 실험보다 앞서는 글은 없어요.'], ['출제자는 실험 절차를 뒤로 미뤄 원인과 결과를 뒤바꿨어요.', '시간·인과 순서 역전 함정이에요, 절차가 먼저고 결과가 뒤예요.']], short: ['삼 번은 절차를 맨 뒤로 보낸 시간·인과 순서 역전 함정이에요.'] },
    4: { k: 6, long: [['「에펠탑 예시, 눈에 띄니까 도입이지」 사 번 고른 친구들이죠.', '(C) 첫머리 finding 앞의 the 는 뭘 받아요? // 이미 나온 실험.', '실험 없이 발견부터 나올 순 없어요.'], ['출제자는 생생한 예시로 (C)를 앞에 당기게 했어요.', '지시어 선행사 절단 함정이에요, the 가 받을 절차가 아직 안 나왔어요.']], short: ['사 번은 the 가 받을 실험 없이 시작한 지시어 선행사 절단 함정이에요.'] },
    5: { k: 4, long: [['「결과와 해석이 this 로 이어지네, 둘을 먼저」 오 번 고른 친구들이에요.', '짝은 맞아요. 근데 실험은 언제 처음 나와요? // 맨 뒤에요.', '처음 소개는 맨 앞이어야 해요.'], ['출제자는 진짜 짝을 먼저 찾게 해서 순서를 통째로 당기게 했어요.', '첫 등장 위반 함정이에요, 실험은 결과보다 먼저 소개돼야 해요.']], short: ['오 번은 실험을 맨 뒤에 처음 꺼낸 첫 등장 위반 함정이에요.'] },
  },
})

items['M2206#37'] = item('M2206#37', {
  note: {
    roles: ['given', 'given', 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'C', 'C', 'C'],
    evidence: [11],
    support: [7, 8],
    frame: '조선소 투자 → (C) 강철 조건 · 강철 투자자 예고 → (B) 강철 계산 · 다중 균형 → (A) 두 결과',
    lureSpots: { 1: [2], 2: [11, 6], 3: [9, 6], 4: [2, 8] },
    lureHow: {
      1: '좋은 결과 · 나쁜 결과의 나란한 대조를 도입으로 앞세웠지만, both types 는 두 종류를 이미 아는 말이다',
      2: '전제 문장 Assume 의 모양으로 (B)를 앞에 당겨 Now consider 와의 고리를 끊었다',
      3: '강철을 처음 꺼내는 (C)를 뒤로 밀어 소개와 쓰임의 차례를 뒤집었다',
      4: '회사 조건 바로 뒤에 결과를 붙여 강철 쪽 계산을 건너뛰었다',
    },
    pairs: {
      answer: [
        { from: 'But one key input', to: '(C) 첫머리', k: '조건', hook: 'But one key input', link: 'sufficiently large scale' },
        { from: 'Now consider the thinking', to: '(C) → (B)', k: '예고', hook: 'Steel producers figure', link: 'potential steel investors' },
        { from: 'two possible outcomes', to: '(B) → (A)', k: '결과', hook: 'There is a “good” outcome', link: 'multiple equilibria' },
      ],
      lures: {
        1: [{ from: 'both types of investments', to: '(A) 맨 앞', k: '열거', kind: '나열 먼저', keep: 'good · bad' }],
        2: [{ from: 'Now consider', to: '(B) 맨 앞', k: '고리', kind: '예고 끊김', keep: 'Assume' }],
        3: [{ from: 'low-cost steel', to: '(C) 가운데', k: '첫 등장', kind: '소개 뒤로', keep: 'steel' }],
        4: [{ from: 'two possible outcomes', to: '(C) 바로 뒤 (A)', k: '조건', kind: '조건 건너뜀', keep: 'outcome' }],
      },
    },
  },
  cl: ['Now consider 로 강철 투자자를 예고하고, 그 계산을 펼친 단락이 두 결과를 넘긴다', [11], ['Now consider']],
  O: [
    ['여러분, 경제 글 순서 문제에서 「결과 둘이 대조되니까 그게 먼저지」 하면 틀려요.', 'both types 라는 말이 두 종류를 이미 아는 말이거든.', '그럼 뭘 따라가? // 조선소 회사의 계산. // 그다음은 누구의 계산?'],
    ['계산하는 사람이 바뀌는 자리를 표시해 두세요.'],
  ],
  T: [
    ['sentence:9', ['주어진 글은 조선소 투자. 규모만 되면 이익이래.', '(C)가 But 으로 받아. 싼 강철이 가까이 있어야 한대. // 조건이 붙었지.', '강철 공장이 열쇠야.']],
    ['sentence:11', [en('Now consider the thinking'), '이제 강철 투자자의 생각을 보재. // 누구 얘기가 다음에 와야 해? // 강철 쪽.']],
    ['sentence:7', ['(B)가 그걸 받지. 강철 회사는 조선소가 있어야 돈을 번대.', '그리고 끝에 두 가지 결과, 다중 균형. 이 equilibria 를 누가 받아? // (A).']],
    ['answer', ['각 단락은 앞에 올 말을 요구한다.', '회사 조건, 강철 계산, 두 결과. // 차례대로 잠겨요.']],
  ],
  TP: pick([11], '다음 단락의 내용을 예고하는 문장을 짚어 보세요'),
  L: {
    1: { k: 2, long: [['「good 과 bad, 대조가 뚜렷하니 도입이네」 일 번 고른 친구들이죠.', '(A) 첫머리 both types of investments, 두 종류가 뭔데요? // 조선소와 강철.', '강철은 아직 안 나왔어요.'], ['출제자는 나란한 두 결과를 앞세워 도입처럼 보이게 했어요.', '열거·병렬 절단 함정이에요, 두 종류를 알기 전에 둘을 나란히 놓을 수 없어요.']], short: ['일 번은 두 종류를 모르고 결과부터 나열한 열거·병렬 절단 함정이에요.'] },
    2: { k: 6, long: [['「Assume 으로 전제를 세우니 앞자리지」 이 번 고른 친구들이에요.', '(B)의 강철 얘기, 누가 불러냈어요? // (C) 끝의 Now consider.', '그 고리를 끊으면 (B)가 혼자 떠요.'], ['출제자는 전제 문장의 모양으로 (B)를 앞에 당기게 했어요.', '연쇄 고리 절단 함정이에요, 강철 투자자를 부른 말과 그 대답이 떨어졌어요.']], short: ['이 번은 Now consider 와 (B)의 고리를 끊은 연쇄 고리 절단 함정이에요.'] },
    3: { k: 9, long: [['「강철이 새 소재니 (B)로 바로 열자」 삼 번 고른 친구들이죠.', '싼 강철이 필요하다는 말은 어디서 처음 나와요? // (C)의 But 문장.', '처음 소개하는 단락이 앞에 와야죠.'], ['출제자는 강철을 처음 꺼내는 단락을 뒤로 밀었어요.', '첫 등장 뒤집힘 함정이에요, 소개가 쓰임보다 뒤에 놓였어요.']], short: ['삼 번은 강철 소개를 뒤로 민 첫 등장 뒤집힘 함정이에요.'] },
    4: { k: 8, long: [['「회사 조건 뒤에 결과 둘이 바로 오면 되지」 사 번 고른 친구들이에요.', '(A)의 good outcome 은 무엇을 받는 말이에요? // two possible outcomes.', '그 말은 (B) 끝에 있어요.'], ['출제자는 회사 조건 바로 뒤에 결과를 붙여 강철 계산을 건너뛰게 했어요.', '조건-귀결 절단 함정이에요, 강철 쪽 조건 없이 균형은 안 나와요.']], short: ['사 번은 강철 계산을 건너뛴 조건-귀결 절단 함정이에요.'] },
  },
})

items['M2206#38'] = item('M2206#38', {
  note: {
    roles: ['given', 'claim', 'support', 'question', 'solution', 'support', 'support'],
    evidence: [3],
    support: [2],
    frame: '상사 평가의 이유 → (주어진 문장) 관찰 못 하는 문제 → 물음 → this dilemma 대책',
    lureSpots: { 1: [1, 2], 3: [3, 4], 4: [4, 5], 5: [6] },
    lureHow: {
      1: '낱말이 가장 많이 겹치는 자리에 넣게 해, This is because 가 받을 말에서 떼어 놓았다',
      3: '물음 뒤에 문제를 넣게 해 물음은 전제 없이, 딜레마는 대책과 떨어지게 했다',
      4: '제도 이름과 그 풀이 사이 틈을 빈자리처럼 보이게 했다',
      5: '끝 문장의 observe · performance 메아리로 끌었지만, this approach 의 고리가 끊긴다',
    },
    pairs: {
      answer: [
        { from: 'A problem, however', to: '앞은 문제없는 상태', k: '앞 고리', hook: 'however', link: 'the supervisor is responsible' },
        { from: 'they cannot observe', to: '뒤 물음의 전제', k: '뒤 고리', hook: 'not able to observe', link: 'they cannot observe' },
      ],
      lures: {
        1: [{ from: 'This is because', to: '이유가 문제를 받음', k: '앞 고리', kind: '이유절 끊김', keep: 'supervisor' }],
        3: [{ from: 'To eliminate this dilemma', to: '딜레마와 대책 사이', k: '뒤 고리', kind: '문제-대책 끊김', keep: 'observe' }],
        4: [{ from: 'Employees are rated', to: '이름과 풀이 사이', k: '뒤 고리', kind: '정의-부연 끊김', keep: '360-degree' }],
        5: [{ from: 'The reason for this approach', to: '끝 자리', k: '앞 고리', kind: '낱말 메아리', keep: 'observe' }],
      },
    },
  },
  cl: ['they cannot observe 가 이미 참인 물음이라, 그 전제를 세우는 문장이 바로 앞에 와야 한다', [3], ['they cannot observe']],
  O: [
    ['여러분, 문장 넣기에서 「낱말이 제일 많이 겹치는 데 넣자」 하면 틀려요.', '주어진 문장은 앞을 받고 뒤로 넘기거든.', '이 문장은 A problem, however 로 시작해. // 그럼 앞에는? // 문제없는 상태. // 뒤에는? // 그 문제를 받는 말.'],
    ['앞 고리 하나, 뒤 고리 하나. 둘 다 걸려야 해요.'],
  ],
  T: [
    ['sentence:2', ['상사가 평가하는 이유. // 성과를 책임지니까.', '문제없는 상태지. 그 뒤에 however 로 문제를 꺼내면 자연스러워.']],
    ['sentence:3', [en('they cannot observe'), '관찰 못 하는 항목을 평가해야 하냐고 묻지.', '관찰 못 한다는 건 어디서 나왔어? // 주어진 문장.', '물음이 먼저 오면? // 전제가 없어.', '그러니 주어진 문장이 이 물음 앞에 서야 해.']],
    ['sentence:4', ['그 뒤 this dilemma 가 물음을 받아. 고리가 이어지지.']],
    ['answer', ['주어진 문장은 앞을 받고, 뒤로 넘긴다.', '이유 문장 뒤, 물음 앞. // 두 고리가 다 걸리는 곳은 여기 하나.']],
  ],
  TP: pick([3], '관찰하지 못한다는 것을 이미 전제한 물음을 짚어 보세요'),
  L: {
    1: { k: 2, long: [['「supervisor, employee, performance 가 몰려 있네」 일 번 고른 친구들이죠.', '그 자리에 넣으면 뒤 This is because 는 뭘 받아요? // 문제를 받게 돼요.', '이유는 평가하는 쪽이 상사라는 말을 받아야 해요.'], ['출제자는 낱말이 가장 많이 겹치는 자리를 앞세웠어요.', '이유절 선행어 절단 함정이에요, 이유절이 받을 말에서 떨어져요.']], short: ['일 번은 This is because 를 받을 말에서 떼어 놓는 이유절 선행어 절단 함정이에요.'] },
    3: { k: 4, long: [['「물음 뒤에 문제를 밝히면 정리되겠지」 삼 번 고른 친구들이에요.', '물음 다음 To eliminate this dilemma 는 뭐예요? // 대책.', '문제가 물음 뒤에 끼면 물음은 전제 없이 먼저 나와요.'], ['출제자는 문제와 대책 사이에 자리를 만들어 놨어요.', '문제-대책 인접 절단 함정이에요, 딜레마와 대책은 붙어 있어야 해요.']], short: ['삼 번은 딜레마와 대책을 갈라놓는 문제-대책 인접 절단 함정이에요.'] },
    4: { k: 5, long: [['「새 제도 이름 뒤에 이유를 넣고 싶네」 사 번 고른 친구들이죠.', '뒤 문장은 평가하는 사람이 누구누구인지 풀어요. // 제도의 부연.', '그 사이에 문제를 넣으면 풀이가 끊겨요.'], ['출제자는 이름과 풀이 사이 틈을 빈자리처럼 보이게 했어요.', '정의-부연 절단 함정이에요, 360도 평가의 이름과 풀이는 붙어 있어요.']], short: ['사 번은 제도 이름과 풀이를 떼어 놓는 정의-부연 절단 함정이에요.'] },
    5: { k: 6, long: [['「observe, performance, 낱말이 그대로 맞물리네」 오 번 고른 친구들이에요.', '끝 문장 The reason for this approach, 뭘 받아요? // 360도 평가.', '문제가 끼면 이 approach 가 받을 말이 멀어져요.'], ['출제자는 같은 낱말이 메아리처럼 울리게 했어요.', '어휘 공명 유인 함정이에요, 낱말은 겹쳐도 고리는 안 걸려요.']], short: ['오 번은 낱말 메아리에 끌린 어휘 공명 유인 함정이에요. 고리는 안 걸려요.'] },
  },
})

module.exports = items
