// scripts/csat/bundle-drain/fast/M2206/gen.cjs — 2022학년도 6월 모평 25 · 26 · 27 · 42 · 45 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다. 45 는 세트(43~45)의 다른 문항 판정(단락 순서 · 지칭)을 말하지 않는다.
// open 첫 문장 자리는 voice.cjs 가 채운다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = 'M2206'
const items = {}

items['M2206#25'] = {
  type_id: 'R-CHART',
  note: {
    typeScene: {
      kind: 'calc',
      source: 'chart',
      rows: [
        { choice: '18-29 종이책 74 · 넷 중 최고', cat: '종이책 · 네 연령대', unit: '비율', value: '74 · 65 · 59 · 63', how: '74 가 가장 크다 — 맞다' },
        { choice: '종이책 50-64 > 65 이상', cat: '종이책 · 두 막대', unit: '비율', value: '59 · 63', how: '59 < 63 — 비교가 반대', off: true },
        { choice: '전자책 18-29 34 · 65 이상 20 미만', cat: '전자책 · 두 막대', unit: '비율', value: '34 · 17', how: '17 은 20 아래 — 맞다' },
        { choice: '모든 연령대 전자책 > 오디오북', cat: '전자책 · 오디오북 · 네 쌍', unit: '비율', value: '34>23 · 28>27 · 22>16 · 17>8', how: '네 쌍 모두 성립 — 맞다' },
        { choice: '오디오북 최고는 30-49', cat: '오디오북 · 네 막대', unit: '비율', value: '23 · 27 · 16 · 8', how: '27 이 가장 크다 — 맞다' },
      ],
      content: '종이책 막대는 50-64 가 59, 65 이상이 63 인데 앞쪽이 더 높다고 했다 — 범주는 맞고 비교 방향만 바뀌었다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    roles: ['intro', 'claim', 'claim', 'claim', 'claim', 'claim'],
    evidence: [2],
    lureSpots: { 1: [1], 3: [3], 4: [4], 5: [5] },
    lureHow: {
      1: '18-29 종이책 막대가 74 이고 나머지 65 · 59 · 63 이 모두 작아 맞는 진술이다',
      3: '18-29 전자책은 34, 65 이상 전자책은 17 이라 20 아래가 맞는 진술이다',
      4: '전자책과 오디오북을 네 연령대 모두 대면 전자책이 늘 높다 — 30-49 의 28 대 27 도 성립한다',
      5: '오디오북 막대 23 · 27 · 16 · 8 가운데 30-49 의 27 이 가장 커 맞는 진술이다',
    },
    frame: '범주는 맞고 비교 방향만 바뀐 진술',
    cue: '종이책 50-64 는 59, 65 이상은 63 — 뒤쪽이 더 높다',
    pairs: {
      answer: [
        { from: 'read a print book', to: '종이책 막대 — 같은 범주', k: '범주' },
        { from: 'group was higher', to: '59 < 63 — 방향이 반대', k: '어긋난 값' },
      ],
      lures: {
        1: [{ from: 'the highest among the four', to: '74 가 최대', k: '순위', kind: '참 진술', keep: '종이책' }],
        3: [{ from: 'below 20', to: '17', k: '경계', kind: '참 진술', keep: '65 이상 전자책' }],
        4: [{ from: 'In all age groups', to: '네 쌍 모두', k: '비교', kind: '참 진술', keep: '전자책 > 오디오북' }],
        5: [{ from: 'had the highest percentage', to: '27 이 최대', k: '순위', kind: '참 진술', keep: '오디오북' }],
      },
    },
  },
  case_line: { cue: '종이책 막대는 50-64 가 59, 65 이상이 63 이라, 50-64 가 더 높다는 비교가 거꾸로다', evidence: [2], quotes: ['read a print book'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 도표는 네 연령대마다 종이책, 전자책, 오디오북 세 막대를 나란히 세워요.', '막대가 열두 개예요.']),
        cue('intro', 'ability', ['선지가 어느 책 형태인지 먼저 정하고, 그 형태 막대 값만 연령대별로 꺼내요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '두 연령대를 비교한 선지에서 먼저 할 일은?', options: ['책 형태를 정하고 두 값 꺼내기', '가장 긴 막대 찾기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:2', ['이 선지는 어느 형태예요? //', en('read a print book'), '종이책이에요.'], 700),
        cue('evidence', 'sentence:2', ['50-64 종이책 막대는 59 예요. 65 이상은요? // 63 이에요.', '59 가 더 작아요. 그런데 선지는 50-64 쪽이 higher 래요.'], 700),
        cue('evidence', 'answer', ['나이가 많을수록 줄어들 거라는 짐작이 끼면 숫자를 안 보고 넘어가요. 이 막대는 다시 올라가요.', '74, 65, 59 로 내려오다 63 으로 꺾여요.', line(E, 'M2206#25')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '종이책 두 연령대를 비교한 진술을 짚어 보세요', accept: [2] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「74 가 최고라고? 30-49 도 높았던 것 같은데.」', '일 번 고른 친구들, 이랬죠.', '종이책 막대 넷을 연령대 순서대로 봐요. 74, 65, 59, 63 이에요. 가장 높은 막대가 맨 앞에 서 있어요.'], 600),
          cue('eliminate', 'reject:1', ['74 가 가장 커요. 값도 순위도 맞아요. 30-49 는 65 라 9 나 낮아요.', 'the highest 가 보이면 같은 형태 막대를 모두 줄 세워요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['종이책은 18-29 의 74 가 최고예요.', '같은 형태를 줄 세워요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「65 이상 전자책이 20 근처였는데, 아래였나 위였나.」', '삼 번 고른 친구들, 이랬죠.', '65 이상 전자책 막대는 17 이에요. 18-29 는 34 고요. 두 값이 두 배 가까이 벌어져 있어요.'], 600),
          cue('eliminate', 'reject:3', ['17 은 20 아래라 below 가 맞아요. 34 라는 앞 값도 18-29 전자책 막대 그대로예요.', 'While 로 이은 두 주장은 둘 다 따로 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['65 이상 전자책은 17, 20 아래예요.', '두 주장을 따로 대요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', ['「모든 연령대라니, 하나쯤은 뒤집히지 않을까.」', '사 번 고른 친구들, 이랬죠. 30-49 가 아슬해 보였어요.', '네 쌍을 다 대요. 34 대 23, 28 대 27, 22 대 16, 17 대 8.'], 600),
          cue('eliminate', 'reject:4', ['28 대 27 이 겨우 1 차이지만 전자책이 높아요. 네 번 다 성립해요. 눈으로만 보면 같아 보이는 쌍이에요.', 'In all 이 보이면 가장 아슬한 쌍까지 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['네 연령대 모두 전자책이 높아요.', '가장 아슬한 쌍까지 대요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:5', ['「젊은 쪽이 다 최고일 텐데, 30-49 라고?」', '오 번 고른 친구들, 이랬죠. 종이책과 전자책은 18-29 가 최고였으니까요.', '오디오북 막대만 봐요. 23, 27, 16, 8 이에요.'], 600),
          cue('eliminate', 'reject:5', ['27 이 가장 커요. 형태가 바뀌면 최고 연령대도 바뀔 수 있어요.', '최고를 묻는 선지는 그 형태 막대만 줄 세워요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['오디오북은 30-49 가 최고예요.', '그 형태만 줄 세워요.'], 400)),
      },
    },
  },
}

items['M2206#26'] = {
  type_id: 'R-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '대상', choice: '①', text: 'famous for his distinctive running style' },
        { k: '때', choice: '②', text: 'While working in a shoe factory' },
        { k: '행동', choice: '③', text: 'breaking Olympic records in each', off: true },
        { k: '대상', choice: '④', text: 'who was an Olympic gold medalist' },
        { k: '행동', choice: '⑤', text: 'gave Clarke one of his gold medals' },
      ],
      content: '선지 내용 — Helsinki 올림픽에서 기록을 깨지 못했다고 했지만, 지문은 세 종목 모두 올림픽 기록을 깼다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [4],
    lureSpots: { 1: [1], 2: [2], 4: [5], 5: [7, 8] },
    lureHow: {
      1: '독특한 달리기 스타일로도 유명했다는 말이 그대로라 맞는 진술이다',
      2: '신발 공장에서 일하던 중 1,500 미터 경주에 나갔다고 해 공장에서 일한 적이 있다는 말이 맞는 진술이다',
      4: '아내 Dana Zátopková 역시 올림픽 금메달리스트였다 — who 는 바로 앞 Dana 를 받아 맞는 진술이다',
      5: '대회가 끝난 뒤 자기 금메달 하나를 Clarke 에게 선물해 맞는 진술이다',
    },
    frame: '대회는 맞고 결과의 극성만 뒤집힌 진술',
    cue: 'breaking Olympic records in each — 세 종목 모두 깼다',
    pairs: {
      answer: [
        { from: 'At the 1952 Olympic Games', to: '1952 Helsinki — 같음', k: '때' },
        { from: 'breaking Olympic records', to: '깨지 못했다 — 반대', k: '행동' },
      ],
      lures: {
        1: [{ from: 'distinctive running style', to: '독특한 스타일', k: '대상', kind: '참 진술', keep: '유명' }],
        2: [{ from: 'working in a shoe factory', to: '신발 공장', k: '때', kind: '참 진술', keep: '일한 적' }],
        4: [{ from: 'who was an Olympic gold medalist', to: '금메달리스트 아내', k: '대상', kind: '참 진술', keep: 'Dana' }],
        5: [{ from: 'one of his gold medals', to: '금메달 하나', k: '행동', kind: '참 진술', keep: 'Clarke' }],
      },
    },
  },
  case_line: { cue: '1952 Helsinki 에서 세 종목을 이기며 각각 올림픽 기록을 깼다고 해, 깨지 못했다는 말과 반대다', evidence: [4], quotes: ['breaking Olympic records in each'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 글은 장거리 달리기 선수의 경력과 성품을 차례로 소개해요.']),
        cue('intro', 'ability', ['선지 하나마다 대회, 결과, 사람을 지문 문장과 대요.', '분사구가 문장 끝에 붙어 있으면 그 결과까지 읽어요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '문장 끝 분사구는 어떻게 읽어요?', options: ['결과 하나로 함께 대기', '꾸밈이니 건너뛰기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:4', ['1952 Helsinki 대회예요. 금메달은 몇 개예요? // 셋, 5,000 미터, 10,000 미터, 마라톤이에요.', '장거리 종목 셋을 한 대회에서 다 이긴 거예요.'], 700),
        cue('evidence', 'sentence:4', ['문장 끝을 봐요. 기록은 어떻게 됐어요? //', en('breaking Olympic records in each'), '종목마다 올림픽 기록을 깼대요.'], 700),
        cue('evidence', 'answer', ['선지는 기록을 깨지 못했대요. 대회는 같고 결과만 뒤집었어요.', line(E, 'M2206#26')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: 'Helsinki 대회 이야기를 짚어 보세요', accept: [4] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「성적으로 유명했지, 스타일로도?」', '일 번 고른 친구들, 이랬죠.', 'also 문장을 봐요. 독특한 달리기 스타일로도 유명했대요.'], 600),
          cue('eliminate', 'reject:1', ['선지와 같아요. also 는 앞 이야기에 하나를 더 얹어요.', '첫머리 소개 문장도 근거가 돼요. 건너뛰지 않아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['독특한 스타일로도 유명했어요.', 'also 는 하나를 더 얹어요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「공장 이야기가 진짜 있었나?」', '이 번 고른 친구들, 이랬죠. 경주 이야기에 묻혀서요.', 'While 절을 봐요. 신발 공장에서 일하는 동안 경주에 나갔대요.'], 600),
          cue('eliminate', 'reject:2', ['공장에서 일한 적이 있다는 선지와 맞아요.', 'While 절은 배경이지만 사실이에요. 선지 근거가 될 수 있어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['신발 공장에서 일했어요.', 'While 절도 사실이에요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:5', ['「금메달리스트는 그 사람 본인 아니에요?」', '사 번 고른 친구들, 이랬죠. too 가 걸렸어요.', 'who 는 바로 앞 Dana Zátopková 를 받아요. 아내도 금메달리스트였다는 거예요.'], 600),
          cue('eliminate', 'reject:4', ['too 는 남편처럼 아내도라는 뜻이에요. 결혼 상대와 그 설명이 모두 선지대로예요.', 'who 는 바로 앞 이름부터 받아 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['아내도 금메달리스트였어요.', 'who 는 바로 앞 이름이에요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:8', ['「Clarke 는 금메달이 없었다잖아요. 그런데 받았다고?」', '오 번 고른 친구들, 이랬죠.', '한 번도 못 땄기 때문에 받은 거예요. 대회 뒤 자기 금메달 하나를 선물했대요.'], 600),
          cue('eliminate', 'reject:5', ['준 사람, 받은 사람, 물건이 선지와 같아요.', 'never 문장이 다음 일을 막는지, 이유가 되는지 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['자기 금메달 하나를 Clarke 에게 줬어요.', 'never 가 이유인지 봐요.'], 400)),
      },
    },
  },
}

items['M2206#27'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '조건', choice: '①', text: 'The fee includes cheese tasting and making' },
        { k: '때', choice: '②', text: 'Sign up … by June 30' },
        { k: '때', choice: '③', text: '10:00 a.m.: Watch a video' },
        { k: '숫자', choice: '④', text: 'a cheese-shaped key chain for 15' },
        { k: '조건', choice: '⑤', text: 'No photography is allowed', off: true },
      ],
      content: '선지 내용 — 공장 안에서 허용된다고 했지만, 안내문은 No 로 금지한다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [4],
    lureSpots: { 1: [3], 2: [3], 3: [4], 4: [4] },
    lureHow: {
      1: '참가비에 치즈 맛보기와 만들기가 포함된다고 해 맞는 진술이다',
      2: '투어 신청은 6월 30일까지 웹사이트에서 한다고 해 맞는 진술이다',
      3: '오전 10시 일정이 공장 역사 비디오 보기라 맞는 진술이다',
      4: '참가자는 치즈 모양 열쇠고리를 15 달러에 살 수 있어 대상 · 물건 · 가격이 모두 맞는 진술이다',
    },
    frame: '장소는 맞고 허용 · 금지만 뒤집힌 진술',
    cue: '문장 맨 앞 No 가 금지를 만든다',
    pairs: {
      answer: [
        { from: 'inside the factory', to: '공장 안 — 같음', k: '장소' },
        { from: 'No photography is allowed', to: '허용 — 반대', k: '조건' },
      ],
      lures: {
        1: [{ from: 'The fee includes', to: '비용 포함', k: '조건', kind: '참 진술', keep: '맛보기 · 만들기' }],
        2: [{ from: 'by June 30', to: '6월 30일까지', k: '때', kind: '참 진술', keep: '신청' }],
        3: [{ from: 'Watch a video', to: '비디오 보기', k: '때', kind: '참 진술', keep: '10시' }],
        4: [{ from: 'cheese-shaped key chain', to: '치즈 모양 열쇠고리', k: '숫자', kind: '참 진술', keep: '15 달러' }],
      },
    },
  },
  case_line: { cue: '참고 칸 둘째 항목은 맨 앞 No 로 공장 안 행위를 막아, 허용된다는 말과 극성이 반대다', evidence: [4], quotes: ['No photography is allowed'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 안내문은 참가, 투어 일정, 참고 세 칸으로 나뉘어요.', '참고 칸에는 할 수 있는 일과 할 수 없는 일이 섞여 있어요. 휴무일도 거기 있어요.']),
        cue('intro', 'ability', ['선지가 허용을 말하면 안내문 그 줄 맨 앞이 can 인지 No 인지 확인해요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '허용 · 금지 선지를 확인하는 곳은?', options: ['그 줄 맨 앞 can 또는 No', '줄 끝 장소 이름'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:4', ['참고 칸을 봐요. 첫 줄은 can buy, 살 수 있대요.', '열쇠고리 다음 줄은 맨 앞이 뭐예요? //'], 700),
        cue('evidence', 'sentence:4', [en('No photography is allowed'), 'No 예요. 공장 안에서는 금지래요.', '선지는 허용된대요. 장소는 같고 허용과 금지만 뒤집혔어요.'], 700),
        cue('evidence', 'answer', ['바로 위 줄이 can 이라 그 흐름을 이어 읽기 쉬워요. 공장 안이라는 장소가 맞으니 더 그래요.', line(E, 'M2206#27')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '참고 칸이 있는 곳을 짚어 보세요', accept: [4] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:3', ['「만들기는 따로 돈 내는 거 아니에요?」', '일 번 고른 친구들, 이랬죠.', '참가 칸을 봐요. 비용에 맛보기와 만들기가 포함된대요.'], 600),
          cue('eliminate', 'reject:1', ['includes 뒤에 making 이 있어요. 맛보기와 만들기 둘 다 참가비 안에 들어 있어요.', '세 살 이하는 무료라는 말도 같은 칸이에요.', '포함 선지는 includes 뒤 목록을 끝까지 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['비용에 만들기가 포함돼요.', 'includes 뒤를 끝까지 읽어요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:3', ['「신청 기한이 있었나? 날짜를 못 봤어요.」', '이 번 고른 친구들, 이랬죠.', '참가 칸 마지막 줄을 봐요. 웹사이트에서 by June 30, 6월 30일까지래요.'], 600),
          cue('eliminate', 'reject:2', ['기한이 선지와 같아요. 신청하는 곳은 웹사이트예요.', 'by 뒤 날짜는 마감이에요. 선지 날짜와 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['신청은 6월 30일까지예요.', 'by 뒤는 마감이에요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:4', ['「역사 비디오가 10시였나 10시 반이었나.」', '삼 번 고른 친구들, 이랬죠. 시각이 셋이라서요.', '투어 일정 칸을 봐요. 10시는 비디오, 10시 반은 공장 투어와 맛보기예요.'], 600),
          cue('eliminate', 'reject:3', ['공장 역사 비디오를 보는 일정이 10시에 있어요. 선지 내용 그대로예요.', '시각마다 활동 이름을 한 쌍씩 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['10시에 역사 비디오를 봐요.', '시각과 활동을 짝지어요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', ['「열쇠고리 값이 참가비랑 섞였나?」', '사 번 고른 친구들, 이랬죠. 숫자가 여럿이라서요.', '참고 칸 첫 줄을 봐요. 치즈 모양 열쇠고리를 15 달러에 살 수 있대요.'], 600),
          cue('eliminate', 'reject:4', ['참가비 30 과 10 은 다른 칸이에요. 물건과 가격이 선지와 맞아요.', '가격 선지는 물건 이름과 숫자를 한 쌍으로 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['열쇠고리는 15 달러예요.', '물건과 숫자를 짝지어요.'], 400)),
      },
    },
  },
}

items['M2206#42'] = {
  type_id: 'X-VOCAB',
  note: {
    typeScene: { kind: 'vocab', clues: ['the strength of the notion', 'it can adapt to meet', 'modern notions of private'], need: '현대 개념에선 경계를 정하기가 어려워진다', word: 'easier', says: '더 쉬운', swap: '더 어려운' },
    roles: ['frame', 'frame', 'point', 'point', 'case', 'case', 'case', 'case', 'case', 'case', 'case', 'case', 'point'],
    evidence: [3],
    support: [2],
    lureSpots: { 1: [1], 3: [5], 4: [8], 5: [11] },
    lureHow: {
      1: '앞 문장도 다른 권리에 의한 제한, 이 문장도 범죄 예방 · 공중 보건에 의한 제한이라 similarly 가 맞다 — 바르게 쓰인 낱말',
      3: '허락 없이 퍼지면 안 된다는 주장이고 뒤에서 restricting circulation 으로 되받아 circulated 가 맞다 — 바르게 쓰인 낱말',
      4: 'from 뒤는 가족 · 집 · 서신을 지켜야 할 침해라 interference 가 맞다 — 바르게 쓰인 낱말',
      5: '최근 기술이 새 위협을 제기하고 뒤 문장이 those challenges 로 받으니 pose 가 맞다 — 바르게 쓰인 낱말',
    },
    frame: '적응한다는 강점 앞에서 경계가 분명해진다고 했다',
    pairs: {
      answer: [
        { from: 'modern notions of private', to: '현대적 개념으로 옮김', k: '전환' },
        { from: 'it can adapt to meet', to: '경계가 고정되지 않음', k: '뒤 평가' },
        { from: 'easier', to: '더 어려운 쪽이어야', k: '거꾸로 놓인 낱말' },
      ],
      lures: {
        1: [{ from: 'restricted by the general interest', to: 'similarly(마찬가지로)', k: '같은 종류 제한', kind: '그대로 맞음', keep: '앞 문장' }],
        3: [{ from: 'restricting circulation', to: 'circulated(유포되다)', k: '되받음', kind: '그대로 맞음', keep: '허락 없이' }],
        4: [{ from: 'protect the family, home', to: 'interference(간섭)', k: '막을 대상', kind: '그대로 맞음', keep: 'from' }],
        5: [{ from: 'to meet those challenges', to: 'pose(제기하다)', k: '되받음', kind: '그대로 맞음', keep: '새 위협' }],
      },
    },
  },
  case_line: { cue: '바로 뒤에서 이것을 적응할 수 있다는 강점이라 하니, 현대 개념에선 경계를 정하기가 쉬워지는 게 아니라 어려워져야 한다', evidence: [3], quotes: ['it can adapt to meet'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 글은 사생활 권리가 어디까지 미치는지, 그 경계가 시대에 따라 어떻게 움직이는지 이야기해요.']),
        cue('intro', 'ability', ['밑줄 낱말을 반대말로 바꿔 읽고, 바로 뒤 문장이 This 로 그 말을 어떻게 평가하는지 대요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '밑줄 문장 바로 뒤에 This 가 오면 볼 것은?', options: ['This 의 평가가 밑줄과 맞물리는지', 'This 를 건너뛰기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:2', ['재산 중심 개념에서 현대적 개념으로 옮겨 가요.', en('modern notions of private'), '사생활과 가족생활이라는 넓은 개념이에요. 그러면 권리의 경계는요? //'], 700),
        cue('evidence', 'sentence:3', ['바로 뒤 This 문장을 봐요.', en('it can adapt to meet'), '변화에 맞춰 적응할 수 있다는 게 강점이래요.', '적응한다는 건 경계가 고정돼 있지 않다는 뜻이에요. 정하기 어렵다는 쪽이죠.'], 700),
        cue('evidence', 'answer', ['밑줄은 더 쉬워진대요. 경계가 분명하면 적응한다는 강점과 이어지지 않아요.', line(E, 'M2206#42')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '강점을 평가한 문장을 짚어 보세요', accept: [3] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「마찬가지로? 앞 문장이랑 뭐가 같아요?」', '일 번 고른 친구들, 이랬죠.', '앞 문장은 표현의 자유와 정보권이 사생활을 제한한다고 했어요.'], 600),
          cue('eliminate', 'reject:1', ['이 문장은 범죄 예방과 공중 보건이 제한한대요. 둘 다 다른 이익에 의한 제한이에요.', 'similarly 는 앞뒤가 같은 종류인지 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['앞뒤 모두 다른 이익에 의한 제한이에요.', 'similarly 는 같은 종류를 이어요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:5', ['「퍼진다? 지켜야 하는 거 아니에요?」', '삼 번 고른 친구들, 이랬죠. not 을 놓쳤어요.', '문장을 봐요. 허락 없이 퍼지면 안 된다는 주장이에요.'], 600),
          cue('eliminate', 'reject:3', ['뒤에서 restricting circulation, 퍼지는 걸 막아서 지켰다고 되받아요.', '같은 낱말이 뒤에 다시 나오면 그 자리와 방향을 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['허락 없이 퍼지면 안 된다는 말이에요.', '뒤의 같은 낱말과 대요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:8', ['「간섭이라니, 부정적인 말이 들어가도 되나?」', '사 번 고른 친구들, 이랬죠.', 'from 앞을 봐요. 가족, 집, 서신을 지킨대요.'], 600),
          cue('eliminate', 'reject:4', ['무엇으로부터 지켜요? 자의적인 간섭이에요. 지킬 대상과 막을 것이 맞아요.', 'protect A from B 에서 B 는 막아야 할 것이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['가족과 집을 간섭으로부터 지켜요.', 'from 뒤는 막을 것이에요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:11', ['「기술이 사생활을 지켜 주는 거 아니에요?」', '오 번 고른 친구들, 이랬죠.', '다음 문장을 봐요. those challenges 에 맞서 권리를 다시 해석한대요.'], 600),
          cue('eliminate', 'reject:5', ['도전이라고 받으니 기술은 위협을 제기한 쪽이에요. pose 가 맞아요.', 'those 가 받는 말로 앞 밑줄의 방향을 정해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['새 기술이 위협을 제기해요.', 'those 가 받는 말을 봐요.'], 400)),
      },
    },
  },
}

items['M2206#45'] = {
  type_id: 'X-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '행동', choice: '①', text: 'to balance the boat' },
        { k: '주체', choice: '②', text: 'Teaching English there for two months' },
        { k: '행동', choice: '③', text: 'managed to avoid hitting any rocks' },
        { k: '때', choice: '④', text: 'I was before I started' },
        { k: '때', choice: '⑤', text: 'before I do — do 는 graduate', off: true },
      ],
      content: '선지 내용 — 그 일을 마친 뒤에 하고 싶었다고 했지만, 지문은 before I do, 마치기 전이다',
      pick: '적절하지 않은 것을 찾는다 → 이 선지가 답',
    },
    evidence: [30],
    support: [29],
    lureSpots: { 1: [3], 2: [9, 10], 3: [16], 4: [27, 28] },
    lureHow: {
      1: '친구 Mia 와 Rebecca 가 보트 균형을 잡으려고 뒤에서 열심히 노를 저어 맞는 진술이다',
      2: 'Rebecca 가 몽골에 가서 두 달 동안 영어를 가르쳤다고 말해 맞는 진술이다',
      3: '보트가 이리저리 흔들려도 바위에 부딪치지 않았다는 말과 같아 맞는 진술이다',
      4: '물을 무서워했냐는 말에 래프팅 시작 전에는 그랬다고 답해 맞는 진술이다',
    },
    frame: '전과 후를 바꾼 진술',
    cue: 'before I do — do 는 앞 문장 graduate 를 받는다',
    pairs: {
      answer: [
        { from: 'I graduate from college', to: '몇 달 뒤 졸업', k: '기준' },
        { from: 'before I do', to: '졸업 후 — 때가 반대', k: '때' },
      ],
      lures: {
        1: [{ from: 'to balance the boat', to: '균형 잡기', k: '행동', kind: '참 진술', keep: 'Mia · Rebecca' }],
        2: [{ from: 'Teaching English there', to: '몽골에서 영어 가르침', k: '주체', kind: '참 진술', keep: 'Rebecca' }],
        3: [{ from: 'avoid hitting any rocks', to: '바위 피함', k: '행동', kind: '참 진술', keep: '흔들려도' }],
        4: [{ from: 'I was before I started', to: '시작 전엔 무서워함', k: '때', kind: '참 진술', keep: '물' }],
      },
    },
  },
  case_line: { cue: '몇 달 뒤 졸업한다고 한 다음 before I do 라고 해, 그 일은 졸업 전에 하고 싶었던 것이다', evidence: [30], quotes: ['before I do'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 글은 거친 강에서 래프팅을 하는 세 친구 이야기예요.']),
        cue('intro', 'ability', ['선지 하나마다 누가, 언제를 지문과 대요.', 'do, did 처럼 앞 동사를 대신하는 말이 나오면 무엇을 받는지 먼저 찾아요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: 'before I do 의 do 는 무엇을 받아요?', options: ['바로 앞 문장의 동사', '문장 뒤에 오는 동사'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:29', ['Sophia 가 먼저 뭐라고 해요? // 몇 달 뒤면 대학을 졸업한대요.'], 700),
        cue('evidence', 'sentence:30', ['그다음 문장이에요.', en('before I do'), '여기 do 는 앞의 graduate 를 받아요. 졸업하기 전에라는 뜻이에요.', '그 전에 정말 모험적인 일을 해 보고 싶었대요.'], 700),
        cue('evidence', 'answer', ['선지는 졸업 후라고 했어요. before 를 after 로 뒤집었어요.', 'do 하나를 놓치면 언제인지가 통째로 사라져요.', line(E, 'M2206#45')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: 'before I do 가 있는 문장을 짚어 보세요', accept: [30] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:3', ['「친구들은 앞에서 저은 거 아니에요?」', '일 번 고른 친구들, 이랬죠.', 'Mia 와 Rebecca 는 Sophia 뒤에서 열심히 저었대요. 왜요? 보트 균형을 잡으려고요.'], 600),
          cue('eliminate', 'reject:1', ['균형을 잡으려 했다는 목적이 선지 그대로예요. 물보라에 흠뻑 젖을 만큼 애썼어요.', 'to 뒤는 목적이에요. 선지 목적과 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['균형을 잡으려고 뒤에서 저었어요.', 'to 뒤 목적과 짝지어요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:9', ['「몽골에 간 게 Mia 였나, Rebecca 였나.」', '이 번 고른 친구들, 이랬죠. 말하는 사람이 바뀌어서요.', 'Rebecca quickly added 뒤 말이에요. 첫 직장 전에 몽골에 갔대요.'], 600),
          cue('eliminate', 'reject:2', ['거기서 두 달 동안 영어를 가르쳤대요. 큰 도전이었다고도 해요.', '따옴표 앞 이름으로 화자를 매번 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['Rebecca 가 몽골에서 영어를 가르쳤어요.', '화자를 매번 확인해요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:16', ['「보트가 마구 흔들렸으니 부딪쳤겠죠.」', '삼 번 고른 친구들, 이랬죠.', 'Even though 문장을 봐요. 보트가 이리저리 내던져졌지만 바위는 피했대요.'], 600),
          cue('eliminate', 'reject:3', ['managed to avoid, 애써 피했다는 뜻이에요. 부딪치지 않았다는 선지 그대로예요.', 'Even though 뒤 결과는 앞과 어긋나는 쪽이에요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['흔들려도 바위는 피했어요.', 'Even though 뒤 결과를 봐요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:28', ['「지금 신나 있으니 물이 무섭지 않았던 거죠.」', '사 번 고른 친구들, 이랬죠.', 'Mia 가 물을 무서워하지 않았냐고 물어요. Sophia 는 시작하기 전엔 그랬다고 답해요.'], 600),
          cue('eliminate', 'reject:4', ['I was 뒤에 afraid 가 생략돼 있어요. 래프팅 전에는 무서워했어요.', '짧은 대답은 앞 질문의 말을 채워 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['래프팅 전에는 물을 무서워했어요.', '대답에 질문 말을 채워요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
