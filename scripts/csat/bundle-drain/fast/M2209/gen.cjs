// scripts/csat/bundle-drain/fast/M2209/gen.cjs — 2023학년도 9월 모평 30 · 45 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다. 45 는 세트(43~45)의 다른 문항 판정(단락 순서 · 지칭)을 말하지 않는다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = 'M2209'
const items = {}

items['M2209#30'] = {
  type_id: 'R-VOCAB',
  note: {
    typeScene: { kind: 'vocab', clues: ['cannot be brought back', 'has exceeded the demand'], need: '팔리지 못한 좌석 — 놓쳐 버린 기회', word: 'seized', says: '잡혔다', swap: 'lost' },
    roles: ['frame', 'case', 'point', 'case', 'point', 'case'],
    evidence: [4],
    support: [3],
    lureSpots: { 1: [1], 2: [2], 3: [3], 5: [5] },
    lureHow: {
      1: '소비자의 구매가 제조 · 자원 추출 · 운송 활동의 수요를 낳는다는 파생 수요의 예라 demands 가 맞다 — 바르게 쓰인 낱말',
      2: '팔리지 않은 상품은 선반에 남지만 좌석은 되돌릴 수 없다는 대조가 이어져 stored 가 맞다 — 바르게 쓰인 낱말',
      3: '팔리지 않은 좌석을 나중에 추가 용량으로 되돌릴 수 없다는 말이라 later 가 맞다 — 바르게 쓰인 낱말',
      5: '수요를 공급과 맞추기 어려워 여분 용량을 두려 하니 예측하지 못한 unforeseen 수요가 맞다 — 바르게 쓰인 낱말',
    },
    frame: '놓친 기회가 잡은 기회로 뒤집혔다',
    pairs: {
      answer: [
        { from: 'remains unsold', to: '팔리지 않은 좌석', k: '상황' },
        { from: 'has exceeded the demand for it', to: '공급이 수요보다 많음', k: '원인' },
        { from: 'seized', to: '잃은(lost) 쪽이어야', k: '거꾸로 놓인 낱말' },
      ],
      lures: {
        1: [{ from: 'For instance, a consumer buying', to: 'demands(수요)', k: '파생 수요', kind: '그대로 맞음', keep: '예시' }],
        2: [{ from: 'cannot exist alone', to: 'stored(저장)', k: '저장 불가', kind: '그대로 맞음', keep: '운송의 특성' }],
        3: [{ from: 'cannot be brought back', to: 'later(나중에)', k: '때', kind: '그대로 맞음', keep: '되돌릴 수 없음' }],
        5: [{ from: 'very difficult to reconcile', to: 'unforeseen(예측 못한)', k: '수요', kind: '그대로 맞음', keep: '여분 용량' }],
      },
    },
  },
  case_line: { cue: '운송량이 수요를 exceeded 해 빈 좌석이 되살릴 수 없게 남았으니, 그 기회는 잡힌 게 아니라 날아갔다', evidence: [4], quotes: ['exceeded'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「경제 글이라 낱말이 다 그럴듯해요.」 이랬죠? // 그럴 땐 장면 하나를 머릿속에 그려요.', '여러분, 이 글은 운송이 다른 물건과 어떻게 다른지 말해요.', '물건은 선반에 남겨 둘 수 있는데, 비행기 빈 좌석은 어떨까요?']),
        cue('intro', 'ability', ['밑줄 낱말을 반대말로 바꿔 읽고, 그 장면에서 어느 쪽이 맞는지 대요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '밑줄 낱말이 헷갈리면 먼저 할 일은?', options: ['반대말로 바꿔 장면에 대기', '사전 뜻 외우기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:3', ['빈 좌석 장면으로 가요. 안 팔린 상품은 선반에 남아 나중에 팔려요.', '그런데 비행기 빈 좌석은요? //', en('cannot be brought back'), '되돌릴 수 없어요. 그 비행은 그냥 떠나요.'], 700),
        cue('evidence', 'sentence:4', ['이 경우 기회가 어떻게 됐대요? 밑줄은 잡혔다고 해요.', '이유를 봐요. 제공한 운송량이 수요를 넘었대요. 남은 좌석이 생긴 거죠.', '남아서 버려진 좌석은 잡은 기회가 아니에요. 놓친 기회예요.'], 700),
        cue('evidence', 'answer', ['lost 로 바꿔야 since 뒤 이유와 맞아요.', line(E, 'M2209#30')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '빈 좌석은 되돌릴 수 없다고 한 문장을 짚어 보세요', accept: [3] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「수요를 만든다? 공급을 만드는 거 아닌가요?」', '일 번 고른 친구들, 이랬죠.', 'For instance 로 시작해요. 앞 문장, 한 부문의 수요가 다른 부문에서 나온다는 말의 예시예요.'], 600),
          cue('eliminate', 'reject:1', ['물건을 사면 그 물건을 다시 채워야 하니 제조, 운송 같은 활동을 찾게 돼요. 수요가 맞아요.', 'For instance 뒤 밑줄은 앞 문장 주장과 같은 낱말 쪽인지 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['구매가 다른 활동의 수요를 만든다, 앞 주장의 예예요.', '예시는 앞 주장과 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「움직임을 저장한다는 말 자체가 이상해요.」', '이 번 고른 친구들, 이랬죠. 낯선 짝이라 틀렸다고 봤어요.', '앞에 cannot 이 있어요. 저장할 수 없다는 말이에요.'], 600),
          cue('eliminate', 'reject:2', ['다음 문장이 선반 위 상품과 빈 좌석을 맞세워 그 말을 풀어 줘요.', '낯선 짝 낱말은 앞의 not, cannot 까지 붙여 읽고 판단해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['운송은 저장할 수 없어요. cannot 까지 붙여 읽어요.', '부정어까지 붙여요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「나중에라는 말이 왜 밑줄이지?」', '삼 번 고른 친구들, 이랬죠. 짧은 낱말이라 의심스러웠어요.', '빈 좌석은 나중에 추가 용량으로 되돌릴 수 없대요.'], 600),
          cue('eliminate', 'reject:3', ['선반 상품은 나중에 팔리는데, 좌석은 나중이 없어요. 대조가 맞아요.', '때를 나타내는 밑줄은 but 앞뒤 대조와 같은 쪽인지 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['좌석은 나중에 되살릴 수 없어요. 대조 그대로예요.', 'but 앞뒤를 대요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:5', ['「예측하지 못한 수요에 대비한다? 모순 아닌가요?」', '오 번 고른 친구들, 이랬죠.', '앞을 봐요. 파생 수요는 공급과 맞추기가 아주 어렵대요.'], 600),
          cue('eliminate', 'reject:5', ['맞추기 어려우니 갑자기 생길 수요를 대비해 여분을 둬요. unforeseen 이 맞아요.', '대비한다는 말이 있으면 무엇이 어려워서 대비하는지 앞에서 찾아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['맞추기 어려운 수요라 뜻밖의 수요에 대비해요.', '대비의 이유를 앞에서 찾아요.'], 400)),
      },
    },
  },
}

items['M2209#45'] = {
  type_id: 'X-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '때', choice: '①', text: 'came back home from her photography class' },
        { k: '주체', choice: '②', text: 'Professor Brown — visual aspects 가 중요' },
        { k: '행동', choice: '③', text: 'Sally — took out a container of vegetables' },
        { k: '극성', choice: '④', text: 'Sally — It’s not that hard', off: true },
        { k: '대상', choice: '⑤', text: 'Katie — having a hard time preparing' },
      ],
      content: '선지 내용 — 색깔 파스타가 어렵다고 했지만, Sally 는 그리 어렵지 않다고 했다',
      pick: '적절하지 않은 것을 찾는다 → 이 선지가 답',
    },
    evidence: [15],
    support: [14],
    lureSpots: { 1: [0], 2: [7], 3: [14], 5: [20] },
    lureHow: {
      1: 'Sally 가 사진 수업을 마치고 집에 돌아왔다는 말이 그대로라 맞는 진술이다',
      2: 'Brown 교수가 시각적인 면이 음식의 중요한 부분이라고 했다는 말이 그대로라 맞는 진술이다',
      3: 'Sally 가 냉장고에서 채소 그릇을 꺼냈다는 말이 그대로라 맞는 진술이다',
      5: 'Katie 가 요리 시험 준비로 힘들어하는 것을 Sally 가 알아봤다는 말이 그대로라 맞는 진술이다',
    },
    frame: '부정어 하나가 빠진 진술',
    cue: 'Sally 의 말 It’s not that hard — not 이 빠지면 뜻이 뒤집힌다',
    pairs: {
      answer: [
        { from: 'making colored pasta', to: '색깔 있는 파스타 만들기 — 같음', k: '대상' },
        { from: 'It’s not that hard', to: '어렵다 — not 이 빠짐', k: '극성' },
      ],
      lures: {
        1: [{ from: 'from her photography class', to: '사진 수업 후', k: '때', kind: '참 진술', keep: '집으로 돌아옴' }],
        2: [{ from: 'visual aspects make up', to: '시각적인 면이 중요', k: '주체', kind: '참 진술', keep: 'Brown 교수' }],
        3: [{ from: 'a container of vegetables', to: '채소가 든 그릇', k: '행동', kind: '참 진술', keep: '냉장고' }],
        5: [{ from: 'having a hard time', to: '어려움을 겪음', k: '대상', kind: '참 진술', keep: '요리 시험 준비' }],
      },
    },
  },
  case_line: { cue: '색깔 파스타를 권한 Sally 가 not that hard 라며 밝은 채소만 있으면 된다고 하니, 어렵다는 말과 반대다', evidence: [15], quotes: ['not that hard'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「hard 라는 말이 여러 번 나와서 누구 말인지 헷갈려요.」 이랬죠? // 말한 사람과 대상을 같이 잡아요.', '여러분, 이 글은 요리 시험을 앞둔 Katie 와 룸메이트 Sally 이야기예요.']),
        cue('intro', 'ability', ['선지 하나마다 누가 말했는지, 무엇에 대해 말했는지 두 칸을 대요.', '따옴표 안 말은 바로 앞뒤의 said, replied 로 말한 사람을 확인해요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '따옴표 속 말을 판단할 때 먼저 볼 것은?', options: ['말한 사람과 말한 대상', '따옴표 길이'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:14', ['Sally 가 채소 그릇을 꺼내 제안해요. 소스에 곁들일 색깔 파스타를 만들어 보자고요.'], 700),
        cue('evidence', 'sentence:15', ['그리고 웃으며 덧붙여요. 그게 어렵대요? //', en('It’s not that hard'), '그렇게 어렵지 않대요. 밝은 색 채소만 있으면 된대요.'], 700),
        cue('evidence', 'answer', ['선지는 Sally 가 색깔 파스타가 어렵다고 했대요. not 이 빠졌어요.', '앞에서 Katie 가 정말 어렵다고 한 말이 있어서 섞이기 쉬워요. 그건 Katie 가 시험 준비를 두고 한 말이에요.', line(E, 'M2209#45')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: 'Sally 가 파스타 만들기를 두고 한 말을 짚어 보세요', accept: [15] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', ['「사진 수업은 Katie 얘기 아니었어요?」', '일 번 고른 친구들, 이랬죠. 사진사처럼 하라는 말이 Katie 쪽에서 나와서요.', '첫 문장을 봐요. 사진 수업에서 돌아온 건 Sally 예요.'], 600),
          cue('eliminate', 'reject:1', ['from her photography class, 수업에서 집으로 왔어요. 선지와 같아요.', '인물이 둘이면 수업, 시험 같은 표지가 누구에게 붙는지 갈라요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['수업 마치고 집에 온 사람, Sally 맞아요.', '수업 표지는 사람과 짝지어요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:7', ['「교수님이 맛이 중요하다고 했던 것 같은데.」', '이 번 고른 친구들, 이랬죠. 요리 수업이니 맛이 떠올랐어요.', 'Katie 가 교수님 말을 옮겨요.', en('visual aspects make up'), '보이는 면이에요.'], 600),
          cue('eliminate', 'reject:2', ['시각적인 면이 음식의 중요한 부분, 선지 그대로예요.', '옮긴 말은 said that 뒤 내용만 떼어 선지와 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['교수님은 시각적인 면이 중요하다고 했어요.', 'said that 뒤를 대요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:14', ['「채소를 꺼낸 건 Katie 아닌가요?」', '삼 번 고른 친구들, 이랬죠. 요리하는 사람이 Katie 라서요.', '그 문장 주어를 봐요. Sally 가 냉장고에서 채소 그릇을 꺼내요.'], 600),
          cue('eliminate', 'reject:3', ['그리고 Sally 가 대답해요. 주어도 행동도 선지와 같아요.', '행동 선지는 문장 맨 앞 주어 이름부터 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['채소 그릇을 꺼낸 건 Sally 예요.', '주어 이름부터 봐요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:20', ['「Katie 가 힘들어한다는 말을 누가 했지?」', '오 번 고른 친구들, 이랬죠.', 'Sally 가 분명히 봤대요. Katie 가 요리 시험 준비로 힘들어하는 걸요.'], 600),
          cue('eliminate', 'reject:5', ['그래서 Sally 가 도와줄 게 있냐고 물어요. 선지와 같아요.', '감정이나 상태 선지는 다음 행동이 그 상태와 맞는지도 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['Katie 는 시험 준비로 힘들어했어요.', '다음 행동과 맞는지 봐요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
