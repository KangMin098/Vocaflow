// scripts/csat/bundle-drain/M2706/h.cjs
// M2706 금표본 작성 도우미 — 강의 조각을 item-v1 꼴로 짠다.
const E = (en) => ({ en })
const TO = (to) => ({ to })
const cue = (r, t, s, p = 500) => ({ r, t, p, s })
const LINE = {
  'R-PURPOSE': '이미 일어난 일은 배경, 시키는 일이 목적. 선지에서는 동사 하나, 목적어 하나.',
  'R-MOOD': '사건이 바뀌는 지점에서 감정이 바뀐다. 앞뒤 감정 표현을 따로 모아 맞댄다.',
  'R-CLAIM': '필자가 판단을 내리는 문장이 주장. 선지는 그 판단의 방향까지 맞댄다.',
  'R-IMPLY': '밑줄은 글의 핵심을 비유로 바꾼 말. 비유를 걷어 낸 뜻과 같은 선지.',
  'R-GIST': '필자가 거듭 돌아오는 말이 요지. 선지는 주체 · 주장 · 범위, 셋 다 맞아야.',
  'R-TOPIC': '필자가 거듭 돌아오는 말이 주제. 선지는 대상 · 관점 · 범위를 다 맞댄다.',
  'R-TITLE': '제목은 필자가 거듭 돌아오는 말을 줄인 것. 비유 제목은 풀어서 주장과 맞댄다.',
  'X-TITLE': '제목은 필자가 거듭 돌아오는 말을 줄인 것. 비유 제목은 풀어서 주장과 맞댄다.',
  'R-CHART': '선지는 도표 값을 비교 · 순위로 말한다. 범주와 단위를 확인하고 직접 계산한다.',
  'R-FACT': '선지는 지문 진술의 한 성분을 바꾼다. 주체 · 대상 · 행동 · 때를 하나씩 맞댄다.',
  'X-FACT': '선지는 지문 진술의 한 성분을 바꾼다. 주체 · 대상 · 행동 · 때를 하나씩 맞댄다.',
  'R-NOTICE': '안내문은 대상 · 조건 · 숫자로 이뤄진다. 선지 항목을 안내문 항목에 하나씩 맞댄다.',
  'R-GRAMMAR': '밑줄 자리가 요구하는 형태를 먼저 정한다. 뜻이 아니라 구조로 맞댄다.',
  'R-VOCAB': '문맥이 낱말이 가야 할 방향을 정한다. 밑줄 낱말을 반대말로 바꿔 읽어 본다.',
  'X-VOCAB': '문맥이 낱말이 가야 할 방향을 정한다. 밑줄 낱말을 반대말로 바꿔 읽어 본다.',
  'R-BLANK': '빈칸은 지문에 이미 있는 말을 다시 말한 자리. 넣어 읽어 그 말과 같은 뜻인지 본다.',
  'R-IRRELEVANT': '소재가 아니라 흐름으로 본다. 빼도 앞뒤가 이어지면 그 문장.',
  'R-ORDER': '각 단락은 앞에 올 말을 요구한다. 앞 단락 끝이 남긴 말을 받는 단락을 잇는다.',
  'R-INSERT': '주어진 문장은 앞을 받고, 뒤로 넘긴다. 두 고리가 다 걸리는 자리 하나.',
  'R-SUMMARY': '요약문 두 칸은 글의 결론을 줄인 것. 칸마다 원문 말의 방향을 맞댄다.',
  'X-ORDER': '이야기 단락은 사건이 일어난 차례로 선다. 인물 · 때 · 장소 표지로 앞뒤를 잇는다.',
  'X-REFER': '대명사는 그 행동을 한 사람을 가리킨다. 가까운 이름보다 행동의 주인을 따른다.',
}

/**
 * 짧은 정의 → item-v1 항목.
 * d = { type, noStamp?, note, cl:[cue, evidence[], quotes[]], open:[s…], openAsk?, tf:[[t, …s]…], tfAsk?, lures:{n:{long:[[t,…s]…], short:[…s]}} }
 * tf 마지막 조각 끝에 유형 한 줄을 붙인다. 오답 긴 판의 마지막 조각은 reject:n.
 */
function item(d) {
  const tf = d.tf.map(([t, ...s], i) => cue('evidence', t, i === d.tf.length - 1 ? [...s, LINE[d.type]] : s, i === d.tf.length - 1 ? 900 : 600))
  const lures = {}
  for (const [n, l] of Object.entries(d.lures)) {
    lures[n] = {
      long: { cues: l.long.map(([t, ...s], i) => cue(i === l.long.length - 1 ? 'eliminate' : 'trap', i === l.long.length - 1 ? `reject:${n}` : t, s, i === l.long.length - 1 ? 400 : 600)) },
      short: { cues: [cue('eliminate', `reject:${n}`, l.short, 400)] },
    }
  }
  const open = { cues: [cue('intro', 'head', d.open)] }
  if (d.openAsk) open.pauses = [{ after: 'c1', ask: 'pick-option', prompt: d.openAsk[0], options: d.openAsk[1], accept: d.openAsk[2] }]
  const transform = { cues: tf }
  if (d.tfAsk) transform.pauses = [{ after: 'c1', ask: 'pick-sentence', prompt: d.tfAsk[0], accept: d.tfAsk[1] }]
  return {
    type_id: d.type,
    ...(d.noStamp ? { noStamp: true } : {}),
    note: d.note,
    case_line: { cue: d.cl[0], evidence: d.cl[1], quotes: d.cl[2] ?? [] },
    lecture: { spec: 'v2.2', open, transform, lures },
  }
}
const lp = (from, to, k, kind, keep) => [{ from, to, k, kind, keep }]

module.exports = { E, TO, item, lp }
