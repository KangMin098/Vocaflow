// scripts/csat/bundle-drain/M2206/part4.cjs — M2206 39~45 item-v1 작성본(값은 지문 · 최신 발행 분석에서만)
const { en, item, pick } = require('./common.cjs')
const items = {}

items['M2206#39'] = item('M2206#39', {
  note: {
    roles: ['given', 'claim', 'merit', 'merit', 'merit', 'turn', 'claim'],
    evidence: [6],
    support: [5],
    frame: '대사 절약 이점(겨울잠 · 포식자) → On the other hand 필수 기능 → (주어진 문장) 반응 저하 → this potential price',
    lureSpots: { 1: [1, 2], 2: [2, 3], 3: [3, 4], 4: [4, 5] },
    lureHow: {
      1: '아직 연구 중이라는 총론 뒤에 넣게 했지만, particularly true 가 참이라 할 주장이 아직 없다',
      2: '대사 절약 다음에 넣게 해 뒤 This seems true 의 This 가 받을 말을 가로챘다',
      3: 'true 가 세 번 이어지는 메아리로 끌었지만, 이점 사례 사이라 대가가 낄 틈이 없다',
      4: 'On the other hand 앞을 정리 자리처럼 보이게 했지만, 주어진 문장은 반전 뒤 이야기를 받는다',
    },
    pairs: {
      answer: [
        { from: 'This is particularly true', to: '앞의 필수 기능을 참으로 받음', k: '앞 고리', hook: 'This', link: 'provides some vital service(s)' },
        { from: 'decreased responsiveness to the environment', to: 'this potential price', k: '뒤 고리', hook: 'decreased responsiveness', link: 'this potential price' },
      ],
      lures: {
        1: [{ from: 'still under study', to: '참이라 할 주장 없음', k: '앞 고리', kind: '대상 미도입', keep: 'sleep' }],
        2: [{ from: 'This seems true', to: 'This 의 짝이 바뀜', k: '뒤 고리', kind: '지시어 가로채기', keep: 'true' }],
        3: [{ from: 'It may be true', to: 'true 메아리', k: '뒤 고리', kind: '낱말 메아리', keep: 'true' }],
        4: [{ from: 'On the other hand', to: '반전 앞 정리', k: '앞 고리', kind: '반전 표지 앞', keep: 'prey species' }],
      },
    },
  },
  cl: ['this potential price 가 받을 대가는 환경에 덜 반응한다는 주어진 문장에만 있다', [6], ['this potential price']],
  O: [
    ['여러분, 문장 넣기에서 「true 가 여러 번 나오니까 그 사이겠지」 하면 틀려요.', '낱말 메아리는 고리가 아니거든.', '주어진 문장은 두 가지를 해. // 뭐? // 앞을 참이라고 받고, 뒤로 새 말을 넘겨.'],
    ['이 글은 수면의 이점과 그 반대쪽을 오가요.', '어디서 꺾여? // On the other hand.'],
  ],
  T: [
    ['sentence:5', ['On the other hand 문장. 수면이 어디에나 있고, 고래는 뇌 한쪽씩 자기까지 한대.', '그래서 수면이 뭔가 꼭 필요한 일을 한다는 거지.', '이게 참이라는 건? // 주어진 문장의 This.']],
    ['sentence:6', [en('this potential price'), '이 잠재적 대가. // 무슨 대가? // 앞에 대가가 나왔어? // 아직 없어.', '주어진 문장의 반응이 줄어든다는 것.', '그게 대가야.']],
    ['answer', ['주어진 문장은 앞을 받고, 뒤로 넘긴다.', '앞은 필수 기능, 뒤는 대가. // 둘 다 걸리는 자리는 this potential price 바로 앞.']],
  ],
  TP: pick([6], '아직 나오지 않은 대가를 받는 표현이 든 문장을 짚어 보세요'),
  L: {
    1: { k: 1, long: [['「총론 뒤니까 수면 성질을 하나 붙이자」 일 번 고른 친구들이죠.', '그 문장은 아직 연구 중이라는 말뿐이에요. 참이라고 할 주장이 있어요? // 아직 없어요.', 'particularly true 는 앞에 주장이 있어야 써요.'], ['출제자는 총론 뒤 빈자리를 설명 자리처럼 보이게 했어요.', '평가 대상 미도입 함정이에요, 참이라 할 대상이 아직 안 나왔어요.']], short: ['일 번은 참이라 할 주장이 없는 자리예요, 평가 대상 미도입 함정이에요.'] },
    2: { k: 3, long: [['「대사 절약 다음에 수면 성질 하나 더」 이 번 고른 친구들이에요.', '뒤 문장 This seems true 의 This 는 원래 뭘 받아요? // 대사가 줄어드는 상태.', '주어진 문장이 끼면 This 가 엉뚱한 걸 받아요.'], ['출제자는 뒤 지시어가 받을 말을 주어진 문장이 가로채게 했어요.', '지시어 선행어 가로채기 함정이에요, This 의 짝이 바뀌어 버려요.']], short: ['이 번은 뒤 This 의 짝을 빼앗는 지시어 선행어 가로채기 함정이에요.'] },
    3: { k: 4, long: [['「true, true, true, 세 번 이어지네」 삼 번 고른 친구들이죠.', '겨울잠 다음은 포식자를 피하는 예예요. 같은 이점 줄이에요? // 네, 이점 쪽.', '대가 얘기를 끼울 틈이 없어요.'], ['출제자는 true 의 메아리로 자리를 골라 보게 했어요.', '어휘 공명 유인 함정이에요, 낱말은 울려도 내용은 안 이어져요.']], short: ['삼 번은 true 메아리에 끌린 어휘 공명 유인 함정이에요.'] },
    4: { k: 5, long: [['「앞 절반을 정리하는 총평이 여기겠지」 사 번 고른 친구들이에요.', '뒤 On the other hand 는 뭘 뒤집어요? // 대사 절약이라는 앞 설명.', '그 사이에 끼면 뒤집을 대상이 흐려져요.'], ['출제자는 반전 표지 앞자리를 정리 자리처럼 보이게 했어요.', '반전 표지 선점 함정이에요, 이 문장은 반전 뒤 이야기를 받아야 해요.']], short: ['사 번은 반전 앞에 끼운 반전 표지 선점 함정이에요. 받을 말이 뒤에 있어요.'] },
  },
})

items['M2206#40'] = item('M2206#40', {
  note: {
    roles: ['claim', 'support', 'support', 'support', 'summary'],
    evidence: [1],
    support: [2, 3],
    frame: '줄지은 활엽수 = 소유의 범위와 영원함 선언 → 대대로 남는 증인 → 애국 행위로 여겨짐',
    lureSpots: { 1: [1], 2: [1, 3], 4: [3], 5: [1, 3] },
    lureHow: {
      1: '(B)는 그럴듯하게 두고 (A)를 영원함과 반대인 불안정으로 뒤집었다',
      2: '(A)는 불안정, (B)는 과장으로 두 칸을 다 원문과 반대로 기울였다',
      4: '(A)는 맞혀 두고 (B)를 진짜 충성과 반대인 조작으로 바꿨다',
      5: '선언이라는 낱말을 공식성으로 넓히고 (B)를 정당화로 바꿨다',
    },
    pairs: {
      answer: [
        { from: 'the permanence of their claim', to: '(A) lasting', k: '(A)' },
        { from: 'regarded as a patriotic act', to: '(B) exhibition', k: '(B)' },
        { from: 'from age to age', to: '오래가는', k: '방향' },
      ],
      lures: {
        1: [{ from: 'permanence', to: 'unstable', k: '(A)', kind: '방향 뒤집힘', keep: 'confirmation' }],
        2: [{ from: 'a patriotic act', to: 'exaggeration', k: '(B)', kind: '방향 뒤집힘', keep: 'unstable' }],
        4: [{ from: 'a patriotic act', to: 'manipulation', k: '(B)', kind: '방향 뒤집힘', keep: 'lasting' }],
        5: [{ from: 'to declare', to: 'official', k: '(A)', kind: '범위 키움', keep: 'declare' }],
      },
    },
  },
  cl: ['the permanence of their claim 이 (A)를, 애국 행위로 여겨졌다는 말이 (B)를 정한다', [1, 3], ['the permanence of their claim']],
  O: [
    ['여러분, 요약 문제를 「(A)부터 맞으면 끝」 하다가 틀려요. 같은 (A)가 둘씩 있거든.', '칸마다 원문 말의 방향을 따로 맞대야 해.', '(A)는 땅 claim 의 무슨 성질? // 얼마나 오래가는지.', '(B)는 나무 심기와 나라에 대한 마음의 관계.'],
    ['두 칸, 두 근거. 하나씩 찾아요.'],
  ],
  T: [
    ['sentence:1', ['귀족들이 hardwood 를 줄지어 심었대. 왜? //', en('the permanence of their claim'), '소유가 영원하다는 걸 선언하려고.', '그럼 (A)는? // 오래가는 쪽.']],
    ['sentence:2', ['잡지 인용도 같은 말이야. 대대로 이어지는 살아 있는 증인.']],
    ['sentence:3', ['나무 심기는 애국 행위로 여겨졌대.', '해군에 hardwood 가 모자랐거든. // 그러니 심는 건? // 충성을 내보이는 일.']],
    ['answer', ['요약문 두 칸은 글의 결론을 줄인 것.', '(A)는 오래가는, (B)는 보여 주기. // 둘 다 맞는 짝 하나.']],
  ],
  TP: pick([1], '나무를 줄지어 심은 까닭을 말하는 문장을 짚어 보세요'),
  L: {
    1: { k: 1, long: [['「confirmation, 충성 확인이면 그럴듯한데」 일 번 고른 친구들이죠.', '(A)부터 봐요. unstable, 불안정하다. // 영원함과 같은 쪽이에요? // 정반대.', '나무는 대대로 남는 증인이었어요.'], ['출제자는 (B)를 그럴듯하게 두고 (A)를 거꾸로 놨어요.', '반대 진술 함정이에요, (A) 하나가 원문 방향과 어긋나요.']], short: ['일 번은 영원함을 불안정으로 뒤집은 반대 진술 함정이에요.'] },
    2: { k: 3, long: [['「exaggeration, 귀족이면 과시니까」 이 번 고른 친구들이에요.', '지문은 나무 심기를 진짜 애국 행위로 여겼대요. 부풀린 거예요? // 아니요.', '(A) unstable 도 영원함과 반대예요.'], ['출제자는 두 칸을 다 반대쪽으로 기울였어요.', '반대 진술 함정이에요, 불안정도 과장도 원문의 말과 거꾸로예요.']], short: ['이 번은 두 칸을 다 거꾸로 놓은 반대 진술 함정이에요.'] },
    4: { k: 3, long: [['「lasting 이 맞으니 이거다」 사 번 고른 친구들, (A)에서 멈췄죠.', '(B) manipulation 은 꾸며 낸다는 말이에요. 지문의 충성이 가짜예요? // 해군에 진짜 필요했어요.', '(B)에서 갈려요.'], ['출제자는 (A)를 맞혀 놓고 (B)만 부정으로 바꿨어요.', '반대 진술 함정이에요, 진짜 충성을 조작으로 뒤집었어요.']], short: ['사 번은 (A)는 맞고 (B)를 조작으로 뒤집은 반대 진술 함정이에요.'] },
    5: { k: 1, long: [['「declare 가 있네, 공식 선언이니 official」 오 번 고른 친구들이에요.', '(A) 자리에서 원문이 강조한 건 공식성이에요, 영원함이에요? // 영원함.', 'justification 도 정당화라 원문과 결이 달라요.'], ['출제자는 선언이라는 낱말을 공식이라는 더 넓은 말로 바꿨어요.', '범위 과대 함정이에요, 지문이 말한 건 오래감이지 공식성이 아니에요.']], short: ['오 번은 선언을 공식으로 넓힌 범위 과대 함정이에요.'] },
  },
})

items['M2206#41'] = item('M2206#41', {
  note: {
    roles: ['background', 'background', 'turn', 'claim', 'question', 'support', 'question', 'support', 'support', 'question', 'support', 'support', 'claim'],
    evidence: [3],
    support: [12],
    frame: '권리의 한계 → 적응하는 개념이 강점 → 세 물음(무엇 · 왜 · 어떻게) → 지금 다시 해석된다',
    lureSpots: { 1: [11], 2: [0, 1], 4: [7], 5: [8] },
    lureHow: {
      1: '위협으로 나온 기술들을 보호 기술의 부작용으로 바꿔 익숙한 생각을 붙였다',
      2: '도입부의 권리 충돌 논의만 잘라 제목으로 세웠다',
      4: '주장이 생긴 계기를 대는 구절로 글에 없는 규제 완화 논쟁을 지었다',
      5: '가족 · 집 · 서신을 간섭에서 지키자는 말을 개입 축소 구호로 뒤집었다',
    },
    pairs: {
      answer: [
        { from: 'it can adapt to meet', to: 'Evolving', k: '핵심' },
        { from: 'now being reinterpreted', to: 'Evolving Concepts and Practices', k: '풀이' },
        { from: 'The right to privacy', to: 'The Right to Privacy', k: '대상' },
      ],
      lures: {
        1: [{ from: 'pose new threats to privacy', to: 'Side Effects of Privacy Protection', k: '대상', kind: '익숙한 생각', keep: 'technological advances' }],
        2: [{ from: 'right to freedom of expression', to: 'Legal Domain', k: '범위', kind: '범위 좁힘', keep: 'claims' }],
        4: [{ from: 'took offence at such observation', to: 'Looser Privacy Regulations', k: '대상', kind: '없는 논쟁', keep: 'powerful people' }],
        5: [{ from: 'correspondence from arbitrary', to: 'Reduce State Intervention', k: '방향', kind: '방향 뒤집힘', keep: 'interference' }],
      },
    },
  },
  cl: ['it can adapt 로 개념의 강점을 말하고, now being reinterpreted 로 같은 변화를 다시 짚는다', [3, 12], ['it can adapt', 'now being reinterpreted']],
  O: [
    ['여러분, 뒤쪽에 데이터, 인터넷이 몰려 있죠. 「그러니 그게 제목이지」, 여기서 많이 넘어져요.', '필자가 거듭 돌아오는 말을 찾아야 하거든.', '이 글은 사생활 claims 를 두고 물음을 세 번 던져. // 무엇인가, 왜 생겼나, 어떻게 지키나.', '그 답들이 모이는 말을 봐.', '셋을 묶어 봐.'],
    ['물음 셋을 다 덮는 제목이어야 해요.'],
  ],
  T: [
    ['sentence:3', ['사생활 개념의 강점이 뭐래? //', en('it can adapt to meet'), '바뀌는 기대와 기술에 맞춰 적응할 수 있대.', 'adapt, 변한다. 이게 축이야.']],
    ['sentence:10', ['역사적으로는 circulation 을 막는 방식으로 지켰대. // 지금은? // 새 위협이 생겼지.']],
    ['sentence:12', [en('now being reinterpreted'), '지금 다시 해석되고 있대. // 또 변한다, 같은 말로 돌아왔어.']],
    ['answer', ['제목은 필자가 거듭 돌아오는 말을 줄인 것.', '사생활권, 그리고 변해 온 개념과 실천. // 그 두 말을 묶은 제목 하나.']],
  ],
  TP: pick([3], '사생활 개념의 강점을 말하는 문장을 짚어 보세요'),
  L: {
    1: { k: 11, long: [['「데이터, 디지털, 인터넷, 기술 부작용이네」 일 번 고른 친구들이죠.', '그 기술들은 사생활에 뭘 한대요? // 새 위협을 던진대요.', '보호 기술이 아니라 위협 쪽이에요.'], ['출제자는 기술 하면 부작용이라는 익숙한 생각을 붙였어요.', '지문 밖 상식 함정이에요, 보호 기술의 부작용은 글에 없어요.']], short: ['일 번은 기술 부작용이라는 익숙한 생각을 붙인 지문 밖 상식 함정이에요.'] },
    2: { k: 0, long: [['「표현의 자유, 범죄 예방, 권리 충돌이네」 이 번 고른 친구들이에요.', '그 얘기는 글 첫머리에서 끝나요. 그 뒤는? // 세 물음과 변화.', '법적 범위는 글의 한 조각이에요.'], ['출제자는 도입부 논의만 잘라 제목으로 세웠어요.', '범위 과소 함정이에요, 개념이 변해 왔다는 중심이 빠졌어요.']], short: ['이 번은 도입부만 남긴 범위 과소 함정이에요. 변화가 빠졌어요.'] },
    4: { k: 7, long: [['「힘 있는 사람들이 불쾌해했대, 규제 완화의 수혜자?」 사 번 고른 친구들이죠.', '그 구절은 사생활 주장이 왜 생겼는지 대는 자리예요. 규제를 느슨하게 하자는 말 있어요? // 없어요.', '누가 이득을 보는지 따지는 문장도 없어요.'], ['출제자는 한 구절로 글에 없는 논쟁을 지었어요.', '무관 함정이에요, 글은 개념이 어떻게 바뀌어 왔는지를 말해요.']], short: ['사 번은 글에 없는 규제 완화를 지어낸 무관 함정이에요.'] },
    5: { k: 8, long: [['「arbitrary interference, 국가 개입을 줄이자는 거네」 오 번 고른 친구들이에요.', '그 구절은 가족과 집을 간섭에서 지킨다는 말이에요. 보호를 줄이자는 거예요? // 지키자는 거예요.', '방향이 거꾸로예요.'], ['출제자는 지키자는 말을 줄이자는 구호로 뒤집었어요.', '반대 진술 함정이에요, 글은 보호가 다시 해석된다고 할 뿐이에요.']], short: ['오 번은 지키자는 말을 개입 축소로 뒤집은 반대 진술 함정이에요.'] },
  },
})

items['M2206#42'] = item('M2206#42', {
  noStamp: true,
  note: {
    roles: ['background', 'background', 'turn', 'claim', 'question', 'support', 'question', 'support', 'support', 'question', 'support', 'support', 'claim'],
    evidence: [3],
    support: [2],
    frame: '현대 개념으로 가면 경계 긋기는? → 적응하는 것이 강점 → 경계는 고정되지 않는다',
    lureSpots: { 1: [1], 3: [5, 10], 4: [8], 5: [11, 12] },
    lureHow: {
      1: '앞 문장의 제한에 이어 또 다른 이익이 범위를 좁힌다는 뜻이라 similarly 가 맞다',
      3: '허락 없이 퍼지면 안 된다는 뜻이고 뒤 restricting circulation 과 같은 방향이다',
      4: 'from 뒤 막아야 할 침해 자리라 interference 가 맞다',
      5: '최근 기술이 새 위협을 내놓는다는 뜻이라 뒤 challenges 와 맞물린다',
    },
    typeScene: {
      kind: 'vocab',
      clues: ['it can adapt', 'changing expectations'],
      need: '현대 개념에서는 경계를 정하기가 더 어렵다',
      word: 'easier',
      says: '경계를 정하기 쉽다',
      swap: 'harder',
    },
    pairs: {
      answer: [
        { from: 'it can adapt to meet', to: '경계가 고정되지 않음', k: '조건' },
        { from: 'the strength of the notion', to: '적응이 강점', k: '평가' },
        { from: 'easier', to: 'harder 가 와야 할 자리', k: '밑줄' },
      ],
      lures: {
        1: [{ from: 'may extend only to the point', to: 'similarly', k: '연결', kind: '같은 모양의 제한', keep: 'restricted' }],
        3: [{ from: 'restricting circulation', to: 'circulated', k: '방향', kind: '같은 낱말 되풀이', keep: 'without our permission' }],
        4: [{ from: 'protect ... from', to: 'interference', k: '자리', kind: '막을 대상', keep: 'arbitrary' }],
        5: [{ from: 'meet those challenges', to: 'pose', k: '연결', kind: '위협 제기', keep: 'new threats' }],
      },
    },
  },
  cl: ['it can adapt 가 강점이라면 경계는 고정되지 않으니, 경계 긋기가 쉬워진다는 말과 어긋난다', [2, 3], ['it can adapt']],
  O: [
    ['여러분, 밑줄 다섯 개를 보고 「다 그럴듯한데?」 하면 틀려요.', '낱말 하나하나는 다 자연스럽거든. 문맥 방향을 봐야 해.', '방향은 어디서 정해져? // 바로 뒤 strength 문장의 평가, 그게 앞을 어떻게 부르는지.'],
    ['밑줄 낱말을 반대말로 바꿔 읽어 보는 게 도구예요.'],
  ],
  T: [
    ['sentence:2', ['However 로 꺾는 문장이에요.', '재산 개념을 떠나 현대의 사생활 개념으로 가면, 경계 긋기가 어떻다고? // 더 쉬워진대.', '정말 easier 야? // 다음 문장에 물어봐.']],
    ['sentence:3', [en('it can adapt to meet'), '이게 사생활 개념의 강점이래. 바뀌는 기대에 맞춰 적응하는 것.', '적응한다는 건 경계가 고정돼 있다는 뜻이야? // 아니지, 유연하다는 뜻.', '쉬워지면 이상하지.', '경계가 흐려져.']],
    ['answer', ['문맥이 낱말이 가야 할 방향을 정한다.', '경계 긋기는 쉬워지는 게 아니라 어려워져요. // 반대말로 읽어야 앞뒤가 붙어요.']],
  ],
  TP: pick([3], '사생활 개념의 강점을 평가하는 문장을 짚어 보세요'),
  L: {
    1: { k: 1, long: [['「similarly, 비슷하게? 뭐랑?」 일 번 고른 친구들, 비교 대상이 안 보였죠.', '첫머리 문장도 사생활권이 다른 권리를 제한하지 않는 선까지라 했어요. // 또 다른 이익에 제한된다.', '같은 모양의 제한이 두 번이라 similarly 가 자연스러워요.'], ['출제자는 비교 낱말을 앞 문장과 떨어뜨려 보이게 했어요.', '범죄 예방과 공중 보건, 또 다른 이익이 범위를 좁힌다는 말이에요.']], short: ['일 번은 앞 문장처럼 또 제한된다는 뜻이라 similarly 가 맞아요.'] },
    3: { k: 5, long: [['「circulated, 퍼뜨려진다가 맞나?」 삼 번 고른 친구들이에요.', '허락 없이 정보와 이미지가 어떻게 되면 안 된대요? // 퍼지면 안 된다.', '뒤에서도 유포를 막아 사생활을 지켰다고 해요.'], ['출제자는 같은 낱말 circulation 이 뒤에 다시 나오는 걸 감춰 뒀어요.', '유포를 막는 게 보호라서 circulated 가 제자리예요.']], short: ['삼 번은 뒤 restricting circulation 과 같은 방향이라 그대로 맞아요.'] },
    4: { k: 8, long: [['「interference, 간섭이 왜 나와?」 사 번 고른 친구들이죠.', 'from 뒤는 무엇에서 지킨다는 자리예요. // 막아야 할 침해.', '가족, 집, 서신을 자의적 간섭에서 지킨다. 뜻이 서요.'], ['출제자는 부정적인 낱말이라 틀려 보이게 했어요.', '지켜야 할 것에서 떼어 낼 대상이라 부정어가 맞는 자리예요.']], short: ['사 번은 from 뒤 막아야 할 대상이라 interference 가 제자리예요.'] },
    5: { k: 11, long: [['「pose, 기술이 위협을 제기한다?」 오 번 고른 친구들이에요.', '데이터 저장, 디지털 이미지, 인터넷이 사생활에 뭘 해요? // 새 위협.', '그래서 끝 문장이 그 도전에 맞춰 다시 해석한대요.'], ['출제자는 쉬운 동사라 오히려 의심하게 만들었어요.', '위협을 내놓는다는 뜻이라 뒤 문장의 challenges 와 맞물려요.']], short: ['오 번은 새 위협을 제기한다는 뜻이라 pose 가 맞아요.'] },
  },
})

items['M2206#43'] = item('M2206#43', {
  note: {
    roles: ['A', 'A', 'A', 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'D', 'D', 'D', 'D', 'D', 'D', 'D', 'D'],
    evidence: [8],
    support: [14, 25],
    frame: '물살 속 물음 → 대답과 풍경 감탄 → 동의와 고백 → 고백에 맞장구',
    lureSpots: { 1: [5, 7], 2: [8, 14], 4: [27, 0], 5: [25, 16] },
    lureHow: {
      1: '대사로 시작한다는 모양만 보고 (B)를 물음 뒤에 붙였지만, a good point 가 받을 발언이 (A)에 없다',
      2: '물음에 답하는 (C)까지는 맞히고, 고백이 오기 전에 맞장구를 붙였다',
      4: 'water · afraid 처럼 겹치는 낱말로 (D)를 당겨 (A)의 물음을 버렸다',
      5: '마무리 분위기로 (D)를 앞세워 감탄보다 동의가 먼저 오게 했다',
    },
    typeScene: {
      kind: 'chain',
      links: [
        { from: '(A)', to: '(C)', by: '사건', tail: 'Aren’t (a) you scared?', head: 'I’m great!' },
        { from: '(C)', to: '(D)', by: '인물', tail: 'No wonder rafting is the best', head: 'Agreeing with her friend' },
        { from: '(D)', to: '(B)', by: '사건', tail: 'more confidence when I’m interviewing', head: 'You’ve got a good point' },
      ],
    },
    pairs: {
      answer: [
        { from: 'I’m great!', to: '(A) → (C)', k: '사건' },
        { from: 'Agreeing with her friend', to: '(C) → (D)', k: '인물' },
        { from: 'a real advantage to graduate', to: '(D) → (B)', k: '사건' },
      ],
      lures: {
        1: [{ from: 'You’ve got a good point', to: '(A) 바로 뒤', k: '지시', kind: '받을 발언 없음', keep: '대사 시작' }],
        2: [{ from: 'a real advantage to graduate', to: '(C) 바로 뒤', k: '조건', kind: '고백 건너뜀', keep: 'I’m great!' }],
        4: [{ from: 'afraid of water', to: '(A) 바로 뒤', k: '낱말', kind: '낱말 반복', keep: 'water' }],
        5: [{ from: 'Agreeing with her friend', to: '(A) 바로 뒤', k: '차례', kind: '동의 먼저', keep: 'rafting' }],
      },
    },
  },
  cl: ['Agreeing with her friend 가 래프팅 감탄을 받으니, 감탄이 든 단락 뒤에 동의 단락이 선다', [25], ['Agreeing with her friend']],
  O: [
    ['여러분, 이야기 순서에서 「대사로 시작하니까 물음에 바로 답하는 거네」 하면 틀려요.', '대사가 받는 말이 뭔지 봐야 하거든.', '(A) 끝은 물음이야. // 괜찮아? 무섭지 않아? // 이 물음에 대답하는 단락을 찾아.'],
    ['물음, 감탄, 고백. 말이 말을 받는 차례를 따라가요.'],
  ],
  T: [
    ['sentence:14', [en('I’m great!'), '물음에 바로 대답하지. // 그러니 (A) 다음은 (C).', '(C) 끝에서 Mia 가 래프팅이 최고래.']],
    ['sentence:25', [en('Agreeing with her friend'), '친구 말에 동의하며. // 누구 말에? // (C) 끝의 Mia 말에.', '그러니 (C) 다음은 (D).']],
    ['sentence:8', ['(D) 끝에서 Sophia 가 졸업과 모험 얘기를 꺼내.', en('a real advantage to graduate'), '좋은 지적이래, 그리고 졸업 얘기를 받지. // graduate 얘기는 어디 있어? // (D) 끝.', '그러니 (B)가 마지막.']],
    ['answer', ['이야기 단락은 사건이 일어난 차례로 선다.', '물음과 대답, 감탄과 동의, 고백과 맞장구. // 세 고리가 다 잠겨요.']],
  ],
  TP: pick([8], '앞 사람의 고백에 맞장구치는 말이 든 문장을 짚어 보세요'),
  L: {
    1: { k: 7, long: [['「(B)가 대사로 시작하니 물음에 대한 답이지」 일 번 고른 친구들이죠.', '(B) 첫머리는 좋은 지적이래요. 괜찮냐는 물음에 좋은 지적? // 안 맞죠.', '인정할 앞 발언이 (A)에는 없어요.'], ['출제자는 대사 모양만 보고 붙이게 했어요.', '지시어 선행사 절단 함정이에요, a good point 가 받을 말이 (A)에 없어요.']], short: ['일 번은 good point 가 받을 말이 없는 지시어 선행사 절단 함정이에요.'] },
    2: { k: 14, long: [['「(C)가 물음에 답하니까 그다음 대화가 이어지겠지」 이 번 고른 친구들이에요.', '(C) 다음까지는 맞아요. 근데 (B)의 졸업 얘기는 무엇을 받아요? // (D) 끝 고백.', '그 고백 없이 (B)가 오면 맞장구가 허공에 떠요.'], ['출제자는 첫 고리만 맞히고 둘째 고리를 끊었어요.', '조건-귀결 절단 함정이에요, 고백이 먼저 와야 맞장구가 와요.']], short: ['이 번은 고백 앞에 맞장구를 놓은 조건-귀결 절단 함정이에요.'] },
    4: { k: 27, long: [['「물을 무서워했다, 물살 장면이랑 딱 겹치네」 사 번 고른 친구들이죠.', '(D)를 바로 붙이면 (A)의 물음은 누가 받아요? // 아무도 안 받아요.', '낱말이 겹친다고 장면이 이어지는 건 아니에요.'], ['출제자는 water, afraid 같은 낱말로 (D)를 당겼어요.', '어휘 반복 유인 함정이에요, 대답 없이 물음이 버려져요.']], short: ['사 번은 물 낱말이 겹친다고 (D)를 당긴 어휘 반복 유인 함정이에요.'] },
    5: { k: 25, long: [['「이유가 밝혀지고 풍경으로 닫히면 멋지잖아」 오 번 고른 친구들이에요.', '(D) 첫머리 Agreeing, 동의할 앞 발언이 어디 있어요? // (C) 끝.', '(D)가 (C)보다 앞서면 동의가 말보다 먼저 와요.'], ['출제자는 마무리 분위기로 사건 차례를 뒤집었어요.', '시간·인과 순서 역전 함정이에요, 감탄이 먼저, 동의가 뒤예요.']], short: ['오 번은 동의를 감탄보다 앞에 놓은 시간·인과 순서 역전 함정이에요.'] },
  },
})

items['M2206#44'] = item('M2206#44', {
  note: {
    evidence: [9],
    support: [11],
    frame: '따옴표 안 인칭은 따옴표를 여는 전달 동사의 화자 · 청자로 정한다',
    lureSpots: { 1: [5, 6], 3: [13], 4: [18, 21], 5: [28, 31] },
    lureHow: {
      1: '따옴표 안 you 를 말하는 Mia 쪽에 붙이게 했지만, Mia shouted to Sophia 가 청자를 정한다',
      3: '바로 앞 her friends 에 붙이게 했지만, her own 은 주어 Sophia 를 가리킨다',
      4: '단락이 섞여 인쇄된 순서대로 앞 화자를 남기게 했지만, 같은 단락에서 둘러본 사람은 Sophia 다',
      5: '긴 인용을 앞 화자에 이어 붙이게 했지만, Sophia explained 가 화자를 정한다',
    },
    typeScene: {
      kind: 'refer',
      marks: [
        { n: '(a)', word: 'you', act: '무섭지 않냐는 물음을 듣는다', owner: 'Sophia' },
        { n: '(b)', word: 'I', act: '몽골 경험에서 많이 배웠다', owner: 'Rebecca', odd: true },
        { n: '(c)', word: 'her', act: '물에 비친 자기 모습을 본다', owner: 'Sophia' },
        { n: '(d)', word: 'she', act: '경치에 감탄해 소리친다', owner: 'Sophia' },
        { n: '(e)', word: 'me', act: '면접에서 자신감을 얻고 싶다', owner: 'Sophia' },
      ],
    },
    pairs: {
      answer: [
        { from: 'Rebecca quickly added', to: '화자 Rebecca', k: '화자' },
        { from: 'I went to Mongolia', to: '같은 따옴표 안 I', k: '행동' },
      ],
      lures: {
        1: [{ from: 'Mia shouted to Sophia', to: '청자 Sophia', k: '청자', kind: '인칭 전환', keep: 'you' }],
        3: [{ from: 'Listening to her friends, Sophia', to: '주어 Sophia', k: '주어', kind: '가까운 명사', keep: 'her' }],
        4: [{ from: 'Sophia looked around', to: '같은 단락 Sophia', k: '단락', kind: '인쇄 순서', keep: 'she' }],
        5: [{ from: 'Sophia explained', to: '화자 Sophia', k: '화자', kind: '화자 오인', keep: 'me' }],
      },
    },
  },
  cl: ['Rebecca quickly added 가 연 따옴표 안의 I 는 끝까지 같은 화자를 가리킨다', [9, 11], ['Rebecca quickly added']],
  O: [
    ['여러분, 지칭 문제에서 「가까운 이름이 주인이지」 하면 틀려요.', '따옴표 안의 I, you 는 말하는 사람이 정하거든.', '그럼 뭘 먼저 봐? // 따옴표를 여는 전달 동사. // said, added, shouted.'],
    ['전달 동사부터 보면 됩니다. // 누가 말했나, 누구에게 했나.', '그게 I 와 you 를 정해요.'],
  ],
  T: [
    ['sentence:9', [en('Rebecca quickly added'), '따옴표를 Rebecca 가 열었지. // 그 안의 I 는 누구? // Rebecca.', '몽골에 간 사람, 영어를 가르친 사람.', '두 달 있었지.', '다 같은 I 야.']],
    ['sentence:11', ['밑줄 I 도 그 따옴표 안. // 그러니 Rebecca.', '화자는 안 바뀌었어.']],
    ['map', ['나머지는 다 Sophia. // Mia 가 Sophia 에게 묻는 you, Sophia 자신의 모습.', '경치에 소리친 she, 면접 얘기 속 me.', '전부 한 사람.']],
    ['answer', ['대명사는 그 행동을 한 사람을 가리킨다.', '말을 이어 간 사람이 다르니 가리키는 사람도 달라요. // 하나만 Rebecca.']],
  ],
  TP: pick([9], '몽골 얘기를 시작하는 사람이 드러난 문장을 짚어 보세요'),
  L: {
    1: { k: 5, long: [['「you 는 그냥 듣는 사람 누구나겠지」 일 번 고른 친구들이죠.', '따옴표를 여는 말이 뭐예요? // Mia shouted to Sophia.', '듣는 사람이 Sophia 로 정해졌어요. 말하는 Mia 가 아니에요.'], ['출제자는 따옴표 안 you 를 말하는 Mia 쪽에 붙이게 했어요.', '직접화법 인칭 전환 함정이에요, you 는 듣는 Sophia 예요.']], short: ['일 번 you 는 Mia 가 말을 건 Sophia, 직접화법 인칭 전환 함정이에요.'] },
    3: { k: 13, long: [['「her friends 가 바로 앞이니 친구들 쪽이지」 삼 번 고른 친구들이에요.', 'Listening to her friends 다음 주어가 누구예요? // Sophia.', '물에 비친 자기 모습을 본 사람도 Sophia 예요.'], ['출제자는 바로 앞 사람 표현에 붙이게 했어요.', '최근접 명사 이끌림 함정이에요, her own 이 주어 Sophia 를 가리켜요.']], short: ['삼 번 her 는 주어 Sophia, 최근접 명사 이끌림 함정이에요.'] },
    4: { k: 18, long: [['「인쇄 순서대로면 앞 단락 화자가 남아 있지」 사 번 고른 친구들이죠.', '같은 단락 앞 문장에서 누가 둘러봤어요? // Sophia.', '와, 경치 좋다 하고 소리친 사람도 그 Sophia 예요.'], ['출제자는 단락이 섞여 인쇄된 걸 이용했어요.', '단락 순서 오판 함정이에요, 같은 단락 안에서 주인을 찾아요.']], short: ['사 번 she 는 둘러본 Sophia, 단락 순서 오판 함정이에요.'] },
    5: { k: 28, long: [['「앞 화자 말이 이어지는 거겠지」 오 번 고른 친구들이에요.', '따옴표를 여는 말은? // Sophia explained.', '면접 때 자신감 얘기를 한 사람도 Sophia 예요.'], ['출제자는 긴 인용을 앞 화자에 이어 붙이게 했어요.', '인용 화자 오인 함정이에요, me 는 설명하는 Sophia 예요.']], short: ['오 번 me 는 설명하는 Sophia, 인용 화자 오인 함정이에요.'] },
  },
})

items['M2206#45'] = item('M2206#45', {
  noStamp: true,
  note: {
    evidence: [30],
    support: [29],
    frame: '때 하나(전 → 후)가 뒤집힌 진술',
    lureSpots: { 1: [3], 2: [9, 10], 3: [16], 4: [27, 28] },
    lureHow: {
      1: 'Mia 와 Rebecca 가 보트 균형을 잡으려 힘껏 저었다는 문장과 맞는다',
      2: '몽골에 가서 두 달 영어를 가르친 사람이 Rebecca 라 맞는다',
      3: '보트가 흔들려도 바위에 부딪치지 않았다는 문장과 맞는다',
      4: '래프팅 전에는 물을 무서워했다는 Sophia 의 답과 맞는다',
    },
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '행동', choice: '①', text: 'Mia 와 Rebecca 가 균형을 잡으려 저었다' },
        { k: '주체', choice: '②', text: 'Rebecca 가 몽골에서 영어를 가르쳤다' },
        { k: '행동', choice: '③', text: '보트는 바위에 부딪치지 않았다' },
        { k: '때', choice: '④', text: '래프팅 전에는 물을 무서워했다' },
        { k: '때', choice: '⑤', text: '모험은 졸업 전에 하고 싶었다', off: true },
      ],
      content: '선지 내용 — 졸업 전을 졸업 후로 바꿨다',
      pick: '적절하지 않은 것을 찾는다 → 이 선지가 답',
    },
    pairs: {
      answer: [
        { from: 'before I do', to: '대학 졸업 후에', k: '때' },
        { from: 'to test my bravery', to: '용기를 시험할', k: '대상' },
      ],
      lures: {
        1: [{ from: 'to balance the boat', to: '균형을 유지하려고', k: '행동', kind: '그대로 옮김', keep: 'Mia and Rebecca' }],
        2: [{ from: 'Teaching English there', to: '영어를 가르친 경험', k: '주체', kind: '그대로 옮김', keep: 'Mongolia' }],
        3: [{ from: 'avoid hitting any rocks', to: '부딪치지 않았다', k: '행동', kind: '그대로 옮김', keep: 'rocks' }],
        4: [{ from: 'I was before I started rafting', to: '래프팅 전에 두려워했다', k: '때', kind: '그대로 옮김', keep: 'afraid of water' }],
      },
    },
  },
  cl: ['before I do 의 do 가 graduate 를 받아, 하고 싶던 일은 그 전에 할 일이 된다', [29, 30], ['before I do', 'graduate']],
  O: [
    ['여러분, 긴 이야기 일치 문제를 「다 읽었으니 기억으로 풀자」 하다가 틀려요.', '선지는 한 성분만 살짝 바꾸거든. 특히 때.', '그럼 선지는 어떻게 봐? // 선지마다 문장을 찾아 맞대.', '주체, 대상, 행동, 때를 하나씩.'],
    ['기억 말고 문장. 그게 이 유형의 습관이에요.', '때 표현은 특히 어떻게 봐? // before 와 after 를 동그라미 쳐요.'],
  ],
  T: [
    ['map', ['보트 균형? // 친구 둘이 뒤에서 열심히 저었대. // 맞아.', '몽골에서 영어? // 두 달 가르쳤대.', '바위? // 피했대. 물이 무서웠다? // 래프팅 전엔 그랬대.']],
    ['sentence:30', [en('before I do'), 'do 가 뭘 받아? // 앞 문장의 graduate.', '졸업하기 전에 대담한 일을 하고 싶었대.', '선지는? // 졸업 후에. // 때가 뒤집혔어.']],
    ['answer', ['선지는 지문 진술의 한 성분을 바꾼다.', '모험도 용기도 그대로, 바뀐 건 전과 후. // 그래서 적절하지 않은 진술이에요.']],
  ],
  TP: pick([30], 'Sophia 가 모험을 언제 하고 싶었는지 드러난 문장을 짚어 보세요'),
  L: {
    1: { k: 3, long: [['「친구들이 애썼다고? 그냥 탔던 거 아냐?」 일 번 고른 친구들, 기억이 흐렸죠.', 'Mia 와 Rebecca 가 뒤에서 뭘 했대요? // 보트 균형을 잡으려고 힘껏 저었대요.', 'Sophia 는 앞에 있었고요.'], ['출제자는 장면 앞쪽 한 줄에 사실을 숨겨 뒀어요.', 'to balance the boat, 목적까지 선지와 같아요.']], short: ['일 번은 균형을 잡으려 저었다는 줄과 그대로 맞아요.'] },
    2: { k: 9, long: [['「몽골? 누가 갔더라?」 이 번 고른 친구들, 이름이 헷갈렸죠.', '몽골에 갔다는 따옴표를 누가 열었어요? // Rebecca.', '거기서 두 달 영어를 가르쳤대요.'], ['출제자는 인물 이름과 경험을 짝지어 기억 시험을 냈어요.', '경험한 사람도, 한 일도 지문 그대로예요.']], short: ['이 번은 Rebecca 가 몽골에서 가르친 영어 수업 그대로예요.'] },
    3: { k: 16, long: [['「보트가 마구 흔들렸으니 부딪쳤겠지」 삼 번 고른 친구들이죠.', '흔들려도 바위는 어떻게 했대요? // 피했대요.', '물살은 거칠었지만 사고는 없었어요.'], ['출제자는 거친 물살 장면으로 사고를 떠올리게 했어요.', 'avoid hitting any rocks, 바위에 안 부딪쳤다는 그대로예요.']], short: ['삼 번은 흔들려도 바위는 피했다는 문장과 같아요.'] },
    4: { k: 28, long: [['「물을 무서워했다고? 래프팅 고른 사람이?」 사 번 고른 친구들이에요.', 'Mia 가 물을 무서워하지 않았냐고 묻자 Sophia 가 뭐래요? // 래프팅 전엔 그랬다.'], ['출제자는 의외의 사실을 진술로 세워 의심하게 했어요.', '래프팅 전에는 두려워했다, 때까지 선지와 같아요.']], short: ['사 번은 래프팅 전엔 무서워했다는 Sophia 의 답 그대로예요.'] },
  },
})

module.exports = items
