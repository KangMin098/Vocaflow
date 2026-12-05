// scripts/csat/bundle-drain/fast/M2109/gen.cjs — 2022학년도 9월 모평 25 · 26 · 27 · 45 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다. 45 는 세트(43~45)의 다른 문항 판정(단락 순서 · 지칭)을 말하지 않는다.
// open 첫 문장 자리는 voice.cjs 가 채운다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = 'M2109'
const items = {}

items['M2109#25'] = {
  type_id: 'R-CHART',
  note: {
    typeScene: {
      kind: 'calc',
      source: 'chart',
      rows: [
        { choice: 'Bangkok 1위 · 바로 뒤 Singapore', cat: '순위 1 · 2 · 도착자', unit: '백만 명', value: '22.8 · 14.7', how: '표의 1 · 2 행 그대로 — 맞다' },
        { choice: 'Kuala Lumpur 3위 · 하루 지출 150 초과', cat: '순위 3 · 하루 지출', unit: '달러', value: '13.8 · 142', how: '142 는 150 보다 작다 — 비교가 뒤집혔다', off: true },
        { choice: 'Tokyo 4위 · 하루 지출 196', cat: '순위 4 · 하루 지출', unit: '달러', value: '12.9 · 196', how: '두 값 모두 표 그대로 — 맞다' },
        { choice: 'Seoul 도착자 > Osaka', cat: '도착자 · 두 도시', unit: '백만 명', value: '11.3 · 10.1', how: '11.3 > 10.1 — 맞다' },
        { choice: 'Phuket 만 1천만 미만 · 지출 247', cat: '도착자 일곱 값 · 하루 지출', unit: '백만 명 · 달러', value: '9.9 · 247', how: '10 미만은 9.9 하나 — 맞다' },
      ],
      content: 'Kuala Lumpur 하루 지출은 142 인데 150 보다 많다고 했다 — 순위는 맞고 비교만 뒤집혔다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    roles: ['intro', 'claim', 'claim', 'claim', 'claim', 'claim'],
    evidence: [0],
    support: [2],
    lureSpots: { 1: [1], 3: [3], 4: [4], 5: [5] },
    lureHow: {
      1: '1위 Bangkok 22.8 과 바로 뒤 2위 Singapore 14.7 이 표의 첫 두 행과 같아 맞는 진술이다',
      3: 'Tokyo 행은 4위에 하루 지출 196 달러라 두 값 모두 맞는 진술이다',
      4: '도착자 수는 Seoul 11.3 이 Osaka 10.1 보다 커서 맞는 진술이다 — 지출은 묻지 않는다',
      5: '도착자 일곱 값 가운데 10 아래는 Phuket 9.9 하나이고 지출 247 달러도 같아 맞는 진술이다',
    },
    frame: '순위는 맞고 금액 비교만 뒤집힌 진술',
    cue: 'Kuala Lumpur 행의 하루 지출은 142 — 150 에 못 미친다',
    pairs: {
      answer: [
        { from: 'ranked in third place', to: '순위 3 — 같음', k: '범주' },
        { from: 'more than', to: '142 < 150 — 비교가 반대', k: '어긋난 값' },
      ],
      lures: {
        1: [{ from: 'immediately followed by Singapore', to: '22.8 · 14.7', k: '순위', kind: '참 진술', keep: '1 · 2 행' }],
        3: [{ from: 'was $196', to: '196', k: '값', kind: '참 진술', keep: 'Tokyo 행' }],
        4: [{ from: 'larger than that of Osaka', to: '11.3 > 10.1', k: '비교', kind: '참 진술', keep: '도착자 수' }],
        5: [{ from: 'the only city', to: '10 미만은 9.9 하나', k: '경계', kind: '참 진술', keep: '일곱 값' }],
      },
    },
  },
  case_line: { cue: 'Kuala Lumpur 행은 순위 3 · 도착자 13.8 · 하루 지출 142 라, 150 보다 많다는 비교가 틀렸다', evidence: [0], quotes: ['3 Kuala Lumpur 13.8'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 표는 아시아 태평양 도시 일곱 곳의 하루 숙박 방문객과 하루 평균 지출을 보여 줘요.', '열이 둘이라 단위도 둘이에요. 백만 명, 그리고 달러.']),
        cue('intro', 'ability', ['선지가 어느 열을 말하는지 먼저 정하고, 그 행에서 값을 꺼내요.', '보다 많다, 적다가 나오면 경계 숫자와 직접 대요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '많다, 적다를 말한 선지에서 할 일은?', options: ['그 행 값을 경계 숫자와 직접 대기', '순위만 확인하기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:0', ['Kuala Lumpur 행을 찾아요.', en('3 Kuala Lumpur 13.8'), '순위 3, 도착자 13.8 백만 명이에요. 순위 쪽 앞 절은 표와 맞아요.'], 700),
        cue('evidence', 'sentence:2', ['하루 지출은요? // 같은 행 끝을 보면 142 달러예요.', '선지는 150 보다 많대요. 142 는 150 보다 8 적어요.'], 700),
        cue('evidence', 'answer', ['앞 절이 맞으니 뒤 절을 대충 넘기기 쉬워요. 150 근처 값이 표에 여럿 있어서 더 그래요.', '한 선지에 값이 둘이면 둘 다 꺼내 대요.', line(E, 'M2109#25')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: 'Kuala Lumpur 이야기를 한 선지를 짚어 보세요', accept: [2] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「바로 뒤라는 말이 정말 2위라는 뜻이에요?」', '일 번 고른 친구들, 이랬죠.', '표를 위에서부터 봐요. Bangkok 22.8, 그 아래 Singapore 14.7 이에요.'], 600),
          cue('eliminate', 'reject:1', ['immediately followed by 는 순위가 바로 다음이라는 뜻이에요. 값도 순서도 같아요.', '도착자 수가 22.8 에서 14.7 로 줄어드는 순서도 같아요.', '순서를 말하는 선지는 행 번호를 손가락으로 짚어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['1위 Bangkok, 2위 Singapore, 값도 같아요.', '순서는 행 번호로 짚어요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:3', ['「196 이 Tokyo 값 맞나, 옆 줄 값 아닌가.」', '삼 번 고른 친구들, 이랬죠. 숫자가 빽빽해서요.', 'Tokyo 행을 봐요. 4위, 12.9, 196 달러예요.'], 600),
          cue('eliminate', 'reject:3', ['순위도 금액도 선지와 같아요.', '위아래 줄 값과 헷갈리지 않으려면 한 줄만 따라가요.', '빽빽한 표는 행 이름에서 시작해 옆으로만 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['Tokyo 는 4위, 하루 196 달러예요.', '행 이름에서 옆으로 읽어요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:4', ['「Osaka 가 지출이 더 크잖아요.」', '사 번 고른 친구들, 이랬죠. 지출 열을 봤어요.', '이 선지는 도착자 수만 말해요. Seoul 11.3, Osaka 10.1 이에요.'], 600),
          cue('eliminate', 'reject:4', ['11.3 이 더 크니 larger 가 맞아요.', '비교 선지는 어느 열을 비교하는지 먼저 정해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['도착자 수는 Seoul 이 더 많아요.', '비교할 열부터 정해요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:5', ['「하나뿐이라고? Osaka 도 10 근처던데.」', '오 번 고른 친구들, 이랬죠.', '일곱 값을 위에서부터 다 훑어요. Osaka 는 10.1, 아슬아슬하지만 10 이상이에요.'], 600),
          cue('eliminate', 'reject:5', ['10 아래는 Phuket 9.9 하나예요. 지출 247 도 같아요. 10.1 과 9.9 는 겨우 0.2 차이라 경계를 꼭 확인해야 해요.', 'only 가 보이면 모든 행을 경계와 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['10 아래는 Phuket 하나뿐이에요.', 'only 는 모든 행을 대요.'], 400)),
      },
    },
  },
}

items['M2109#26'] = {
  type_id: 'R-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '때', choice: '①', text: 'escaped to the United States during the French Revolution' },
        { k: '행동', choice: '②', text: 'invented machines for making boots' },
        { k: '대상', choice: '③', text: 'factory supplied British troops with boots' },
        { k: '이유', choice: '④', text: 'imprisoned for several months because of his debt' },
        { k: '행동', choice: '⑤', text: 'despite being in ill health, attended', off: true },
      ],
      content: '선지 내용 — 아파서 개통식에 가지 못했다고 했지만, 지문은 아팠는데도 참석했다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [9],
    lureSpots: { 1: [1], 2: [3], 3: [4, 5], 4: [6] },
    lureHow: {
      1: '프랑스 혁명 중에 미국으로 달아났다는 말이 때와 장소까지 같아 맞는 진술이다',
      2: '나폴레옹 전쟁이 한창일 때 부츠 만드는 기계를 발명했다는 말이 그대로라 맞는 진술이다',
      3: '전쟁 중 그의 공장이 영국군에 부츠를 공급했다 — 전쟁 뒤 중단은 공급한 적이 있다는 말을 지우지 않는다',
      4: '몇 년 뒤 빚 때문에 몇 달 수감되었다는 말이 원인까지 같아 맞는 진술이다',
    },
    frame: '양보가 이유로 바뀌며 행동이 뒤집힌 진술',
    cue: 'despite 는 그런데도 — 아팠지만 참석했다',
    pairs: {
      answer: [
        { from: 'despite being in ill health', to: '아파서 — 사실은 같고 관계가 바뀜', k: '관계' },
        { from: 'attended the opening ceremony', to: '참석하지 못했다 — 반대', k: '행동' },
      ],
      lures: {
        1: [{ from: 'during the French Revolution', to: '프랑스 혁명 중 · 미국', k: '때', kind: '참 진술', keep: '달아남' }],
        2: [{ from: 'invented machines for making boots', to: '부츠 기계 발명', k: '행동', kind: '참 진술', keep: '나폴레옹 전쟁 중' }],
        3: [{ from: 'supplied British troops with boots', to: '영국군에 부츠 공급', k: '대상', kind: '참 진술', keep: '전쟁 중' }],
        4: [{ from: 'because of his debt', to: '빚 때문에 수감', k: '이유', kind: '참 진술', keep: '몇 달' }],
      },
    },
  },
  case_line: { cue: 'despite 로 아픈 몸을 양보로 두고 주절은 attended 라, 참석하지 못했다는 말과 반대다', evidence: [9], quotes: ['despite being in ill health'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 글은 템스 터널을 설계한 기술자의 일생을 때 순서로 따라가요.']),
        cue('intro', 'ability', ['선지 하나마다 때, 행동, 이유를 지문 문장과 대요.', '특히 despite, because 같은 연결말이 앞뒤를 어떻게 묶는지 봐요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: 'despite 가 묶은 두 내용은 어떤 관계?', options: ['그런데도 — 앞과 어긋나는 결과', '그래서 — 앞이 원인'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:9', ['마지막 문장을 봐요. 터널은 1843 년에 열렸어요. 그때 그는 어땠어요? //', en('despite being in ill health'), '몸이 아팠어요. 아팠다는 사실은 선지도 똑같이 말해요.'], 700),
        cue('evidence', 'sentence:9', ['그다음 동사가 뭐예요? //', en('attended'), '개통식에 참석했대요. despite 는 그런데도라서, 아팠는데도 간 거예요.'], 700),
        cue('evidence', 'answer', ['선지는 아파서 못 갔다고 했어요. 그런데도를 그래서로 바꾸니 행동이 뒤집혔어요.', line(E, 'M2109#26')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '개통식 이야기가 있는 문장을 짚어 보세요', accept: [9] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「영국으로 간 거 아니었어요?」', '일 번 고른 친구들, 이랬죠. 런던이 먼저 떠올랐어요.', '두 문장을 나눠 봐요. 혁명 때는 미국으로 달아났고, 그 뒤에 런던으로 옮겼어요.'], 600),
          cue('eliminate', 'reject:1', ['선지는 혁명 중 미국이라 했어요. 때와 장소가 같아요.', 'later 가 보이면 앞뒤 장소를 따로 적어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['혁명 때는 미국, 그 뒤에 런던이에요.', 'later 앞뒤를 나눠요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:3', ['「부츠를 만든 거지, 기계를 만든 거예요?」', '이 번 고른 친구들, 이랬죠.', '문장을 봐요. 그가 발명한 건 부츠 만드는 기계예요.'], 600),
          cue('eliminate', 'reject:2', ['선지도 기계를 발명했다고 했어요. 맞아요.', 'for making 뒤는 그 기계가 하는 일이에요. 발명한 대상은 앞의 machines 예요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['부츠 만드는 기계를 발명했어요.', '대상은 machines 예요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:5', ['「정부가 사지 않았다잖아요.」', '삼 번 고른 친구들, 이랬죠. 뒤 문장의 중단이 눈에 들어왔어요.', '중단은 전쟁이 끝난 뒤예요. 전쟁 중에는 영국군에 부츠를 공급했어요.'], 600),
          cue('eliminate', 'reject:3', ['공급한 적이 있다는 선지와 같아요.', '한 적이 있다는 선지는 그 일이 있던 때 하나만 찾으면 돼요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['전쟁 중에는 영국군에 부츠를 댔어요.', '한 적이 있다는 그때를 찾아요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:6', ['「망했다는 말은 있어도 감옥은 없었던 것 같은데.」', '사 번 고른 친구들, 이랬죠.', '몇 년 뒤 문장을 봐요. 빚 때문에 몇 달 수감됐대요.'], 600),
          cue('eliminate', 'reject:4', ['원인도 빚이라 선지와 같아요. 사업이 망한 뒤에 이어진 일이에요.', 'because of 뒤 원인을 선지 원인과 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['빚 때문에 몇 달 수감됐어요.', '원인을 짝지어요.'], 400)),
      },
    },
  },
}

items['M2109#27'] = {
  type_id: 'R-NOTICE',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '때', choice: '①', text: 'In this annual contest' },
        { k: '조건', choice: '②', text: 'creativity and usefulness of the invention' },
        { k: '숫자', choice: '③', text: 'limited to one invention per team', off: true },
        { k: '숫자', choice: '④', text: '1st Place — 50 gift certificate' },
        { k: '장소', choice: '⑤', text: 'submitted to the science lab' },
      ],
      content: '선지 내용 — 한 팀이 두 개까지 낼 수 있다고 했지만, 안내문은 한 개로 제한한다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [2],
    lureSpots: { 1: [1], 2: [2], 4: [3], 5: [3] },
    lureHow: {
      1: 'In this annual contest 의 annual 이 매년 열린다는 말과 같아 맞는 진술이다',
      2: '심사 기준이 발명품의 창의성과 유용성 두 가지로 선지와 같아 맞는 진술이다',
      4: '상품 항목에 1등은 50 달러 상품권이라 맞는 진술이다',
      5: '참고 항목에 발명품은 과학 실험실에 제출한다고 해 맞는 진술이다 — 날짜는 묻지 않는다',
    },
    frame: '항목은 맞고 상한 숫자만 바뀐 진술',
    cue: 'limited to one — 팀당 하나로 막는다',
    pairs: {
      answer: [
        { from: 'Submission is limited', to: '제출 — 같은 항목', k: '대상' },
        { from: 'one invention per team', to: '두 개까지 — 숫자가 다름', k: '숫자' },
      ],
      lures: {
        1: [{ from: 'annual contest', to: '매년 개최', k: '때', kind: '참 진술', keep: '대회' }],
        2: [{ from: 'creativity and usefulness', to: '창의성 · 유용성', k: '조건', kind: '참 진술', keep: '심사 기준' }],
        4: [{ from: '1st Place', to: '1등 50 달러 상품권', k: '숫자', kind: '참 진술', keep: '상품' }],
        5: [{ from: 'to the science lab', to: '과학 실험실', k: '장소', kind: '참 진술', keep: '제출' }],
      },
    },
  },
  case_line: { cue: '세부 사항 셋째 항목이 팀당 제출을 하나로 막아, 두 개까지라는 말과 숫자가 다르다', evidence: [2], quotes: ['limited to one invention per team'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 안내문은 세부 사항, 상품, 참고 세 칸으로 나뉘어요.', '세부 사항 칸에는 숫자가 여러 개 섞여 있어요.']),
        cue('intro', 'ability', ['선지 숫자가 무엇을 세는지 먼저 정하고, 같은 것을 세는 줄과 대요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '선지에 숫자가 나오면 먼저 할 일은?', options: ['그 숫자가 무엇을 세는지 정하기', '안내문에서 같은 숫자 찾기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:2', ['세부 사항 칸에 숫자가 둘이에요. 넷은 무엇을 세요? // 팀 인원이에요.', '하나는요? 제출하는 발명품 수예요.'], 700),
        cue('evidence', 'sentence:2', [en('limited to one invention per team'), '팀당 하나로 제한한대요. 선지는 두 개까지래요.'], 700),
        cue('evidence', 'answer', ['항목은 같은데 상한 숫자만 바뀌었어요. 팀 인원 넷과 섞으면 하나가 눈에 덜 들어와요.', '숫자가 여럿인 칸은 세는 대상부터 붙여 읽어요.', line(E, 'M2109#27')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '제출 수를 정한 곳을 짚어 보세요', accept: [2] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「매년 연다는 말은 못 본 것 같은데.」', '일 번 고른 친구들, 이랬죠. 소개 문장이라 지나쳤어요.', '대회 소개 문장을 봐요. In this annual contest, annual 이 매년이에요.'], 600),
          cue('eliminate', 'reject:1', ['해마다 열리는 대회라는 뜻이라 선지와 맞아요.', '개최 주기 선지는 annual, every year 같은 낱말을 소개 문장에서 찾아요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['annual 이 매년 열린다는 뜻이에요.', '주기는 소개 문장에서 찾아요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「기준이 둘이었나, 셋이었나.」', '이 번 고른 친구들, 이랬죠.', '세부 사항 첫 항목을 봐요. 발명품의 창의성과 유용성, 둘이에요.'], 600),
          cue('eliminate', 'reject:2', ['선지도 이 두 가지예요. 참가 인원 같은 다른 항목은 기준이 아니에요.', 'and 로 묶인 것은 몇 개인지 세어 선지와 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['심사 기준은 창의성과 유용성이에요.', 'and 로 묶인 개수를 세요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:3', ['「1등 상금이 30 이었나 50 이었나.」', '사 번 고른 친구들, 이랬죠. 금액이 셋이라 섞였어요.', '상품 칸을 봐요. 1등 50, 2등 30, 3등 10 이에요.'], 600),
          cue('eliminate', 'reject:4', ['1등은 50 달러 상품권, 선지와 같아요.', '등수가 여럿이면 등수와 금액을 한 쌍씩 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['1등은 50 달러 상품권이에요.', '등수와 금액을 짝지어요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:3', ['「제출하는 곳이 사무실 아니었어요?」', '오 번 고른 친구들, 이랬죠.', '참고 칸을 봐요. 발명품은 과학 실험실에 제출해야 한대요.'], 600),
          cue('eliminate', 'reject:5', ['선지는 장소만 묻고 날짜는 안 물어요. 장소가 같아요. 10 월 1 일이라는 기한은 이 선지와 상관없어요.', '선지가 묻는 칸만 골라 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['제출 장소는 과학 실험실이에요.', '묻는 칸만 대요.'], 400)),
      },
    },
  },
}

items['M2109#45'] = {
  type_id: 'X-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '행동', choice: '①', text: 'gathered … to assist with her corn harvest' },
        { k: '이유', choice: '②', text: 'starting to get hot and feel irritated' },
        { k: '숫자', choice: '③', text: 'Each child had to make three trips' },
        { k: '대상', choice: '④', text: 'enjoyed their grandmother’s delicious lunch' },
        { k: '행동', choice: '⑤', text: 'pretending … a heavy load — 척', off: true },
      ],
      content: '선지 내용 — 옥수수 든 무거운 자루를 들고 갔다고 했지만, 지문은 옥수숫대뿐인 자루를 무거운 척 들고 갔다',
      pick: '적절하지 않은 것을 찾는다 → 이 선지가 답',
    },
    evidence: [26],
    support: [11, 25],
    lureSpots: { 1: [1], 2: [7], 3: [17], 4: [20] },
    lureHow: {
      1: '아이들이 해마다 이맘때 할머니의 옥수수 수확을 도우러 모였다는 말과 같아 맞는 진술이다',
      2: 'Sally 가 덥고 짜증이 나서 선물만 받고 밭을 떠나고 싶었다는 말과 같아 맞는 진술이다',
      3: '아이들 각자 곡물 창고에 세 번씩 다녀와야 했다는 말이 Each 까지 맞는 진술이다',
      4: '점심 뒤 아이들이 할머니의 맛있는 점심을 즐겼다는 말이라 맞는 진술이다',
    },
    frame: '척을 실제로 바꾸고 자루 내용까지 바꾼 진술',
    cue: 'pretending — 무거운 척, 자루엔 옥수숫대뿐',
    pairs: {
      answer: [
        { from: 'pretending that she was carrying', to: '실제로 무거움 — 척이 사라짐', k: '행동' },
        { from: 'nothing but useless corn stalks', to: '옥수수가 담긴 — 대상이 다름', k: '대상' },
      ],
      lures: {
        1: [{ from: 'to assist with her corn harvest', to: '수확 돕기', k: '행동', kind: '참 진술', keep: '해마다 모임' }],
        2: [{ from: 'get hot and feel irritated', to: '덥고 짜증', k: '이유', kind: '참 진술', keep: '떠나고 싶음' }],
        3: [{ from: 'three trips to the granary', to: '세 번씩', k: '숫자', kind: '참 진술', keep: '각자' }],
        4: [{ from: 'delicious lunch', to: '맛있는 점심', k: '대상', kind: '참 진술', keep: '할머니가 차림' }],
      },
    },
  },
  case_line: { cue: 'Sally 의 자루엔 옥수숫대뿐이었고 집에 가는 길엔 무거운 척만 했다', evidence: [26], quotes: ['pretending'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['자리', '여러분, 이 글은 할머니 댁 옥수수 수확을 돕는 아이들, 그중 일하기 싫은 한 아이 이야기예요.']),
        cue('intro', 'ability', ['선지 하나마다 누가, 무엇을, 정말 했는지 지문 문장과 대요.', 'pretend, seem 같은 동사가 있으면 실제와 겉모습을 나눠요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: 'pretending 이 붙은 행동은?', options: ['겉으로만 그런 척', '실제로 그렇게 함'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:11', ['Sally 는 마지막 자루를 뭘로 채웠어요? // 가볍게 하려고 옥수숫대로요.', '그 자루 안에는 쓸모없는 옥수숫대뿐이었어요.'], 700),
        cue('evidence', 'sentence:26', ['집에 갈 때는 어땠어요? //', en('pretending'), '무거운 짐을 든 척하며 걸었대요. 척이에요.'], 700),
        cue('evidence', 'answer', ['선지는 옥수수가 담긴 무거운 자루를 들고 갔대요. 척이 실제로, 옥수숫대가 옥수수로 바뀌었어요.', line(E, 'M2109#45')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '집으로 걸어가는 장면을 짚어 보세요', accept: [26] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:1', ['「모인 이유가 선물 받으려고 아니었어요?」', '일 번 고른 친구들, 이랬죠. 선물 이야기가 바로 뒤에 나와서요.', '모인 이유는 할머니의 옥수수 수확을 돕기 위해서예요.'], 600),
          cue('eliminate', 'reject:1', ['선물은 그 대가로 받는 거예요. 선지와 같아요.', 'to 뒤 목적과 In return 뒤 대가를 나눠요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['수확을 도우러 모였어요.', '목적과 대가를 나눠요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:7', ['「Sally 는 그냥 게을렀던 거 아니에요?」', '이 번 고른 친구들, 이랬죠.', '이유를 봐요. 덥고 짜증이 나기 시작해서 선물만 받고 떠나고 싶었대요.'], 600),
          cue('eliminate', 'reject:2', ['자루를 두 번밖에 못 채운 것도 그래서예요. 선지와 이유가 맞아요.', 'because 뒤 이유를 선지 이유와 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['덥고 짜증 나서 떠나고 싶었어요.', 'because 뒤를 짝지어요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:17', ['「Sally 는 두 번밖에 안 채웠잖아요.」', '삼 번 고른 친구들, 이랬죠. 앞 장면이 떠올랐어요.', '이 문장을 봐요. 아이들 각자 곡물 창고에 세 번 다녀와야 했대요.'], 600),
          cue('eliminate', 'reject:3', ['해야 했다는 말이라 선지와 같아요.', '해야 했다와 실제로 했다를 나눠 읽어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['각자 세 번씩 다녀와야 했어요.', '해야 했다와 했다를 나눠요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:20', ['「점심 이야기는 기억이 안 나요.」', '사 번 고른 친구들, 이랬죠.', '같은 장면을 봐요. 아이들이 할머니의 맛있는 점심을 즐겼대요.'], 600),
          cue('eliminate', 'reject:4', ['할머니가 차린 점심이라 선지와 맞아요. 수확을 마친 뒤 대가로 받은 잔치예요.', '누가 차렸는지는 소유를 나타내는 말로 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['할머니의 맛있는 점심을 즐겼어요.', '소유 말로 확인해요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
