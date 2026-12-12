// scripts/csat/bundle-drain/fast/2017/gen.cjs — 2017 수능 25 · 26 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = '2017'
const items = {}

items['2017#25'] = {
  type_id: 'R-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '장소', choice: '①', text: 'a small town near Prague — 근교 작은 마을' },
        { k: '장소', choice: '②', text: 'University of Prague 의 영화 학교' },
        { k: '행동', choice: '③', text: '미국으로 이주해 계속 영화를 만듦' },
        { k: '대상', choice: '④', text: 'Amadeus 도 감독 — 감독상 포함 오스카 여덟' },
        { k: '주체', choice: '⑤', text: 'With Jan Novák — 함께 씀', off: true },
      ],
      content: '선지 내용 — 자서전을 혼자 썼다고 했지만, 지문은 Jan Novák 과 함께 썼다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [8],
    lureSpots: { 1: [1], 2: [3], 3: [5], 4: [7] },
    lureHow: {
      1: 'Prague 가까운 작은 마을에서 자랐다는 말이 near 까지 그대로라 맞는 진술이다',
      2: 'Prague 대학교 안의 영화 학교에서 공부했으니 대학교에서 영화를 공부했다는 말이 맞다',
      3: '미국으로 옮겨 간 뒤에도 영화를 계속 만들었다는 말이 그대로라 맞는 진술이다',
      4: '그가 감독한 Amadeus 가 감독상을 포함한 오스카 여덟 개를 휩쓸어 맞는 진술이다',
    },
    frame: '함께 한 사람이 지워진 진술',
    cue: '자서전 문장 첫머리 With Jan Novák 이 공동 저자를 밝힌다',
    pairs: {
      answer: [
        { from: 'Forman wrote his autobiography', to: '자서전을 집필 — 같음', k: '행동' },
        { from: 'With Jan Novák', to: '단독으로 — 함께 쓴 사람이 지워짐', k: '주체' },
      ],
      lures: {
        1: [{ from: 'a small town near Prague', to: 'Prague 근교 작은 마을', k: '장소', kind: '참 진술', keep: 'near' }],
        2: [{ from: 'the University of Prague', to: 'Prague 대학교', k: '장소', kind: '참 진술', keep: '영화 공부' }],
        3: [{ from: 'continued to make films', to: '계속 영화를 만듦', k: '행동', kind: '참 진술', keep: '미국 이주' }],
        4: [{ from: 'including one for best director', to: '감독상 수상', k: '대상', kind: '참 진술', keep: 'Amadeus' }],
      },
    },
  },
  case_line: { cue: '자서전 문장이 With Jan Novák 으로 시작해 함께 쓴 사람이 있으니, 혼자 썼다는 말이 어긋난다', evidence: [8], quotes: ['With Jan Novák'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「영화감독 이야기, 상 받은 얘기만 눈에 들어와요.」 이랬죠? // 일치 문제는 화려한 말보다 성분이에요.', '여러분, 이 글은 한 감독이 자란 곳, 공부, 이주, 대표작, 자서전을 차례로 말해요.']),
        cue('intro', 'ability', ['선지 하나를 읽으면 그 이야기가 있는 문장으로 가서, 누가 했는지와 무엇을 했는지를 따로 대요.', '문장 첫머리의 짧은 구도 성분이에요. 건너뛰지 말아요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '문장 첫머리의 짧은 구는 어떻게 다뤄요?', options: ['성분으로 보고 선지와 대기', '꾸밈말로 보고 건너뛰기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:8', ['자서전 문장으로 가요. 무엇을 썼어요? // 자서전이에요. 제목도 선지와 같아요.', '그런데 문장이 뭘로 시작해요? //', en('With Jan Novák'), '다른 사람과 함께였어요.'], 700),
        cue('evidence', 'sentence:8', ['선지는 혼자 집필했다고 해요. 쓴 책은 맞고 쓴 사람 수가 바뀌었어요.', '주어 Forman 만 보고 with 구를 건너뛰면 혼자 쓴 걸로 읽혀요.'], 700),
        cue('evidence', 'answer', ['혼자, 함께 같은 말은 주어 자리 밖에 숨어 있어요. 문장 처음부터 끝까지 사람 이름을 다 세어요.', line(E, '2017#25')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '자서전 이야기가 있는 문장을 짚어 보세요', accept: [8] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「Prague 에서 자랐나, 근교에서 자랐나.」', '일 번 고른 친구들, 이랬죠. 도시와 근교를 갈라 읽지 못했어요.', '자란 곳 문장을 봐요.', en('a small town near Prague'), 'near 가 근교예요.'], 600),
          cue('eliminate', 'reject:1', ['작은 마을도 선지에 그대로 있어요.', '장소 선지는 도시 이름 앞뒤의 near, in 같은 말을 함께 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['Prague 가까운 작은 마을, near 가 근교예요.', '장소는 전치사까지 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:3', ['「대학교가 아니라 영화 학교 아니었어요?」', '이 번 고른 친구들, 이랬죠. 선지에 영화 학교가 빠져서 의심했어요.', '공부한 곳은 Prague 대학교 안의 영화 학교예요.'], 600),
          cue('eliminate', 'reject:2', ['대학교 안 학교라 대학교에서 영화를 공부했다는 말도 맞아요.', '선지가 말을 줄였으면 줄인 뒤에도 뜻이 맞는지 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['Prague 대학교의 영화 학교, 대학교에서 공부한 게 맞아요.', '줄인 말도 뜻으로 대요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:5', ['「미국에 가서 영화를 그만둔 건 아닐까?」', '삼 번 고른 친구들, 이랬죠. 이주 이야기가 짧아 지나쳤어요.', '이주 문장을 봐요.', en('continued to make films'), '계속 만들었대요.'], 600),
          cue('eliminate', 'reject:3', ['뒤 문장들도 미국에서 만든 영화로 상을 받았다고 이어 가요.', '짧은 문장은 다음 문장이 받아 주는지도 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['미국으로 옮겨 영화를 계속 만들었어요.', '다음 문장이 받아 줘요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:7', ['「감독상은 다른 영화로 받은 거 아닌가?」', '사 번 고른 친구들, 이랬죠. 앞 영화가 다섯 개 부문을 다 받았다는 말이 남았어요.', 'Amadeus 문장을 봐요. 그가 감독했고 오스카 여덟 개를 휩쓸었어요.'], 600),
          cue('eliminate', 'reject:4', ['그 여덟 가운데 감독상이 들어 있어요.', en('including one for best director'), '상 선지는 어느 작품, 어느 부문인지 두 칸을 함께 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['Amadeus 의 오스카 여덟에 감독상이 있어요.', '작품과 부문을 함께 대요.'], 400)),
      },
    },
  },
}

items['2017#26'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '때', choice: '①', text: '주중 10:00 – 5:00 · 주말 11:00 – 3:00' },
        { k: '대상', choice: '②', text: 'photographs submitted by students' },
        { k: '조건', choice: '③', text: 'All exhibits are for sale', off: true },
        { k: '조건', choice: '④', text: 'Taking photos is allowed' },
        { k: '대상', choice: '⑤', text: 'Free snacks at the cafeteria' },
      ],
      content: '선지 내용 — 전시품이 판매되지 않는다고 했지만, 안내문은 모두 판매한다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [3],
    lureSpots: { 1: [0, 1], 2: [2], 4: [3], 5: [3] },
    lureHow: {
      1: '주중은 오전 10시부터 오후 5시, 주말은 오전 11시부터 오후 3시라 시간이 달라 맞는 진술이다',
      2: '그림 · 도자기 · 사진 모두 학생이 낸 작품이라 학생이 낸 사진이 전시된다는 말이 맞다',
      4: '전시장 안 사진 촬영이 허용된다는 줄이 그대로라 맞는 진술이다',
      5: '카페테리아에서 간식을 무료로 준다는 줄이 그대로라 맞는 진술이다',
    },
    frame: '술어의 긍정 · 부정이 뒤집힌 진술',
    cue: 'All exhibits are for sale — 모두 판매하고 수익은 기부한다',
    pairs: {
      answer: [
        { from: 'All exhibits', to: '모든 전시품 — 같음', k: '대상' },
        { from: 'are for sale', to: '판매되지 않는다 — 반대', k: '극성' },
      ],
      lures: {
        1: [{ from: 'Monday － Friday', to: '주중과 주말 시간이 다름', k: '때', kind: '참 진술', keep: '개장 시간' }],
        2: [{ from: 'submitted by students', to: '학생이 출품한 사진', k: '대상', kind: '참 진술', keep: '전시' }],
        4: [{ from: 'Taking photos is allowed', to: '사진 촬영 허용', k: '조건', kind: '참 진술', keep: '전시회장 안' }],
        5: [{ from: 'Free snacks', to: '간식 무료', k: '대상', kind: '참 진술', keep: '카페테리아' }],
      },
    },
  },
  case_line: { cue: '전시품은 모두 for sale 이고 그 돈은 자선 단체로 가니, 팔지 않는다는 말과 반대다', evidence: [3], quotes: ['for sale'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「무료라는 말이 많이 나오니 다 공짜겠지.」 이랬죠? // 무엇이 무료인지 줄마다 달라요.', '여러분, 이 안내문은 기간과 장소, 시간, 그리고 점으로 시작하는 세부 줄로 되어 있어요.']),
        cue('intro', 'ability', ['선지를 읽으면 그 말이 있는 줄을 찾고, 대상과 조건을 하나씩 대요.', 'free 가 나오면 입장인지, 간식인지, 작품인지 꼭 붙여 읽어요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: 'free 가 나오면 무엇을 확인해요?', options: ['무엇이 무료인지', 'free 가 몇 번 나오는지'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:3', ['세부 줄 가운데 전시품 이야기를 찾아요. 전시품은 어떻게 된대요? //', en('All exhibits are for sale'), '모두 팔아요. 번 돈은 자선 단체에 기부하고요.'], 700),
        cue('evidence', 'sentence:3', ['선지는 모든 전시품이 판매되지 않는대요. 대상은 같고 판다, 안 판다가 뒤집혔어요.', '바로 다음 줄 free to all 은 입장 이야기예요. 작품이 공짜라는 말이 아니에요.'], 700),
        cue('evidence', 'answer', ['무료 입장을 작품과 묶어 읽으면 판매가 없는 것처럼 느껴져요. 돈이 자선 단체로 간다는 뒷말도 판매가 있다는 증거예요.', line(E, '2017#26')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '전시품 판매가 적힌 곳을 짚어 보세요', accept: [3] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「시간이 두 줄인데 어느 게 주말이지?」', '일 번 고른 친구들, 이랬죠. 괄호가 시간 뒤에 붙어서 헷갈렸어요.', '오전 10시부터 오후 5시 뒤에 월요일부터 금요일이 붙어요.'], 600),
          cue('eliminate', 'reject:1', ['오전 11시부터 오후 3시 뒤에는 토요일과 일요일이 붙어요. 두 시간이 달라요.', '시간표에 괄호가 있으면 괄호가 앞 시간에 붙는지 뒤에 붙는지부터 정해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['주중과 주말 시간이 달라요.', '괄호가 어느 시간에 붙는지 봐요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「학생 작품은 그림이랑 도자기 아니었나?」', '이 번 고른 친구들, 이랬죠. 사진은 따로라고 봤어요.', '전시 줄을 봐요. 그림, 도자기, 사진 셋을 묶고 그 뒤에 학생이 냈다고 붙였어요.'], 600),
          cue('eliminate', 'reject:2', ['꾸밈말이 셋 모두에 걸리니 사진도 학생 작품이에요.', '목록 뒤 꾸밈말은 목록 전체에 걸리는지 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['그림, 도자기, 사진 모두 학생이 냈어요.', '목록 뒤 꾸밈말은 전체에 걸려요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:3', ['「미술 전시면 촬영 금지 아닌가?」', '사 번 고른 친구들, 이랬죠. 전시장은 찍으면 안 된다는 짐작이요.', '세부 줄을 봐요.', en('Taking photos is allowed'), '허용이에요.'], 600),
          cue('eliminate', 'reject:4', ['장소도 전시회장 안이에요. 선지와 같아요.', '허용, 금지 선지는 allowed, not 같은 말로만 판단해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['전시회장 안 사진 촬영이 허용돼요.', '허용은 allowed 로만 판단해요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:3', ['「간식이 무료인지, 입장이 무료인지 섞였어요.」', '오 번 고른 친구들, 이랬죠. free 가 두 번 나와서요.', '간식 줄을 봐요. 카페테리아에서 간식을 무료로 준대요.'], 600),
          cue('eliminate', 'reject:5', ['장소도, 무료도 선지 그대로예요.', 'free 가 여러 번 나오면 줄마다 무엇이 무료인지 따로 적어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['카페테리아 간식이 무료예요.', 'free 는 줄마다 따로 봐요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
