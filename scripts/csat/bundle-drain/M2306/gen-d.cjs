// scripts/csat/bundle-drain/M2306/gen-d.cjs — M2306 #39 · #40 · #41 · #43 · #44 item-v1 작성본(원천: input.json · 최신 발행 분석)
// #42 · #45 는 fast lane 작성분을 회차 파일에 그대로 둔다. 세트(41~42 · 43~45)는 다른 문항의 정답 · 판정 결론을 말하지 않는다.
const { en, open, transform, lure } = require('./lib.cjs')
const items = {}

// ── #39 R-INSERT ────────────────────────────────────────────────
items['M2306#39'] = {
  note: {
    roles: ['given', 'topic', 'question', 'case', 'claim', 'evidence', 'reason', 'reason', 'contrast'],
    evidence: [6],
    support: [5],
    lureSpots: { 1: [3, 4], 2: [4, 5], 4: [6, 7], 5: [7, 8] },
    lureHow: {
      1: '신호라는 말이 처음 나오기 전 자리에 신뢰도를 따지는 평가를 앞세웠다',
      2: '연구가 지지하는 the view 와 그 앞 생각 사이를 벌려 지지 대상을 바꿨다',
      4: '한 논증의 두 걸음인 두 If 문장 사이를 갈랐다',
      5: 'On the other hand 로 짝을 이룬 두 문장 사이에 평가를 밀어 넣었다',
    },
    pairs: {
      answer: [
        { from: 'causes a greater escape response', to: 'This 가 받는 결과', k: '앞 고리', hook: 'back' },
        { from: 'little to do with predation threat', to: '신뢰도를 푸는 설명', k: '뒤 고리', hook: 'fwd' },
      ],
      lures: {
        1: [{ from: 'its best response is to seek', to: '신호 등장 전', k: '첫 등장', kind: '평가할 말 없음', keep: '포식자' }],
        2: [{ from: 'support the view that', to: '생각과 연구 사이', k: '지시어', kind: '지지 대상 바뀜', keep: 'departure' }],
        4: [{ from: 'If one group member departs', to: '두 If 사이', k: '고리', kind: '논증 끊김', keep: 'reasons' }],
        5: [{ from: 'On the other hand', to: '대조 짝 사이', k: '고리', kind: '짝 끊김', keep: '결론 어조' }],
      },
    },
  },
  case_line: { cue: '한 마리가 떠나는 건 little to do with predation threat 일 수 있어, 믿을 만한 신호가 못 된다', evidence: [6], quotes: ['little to do with predation threat'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「이치에 맞는다는 평가니까 아무 원리 뒤에나 붙지」 이렇게 넣으면 틀려요.', '그 This 가 받을 결과가 앞에 있어야 하거든.', '주어진 문장이 뭘 평가해? // 정보의 믿음직함. 그럼 앞에 뭐가 와야 해? // 평가할 결과. 뒤엔? // 그 까닭이 와.'],
      ['주어진 문장의 앞뒤에 무엇이 와야 하는지 먼저 그려 둬요.', '앞에는 This 가 가리킬 관찰 결과, 뒤에는 믿음직함을 푸는 설명. 둘 다 걸리는 곳이에요.'],
      ['This makes sense 의 This 가 받을 것은?', ['앞에 나온 관찰 결과', '맨 처음 던진 질문']],
    ),
    transform: transform(
      'R-INSERT',
      [
        [5, ['새 연구가 나와요. 한 마리가 떠날 때, 여러 마리가 떠날 때. 어느 쪽에 더 크게 달아나? //', en('causes a greater escape response'), '여러 마리일 때래.', '이게 This 가 받을 결과야.']],
        [6, ['그다음 문장은 왜 그런지 풀어요. 무엇 때문에? //', en('little to do with predation threat'), '한 마리는 포식자랑 상관없이 떠났을 수도 있대.', '뭘 따지는 거야? // 정보가 믿을 만한지.', '주어진 문장은 앞을 받고, 뒤로 넘긴다.']],
        ['answer', ['연구 결과와 한 마리 이야기 사이에 넣어 봐요. 결과를 받아 평가하고, 뒤가 그 평가를 풀어.', '두 고리가 다 걸리는 자리 하나야.']],
      ],
      ['신호의 믿음직함을 푸는 설명이 시작되는 문장을 짚어 보세요', [6]],
    ),
    lures: {
      1: lure(1, 3,
        ['「숨는 게 최선이래, 이치에 맞지」 일 번 고른 친구들, 이랬죠.', en('its best response is to seek'), '혼자 숨는 이야기예요. 신호 얘기는 아직 없어요.'],
        ['출제자가 뭘 노렸어? // 원리처럼 들리는 문장에 평가를 붙이게 한 거예요.', '신호라는 말은 다음 문장에서 처음 나와요. 믿음직함을 따질 정보가 아직 없는 첫 등장 위반이에요.'],
        ['신호가 나오기도 전이라 따질 정보가 없으니, 첫 등장 위반이에요.']),
      2: lure(2, 5,
        ['「떠나면 위험 신호래, 그 신뢰도 얘기 바로 붙겠네」 이 번 고른 친구들, 이랬죠.', en('support the view that'), '연구가 지지하는 견해는 앞 생각을 받아요.'],
        ['사이를 벌리면 연구가 지지하는 대상이 주어진 문장으로 바뀌어요.', '앞 문장은 한 마리와 여러 마리를 가르지도 않았고요 — 지시어 선행사 절단이에요.'],
        ['the view 가 앞 생각을 받아야 하니 사이를 벌릴 수 없어서, 지시어 선행사 절단이에요.']),
      4: lure(4, 7,
        ['「상관없는 이유로 떠난다, 신뢰도 얘기랑 맞물리네」 사 번 고른 친구들, 이랬죠.', '두 If 문장을 이어 봐요. 하나는 떠난 까닭, 하나는 매번 달아나면 생길 일. 한 덩어리죠?'],
        ['한 논증의 두 걸음이라 사이를 가를 수 없어요. 평가할 결과도 앞에 이미 지나갔고요.', '조건-귀결 절단이에요.'],
        ['두 If 문장은 한 논증이라 사이에 끼울 수 없으니, 조건-귀결 절단이에요.']),
      5: lure(5, 8,
        ['「진짜 위협이라는 결론 앞에 총평을 두자」 오 번 고른 친구들, 이랬죠.', en('On the other hand'), '이 표지는 앞 문장과 짝을 이뤄요. 무엇과요? // 한 마리마다 달아나면 헛경보라는 말이요.'],
        ['짝 사이를 벌리면 설명이 평가보다 먼저 와 무엇을 뒷받침하는지 흐려져요.', '마무리 문장 위치 오판이에요.'],
        ['On the other hand 가 앞 문장과 짝이라 끼울 수 없으니, 마무리 문장 위치 오판이에요.']),
    },
  },
}

// ── #40 R-SUMMARY ───────────────────────────────────────────────
items['M2306#40'] = {
  note: {
    roles: ['topic', 'claim', 'claim', 'contrast', 'claim', 'support', 'summary'],
    evidence: [6],
    support: [1, 2, 4, 5],
    lureSpots: { 2: [4], 3: [1], 4: [3], 5: [2] },
    lureHow: {
      2: '앞 칸은 같게 두고, 두 집단의 차이를 말한 끝부분을 성장으로 바꿨다',
      3: 'less 가 이미 있는 칸에 움직이지 않는다를 그대로 옮겨 뜻을 뒤집었다',
      4: '몸의 움직임을 평가하지도, 서비스를 말하지도 않은 글에 무난한 낱말을 얹었다',
      5: '뒤 칸의 낯익은 표현에 기대게 하고 앞 칸 바람직함을 확인하지 않게 했다',
    },
    pairs: {
      answer: [
        { from: 'a passive non-moving container', to: 'less necessary', k: '(A)' },
        { from: 'mobility-structured social exclusion', to: 'inequality', k: '(B)' },
      ],
      lures: {
        2: [{ from: 'at the bottom of this power', to: 'growth', k: '(B)', kind: '차이를 성장으로', keep: '(A) necessary' }],
        3: [{ from: 'non-moving', to: 'less limited', k: '(A)', kind: '방향 뒤집힘', keep: '움직임' }],
        4: [{ from: 'most of their time at rest', to: 'desirable · service', k: '(A) · (B)', kind: '없는 평가', keep: '정보사회' }],
        5: [{ from: 'social exclusion', to: 'desirable … divide', k: '(A)', kind: '뒤 칸에 기댐', keep: 'social' }],
      },
    },
  },
  case_line: { cue: '요약문은 몸의 움직임이 bodily movement is less 한 상태와 이동 권한의 위아래를 두 칸에 담는다', evidence: [6], quotes: ['bodily movement is less'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「빨라지는 세상이니 몸도 더 움직이겠지」 이렇게 읽으면 틀려요.', '글은 몸이 오히려 멈춰 있다고 하거든.', '이동은 빨라져? // 빨라져. 그럼 몸은? // 가만히 실려 가. 권력은 누가 쥐어? // 끝 두 문장이 말해.'],
      ['요약 문제는 칸마다 원문 말의 방향을 맞대요.', '앞 칸은 몸이 얼마나 움직이는지, 뒤 칸은 사람들 사이 위아래가 어떤지. 따로 근거를 찾아요.'],
      ['요약문 앞 칸의 근거는 어디에 있을까요?', ['몸이 멈춰 실려 간다는 말', '스포츠를 즐긴다는 말']],
    ),
    transform: transform(
      'R-SUMMARY',
      [
        [1, ['앞 칸부터. 몸이 어떻게 된대? //', en('a passive non-moving container'), '움직이지 않는 그릇, 실려 다녀.', '쉬는 게 대부분이래. 그럼 몸의 움직임은? // 덜 필요해.']],
        [4, ['뒤 칸. 위에선 엘리트가 돈과 사람을 움직이고 자기는 안 움직여.', '아래는? //', en('mobility-structured social exclusion'), '이동 때문에 사회에서 밀려나.', '위아래가 갈리지. 불평등이야.']],
        [6, ['요약문에 넣어 봐요. 움직임이 덜 필요한 사람들, 그리고 사회적 불평등.', '칸마다 원문 말의 방향을 맞댄다.']],
        ['answer', ['두 칸이 다 맞는 짝이에요. 앞 칸만 맞는 짝은 반쪽이야.']],
      ],
      ['아래쪽 사람들이 밀려난다고 말하는 문장을 짚어 보세요', [4]],
    ),
    lures: {
      2: lure(2, 4,
        ['「앞 칸 necessary 맞네, 이거다」 이 번 고른 친구들, 이랬죠.', '앞 칸에서 멈추면 안 돼요. 뒤 칸 글은 뭘 말해요? // 아래쪽 사람들이 밀려난대요.'],
        ['출제자가 뭘 노렸어? // 앞 칸을 맞춘 순간 뒤 칸을 안 보게 한 거예요.', '성장이 아니라 두 집단의 차이예요 — 한 칸만 맞춘 부분 사실이에요.'],
        ['뒤 칸은 성장이 아니라 위아래 차이라서, 부분 사실이에요.']),
      3: lure(3, 1,
        ['「몸이 안 움직인대, 그럼 limited 지」 삼 번 고른 친구들, 이랬죠.', en('a passive non-moving container'), '요약문에 이미 less 가 있어요. 넣으면 덜 제한된다가 돼요.'],
        ['움직이지 않는 몸과 정반대 말이 되죠. 몸은 실려 다니고 쉬는 게 대부분이었잖아요.', 'less 를 놓친 반대 진술이에요.'],
        ['less 가 붙으면 덜 제한된다가 되어 뜻이 뒤집히니, 반대 진술이에요.']),
      4: lure(4, 3,
        ['「바람직함, 서비스… 무난하잖아」 사 번 고른 친구들, 이랬죠.', '몸의 움직임이 바람직한지 평가한 문장 있어요? // 없어요.'],
        ['마지막 두 문장도 서비스가 아니라 이동 권한의 위아래를 말해요.', '어느 칸에도 근거가 없는 무관한 선지예요.'],
        ['바람직함도 서비스도 근거 문장이 없으니, 무관이에요.']),
      5: lure(5, 2,
        ['「social divide, 많이 들어 본 말이네」 오 번 고른 친구들, 이랬죠.', en('most of their time at rest'), '앞 칸부터 봐요. 쉬는 게 대부분이란 말이 바람직하다는 뜻이에요? // 평가가 아니라 상태예요.'],
        ['아니죠. 앞 칸에서 이미 닫혀요. 뒤 칸의 낯익은 표현에 기댄 어휘 함정이에요.'],
        ['앞 칸 바람직함이 근거가 없어 닫히니, 낯익은 divide 는 어휘 함정이에요.']),
    },
  },
}

// ── #41 X-TITLE ─────────────────────────────────────────────────
items['M2306#41'] = {
  note: {
    roles: ['claim', 'example', 'example', 'example', 'claim', 'claim', 'support', 'example', 'turn', 'example', 'support', 'claim', 'claim', 'reason'],
    evidence: [4],
    support: [5, 12],
    lureSpots: { 2: [13], 3: [1], 4: [4], 5: [0] },
    lureHow: {
      2: '왜 꼼짝 못 하는지의 설명에 지문에 없는 이기는 전략을 붙였다',
      3: '주위 사람이 판단을 바꾼다는 방향을 응급 상황이 사고를 바꾼다로 뒤집었다',
      4: '주위 사람을 본다는 말에 조화라는, 지문에 없는 결론을 붙였다',
      5: '돕지 못하게 되는 까닭을 좇는 글을 돕는 방법의 글로 뒤집었다',
    },
    pairs: {
      answer: [
        { from: 'looks at those around him', to: 'Do We Judge Independently?', k: '물음' },
        { from: 'A crowd can thus force', to: 'The Effect of Crowds', k: '대상' },
      ],
      lures: {
        2: [{ from: 'fears that he may appear', to: 'Winning Strategy', k: '방향', kind: '설명을 처방으로', keep: 'fool' }],
        3: [{ from: 'Emergencies are not always clearly', to: 'Emergencies Affect … Thinking', k: '인과', kind: '영향 방향 뒤집힘', keep: 'Emergencies' }],
        4: [{ from: 'those around him', to: 'Harmony with Your Neighbors', k: '결론', kind: '없는 결론', keep: '주위 사람' }],
        5: [{ from: 'an onlooker must decide', to: 'Ways of Helping Others', k: '방향', kind: '방향 뒤집힘', keep: '응급' }],
      },
    },
  },
  case_line: { cue: '상황을 해석하려는 사람은 흔히 looks at those around him 해서 자기 반응을 정한다', evidence: [4], quotes: ['looks at those around him'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「응급 상황이 나오니 사람을 돕는 법 이야기겠지」 이렇게 잡으면 틀려요.', '글은 왜 못 돕게 되는지를 좇거든.', '연기가 나면 바로 불이야? // 꼭 그렇진 않대. 그럼 사람은 뭘 봐? // 주위를 봐. 주위가 조용하면? // 끝까지 가 봐.'],
      ['이 글의 제목은 예들 위에 놓인 기제를 담아야 해요.', '응급 예는 받침이에요. 판단이 어디서 오는지, 사람들이 모이면 무엇이 생기는지를 잡아요.'],
      ['이 글에서 제목이 담을 것은?', ['판단이 주위 사람에게서 오는 일', '연기와 비명의 예']],
    ),
    transform: transform(
      'R-TITLE',
      [
        [4, ['예가 지나고 필자가 말해요. 상황을 해석하려는 사람은 뭘 해? //', en('looks at those around him'), '주위 사람을 봐.', '혼자 판단해? // 아니.']],
        [5, ['모두 차분하면? // 자기도 차분. 다들 크게 반응하면? // 자기도 긴장해.', '판단이 남한테서 와.']],
        [12, ['그럼 사람이 모이면? //', en('A crowd can thus force'), '군중이 수동적인 모습으로 구성원을 붙잡아 둬.', '제목은 필자가 거듭 돌아오는 말을 줄인 것.']],
        ['answer', ['혼자 판단하느냐는 물음, 그리고 군중의 영향. 둘이 같이 든 제목을 골라요.', '예가 아니라 기제야.']],
      ],
      ['사람이 주위를 보고 반응을 정한다는 문장을 짚어 보세요', [4]],
    ),
    lures: {
      2: lure(2, 13,
        ['「안 속는 법, 실용적이네」 이 번 고른 친구들, 이랬죠.', '마지막 문장은 뭘 말해요? // 바보처럼 보일까 봐 겁낸대요.'],
        ['왜 꼼짝 못 하는지의 설명이지 이기는 전략이 아니에요. 하라는 문장은 하나도 없어요.', '대처법을 기대한 지문 밖 상식이에요.'],
        ['꼼짝 못 하는 까닭만 있고 전략은 없으니, 지문 밖 상식이에요.']),
      3: lure(3, 1,
        ['「Emergencies 가 계속 나오잖아」 삼 번 고른 친구들, 이랬죠.', en('Emergencies are not always clearly'), '낱말은 많이 겹쳐요. 그런데 영향을 주는 쪽은 누구예요? // 주위 사람이에요.'],
        ['출제자가 뭘 노렸어? // 소재 낱말로 영향의 방향을 거꾸로 읽게 한 거예요.', '상황이 사고를 바꾸는 게 아니에요 — 원인 자리를 바꾼 인과 역전이에요.'],
        ['판단을 바꾸는 건 주위 사람이지 상황이 아니니, 인과 역전이에요.']),
      4: lure(4, 4,
        ['「주위 사람을 본다, 이웃과 어울린다는 거네」 사 번 고른 친구들, 이랬죠.', en('those around him'), '보는 건 맞아요. 그 결과가 뭐였죠? // 다 같이 가만히 있게 돼요.'],
        ['조화나 화합이라는 말은 없어요. 무행동으로만 이어져요.', '글과 동떨어진 무관한 선지예요.'],
        ['주위를 보는 일은 무행동으로 이어질 뿐 화합이 아니니, 무관이에요.']),
      5: lure(5, 0,
        ['「응급 상황에 구경꾼… 돕는 법이겠지」 오 번 고른 친구들, 이랬죠.', en('an onlooker must decide'), '구경꾼이 먼저 응급인지 정해야 한대요.'],
        ['글은 그 판단이 어떻게 막히는지 좇아요. 군중이 무행동을 강요한다고 맺죠.', '돕지 못하는 이야기를 돕는 법으로 뒤집은 반대 진술이에요.'],
        ['결론은 돕지 못하게 되는 기제라서, 돕는 방법은 반대 진술이에요.']),
    },
  },
}

// ── #43 X-ORDER ─────────────────────────────────────────────────
items['M2306#43'] = {
  note: {
    typeScene: {
      kind: 'chain',
      links: [
        { from: '(A)', to: '(C)', by: '때', tail: 'personalizing the room like Noah wanted', head: 'Noah hardly slept that night' },
        { from: '(C)', to: '(D)', by: '사건', tail: 'they moved it by the wall', head: 'changing the place of the sofa' },
        { from: '(D)', to: '(B)', by: '사건', tail: 'decided to go shopping for a table', head: 'walked through a furniture store' },
      ],
    },
    roles: ['A', 'A', 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'B', 'B', 'B', 'C', 'C', 'C', 'C', 'C', 'C', 'D', 'D', 'D', 'D', 'D'],
    evidence: [18],
    support: [17, 12],
    lureSpots: { 1: [9, 22], 2: [6, 22], 4: [18], 5: [12, 18] },
    lureHow: {
      1: '이튿날 장면을 첫날 바로 뒤에 두고, 탁자를 사기로 정하기 전에 가구점에 보냈다',
      2: '탁자를 사기로 정한 장면을 건너뛰고 가구점으로 넘어갔다',
      4: '소파를 옮긴 뒤라고 전제하는 장면을 소파를 옮기기 전에 두었다',
      5: '공간이 생긴 결과를 그 원인인 소파 옮기기보다 앞세웠다',
    },
    pairs: {
      answer: [
        { from: 'the next day', to: 'that night · After Steve woke up', k: '(A) → (C)', hook: 'fwd' },
        { from: 'they moved it by the wall', to: 'changing the place of the sofa', k: '(C) → (D)', hook: 'back' },
        { from: 'go shopping for a table', to: 'a furniture store', k: '(D) → (B)', hook: 'fwd' },
      ],
      lures: {
        1: [{ from: 'yesterday our room was just', to: '(A) 바로 뒤', k: '때', kind: '이튿날을 첫날에', keep: '방 꾸미기' }],
        2: [{ from: 'pretty yellow table', to: '(C) 뒤', k: '사건', kind: '사기로 정함 건너뜀', keep: '가구' }],
        4: [{ from: 'After changing the place', to: '(A) 바로 뒤', k: '사건', kind: '전제 거꾸로', keep: '소파' }],
        5: [{ from: 'hardly slept that night', to: '(D) 뒤', k: '때', kind: '결과가 먼저', keep: '재배치' }],
      },
    },
  },
  case_line: { cue: '소파 자리를 바꾼 뒤라고 말하는 After changing the place 장면은 소파를 벽으로 옮긴 장면 뒤에 선다', evidence: [18], quotes: ['After changing the place'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「가구점에 가는 게 방 꾸미기의 시작이지」 이렇게 세우면 틀려요.', '단락마다 앞 일을 전제하는 말이 박혀 있거든.', '첫날 Noah 기분은? // 실망했어. Steve 는 뭐라 해? // 다음 날 꾸미재. 그럼 다음 단락은 언제야? // 때 표지를 봐.'],
      ['이야기 순서 문제는 사건이 일어난 차례로 세워요.', '그날 밤, 어제, 뒤에 같은 때 표지와 the 가 붙은 물건을 따라 앞뒤를 이어요.'],
      ['이야기 단락을 이을 실마리는?', ['때 표지와 이미 나온 물건', '단락의 길이']],
    ),
    transform: transform(
      'X-ORDER',
      [
        [12, ['첫날 끝에 다음 날 꾸미자고 했어요. 그걸 받는 단락은? //', en('Noah hardly slept that night'), '그날 밤 잠을 못 잤대. 아침엔 가구를 옮겨.']],
        [18, ['소파를 벽으로 옮겼어. 그다음 단락 첫머리는? //', en('changing the place of the sofa'), '소파 자리를 바꾼 뒤래.', '뭐가 생겨? // 방 가운데 빈 공간.', '그 단락 끝에서 탁자 사러 가기로 해.']],
        [6, ['그럼 가구점 단락이 마지막이지.', '인물 · 때 · 장소 표지로 앞뒤를 잇는다.']],
        ['answer', ['그날 밤과 아침, 소파를 옮긴 뒤, 그리고 가구점. 이 차례인 선지를 골라요.', '이음매 셋이 다 잠겨.']],
      ],
      ['소파를 옮긴 일을 전제하는 문장을 짚어 보세요', [18]],
    ),
    lures: {
      1: lure(1, 9,
        ['「꾸미기로 했으니 바로 가구점이지」 일 번 고른 친구들, 이랬죠.', en('yesterday our room was just'), '가구점 단락에서 어제라고 해요. 어제가 언제예요? // 첫날이에요.'],
        ['가구점은 이튿날 일이고, 탁자를 사기로 정한 장면도 아직 없어요.', '첫날 바로 뒤에 둔 첫 등장 위반이에요.'],
        ['가구점 단락은 첫날을 어제라 부르니 바로 뒤에 못 와서, 첫 등장 위반이에요.']),
      2: lure(2, 6,
        ['「밤새 계획 세우고 가구점, 자연스럽잖아」 이 번 고른 친구들, 이랬죠.', en('a pretty yellow table'), '왜 탁자를 보러 갔어요? // 사기로 정한 장면이 있어야 해요.'],
        ['출제자가 뭘 노렸어? // 소재가 같으니 조건 장면을 건너뛰게 한 거예요.', '탁자를 사기로 정한 단락을 건너뛰면 근거가 사라져요 — 조건-귀결 절단이에요.'],
        ['탁자를 사기로 정한 장면을 건너뛰었으니, 조건-귀결 절단이에요.']),
      4: lure(4, 18,
        ['「빈 공간을 보고 탁자를 떠올린다, 시작 같은데」 사 번 고른 친구들, 이랬죠.', en('After changing the place'), 'the sofa 에 the 가 붙었어요 — 이미 옮긴 소파예요.'],
        ['그 옮김은 다른 단락 끝에 있어요. 그보다 앞에 올 수 없죠.', '전제를 앞질러 간 지시어 선행사 절단이에요.'],
        ['이미 옮긴 소파를 전제하니 그 장면보다 앞일 수 없어, 지시어 선행사 절단이에요.']),
      5: lure(5, 12,
        ['「공간이 생기고 가구를 옮긴다, 그럴듯하지」 오 번 고른 친구들, 이랬죠.', en('hardly slept that night'), '그날 밤은 첫날 밤이에요. 가장 앞이죠.'],
        ['게다가 공간이 생긴 원인이 소파 옮기기예요.', '결과를 원인 앞에 세운 시간·인과 순서 역전이에요.'],
        ['첫날 밤 장면이 뒤로 밀리고 결과가 원인보다 앞서니, 시간·인과 순서 역전이에요.']),
    },
  },
}

// ── #44 X-REFER ─────────────────────────────────────────────────
items['M2306#44'] = {
  note: {
    typeScene: {
      kind: 'refer',
      marks: [
        { n: '(a)', word: 'He', act: '방이 좀 더 우리 공간 같기를 바랐다', owner: 'Noah' },
        { n: '(b)', word: 'him', act: 'Steve 가 탁자를 어떻게 생각하는지 물은 상대', owner: 'Noah' },
        { n: '(c)', word: 'I', act: 'Delighted, Noah added 로 열린 말의 화자', owner: 'Noah' },
        { n: '(d)', word: 'his', act: '손님들이 TV 만 본다고 말한 사람의 생각', owner: 'Noah' },
        { n: '(e)', word: 'I', act: 'Steve replied to Noah 로 열린 말의 화자', owner: 'Steve', odd: true },
      ],
    },
    evidence: [21],
    support: [19],
    lureSpots: { 1: [3, 4], 2: [7], 3: [9, 10], 4: [15, 16] },
    lureHow: {
      1: '가까이 등장한 Steve 를 따라가게 해 바로 앞 문장의 주어 Noah 를 놓치게 했다',
      2: '같은 문장에 he · him · Noah 가 붙어 나와 묻는 쪽과 듣는 쪽을 섞게 했다',
      3: '노란 탁자를 찾은 Steve 를 따옴표 속 화자로 잡게 했다',
      4: '소유격 바로 뒤의 주어 Steve 를 그 생각의 임자로 잡게 했다',
    },
    pairs: {
      answer: [
        { from: 'Steve replied to Noah', to: '말하는 사람 = Steve', k: '행동 주인' },
        { from: 'told Steve about it', to: '앞 문장 화자 = Noah', k: '대화 차례' },
      ],
      lures: {
        1: [{ from: 'Noah answered quietly', to: 'Steve', k: '행동 주인', kind: '가까운 이름', keep: 'He' }],
        2: [{ from: 'Steve asked', to: 'Steve', k: '목적어', kind: '주어와 목적어 섞임', keep: 'him' }],
        3: [{ from: 'Delighted, Noah added', to: 'Steve', k: '화자', kind: '화자 바뀜', keep: 'I' }],
        4: [{ from: 'Noah mentioned to Steve', to: 'Steve', k: '소유격 임자', kind: '뒤 주어로', keep: 'his' }],
      },
    },
  },
  case_line: { cue: '따옴표를 여는 Steve replied to Noah 가 말하는 사람과 듣는 사람을 이름으로 갈라 놓았다', evidence: [21], quotes: ['Steve replied to Noah'] },
  lecture: {
    spec: 'v2.2',
    open: open(
      ['여러분, 「대명사는 가장 가까운 이름이지」 이렇게 붙이면 틀려요.', '대명사는 그 행동을 한 사람을 따라가거든.', '등장인물이 몇이야? // 둘이야. Noah 하고? // Steve. 따옴표 속 I 는 누가 정해? // 따옴표를 여는 동사.'],
      ['지칭 문제는 밑줄마다 그 행동의 주인을 찾아요.', 'He, him 은 앞 문장 주어와 목적어를, 따옴표 속 I 는 따옴표를 여는 전달 동사의 주어를 봐요.'],
      ['따옴표 안 I 를 정하는 것은?', ['따옴표를 여는 동사의 주어', '그 단락에서 가장 많이 나온 이름']],
    ),
    transform: transform(
      'X-REFER',
      [
        [19, ['보드게임 장면이에요. 형 Sammy 의 큰 탁자를 떠올리고 Steve 에게 말한 건? // Noah 야.', '이번엔 Noah 가 말한 차례야.']],
        [21, ['그다음 따옴표를 여는 말을 봐요.', en('Steve replied to Noah'), '답한 사람은? // Steve. 들은 사람은? // Noah.', '그럼 따옴표 속 I 는 누구야? // Steve 지.', '대명사는 그 행동을 한 사람을 가리킨다.']],
        ['answer', ['나머지 넷을 볼까요? 방이 우리 공간 같기를 바란 사람, 탁자 질문을 받은 사람.', '기뻐서 덧붙여 말한 사람, 손님 이야기를 꺼낸 사람. 모두 Noah 예요.', '하나만 Steve 야.']],
      ],
      ['따옴표 속 화자를 이름으로 밝힌 문장을 짚어 보세요', [21]],
    ),
    lures: {
      1: lure(1, 3,
        ['「방금 Steve 가 물었으니 He 는 Steve 지」 일 번 고른 친구들, 이랬죠.', en('Noah answered quietly'), '바로 앞 문장 주어는 누구예요? // Noah 예요.'],
        ['다음 문장은 Steve agreed 로 Steve 를 이름으로 다시 불러요. 바란 쪽과 동의한 쪽이 갈리죠.', '가까운 이름을 따라간 최근접 명사·주어 승계예요.'],
        ['바로 앞 주어가 Noah 라 He 는 Noah 니, 최근접 명사·주어 승계예요.']),
      2: lure(2, 7,
        ['「he, him, Noah 가 뒤섞였네」 이 번 고른 친구들, 이랬죠.', en('Steve asked'), '묻는 사람이 Steve 예요. 그럼 물음을 받는 him 은요?'],
        ['출제자가 뭘 노렸어? // 한 문장에 대명사를 몰아 주어와 목적어를 섞게 한 거예요.', '다음 문장 Noah was happy 가 받은 쪽을 밝혀요 — 주어=목적어 착시예요.'],
        ['묻는 쪽이 Steve 라서 물음을 받는 him 은 Noah 니, 주어=목적어 착시예요.']),
      3: lure(3, 9,
        ['「노란 탁자 찾은 건 Steve 니까 I 도 Steve」 삼 번 고른 친구들, 이랬죠.', en('Delighted, Noah added'), '따옴표를 여는 말의 주어가 누구예요? // Noah 예요.'],
        ['앞 문장 Noah was happy 에서 이어지는 같은 화자의 말이에요. 탁자를 찾은 사람과 말하는 사람은 다를 수 있어요.', '화자를 잘못 잡은 직접인용 화자 오인이에요.'],
        ['따옴표를 연 사람이 Noah 라 I 도 Noah 니, 직접인용 화자 오인이에요.']),
      4: lure(4, 16,
        ['「his idea 바로 뒤에 Steve 가 나오잖아」 사 번 고른 친구들, 이랬죠.', '그 앞 문장을 봐요. 손님들이 TV 만 본다고 말한 사람은? // Noah 예요.'],
        ['in response to 는 앞사람 말에 답한다는 뜻이에요. 생각의 임자는 답을 받는 쪽이죠.', '소파를 벽으로 옮기자는 건 Steve 의 답이고요.', '소유격 vs 명사구 혼동이에요.'],
        ['아이디어를 낸 건 Noah 고 Steve 는 답한 쪽이니, 소유격 vs 명사구 혼동이에요.']),
    },
  },
}

module.exports = items
