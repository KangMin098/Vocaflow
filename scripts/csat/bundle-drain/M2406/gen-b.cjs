// scripts/csat/bundle-drain/M2406/gen-b.cjs — M2406 #28~#34 item-v1 작성본(원천 input.json · 최신 발행 분석)
const { en, trap, open, transform, lure, item } = require('./lib.cjs')
const T = (id, n) => trap(id, n)
const items = {}

// ── #28 R-NOTICE ──────────────────────────────────────────────
{
  const id = 'M2406#28'
  items[id] = item(id, {
    but: '근데 이 안내문은 숫자 하나, 요일 하나가 칸마다 다 달라요.',
    note: {
      typeScene: {
        kind: 'calc',
        source: 'notice',
        rows: [
          { choice: '①', cat: '기간', unit: '월', value: 'June 1st to August 31st', how: '8월 31일까지 ↔ 9월까지', off: true },
          { choice: '②', cat: '만화 그리기 요일', unit: '요일', value: 'Every Thursday', how: '목요일 ↔ 월요일', off: true },
          { choice: '③', cat: '시각', unit: '시', value: '4 p.m.—6 p.m.', how: '오후 ↔ 오전', off: true },
          { choice: '④', cat: '월 수강료', unit: '포함 항목', value: 'snacks included', how: '간식 포함 = 같음' },
          { choice: '⑤', cat: '정원', unit: '명', value: 'Only 10 kids', how: '열 명 제한 ↔ 제한 없음', off: true },
        ],
        content: '수강료 줄의 괄호 하나만 안내문과 맞는다',
        pick: '일치하는 것을 찾는다 → 이 선지가 답',
      },
      evidence: [3],
      support: [1, 2, 4],
      lureSpots: { 1: [1], 2: [2], 3: [2], 5: [4] },
      lureHow: {
        1: '8월 31일에 끝나는 기간을 9월까지로 늘렸다',
        2: '바로 위 점토 공예 줄의 월요일을 만화 그리기에 붙였다',
        3: '오후 네 시에서 여섯 시를 오전으로 바꿨다',
        5: '강좌당 열 명만 받는다는 제한을 없다고 바꿨다',
      },
      pairs: {
        answer: [
          { from: 'Monthly Fee', to: '월 수강료', k: '항목' },
          { from: 'snacks included', to: '간식이 포함', k: '포함' },
        ],
        lures: {
          1: [{ from: 'August 31st', to: '9월까지', k: '때', kind: '범위 늘림', keep: '6월부터' }],
          2: [{ from: 'Every Thursday', to: '월요일마다', k: '요일', kind: '옆 줄 값', keep: '만화 그리기' }],
          3: [{ from: '4 p.m.—6 p.m.', to: '오전', k: '때', kind: '방향 뒤집힘', keep: '모든 강좌' }],
          5: [{ from: 'Only 10 kids', to: '제한이 없다', k: '수', kind: '부정 바뀜', keep: '강좌당' }],
        },
      },
    },
    case_line: { cue: '아이 한 명당 삼십 달러인 수강료 줄 괄호 안에 간식이 들어 있다', evidence: [3], quotes: ['snacks included'] },
    open: open(
      ['「미술 강좌 안내네, 대충 훑으면 되겠다.」 이랬죠?', '여러분, 안내문은 기간, 요일, 시각, 금액, 정원으로 칸이 나뉘어요.', '선지 하나가 칸 하나를 가리켜요.'],
      ['선지를 읽으면 그게 어느 칸인지 먼저 정하고,', '그 칸 값만 꺼내서 선지 말과 맞대요.', '옆 줄 값과 섞지 마요.'],
    ),
    transform: transform(id, [
      ['sentence:1', ['기간부터요. 유월 일일부터 팔월 삼십일일.', '구월은 없어요.', '다음 칸, 요일이에요.', '만화 그리기는 목요일이에요.', '시각은 오후 네 시부터예요.']],
      ['sentence:3', ['수강료 칸이에요.', en('$30 per child (snacks included)'), '괄호 안을 봐요.', '간식 포함이래요.', '금액도 단위도 그대로예요.']],
      ['sentence:4', ['정원 칸도 볼까요. 강좌당 열 명만 받아요.', '제한이 있어요.']],
    ], ['수강료에 간식 포함, 칸과 값이 둘 다 맞는 선지 하나예요.']),
    pause: '간식 이야기가 들어 있는 칸을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「유월부터 여름 내내, 구월까지겠지.」', '일 번 고른 친구들, 이랬죠. 여름 방학이면 길게 갈 것 같았어요.'],
        ['끝나는 날짜가 적혀 있어요. 팔월 삼십일일이에요.', '구월을 말한 줄은 하나도 없어요.', `끝을 늘려 잡은 ${T(id, 1)}예요.`],
        [`끝은 팔월 삼십일일, 그러니 이건 ${T(id, 1)}예요.`]),
      2: lure(2, 'sentence:2',
        ['「Every Monday, 월요일 보였다.」', '이 번 고른 친구들, 이랬죠. 월요일이 눈에 먼저 들어왔어요.'],
        ['그 월요일은 바로 위 점토 공예 줄 거예요.', '만화 그리기 줄 끝에는 Every Thursday, 목요일이 붙어 있어요.', '선지 칸을 정한 뒤 그 줄 끝까지 읽어야 해요.', `옆 줄 값을 끌어온 ${T(id, 2)}이에요.`],
        [`만화 그리기는 목요일, 그러니 이건 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:2',
        ['「아이들 강좌면 오전이겠지.」', '삼 번 고른 친구들, 이랬죠. 시각 칸을 안 보고 짐작했어요.'],
        ['시각 칸은 하나예요. 오후 네 시부터 여섯 시.', '모든 강좌가 오후에 열려요.', '강좌마다 시각이 다르다는 말도 없어요.', `오후를 오전으로 뒤집은 ${T(id, 3)}이에요.`],
        [`모든 강좌는 오후, 그러니 이건 ${T(id, 3)}이에요.`]),
      5: lure(5, 'sentence:4',
        ['「Only 가 있네, 그냥 강조하는 말이겠지.」', '오 번 고른 친구들, 이랬죠. Only 를 흘려 읽었어요.'],
        ['Only 10 kids, 열 명만 받는다는 제한이에요.', '제한이 없다는 말과 정반대예요.', '그래서 신청도 서둘러야 하는 거예요.', `Only 의 뜻을 놓치게 한 ${T(id, 5)}이에요.`],
        [`Only 10 은 정원 제한, 그러니 이건 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #29 R-GRAMMAR ─────────────────────────────────────────────
{
  const id = 'M2406#29'
  items[id] = item(id, {
    but: '근데 이 문장은 주어가 셋이나 길게 늘어져서 동사 자리가 숨어 있어요.',
    note: {
      roles: ['claim', 'context', 'form', 'form', 'context', 'form', 'form', 'form'],
      frame: '주어 셋이 and 로 묶인 문장에 정동사가 비었다',
      evidence: [5],
      support: [2, 3, 6, 7],
      lureSpots: { 1: [2], 2: [3], 4: [6], 5: [7] },
      lureHow: {
        1: '간접목적어 — them 은 Dorothy 와 세 친구, 복수를 받는다',
        2: 'to부정사 형용사적 용법 — to fulfill 이 명사 power 를 뒤에서 꾸민다',
        4: '전치사 + 관계대명사 — in which 뒤에 완전한 절이 온다',
        5: '과거분사 수식 — motivated 가 journey 를 수동으로 꾸민다',
      },
      pairs: {
        answer: [
          { from: 'The courage the Lion wants', to: '주어 셋 — and 로 묶인 복수', k: '주어' },
          { from: 'the Tin Man dreams of', to: '수식절 — 문장 동사 아님', k: '수식' },
          { from: 'being attributes', to: 'are — 정동사 자리', k: '동사 자리', kind: '동명사 → 정동사' },
        ],
        lures: {
          1: [{ from: 'give them what', to: 'give + 간접목적어 + 직접목적어', k: '목적어', kind: '복수 대명사', keep: 'them' }],
          2: [{ from: 'the power to fulfill', to: '명사 + to부정사', k: '수식', kind: '형용사적 용법', keep: 'to' }],
          4: [{ from: 'ways in which they are', to: '전치사 + 관계대명사 + 완전한 절', k: '관계사', kind: '완전한 절', keep: 'which' }],
          5: [{ from: 'a journey motivated by', to: '명사 + 과거분사(수동)', k: '수식', kind: '수동 분사', keep: 'by' }],
        },
      },
    },
    case_line: { cue: '사자, 허수아비, 양철 나무꾼이 바라는 것 셋이 주어인데 그 뒤에 문장 동사가 없다', evidence: [5], quotes: ['being attributes'] },
    open: open(
      ['「being 이 있으니 동사 들어간 거 아냐?」 이랬죠?', '여러분, 어법은 뜻이 아니라 자리로 봐요.', '밑줄 자리가 무엇을 요구하는지 먼저 정해요.'],
      ['주어가 길면 어디까지가 주어인지 괄호를 쳐요.', '그리고 그 주어를 받는 문장 동사가 실제로 있는지 찾아요.', '없으면 그 자리가 동사 자리예요.'],
    ),
    transform: transform(id, [
      ['sentence:5', ['이 문장 주어를 끊어 봐요.', '용기, 지성, 감정.', '셋이 and 로 묶였어요.', '복수 주어예요.', '각 주어 뒤에 붙은 the Lion wants 같은 건 꾸미는 절이에요.', en('the Tin Man dreams of'), '이것도 꾸미는 절, 문장 동사가 아니에요.']],
      ['sentence:5', ['그럼 남은 건 뭐예요?', en('being attributes'), 'being 은 동사가 못 돼요.', '정동사 are 로 바꿔야 해요.']],
    ], ['주어 셋 뒤 동사 자리, being 이 아니라 are, 구조로 맞댔어요.']),
    pause: '문장 동사가 비어 있는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「them? 누구를 받는지 애매한데.」', '일 번 고른 친구들, 이랬죠. 대명사 수가 걱정됐어요.'],
        ['give 뒤에 받는 사람, 그 뒤에 주는 것이 와요.', 'them 은 도로시와 세 친구, 복수를 받아요.', '그래서 them 은 맞아요.', '바라는 걸 줄 거라 기대한 사람들이 바로 그들이에요.'],
        ['them 은 도로시 일행, 복수라서 맞는 간접목적어예요.']),
      2: lure(2, 'sentence:3',
        ['「to 부정사가 왜 여기 있지?」', '이 번 고른 친구들, 이랬죠. 명사 뒤 to 가 낯설었어요.'],
        ['the power 바로 뒤예요. 소원을 이룰 힘, 명사를 뒤에서 꾸며요.', '형용사적 용법이라 그대로 맞아요.', '힘이 그들 안에 늘 있었다는 말, 뜻도 매끄러워요.', '동사 자리도 아니라서 정동사가 필요 없어요.'],
        ['to fulfill 은 power 를 꾸미는 형용사적 용법이에요, 소원을 이룰 힘.']),
      4: lure(4, 'sentence:6',
        ['「in which, 전치사가 왜 붙어?」', '사 번 고른 친구들, 이랬죠. 전치사와 관계사가 붙어서 어색했어요.'],
        ['그 방식으로 관계를 맺는다, in 이 관계대명사 앞으로 왔어요.', '뒤에 they are relating to others, 빠진 성분 없는 완전한 절이에요.', '완전한 절 앞이니 전치사를 단 관계대명사가 맞아요.', '빠진 성분이 있었다면 which 만 남았겠죠.'],
        ['in which 뒤에는 완전한 절이 와요, 그래서 맞는 형태예요.']),
      5: lure(5, 'sentence:7',
        ['「motivated, 동사 과거형인가?」', '오 번 고른 친구들, 이랬죠. 동사로 읽으면 문장이 어색하니까요.'],
        ['a journey 를 뒤에서 꾸며요. 기대에 의해 동기 부여된 여정.', '수동 의미 과거분사라서 맞아요.', '여정은 스스로 동기를 주지 않아요, 기대가 동기를 줘요.', '그래서 능동 motivating 이 아니라 motivated 예요.'],
        ['motivated 는 journey 를 수동으로 꾸미는 과거분사, 기대가 동기를 줘요.']),
    },
  })
}

// ── #30 R-VOCAB ───────────────────────────────────────────────
{
  const id = 'M2406#30'
  items[id] = item(id, {
    but: '근데 세 칸 모두 자율이라는 정의 하나로 방향이 정해져요.',
    note: {
      typeScene: {
        kind: 'vocab',
        clues: ['little or no experience', 'unless the designer gave'],
        need: '경험도 도움도 없으면 아무렇게나 움직일 수밖에 없다',
        word: 'randomly',
        says: '무작위로 행동한다',
        swap: 'purposefully',
      },
      roles: ['frame', 'point', 'case', 'point', 'case', 'point', 'conclusion'],
      frame: '자율 = 사전 지식에 기대지 않음 → 메우고 · 처음엔 무작위 · 나중엔 독립',
      evidence: [3],
      support: [0, 1, 5],
      lureSpots: { 1: [5], 2: [3], 3: [1], 5: [1, 3] },
      lureHow: {
        1: '(C) 경험이 쌓인 뒤 사전 지식에서 독립하는 자리를 보호한다로 바꿨다',
        2: '(B) 경험도 도움도 없는 상태를 목적 있는 행동으로 뒤집었다',
        3: '(A) 이미 있는 결함을 메우는 자리를 대비한다로 바꿨다',
        5: '(A) 메우기를 대비로, (B) 무작위를 목적 있는 행동으로 바꿨다',
      },
      pairs: {
        answer: [
          { from: 'partial or incorrect prior knowledge', to: 'compensate', k: '(A)' },
          { from: 'little or no experience', to: 'randomly', k: '(B)' },
          { from: 'After sufficient experience', to: 'independent', k: '(C)' },
        ],
        lures: {
          1: [{ from: 'After sufficient experience', to: 'protective', k: '(C)', kind: '방향 뒤집힘', keep: 'compensate' }],
          2: [{ from: 'little or no experience', to: 'purposefully', k: '(B)', kind: '방향 뒤집힘', keep: 'compensate' }],
          3: [{ from: 'partial or incorrect', to: 'prepare', k: '(A)', kind: '낱말 뜻 바뀜', keep: 'randomly' }],
          5: [{ from: 'partial or incorrect', to: 'prepare', k: '(A)', kind: '두 칸 바뀜', keep: 'independent' }],
        },
      },
    },
    case_line: { cue: '경험이 거의 없고 설계자 도움도 없으면 행위자는 아무렇게나 움직일 수밖에 없다', evidence: [3], quotes: ['little or no experience'] },
    open: open(
      ['「낱말 셋이라 셋 다 해석해야겠다.」 이랬죠?', '여러분, 칸마다 해석보다 먼저 방향을 정해요.', '첫 문장이 기준을 줘요. 자율은 사전 지식에 기대지 않는 거래요.'],
      ['칸마다 이 기준이 어느 쪽을 가리키는지만 표시해요.', '그다음 두 낱말 중 그 방향에 맞는 걸 남겨요.'],
    ),
    transform: transform(id, [
      ['sentence:1', ['(A)부터요. 불완전하거나 틀린 사전 지식이에요.', '이미 있는 결함이죠.', '결함은 메워요.', 'compensate 예요.']],
      ['sentence:3', ['(B)예요.', en('little or no experience'), '경험이 거의 없대요.', '설계자 도움도 없으면요?', '아무렇게나 움직이겠죠.', 'randomly 예요.']],
      ['sentence:5', ['(C)는 충분한 경험 뒤예요.', '이제 사전 지식에 덜 기대요.', '독립이에요.']],
    ], ['메우고, 무작위, 독립, 세 칸이 다 자율 기준과 맞아요.']),
    pause: '경험도 도움도 없는 상태를 말하는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:5',
        ['「사전 지식을 지킨다, 그것도 그럴듯한데.」', '일 번 고른 친구들, 이랬죠. (A)(B)는 맞혔어요.'],
        ['(C)는 충분한 경험 뒤예요. 자율이란 사전 지식에 기대지 않는 것이었죠.', '그러니 지킨다가 아니라 거기서 독립해야 해요.', `한 칸만 비튼 ${T(id, 1)}이에요.`],
        [`(C)는 독립이에요, 그러니 이건 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:3',
        ['「합리적 행위자니까 목적 있게 움직이겠지.」', '이 번 고른 친구들, 이랬죠. rational 이라는 말에 끌렸어요.'],
        ['경험도 없고 도움도 없대요. 목적을 세울 재료가 없어요.', '그래서 무작위로 움직일 수밖에 없어요.', `무작위를 목적 있는 행동으로 뒤집은 ${T(id, 2)}이에요.`],
        [`(B)는 무작위예요, 그러니 이건 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:1',
        ['「불완전한 지식에 대비한다, 말 되잖아.」', '삼 번 고른 친구들, 이랬죠. prepare for 가 자연스럽게 들렸어요.'],
        ['partial or incorrect, 이미 있는 결함이에요.', '앞으로 올 일을 대비하는 게 아니라 학습으로 메우는 거예요.', '청소기 예도 배워서 더 잘하게 되는 쪽이에요.', `뜻이 비슷한 낱말로 흔든 ${T(id, 3)}이에요.`],
        [`(A)는 메우기예요, 그러니 이건 ${T(id, 3)}이에요.`]),
      5: lure(5, 'sentence:1',
        ['「(C)는 독립, 확실해. 나머지는 느낌대로.」', '오 번 고른 친구들, 이랬죠. 한 칸만 확인했어요.'],
        ['(A)는 이미 있는 결함을 메우는 자리, (B)는 도움 없을 때 무작위로 움직이는 자리예요.', '두 칸이 다 틀렸어요.', `맞는 칸 하나에 기댄 ${T(id, 5)}이에요.`],
        [`(A)(B) 두 칸이 틀렸어요, 그러니 이건 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #31 R-BLANK ───────────────────────────────────────────────
{
  const id = 'M2406#31'
  items[id] = item(id, {
    but: '근데 빈칸은 줄어드는 쪽이 아니라 늘어나는 쪽 자리예요.',
    note: {
      gate: {
        stack: '먹는 일은 그대로 · 생존과 실용이 정하는 몫은 줄어듦 → 늘어나는 몫은 그 반대',
        frame: 'determined by its ___ aspects',
        flips: false,
        answer: { piece: '비물질적', through: '음식 값어치가 점점 비물질적인 면으로 정해진다', agree: true },
        lures: {
          1: { piece: '양적', through: '음식 값어치가 점점 양으로 정해진다', agree: false, vocab: true },
          3: { piece: '영양의', through: '음식 값어치가 점점 영양으로 정해진다', agree: false },
          4: { piece: '변하지 않는', through: '음식 값어치가 변하지 않는 면으로 정해진다', agree: false },
          5: { piece: '경제적', through: '음식 값어치가 경제적인 면으로 정해진다', agree: false },
        },
      },
      roles: ['background', 'background', 'turn', 'support', 'claim', 'blank', 'example', 'example', 'conclusion'],
      evidence: [4],
      support: [5, 6, 8],
      lureSpots: { 1: [5], 3: [4, 8], 4: [0], 5: [2] },
      lureHow: {
        1: 'growing 이 꾸미는 비중을 값어치의 성질로 읽게 했다',
        3: '줄어드는 쪽인 생존 영양을 늘어나는 쪽에 넣었다',
        4: '먹는 행위에 붙은 always 를 값어치의 성질로 옮겼다',
        5: '다시 짜이는 대상인 경제 지향을 성질로 넣었다',
      },
      pairs: {
        answer: [
          { from: 'less determined by the need', to: '줄어드는 축 — 생존 · 실용', k: '근거' },
          { from: 'a question of life-style', to: 'nonmaterial', k: '빈칸 틀', lid: 'its ___ aspects' },
          { from: 'symbolize a distinctive life-style', to: '경험 · 상징 — 뒷받침', k: '뒷받침' },
        ],
        lures: {
          1: [{ from: 'a growing component', to: 'quantitative', k: '대상', kind: '낱말 뜻 옮김', keep: 'growing' }],
          3: [{ from: 'need for sustenance', to: 'nutritional', k: '방향', kind: '방향 뒤집힘', keep: 'food' }],
          4: [{ from: 'they always will', to: 'invariable', k: '대상', kind: '지문 밖 성질', keep: 'always' }],
          5: [{ from: 'economic orientations', to: 'economic', k: '대상', kind: '조각만 옮김', keep: 'economic' }],
        },
      },
    },
    case_line: { cue: '소비가 생존과 실용으로 정해지는 몫은 점점 줄어든다', evidence: [4], quotes: ['less determined'] },
    open: open(
      ['「음식 얘기니까 영양 아닐까?」 이랬죠?', '여러분, 빈칸 문장에 growing 이 있어요. 늘어나는 쪽 자리예요.', '그럼 줄어드는 쪽이 무엇인지 앞에서 먼저 찾아요.'],
      ['줄어드는 것과 늘어나는 것을 저울 양쪽에 올려요.', '빈칸은 그 반대편 접시에 올라가요.'],
    ),
    transform: transform(id, [
      ['sentence:4', ['저울 한쪽부터요.', en('less determined by the need'), '생존 필요와 실용이 정하는 몫이 줄어든대요.', '줄어드는 접시예요.', '반대 접시는 뭐예요?', '물질 아닌 쪽이죠.']],
      ['sentence:6', ['뒤 문장이 확인해 줘요.', '이국 음식에 웃돈을 내요.', '경험이나 생활 방식 때문에요.', '영양 아니에요.']],
    ], ['줄어드는 건 생존과 실용, 늘어나는 건 비물질적인 면이에요.']),
    pause: '줄어드는 쪽을 말해 주는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:5',
        ['「growing component, 늘어나니까 양이겠네.」', '일 번 고른 친구들, 이랬죠. growing 에서 양을 떠올렸어요.'],
        ['growing 이 꾸미는 건 component, 몫이에요.', '빈칸은 aspects 를 꾸미는 성질 자리예요.', '그 성질은 생존과 실용의 반대편이어야 해요.', `낱말 뜻을 옮겨 붙인 ${T(id, 1)}이에요.`],
        [`growing 은 몫을 꾸며요, 그러니 이건 ${T(id, 1)}이에요.`]),
      3: lure(3, 'sentence:4',
        ['「먹는 거니까 영양가지.」', '삼 번 고른 친구들, 이랬죠. 음식과 영양이 짝처럼 붙었어요.'],
        ['영양, 곧 생존 필요는 줄어드는 접시에 있어요.', '마지막 문장도 less and less a matter of sustenance 래요.', '줄어드는 걸 늘어난다고 하면 저울이 뒤집혀요.', `반대 접시에 올린 ${T(id, 3)}이에요.`],
        [`영양은 줄어드는 쪽이에요, 그러니 이건 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:0',
        ['「always 가 있으니 변하지 않는 거.」', '사 번 고른 친구들, 이랬죠. 첫 문장 always 가 강했어요.'],
        ['그 always 는 먹는다는 행위에 붙었어요.', '오히려 경제 지향이 다시 짜이는 중이래요.', '변하지 않는 게 아니라 변하는 이야기예요.', `빈칸과 상관없는 데서 끌어온 ${T(id, 4)} 선지예요.`],
        [`always 는 먹는 행위예요, 그러니 이건 ${T(id, 4)} 선지예요.`]),
      5: lure(5, 'sentence:2',
        ['「economic 이 나왔잖아.」', '오 번 고른 친구들, 이랬죠. economic 낱말이 반가웠어요.'],
        ['경제 지향은 다시 짜이는 대상이에요, 값어치의 성질이 아니에요.', '지식 노동자도 급여만큼 자극 있는 일을 본대요.', '경제 바깥의 축이 커지는 글이에요.', `낱말 한 조각만 옮긴 ${T(id, 5)}이에요.`],
        [`경제 지향은 바뀌는 대상이에요, 그러니 이건 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #32 R-BLANK ───────────────────────────────────────────────
{
  const id = 'M2406#32'
  items[id] = item(id, {
    but: '근데 Instead 는 앞말을 잇지 않고 뒤집어요.',
    note: {
      gate: {
        stack: '공식 기록 없음 → Instead → 신뢰와 나눔의 도덕 공동체가 대신함',
        frame: 'Instead, accounting is ___',
        flips: true,
        answer: { piece: '사회적으로 규율됨', through: '장부 대신 공동체 관계가 셈을 맡는다', agree: true },
        lures: {
          1: { piece: '법적으로 확립됨', through: '장부 대신 법이 셈을 맡는다', agree: false },
          2: { piece: '정기적으로 보고됨', through: '장부 대신 정기 보고가 셈을 맡는다', agree: false, vocab: true },
          4: { piece: '손으로 계산됨', through: '장부 대신 손 계산이 셈을 맡는다', agree: false, vocab: true },
          5: { piece: '꼼꼼히 문서화됨', through: '장부 대신 문서가 셈을 맡는다', agree: false },
        },
      },
      roles: ['background', 'claim', 'blank', 'support', 'example', 'example', 'example', 'example', 'example'],
      evidence: [1],
      support: [2, 3, 8],
      lureSpots: { 1: [1], 2: [0], 4: [7], 5: [1] },
      lureHow: {
        1: '공식 기록이 없다는 말을 법적 확립으로 뒤집어 상식으로 메웠다',
        2: '노동을 내는 주기 regular 를 보고 주기로 옮겼다',
        4: '노동의 종류 manual 을 셈하는 방식으로 옮겼다',
        5: '공식 기록이 없다는 말을 꼼꼼한 문서로 뒤집었다',
      },
      pairs: {
        answer: [
          { from: 'no one keeps formal records', to: '문서가 아니다', k: '근거' },
          { from: 'Instead, accounting is', to: '뒤집는 표지', k: '빈칸 틀', lid: 'accounting is ___' },
          { from: 'years of trust and sharing', to: 'socially', k: '뒷받침' },
        ],
        lures: {
          1: [{ from: 'moral economy', to: 'legally', k: '주체', kind: '지문 밖 상식', keep: 'established' }],
          2: [{ from: 'on a regular basis', to: 'regularly reported', k: '대상', kind: '낱말 뜻 옮김', keep: 'regular' }],
          4: [{ from: 'manual labor', to: 'manually calculated', k: '대상', kind: '낱말 뜻 옮김', keep: 'manual' }],
          5: [{ from: 'keeps formal records', to: 'carefully documented', k: '방향', kind: '방향 뒤집힘', keep: '기록' }],
        },
      },
    },
    case_line: { cue: '어느 집이 얼마나 내고 받았는지 아무도 공식 기록을 남기지 않는다', evidence: [1], quotes: ['no one keeps formal records'] },
    open: open(
      ['「회계니까 장부에 적겠지.」 이랬죠?', '여러분, 빈칸 앞에 Instead 가 있어요.', '앞 문장이 하지 않는 일을 말하고, 빈칸이 대신 하는 일을 말해요.'],
      ['앞 문장이 무엇을 하지 않는다고 했는지 먼저 잡아요.', '그다음 뒤 문장이 그 자리를 무엇으로 채우는지 봐요.'],
    ),
    transform: transform(id, [
      ['sentence:1', ['도덕 경제래요. 왜요?', en('no one keeps formal records'), '공식 기록이 없어요.', '장부가 없대요.', '그럼 뭐로 셈해요?']],
      ['sentence:3', ['바로 뒤가 답이에요.', '수년의 신뢰와 나눔.', '도덕 공동체예요.', '관계가 장부예요.', '헛간 짓기 예도 같은 사람들끼리 주고받아요.']],
    ], ['문서 대신 공동체가 셈을 맡아요, 사회적으로 규율되는 거예요.']),
    pause: '셈을 무엇으로 하지 않는지 말하는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:1',
        ['「경제니까 법으로 정해 두겠지.」', '일 번 고른 친구들, 이랬죠. 경제 하면 법이 떠올랐어요.'],
        ['법적 확립은 공식 기록을 전제해요.', '그런데 공식 기록이 없다고 못 박았어요.', `경제는 곧 법이라는 상식으로 메운 ${T(id, 1)}이에요.`],
        [`공식 기록이 없어요, 그러니 이건 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:0',
        ['「regular, 첫 문장에 있었어.」', '이 번 고른 친구들, 이랬죠. 같은 낱말을 찾았어요.'],
        ['그 regular 는 노동을 내는 주기예요.', '보고 주기가 아니에요. 보고는 아예 없다고 했어요.', '추수처럼 철마다 일손을 낸다는 뜻이에요.', `낱말 뜻을 옮긴 ${T(id, 2)}이에요.`],
        [`regular 는 노동 주기예요, 그러니 이건 ${T(id, 2)}이에요.`]),
      4: lure(4, 'sentence:7',
        ['「manual labor 가 있잖아, 손으로.」', '사 번 고른 친구들, 이랬죠. manual 이 겹쳤어요.'],
        ['manual 은 노동 종류예요, 남자들이 하는 몸 일.', '셈하는 방식이 아니에요.', '여자들이 음식을 내는 것과 나란히 놓인 일의 종류예요.', `같은 낱말 다른 자리인 ${T(id, 4)}이에요.`],
        [`manual 은 노동 종류예요, 그러니 이건 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:1',
        ['「회계는 꼼꼼해야지.」', '오 번 고른 친구들, 이랬죠. 회계 이미지가 강했어요.'],
        ['공식 기록이 없다는 문장과 정면으로 부딪혀요.', 'Instead 는 앞을 잇지 않고 뒤집는 표지예요.', '기록이 없다 다음에 꼼꼼한 문서가 올 수는 없어요.', `기록 없음을 문서화로 뒤집은 ${T(id, 5)}이에요.`],
        [`기록이 없는데 문서화, 그러니 이건 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #33 R-BLANK ───────────────────────────────────────────────
{
  const id = 'M2406#33'
  items[id] = item(id, {
    but: '근데 과학자와 예술가는 같은 물음에서 출발해 반대로 갈라져요.',
    note: {
      gate: {
        stack: '과학자: 관찰자 없이도 있는 현실 → 예술가: 그 반대, 관찰자에 달린 현실',
        frame: 'a reality in which ___',
        flips: true,
        answer: { piece: '사람이 참여해야', through: '사람이 참여해야만 존재하는 현실', agree: true },
        lures: {
          2: { piece: '객관성 유지', through: '객관성이 유지돼야 존재하는 현실', agree: false },
          3: { piece: '과학과 예술의 조화', through: '과학과 예술이 어울려야 존재하는 현실', agree: false },
          4: { piece: '독자가 거리 둠', through: '독자가 떨어져 있어야 존재하는 현실', agree: false },
          5: { piece: '예술가가 주관에서 떨어짐', through: '예술가가 자기 주관을 끊어야 존재하는 현실', agree: false, vocab: true },
        },
      },
      roles: ['background', 'background', 'contrast', 'contrast', 'claim', 'support', 'claim', 'blank'],
      evidence: [6],
      support: [3, 4, 7],
      lureSpots: { 2: [2], 3: [0], 4: [4], 5: [4] },
      lureHow: {
        2: '과학자 쪽 성질인 객관성을 예술가의 현실에 넣었다',
        3: '같은 물음에서 출발한다는 말을 둘의 조화로 넓혔다',
        4: '독자와 주관을 잇는다는 말을 거리를 둔다로 뒤집었다',
        5: '자기 주관을 독자와 잇는다는 말을 주관을 끊는다로 바꿨다',
      },
      pairs: {
        answer: [
          { from: 'the opposite of the scientist’s', to: '관찰자 없는 현실의 반대', k: '근거' },
          { from: 'a reality dependent upon observers', to: 'human beings must participate', k: '빈칸 틀', lid: 'in which ___' },
          { from: 'that of her readers', to: '관찰자 = 독자', k: '뒷받침' },
        ],
        lures: {
          2: [{ from: '과학자의 객관성', to: 'objectivity should be maintained', k: '주체', kind: '주체 뒤바뀜', keep: 'objectivity' }],
          3: [{ from: 'the same question', to: 'harmonize', k: '범위', kind: '범위 키움', keep: 'science and art' }],
          4: [{ from: 'effect a marriage', to: 'remain distanced', k: '방향', kind: '방향 뒤집힘', keep: 'readers' }],
          5: [{ from: 'her own subjectivity', to: 'disengaged', k: '방향', kind: '낱말 뜻 바뀜', keep: 'subjectivity' }],
        },
      },
    },
    case_line: { cue: '예술가는 과학자가 찾는 관찰자 없는 현실의 정반대를 찾아왔다', evidence: [6], quotes: ['the opposite'] },
    open: open(
      ['「과학자 얘기가 길구나, 객관성이 답이겠다.」 이랬죠?', '여러분, 빈칸은 예술가 쪽 문장에 있어요.', '과학자 설명은 예술가를 비추는 거울이에요.'],
      ['과학자 쪽 현실이 어떤지 한 줄로 잡고,', '예술가 쪽에 반대 표지가 붙는지 봐요.', '붙으면 빈칸은 뒤집은 쪽이에요.'],
    ),
    transform: transform(id, [
      ['sentence:3', ['과학자는요?', '관찰자가 누구든 같은 현실이에요.', '관찰자 없이도 있어요.']],
      ['sentence:6', ['예술가는요?', en('the opposite'), '정반대래요.', '관찰자에 달린 현실이에요.', '누가 관찰해요?', '앞에서 독자였죠.', '사람이 들어와야 있어요.']],
    ], ['관찰자에 달린 현실, 사람이 참여해야 비로소 있는 현실이에요.']),
    pause: '예술가가 과학자와 반대쪽을 찾는다고 말하는 문장을 짚어 보세요',
    lures: {
      2: lure(2, 'sentence:2',
        ['「객관성, 진짜 중요한 거잖아.」', '이 번 고른 친구들, 이랬죠. 과학자 설명이 길어서 남았어요.'],
        ['그 성질은 과학자 쪽에 붙어 있어요.', '예술가는 그 정반대를 찾는다고 했어요.', `과학자 자리에 예술가를 앉힌 ${T(id, 2)}이에요.`],
        [`객관성은 과학자 몫이에요, 그러니 이건 ${T(id, 2)}이에요.`]),
      3: lure(3, 'sentence:0',
        ['「같은 물음에서 시작한대, 그럼 조화지.」', '삼 번 고른 친구들, 이랬죠. 첫 문장이 둘을 묶었어요.'],
        ['출발만 같아요. on the other hand, the opposite, 답은 갈렸어요.', '빈칸은 예술가 쪽 현실 하나만 말하는 자리예요.', '조화라는 말은 지문 어디에도 없어요.', `둘 다로 넓힌 ${T(id, 3)}예요.`],
        [`빈칸은 예술가 쪽 하나예요, 그러니 이건 ${T(id, 3)}예요.`]),
      4: lure(4, 'sentence:4',
        ['「readers 나왔네.」', '사 번 고른 친구들, 이랬죠. 독자가 보이니 골랐어요.'],
        ['예술가는 자기 주관과 독자 주관을 맺어 줘요.', '떼어 놓는 게 아니라 붙이는 거예요.', '독자가 없으면 그 현실도 없어요.', `잇기를 떼기로 뒤집은 ${T(id, 4)}이에요.`],
        [`독자를 붙여요, 그러니 이건 ${T(id, 4)}이에요.`]),
      5: lure(5, 'sentence:4',
        ['「subjectivity, 주관 얘기 맞잖아.」', '오 번 고른 친구들, 이랬죠. subjectivity 가 반가웠어요.'],
        ['예술가는 자기 주관을 버리지 않아요. 독자의 주관과 이어요.', '예술가의 힘에 기댄다고도 했어요.', '끊으면 맺어 줄 것이 없어져요.', `subjectivity 낱말만 같은 ${T(id, 5)}이에요.`],
        [`자기 주관을 이어요, 그러니 이건 ${T(id, 5)}이에요.`]),
    },
  })
}

// ── #34 R-BLANK ───────────────────────────────────────────────
{
  const id = 'M2406#34'
  items[id] = item(id, {
    but: '근데 이 글에서 진리에 닿는 수단은 처음부터 한 쪽뿐이에요.',
    note: {
      gate: {
        stack: '감각은 못 믿음 · 이성만 진리를 가리킴 → 여전히 작아 보여도 진리는 이성 쪽',
        frame: 'the truth of the matter is revealed ___',
        flips: false,
        answer: { piece: '지각이 아니라 이성적 표상에서', through: '진리는 겉모습이 아니라 이성의 표상에서 드러난다', agree: true },
        lures: {
          1: { piece: '감각을 맹목적으로 따른 결과', through: '진리는 감각을 따를 때 드러난다', agree: false },
          2: { piece: '완벽한 재현에서 멀어짐', through: '진리는 완벽한 재현을 버릴 때 드러난다', agree: false },
          3: { piece: '이성이 닿지 못하는 곳 너머', through: '진리는 이성의 한계 너머에서 드러난다', agree: false },
          4: { piece: '논리 대신 다양한 경험', through: '진리는 논리 대신 경험에서 드러난다', agree: false, vocab: true },
        },
      },
      roles: ['background', 'claim', 'support', 'claim', 'example', 'example', 'blank'],
      evidence: [3],
      support: [2, 5, 6],
      lureSpots: { 1: [2], 2: [5], 3: [3, 6], 4: [5] },
      lureHow: {
        1: '믿지 못할 것으로 밀려난 감각을 진리의 길로 세웠다',
        2: '착시를 설명하는 원근법을 재현 이론으로 바꿨다',
        3: '이성만 진리를 가리킨다는 말을 이성의 한계로 뒤집었다',
        4: '이성에 공을 돌린 문장을 논리 대신 경험으로 뒤집었다',
      },
      pairs: {
        answer: [
          { from: 'Only the rational discourse', to: 'in its rational representation', k: '근거' },
          { from: 'the figure still appears small', to: 'not in the perception', k: '빈칸 틀', lid: 'revealed ___' },
          { from: 'inherently unreliable and misleading', to: '지각은 자격 없음', k: '뒷받침' },
        ],
        lures: {
          1: [{ from: 'unreliable and misleading', to: 'blindly following', k: '방향', kind: '방향 뒤집힘', keep: 'sensual' }],
          2: [{ from: 'geometrical perspective', to: 'perfect representation', k: '대상', kind: '지문 밖 논점', keep: 'representation' }],
          3: [{ from: 'Only the rational discourse', to: 'beyond the limit', k: '방향', kind: '방향 뒤집힘', keep: 'rational knowledge' }],
          4: [{ from: 'logical reasoning will reveal', to: 'rather than logical reasoning', k: '방향', kind: '낱말 뜻 바뀜', keep: 'experiences' }],
        },
      },
    },
    case_line: { cue: '착각을 넘어 참된 앎을 가리킬 도구는 오직 이성의 담론에만 있다', evidence: [3], quotes: ['Only the rational discourse'] },
    open: open(
      ['「여전히 작아 보인다? 그럼 감각이 이긴 건가?」 이랬죠?', '여러분, 빈칸 문장은 겉모습이 남는다는 걸 인정해요.', '그래도 진리가 어디서 드러나는지는 앞에서 이미 정해 뒀어요.'],
      ['감각과 이성 중 누가 진리를 맡는지 앞 문장에서 찾고,', '빈칸이 그 판정을 그대로 받는지 봐요.'],
    ),
    transform: transform(id, [
      ['sentence:2', ['감각부터요.', '본래 못 믿을 것이래요.', '착각과 환상에 빠진대요.']],
      ['sentence:3', ['그럼 이성은요?', en('Only the rational discourse'), '오직 이성만 도구를 가졌대요.', '진리를 가리키는 도구.', '독점이에요.']],
      ['sentence:6', ['멀리 있는 형체는 여전히 작아 보여요.', '겉모습은 남아요.', '진리는 이성의 표상에 있어요.']],
    ], ['겉모습이 남아도 진리는 지각이 아니라 이성의 표상에서 드러나요.']),
    pause: '진리를 가리킬 도구가 누구에게만 있는지 말하는 문장을 짚어 보세요',
    lures: {
      1: lure(1, 'sentence:2',
        ['「여전히 작아 보인다니 감각을 따른 거지.」', '일 번 고른 친구들, 이랬죠. 마지막 문장 겉모습에 끌렸어요.'],
        ['감각은 본래 못 믿을 것이라고 이미 자격을 잃었어요.', '맹목적으로 따른다는 건 그 평가와 정면으로 어긋나요.', `감각 평가를 뒤집은 ${T(id, 1)}이에요.`],
        [`감각은 자격을 잃었어요, 그러니 이건 ${T(id, 1)}이에요.`]),
      2: lure(2, 'sentence:5',
        ['「perspective, 표상, 재현 얘기 같은데.」', '이 번 고른 친구들, 이랬죠. 원근법이 재현처럼 들렸어요.'],
        ['원근법은 왜 작아 보이는지 설명하는 법칙이에요.', '완벽한 재현이라는 논점은 지문에 없어요.', '원근법은 이성이 착시를 풀어 주는 도구로만 나와요.', `상관없는 논점을 끼운 ${T(id, 2)} 선지예요.`],
        [`원근법은 착시 설명이에요, 그러니 이건 ${T(id, 2)} 선지예요.`]),
      3: lure(3, 'sentence:3',
        ['「이성으로 고쳐도 여전히 작다니, 이성의 한계구나.」', '삼 번 고른 친구들, 이랬죠. 그럴듯하게 들렸어요.'],
        ['진리에 닿는 수단은 오직 이성이라고 했어요.', '남는 건 겉모습이지 이성의 한계가 아니에요.', `진리 자리를 거꾸로 옮긴 ${T(id, 3)}이에요.`],
        [`진리 수단은 이성뿐이에요, 그러니 이건 ${T(id, 3)}이에요.`]),
      4: lure(4, 'sentence:5',
        ['「experiences, 경험이 많으면 알게 되겠지.」', '사 번 고른 친구들, 이랬죠. 경험이라는 말이 무난했어요.'],
        ['논리적 추론을 적용하면 드러난다, 공을 이성에 돌렸어요.', 'rather than logical reasoning 은 그걸 뒤집어요.', '경험은 오히려 못 믿을 감각 쪽에 가까워요.', `낱말 방향을 바꾼 ${T(id, 4)}이에요.`],
        [`공은 논리에 있어요, 그러니 이건 ${T(id, 4)}이에요.`]),
    },
  })
}

module.exports = items
