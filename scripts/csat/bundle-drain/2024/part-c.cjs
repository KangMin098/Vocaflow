// scripts/csat/bundle-drain/2024/part-c.cjs — 2024 수능 31~37 item-v1 작성본
const { en, mk } = require('./lib.cjs')
const R = null
const BLANK_LINE = '빈칸은 지문에 이미 있는 말을 다시 말한 자리. 넣어 읽어 그 말과 같은 뜻인지 본다.'
const ORDER_LINE = '각 단락은 앞에 올 말을 요구한다. 앞 단락 끝이 남긴 말을 받는 단락을 잇는다.'

module.exports = [
  // ── 31 R-BLANK ────────────────────────────────────────────────
  mk('2024#31', {
    note: {
      gate: {
        stack: '문장이 말하는 것 ≠ 뜻하는 것 — 적힌 낱말을 알아보는 것만으론 뜻에 닿지 않는다',
        frame: 'not simply',
        flips: true,
        note: '부정 틀 — 빈칸은 읽기가 「그것만은 아닌」 좁은 쪽, 곧 낱말 수준',
        answer: { piece: '낱말 알아보기', through: '읽기는 단순히 낱말을 알아보는 일이 아니다', agree: true },
        lures: {
          1: { piece: '지식 습득', through: '읽기는 단순히 지식을 얻는 일이 아니다', agree: false },
          3: { piece: '상상 놀이', through: '읽기는 단순히 상상 놀이가 아니다', agree: false },
          4: { piece: '주관적 해석', through: '읽기는 단순히 해석이 아니다', agree: false, vocab: true },
          5: { piece: '이미지 대응', through: '읽기는 단순히 그림을 짝짓는 일이 아니다', agree: false },
        },
      },
      roles: ['background', 'support', 'support', 'support', 'support', 'blank', 'claim'],
      evidence: [6],
      support: [3],
      lureSpots: { 1: [0], 3: [4], 4: [3], 5: [1] },
      lureHow: {
        1: '읽기는 지식을 얻는 일이라는 통념을 넣었지만, 지식이라는 축은 지문에 없다',
        3: '그림책과 아이에서 상상 놀이를 떠올렸지만, 그림책은 글과 그림의 보완을 보여 준다',
        4: '바로 앞 문장의 해석을 부정 자리에 넣어, 읽기가 해석이라는 필자 말과 거꾸로 만들었다',
        5: '읽는 대상이 넓어졌다는 목록을 읽기의 정의로 옮겼다',
      },
      pairs: {
        answer: [
          { from: 'what a sentence ‘says’', to: 'word recognition', k: '근거' },
          { from: 'is often not what it means', to: 'not simply', k: '빈칸 틀' },
        ],
        lures: {
          1: [{ from: '표현 형식과 뜻', to: 'knowledge acquisition', k: '축', kind: '지문에 없는 축', keep: 'Reading' }],
          3: [{ from: '글과 그림의 보완', to: 'imaginative play', k: '연상', kind: '바깥 연상', keep: 'picture book' }],
          4: [{ from: '읽기 = 더 복잡한 해석', to: 'subjective interpretation', k: '극성', kind: '부정 자리에 긍정어', keep: 'interpretation' }],
          5: [{ from: '읽는 대상의 목록', to: 'image mapping', k: '범위', kind: '근거를 정의로', keep: 'pictures · maps' }],
        },
      },
    },
    cl: ['적힌 말이 is often not what it means 라 하니, 읽기는 낱말을 알아보는 걸로 끝나지 않는다', [6], ['is often not what it means']],
    open: [
      ['여러분, 빈칸 문장에 not simply 가 들어 있어요. 이게 이 문항의 핵심 틀이에요.', '글은 아이들이 읽는 법을 배우는 방식이 넓어졌다는 이야기예요.', '그림, 지도, 화면까지 다 읽는 대상이 됐대요.'],
      ['not simply 뒤에는 읽기가 「그것만은 아니다」라는 좁은 쪽이 들어가요.', '그 좁은 쪽이 뭔지, 빈칸 바로 다음 문장이 알려 줘요.'],
    ],
    openPause: { prompt: 'not simply 뒤 빈칸에는 어떤 쪽이 들어갈까요?', options: ['읽기가 그것만은 아닌 좁은 쪽', '읽기의 새로 넓어진 정의'], accept: 0 },
    tr: [
      ['sentence:3', [en('a more complicated kind of interpretation'), '읽기가 더 복잡한 해석이 됐대요.', '예전엔 인쇄된 글자에만 눈이 갔고, 그림은 곁들이는 정도였는데 말이죠.']],
      ['sentence:6', [en('is often not what it means'), '쉬운 글에서도 문장이 말하는 것과 뜻하는 것이 다르대요.', '말하는 것, 곧 적힌 낱말을 그대로 알아보는 것만으론 뜻에 못 간다는 거예요.']],
      ['answer', ['그러니 읽기는 단순히 낱말을 알아보는 일이 아니다. 넣어 읽으면 앞뒤가 다 맞아요.', 'not simply 가 있으니 빈칸에는 필자가 부족하다고 보는 쪽이 와야 해요.', BLANK_LINE]],
    ],
    trPause: { prompt: '빈칸 바로 뒤에서 말과 뜻을 가르는 문장을 짚어 보세요', accept: [6] },
    lures: {
      1: [
        [
          ['sentence:0', [en('how children learn to read'), '「읽기는 지식을 얻는 거잖아.」 일 번은 이 통념으로 들어와요.', '넣어 보면 읽기는 단순히 지식 습득이 아니다, 매끄럽게 들리죠.']],
          ['reject:1', ['그런데 지식이라는 말이 지문 어디에도 없어요. 글의 축은 표현 형식과 뜻이에요.', '그림, 지도, 화면 이야기가 이어지는데 무엇을 배우느냐는 한 번도 안 나와요.', '글과 닿는 데가 없는 무관 함정이에요.']],
        ],
        [R, ['일 번의 지식 습득은 지문에 없는 축이에요.', '무관. 글은 형식과 뜻을 다뤄요.']],
      ],
      3: [
        [
          ['sentence:4', [en('learn from a picture book'), '그림책과 아이가 나오니 상상 놀이가 어울려 보이죠.', '그런데 그림책은 글과 그림이 서로 보완한다는 걸 배우는 데 쓰였어요.']],
          ['reject:3', ['놀이나 상상은 지문에 없고, 아이와 그림책에서 떠올린 생각일 뿐이에요.', '빈칸 다음 문장은 말과 뜻의 차이를 말하지, 놀이를 말하지 않아요.', '바깥 연상을 들여온 지문 밖 상식 함정이에요.']],
        ],
        [R, ['삼 번은 그림책에서 상상 놀이를 연상해 들여왔어요.', '지문 밖 상식. 그림책은 글과 그림의 보완을 보여 줘요.']],
      ],
      4: [
        [
          ['sentence:3', [en('kind of interpretation'), '바로 앞에 해석이라는 말이 있어요. 그래서 사 번이 제일 그럴듯해요.', '그런데 빈칸은 not simply, 부정 자리예요.']],
          ['reject:4', ['읽기는 단순한 해석이 아니다? 필자는 읽기가 더 복잡한 해석이라고 했잖아요.', '넣고 문장 전체가 참인지 따지면 앞 문장과 부딪쳐요.', '지문 낱말을 부정 자리에 넣어 뜻을 거꾸로 만든 어휘 함정이에요.']],
        ],
        [R, ['사 번은 지문의 해석을 부정 자리에 넣어 거꾸로 만들었어요.', '어휘 함정. 필자에게 읽기는 해석이에요.']],
      ],
      5: [
        [
          ['sentence:1', [en('are all regarded as text'), '그림, 지도, 사진이 다 글로 여겨진다는 건 사실이에요.', '그래서 이미지 대응이 읽기의 정의처럼 보여요.']],
          ['reject:5', ['그 목록은 읽는 대상이 넓어졌다는 근거일 뿐, 빈칸이 부정하는 좁은 읽기가 아니에요.', '빈칸 다음 문장은 그림이 아니라 문장의 말과 뜻을 갈라요.', '맞는 조각 하나로 빈칸을 채우려는 부분 사실 함정이에요.']],
        ],
        [R, ['오 번은 대상 목록이라는 맞는 조각을 읽기의 정의로 옮겼어요.', '부분 사실. 부정되는 건 낱말 알아보기예요.']],
      ],
    },
  }),

  // ── 32 R-BLANK ────────────────────────────────────────────────
  mk('2024#32', {
    note: {
      gate: {
        stack: '익숙한 악보 → 관객이 편한 자리에 놓이고 → 낯선 세계로 이끌린다',
        frame: 'it in fact',
        flips: false,
        note: '양보(While … may interfere) 뒤 in fact — 해칠 수 있다의 반대, 이로운 쪽이고 받는 쪽은 관객',
        answer: { piece: '관객의 진입을 돕는다', through: '익숙한 악보는 실제로 관객이 영화에 들어가게 돕는다', agree: true },
        lures: {
          1: { piece: '익숙함에서 풀어 줌', through: '익숙한 악보는 줄거리를 익숙함에서 풀어 준다', agree: false },
          3: { piece: '이국적 음악', through: '익숙한 악보는 이국적인 음악 경험을 더한다', agree: false, vocab: true },
          4: { piece: '주제로 이끎', through: '익숙한 악보는 관객을 영화 주제로 이끈다', agree: false },
          5: { piece: '깊은 생각', through: '익숙한 악보는 관객이 더 깊이 생각하게 한다', agree: false },
        },
      },
      roles: ['background', 'background', 'problem', 'blank', 'support', 'support'],
      evidence: [5],
      support: [4],
      lureSpots: { 1: [4], 3: [1], 4: [4], 5: [5] },
      lureHow: {
        1: '익숙한 맥락 안에 놓는다는 효과를 익숙함에서 벗어나게 한다로 뒤집었다',
        3: '세계가 낯설다는 말을 음악이 이국적이라는 말로 옮겼지만, 작곡가는 익숙한 구조를 쓴다',
        4: '맥락을 준다는 맞는 기능에 지문에 없는 주제를 목적지로 붙였다',
        5: '예술 글의 흔한 결말을 넣었지만, 관객의 상태는 생각의 심화가 아니라 편안함이다',
      },
      pairs: {
        answer: [
          { from: 'allows the viewer to be placed', to: 'viewer access', k: '근거' },
          { from: 'lead the viewer to', to: 'aids in … to the film', k: '효과' },
        ],
        lures: {
          1: [{ from: 'within a recognizable context', to: 'frees the plot of its familiarity', k: '방향', kind: '효과 뒤집힘', keep: 'familiarity' }],
          3: [{ from: 'familiar structures and cadences', to: 'exotic musical experience', k: '대상', kind: '낯섦을 옮김', keep: 'unknown' }],
          4: [{ from: 'a comfortable space', to: 'the film’s theme', k: '목적지', kind: '지문에 없는 목적지', keep: 'orients' }],
          5: [{ from: 'comfortable space', to: 'think more deeply', k: '상태', kind: '흔한 결말', keep: 'viewers' }],
        },
      },
    },
    cl: ['익숙함이 allows the viewer to be placed 편한 자리에 두고 낯선 세계로 이끄니, 빈칸은 관객이 들어가는 통로다', [5], ['allows the viewer to be placed']],
    open: [
      ['여러분, 미래 세계를 그리는 영화의 음악 이야기예요.', '작곡가는 낯선 세계를 새롭게 그릴 자유가 있는데, 오히려 익숙한 구조를 쓴대요.', '빈칸 문장은 While 로 양보하고 in fact 로 뒤집어요.'],
      ['양보 쪽은 창의성을 해칠 수도 있다는 걱정이에요.', '그 반대쪽 효과가 누구에게 돌아가는지, 빈칸 뒤 두 문장에서 찾아요.'],
    ],
    openPause: { prompt: 'While … in fact 틀에서 빈칸은 어느 쪽일까요?', options: ['양보한 걱정과 반대인 이로운 쪽', '양보한 걱정을 되풀이하는 쪽'], accept: 0 },
    tr: [
      ['sentence:2', [en('familiar structures and cadences'), '작곡가들이 새 세계에 맞는 독특한 곡 대신, 익숙한 구조와 마침꼴을 쓴대요.']],
      ['sentence:3', ['이게 창의성과 시공간 감각을 해칠 수도 있지만, 실제로는, 하고 뒤집어요.', '그러니 빈칸은 이로운 쪽이에요. 누구에게 이로운지만 남았어요.']],
      ['sentence:5', [en('Such familiarity allows the viewer'), '익숙함이 관객을 편안한 자리에 놓는대요.', '그다음 영화가 관객을 낯설지만 받아들일 만한 세계로 이끌어요.']],
      ['answer', ['관객이 영화 안으로 들어가도록 돕는다, 효과를 받는 쪽도 관객이에요.', BLANK_LINE]],
    ],
    trPause: { prompt: '익숙함이 관객을 어디에 놓는지 말하는 문장을 짚어 보세요', accept: [5] },
    lures: {
      1: [
        [
          ['sentence:4', [en('within a recognizable context'), '「익숙함에서 줄거리를 풀어 준다.」 일 번은 독특함을 피한 데 대한 반작용처럼 들려요.', '그런데 바로 이 문장이 미래 세계를 익숙한 맥락 안에 놓는다고 해요.']],
          ['reject:1', ['익숙함을 없애는 게 아니라 익숙함 안에 넣는 게 효과예요.', '효과를 거꾸로 적은 반대 진술 함정이에요.']],
        ],
        [R, ['일 번은 익숙한 맥락에 놓는 효과를 익숙함에서 벗어난다로 뒤집었어요.', '반대 진술. 익숙함 안에 넣어요.']],
      ],
      3: [
        [
          ['sentence:1', [en('unknown and new to the viewer'), '낯설고 새로운 세계라는 말이 강하게 남아서, 삼 번의 이국적 음악이 끌려요.', '먼 은하 이야기까지 나오니 더 그래요.']],
          ['reject:3', ['그런데 작곡가가 내놓는 건 오히려 익숙한 구조예요.', '세계의 낯섦을 음악의 낯섦으로 옮겨 놓은 어휘 함정이에요.']],
        ],
        [R, ['삼 번은 세계가 낯설다는 말을 음악이 이국적이라는 말로 바꿨어요.', '어휘 함정. 음악은 익숙해요.']],
      ],
      4: [
        [
          ['sentence:4', [en('can be placed within'), '익숙한 악보가 맥락을 준다는 건 지문에 있어요. 그래서 사 번이 가장 위험해요.', '그런데 주제라는 말은 어디에도 없어요.']],
          ['reject:4', ['놓이는 곳은 주제가 아니라 관객의 편안한 자리예요.', '맞는 기능에 지문에 없는 목적지를 붙인 부분 사실 함정이에요.']],
        ],
        [R, ['사 번은 맥락을 준다는 맞는 말에 주제를 덧붙였어요.', '부분 사실. 이끄는 대상은 관객이에요.']],
      ],
      5: [
        [
          ['sentence:5', [en('lead the viewer to'), '「예술이면 더 깊이 생각하게 하지.」 오 번은 흔한 결말이에요.', '그런데 이 글에서 관객의 상태는 생각이 깊어지는 게 아니라 편안함이에요.']],
          ['reject:5', ['이끈다는 동사도 생각을 요구하는 말이 아니에요.', '사고의 심화는 지문에 없으니 글과 닿지 않는 무관 함정이에요.']],
        ],
        [R, ['오 번의 깊은 생각은 지문이 다루지 않아요.', '무관. 관객은 편안한 자리에 놓여요.']],
      ],
    },
  }),

  // ── 33 R-BLANK ────────────────────────────────────────────────
  mk('2024#33', {
    note: {
      gate: {
        stack: '맥락이 없으면 감정이 정해지지 않는다',
        frame: 'What is striking about them is that',
        flips: false,
        note: 'What is striking = What is missing — 같은 구문이 동격으로 이어져, 놀라운 점은 곧 맥락의 부재',
        answer: { piece: '서로 바꿔도 잃을 게 없다', through: '그림들은 서로 바꿔 놓아도 잃을 게 없다는 점이 놀랍다', agree: true },
        lures: {
          1: { piece: '의도한 감정과 일치', through: '그림들이 의도한 감정과 늘 맞아떨어진다는 점이 놀랍다', agree: false },
          2: { piece: '사진 같은 정밀함', through: '그림들이 사진처럼 정밀하다는 점이 놀랍다', agree: false },
          3: { piece: '사회적 이야기', through: '그림마다 사회적 이야기를 분명히 보인다는 점이 놀랍다', agree: false, vocab: true },
          4: { piece: '고유한 특징', through: '그림마다 고유한 특징을 나타낸다는 점이 놀랍다', agree: false },
        },
      },
      roles: ['background', 'support', 'example', 'blank', 'claim', 'support', 'conclusion'],
      evidence: [4],
      support: [1, 5],
      lureSpots: { 1: [1], 2: [0], 3: [6], 4: [2] },
      lureHow: {
        1: '늘 엇갈렸다는 실험 결과를 늘 맞아떨어졌다로 뒤집었다',
        2: '사진과 화가가 함께 나온 데서 정밀함이라는 미술 감상을 들였다',
        3: '그림에 없다고 지적되는 사회적 정황을 그림마다 분명히 보였다고 바꿨다',
        4: '여러 감정을 그렸다는 사실을 보는 사람이 구별한다는 말로 넓혔다',
      },
      pairs: {
        answer: [
          { from: 'What is missing in all this', to: 'What is striking', k: '빈칸 틀' },
          { from: 'make the emotion determinate', to: 'substituted … without loss', k: '근거' },
        ],
        lures: {
          1: [{ from: 'invariably very mixed', to: 'matched consistently', k: '결과', kind: '결과 뒤집힘', keep: 'emotions' }],
          2: [{ from: '정밀도 평가 없음', to: 'photographic precision', k: '축', kind: '바깥 감상', keep: 'photograph' }],
          3: [{ from: 'social circumstances 가 없다', to: 'social narrative 를 보였다', k: '극성', kind: '없음을 있음으로', keep: 'social' }],
          4: [{ from: '그렸다', to: '구별된다', k: '범위', kind: '사실에서 건너뜀', keep: 'various emotions' }],
        },
      },
    },
    cl: ['그림에 make the emotion determinate 할 맥락이 없으니, 어느 얼굴을 어느 감정 자리에 둬도 마찬가지다', [4], ['make the emotion determinate']],
    open: [
      ['여러분, 얼굴 그림만 보고 감정을 맞힐 수 있을까요?', '사진 실험 이야기가 먼저 나오고, 17세기 화가가 감정별 얼굴을 그린 이야기가 이어져요.', '빈칸은 그 그림들에서 놀라운 점이에요.'],
      ['빈칸 다음 문장도 What is 로 시작해요. 두 문장이 같은 모양이죠.', '놀라운 점과 빠진 점을 나란히 놓고 읽어요.'],
    ],
    openPause: { prompt: '빈칸 문장과 같은 모양으로 시작하는 문장은 무엇을 해 줄까요?', options: ['빈칸의 뜻을 다른 말로 받아 준다', '새 화제를 연다'], accept: 0 },
    tr: [
      ['sentence:1', [en('invariably very mixed'), '사진 실험 결과는 늘 엇갈렸대요. 얼굴만으론 감정이 갈리지 않는다는 거죠.']],
      ['sentence:4', [en('What is missing in all this'), '빠진 건 감정을 정해 줄 배경과 맥락이래요.', '누구인지, 무슨 관계인지, 무엇이 걸렸는지 알아야 한대요.']],
      ['answer', ['맥락이 없으면 이 얼굴이 기쁨인지 슬픔인지 정해지지 않아요.', '그러니 그림끼리 서로 바꿔 놓아도 잃을 게 없다는 게 놀라운 점이에요.', '실험의 엇갈린 결과도 같은 결론을 미리 보여 줬어요.', BLANK_LINE]],
    ],
    trPause: { prompt: '그림에 빠진 것을 밝히는 문장을 짚어 보세요', accept: [4] },
    lures: {
      1: [
        [
          ['sentence:1', [en('The results are invariably very mixed'), '「의도한 감정과 늘 맞아떨어졌다.」 일 번은 실험 요약처럼 보여요.', '그런데 결과는 늘 엇갈렸다고 했어요.']],
          ['reject:1', ['맞아떨어지면 맥락이 빠졌다는 다음 문장과도 부딪쳐요.', '엇갈림을 일치로 바꾼 반대 진술 함정이에요.']],
        ],
        [R, ['일 번은 늘 엇갈린 결과를 늘 맞아떨어졌다로 뒤집었어요.', '반대 진술. 결과는 섞였어요.']],
      ],
      2: [
        [
          ['sentence:0', [en('photographs of people’s faces'), '사진과 화가가 함께 나오니, 이 번의 사진처럼 정밀했다는 감상이 떠올라요.', '그림을 칭찬하는 말이라 놀라운 점으로도 들리죠.']],
          ['reject:2', ['필자는 그림 솜씨를 한 번도 평가하지 않아요. 빠진 건 정밀함이 아니라 맥락이에요.', '미술 감상을 끌어온 지문 밖 상식 함정이에요.']],
        ],
        [R, ['이 번의 사진 같은 정밀함은 지문이 평가하지 않아요.', '지문 밖 상식. 빠진 건 맥락이에요.']],
      ],
      3: [
        [
          ['sentence:6', [en('the social and human circumstances'), 'social 이 삼 번에 그대로 들어가서 지문 말처럼 보여요.', '그런데 이 사회적 정황은 그림에 없다고 지적되는 거예요.']],
          ['reject:3', ['없는 것을 그림마다 분명히 보였다고 했으니 뜻이 뒤집혔어요.', '같은 낱말로 다른 말을 만든 어휘 함정이에요.']],
        ],
        [R, ['삼 번은 그림에 없는 사회적 정황을 있다고 썼어요.', '어휘 함정. social 이 같아도 뜻은 거꾸로예요.']],
      ],
      4: [
        [
          ['sentence:2', [en('illustrating the various emotions'), '여러 감정을 그렸다는 건 맞아요. 그래서 사 번의 고유한 특징이 참처럼 느껴져요.']],
          ['reject:4', ['그렸다는 것과 보는 사람이 구별한다는 건 달라요. 구별엔 맥락이 필요하다고 했죠.', '그린 사실에서 구별까지 건너뛴 부분 사실 함정이에요.']],
        ],
        [R, ['사 번은 그렸다는 사실을 구별된다는 말로 넓혔어요.', '부분 사실. 구별에는 맥락이 필요해요.']],
      ],
    },
  }),

  // ── 34 R-BLANK ────────────────────────────────────────────────
  mk('2024#34', {
    note: {
      gate: {
        stack: '거리 견해의 뿌리 = 통근 · 주차 · 안전 · 가게 — 한 사람이 다니는 방식',
        frame: 'how she views the street',
        flips: false,
        note: '빈칸 근처엔 축이 없다 — 끝 문장의 목록이 확정 근거',
        answer: { piece: '다니는 방식을 따른다', through: '거리를 보는 눈은 그 사람이 다니는 방식을 바짝 따라간다', agree: true },
        lures: {
          1: { piece: '남의 시선', through: '거리를 보는 눈은 남들이 보는 방식에 기댄다', agree: false },
          2: { piece: '정책마다 갱신', through: '거리를 보는 눈은 새 교통 정책마다 바뀐다', agree: false },
          3: { piece: '거리와 무관', through: '거리를 보는 눈은 다니는 거리와 따로 생긴다', agree: false },
          5: { piece: '도시 운영', through: '거리를 보는 눈은 도시가 돌아가는 방식과 묶인다', agree: false },
        },
      },
      roles: ['support', 'blank', 'support', 'example', 'claim', 'example', 'claim', 'evidence'],
      evidence: [7],
      support: [0],
      lureSpots: { 1: [3], 2: [3], 3: [0], 5: [4] },
      lureHow: {
        1: '주민 회의 장면에서 남의 시선을 떠올렸지만, 사람들은 서로 말이 엇갈린다',
        2: '개인 사정이 정책 토론을 흔든다는 방향을 정책이 견해를 바꾼다로 돌렸다',
        3: '자기가 다니는 방식에서 나온 전문가 의식을 거리와 떨어져 있다로 뒤집었다',
        5: '한 사람 크기의 사정을 도시 운영 전체로 키웠다',
      },
      pairs: {
        answer: [
          { from: 'commute, ability to park', to: 'how she gets around', k: '근거' },
          { from: 'rooted in emotional assumptions', to: 'tracks pretty closely with', k: '관계' },
        ],
        lures: {
          1: [{ from: 'arguing past one another', to: 'how others see', k: '주체', kind: '바깥 연상', keep: 'streets' }],
          2: [{ from: '개인 사정 → 정책 토론', to: 'policy → 견해', k: '인과', kind: '화살표 뒤집힘', keep: 'transit' }],
          3: [{ from: 'drives, walks, or swipes', to: 'arises independently', k: '관계', kind: '관계 뒤집힘', keep: 'streets' }],
          5: [{ from: '한 사람의 통근 · 주차', to: 'how her city operates', k: '범위', kind: '범위 키움', keep: 'city' }],
        },
      },
    },
    cl: ['거리 논쟁이 commute, ability to park 같은 한 사람의 이동 사정에 뿌리를 두니, 견해는 다니는 방식을 따른다', [7], ['commute, ability to park']],
    open: [
      ['여러분, 도시 사람은 집 문을 나서는 순간 다들 교통 전문가래요.', '운전하는 사람, 걷는 사람, 교통카드 찍는 사람 다요.', '빈칸은 그 사람이 거리를 보는 방식이 무엇과 이어지느냐예요.'],
      ['빈칸 근처엔 답이 없어요. 글 끝까지 가서 견해가 어디에 뿌리내리는지 찾아요.', '그 뿌리를 다시 빈칸에 넣어 첫 문장과 이어지는지 봐요.'],
    ],
    openPause: { prompt: '빈칸 근처에 단서가 없으면 어디로 갈까요?', options: ['견해의 뿌리를 말하는 글 끝 문장', '빈칸 바로 앞 낱말'], accept: 0 },
    tr: [
      ['sentence:0', [en('drives, walks, or swipes'), '전문가를 자처하는 근거가 다 이동 방식이에요. 차, 걸음, 교통카드.']],
      ['sentence:7', [en('rooted in emotional assumptions'), '거리 논쟁은 감정적인 짐작에 뿌리를 둔대요.', '무슨 짐작이냐면, 바뀌면 내 통근은? 내 주차는? 내 안전은? 내 가게는?']],
      ['answer', ['전부 한 사람이 어떻게 다니느냐에 붙어 있어요.', '그러니 거리를 보는 눈은 그 사람이 다니는 방식을 바짝 따라간다.', '넣어 읽으면 첫 문장의 차, 걸음, 교통카드와도 그대로 이어져요.', BLANK_LINE]],
    ],
    trPause: { prompt: '거리 논쟁이 무엇에 뿌리를 두는지 말하는 문장을 짚어 보세요', accept: [7] },
    lures: {
      1: [
        [
          ['sentence:3', [en('often-contentious discussions'), '주민 회의에서 다투는 장면이 있어서, 일 번의 남들 눈에 좌우된다가 어울려 보여요.']],
          ['reject:1', ['그런데 그 사람들은 서로 말이 엇갈린대요. 남의 생각을 따르지 않는다는 거죠.', '회의 장면에서 떠올린 생각을 끌어온 지문 밖 상식 함정이에요.']],
        ],
        [R, ['일 번은 회의 장면에서 남의 시선을 연상해 들여왔어요.', '지문 밖 상식. 사람들은 서로 엇갈려요.']],
      ],
      2: [
        [
          ['sentence:3', [en('transportation proposals'), '교통 정책안이 나오니 「정책이 바뀔 때마다 견해도 바뀐다」가 그럴듯해요.']],
          ['reject:2', ['그런데 글의 방향은 반대예요. 개인의 통근, 주차 사정이 정책 토론을 흔들어요.', '주차 자리 몇 개 때문에 큰 사업이 멈춘다는 예도 그 방향이에요.', '정책이 견해를 만든다고 화살표를 돌린 인과 역전 함정이에요.']],
        ],
        [R, ['이 번은 개인 사정이 정책을 흔드는 걸 거꾸로 돌렸어요.', '인과 역전. 견해가 정책을 흔들어요.']],
      ],
      3: [
        [
          ['sentence:0', [en('views herself as a transportation expert'), '「다니는 거리와 상관없이 객관적이다.」 삼 번이 노리는 읽기예요.', '그런데 전문가를 자처하는 근거가 바로 자기가 다니는 방식이에요.']],
          ['reject:3', ['자기 거리와 떨어져 생긴다는 말은 끝 문장의 내 통근, 내 주차와도 부딪쳐요.', '거리와 떨어져 있다고 뒤집은 반대 진술 함정이에요.']],
        ],
        [R, ['삼 번은 다니는 거리에 붙은 견해를 떨어져 있다고 뒤집었어요.', '반대 진술. 견해는 거리에 붙어 있어요.']],
      ],
      5: [
        [
          ['sentence:4', [en('all transportation is local'), '도시 정책 이야기니까, 오 번의 도시 운영 전체가 더 넓어서 안전해 보여요.']],
          ['reject:5', ['그런데 끝 문장의 목록은 다 한 사람 크기예요. 내 통근, 내 주차, 동네 가게 하나.', '도시 전체로 올라가는 문장은 없어요.', '한 사람의 사정을 도시 전체로 키운 범위 과대 함정이에요.']],
        ],
        [R, ['오 번은 한 사람의 이동을 도시 운영 전체로 키웠어요.', '범위 과대. 크기는 한 사람이에요.']],
      ],
    },
  }),

  // ── 35 R-IRRELEVANT ───────────────────────────────────────────
  mk('2024#35', {
    note: {
      roles: ['claim', 'claim', 'support', 'support', 'irrelevant', 'support', 'example'],
      evidence: [5],
      support: [3],
      frame: '느린 판단 → 앞서가는 입 → 필러, 한 방향의 운전 비유',
      lureSpots: { 1: [2], 2: [3], 4: [5], 5: [6] },
      lureHow: {
        1: 'Although 양보절이 통념을 세웠다 꺾어, 주절은 빨리 말하기가 위험하다는 주장을 받친다',
        2: '갈림길 비유는 머리가 예리하지 않다는 말을 뇌의 실제 동작으로 푼 세부다',
        4: '길 안내 비유는 앞의 갈림길 · 공회전에서 이어져, 그 결과인 필러를 정의한다',
        5: '감탄사 나열은 앞에서 정의한 필러의 실물을 보여 준다',
      },
      pairs: {
        answer: [
          { from: 'sits idling for a couple', to: '판단이 늦다', k: '앞 고리', link: '운전 비유' },
          { from: 'a verbal fender bender', to: '입이 앞서 필러가 나온다', k: '뒤 고리', link: '운전 비유' },
          { from: 'helps you speak faster', to: '좋은 판단 → 빨리 말하기', k: '끼어든 문장', link: '방향 반대' },
        ],
        lures: {
          1: [{ from: 'they just aren’t', to: '주장과 어긋남', k: '양보', kind: '그대로 이어짐', keep: 'Although' }],
          2: [{ from: 'arrives at an intersection', to: '화제 이탈', k: '세부', kind: '그대로 이어짐', keep: '운전 낱말' }],
          4: [{ from: 'navigational instructions', to: '운전 이야기 계속', k: '비유 귀결', kind: '그대로 이어짐', keep: '비유' }],
          5: [{ from: 'nowhere to go', to: '결론 자리 예시', k: '실물', kind: '그대로 이어짐', keep: 'filler' }],
        },
      },
    },
    cl: ['공회전하던 뇌가 navigational instructions 를 멈추면 필러가 나오니, 판단 덕에 빨라진다는 말은 흐름을 거스른다', [5], ['navigational instructions']],
    open: [
      ['여러분, 흐름에서 빠질 문장은 소재가 같아도 방향이 달라요.', '이 글은 말을 빨리 하는 게 위험하다는 주장으로 시작해요.', '중간에 뇌를 운전에 빗댄 표현이 나와요. 갈림길, 공회전, 접촉 사고.'],
      ['그 비유가 어떤 원인과 결과를 말하는지 한 줄로 이어 봐요.', '그 줄과 거꾸로 가는 문장이 있는지 봐요.'],
    ],
    openPause: { prompt: '흐름에서 빠질 문장을 찾을 때 먼저 세울 것은?', options: ['글의 원인 · 결과 방향 한 줄', '문장마다 겹치는 낱말 수'], accept: 0 },
    tr: [
      ['sentence:0', [en('a high-risk proposition'), '빨리 말하기는 위험한 일이래요. 이게 글의 방향이에요.']],
      ['sentence:3', [en('sits idling for a couple'), '뇌는 갈림길에서 할 말 네다섯 개를 두고 몇 초 공회전한대요. 판단이 느리다는 거죠.']],
      ['sentence:5', [en('a verbal fender bender'), '뇌가 길 안내를 멈췄는데 입은 너무 빨라서 못 서요. 그때 말의 접촉 사고, 필러가 나와요.', '느린 판단, 앞서가는 입, 필러. 한 방향이에요.']],
      ['answer', ['그런데 좋은 판단이 더 빨리 말하게 돕는다는 문장은 이 방향을 거슬러요.', '빼고 읽으면 공회전 다음에 길 안내가 끊기는 장면이 바로 붙어요.', '소재가 아니라 흐름으로 본다. 빼도 앞뒤가 이어지면 그 문장.']],
    ],
    trPause: { prompt: '공회전 비유를 이어받아 필러를 정의하는 문장을 짚어 보세요', accept: [5] },
    lures: {
      1: [
        [
          ['sentence:2', [en('they just aren’t'), 'Although 로 믿고 싶은 것을 말하고 뒤에서 아니래요.', '「앞뒤가 어긋나네?」 일 번은 이렇게 걸려요.']],
          ['reject:1', ['양보절은 통념이고, 주절이 글 편이에요. 머리가 생각만큼 빠르지 않다는 말이 빨리 말하기의 위험을 받쳐 줘요.', 'Although 의 방향을 거꾸로 읽게 하는 연결사 방향 충돌 함정이에요.']],
        ],
        [R, ['일 번의 Although 는 통념을 세웠다 꺾어 글 편을 들어요.', '연결사 방향 충돌. 주절이 주장을 받쳐요.']],
      ],
      2: [
        [
          ['sentence:3', [en('arrives at an intersection'), '말하기 이야기에 갑자기 갈림길이 나와서, 이 번이 딴 화제처럼 보여요.']],
          ['reject:2', ['그런데 이건 머리가 예리하지 않다는 말을 뇌의 실제 동작으로 푼 세부예요.', '이 비유를 뒤에서 길 안내와 접촉 사고가 그대로 이어받아요.', '세부 설명을 화제 이탈로 읽게 만드는 총론-각론 역전 함정이에요.']],
        ],
        [R, ['이 번은 앞 주장을 뇌의 동작으로 푼 세부예요.', '총론-각론 역전. 비유는 뒤에서 이어져요.']],
      ],
      4: [
        [
          ['sentence:5', [en('sending navigational instructions back'), '길 안내라니, 사 번만 떼어 보면 운전 이야기가 계속되는 것 같죠.']],
          ['reject:4', ['이 비유는 갈림길과 공회전에서 시작됐어요. 그 앞과 이어 읽어야 뜻이 서요.', '그리고 그 결과가 필러라고 정의해서 끝 문장으로 넘겨요.', '비유의 출발점을 끊고 보게 하는 지시어 선행사 절단 함정이에요.']],
        ],
        [R, ['사 번의 길 안내는 앞의 공회전 비유를 이어받아요.', '지시어 선행사 절단. 앞과 붙여 읽어요.']],
      ],
      5: [
        [
          ['sentence:6', [en('when it has nowhere to go'), '음, 아, 있잖아. 예시만 늘어놓아서 오 번이 끝자리에 어색해 보여요.']],
          ['reject:5', ['그런데 이건 바로 앞에서 정의한 필러의 실물이에요. 갈 데 없는 입이 내는 소리죠.', '끝 문장을 결론으로만 보게 하는 마무리 문장 위치 오판 함정이에요.']],
        ],
        [R, ['오 번은 앞에서 정의한 필러를 실물로 보여 줘요.', '마무리 문장 위치 오판. 끝에 예시가 와도 돼요.']],
      ],
    },
  }),

  // ── 36 R-ORDER ────────────────────────────────────────────────
  mk('2024#36', {
    note: {
      roles: ['given', 'A', 'A', 'B', 'B', 'C', 'C'],
      evidence: [3],
      support: [2, 5],
      frame: '정관사 the outcome → 남는 차이 → 지시어 these',
      lureSpots: { 1: [1], 2: [3], 3: [6], 5: [3, 5] },
      lureHow: {
        1: '차이가 남는다는 (A)를 공통 영역을 가려내는 (C)보다 앞에 세웠다',
        2: '받을 유형이 주어진 글에 없는데 these forms 의 (B)를 맨 앞에 두었다',
        3: '마무리처럼 들리는 (C)를 뒤로 미뤘지만, (C)의 the outcome 은 주어진 글의 결과를 받는다',
        5: '(C) 다음 (A)를 건너뛰고 (B)를 붙였다',
      },
      pairs: {
        answer: [
          { from: 'Whatever the nature of the outcome', to: '주어진 글 → (C)', k: '정관사 the outcome', link: 'cue' },
          { from: 'Areas of difference', to: '(C) → (A)', k: '공통 · 차이 식별 뒤', link: 'cue' },
          { from: 'In these and sometimes other forms', to: '(A) → (B)', k: '유형 지시', link: 'cue' },
        ],
        lures: {
          1: [{ from: '(C) 식별 → (A) 차이', to: '(A) 먼저', k: '순서', kind: '정보 먼저 깔기', keep: 'Areas of difference' }],
          2: [{ from: '(A) 끝의 적대적 관계', to: '(B) 먼저', k: '지시어', kind: '선행사 없음', keep: 'these' }],
          3: [{ from: '(C) 첫머리 the outcome', to: '(C) 가운데 · 끝', k: '위치', kind: '말투에 끌림', keep: 'In this sense' }],
          5: [{ from: '(C) → (A) → (B)', to: '(C) → (B)', k: '인접', kind: '한 칸 건너뜀', keep: '(C) 첫 자리' }],
        },
      },
    },
    cl: ['In these and sometimes other forms 는 적대적 관계라는 유형을 받으니, 그 유형이 나온 단락 뒤다', [3], ['In these and sometimes other forms']],
    open: [
      ['여러분, 협상을 정의하는 주어진 글로 시작해요. 갈등하는 입장을 맞춰 받아들일 결과에 이르려는 시도래요.', '세 단락 첫머리마다 앞을 가리키는 말이 있어요. the 가 붙은 말, 남는다는 말, these.'],
      ['단락마다 그 말이 받을 대상이 앞에 이미 있는지 확인해요.', '대상이 아직 안 나왔으면 그 단락은 뒤로 미뤄요.'],
    ],
    openPause: { prompt: '단락 차례를 정할 때 단락 머리에서 먼저 볼 것은?', options: ['앞을 가리키는 말이 받을 대상이 이미 나왔는지', '단락이 얼마나 긴지'], accept: 0 },
    tr: [
      ['sentence:5', [en('Whatever the nature of the outcome'), 'the outcome, 그 결과. 주어진 글 끝의 받아들일 만한 결과를 받아요.', '그래서 주어진 글 다음은 (C)예요. (C)는 공통 이익과 갈등 영역을 가려낸대요.']],
      ['sentence:1', [en('Areas of difference can and do'), '가려낸 뒤라야 차이가 남는다는 말이 서요. (C) 다음은 (A)예요.']],
      ['sentence:3', [en('In these and sometimes other forms'), 'these 가 받을 협상 유형은 (A) 끝에서 처음 나와요. 서로 적대적인 경우요.', '그래서 (B)는 (A) 뒤예요. 그 유형에서는 협상이 시간 끌기나 정보 캐기에도 쓰인대요.']],
      ['answer', ['(C), (A), (B). 이음매 세 군데가 다 잠겨요.', ORDER_LINE]],
    ],
    trPause: { prompt: 'these 로 앞의 유형을 받는 문장을 짚어 보세요', accept: [3] },
    lures: {
      1: [
        [
          ['sentence:1', [en('Areas of difference'), '주어진 글의 갈등하는 입장을 바로 받는 것처럼 보여서 일 번이 (A)를 먼저 세워요.', '그런데 차이가 남는다는 건 공통 영역을 이미 가려낸 뒤의 말이에요.']],
          ['reject:1', ['가려낸다는 말은 (C)에서 처음 나와요.', '뒤에 나올 정보를 먼저 깐 정보 첫 등장 역전 함정이에요.']],
        ],
        [R, ['일 번은 공통 영역을 가려내기도 전에 차이가 남는다고 했어요.', '정보 첫 등장 역전. (C)가 먼저예요.']],
      ],
      2: [
        [
          ['sentence:3', [en('other than reconciling conflicting interests'), '주어진 글의 맞춘다는 말을 곧장 뒤집는 것 같아서 이 번이 (B)를 앞에 둬요.']],
          ['reject:2', ['그런데 these forms 가 받을 유형이 주어진 글엔 없어요. 정의만 있지 유형 구분은 없죠.', '유형은 (A) 끝 적대적 관계에서 처음 나와요.', '가리킬 대상 없이 these 를 세운 지시어 선행사 없음 함정이에요.']],
        ],
        [R, ['이 번은 these 가 받을 유형이 없는 자리에 (B)를 뒀어요.', '지시어 선행사 없음. 유형은 (A) 끝에 있어요.']],
      ],
      3: [
        [
          ['sentence:6', [en('In this sense'), '다듬어지고 형태를 갖춘다는 말이 마무리처럼 들려서 삼 번은 (C)를 뒤로 보내요.']],
          ['reject:3', ['그런데 (C) 첫머리 the outcome 은 주어진 글의 결과를 받아야 해요. 맨 앞자리예요.', '마무리 같은 말투에 끌려 단락을 미룬 마무리 문단 위치 오판 함정이에요.']],
        ],
        [R, ['삼 번은 마무리처럼 들리는 (C)를 뒤로 미뤘어요.', '마무리 문단 위치 오판. the outcome 이 앞을 받아요.']],
      ],
      5: [
        [
          ['sentence:5', [en('areas of common interest and conflict'), '(C)를 앞에 둔 건 맞아요. 그리고 conflict 가 보이니 (B)를 바로 붙이고 싶죠.', '하지만 (B)의 these 가 받을 유형은 (A) 끝에서야 나와요.']],
          ['sentence:3', ['그런데 (B)의 these forms 는 적대적 관계라는 특수한 경우를 받아야 해요.', '그 경우는 (A)에 있어요. 한 칸 건너뛴 인접쌍 한 칸 밀림 함정이에요.']],
        ],
        [R, ['오 번은 (C) 다음 한 칸을 건너뛰고 (B)를 붙였어요.', '인접쌍 한 칸 밀림. (A)가 사이에 와요.']],
      ],
    },
  }),

  // ── 37 R-ORDER ────────────────────────────────────────────────
  mk('2024#37', {
    note: {
      roles: ['given', 'given', 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'C', 'C'],
      evidence: [10],
      support: [9, 2],
      frame: 'then · this behavior → Thus 처방 → But some others',
      lureSpots: { 1: [2], 2: [6], 3: [9], 5: [6] },
      lureHow: {
        1: '복수 them 이 받을 사람이 없는 자리에 (A)를 바로 붙였다',
        2: 'some others 가 맞서는 상대를 (A) 끝의 some 이 아니라 주어진 글의 한 사람으로 잡았다',
        3: 'reasons 라는 같은 낱말에 끌려 (C)의 then 이 가리키는 첫 행동 직후를 무시했다',
        5: '처방이 나오기 전에 처방이 필요 없다는 (B)를 앞세웠다',
      },
      pairs: {
        answer: [
          { from: 'Others may then conform', to: '주어진 글 → (C)', k: 'then · this behavior', link: 'cue' },
          { from: 'she may prescribe the behavior', to: '(C) → (A)', k: 'Thus · them', link: 'cue' },
          { from: 'But some others', to: '(A) → (B)', k: 'some → some others', link: 'cue' },
        ],
        lures: {
          1: [{ from: '주어진 글의 한 사람 she', to: 'them', k: '대명사 수', kind: '선행사 없음', keep: 'Thus' }],
          2: [{ from: '(A) 끝 some', to: '주어진 글의 one person', k: '대조 상대', kind: '상대 바뀜', keep: 'But some others' }],
          3: [{ from: 'then = 첫 행동 직후', to: 'reasons 로 이음', k: '시간 표지', kind: '표지 무시', keep: 'reasons' }],
          5: [{ from: 'prescribe 첫 등장 (A)', to: '(B) 먼저', k: '정보 순서', kind: '정보 먼저 깔기', keep: '(C) 첫 자리' }],
        },
      },
    },
    cl: ['처음 행동한 사람이 others ought to behave 라고 생각하니, 그래서 처방한다는 Thus 단락이 그 뒤에 온다', [10], ['others ought to behave']],
    open: [
      ['여러분, 규범이 어떻게 생기느냐는 글이에요.', '주어진 글은 한 사람이 어떤 상황에서 해야 한다고 생각해 그렇게 행동하는 데서 시작해요.', '세 단락에 she, them, some, others 같은 사람 말이 섞여 있어요.'],
      ['대명사가 몇 명을 가리키는지 세어요. 한 사람인지, 여럿인지.', '여럿이 처음 등장하는 단락이 어디인지부터 찾아요.'],
    ],
    openPause: { prompt: '대명사 them 이 나오면 먼저 확인할 것은?', options: ['여럿이 앞에 이미 나왔는지', '그 단락이 몇 문장인지'], accept: 0 },
    tr: [
      ['sentence:9', [en('Others may then conform'), '다른 사람들이 그다음 이 행동을 따른대요. this behavior 가 주어진 글의 첫 행동을 받아요.']],
      ['sentence:10', [en('others ought to behave'), '처음 행동한 사람은 남들도 그래야 한다고 생각할 수 있대요.']],
      ['sentence:2', [en('she may prescribe the behavior'), '그래서 Thus, 그 행동을 남들에게 처방해요. them 이 받을 여럿은 (C)에서 나왔죠.', '처방에 이어 위협까지 하면 일부가 따른대요.']],
      ['sentence:6', [en('But some others'), '그 일부와 다른 사람들, 처방이 필요 없는 사람들이 (B)예요.', '(C), (A), (B)로 이어져요.', ORDER_LINE]],
    ],
    trPause: { prompt: '처음 행동한 사람의 생각을 밝히는 문장을 짚어 보세요', accept: [10] },
    lures: {
      1: [
        [
          ['sentence:2', [en('prescribe the behavior to them'), 'Thus 가 주어진 글의 생각을 받는 것 같아 일 번은 (A)를 바로 붙여요.', '그런데 them 은 여럿이에요. 주어진 글엔 한 사람뿐이죠.']],
          ['reject:1', ['여럿은 (C)의 Others 에서 처음 나와요.', 'them 이 받을 사람이 없는 복수 대명사 선행사 없음 함정이에요.']],
        ],
        [R, ['일 번은 them 이 받을 여럿이 없는 자리에 (A)를 뒀어요.', '복수 대명사 선행사 없음. 여럿은 (C)에서 나와요.']],
      ],
      2: [
        [
          ['sentence:6', [en('But some others will not need'), '이 말을 주어진 글의 한 사람과 맞서는 나머지로 읽으면 (B)가 바로 붙어요.']],
          ['reject:2', ['그런데 처방이 필요 없는 사람이라니, 처방받는 사람이 먼저 있어야죠.', '그 사람들은 (A) 끝의 some 이에요.', '맞설 상대를 잘못 잡은 대조 대상 오인 함정이에요.']],
        ],
        [R, ['이 번은 some others 가 맞서는 상대를 주어진 글의 한 사람으로 잘못 잡았어요.', '대조 대상 오인. 상대는 (A)의 some 이에요.']],
      ],
      3: [
        [
          ['sentence:9', [en('for a number of reasons'), '(B)의 이유와 (C)의 이유가 같은 낱말이라 삼 번은 (B) 뒤에 (C)를 붙여요.', '그런데 (C)의 그다음은 처음 행동한 직후를 가리켜요. 낱말 하나 겹친다고 이어지진 않아요.']],
          ['reject:3', ['그런데 (C)의 then 은 첫 행동 바로 다음을 가리켜요. this behavior 도 그 첫 행동이고요.', 'then 을 건너뛰고 낱말만 이은 시간 표지 무시 함정이에요.']],
        ],
        [R, ['삼 번은 (C)의 then 을 무시하고 reasons 만 보고 이었어요.', '시간 표지 무시. then 은 첫 행동 직후예요.']],
      ],
      5: [
        [
          ['sentence:6', [en('have the behavior prescribed to them'), '(C)를 첫 자리에 둔 건 맞아요. 그다음 But 이 「어떤 사람은 달라」처럼 들리죠.']],
          ['reject:5', ['그런데 처방받지 않아도 된다는 말은 처방이 먼저 나와야 서요. 처방은 (A)에서 처음 나와요.', '뒤에 나올 처방을 먼저 전제한 정보 첫 등장 역전 함정이에요.']],
        ],
        [R, ['오 번은 처방이 나오기 전에 처방이 필요 없다는 (B)를 뒀어요.', '정보 첫 등장 역전. (A)가 먼저예요.']],
      ],
    },
  }),
]
