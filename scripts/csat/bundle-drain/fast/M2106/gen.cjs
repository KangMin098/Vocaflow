// scripts/csat/bundle-drain/fast/M2106/gen.cjs — 2021학년도 6월 모평 25 · 42 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis(confirmed_at) 에서만 옮긴다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = 'M2106'
const items = {}

// 표 값(confirmed_at, Million Tons / %): Packaging 141/46.69 · Textiles 38/12.58 · Consumer and Institutional 37/12.25 · Transportation 17/5.63 · Electrical and Electronic 13/4.30 · Building and Construction 13/4.30 · Industrial Machinery 1/0.33 · Others 42/13.91
items['M2106#25'] = {
  type_id: 'R-CHART',
  note: {
    typeScene: {
      kind: 'calc',
      source: 'chart',
      rows: [
        { choice: 'Packaging 최대 · 46.69', cat: 'Million Tons 열 · %', unit: '%', value: '141 · 42 · 46.69', how: '141 이 가장 크고 비율 46.69 — 맞다' },
        { choice: 'Textiles 38 · 12.58', cat: 'Textiles 행', unit: '%', value: '38 · 12.58', how: '두 열 모두 표와 같다 — 맞다' },
        { choice: 'Consumer 37 > Transportation × 2', cat: '두 행 · Million Tons', unit: 'million tons', value: '37 · 17', how: '17 × 2 = 34, 37 > 34 — 맞다' },
        { choice: '두 부문 같은 양 · 각 8.60', cat: '두 행 · % 열', unit: '%', value: '13 · 13 / 4.30 · 4.30', how: '양은 같지만 각 부문은 4.30 — 8.60 은 합', off: true },
        { choice: 'Industrial Machinery 1 · 0.50 미만', cat: 'Industrial Machinery 행', unit: '%', value: '1 · 0.33', how: '0.33 < 0.50 — 맞다' },
      ],
      content: 'each 자리에 두 부문 합 8.60 을 넣었다 — 각 부문은 4.30',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    roles: ['intro', 'intro', 'claim', 'claim', 'claim', 'claim', 'claim'],
    evidence: [0],
    support: [5],
    lureSpots: { 1: [2], 2: [3], 3: [4], 5: [6] },
    lureHow: {
      1: '양 열에서 Packaging 141 이 가장 크고 비율도 46.69 라 맞는 진술이다',
      2: '섬유 행의 양 38 과 비율 12.58 을 그대로 옮겨 맞는 진술이다',
      3: 'Transportation 17 의 두 배는 34 이고 37 이 그보다 커서 맞는 진술이다',
      5: 'Industrial Machinery 는 1 이고 비율 0.33 이 0.50 보다 작아 맞는 진술이다',
    },
    frame: '각각의 값 자리에 합을 넣은 진술',
    cue: '두 부문 모두 13 · 4.30 — 8.60 은 둘을 더한 값이다',
    pairs: {
      answer: [
        { from: 'just as much plastic waste', to: '13 = 13 — 같음', k: '비교' },
        { from: 'each sector accounting for', to: '각 4.30 — 합을 각각에 넣음', k: '어긋난 값' },
      ],
      lures: {
        1: [{ from: 'accounting for 46.69%', to: '141 최대 · 46.69', k: '순위', kind: '참 진술', keep: 'Packaging 행' }],
        2: [{ from: '38 million tons', to: '38 · 12.58', k: '값', kind: '참 진술', keep: 'Textiles 행' }],
        3: [{ from: 'more than twice', to: '37 > 17 × 2 = 34', k: '배수', kind: '참 진술', keep: '두 행' }],
        5: [{ from: 'less than 0.50%', to: '0.33 < 0.50', k: '경계', kind: '참 진술', keep: 'Industrial Machinery 행' }],
      },
    },
  },
  case_line: { cue: 'each 는 두 부문 하나하나의 비율을 묻는데, 표에서 각각은 4.30 이고 8.60 은 둘을 더한 값이다', evidence: [5], quotes: ['each'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「표에 있는 숫자가 나오면 맞는 거겠지.」 이랬죠? // 숫자가 어느 칸 값인지가 먼저예요.', '여러분, 이 표는 산업마다 플라스틱 쓰레기 양과 비율, 두 열을 보여 줘요.']),
        cue('intro', 'ability', ['선지마다 어느 행, 어느 열인지 먼저 정하고 그 칸 숫자를 꺼내요.', '두 배, 미만, 각각 같은 말이 붙으면 꺼낸 숫자로 직접 계산해요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '표 선지를 읽고 먼저 정할 것은?', options: ['어느 행 어느 열인지', '숫자가 표에 있는지'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:0', ['전기 전자 행과 건축 건설 행을 꺼내요. 양은 둘 다 13, 비율은 둘 다 4.30 이에요.'], 700),
        cue('evidence', 'sentence:5', ['선지는 두 부문이 같은 양을 만들었대요. 13 과 13, 맞아요.', '그런데 각 부문이 몇이래요? //', en('each sector accounting for'), '8.60 이래요. 각각이 그만큼이라는 말이에요.'], 700),
        cue('evidence', 'answer', ['4.30 더하기 4.30 이 8.60 이에요. 둘을 합친 값을 각각의 자리에 넣었어요. 같은 양이라는 앞말이 맞아서 뒷말까지 믿게 돼요.', '8.60 이 표에서 계산해 나오는 수라서 그럴듯하게 들려요. each 가 있으면 한 칸 값이어야 해요.', line(E, 'M2106#25')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '두 부문을 함께 말한 진술을 짚어 보세요', accept: [5] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:2', ['「가장 많다는 건 맞는데, 비율까지 맞나?」', '일 번 고른 친구들, 이랬죠. 숫자가 소수점까지 있어서 흔들렸어요.', '포장 행을 봐요. 양 141, 다음으로 큰 기타가 42 예요.'], 600),
          cue('eliminate', 'reject:1', ['비율 칸은 46.69, 선지 숫자와 소수점까지 같아요.', '최대 선지는 양 열에서 순위를, 비율 열에서 값을 따로 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['포장 141 이 최대, 비율 46.69 예요.', '순위와 값을 따로 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:3', ['「38 이었나, 37 이었나.」', '이 번 고른 친구들, 이랬죠. 바로 아래 행 숫자와 붙어 있었어요.', '섬유 행을 봐요. 양 38, 비율 12.58.'], 600),
          cue('eliminate', 'reject:2', ['두 칸이 다 선지와 같아요. 37 은 바로 아래 소비재 행 숫자예요.', '붙어 있는 행은 이름과 숫자를 같은 줄에서만 짝지어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['섬유는 38, 12.58 이에요.', '행 이름과 같은 줄로 짝지어요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:4', ['「두 배가 넘는다고? 아슬아슬해 보이는데.」', '삼 번 고른 친구들, 이랬죠. 눈대중으로 재다 흔들렸어요.', '소비재 37, 운송 17 이에요. 17 의 두 배는요? //'], 600),
          cue('eliminate', 'reject:3', ['34 예요. 37 이 34 보다 크니까 두 배가 넘어요. 셋 차이로 넘어요.', '배수는 작은 값에 곱하고 큰 값과 대 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['17 곱하기 2 는 34, 37 이 더 커요.', '배수는 작은 값에 곱해 봐요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:6', ['「겨우 1 인데 0.5 아래라는 건 맞나?」', '오 번 고른 친구들, 이랬죠. 단위가 섞여서 판단이 멈췄어요.', '산업 기계 행을 봐요. 양은 1, 비율은 0.33 이에요.'], 600),
          cue('eliminate', 'reject:5', ['0.33 은 0.50 아래예요. 맞는 진술이에요.', '미만, 이상 선지는 경계 숫자와 그 칸 값을 나란히 적어요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['0.33 은 0.50 아래예요.', '경계와 칸 값을 나란히 적어요.'], 400)),
      },
    },
  },
}

items['M2106#42'] = {
  type_id: 'X-VOCAB',
  note: {
    typeScene: { kind: 'vocab', clues: ['requires more than its fair share', 'bought or bribed away'], need: '물을 많이 먹는 작물이 늘어 배분을 우회했다', word: 'decrease', says: '줄었다', swap: 'increase' },
    roles: ['frame', 'case', 'point', 'point', 'case', 'case', 'case', 'case', 'point', 'case', 'point'],
    evidence: [9],
    support: [8, 10],
    lureSpots: { 1: [0], 2: [2], 3: [6], 5: [10] },
    lureHow: {
      1: '물 권리가 땅과 함께 넘어갔다는 so 뒤 결과가 있으니 두 권리가 combined 였다는 말이 맞다 — 바르게 쓰인 낱말',
      2: '경매는 돈을 낼 수 있는 사람에게 유리해 공동체 모두의 접근과 반대편이라 favours 가 맞다 — 바르게 쓰인 낱말',
      3: '홍수 물이 불확실한 공급원으로 대비되니 전통 배분은 공급이 guaranteed 인 경우라 맞다 — 바르게 쓰인 낱말',
      5: '경제적 지위가 물 권리를 사거나 빼앗을 수 있게 해 주니 ensures 가 맞다 — 바르게 쓰인 낱말',
    },
    frame: '배분을 무너뜨린 원인이 거꾸로 놓였다',
    pairs: {
      answer: [
        { from: 'requires more than its fair share', to: '물을 몫보다 많이 먹는 작물', k: '수요' },
        { from: 'bought or bribed away', to: '물 권리를 빼앗아 감', k: '결과' },
        { from: 'decrease', to: '재배가 늘어야(increase) 원인이 됨', k: '거꾸로 놓인 낱말' },
      ],
      lures: {
        1: [{ from: 'transferred with the land', to: 'combined(결합)', k: '땅과 물 권리', kind: '그대로 맞음', keep: '함께 넘어감' }],
        2: [{ from: 'rather than ensuring access', to: 'favours(유리)', k: '경매', kind: '그대로 맞음', keep: '돈 낼 수 있는 사람' }],
        3: [{ from: 'an uncertain source', to: 'guaranteed(보장)', k: '공급 대비', kind: '그대로 맞음', keep: '전통 공급' }],
        5: [{ from: 'bought or bribed away', to: 'ensures(보장)', k: '경제적 지위', kind: '그대로 맞음', keep: '물 권리 이동' }],
      },
    },
  },
  case_line: { cue: '그 작물은 fair share 보다 많은 물을 먹어 물 권리까지 빼앗으니, 배분을 깬 원인은 재배가 늘어난 쪽이다', evidence: [9], quotes: ['fair share'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「물 권리 이야기라 낱말이 다 딱딱해요.」 이랬죠? // 누가 물을 더 가져가는지만 따라가요.', '여러분, 이 글은 땅과 물 권리가 묶여 있다가 갈라지는 이야기예요.', '그리고 돈이 되는 한 작물이 물 배분을 흔드는 모습으로 끝나요.']),
        cue('intro', 'ability', ['밑줄 낱말을 반대말로 바꿔 읽고, 앞뒤 원인과 결과가 같은 쪽으로 가는지 대요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '밑줄 낱말을 판단하는 기준은?', options: ['앞뒤 원인 · 결과와 같은 쪽인지', '낱말이 어려운지'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:8', ['전통 배분이 우회됐다는 문장으로 가요. 원인이 둘이래요. 새 공급원, 그리고 한 작물의 재배예요.', '밑줄은 그 재배가 줄었다고 해요. 정말 줄었을까요? //'], 700),
        cue('evidence', 'sentence:9', ['다음 문장을 봐요. 그 작물은 일 년 내내 거두고, 물을 몫보다 많이 먹어요.', en('more than its fair share'), '그 지위 덕에 물 권리를 사거나 뇌물로 빼앗기까지 해요.'], 700),
        cue('evidence', 'answer', ['물을 많이 먹는 작물이 줄었다면 배분을 흔들 압력도 줄어요. 늘었어야 앞뒤가 맞아요. increase 쪽이죠.', line(E, 'M2106#42')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '그 작물이 먹는 물의 양을 말한 문장을 짚어 보세요', accept: [9] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:0', ['「땅과 물 권리가 결합됐다? 원래 따로 아닌가요?」', '일 번 고른 친구들, 이랬죠. 뒤에서 갈라졌다는 말이 먼저 떠올랐어요.', '그 문장 뒤를 봐요. 그래서 물 권리가 땅과 함께 넘어갔대요.'], 600),
          cue('eliminate', 'reject:1', ['함께 넘어가려면 묶여 있어야죠. 갈라진 건 그 뒤의 변화예요.', 'so 뒤 결과가 나오면 앞 낱말이 그 결과를 만들 수 있는지 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['땅과 함께 넘어갔으니 묶여 있던 게 맞아요.', 'so 뒤 결과와 대요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:2', ['「경매가 누군가에게 유리하다? 공정한 방식 아닌가요?」', '이 번 고른 친구들, 이랬죠.', '그 문장 뒤를 봐요. 공동체 모두의 접근을 보장하는 것 대신이래요.'], 600),
          cue('eliminate', 'reject:2', ['돈을 낼 수 있는 사람 쪽으로 기우니 favours 가 맞아요.', 'rather than 이 보이면 앞뒤를 반대편에 세우고 밑줄이 어느 편인지 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['경매는 돈 있는 쪽에 유리해요.', 'rather than 앞뒤를 반대로 세워요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:6', ['「보장된 공급이라니, 물은 늘 모자라지 않나?」', '삼 번 고른 친구들, 이랬죠.', '다음 문장이 대비를 줘요. 갑작스러운 홍수 물은 불확실한 공급원이래요.'], 600),
          cue('eliminate', 'reject:3', ['불확실한 쪽과 맞서려면 전통 공급은 보장된 쪽이어야 해요.', '대비되는 짝이 있으면 그 짝의 반대말이 밑줄 자리에 오는지 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['홍수 물이 불확실이니, 전통 공급은 보장이에요.', '대비 짝의 반대말인지 봐요.'], 400)),
      },
      5: {
        long: frag(
          cue('trap', 'sentence:10', ['「보장한다? 빼앗는다는 나쁜 일에 쓰기엔 어색해요.」', '오 번 고른 친구들, 이랬죠. 좋은 뜻 낱말이라 거슬렸어요.', '그 작물의 경제적 지위가 물 권리를 사들이거나 뇌물로 빼앗을 수 있게 만든대요.'], 600),
          cue('eliminate', 'reject:5', ['좋고 나쁨이 아니라 그렇게 되도록 한다는 뜻이라 ensures 가 맞아요.', '낱말의 좋은 느낌, 나쁜 느낌보다 일이 일어나게 하는지 막는지를 봐요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:5', ['경제적 지위가 그 일을 가능하게 해요.', '느낌보다 일어나게 하는지 봐요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
