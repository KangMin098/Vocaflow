// scripts/csat/bundle-drain/2024/part-d.cjs — 2024 수능 38~45 item-v1 작성본
const { en, mk } = require('./lib.cjs')
const R = null
const INSERT_LINE = '주어진 문장은 앞을 받고, 뒤로 넘긴다. 두 고리가 다 걸리는 자리 하나.'
const SUMMARY_LINE = '요약문 두 칸은 글의 결론을 줄인 것. 칸마다 원문 말의 방향을 맞댄다.'
const TITLE_LINE = '제목은 필자가 거듭 돌아오는 말을 줄인 것. 비유 제목은 풀어서 주장과 맞댄다.'
const VOCAB_LINE = '문맥이 낱말이 가야 할 방향을 정한다. 밑줄 낱말을 반대말로 바꿔 읽어 본다.'
const XORDER_LINE = '이야기 단락은 사건이 일어난 차례로 선다. 인물 · 때 · 장소 표지로 앞뒤를 잇는다.'
const REFER_LINE = '대명사는 그 행동을 한 사람을 가리킨다. 가까운 이름보다 행동의 주인을 따른다.'
const FACT_LINE = '선지는 지문 진술의 한 성분을 바꾼다. 주체 · 대상 · 행동 · 때를 하나씩 맞댄다.'

module.exports = [
  // ── 38 R-INSERT ───────────────────────────────────────────────
  mk('2024#38', {
    note: {
      roles: ['given', 'claim', 'claim', 'support', 'support', 'turn', 'example', 'conclusion'],
      evidence: [5],
      support: [4],
      frame: '양보 Yes, some → 반박 But many other',
      lureSpots: { 1: [2, 3], 2: [3, 4], 4: [5, 6], 5: [6, 7] },
      lureHow: {
        1: '극단적 관점이라고 물리친 직후에 그 관점을 인정하는 Yes 를 두어 방향이 부딪친다',
        2: '첫 근거와 also 로 이어지는 둘째 근거 사이를 끊어 목록에 엉뚱한 항목을 끼웠다',
        4: '사례 낱말이 겹쳐 보여 예시 앞에 넣었지만, 예시는 바로 앞 문장의 여러 부분을 받친다',
        5: '승자 수라는 화제만 보고 결론 앞에 넣었다 — 결론은 암 치료 예시에서 나온다',
      },
      pairs: {
        answer: [
          { from: 'only a handful of contests exist', to: 'Yes, some contests', k: '앞 고리', hook: 'back' },
          { from: 'Yes, some contests', to: 'But many other contests', k: '뒤 고리', hook: 'fwd' },
        ],
        lures: {
          1: [{ from: 'an extreme view', to: 'Yes 로 인정', k: '앞 고리', kind: '방향 부딪침', keep: 'Yes' }],
          2: [{ from: '첫 부정확 근거', to: 'also 가 받을 말 끊김', k: '뒤 고리', kind: '목록 끊음', keep: 'also' }],
          4: [{ from: 'By way of example', to: '여러 부분 진술의 예', k: '뒤 고리', kind: '낱말 겹침', keep: '사례' }],
          5: [{ from: '암 치료 예시', to: '여러 승자 결론', k: '뒤 고리', kind: '결론 끊음', keep: 'winner' }],
        },
      },
    },
    cl: ['But many other contests 의 other 는 일부 대회를 먼저 인정한 말이 있어야 서니, 인정은 그 바로 앞이다', [5], ['But many other contests']],
    open: [
      ['여러분, 과학은 승자 독식 경쟁이라는 말로 글이 시작해요.', '필자는 그 관점을 극단적이라 하고, 부정확한 까닭을 차례로 대요.'],
      ['주어진 문장은 어떤 대회들은 세계적 수준이라고 일부를 인정하는 말이에요.', '인정 뒤에는 반박이 오기 마련이에요. 앞에서 받고 뒤로 넘기는 자리를 찾아요.'],
    ],
    openPause: { prompt: '일부를 인정하는 문장이면 바로 뒤에 무엇이 와야 할까요?', options: ['그 인정을 뒤집는 반박', '인정과 같은 쪽의 근거 하나 더'], accept: 0 },
    tr: [
      ['sentence:4', [en('only a handful of contests exist'), '대회가 몇 개뿐이라는 생각도 부정확하대요.', '그럼 몇 개는 정말 있긴 한가요? // 있어요. 주어진 문장이 그걸 인정해요.']],
      ['sentence:0', [en('Yes, some contests'), '힉스 입자 같은 세계적 대회요. 앞의 대회 수 이야기를 받아요.']],
      ['sentence:5', [en('But many other contests'), '여기서 But 과 other 가 반박해요. 앞에 일부를 인정한 말이 있어야 서는 말이죠.', '주어진 문장이 빠지면 이 But 이 무엇을 뒤집는지 비어요.']],
      ['answer', ['그래서 주어진 문장은 그 반박 바로 앞이에요. 앞 고리도 뒤 고리도 걸려요.', INSERT_LINE]],
    ],
    trPause: { prompt: '앞에 인정이 있어야 서는 반박 문장을 짚어 보세요', accept: [5] },
    lures: {
      1: [
        [
          ['sentence:2', [en('an extreme view'), '필자가 판단을 내린 직후라 Yes 가 맞장구처럼 들려요.', '그런데 Yes 는 방금 물리친 관점에 동의하는 말이 돼요.']],
          ['sentence:3', ['바로 뒤 문장은 부정확함의 첫 근거를 시작해요. 연결사 방향 충돌이에요.']],
        ],
        [R, ['일 번은 물리친 관점에 바로 동의해 버려요.', '연결사 방향 충돌. 뒤 근거와 맞지 않아요.']],
      ],
      2: [
        [
          ['sentence:3', [en('replication and verification'), '구체 사례가 나오니 힉스 입자 사례를 나란히 놓고 싶죠.']],
          ['sentence:4', [en('It is also inaccurate'), '그런데 also 는 바로 앞의 첫 근거를 받아요. 사이에 끼우면 목록이 끊겨요.', '부정확함을 받치지 않는 항목이 끼는 열거·병렬 절단이에요.']],
        ],
        [R, ['이 번은 also 가 받는 첫 근거와 둘째 근거를 갈라요.', '열거·병렬 절단. 목록은 이어져야 해요.']],
      ],
      4: [
        [
          ['sentence:6', [en('By way of example'), '예시가 시작되니 사례 낱말이 든 주어진 문장을 그 앞에 두고 싶어요. // 그게 맞을까요?']],
          ['sentence:5', ['예시는 여러 부분으로 된 대회, 곧 바로 앞 반박을 받쳐요.', '단일 경쟁 사례를 그 앞에 넣는 건 어휘 반복 유인이에요.', '사례라는 말이 같아도 쓰임이 반대예요.']],
        ],
        [R, ['사 번은 예시 앞에 반대 성격의 사례를 끼워요.', '어휘 반복 유인. 예시는 반박을 받쳐요.']],
      ],
      5: [
        [
          ['sentence:7', [en('There won’t be one winner'), '승자 이야기가 나오니 세계적 대회 이야기와 같은 화제처럼 보여요.']],
          ['sentence:6', ['그런데 이 결론은 암 치료 예시에서 곧장 나와요.', '사이에 인정을 넣으면 결론의 뿌리가 바뀌어요. 마무리 문장 위치 오판이에요.', '승자가 여럿이라는 말은 예시가 받쳐 줘요.']],
        ],
        [R, ['오 번은 예시와 결론 사이를 끊어요.', '마무리 문장 위치 오판. 결론은 예시에서 나와요.']],
      ],
    },
  }),

  // ── 39 R-INSERT ───────────────────────────────────────────────
  mk('2024#39', {
    note: {
      roles: ['given', 'claim', 'example', 'analogy', 'analogy', 'break', 'break'],
      evidence: [4],
      support: [5, 6],
      frame: 'just as 로 유추 유지 → 짝 없는 생물 서술 → By contrast',
      lureSpots: { 1: [1, 2], 2: [2, 3], 3: [3, 4], 5: [5, 6] },
      lureHow: {
        1: '돌연변이가 아직 나오지 않아 the analogy 가 가리킬 유추가 없다',
        2: '유추가 성립한다는 Similarly 바로 앞에 유추가 깨진다를 두었다',
        3: 'however 가 겹쳐 보이지만, 그 문장은 just as 로 유추를 아직 유지한다',
        5: 'By contrast 앞에 붙였지만, 그 앞의 생물 서술에 이미 책 쪽 짝이 없다',
      },
      pairs: {
        answer: [
          { from: 'just as an accidental failure', to: '유추 유지 단계', k: '앞 고리', hook: 'back' },
          { from: 'A favorable mutation', to: '책 짝 없는 첫 서술', k: '뒤 고리', hook: 'fwd' },
        ],
        lures: {
          1: [{ from: '책 이야기뿐', to: 'the analogy', k: '앞 고리', kind: '받을 말 없음', keep: 'the analogy' }],
          2: [{ from: 'Similarly', to: '깨진다', k: '뒤 고리', kind: '방향 부딪침', keep: 'Similarly' }],
          3: [{ from: 'however 겹침', to: '유추 붕괴', k: '앞 고리', kind: '낱말 겹침', keep: 'however' }],
          5: [{ from: '짝 없는 생물 서술', to: '유지 구간에 남음', k: '뒤 고리', kind: '선언 늦음', keep: 'By contrast' }],
        },
      },
    },
    cl: ['just as 로 돌연변이와 오식을 아직 나란히 놓는 문장까지는 유추가 살아 있으니, 깨짐은 그 뒤다', [4], ['just as']],
    open: [
      ['여러분, 책의 오식과 생물의 돌연변이를 나란히 놓는 글이에요.', '대개는 둘 다 해롭다는 데서 출발해요.'],
      ['주어진 문장은 논증의 다음 단계에서 그 유추가 깨진다고 말해요.', '유추가 아직 살아 있는 마지막 문장을 찾아요. 그 다음이 깨지는 자리예요.'],
    ],
    openPause: { prompt: '유추가 깨지는 자리를 찾으려면 먼저 무엇을 볼까요?', options: ['두 대상을 아직 같다고 말하는 마지막 문장', '역접 낱말이 처음 나오는 문장'], accept: 0 },
    tr: [
      ['sentence:3', [en('Similarly most mutations'), '돌연변이도 대개 해롭대요. Similarly, 유추가 성립하죠.']],
      ['sentence:4', [en('just as an accidental failure'), 'however 가 있어도 just as 가 남아요. 드물게 이로운 경우도 둘이 같다는 거예요.', '아직은 유추가 살아 있어요.']],
      ['sentence:5', [en('A favorable mutation'), '이로운 돌연변이는 다음 세대에 더 남는대요. 그런데 책 쪽 짝이 없어요.', '짝 없는 첫 문장, 여기서 갈라져요. 그 뒤 By contrast 가 책에는 그런 기제가 없다고 맞서요.']],
      ['answer', ['그래서 주어진 문장은 이로운 돌연변이 문장 바로 앞이에요.', INSERT_LINE]],
    ],
    trPause: { prompt: '두 대상을 아직 같다고 말하는 마지막 문장을 짚어 보세요', accept: [4] },
    lures: {
      1: [
        [
          ['sentence:1', [en('Misprints in a book'), '오식이 해롭다는 말에 바로 유추를 꺼내고 싶죠.']],
          ['sentence:2', ['그런데 이 자리까진 책 이야기뿐이에요. 돌연변이는 아직 안 나왔어요.', 'the analogy 가 가리킬 게 없는 첫 등장 위반이에요.', '쉼표 하나 이야기도 오식의 예시라 끊을 수 없어요.']],
        ],
        [R, ['일 번 자리엔 아직 유추가 없어요.', '첫 등장 위반. 돌연변이가 먼저 나와야 해요.']],
      ],
      2: [
        [
          ['sentence:3', [en('Similarly'), '화제가 책에서 생물로 넘어가니 큰 단절처럼 보여요. // 단절일까요?']],
          ['sentence:2', ['아니에요. 뒤 문장의 Similarly 는 유추가 선다는 표지예요.', '그 앞에서 깨진다고 하면 한 이음매에서 깨짐과 성립을 함께 말해요.', '이음매 방향이 부딪치는 연결사 방향 충돌이죠.', '유추는 아직 살아 있어요. 깨짐은 한참 뒤예요.']],
        ],
        [R, ['이 번은 Similarly 바로 앞에 깨짐을 둬요.', '연결사 방향 충돌. 그 자리는 유추가 서요.']],
      ],
      3: [
        [
          ['sentence:4', [en('Occasionally, however'), '주어진 문장에도 however 가 있으니 짝처럼 보여요.']],
          ['sentence:3', ['그런데 이 문장은 just as 로 둘을 여전히 같다고 해요.', 'however 는 해로움에서 이로움으로 내용만 바꿔요.', '유추가 무너진 건 아니에요. 낱말만 맞춘 어휘 반복 유인이에요.', '첫 판 글을 잘못 옮겨 더 정확해지는 경우와 나란히 놓잖아요.']],
        ],
        [R, ['삼 번은 however 만 맞춰요.', '어휘 반복 유인. 뒤 문장은 유추를 유지해요.']],
      ],
      5: [
        [
          ['sentence:6', [en('By contrast'), '깨짐이 가장 노골적으로 드러나는 곳이라 바로 앞에 붙이고 싶어요.']],
          ['sentence:5', ['그런데 앞 문장의 생물 서술엔 이미 책 쪽 짝이 없어요. 갈라짐이 거기서 시작해요.', '선언을 늦게 둔 마무리 문장 위치 오판이에요.', '더 많은 자손이라는 말에 책 쪽 짝이 없죠.']],
        ],
        [R, ['오 번은 갈라짐이 시작된 뒤에 선언해요.', '마무리 문장 위치 오판. 선언은 한 칸 앞이에요.']],
      ],
    },
  }),

  // ── 40 R-SUMMARY ──────────────────────────────────────────────
  mk('2024#40', {
    note: {
      roles: ['claim', 'support', 'support', 'support', 'support', 'mechanism', 'mechanism'],
      evidence: [0],
      support: [5, 6],
      frame: '한 과목씩 → 성과 · 압축 → 자리가 남는다',
      lureSpots: { 2: [1], 3: [1], 4: [0], 5: [5] },
      lureHow: {
        2: '나중 일이 앞 성취를 약하게 한다는 부분만 떼어 (A)를 방해 쪽으로 돌렸다',
        3: '한 과목씩이 성과를 늦춘다는 말은 지문에 없고, 남는 공간을 새로 만든다로 바꿨다',
        4: '(A) 를 조건으로 바꾸고, 남는 공간을 없앤다로 뒤집었다',
        5: '압축되는 것은 지식인데, 공간이 줄어든다고 방향을 거꾸로 했다',
      },
      pairs: {
        answer: [
          { from: 'can produce notable work', to: '(A) 성과를 낳게 한다', k: '(A)' },
          { from: 'sufficient space remains', to: '(B) 자리를 남긴다', k: '(B)' },
        ],
        lures: {
          2: [{ from: 'later work will weaken', to: '(A) 방해', k: '(A)', kind: '부분만 뗌', keep: '압축' }],
          3: [{ from: '자리가 남는다', to: '(B) 새로 만든다', k: '(B)', kind: '방향 바뀜', keep: '공간' }],
          4: [{ from: '자리가 남는다', to: '(B) 없앤다', k: '(B)', kind: '방향 뒤집힘', keep: '한 과목씩' }],
          5: [{ from: '지식이 압축', to: '(B) 공간 줄임', k: '(B)', kind: '방향 뒤집힘', keep: '새 배움' }],
        },
      },
    },
    cl: ['한 과목씩 다루면 평범한 재능으로도 can produce notable work 라 하니, 첫 칸은 성과를 낳는 쪽이다', [0], ['can produce notable work']],
    open: [
      ['여러분, 여러 과학 분야에서 성과를 낸 사람 이야기예요.', '필자는 한꺼번에가 아니라 한 과목씩 차례로 다루라고 해요.'],
      ['요약문 두 칸은 글의 결론을 줄인 말이에요.', '칸마다 원문의 어느 말과 짝인지 찾고, 그 말의 방향을 맞대요.'],
    ],
    openPause: { prompt: '요약문 칸을 채울 때 먼저 할 일은?', options: ['칸과 짝이 되는 원문 말을 찾아 방향을 본다', '칸에 어울리는 어려운 낱말을 고른다'], accept: 0 },
    tr: [
      ['sentence:0', [en('can produce notable work'), '평범한 재능으로도 눈에 띄는 성과를 낸대요. 단, 한꺼번에 다 하려 들지 않으면요.', '첫 칸은 한 과목씩 탐구하기가 성과를 어떻게 하느냐예요. 낳게 하죠.']],
      ['sentence:5', [en('simplified by condensing into formulas'), '먼저 배운 지식은 사라지지 않고 공식처럼 압축된대요.']],
      ['sentence:6', [en('sufficient space remains'), '그래서 새 배움을 위한 자리가 넉넉히 남아요. 둘째 칸은 남긴다는 방향이에요.']],
      ['answer', ['두 칸 다 원문 말과 방향이 맞는 선지예요.', SUMMARY_LINE]],
    ],
    trPause: { prompt: '첫 칸과 짝이 되는 원문 문장을 짚어 보세요', accept: [0] },
    lures: {
      2: [
        [
          ['sentence:1', [en('later work will weaken'), '나중 일이 앞 성취를 약하게 한다니 방해한다가 그럴듯해요.']],
          ['reject:2', ['그런데 그건 다른 분야 성취 이야기예요. 글 전체는 한 과목씩이면 성과가 난다고 해요.', '일부 문장만 떼어 칸을 채운 부분 사실이에요.']],
        ],
        [R, ['이 번은 약해진다는 부분만 떼어 써요.', '부분 사실. 결론은 성과가 난다예요.']],
      ],
      3: [
        [
          ['sentence:1', [en('concentrate attention on one subject'), '한 과목씩 모으라는 말이 늦춘다로 읽힐 수 있어요. // 정말 늦춘대요?']],
          ['reject:3', ['그런 말은 없어요. 그리고 자리는 압축 덕에 남는 거지 새로 만드는 게 아니에요.', '글과 정면으로 어긋나는 반대 진술이에요.', '앞뒤 문장 어디에도 더디다는 말은 없어요.']],
        ],
        [R, ['삼 번은 성과를 늦춘다고 해요.', '반대 진술. 글은 성과를 낳는다고 해요.']],
      ],
      4: [
        [
          ['sentence:0', [en('so long as they do not'), '조건이 붙으니 필요로 한다가 맞아 보여요.']],
          ['reject:4', ['요약문의 성과는 산출물이에요. 그리고 둘째 칸 없앤다는 남는다와 정반대예요.', '낱말 느낌에 끌린 어휘 함정이에요.', '요약문의 뛰어난 연구는 지문의 성과를 그대로 옮긴 말이에요.', '첫 칸은 그 성과를 낳게 하는 쪽이어야 해요.']],
        ],
        [R, ['사 번은 둘째 칸에서 자리를 없애요.', '어휘 함정. 자리는 남아요.']],
      ],
      5: [
        [
          ['sentence:5', [en('greatly abbreviated symbols'), '줄어든다는 말이 보이니 공간도 줄어드는 것 같아요.']],
          ['reject:5', ['그런데 줄어드는 건 지식이에요. 그 결과 공간은 넉넉히 남아요.', '방향을 뒤집은 반대 진술이에요.', '뇌라는 칠판에 새 그림을 그릴 자리가 남는다고 끝나요.', '줄인다는 말이 들어갈 틈이 없어요.']],
        ],
        [R, ['오 번은 공간이 줄어든다고 해요.', '반대 진술. 압축 덕에 자리가 남아요.']],
      ],
    },
  }),

  // ── 41 X-TITLE ────────────────────────────────────────────────
  mk('2024#41', {
    note: {
      roles: ['option', 'turn', 'weigh', 'claim', 'past', 'past', 'now', 'now', 'now'],
      evidence: [3],
      support: [2, 8],
      frame: '말할까 말까 → 이득과 위험 → 사람마다 다르다',
      lureSpots: { 1: [2, 5], 3: [0], 4: [7], 5: [6] },
      lureHow: {
        1: '위험 한쪽만 키워 관계 전체를 문제로 규정했지만, 지금은 즐기는 과학자도 있다',
        3: '말하지 않는 방안은 곧바로 부정되고, 지문에 조심하라는 명령이 없다',
        4: '저울의 두 항은 말한다와 말하지 않는다인데, 진실과 관심으로 바꿨다',
        5: '지구 온난화는 말하는 이유로 한 번 나올 뿐, 책임 소재를 따지지 않는다',
      },
      pairs: {
        answer: [
          { from: 'highly individualized', to: '사람마다 고른다', k: '결론' },
          { from: 'continue to resist speaking', to: '말하지 않는 쪽도 있다', k: '양쪽' },
        ],
        lures: {
          1: [{ from: '이득과 위험 둘 다', to: '골치 아픈 관계', k: '범위', kind: '한쪽만 키움', keep: 'Media' }],
          3: [{ from: '사람마다 다르다', to: '조심하라', k: '태도', kind: '명령 들임', keep: 'Cautious' }],
          4: [{ from: '말한다 · 말하지 않는다', to: '진실 · 관심', k: '대립 항', kind: '항 바꿈', keep: 'Dilemma' }],
          5: [{ from: '말하는 이유', to: '책임 소재', k: '화제', kind: '글 밖 화제', keep: 'Climate' }],
        },
      },
    },
    cl: ['언론과 말할지 말지는 highly individualized 라 하니, 과학자마다 스스로 고르는 일이다', [3], ['highly individualized']],
    open: [
      ['여러분, 과학자가 기자와 이야기할지 말지를 다루는 글이에요.', '침묵하는 방안이 먼저 나오고, 곧 현실적이지 않다고 물려요.'],
      ['이득과 위험이 함께 나오면 필자가 어느 한쪽을 미는지, 아니면 사람마다 다르다고 닫는지 봐요.', '그리고 옛날과 지금의 차이가 그 결론을 어떻게 받치는지 따라가요.'],
    ],
    openPause: { prompt: '이득과 위험이 함께 나오는 글의 제목을 고를 때 먼저 볼 것은?', options: ['필자가 저울을 어떻게 닫는지', '가장 강한 경고 낱말'], accept: 0 },
    tr: [
      ['sentence:2', [en('in getting a message out'), '말하면 메시지를 알리는 이득이 있대요. 하지만 오해와 끝없는 논란의 위험도 있죠.']],
      ['sentence:3', [en('highly individualized'), '그래서 결정은 아주 개인적이래요. 필자가 한쪽을 밀지 않아요.']],
      ['sentence:8', [en('continue to resist speaking'), '지금도 즐기는 과학자가 있고, 계속 피하는 과학자도 있어요.', '양쪽이 다 남아요. 과학자 저마다의 선택, 이게 거듭 돌아오는 말이에요.']],
      ['answer', ['그래서 언론에 나설지 말지 과학자의 선택이라는 제목이에요.', TITLE_LINE]],
    ],
    trPause: { prompt: '결정이 사람마다 다르다고 닫는 문장을 짚어 보세요', accept: [3] },
    lures: {
      1: [
        [
          ['sentence:2', [en('entanglement in never-ending controversy'), '끝없는 논란이라니 관계가 골치 아파 보여요.']],
          ['sentence:5', [en('by their fellow scientists'), '그건 1970년대 이야기예요. 지금은 사정이 꽤 다르대요.', '위험 한쪽만 키워 관계 전체로 넓힌 범위 과대예요.']],
        ],
        [R, ['일 번은 관계 전체를 문제로 묶어요.', '범위 과대. 지금은 즐기는 사람도 있어요.']],
      ],
      3: [
        [
          ['sentence:0', [en('to say nothing'), '아무 말도 않는 방안이 나오니 조심하라는 조언처럼 보여요.']],
          ['reject:3', ['그런데 바로 다음 문장이 그 방안을 현실적이지 않다고 물려요.', '지문엔 명령이 한 번도 없어요. 일부만 키운 부분 사실이에요.', '침묵은 책임을 느끼는 과학자에게 맞지 않는 방안이래요.']],
        ],
        [R, ['삼 번은 조언하는 제목이에요.', '부분 사실. 글은 사람마다 다르다로 닫아요.']],
      ],
      4: [
        [
          ['sentence:7', [en('enjoy the media attention'), '관심을 즐긴다니 진실과 관심 사이의 갈등 같아요. // 그 두 항이 맞나요?']],
          ['reject:4', ['저울에 오른 건 말한다와 말하지 않는다예요. 진실을 한쪽 항으로 세운 문장이 없어요.', '그럴듯한 낱말로 항을 바꾼 어휘 함정이에요.', '대비 항목도 알리기와 오해받기예요.']],
        ],
        [R, ['사 번은 대립 항을 바꿔요.', '어휘 함정. 항은 말할지 말지예요.']],
      ],
      5: [
        [
          ['sentence:6', [en('the importance of global warming'), '기후 이야기가 나오니 책임을 묻는 글 같아요.']],
          ['reject:5', ['그런데 지구 온난화는 과학자가 말하는 이유로 한 번 나올 뿐이에요.', '책임 소재를 따지는 문장이 없어요. 글과 관계없는 무관이에요.', '기자들도 같은 마음이라고 덧붙일 뿐이죠.']],
        ],
        [R, ['오 번은 기후 문제 책임을 따져요.', '무관. 글은 말할지 말지를 다뤄요.']],
      ],
    },
  }),

  // ── 42 X-VOCAB ────────────────────────────────────────────────
  mk('2024#42', {
    noStamp: true,
    note: {
      typeScene: {
        kind: 'vocab',
        clues: ['thereby preserving more time', 'being misquoted'],
        need: '말하기를 피하는 과학자는 시간을 지키고, 잘못 인용될 위험도 피한다',
        word: 'running',
        says: '잘못 인용될 위험을 무릅쓴다',
        swap: 'avoiding',
      },
      roles: ['option', 'turn', 'weigh', 'claim', 'past', 'past', 'now', 'now', 'now'],
      evidence: [8],
      support: [2],
      frame: '피한다 → 그 덕에 얻는 것 두 가지',
      lureSpots: { 1: [2], 2: [4], 3: [5], 4: [7] },
      lureHow: {
        1: 'but 앞은 긍정 쪽이어야 위험과 대조가 서므로 advantages 가 맞다',
        2: '같은 문장 뒤가 접촉이 거의 기대되지 않았다고 결과를 밝혀 unusual 이 맞다',
        3: '접촉이 권장되지 않던 시절이라 자주 말한 소수가 비판받았다는 criticized 가 맞다',
        4: 'In addition 으로 이유를 더하고 public recognition 이 이득을 받아 enjoy 가 맞다',
      },
      pairs: {
        answer: [{ from: 'thereby preserving more time', to: 'running → avoiding', k: '피한 덕에 얻는 것' }],
        lures: {
          1: [{ from: 'but it runs the risk', to: 'advantages', k: '대조', kind: '그대로 맞음', keep: '이득' }],
          2: [{ from: 'few media contacts were expected', to: 'unusual', k: '결과', kind: '그대로 맞음', keep: '드묾' }],
          3: [{ from: 'expected or encouraged', to: 'criticized', k: '시절', kind: '그대로 맞음', keep: '비판' }],
          4: [{ from: 'the public recognition', to: 'enjoy', k: '이유 더함', kind: '그대로 맞음', keep: '즐김' }],
        },
      },
    },
    cl: ['기자를 피하는 과학자가 thereby preserving more time 하니, 덧붙는 것도 피해서 얻는 이득이다', [8], ['thereby preserving more time']],
    open: [
      ['여러분, 어휘 문제는 밑줄 낱말이 앞뒤 흐름과 같은 방향인지 봐요.', '과학자가 언론과 말할지 말지, 옛날과 지금을 견주는 글이에요.'],
      ['밑줄이 and 로 다른 말과 묶여 있으면, 둘이 같은 쪽인지부터 확인해요.', '밑줄을 거꾸로 뒤집어 넣고 문장이 서는지 따져 봐요.'],
    ],
    openPause: { prompt: '밑줄이 and 로 다른 말과 묶이면 먼저 볼 것은?', options: ['두 말이 같은 쪽을 향하는지', '밑줄 낱말이 몇 음절인지'], accept: 0 },
    tr: [
      ['sentence:2', [en('runs the risk of misinterpretations'), '말하면 잘못 해석될 위험이 있다고 앞에서 말했죠.']],
      ['sentence:8', [en('continue to resist speaking'), '어떤 과학자는 기자와 말하기를 계속 거부한대요.', '그 덕에 연구할 시간을 더 지켜요. 이건 얻는 쪽이죠.']],
      ['answer', ['and 로 묶인 다음 말도 얻는 쪽이어야 해요. 잘못 인용될 위험을 무릅쓴다면 방향이 거꾸로예요.', '피한다로 바꿔야 흐름이 살아요.', VOCAB_LINE]],
    ],
    trPause: { prompt: '말하기를 거부한 덕에 얻는 것이 나오는 문장을 짚어 보세요', accept: [8] },
    lures: {
      1: [
        [
          ['sentence:2', [en('favorable recognition'), '메시지를 알리고 호의적 인정을 받는 이득이래요.', '바로 뒤 but 이 위험을 이어요. 앞이 이득이라야 대조가 서죠. advantages 가 맞아요.']],
          ['reject:1', ['반대로 바꾸면 but 앞뒤가 둘 다 나쁜 말이 돼서 대조가 무너져요.']],
        ],
        [R, ['advantages 는 but 뒤 위험과 대조돼요.', '바르게 쓰였어요.']],
      ],
      2: [
        [
          ['sentence:4', [en('few media contacts were expected'), '언론 접촉이 거의 기대되지 않았대요.', '그 결과가 나오려면 언론이 관심 둘 결과가 드물었어야 해요. unusual 이 맞아요.']],
          ['reject:2', ['흔했다고 바꾸면 consequently 뒤의 결과와 끊겨요.', '지구 과학자의 결과가 언론 관심거리였던 적이 드물었다는 흐름이에요.', '그래서 기대도 권장도 없었죠.']],
        ],
        [R, ['unusual 은 뒤의 결과와 이어져요.', '그 시절엔 드물었어요.']],
      ],
      3: [
        [
          ['sentence:5', [en('spoke frequently with the media'), '1970년대에 언론과 자주 말한 소수 과학자 이야기예요.', '접촉이 권장되지 않던 때라 동료에게 비판받았다가 자연스러워요.']],
          ['reject:3', ['칭찬받았다고 바꾸면 앞 문장의 분위기와 부딪쳐요.', '다음 문장이 지금은 사정이 다르다고 넘어가는 것도 이 낱말을 받쳐요.']],
        ],
        [R, ['criticized 는 그 시절 분위기 그대로예요.', '지금과 대비되는 옛날이에요.']],
      ],
      4: [
        [
          ['sentence:7', [en('In addition'), '책임감에 더해 또 하나의 이유를 붙이는 문장이에요.', '뒤의 공적 인정이 앞의 호의적 인정과 이어지니 즐긴다가 맞아요. // 싫어한다면요?']],
          ['reject:4', ['그러면 말하는 이유가 아니라 피하는 이유가 돼서 In addition 과 어긋나요.', '공적 인정이 따라온다는 말도 즐길 거리예요.']],
        ],
        [R, ['enjoy 는 말하는 이유를 하나 더해요.', '앞의 인정과 같은 쪽이에요.']],
      ],
    },
  }),

  // ── 43 X-ORDER ────────────────────────────────────────────────
  mk('2024#43', {
    note: {
      roles: ['given', 'given', 'given', 'given', 'given', 'given', 'given', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'C', 'C', 'C', 'C', 'C', 'D', 'D', 'D', 'D', 'D'],
      evidence: [20],
      support: [19, 7],
      frame: '출발 → 침묵과 회상 → 한 시간 뒤 절벽 → 도착',
      lureSpots: { 1: [7, 12], 2: [19], 3: [19, 20], 4: [9, 15] },
      lureHow: {
        1: '도착해서 라이딩을 평가하는 단락을 출발보다 앞에 두었다',
        2: '한 시간째 달리는 장면을 자전거에 올라타기 전에 두었다',
        3: '하얀 절벽이 겹친다고 외친 장면 바로 뒤에 출발을 두었지만, 출발이 먼저다',
        4: '수영 이력이 나오기 전에 수영과 비교하는 대화를 두었다',
      },
      pairs: {
        answer: [
          { from: 'jumped on their bikes', to: '(A) → 출발 단락', k: '출발', link: 'cue' },
          { from: 'Clara’s past tragedy', to: '출발 단락 → 회상 단락', k: '회상', link: 'cue' },
          { from: 'When they reached their destination', to: '회상 단락 → 도착 단락', k: '도착', link: 'cue' },
        ],
        lures: {
          1: [{ from: '도착 · 평가', to: '맨 앞', k: '때', kind: '끝을 앞에', keep: 'destination' }],
          2: [{ from: 'One hour later', to: '출발 전', k: '때', kind: '시간 거꾸로', keep: '회상' }],
          3: [{ from: '절벽을 향해 출발', to: '절벽 외침 뒤', k: '장소', kind: '낱말 겹침', keep: 'white cliff' }],
          4: [{ from: '수영 이력', to: '비교 대화 먼저', k: '정보', kind: '먼저 꺼냄', keep: 'swimming' }],
        },
      },
    },
    cl: ['두 사람이 jumped on their bikes 하고 절벽 쪽으로 떠나는 단락이 준비를 마친 장면 바로 다음이다', [20], ['jumped on their bikes']],
    open: [
      ['여러분, 두 사람이 해안 도로에서 자전거를 타는 이야기예요.', '주어진 글은 해 뜬 직후 준비를 마치고, 이번 라이딩 기대를 나누는 장면이에요.'],
      ['이야기 단락은 사건이 일어난 차례로 서요.', '출발, 달리는 중, 도착처럼 때와 장소 표지를 찾아 이어요.'],
    ],
    openPause: { prompt: '이야기 단락의 차례를 정할 때 먼저 찾을 것은?', options: ['때와 장소를 알려 주는 표지', '대화가 가장 긴 단락'], accept: 0 },
    tr: [
      ['sentence:20', [en('jumped on their bikes'), '자전거에 올라 절벽 쪽으로 달리기 시작해요. 준비를 마친 바로 다음이죠.']],
      ['sentence:24', [en('Clara’s past tragedy'), '달리면서 Emma 가 친구의 지난 일을 떠올려요. 이게 다음 단락 회상으로 넘어가요.']],
      ['sentence:19', [en('One hour later'), '회상 끝에 한 시간 뒤라는 표지가 와요. 절벽이 보인다고 외치죠.']],
      ['sentence:7', [en('When they reached their destination'), '그다음에야 목적지에 닿아요. 도착 단락이 마지막이에요.', '출발, 회상, 도착. 차례가 다 맞아요.', XORDER_LINE]],
    ],
    trPause: { prompt: '준비를 마친 뒤 바로 출발하는 문장을 짚어 보세요', accept: [20] },
    lures: {
      1: [
        [
          ['sentence:7', [en('When they reached their destination'), '대화가 이어지니 준비 장면 다음에 바로 붙여 보고 싶죠.']],
          ['sentence:12', ['그런데 첫 라이딩이 성공이었다는 평가는 다 달린 뒤의 말이에요.', '끝 장면을 맨 앞에 둔 마무리 문장 위치 오판이에요.']],
        ],
        [R, ['일 번은 도착 단락을 출발보다 먼저 둬요.', '마무리 문장 위치 오판. 도착은 끝이에요.']],
      ],
      2: [
        [
          ['sentence:19', [en('riding ahead of Emma'), '회상 단락으로 시작하면 배경이 먼저라 자연스러워 보여요. // 정말 그래요?']],
          ['reject:2', ['아니에요. 그 단락 끝은 한 시간째 달리는 중이에요. 출발 전에 한 시간을 달린 셈이죠.', '때를 거꾸로 놓은 시간·인과 순서 역전이에요.']],
        ],
        [R, ['이 번은 한 시간째 장면을 출발 앞에 둬요.', '시간·인과 순서 역전. 출발이 먼저예요.']],
      ],
      3: [
        [
          ['sentence:19', [en('Look at the white cliff'), '절벽 외침 뒤에 절벽 쪽 출발이 오면 낱말이 이어져 보여요.']],
          ['sentence:20', ['그런데 출발 장면의 절벽은 아직 향해 갈 목적지예요.', '외침은 한 시간 뒤 일이에요. 같은 낱말에 끌린 어휘 반복 유인이에요.', '향해 가는 곳과 눈에 들어온 곳은 다른 장면이에요.']],
        ],
        [R, ['삼 번은 절벽이라는 낱말만 이어요.', '어휘 반복 유인. 출발이 외침보다 먼저예요.']],
      ],
      4: [
        [
          ['sentence:9', [en('Quite similar, actually'), '출발 단락 다음 도착 대화를 붙이면 빨라 보여요.', '자전거와 수영이 비슷하다는 대화가 바로 이어지죠.']],
          ['sentence:15', ['그런데 그 대화는 친구가 수영을 해 왔다는 걸 이미 아는 말이에요.', '그 이력은 회상 단락에서 처음 나와요. 첫 등장 위반이에요.', '모르는 이력을 두고 비교할 수는 없어요.']],
        ],
        [R, ['사 번은 수영 이력보다 비교 대화가 먼저예요.', '첫 등장 위반. 회상이 먼저 와요.']],
      ],
    },
  }),

  // ── 44 X-REFER ────────────────────────────────────────────────
  mk('2024#44', {
    top: {
      typeScene: {
        kind: 'refer',
        marks: [
          { n: '(a)', word: 'I', act: '파도를 보며 달리고 싶다', owner: 'Clara' },
          { n: '(b)', word: 'me', act: '삶이 무엇인지 보여 준다는 말의 화자', owner: 'Clara' },
          { n: '(c)', word: 'you', act: '다음 여름에 오자고 제안한 사람', owner: 'Emma', odd: true },
          { n: '(d)', word: 'her', act: '아픈 과거로 더 강해진 사람', owner: 'Clara' },
          { n: '(e)', word: 'she', act: '지난 비극을 이겨 낸 사람', owner: 'Clara' },
        ],
      },
    },
    note: {
      evidence: [14],
      accept_evidence: [12, 14],
      lureSpots: { 1: [3, 4, 6], 2: [8, 9, 11], 4: [15, 18], 5: [24] },
      lureHow: {
        1: '묻는 쪽 Emma 를 화자로 잡게 했지만, 고개를 끄덕이며 대답한 쪽은 Clara 다',
        2: '앞 문장 주어 Emma 를 이어 받게 했지만, 직전 화자는 Clara 이고 She added 는 같은 사람이다',
        4: '문장 주어 Emma 를 목적어로 착각하게 했지만, 아픈 과거를 가진 사람은 Clara 다',
        5: '절 바깥 주어 Emma 를 따르게 했지만, 이겨 낸 비극은 Clara 의 것이다',
      },
      pairs: {
        answer: [
          { from: 'Emma nodded in agreement and suggested', to: '제안한 사람 = Emma', k: '행동 주인' },
          { from: 'Clara replied with delight', to: '대답한 Clara 의 상대 = Emma', k: '화자' },
        ],
        lures: {
          1: [{ from: 'Clara’s face lit up', to: 'Emma', k: '화자', kind: '묻는 쪽으로 오인', keep: '나' }],
          2: [{ from: 'She added', to: 'Emma', k: '화자', kind: '교대 놓침', keep: '나' }],
          4: [{ from: 'the painful past', to: 'Emma', k: '행동 주인', kind: '주어로 오인', keep: '그녀' }],
          5: [{ from: 'Clara’s past tragedy', to: 'Emma', k: '행동 주인', kind: '바깥 주어 따름', keep: '그녀' }],
        },
      },
    },
    cl: ['Clara replied with delight 로 대답하는 쪽이 Clara 이니, 그 말 속 상대는 제안한 Emma 다', [14], ['Clara replied with delight']],
    open: [
      ['여러분, 두 친구가 해안 도로를 달리는 이야기에 대명사 다섯이 숨어 있어요.', '나, 너, 그녀가 섞여 있으니 그냥 가까운 이름에 붙이면 안 돼요.'],
      ['따옴표 안의 나와 너는 누가 말하는지부터 정해요.', '서술 속 그녀는 그 행동을 한 사람이 누구인지 따져요.'],
    ],
    openPause: { prompt: '따옴표 안 대명사가 누구인지 정하려면 먼저?', options: ['그 말을 하는 사람을 정한다', '가장 가까운 이름을 고른다'], accept: 0 },
    tr: [
      ['sentence:12', [en('Emma nodded in agreement'), '다음 여름에 또 오자고 제안하는 건 Emma 예요.']],
      ['sentence:14', [en('Clara replied with delight'), '대답하는 건 Clara 예요. 그러니 그 말 속 너는 상대, 제안한 Emma 죠.']],
      ['sentence:18', [en('her stronger in the end'), '다른 넷은 모두 Clara 예요. 파도를 기대하고, 삶을 말하고, 아픈 과거로 강해지고, 비극을 이겨 낸 사람이죠.', '하나만 Emma 예요.']],
      ['answer', ['너라는 말 하나만 행동의 주인이 달라요.', REFER_LINE]],
    ],
    trPause: { prompt: '그 말 속 너가 누구인지 정해 주는 문장을 짚어 보세요', accept: [14] },
    lures: {
      1: [
        [
          ['sentence:3', [en('turned to Clara with a question'), '앞 문장 주어가 Emma 라서 따옴표 속 나도 Emma 로 읽기 쉬워요.']],
          ['sentence:4', [en('Clara’s face lit up'), '그런데 물은 건 Emma, 웃으며 대답한 건 Clara 예요.', '대답 속 나는 Clara 예요. 직접인용 화자 오인이에요.']],
        ],
        [R, ['일 번의 나는 대답한 Clara 예요.', '직접인용 화자 오인. 묻는 쪽이 아니에요.']],
      ],
      2: [
        [
          ['sentence:8', [en('Emma approached Clara'), '대화를 시작한 Emma 가 계속 말하는 것처럼 보여요.']],
          ['sentence:11', [en('She added'), '그런데 바로 앞 화자는 웃으며 답한 Clara 고, She added 는 같은 사람이 말을 잇는 거예요.', '연속 대화 화자 교대 놓침이에요.', '살아 있는 느낌을 말한 사람이 이어서 삶의 도전을 말해요.']],
        ],
        [R, ['이 번의 나는 말을 이은 Clara 예요.', '연속 대화 화자 교대 놓침.']],
      ],
      4: [
        [
          ['sentence:18', [en('Emma saw how the painful past'), '문장 주어가 Emma 라서 그녀도 Emma 처럼 보여요. // 과연 그럴까요?']],
          ['sentence:15', ['아니에요. 아픈 과거를 가진 사람은 단락 첫머리의 Clara 예요.', '본 사람과 강해진 사람을 같게 본 주어=목적어 착시예요.', '더 성숙해진 사람도 같은 친구예요.']],
        ],
        [R, ['사 번의 그녀는 강해진 Clara 예요.', '주어=목적어 착시. 본 사람은 Emma 예요.']],
      ],
      5: [
        [
          ['sentence:24', [en('Watching Clara riding beside her'), '문장 바깥 주어가 Emma 라서 절 안의 그녀도 Emma 로 읽혀요.', '그런데 이겨 낸 건 Clara 의 지난 비극이에요. 이겨 낸 사람도 Clara 죠.', '절 바깥 주어를 따라간 종속절 주어 오인이에요.', '옆에서 달리는 친구를 보며 생각하는 장면이죠.']],
        ],
        [R, ['오 번의 그녀는 비극을 이겨 낸 Clara 예요.', '종속절 주어 오인.']],
      ],
    },
  }),

  // ── 45 X-FACT ─────────────────────────────────────────────────
  mk('2024#45', {
    noStamp: true,
    note: {
      typeScene: {
        kind: 'fact',
        rows: [
          { k: '때', choice: '①', text: '일출 직후 준비를 마쳤다' },
          { k: '행동', choice: '②', text: '자전거와 수영이 꽤 비슷하다고 답했다' },
          { k: '행동', choice: '③', text: '꿈을 포기해야 했다 — 땄다는 선지와 반대', off: true },
          { k: '장소', choice: '④', text: '하얀 절벽 쪽으로 달리기 시작했다' },
          { k: '대상', choice: '⑤', text: '친구의 침묵이 뜻하는 바를 알았다' },
        ],
        content: '선지 내용 — 이뤘다는데, 지문은 그 꿈을 포기해야 했다고 한다',
        pick: '적절하지 않은 것을 찾는다 → 이 선지가 답',
      },
      evidence: [15],
      frame: '행동 성분 하나가 뒤집힌 진술',
      cue: 'had to give up her dream 은 꿈을 이루지 못했다는 말이다',
      lureSpots: { 1: [2], 2: [9], 4: [20], 5: [23] },
      lureHow: {
        1: 'Just after sunrise 가 일출 직후로, finished their preparations 가 준비를 마쳤다로 그대로 옮겨져 맞다',
        2: 'Quite similar 가 꽤 비슷하다로 옮겨져 맞다',
        4: 'pedal toward the white cliff 가 하얀 절벽 쪽으로 갔다로 옮겨져 맞다',
        5: 'understood the meaning of her silence 가 침묵의 의미를 이해했다로 옮겨져 맞다',
      },
      pairs: {
        answer: [{ from: 'had to give up her dream', to: '땄다', k: '행동' }],
        lures: {
          1: [{ from: 'Just after sunrise', to: '일출 직후', k: '때', kind: '그대로 맞음', keep: '준비' }],
          2: [{ from: 'Quite similar, actually', to: '꽤 비슷하다', k: '행동', kind: '그대로 맞음', keep: '수영' }],
          4: [{ from: 'toward the white cliff', to: '하얀 절벽 쪽', k: '장소', kind: '그대로 맞음', keep: '자전거' }],
          5: [{ from: 'understood the meaning', to: '의미를 이해했다', k: '대상', kind: '그대로 맞음', keep: '침묵' }],
        },
      },
    },
    cl: ['어깨 부상 때문에 had to give up her dream 이라 하니, 그 꿈은 이뤄지지 않았다', [15], ['had to give up her dream']],
    open: [
      ['여러분, 일치 문제는 선지 하나에 성분 하나만 바뀌어 있어요.', '두 친구의 자전거 여행과 한 사람의 지난 이야기가 섞인 글이에요.'],
      ['선지를 하나씩 그 말이 나온 문장에 대 봐요.', '때, 장소, 대상, 그리고 행동이 이뤄졌는지 못 이뤄졌는지까지 맞대요.'],
    ],
    openPause: { prompt: '선지를 문장에 댈 때 마지막까지 확인할 것은?', options: ['그 행동이 이뤄졌는지 아닌지', '선지 문장의 길이'], accept: 0 },
    tr: [
      ['sentence:15', [en('used to be a talented swimmer'), '재능 있는 선수였대요. 과거 습관을 말하는 used to 예요.']],
      ['sentence:15', [en('had to give up her dream'), '그런데 어깨 부상 때문에 꿈을 포기해야 했대요.', '포기했다는 건 이루지 못했다는 거예요.']],
      ['sentence:17', [en('a new passion for bike riding'), '대신 자전거라는 새 열정을 찾았죠. 이뤘다는 선지는 행동이 뒤집혔어요.']],
      ['answer', ['그래서 이 선지가 글과 맞지 않아요.', FACT_LINE]],
    ],
    trPause: { prompt: '꿈을 포기해야 했다는 문장을 짚어 보세요', accept: [15] },
    lures: {
      1: [
        [
          ['sentence:2', [en('Just after sunrise'), '해 뜬 직후래요. 때가 같아요.', '준비를 마쳤다는 행동도 그대로예요. 일치해요.']],
          ['reject:1', ['때와 행동이 둘 다 맞으니 지워요.', '해안 도로를 따라 달릴 준비였다는 것도 글 그대로예요.']],
        ],
        [R, ['일 번은 일출 직후 준비 그대로예요.', '맞는 진술이에요.']],
      ],
      2: [
        [
          ['sentence:9', [en('Quite similar, actually'), '수영과 다르지 않냐는 물음에 꽤 비슷하다고 답해요.', '말한 사람도 내용도 같아요. // 다르다고 했나요? 아니요.']],
          ['reject:2', ['선지와 그대로 맞으니 지워요.', '수영처럼 살아 있는 느낌을 준다고도 덧붙이죠.', '웃으며 대답했다는 것까지 글과 같아요.']],
        ],
        [R, ['이 번은 꽤 비슷하다는 답 그대로예요.', '맞는 진술이에요.']],
      ],
      4: [
        [
          ['sentence:20', [en('toward the white cliff'), '하얀 절벽 쪽으로 페달을 밟기 시작했대요.', '장소도 행동도 같아요.']],
          ['reject:4', ['선지와 맞아요. 지워요.', '절벽은 해안 도로가 끝나는 곳이래요.', '자전거에 올라 그쪽으로 달려가는 장면이 선지와 같아요.', '넓고 푸른 바다를 즐기며 속도를 올렸다는 말도 이어져요.']],
        ],
        [R, ['사 번은 절벽 쪽으로 간 장면 그대로예요.', '맞는 진술이에요.']],
      ],
      5: [
        [
          ['sentence:23', [en('understood the meaning of her silence'), '친구의 침묵이 뜻하는 바를 알았대요.', '침묵의 주인은 바로 앞 문장의 친구예요. 선지와 같아요.']],
          ['reject:5', ['맞는 진술이니 지워요.', '생각에 잠긴 침묵을 Emma 가 헤아렸다는 흐름이에요.', '감탄에 답이 없던 친구의 속을 읽은 거죠.']],
        ],
        [R, ['오 번은 침묵의 의미를 이해한 장면 그대로예요.', '맞는 진술이에요.']],
      ],
    },
  }),
]
