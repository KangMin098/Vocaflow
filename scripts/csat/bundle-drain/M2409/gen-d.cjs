// scripts/csat/bundle-drain/M2409/gen-d.cjs — M2409 #38~#45 item-v1 작성본(원천 input.json · 최신 발행 분석)
// #45 는 분석본 오답 함정 이름이 비어 있어 noStamp. #41~#42 · #43~#45 는 지문을 함께 쓰는 세트라 다른 문항의 정답 · 판정 결론은 말하지 않는다.
const { en, trap, open, transform, lure, item } = require('./lib.cjs')
const items = {}

// ── #38 R-INSERT ──────────────────────────────────────────────
{
  const id = 'M2409#38'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 낱말이 제일 많이 겹치는 자리가 답은 아니에요.',
    note: {
      roles: ['given', 'claim', 'claim', 'claim', 'claim', 'claim', 'example', 'mechanism'],
      frame: '이유절 전제(programming) → 주절 정밀도 → This microlevel access',
      evidence: [7],
      support: [0, 5, 6],
      lureSpots: { 1: [2, 3], 2: [3, 4], 3: [4, 5], 4: [5, 6] },
      lureHow: {
        1: 'conversion into numbers 와 binary information 의 겹침으로 in other words 쌍 사이에 끼워 넣게 했다',
        2: '편집 화제가 같아 보이게 해 This undo ability 와 그 앞 두 문장 사이에 끼웠다',
        3: 'programming 이 처음 나오는 In addition 문장보다 앞에 그 전제를 두게 했다',
        4: 'simplifying the editing process 와 editing operations 의 맞닿음으로 For example 앞에 두게 했다',
      },
      pairs: {
        answer: [
          { from: 'programming digital messages', to: '재프로그래밍이라는 전제', k: '앞 고리', hook: 'back' },
          { from: 'millisecond precision', to: 'microlevel 이 되받을 말', k: '뒤 고리', hook: 'fwd' },
        ],
        lures: {
          1: [{ from: 'their conversion into numbers', to: 'binary information 과 겹침', k: '앞 고리', kind: '낱말 겹침', keep: 'numbers' }],
          2: [{ from: 'This “undo” ability', to: '정밀도를 가리키게 됨', k: '뒤 고리', kind: '선행사 끊김', keep: 'undo' }],
          3: [{ from: 'In addition', to: '전제가 도입보다 앞섬', k: '앞 고리', kind: '첫 등장 앞섬', keep: 'programming' }],
          4: [{ from: 'For example', to: '정밀도의 예로 읽힘', k: '뒤 고리', kind: '예시 상위 진술 바뀜', keep: 'editing' }],
        },
      },
    },
    case_line: { cue: 'This microlevel access 가 받을 말은 millisecond precision 뿐이라, 그 문장 바로 앞에 들어간다', evidence: [7, 0], quotes: ['This microlevel access', 'millisecond precision'] },
    open: open(
      ['「숫자로 바꾼다, 2진 정보. 낱말 겹치는 데 넣으면 되겠지.」 이랬죠?', '여러분, 주어진 문장은 이유절과 주절, 두 부분이에요.', '이유절은 조작이 곧 재프로그래밍이었다는 것, 주절은 천분의 일 초 정밀도예요.'],
      ['이유절은 앞에서 프로그래밍이 이미 나와 있어야 서요.', '주절의 정밀도는 뒤에서 누가 받아 줘야 해요.', '두 고리가 다 걸리는 자리를 찾아요.'],
    ),
    transform: transform(id, [
      ['sentence:5', ['프로그래밍은 어디서 처음 나와요? In addition 문장이에요.', en('programming digital messages'), '물리적 도구 대신 디지털 메시지를 프로그래밍해서 조작했대요.', '그다음 예시가 면도날에서 마우스 클릭으로 바뀐 모습을 들어요.']],
      ['sentence:7', [en('This microlevel access'), '이 미시 수준의 접근, 앞에 미시 수준이라고 부를 게 있어야 해요.', '면도날과 마우스는 도구 교체지 정밀도가 아니에요.', '그걸 받을 말은 주어진 문장의 천분의 일 초 정밀도뿐이에요.']],
    ], ['그래서 예시 뒤, 미시 접근 앞이 자리예요. 앞으로는 프로그래밍을 받고, 뒤로는 정밀도를 넘겨요.']),
    pause: '미시 수준의 접근을 말한 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「숫자로 바꾼다는 말, 2진 정보랑 같은 얘기잖아.」', '일 번 고른 친구들, 이랬죠. 낱말이 제일 많이 겹치는 자리라서요.'],
        ['그 뒤 문장은 in other words 로 시작해요. 바로 앞 되돌리기를 바꿔 말하는 표지죠.', '둘 사이엔 다른 문장이 끼어들 수 없어요.', `겹치는 낱말에 끌린 ${T(1)}이에요.`],
        ['in other words 앞뒤는 붙어 있어야 해요.', `겹침만 보면 ${T(1)}에 걸려요.`]),
      2: lure(2, 'sentence:4',
        ['「원본을 안 잃고 비튼다, 편집 이야기니까 여기다.」', '이 번 고른 친구들, 이랬죠. 편집이라는 화제가 같았어요.'],
        ['그 뒤 문장 주어가 이 되돌리기 능력이에요. 앞 두 문장이 만든 능력을 받죠.', '사이에 넣으면 그 지시어가 정밀도를 가리키게 돼요.', `가리키는 대상이 바뀌는 ${T(2)}이에요.`],
        ['되돌리기 능력은 바로 앞 두 문장을 받아요.', `끼어들면 ${T(2)}이에요.`]),
      3: lure(3, 'sentence:4',
        ['「실험적 사고방식으로 한 갈래가 끝났네, 새 문장 넣기 좋은 곳이다.」', '삼 번 고른 친구들, 이랬죠. 이음매가 깔끔해 보였어요.'],
        ['주어진 문장은 조작이 곧 재프로그래밍이라는 걸 이미 아는 사실로 깔아요.', '그 사실은 In addition 문장에서야 처음 나와요.', `전제가 도입보다 앞서는 ${T(3)}이에요.`],
        ['프로그래밍은 뒤에서 처음 나와요.', `먼저 놓으면 ${T(3)}이에요.`]),
      4: lure(4, 'sentence:5',
        ['「편집 과정을 단순하게 했다, 편집 정밀도랑 이어지겠네.」', '사 번 고른 친구들, 이랬죠. 편집이라는 낱말이 맞닿았어요.'],
        ['그 뒤 For example 은 면도날에서 마우스 클릭으로 바뀐 도구 교체를 들어요.', '물리적 도구 대신 프로그래밍을 예로 든 거지, 정밀도의 예가 아니에요.', `예시가 엉뚱한 상위 진술을 받게 되는 ${T(4)}예요.`],
        ['For example 은 도구 교체의 예예요.', `정밀도 뒤에 두면 ${T(4)}예요.`]),
    },
  })
}

// ── #39 R-INSERT ──────────────────────────────────────────────
{
  const id = 'M2409#39'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 비평가라는 낱말이 처음 나오는 자리만 쫓으면 헷갈려요.',
    note: {
      roles: ['given', 'claim', 'claim', 'claim', 'reason', 'support', 'support'],
      frame: '기본 친숙함 → 깊은 친숙함 → This is because',
      evidence: [4],
      support: [0, 3],
      lureSpots: { 1: [1, 2], 2: [2, 3], 4: [4, 5], 5: [5, 6] },
      lureHow: {
        1: 'technical knowledge 와 materials and techniques 의 겹침으로 요구되지 않는다 · 그것뿐이다 짝 사이에 끼우게 했다',
        2: '화제가 같아 보이게 해 a general sense 와 This sense 사이에 끼우게 했다',
        4: 'art critics 와 Critics 의 등장 순서로 This is because 뒤에 두게 했다',
        5: 'materials and tools 의 겹침으로 are often interested · are also interested 짝 사이에 끼우게 했다',
      },
      pairs: {
        answer: [
          { from: 'a basic familiarity', to: '기본에서 깊음으로 넘어감', k: '앞 고리', hook: 'back' },
          { from: 'a deeper familiarity', to: 'This is because 가 설명할 주장', k: '뒤 고리', hook: 'fwd' },
        ],
        lures: {
          1: [{ from: 'a detailed, technical knowledge', to: 'materials and techniques 와 겹침', k: '앞 고리', kind: '낱말 겹침', keep: 'technical' }],
          2: [{ from: 'This sense', to: '선행사가 밀려남', k: '뒤 고리', kind: '선행사 끊김', keep: 'sense' }],
          4: [{ from: 'This is because', to: '설명할 주장 없음', k: '앞 고리', kind: '이유절 대상 상실', keep: 'Critics' }],
          5: [{ from: 'They are also interested', to: '짝이 끊김', k: '뒤 고리', kind: '병렬 끊김', keep: 'materials and tools' }],
        },
      },
    },
    case_line: { cue: 'This is because 가 설명할 주장은 기본 친숙함이 아니라 a deeper familiarity 라서, 그 문장이 바로 앞에 와야 한다', evidence: [4, 0], quotes: ['This is because', 'a deeper familiarity'] },
    open: open(
      ['「art critics, 뒤에 Critics 가 있으니 그 앞이지.」 이랬죠?', '여러분, 주어진 문장은 전문가에게는 재료와 기법을 더 깊이 아는 게 쓸모 있다고 해요.', '앞쪽은 기본 감각이면 된다고 하죠.'],
      ['이렇게 기본과 깊음이 맞서면, 깊음으로 넘어가는 이음매가 자리예요.', '그 뒤에 깊음을 설명해 줄 이유절이 있는지 봐요.', '앞뒤가 다 맞는 자리 하나를 찾아요.'],
    ),
    transform: transform(id, [
      ['sentence:3', ['기본 감각 이야기가 여기까지 와요. 물감과 붓, 컴퓨터를 쓰는 기본적인 친숙함.', en('a basic familiarity with paints'), '일반 감상자라면 이 정도면 된대요.']],
      ['sentence:4', [en('This is because every kind'), '그다음 이유절, 재료와 도구마다 고유한 도전과 행위유발성이 있기 때문이래요.', '이 이유가 기본 친숙함을 설명할까요? 아니에요. 재료마다 다르다면 오히려 더 깊이 알아야죠.', '그러니 그 앞에 깊은 친숙함이 쓸모 있다는 주장이 있어야 해요.']],
    ], ['주어진 문장이 그 주장이에요. 앞으로는 기본 친숙함을 넘겨받고, 뒤로는 이유절을 데려와요.']),
    pause: '이유절이 설명할 주장을 기다리는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「기술적 지식이랑 재료와 기법, 겹치니까 여기네.」', '일 번 고른 친구들, 이랬죠. 낱말과 내용이 가장 많이 겹쳤어요.'],
        ['그 뒤 문장 All that is required 는 앞의 요구되지 않는다를 받는 짝이에요.', '사이를 벌리면 필요한 건 그것뿐이라는 말이 전문가 이야기를 받게 돼 뜻이 뒤집혀요.', `겹침에 끌린 ${T(1)}이에요.`],
        ['요구되지 않는다와 필요한 건 그뿐이다는 붙은 짝이에요.', `겹침만 쫓으면 ${T(1)}이에요.`]),
      2: lure(2, 'sentence:2',
        ['「물감 작업과 이미지 앱 작업, 재료와 기법 얘기네.」', '이 번 고른 친구들, 이랬죠. 화제가 같아 보였어요.'],
        ['그 뒤 문장 주어 This sense 는 바로 앞의 일반적 감각을 받아요.', '주어진 문장엔 감각에 해당하는 명사가 없어요. 끼우면 가리킬 게 두 문장 앞으로 밀려요.', `가리키는 고리가 끊기는 ${T(2)}이에요.`],
        ['This sense 는 바로 앞 감각을 받아요.', `사이에 끼우면 ${T(2)}이에요.`]),
      4: lure(4, 'sentence:5',
        ['「art critics 를 소개하고 바로 Critics 가 나오니 딱 맞네.」', '사 번 고른 친구들, 이랬죠. 이름이 나오는 순서만 봤어요.'],
        ['그 자리에 넣으면 This is because 가 여전히 기본 친숙함 문장을 설명해야 해요.', '재료마다 도전이 다르다는 건 기본으로 충분한 이유가 아니죠.', `설명 대상이 사라지는 ${T(4)}이에요.`],
        ['이유절 바로 앞엔 깊은 친숙함 주장이 있어야 해요.', `한 칸 늦추면 ${T(4)}이에요.`]),
      5: lure(5, 'sentence:6',
        ['「재료와 도구를 활용한다, 재료와 기법이랑 겹치네.」', '오 번 고른 친구들, 이랬죠. 앞 문장 끝 낱말이 겹쳤어요.'],
        ['그 앞뒤 두 문장은 also 로 묶인 병렬 쌍이에요. They 는 바로 앞 Critics 고요.', '사이에 넣으면 They 가 전문가를 건너뛰어 가리키고, also 가 더할 앞 항목이 끊겨요.', `짝을 끊는 ${T(5)}이에요.`],
        ['두 문장은 also 로 묶인 짝이에요.', `그 사이에 넣으면 ${T(5)}이에요.`]),
    },
  })
}

// ── #40 R-SUMMARY ─────────────────────────────────────────────
{
  const id = 'M2409#40'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 칸 하나만 맞추고 고르면 틀려요.',
    note: {
      roles: ['background', 'claim', 'claim', 'claim', 'support', 'support', 'support', 'conclusion', 'summary'],
      frame: '증거가 모자란 곳(A) → 이해를 넓힘(B)',
      evidence: [6],
      support: [0, 2, 5, 7],
      lureSpots: { 1: [6, 2], 3: [0, 3], 4: [5, 6], 5: [7] },
      lureHow: {
        1: '증거의 양을 하찮음으로 바꾸고, 이해를 또렷하게 하는 방향을 늦춘다로 뒤집었다',
        3: '기록이 부족한 증거를 구체적인 증거로 뒤집었다',
        4: '증거가 없다는 말을 증거가 낡았다는 시기 기준으로 바꿨다',
        5: '배울 수 있다는 방향을 이해를 방해한다로 뒤집었다',
      },
      pairs: {
        answer: [
          { from: 'for lack of appropriate evidence', to: 'insufficient', k: '(A)' },
          { from: 'a clearer indication of past events', to: 'enrich', k: '(B)' },
        ],
        lures: {
          1: [{ from: 'a clearer indication', to: 'delay', k: '(B)', kind: '방향 뒤집힘', keep: 'insignificant' }],
          3: [{ from: 'under-documented', to: 'concrete', k: '(A)', kind: '방향 뒤집힘', keep: 'enhance' }],
          4: [{ from: 'for lack of archives', to: 'outdated', k: '(A)', kind: '기준 바뀜', keep: 'improve' }],
          5: [{ from: 'audiences may learn', to: 'disturb', k: '(B)', kind: '방향 뒤집힘', keep: 'limited' }],
        },
      },
    },
    case_line: { cue: 'for lack of appropriate evidence 로 증거가 모자란 곳을 채우고, 과거를 더 또렷하게 보여 이해를 넓힌다', evidence: [6, 2], quotes: ['for lack of appropriate evidence'] },
    open: open(
      ['「역사 소설, 지어낸 거니까 믿을 게 못 되지.」 이랬죠?', '여러분, 이 글은 오히려 역사 소설의 쓸모를 거듭 말해요.', '기록이 남지 않은 사람과 장소를 다룬대요.'],
      ['요약문 앞 칸은 소설이 어떤 증거로 과거를 되살리는지, 뒤 칸은 그게 이해를 어떻게 하는지예요.', '칸마다 원문 말을 찾아 방향을 맞대요.', '두 칸이 다 맞는 짝 하나를 골라요.'],
    ),
    transform: transform(id, [
      ['sentence:6', ['앞 칸부터. 증거 이야기는 학자의 엄격한 기준과 함께 나와요.', en('for lack of appropriate evidence'), '알맞은 증거가 없어서 많은 주제가 탐구되지 못했을 거래요.', '기록이 부족하다는 말은 글머리에도, 기록 보관소가 없다는 말로도 되풀이돼요.']],
      ['sentence:2', ['뒤 칸. 소설이 과거에 살을 붙인대요.', en('a clearer indication of past events'), '과거 사건을 더 또렷하게 보여 준대요. 결론에서도 관객이 배울 수 있다고 하죠.']],
    ], ['그래서 앞 칸은 부족한 증거, 뒤 칸은 이해를 풍부하게 하다예요.']),
    pause: '증거가 모자란다는 말을 한 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:6',
        ['「하찮은 증거, 모자란 거랑 비슷하잖아.」', '일 번 고른 친구들, 이랬죠. 앞 칸 느낌이 그럴듯했어요.'],
        ['뒤 칸 늦춘다를 봐요. 더 또렷하게 보여 주고 배울 수 있다는 말과 정반대예요.', '앞 칸도 지문은 증거가 하찮다가 아니라 없다고 해요.', `뒤 칸 방향을 뒤집은 ${T(1)}이에요.`],
        ['이해를 늦춘다는 건 또렷해진다와 거꾸로예요.', `뒤 칸이 뒤집힌 ${T(1)}이에요.`]),
      3: lure(3, 'sentence:0',
        ['「높인다는 뒤 칸에 맞고, 구체적인 증거도 그럴듯하네.」', '삼 번 고른 친구들, 이랬죠. 뒤 칸이 맞아서 앞 칸을 대충 봤어요.'],
        ['앞 칸 구체적인 증거는 기록이 덜 된, 알맞은 증거가 없는 상태와 거꾸로예요.', '색과 소리, 극적 장면은 증거가 아니라 소설이 더한 거고요.', `앞 칸 방향을 뒤집은 ${T(3)}이에요.`],
        ['증거는 구체적이 아니라 모자라요.', `앞 칸이 뒤집힌 ${T(3)}이에요.`]),
      4: lure(4, 'sentence:5',
        ['「개선한다, 뒤 칸 맞네. 그럼 앞 칸 낡은 증거도 되겠지.」', '사 번 고른 친구들, 이랬죠. 뒤 칸부터 보고 골랐어요.'],
        ['낡았다는 건 증거의 시기 이야기예요.', '지문은 증거가 오래됐다가 아니라 없다고 해요. 기록 보관소가 없어서 그려진 적 없는 과거래요.', `앞 칸에 글과 상관없는 기준을 넣은 ${T(4)}이에요.`],
        ['지문의 증거 문제는 시기가 아니라 부족이에요.', `낡았다를 넣으면 ${T(4)}이에요.`]),
      5: lure(5, 'sentence:7',
        ['「제한된 증거, 부족이랑 같은 뜻이네. 앞 칸 맞았다.」', '오 번 고른 친구들, 이랬죠. 앞 칸만 보고 굳혔어요.'],
        ['뒤 칸 방해한다를 넣으면 소설이 이해를 흐린다가 돼요.', '결론은 소설을 전문 역사의 반대로 보지 말고, 거기서 배울 수 있다고 해요.', `뒤 칸을 거꾸로 놓은 ${T(5)}이에요.`],
        ['방해가 아니라 배움이에요.', `뒤 칸이 거꾸로 된 ${T(5)}이에요.`]),
    },
  })
}

// ── #41 X-TITLE ───────────────────────────────────────────────
{
  const id = 'M2409#41'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 이 글은 공부법을 알려 주지 않아요.',
    note: {
      roles: ['claim', 'support', 'support', 'support', 'example', 'claim', 'example', 'example', 'example', 'example', 'conclusion'],
      evidence: [0],
      support: [5, 10],
      lureSpots: { 2: [6, 9], 3: [5, 3], 4: [0, 10], 5: [2] },
      lureHow: {
        2: '출처에 붙는 신뢰성을 내용의 신뢰성으로 옮겼다',
        3: '맥락이 더 잘 잊힌다는 쏠림을 둘의 끝없는 싸움으로 키웠다',
        4: '착각이 드러나는 자리인 학교를 학습법 글의 대상으로 삼았다',
        5: '설명에서 끝나는 글에 초점을 옮기라는 기억법 조언을 붙였다',
      },
      pairs: {
        answer: [
          { from: 'we underestimate what we actually remember', to: 'Learned Nothing in School?', k: '물음' },
          { from: 'a variety of memory illusions', to: 'How Memory Tricks You', k: '답' },
        ],
        lures: {
          2: [{ from: 'someone who is not credible', to: 'Credibility of Content', k: '주체', kind: '출처를 내용으로', keep: 'credible' }],
          3: [{ from: 'easier to forget than content', to: 'Constant Battle', k: '관계', kind: '관계 키움', keep: 'Content and Context' }],
          4: [{ from: 'learned in school', to: 'Learn More and Better', k: '대상', kind: '지문 밖 대상', keep: 'School' }],
          5: [{ from: 'Knowing where and when', to: 'Shift Your Focus', k: '주장', kind: '지문 밖 조언', keep: 'Who · What' }],
        },
      },
    },
    case_line: { cue: 'we underestimate what we actually remember 의 까닭을 맥락 망각이 낳는 기억 착각으로 푼다', evidence: [0], quotes: ['we underestimate what we actually remember'] },
    open: open(
      ['「학교에서 배운 걸 다 잊었다, 망각 이야기네.」 이랬죠?', '여러분, 글머리부터 그 느낌을 다시 보자고 해요.', '실제로 기억하는 걸 우리가 낮게 본다는 거죠.'],
      ['그다음 내용 기억과 맥락 기억이 따로 움직인다는 설명이 길게 이어져요.', '제목은 필자가 처음과 끝에 거듭 돌아오는 말에서 나와요.', '선지마다 그 말을 담았는지 맞대요.'],
    ),
    transform: transform(id, [
      ['sentence:0', [en('we underestimate what we actually remember'), '실제로 기억하는 걸 낮잡아 본대요. 이게 글의 물음이에요.', '왜 그럴까요. 어디서 배웠는지라는 맥락은 내용보다 잘 잊혀요.']],
      ['sentence:5', [en('a variety of memory illusions'), '맥락을 잊는 게 여러 기억 착각의 원인이래요.', '설득 글 예시도 같아요. 내용은 남고 출처는 잊혀요.']],
      ['sentence:10', ['그리고 글 끝이 다시 학교로 돌아와 처음 물음을 닫아요.']],
    ], ['학교에서 아무것도 못 배웠다는 느낌, 그건 기억이 속이는 거예요. 이 두 성분을 다 담은 제목이에요.']),
    pause: '글의 물음을 세운 문장을 짚어 보세요',
    lures: {
      2: lure(2, 'sentence:6',
        ['「신뢰성, 믿을 만하지 않은 사람. 지문에 그대로 있네.」', '이 번 고른 친구들, 이랬죠. 신뢰성이라는 낱말이 겹쳤어요.'],
        ['그 말이 붙는 건 출처, 곧 글쓴이 쪽이에요.', '지문은 독자가 내용은 기억하고 출처를 잊는다고 해요. 내용의 신뢰성이 아니에요.', `신뢰성을 출처에서 내용으로 옮긴 ${T(2)}이에요.`],
        ['믿을 만하지 않은 건 출처 쪽이에요.', `내용에 붙이면 ${T(2)}이에요.`]),
      3: lure(3, 'sentence:5',
        ['「내용과 맥락이 번갈아 나오니 둘의 싸움이네.」', '삼 번 고른 친구들, 이랬죠. 두 낱말이 계속 맞서 보였어요.'],
        ['지문은 둘이 다툰다고 하지 않아요. 맥락이 내용보다 더 잘 잊힌다는 한쪽 쏠림이죠.', '끝없는 싸움은 그 쏠림을 대등한 대결로 키운 거예요.', `관계를 크게 부풀린 ${T(3)}예요.`],
        ['맥락이 더 잘 잊힐 뿐, 싸움은 없어요.', `대결로 키우면 ${T(3)}예요.`]),
      4: lure(4, 'sentence:0',
        ['「학교가 처음과 끝에 나오니 학습법 글이겠지.」', '사 번 고른 친구들, 이랬죠. 학교라는 낱말에 끌렸어요.'],
        ['학교는 착각이 드러나는 자리로만 쓰여요.', '더 잘 배우는 방법을 말한 문장은 하나도 없어요.', `글과 상관없는 학습법을 붙인 ${T(4)}이에요.`],
        ['학습법은 지문에 없어요.', `학교 낱말만 따라가면 ${T(4)}이에요.`]),
      5: lure(5, 'sentence:2',
        ['「누구와 무엇이 나오니, 기억법 조언으로 이어지겠지.」', '오 번 고른 친구들, 이랬죠. 흔한 공부 조언을 떠올렸어요.'],
        ['지문은 초점을 옮기라고 권하지 않아요.', '어디서 언제 배웠는지를 맥락으로 정의하고, 그걸 잊는 게 착각의 원인이라는 설명에서 끝나요.', `익숙한 조언을 들여온 ${T(5)}이에요.`],
        ['초점을 옮기라는 권유는 없어요.', `조언을 넣으면 ${T(5)}이에요.`]),
    },
  })
}

// ── #42 X-VOCAB ───────────────────────────────────────────────
{
  const id = 'M2409#42'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 밑줄 낱말만 따로 보면 다 말이 돼요.',
    note: {
      typeScene: { kind: 'vocab', clues: ['the source of knowledge is difficult', 'we underestimate what we actually remember'], need: '배운 게 별로 없다고 결론짓기 쉬워진다', word: 'challenging', says: '그 결론에 이르기 어렵다', swap: 'easy' },
      evidence: [10],
      support: [0],
      lureSpots: { 1: [2, 3], 2: [4, 2], 3: [5, 3, 9], 4: [6, 7] },
      lureHow: {
        1: 'different 를 같은 기억이라는 일상 감각으로 어색하게 보이게 했다',
        2: '긴 예시 문장에서 where 가 맥락 정의와 짝이라는 걸 놓치게 했다',
        3: '맥락과 내용의 망각 순서를 일상 감각으로 뒤집어 보게 했다',
        4: '바로 옆 persuasive argument 로 convinced 를 떠올리게 하고 뒤 But 을 놓치게 했다',
      },
      pairs: {
        answer: [
          { from: 'the source of knowledge is difficult', to: '출처 기억이 어렵다', k: '조건' },
          { from: 'we underestimate what we actually remember', to: '배운 게 없다고 결론짓기 쉬움', k: '귀결' },
          { from: 'challenging', to: '쉬워진다 쪽이어야', k: '밑줄' },
        ],
        lures: {
          1: [{ from: 'than memory for the content', to: 'different 와 짝', k: '비교', kind: '국소 판단', keep: 'different' }],
          2: [{ from: 'you’ve lost the context', to: 'where 가 맥락', k: '예시', kind: '예시 대응 놓침', keep: 'where' }],
          3: [{ from: 'retain content without remembering', to: '맥락이 더 잘 잊힘', k: '비교', kind: '두 항 뒤집음', keep: 'easier' }],
          4: [{ from: 'But in time', to: '처음엔 설득 안 됨', k: '극성', kind: '극성 오판', keep: 'unconvinced' }],
        },
      },
    },
    case_line: { cue: 'If 절이 출처 기억이 어렵다고 두었으니, 학교에서 배운 게 없다는 결론은 내리기 쉬워야 한다', evidence: [10], quotes: ['If'] },
    open: open(
      ['「다섯 개 다 자연스러운데, 뭐가 틀렸지.」 이랬죠?', '여러분, 낱말 문제는 그 낱말이 앞뒤 문장과 같은 방향인지 봐요.', '이 글은 맥락 기억이 내용 기억보다 잘 잊힌다는 이야기예요.'],
      ['밑줄마다 그 문장 안에서 방향을 정해 주는 짝을 찾아요.', '비교 대상, 예시, But 같은 표지가 짝이에요.', '방향을 거꾸로 돌리는 낱말 하나를 찾아요.'],
    ),
    transform: transform(id, [
      ['sentence:10', ['글을 닫는 문장을 봐요. If 조건절이 있어요.', en('the source of knowledge is difficult'), '지식의 출처를 기억하기 어렵다면, 이래요.']],
      ['sentence:0', ['그 조건에서 나오는 결과는 글머리에 이미 있어요.', en('we underestimate what we actually remember'), '실제로 기억하는 걸 낮잡아 본다. 그래서 배운 게 별로 없다고 결론짓게 되죠.']],
      ['sentence:10', ['그럼 주절은 그 결론에 이르기 쉬워진다여야 해요.', '그런데 밑줄 낱말은 어렵다예요. 방향이 거꾸로 됐어요.']],
    ], ['그래서 이 밑줄이 문맥과 맞지 않아요.']),
    pause: '조건절로 방향을 정하는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「맥락도 기억이니 같은 과정 아닐까, 다르다가 어색해.」', '일 번 고른 친구들, 이랬죠.'],
        ['같은 문장 뒤에 내용 기억보다라는 비교 대상이 붙어 있어요. 다르다와 짝이죠.', '바로 다음 문장도 맥락 없이 내용만 남을 수 있다고 해요. 두 과정이 갈린다는 거예요.', `그 자리만 보고 흔들린 ${T(1)}이에요.`],
        ['다르다는 비교 대상과 짝이에요.', `한 자리만 보면 ${T(1)}이에요.`]),
      2: lure(2, 'sentence:4',
        ['「영화가 별로라는 걸 들었는데, 어디서가 아니라 뭘 들었는지 아닌가.」', '이 번 고른 친구들, 이랬죠. 예시 문장이 길어서 짝을 놓쳤어요.'],
        ['맥락은 어디서 언제 배웠는지라고 정의됐어요.', '예시 끝도 맥락을 잃었다고 하죠. 잃은 건 어디서예요.', `예시를 정의와 안 맞춘 ${T(2)}이에요.`],
        ['잃은 건 어디서, 곧 맥락이에요.', `정의와 안 맞추면 ${T(2)}이에요.`]),
      3: lure(3, 'sentence:5',
        ['「언제 어디서 배웠는지가 더 오래 남지 않나.」', '삼 번 고른 친구들, 이랬죠. 일상 감각으로 두 항을 뒤집었어요.'],
        ['앞에서 맥락 없이 내용만 남는다고 했고, 설득 글 예시도 내용은 남고 출처는 잊는다고 해요.', '맥락이 더 잘 잊힌다, 같은 방향이 세 번 나와요.', `두 항의 순서를 뒤집은 ${T(3)}예요.`],
        ['맥락이 더 잘 잊힌다가 맞아요.', `두 항을 뒤집으면 ${T(3)}예요.`]),
      4: lure(4, 'sentence:6',
        ['「설득력 있는 글이 바로 옆에 있으니 설득된다가 맞지.」', '사 번 고른 친구들, 이랬죠. 옆 낱말에 끌렸어요.'],
        ['바로 뒤 문장이 But 으로 시작해요. 시간이 지나면 태도가 그 주장 쪽으로 바뀐대요.', 'But 이 서려면 처음엔 설득되지 않았어야 해요.', `But 을 놓친 ${T(4)}이에요.`],
        ['But 앞은 설득되지 않음이에요.', `옆 낱말만 보면 ${T(4)}이에요.`]),
    },
  })
}

// ── #43 X-ORDER ───────────────────────────────────────────────
{
  const id = 'M2409#43'
  const T = (n) => trap(id, n)
  const roles = Array.from({ length: 24 }, (_, k) => (k < 5 ? 'A' : k < 13 ? 'B' : k < 17 ? 'C' : 'D'))
  items[id] = item(id, {
    but: '근데 장소가 산이라고 산 장면부터 놓으면 틀려요.',
    note: {
      roles,
      typeScene: {
        kind: 'chain',
        links: [
          { from: '(A)', to: '(D)', by: '사건', tail: 'Come see me for medical treatment', head: 'Upon hearing this offer' },
          { from: '(D)', to: '(B)', by: '인물', tail: 'with his dog, Toby', head: 'As Toby started to bark' },
          { from: '(B)', to: '(C)', by: '때', tail: 'Unable to sleep', head: 'the longest night' },
        ],
      },
      evidence: [17],
      support: [4, 23, 6, 11, 13],
      lureSpots: { 1: [6, 23], 2: [13, 14], 3: [16, 17], 5: [14, 22] },
      lureHow: {
        1: 'Toby 를 소개하는 문장보다 이름만 부르는 산 정상 단락을 먼저 두었다',
        2: '가장 긴 밤 뒤의 아침 장면을 밤 장면보다 앞에 두었다',
        3: '예고된 치료와 끝난 뒤의 치료 평가를 treatment 로 이어 순서를 뒤집었다',
        5: '산행 뒤 짐 싸기를 출발 준비와 붙여 밤 장면보다 앞에 두었다',
      },
      pairs: {
        answer: [
          { from: 'Come see me for medical treatment', to: '(D) 제안을 받음', k: '고리', hook: 'fwd' },
          { from: 'with his dog, Toby', to: '(B) 이름만 부름', k: '고리', hook: 'fwd' },
          { from: 'the longest night', to: '(C) 밤 다음 아침', k: '고리', hook: 'back' },
        ],
        lures: {
          1: [{ from: 'As Toby started to bark', to: '소개 전 이름', k: '인물', kind: '첫 등장 앞섬', keep: 'Toby' }],
          2: [{ from: 'the longest night', to: '밤보다 앞선 아침', k: '때', kind: '시간 거꾸로', keep: 'pink' }],
          3: [{ from: 'My treatment worked like a charm', to: '예고 앞의 평가', k: '사건', kind: '낱말 겹침', keep: 'treatment' }],
          5: [{ from: 'He packed up his equipment', to: '밤보다 앞선 철수', k: '때', kind: '시간 거꾸로', keep: 'equipment' }],
        },
      },
    },
    case_line: { cue: 'Upon hearing this offer 의 this 가 받을 제안은 주어진 글 끝의 진료 권유뿐이라, 그 단락이 바로 뒤에 선다', evidence: [17, 4], quotes: ['Upon hearing this offer'] },
    open: open(
      ['「산에 오르는 이야기, 바로 산 장면부터 이어지겠지.」 이랬죠?', '여러분, 이야기 단락은 일이 일어난 차례로 서요.', '주어진 글은 스트레스에 지친 션이 의사 친구와 통화하는 장면으로 끝나요.'],
      ['단락 첫머리에 앞에서 나온 말을 받는 표지가 있는지 봐요.', '제안, 개 이름, 밤과 아침 같은 고리를 따라가요.', '고리가 하나씩 걸리는 차례를 세워요.'],
    ),
    transform: transform(id, [
      ['sentence:17', [en('Upon hearing this offer'), '이 제안을 듣자마자래요. this 가 붙었으니 제안이 바로 앞에 있어야 해요.', '제안은 주어진 글 끝에 있죠. 나아지지 않으면 진료받으러 오라는 말이요.']],
      ['sentence:6', ['그 단락 끝에서 션이 개를 데리고 문을 나서요. 개 이름이 거기서 처음 나와요.', en('As Toby started to bark'), '그래서 이름만으로 개를 부르는 산 정상 단락이 그다음이에요.']],
      ['sentence:13', ['산 정상 단락은 바람 부는 밤, 잠 못 드는 장면으로 끝나요.', en('the longest night'), '가장 긴 밤이 지나고 하늘이 분홍빛이 된대요.']],
    ], ['제안, 개 이름, 밤과 아침. 세 고리가 차례로 걸려요.']),
    pause: '앞의 제안을 받는 말로 시작하는 단락을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:6',
        ['「도시를 떠나 산으로, 스트레스 호소 뒤에 산 정상이 딱이네.」', '일 번 고른 친구들, 이랬죠. 장면이 바로 이어져 보였어요.'],
        ['산 정상 단락은 개를 이름만으로 불러요. 그 개가 누군지는 다른 단락 끝에서 소개되죠.', '게다가 이 제안이 받을 진료 권유도 주어진 글 끝에 있어요.', `소개보다 이름이 먼저 나오는 ${T(1)}이에요.`],
        ['토비는 소개된 뒤에야 이름만으로 불려요.', `소개 전에 부르면 ${T(1)}이에요.`]),
      2: lure(2, 'sentence:13',
        ['「하늘이 분홍빛, 아침이니까 하루의 시작이겠지.」', '이 번 고른 친구들, 이랬죠. 아침 장면을 맨 앞으로 놨어요.'],
        ['그 아침은 인생에서 가장 긴 밤이 지난 뒤예요. 그 밤은 바람 불던 산 정상 단락이고요.', '짐을 싸는 것도 산에서 밤을 보낸 뒤라야 하죠.', `밤보다 아침을 먼저 둔 ${T(2)}이에요.`],
        ['가장 긴 밤 뒤에 오는 아침이에요.', `아침을 앞에 두면 ${T(2)}이에요.`]),
      3: lure(3, 'sentence:16',
        ['「치료가 효과 있었다, 치료가 필요하다. 치료끼리 이어지네.」', '삼 번 고른 친구들, 이랬죠. 같은 낱말이 맞닿았어요.'],
        ['두 치료는 순서가 거꾸로예요. 하나는 아직 받지 않은 치료를 예고하고, 하나는 끝난 뒤의 평가예요.', '산을 내려온 다음에 산행 전 통화가 올 수는 없죠.', `같은 낱말에 끌린 ${T(3)}이에요.`],
        ['예고가 먼저, 평가가 나중이에요.', `낱말만 이으면 ${T(3)}이에요.`]),
      5: lure(5, 'sentence:14',
        ['「출발 준비 다음에 짐 싸기, 준비 장면끼리 붙이자.」', '오 번 고른 친구들, 이랬죠. 첫 단락은 맞혔어요.'],
        ['그 짐 싸기는 산에서 밤을 보낸 뒤 철수하는 장면이에요.', '밤 장면 단락을 뒤로 보내면 새벽이 밤보다 먼저 와요.', `준비와 철수를 헷갈려 차례를 거꾸로 놓은 ${T(5)}이에요.`],
        ['짐 싸기는 하룻밤 뒤 철수예요.', `밤을 뒤로 보내면 ${T(5)}이에요.`]),
    },
  })
}

// ── #44 X-REFER ───────────────────────────────────────────────
{
  const id = 'M2409#44'
  const T = (n) => trap(id, n)
  items[id] = item(id, {
    but: '근데 가까운 이름을 따라가면 헷갈려요.',
    note: {
      typeScene: {
        kind: 'refer',
        marks: [
          { n: 'a', word: 'You', act: '몇 주째 스트레스를 받음 — 알렉스가 말을 건 상대', owner: 'Sean' },
          { n: 'b', word: 'he', act: '잠 못 들고 개를 부름', owner: 'Sean' },
          { n: 'c', word: 'You', act: '함께 들뜸 — 션이 말을 건 상대', owner: 'Toby', odd: true },
          { n: 'd', word: 'I', act: '필요한 치료를 안다 — 대답한 사람', owner: 'Sean' },
          { n: 'e', word: 'he', act: '보호 장비를 더함', owner: 'Sean' },
        ],
      },
      evidence: [15],
      support: [3, 11, 17, 21],
      lureSpots: { 1: [2, 3], 2: [10, 11, 12], 4: [17, 18], 5: [19, 21] },
      lureHow: {
        1: 'Concerned about Sean 의 이름을 he 로 이어 화자와 청자를 바꿔 읽게 했다',
        2: 'Come here, Boy 의 개와 부르는 쪽 he 를 섞게 했다',
        4: '치료 제안을 한 의사를 I 로 읽게 해 대답한 Sean 을 놓치게 했다',
        5: '직전 Alex 의 경고를 이어 받아 he 를 Alex 로 읽게 했다',
      },
      pairs: {
        answer: [
          { from: 'Finding Toby energetically running', to: '션이 본 대상 = 토비', k: '행동 주인' },
          { from: 'as excited as I am', to: 'I = 션 · You = 토비', k: '비교' },
        ],
        lures: {
          1: [{ from: 'Concerned about Sean, he said', to: 'he = 알렉스 · You = 션', k: '화자', kind: '화자 청자 바뀜', keep: 'You' }],
          2: [{ from: 'Come here, Boy', to: '부르는 쪽 = 션', k: '호격', kind: '부르는 쪽 · 불린 쪽', keep: 'he' }],
          4: [{ from: 'Sean replied', to: 'I = 션', k: '화자', kind: '화자 바뀜', keep: 'treatment' }],
          5: [{ from: 'Following his friend’s words', to: 'he = 션', k: '행동 주인', kind: '직전 화자 따라감', keep: 'Alex' }],
        },
      },
    },
    case_line: { cue: 'Sean said 가 화자를 정하고 as excited as I am 의 I 가 션이니, 견주는 상대 You 는 뛰노는 토비다', evidence: [15], quotes: ['Sean said', 'as excited as I am'] },
    open: open(
      ['「밑줄이 다 션 같은데, 다섯 개 다 같은 사람 아닌가.」 이랬죠?', '여러분, 대명사는 그 행동을 한 사람을 따라가요.', '따옴표 안 말이면, 누가 누구에게 하는 말인지부터 정해요.'],
      ['You 는 듣는 사람, I 는 말하는 사람이에요.', '그 말을 한 사람이 누군지는 따옴표 밖 주절이 알려 줘요.', '밑줄마다 행동의 주인을 적어 맞대요.'],
    ),
    transform: transform(id, [
      ['sentence:15', [en('Finding Toby energetically running'), '션이 캠핑장 옆을 힘차게 뛰는 토비를 발견해요.', en('Sean said'), '그리고 말한 사람은 션이에요.']],
      ['sentence:15', ['그 말 속에 나만큼 신났겠다고 해요. 나는 션이죠.', '그럼 그와 견주는 너는 누구예요? 지금 보고 있는 토비예요.']],
      ['sentence:3', ['나머지는 다 션이에요. 통화 장면의 You 는 의사 친구가 션에게 한 말이고,', '밤에 개를 부르는 사람, 치료를 안다는 사람, 장비를 더한 사람도 모두 션이에요.']],
    ], ['그래서 넷은 션, 이 밑줄 하나만 토비예요.']),
    pause: '말하는 사람을 정해 주는 주절이 있는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:3',
        ['「션을 걱정했다, 션이 먼저 나오니 he 는 션이고 You 는 알렉스겠네.」', '일 번 고른 친구들, 이랬죠. 앞에 나온 이름을 따라갔어요.'],
        ['통화에서 불평한 건 션, 걱정하며 말한 he 는 알렉스예요.', '알렉스가 진료받으러 오라고 하니, 듣는 You 는 션이죠.', `말하는 사람과 듣는 사람을 바꾼 ${T(1)}이에요.`],
        ['말한 건 알렉스, 들은 You 는 션이에요.', `둘을 바꾸면 ${T(1)}이에요.`]),
      2: lure(2, 'sentence:11',
        ['「Come here, Boy 가 바로 옆이니 he 가 개 아닐까.」', '이 번 고른 친구들, 이랬죠. 부르는 말 속 개와 밑줄이 섞였어요.'],
        ['긴장하고 잠 못 드는 게 같은 사람이에요. 그 사람이 동료를 불러요.', '그리고 개를 꼭 안는 쪽도 션이죠. Boy 는 불린 쪽이에요.', `부르는 쪽과 불린 쪽을 섞은 ${T(2)}이에요.`],
        ['부른 건 션, 불린 건 개예요.', `섞으면 ${T(2)}이에요.`]),
      4: lure(4, 'sentence:17',
        ['「치료 제안을 들었다, 그럼 치료를 아는 I 는 의사 알렉스겠지.」', '사 번 고른 친구들, 이랬죠. 치료라는 말이 의사로 이어졌어요.'],
        ['주절을 봐요. 션이 대답했대요. 고맙지만, 하고 제안을 사양하는 말이죠.', '바로 뒤에서 산행 이야기를 꺼내는 사람도 션이에요.', `제안한 사람을 대답한 사람으로 바꾼 ${T(4)}이에요.`],
        ['대답한 건 션, 그래서 I 도 션이에요.', `제안자로 읽으면 ${T(4)}이에요.`]),
      5: lure(5, 'sentence:21',
        ['「바로 앞이 알렉스의 경고니까 he 는 알렉스지.」', '오 번 고른 친구들, 이랬죠. 직전 화자를 이어 받았어요.'],
        ['친구의 말을 따른 쪽은 경고를 들은 사람이에요.', '그다음 등산복을 입고 개와 문을 나서는 사람도 션이죠.', `말이 바뀐 뒤 대상을 놓친 ${T(5)}이에요.`],
        ['경고를 따른 건 들은 션이에요.', `직전 화자를 따라가면 ${T(5)}이에요.`]),
    },
  })
}

// ── #45 X-FACT (noStamp) ──────────────────────────────────────
{
  const id = 'M2409#45'
  items[id] = item(id, {
    noStamp: true,
    but: '근데 이야기가 길면 한 성분 바뀐 걸 맞다고 넘기기 쉬워요.',
    note: {
      typeScene: {
        kind: 'fact',
        rows: [
          { k: '대상', choice: '①', text: 'friend and doctor, Alex 에게 하소연' },
          { k: '행동', choice: '②', text: 'Toby 가 a large pond 로 달려감' },
          { k: '행동', choice: '③', text: '밤에 바람은 fiercely — 거세짐', off: true },
          { k: '때', choice: '④', text: '산을 내려가며 renewed sense of joy' },
          { k: '주체', choice: '⑤', text: 'Sean 이 읽은 Vincent Mountain hike' },
        ],
        content: '선지 내용 — 바람이 잦아들었다는데, 지문은 거세게 불었다',
        pick: '적절하지 않은 것을 찾는다 → 이 선지가 답',
      },
      frame: '행동의 방향 하나가 바뀐 진술',
      evidence: [9],
      support: [10, 12],
      lureSpots: { 1: [2], 2: [6], 4: [16], 5: [18] },
      lureHow: {
        1: '션이 친구이자 의사 알렉스에게 하소연했다는 문장과 맞는 진술이다',
        2: '짖던 토비가 큰 연못 쪽으로 달려갔다는 문장과 맞는 진술이다',
        4: '새로워진 기쁨을 안고 산을 내려갔다는 문장과 맞는 진술이다',
        5: 'Sean 이 읽은 적 있는 하이킹을 친구에게 말했다는 문장과 맞는 진술이다',
      },
      pairs: {
        answer: [
          { from: 'the wind blew fiercely', to: '잦아들었다 — 방향이 바뀜', k: '행동' },
          { from: 'As night approached', to: '밤이 되자 — 때는 같음', k: '때' },
        ],
        lures: {
          1: [{ from: 'he complained over the phone', to: '어려움을 토로', k: '행동', kind: '참 진술', keep: 'Alex' }],
          2: [{ from: 'running toward a large pond', to: '큰 연못으로 달려감', k: '행동', kind: '참 진술', keep: 'Toby' }],
          4: [{ from: 'a renewed sense of joy', to: '기쁨을 느낌', k: '행동', kind: '참 진술', keep: '산을 내려오며' }],
          5: [{ from: 'he had read about', to: '읽은 적 있음', k: '주체', kind: '참 진술', keep: 'Vincent Mountain' }],
        },
      },
    },
    case_line: { cue: 'As night approached 뒤에 바람은 fiercely 불어 션이 불안해졌으니, 약해졌다는 진술과 거꾸로다', evidence: [9], quotes: ['As night approached', 'fiercely'] },
    open: open(
      ['「이야기 내용이니까 대충 읽은 대로 맞겠지.」 이랬죠?', '여러분, 이야기 일치 문제도 선지마다 지문 문장 하나와 짝을 지어요.', '네 단락이 섞여 있으니 선지 사건이 어느 단락인지부터 찾아요.'],
      ['찾았으면 주체, 대상, 행동, 때를 하나씩 맞대요.', '특히 날씨나 감정처럼 방향이 있는 말은 거꾸로 바뀌기 쉬워요.', '이번엔 이야기와 어긋나는 진술을 골라요.'],
    ),
    transform: transform(id, [
      ['sentence:9', ['이 선지는 산 정상 단락, 밤 장면이에요.', en('As night approached, however'), '밤이 다가오자 바람이 거세게 불었대요.']],
      ['sentence:10', ['잦아든 게 아니라 거세진 거예요.', '바로 뒤에 션이 불안해졌고, 두려움이 밀려왔다고 하죠.', '선지는 바람이 약해졌다고 해요. 때와 장소는 맞는데 방향만 거꾸로예요.', '그러니 이 진술은 이야기와 어긋나요.']],
    ], ['행동의 방향 하나가 바뀌었어요. 거세졌다가 잦아들었다로요.']),
    pause: '밤이 되었을 때 바람을 적은 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「불평을 했다고? 그냥 통화한 거 아닌가.」', '일 번 고른 친구들, 이랬죠. 통화 장면을 가볍게 넘겼어요.'],
        ['끝내지 못한 일과 내지 못한 청구서만 보인다고 하소연해요.', en('he complained over the phone'), '친구이자 의사 알렉스에게요. 어려움을 털어놓은 게 맞아요.'],
        ['션이 알렉스에게 하소연했어요.', '털어놓았다는 진술 그대로예요.']),
      2: lure(2, 'sentence:6',
        ['「연못으로 달려간 게 토비였나, 다른 누구였나.」', '이 번 고른 친구들, 이랬죠. him 이 누군지 헷갈렸어요.'],
        ['같은 문장 앞에 토비가 짖기 시작했다고 해요.', '돌아보니 그가 큰 연못 쪽으로 달려가고 있었대요. 그는 토비예요.', '주체까지 선지와 맞아요.'],
        ['연못으로 달린 건 토비예요.', 'him 은 앞의 토비를 받아요.']),
      4: lure(4, 'sentence:16',
        ['「내려오면서 기뻤다고? 지쳐서 내려온 거 아닌가.」', '사 번 고른 친구들, 이랬죠. 힘든 밤 다음이라 지쳤을 거라 짐작했어요.'],
        ['산을 내려가는 장면을 봐요.', en('a renewed sense of joy'), '새로워진 기쁨을 안고 내려갔대요. 치료가 잘 들었다고 외치기까지 해요.'],
        ['새로워진 기쁨을 안고 내려갔어요.', '지쳤다는 짐작만 걷어 내요.']),
      5: lure(5, 'sentence:18',
        ['「읽은 적이 있다고? 친구가 알려 준 거 아닌가.」', '오 번 고른 친구들, 이랬죠. 누가 읽었는지가 흐렸어요.'],
        ['션이 친구에게 산행 이야기를 해요.', en('he had read about'), '그가 읽은 적 있는 하이킹이래요. 여기 그는 말을 꺼낸 션이에요.'],
        ['읽은 사람은 션이에요.', '주어가 같아서 진술이 맞아요.']),
    },
  })
}

module.exports = items
