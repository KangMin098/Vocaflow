// scripts/csat/bundle-drain/fast/M2309/gen.cjs — 2023학년도 9월 모평 26 · 27 · 30 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = 'M2309'
const items = {}

items['M2309#26'] = {
  type_id: 'R-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: 'born … to a Russian immigrant family' },
        { k: '주체', choice: '②', text: 'was influenced by Kurt Lewin' },
        { k: '행동', choice: '③', text: 'Stanford — continued his work', off: true },
        { k: '행동', choice: '④', text: 'actively participated — 국제 학술 협력' },
        { k: '때', choice: '⑤', text: 'In the late 1970s — history' },
      ],
      content: '선지 내용 — Stanford 에서 연구를 그만뒀다고 했지만, 지문은 이어 갔다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [4],
    lureSpots: { 1: [1], 2: [2], 4: [6], 5: [7] },
    lureHow: {
      1: '1919년 뉴욕에서 러시아계 이민자 가정에 태어났다는 말이 그대로라 맞는 진술이다',
      2: '수동태로 Kurt Lewin 에게서 영향을 받았다고 해 방향까지 맞는 진술이다',
      4: '국제 학술 협력에 활발히 참여했다는 말이 그대로라 맞는 진술이다',
      5: '1970년대 후반 역사 분야로 관심을 돌렸다는 말이 때와 분야 모두 맞는 진술이다',
    },
    frame: '행동이 반대로 뒤집힌 진술',
    cue: 'Stanford 를 받는 관계절 where 뒤에 continued — 이어 갔다',
    pairs: {
      answer: [
        { from: 'moved to Stanford University', to: 'Stanford — 같음', k: '장소' },
        { from: 'continued his work', to: '중단했다 — 반대', k: '행동' },
      ],
      lures: {
        1: [{ from: 'a Russian immigrant family', to: '러시아인 이민자 가정', k: '대상', kind: '참 진술', keep: '출생' }],
        2: [{ from: 'was influenced by Kurt Lewin', to: 'Lewin 에게 영향 받음', k: '주체', kind: '참 진술', keep: '수동태 방향' }],
        4: [{ from: 'actively participated', to: '활발하게 참여', k: '행동', kind: '참 진술', keep: '국제 학술 협력' }],
        5: [{ from: 'In the late 1970s', to: '1970년대 후반', k: '때', kind: '참 진술', keep: '역사 분야' }],
      },
    },
  },
  case_line: { cue: 'Stanford 로 옮긴 뒤 where 절이 사회 심리학 연구를 continued 했다고 적어, 그만뒀다는 말과 반대다', evidence: [4], quotes: ['continued'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「학자 소개 글은 학교 이름만 따라가면 되겠지.」 이랬죠? // 학교마다 무엇을 했는지가 성분이에요.', '여러분, 이 글은 한 심리학자의 출생, 공부, 대학, 이론, 말년 관심을 차례로 말해요.']),
        cue('intro', 'ability', ['선지 하나를 읽으면 그 학교나 연도로 문장을 찾아가서, 무엇을 했는지 동사를 대요.', 'where, which 같은 관계절 안에 핵심 동사가 숨어 있기도 해요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '관계절이 붙은 문장에서 할 일은?', options: ['관계절 안 동사까지 대기', '앞 절만 보기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:4', ['Stanford 문장으로 가요. 그곳으로 옮겼대요. 거기서 뭘 했어요? //', en('where he continued his work'), '사회 심리학 연구를 이어 갔어요.'], 700),
        cue('evidence', 'sentence:4', ['선지는 Stanford 에서 연구를 중단했대요. 학교도 분야도 같은데 동사가 거꾸로예요.', '앞 절 moved 만 보고 끝내면 관계절 속 continued 를 놓쳐요.'], 700),
        cue('evidence', 'answer', ['출생, 영향, 협력, 관심 이동을 말한 넷은 문장마다 그대로 옮겨졌어요.', line(E, 'M2309#26')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: 'Stanford 에서 한 일이 적힌 문장을 짚어 보세요', accept: [4] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「미국 심리학자인데 러시아 가정?」', '일 번 고른 친구들, 이랬죠. 국적과 가정 배경을 섞었어요.', '출생 문장을 봐요. 1919년 뉴욕에서, 러시아계 이민자 가정에 태어났어요.'], 600),
          cue('eliminate', 'reject:1', ['미국인이면서 이민자 가정 출신이에요. 선지와 같아요.', '국적 선지는 태어난 곳과 가정 배경을 따로 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['러시아계 이민자 가정에서 태어났어요.', '태어난 곳과 가정을 따로 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「Lewin 이 영향을 받은 거 아닌가요?」', '이 번 고른 친구들, 이랬죠. 영향의 방향을 거꾸로 봤어요.', '대학원 문장을 봐요.', en('Festinger was influenced by Kurt'), '수동태예요. Festinger 가 받았어요.'], 600),
          cue('eliminate', 'reject:2', ['선지도 Lewin 에게 영향을 받았다고 했어요. 방향까지 같아요.', '영향 선지는 by 뒤가 주는 쪽인지 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['Festinger 가 Lewin 에게 영향을 받았어요.', 'by 뒤가 주는 쪽이에요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:6', ['「국제 협력 이야기가 있었나?」', '사 번 고른 친구들, 이랬죠. 짧은 문장이라 지나쳤어요.', '그 문장을 봐요.', en('actively participated in international scholarly'), '국제 학술 협력에 활발히 참여했대요.'], 600),
          cue('eliminate', 'reject:4', ['활발하게라는 정도까지 actively 와 짝이에요.', '짧은 문장일수록 부사 하나까지 짝지어 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['국제 학술 협력에 활발히 참여했어요.', '부사까지 짝지어요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:7', ['「역사 분야로? 심리학자가?」', '오 번 고른 친구들, 이랬죠. 뜻밖이라 틀렸다고 봤어요.', '그 문장을 봐요. 1970년대 후반에 관심을 역사 쪽으로 돌렸대요.'], 600),
          cue('eliminate', 'reject:5', ['때도, 분야도 선지와 같아요.', '뜻밖의 선지일수록 지문에서 그 연도를 찾아 그대로인지 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['1970년대 후반, 역사로 관심을 돌렸어요.', '연도로 찾아가요.'], 400)),
      },
    },
  },
}

items['M2309#27'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '방식', choice: '①', text: 'Watching a short video — 차 문화 역사' },
        { k: '방식', choice: '②', text: 'Observing a demonstration — 다도 시연' },
        { k: '대상', choice: '③', text: 'Tasting a selection of teas along with cookies' },
        { k: '조건', choice: '④', text: '$20 per person (traditional teacup included)' },
        { k: '때', choice: '⑤', text: 'at least one day before your visit', off: true },
      ],
      content: '선지 내용 — 예약 기한을 일주일 전이라 했지만, 안내문은 최소 하루 전이다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [3],
    lureSpots: { 1: [2], 2: [2], 3: [2], 4: [3] },
    lureHow: {
      1: '프로그램 첫 순서가 한국 차 문화 역사에 관한 짧은 영상 시청이라 맞는 진술이다',
      2: '전통 다도 시연을 지켜보는 순서가 있어 맞는 진술이다',
      3: '쿠키와 함께 여러 차를 맛보는 순서가 있어 맞는 진술이다',
      4: '참가비 괄호 안에 전통 찻잔이 포함된다고 있어 맞는 진술이다',
    },
    frame: '기한의 길이가 바뀐 진술',
    cue: '예약 줄은 at least one day before — 하루 전까지다',
    pairs: {
      answer: [
        { from: 'Reservations should be made online', to: '예약 — 같음', k: '대상' },
        { from: 'at least one day before', to: '일주일 전 — 기한 길이가 다름', k: '때' },
      ],
      lures: {
        1: [{ from: 'Watching a short video', to: '영상 시청', k: '방식', kind: '참 진술', keep: '차 문화 역사' }],
        2: [{ from: 'Observing a demonstration', to: '다도 시연 관람', k: '방식', kind: '참 진술', keep: '전통 다도' }],
        3: [{ from: 'along with cookies', to: '쿠키와 함께', k: '대상', kind: '참 진술', keep: '차 맛보기' }],
        4: [{ from: '(traditional teacup included)', to: '전통 찻잔 포함', k: '조건', kind: '참 진술', keep: '참가비' }],
      },
    },
  },
  case_line: { cue: '안내문 끝 예약 줄이 방문 one day 전까지만 하면 된다고 정해, 일주일 전이라는 기한은 맞지 않는다', evidence: [3], quotes: ['one day'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「프로그램 순서가 넷이나 돼서 정신없어요.」 이랬죠? // 순서는 번호로, 조건은 항목으로 잡아요.', '여러분, 이 안내문은 프로그램 순서 넷, 때, 곳, 참가비, 예약으로 되어 있어요.']),
        cue('intro', 'ability', ['선지를 읽으면 순서 번호인지 항목인지 먼저 정하고 그 줄만 대요.', '날짜나 기한이 붙은 선지는 길이를 꼭 숫자로 확인해요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '기한을 말한 선지에서 확인할 것은?', options: ['기간 길이를 숫자로', '사이트 주소'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:3', ['안내문 끝 예약 줄을 봐요. 온라인으로 하래요. 언제까지요? //', en('at least one day before'), '방문 최소 하루 전이에요.'], 700),
        cue('evidence', 'sentence:3', ['선지는 방문 일주일 전까지 해야 한대요. 예약해야 한다는 건 같고 기한 길이만 늘었어요.', '하루 전이면 되는 걸 일주일 전이라고 하면 일치하지 않아요.'], 700),
        cue('evidence', 'answer', ['영상, 시연, 차 맛보기, 찻잔을 말한 넷은 순서와 항목 줄 그대로였어요.', line(E, 'M2309#27')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '예약 기한이 적힌 곳을 짚어 보세요', accept: [3] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', ['「영상은 다도 영상 아니었나?」', '일 번 고른 친구들, 이랬죠. 영상과 시연을 섞었어요.', '첫 순서를 봐요. 한국 차 문화의 역사에 관한 짧은 영상이에요.'], 600),
          cue('eliminate', 'reject:1', ['선지도 차 문화 역사 영상이라고 했어요. 그대로예요.', '번호 매긴 순서는 번호마다 무엇을 하는지 동사부터 갈라요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['첫 순서는 차 문화 역사 영상이에요.', '번호마다 동사를 갈라요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「시연을 보는 거였나, 직접 하는 거였나.」', '이 번 고른 친구들, 이랬죠. 둘 다 순서에 있어서요.', '보는 건 다음 순서, 직접 참여하는 건 그 뒤 순서예요.'], 600),
          cue('eliminate', 'reject:2', ['선지는 시연을 본다고 했으니 Observing 순서와 맞아요.', '비슷한 순서 둘은 보는지 하는지 동사로 갈라요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['다도 시연을 보는 순서가 있어요.', '보기와 하기를 갈라요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:2', ['「쿠키까지 준다고?」', '삼 번 고른 친구들, 이랬죠. 덤 같은 말이라 의심했어요.', '마지막 순서를 봐요.', en('along with cookies'), '쿠키와 함께예요.'], 600),
          cue('eliminate', 'reject:3', ['여러 차를 쿠키와 함께 맛봐요. 선지와 같아요.', '덤처럼 보이는 말도 순서 줄에 있으면 그대로 일치예요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['쿠키와 함께 차를 맛봐요.', '덤 같은 말도 줄에서 찾아요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:3', ['「20달러에 찻잔까지? 따로 사는 거 아닌가?」', '사 번 고른 친구들, 이랬죠. 괄호를 건너뛰었어요.', '참가비 줄 괄호를 봐요. 전통 찻잔이 포함이래요.'], 600),
          cue('eliminate', 'reject:4', ['included, 포함이에요. 선지 그대로예요.', '요금 줄 괄호는 무엇이 들어 있는지 알려 줘요. 꼭 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['참가비에 전통 찻잔이 포함돼요.', '요금 괄호를 읽어요.'], 400)),
      },
    },
  },
}

items['M2309#30'] = {
  type_id: 'R-VOCAB',
  note: {
    typeScene: { kind: 'vocab', clues: ['This frustration is then', 'are awarded equal credibility'], need: '전문성이 무시당하니 좌절이 더 커진다', word: 'diminished', says: '줄어든다', swap: 'heightened' },
    roles: ['frame', 'point', 'case', 'case', 'point', 'point'],
    evidence: [5],
    support: [4],
    lureSpots: { 1: [1], 2: [2], 3: [3], 4: [4] },
    lureHow: {
      1: '누구든 원하면 자격과 상관없이 의견을 낸다는 regardless of 라 qualifications 가 맞다 — 바르게 쓰인 낱말',
      2: '누구나 의견을 낼 수 있는 이유가 그것을 막는 규제가 없어서라 preventing 이 맞다 — 바르게 쓰인 낱말',
      3: '오정보가 정보처럼 퍼진 결과 둘을 구별하기 어렵다는 말이라 differentiate 가 맞다 — 바르게 쓰인 낱말',
      4: '평생 연구가 몇 분 경험한 사람에게 도전받는 실망스러운 결과라 challenged 가 맞다 — 바르게 쓰인 낱말',
    },
    frame: '좌절을 키우는 사실이 좌절을 줄인다고 뒤집혔다',
    pairs: {
      answer: [
        { from: 'This frustration is then', to: '앞 좌절에 한 단계 더함', k: '흐름' },
        { from: 'are awarded equal credibility', to: '과학자와 도전자를 같은 신뢰로 봄', k: '원인' },
        { from: 'diminished', to: '커진다(heightened) 쪽이어야', k: '거꾸로 놓인 낱말' },
      ],
      lures: {
        1: [{ from: 'regardless of their', to: 'qualifications(자격)', k: '자격 무관', kind: '그대로 맞음', keep: '누구나' }],
        2: [{ from: 'there are no regulations', to: 'preventing(막음)', k: '규제 없음', kind: '그대로 맞음', keep: '누구나 조언' }],
        3: [{ from: 'not always easy to', to: 'differentiate(구별)', k: '구별 어려움', kind: '그대로 맞음', keep: '정보와 오정보' }],
        4: [{ from: 'only to have their work', to: 'challenged(도전받음)', k: '실망스러운 결과', kind: '그대로 맞음', keep: '과학자의 좌절' }],
      },
    },
  },
  case_line: { cue: '대중이 과학자와 도전자에게 equal credibility 를 주니 전문성이 무시당해, 좌절은 줄지 않고 더 커져야 한다', evidence: [5], quotes: ['equal credibility'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「인터넷 이야기라 쉬운데 밑줄이 다 맞아 보여요.」 이랬죠? // 누구 입장인지 잡으면 보여요.', '여러분, 이 글은 인터넷에서 누구나 아무 주제로 말할 수 있다는 것의 그늘을 다뤄요.', '그리고 그걸 가장 답답해하는 사람들의 입장으로 끝나요.']),
        cue('intro', 'ability', ['밑줄 낱말을 반대말로 바꿔 읽고, 앞뒤 흐름이 더하는 쪽인지 빼는 쪽인지 대요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '밑줄 낱말을 판단할 때 잡을 것은?', options: ['누구 입장에서 쓴 글인지', '낱말의 철자'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:4', ['과학자들 이야기로 가요. 평생 연구했는데, 몇 분 경험한 사람에게 도전받아요. 답답하죠.'], 700),
        cue('evidence', 'sentence:5', ['다음 문장은 그 좌절에 then 으로 한 가지를 더해요. 무슨 사실이에요? //', en('are awarded equal credibility'), '대중이 둘을 똑같이 믿어 준대요.'], 700),
        cue('evidence', 'answer', ['전문성이 무시당하는 일이 하나 더 생긴 거예요. 그러면 좌절이 줄까요, 커질까요? // 커져요.', '밑줄 diminished 는 반대로 놓였어요. heightened 쪽이어야 해요.', line(E, 'M2309#30')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '대중의 반응이 적힌 문장을 짚어 보세요', accept: [5] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「자격이라는 말이 왜 나오지?」', '일 번 고른 친구들, 이랬죠.', '앞을 봐요.', en('regardless of their'), '상관없이라는 말이에요. 누구나 자격과 상관없이 의견을 낸대요.'], 600),
          cue('eliminate', 'reject:1', ['유치원 교사가 의료 조언을 하는 예가 바로 자격을 안 따지는 모습이에요.', 'regardless of 뒤에는 따지지 않는 기준이 와요. 그 기준이 예시와 맞는지 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['자격과 상관없이 말한다, 예시와 맞아요.', 'regardless of 뒤 기준을 봐요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「규제가 막는다? 규제가 없다면서요?」', '이 번 고른 친구들, 이랬죠. no 와 막는다가 겹쳐 헷갈렸어요.', '막는 규제가 없다는 말이에요. 그러니 누구나 조언할 수 있죠.'], 600),
          cue('eliminate', 'reject:2', ['After all 로 앞 문장의 이유를 대요. 흐름이 맞아요.', 'no 와 함께 쓰인 밑줄은 둘을 합쳐 한 뜻으로 읽고 앞 문장과 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['막는 규제가 없으니 누구나 조언해요.', 'no 와 합쳐 읽어요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「구별한다는 말이 너무 평범해요.」', '삼 번 고른 친구들, 이랬죠.', 'As a result 뒤를 봐요. 오정보가 정보처럼 퍼진대요. 그러면 둘을 가르기 쉬울까요?'], 600),
          cue('eliminate', 'reject:3', ['not always easy, 늘 쉽지는 않대요. 구별이 어렵다는 말이 흐름과 맞아요.', 'the two 가 나오면 그 둘이 무엇인지 앞에서 찾아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['정보와 오정보를 구별하기 어려워요.', 'the two 를 앞에서 찾아요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', ['「도전받는다, 좋은 뜻 아닌가요?」', '사 번 고른 친구들, 이랬죠. 도전을 응원으로 읽었어요.', 'only to 가 있어요. 결국 그렇게 되고 만다는 실망스러운 결과예요.'], 600),
          cue('eliminate', 'reject:4', ['평생 연구가 몇 분 경험한 사람에게 반박당해요. 답답한 일이라 맞아요.', 'only to 뒤 밑줄은 실망스러운 쪽인지 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['평생 연구가 반박당하는 실망스러운 일이에요.', 'only to 뒤는 실망 쪽이에요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
