// scripts/csat/bundle-drain/fast/2014B/gen.cjs — 2014 수능 B형 45 (분석본 함정 이름 없음 → noStamp)
// 값은 input.json 의 지문 · choice_analysis 에서만 옮긴다. 세트(43~45)의 다른 문항 판정(단락 순서 · 지칭)은 말하지 않는다.
const { en, cue, frag, line, emit } = require('../lib.cjs')
const E = '2014B'
const items = {}

items['2014B#45'] = {
  type_id: 'X-FACT',
  note: {
    typeScene: {
      kind: 'fact',
      rows: [
        { k: '장소', choice: '①', text: 'a farming community · a very large family' },
        { k: '대상', choice: '②', text: 'modeled my life after — 필자의 삶의 모델' },
        { k: '숫자', choice: '③', text: '1950s · 600-square-foot cottage' },
        { k: '장소', choice: '④', text: 'most of the materials — Oakland docks' },
        { k: '행동', choice: '⑤', text: 'my dad and grandpa noticed — 알아차렸다', off: true },
      ],
      content: '선지 내용 — 변화를 알아차리지 못했다고 했지만, 지문은 아빠와 함께 알아차렸다',
      pick: '일치하지 않는 것을 찾는다 → 이 선지가 답',
    },
    evidence: [24],
    support: [25, 26, 27],
    lureSpots: { 1: [4], 2: [11], 3: [14], 4: [18] },
    lureHow: {
      1: '농촌 공동체의 아주 큰 가족 속에서 자랐다는 말이 그대로라 맞는 진술이다',
      2: '필자가 여러 면에서 할아버지의 삶을 본떠 살았다는 말이 그대로라 맞는 진술이다',
      3: '1950년대에 600제곱 피트 오두막을 지었다는 말이 연도 · 넓이까지 맞는 진술이다',
      4: '작은 집 자재 대부분을 일하던 Oakland 부두에서 얻었다는 말이 most 까지 맞는 진술이다',
    },
    frame: '술어의 긍정 · 부정이 뒤집힌 진술',
    cue: '주어 my dad and grandpa 에 할아버지가 들어 있고, 술어는 noticed 다',
    pairs: {
      answer: [
        { from: 'my dad and grandpa', to: '할아버지가 주어에 포함', k: '주체' },
        { from: 'noticed dramatic changes', to: '알아차리지 못했다 — 반대', k: '극성' },
      ],
      lures: {
        1: [{ from: 'a farming community', to: '농촌 사회의 대가족', k: '장소', kind: '참 진술', keep: '성장' }],
        2: [{ from: 'modeled my life after', to: '삶의 모델', k: '대상', kind: '참 진술', keep: '여러 가지 면' }],
        3: [{ from: 'a 600-square-foot cottage', to: '600제곱 피트 집', k: '숫자', kind: '참 진술', keep: '1950년대' }],
        4: [{ from: 'most of the materials', to: '대부분의 자재', k: '장소', kind: '참 진술', keep: '부두' }],
      },
    },
  },
  case_line: { cue: 'noticed 의 주어가 아빠와 할아버지 둘이고, 뒤로 농지가 사라지는 모습이 이어지니 알아차리지 못했다는 말과 반대다', evidence: [24], quotes: ['noticed'] },
  lecture: {
    spec: 'v2.2',
    open: {
      cues: [
        cue('intro', 'head', ['「글이 길어서 할아버지 이야기가 어디 있는지 모르겠어요.」 이랬죠? // 선지의 낱말로 자리를 찾아가요.', '여러분, 이 글은 작은 집을 고집한 할아버지와, 그를 닮아 살려는 필자 이야기예요.']),
        cue('intro', 'ability', ['선지 하나마다 숫자, 장소, 사람 이름 같은 표지 낱말을 골라 그 문장을 찾아가요.', '주어가 둘인 문장은 할아버지가 그 안에 들어 있는지 꼭 확인해요.']),
      ],
      pauses: [{ after: 'c1', ask: 'pick-option', prompt: '긴 글에서 선지 자리를 찾는 법은?', options: ['선지의 표지 낱말로 찾아가기', '처음부터 다시 읽기'], accept: 0 }],
    },
    transform: {
      cues: [
        cue('evidence', 'sentence:24', ['동네가 바뀌는 이야기로 가요. 누가 변화를 봤대요? //', en('my dad and grandpa noticed'), '아빠와 할아버지, 둘 다 알아차렸어요.'], 700),
        cue('evidence', 'sentence:25', ['뒤 문장들이 그 변화를 보여 줘요. 해마다 농지가 사라지고 큰 집과 상가가 들어섰어요.', '이웃들은 집을 팔고 떠났고, 결국 할아버지 집만 작게 남았어요.'], 700),
        cue('evidence', 'answer', ['선지는 할아버지가 변화를 알아차리지 못했대요. 술어 하나가 뒤집혔어요.', '아빠가 주어 앞에 와서 할아버지를 빼고 읽기 쉬워요. and 뒤까지 주어예요.', line(E, '2014B#45')], 900),
      ],
      pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: '변화를 알아차린 사람이 적힌 문장을 짚어 보세요', accept: [24] }],
    },
    lures: {
      1: {
        long: frag(
          cue('trap', 'sentence:4', ['「대가족이었는지, 작은 가족이었는지 기억이 안 나요.」', '일 번 고른 친구들, 이랬죠. 작은 집 이야기라 가족도 작을 거라 봤어요.', '자란 곳 문장을 봐요.', en('within a very large family'), '아주 큰 가족이에요.'], 600),
          cue('eliminate', 'reject:1', ['농촌 공동체에서 자랐다는 말도 같아요.', '집 크기와 가족 크기는 다른 정보예요. 각자 문장에서 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:1', ['농촌에서 아주 큰 가족 속에 자랐어요.', '집 크기와 가족 크기를 갈라요.'], 400)),
      },
      2: {
        long: frag(
          cue('trap', 'sentence:11', ['「삶의 모델이라는 말은 좀 과장 아닌가?」', '이 번 고른 친구들, 이랬죠.', '필자가 직접 말해요.', en('I’ve modeled my life after'), '여러 면에서 할아버지를 본떠 살았대요.'], 600),
          cue('eliminate', 'reject:2', ['본뜬 쪽은 필자, 본보기는 할아버지예요. 선지와 같아요.', '모델 선지는 누가 누구를 본떴는지 방향을 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:2', ['필자가 할아버지를 본떠 살았어요.', '본뜬 방향을 대요.'], 400)),
      },
      3: {
        long: frag(
          cue('trap', 'sentence:14', ['「600 이었나, 스물에 서른이었나.」', '삼 번 고른 친구들, 이랬죠. 넓이가 두 번 다르게 나와서 헷갈렸어요.', '집 짓는 문장을 봐요. 1950년대, 600제곱 피트 오두막이에요.'], 600),
          cue('eliminate', 'reject:3', ['다음 문장의 스물 곱하기 서른도 600 이에요. 같은 넓이예요.', '넓이가 다른 꼴로 다시 나오면 곱해서 같은 값인지 확인해요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:3', ['1950년대, 600제곱 피트 집이에요.', '다른 꼴 넓이는 곱해 봐요.'], 400)),
      },
      4: {
        long: frag(
          cue('trap', 'sentence:18', ['「재활용했다니까 자재를 주워 온 줄 알았어요.」', '사 번 고른 친구들, 이랬죠. 재활용 이야기가 앞에 있었어요.', '자재 문장을 봐요. 대부분을 Oakland 부두에서 얻었대요. 그가 일하던 곳이죠.'], 600),
          cue('eliminate', 'reject:4', ['선지의 대부분이 most 와 짝이에요. 장소도 부두예요.', '수량 말이 붙은 선지는 most, some 같은 한정어까지 대요.'], 400),
        ),
        short: frag(cue('eliminate', 'reject:4', ['자재 대부분을 부두에서 얻었어요.', '한정어 most 까지 대요.'], 400)),
      },
    },
  },
}

const out = emit(E, items)
console.log(Object.keys(out.items).join(' '))
