// scripts/csat/bundle-drain/p4/crew2-build.cjs — P4 묶음조 2: 함축 · 빈칸 · 무관 · 순서 · 삽입 묶음
// 최근 다섯 회차(2026 · 2025 · M2706 · M2609 · M2606)에서 -01 묶음이 덮지 못한 문항을 덮는다.
// 문항 자료(itemNotes)와 문항 강의 조각(open · transform · lures)은 회차 파일 items/<회차>.json 의 item-v1 자료를
// 그대로 옮긴다(분석 판본 · 지문 해시가 같은 자료). 묶음이 새로 쓰는 것은 정의 · 같은/다른 것 · 기준 네 칸 · 대조 조각뿐이다.
// 전이 문항은 그 묶음에서만 전이로 쓴다 — 아래 검사가 기존 묶음 전부와 대 본다.
//   node scripts/csat/bundle-drain/p4/crew2-build.cjs
const fs = require('fs')
const path = require('path')

const BUNDLES = path.resolve(__dirname, '../../../../apps/web/src/lib/csat/bundles')
const ITEMS = path.resolve(__dirname, '../../../../apps/web/src/lib/csat/items')
const c = (r, t, ...s) => ({ r, t, p: { intro: 500, evidence: 700, trap: 600, eliminate: 400, wrapup: 700 }[r] ?? 500, s })
const en = (x) => ({ en: x })
const tip = (cue) => ({ ...cue, tip: true })

const cache = {}
function item(id) {
  const ex = id.split('#')[0]
  cache[ex] ??= JSON.parse(fs.readFileSync(path.join(ITEMS, `${ex}.json`), 'utf8'))
  const it = cache[ex].items[id]
  if (!it) throw new Error(`${id} 회차 파일에 없다`)
  return it
}
function noteOf(id) {
  const it = item(id)
  const n = { ...it.note }
  if (!n.cue && it.case_line?.cue) n.cue = it.case_line.cue
  const mv = TO_SUPPORT[id]
  if (mv) {
    n.evidence = n.evidence.filter((k) => !mv.includes(k))
    n.support = [...new Set([...(n.support ?? []), ...mv])].sort((a, b) => a - b)
  }
  return n
}
/** 한국어 문자열 안의 로마자 낱말을 en 조각으로 뺀다(말은 그대로 — 음성 엔진 언어만 가른다) */
const LATIN = /[A-Za-z][A-Za-z'’-]*(?:\s+(?:\.\.\.\s+)?[A-Za-z][A-Za-z'’-]*)*/g
function splitLatin(seg) {
  if (typeof seg !== 'string' || !/[가-힣]/.test(seg) || !/[A-Za-z]/.test(seg)) return [seg]
  const out = []
  let last = 0
  for (const m of seg.matchAll(LATIN)) {
    if (m.index > last) out.push(seg.slice(last, m.index))
    out.push({ en: m[0] })
    last = m.index + m[0].length
  }
  if (last < seg.length) out.push(seg.slice(last))
  return out.filter((x) => typeof x !== 'string' || x.trim())
}
const fixFrag = (f) => f && { ...f, cues: f.cues.map((cu) => ({ ...cu, s: cu.s.flatMap(splitLatin) })) }
/** v2.2 묶음 강의 조각 — crew2-lec/<묶음>.cjs 가 문항 id 로 내보낸다. 있으면 item-v1 조각 대신 쓴다 */
const LEC_DIR = path.join(__dirname, 'crew2-lec')
const OWN = {}
if (fs.existsSync(LEC_DIR))
  for (const f of fs.readdirSync(LEC_DIR).filter((x) => x.endsWith('.cjs'))) Object.assign(OWN, require(path.join(LEC_DIR, f)))
/** 묶음 메모 근거는 서버 허용 근거(분석본 정답 앵커)의 부분집합이어야 한다 — 넘치는 문장은 뒷받침으로 옮긴다 */
const TO_SUPPORT = { '2026#32': [5], 'M2706#32': [7] }
/** 삽입의 앞 고리는 분석본이 좁다 — 묶음 경로에서만 넓힌다(insert-01 과 같은 방식) */
const ACCEPT = { 'insert-02': { '2026#39': [4] } }
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null
function lectureOf(id) {
  if (OWN[id]) {
    const o = OWN[id]
    const lures = Object.fromEntries(Object.entries(o.lures).map(([n, v]) => [n, { long: fixFrag(v.long), short: fixFrag(v.short) }]))
    return { open: fixFrag(o.open), transform: fixFrag(o.transform), lures }
  }
  const l = item(id).lecture
  if (!l?.transform) throw new Error(`${id} 문항 강의 조각이 없다`)
  const lures = Object.fromEntries(Object.entries(l.lures ?? {}).map(([n, v]) => [n, { long: fixFrag(v.long), short: fixFrag(v.short) }]))
  return { open: fixFrag(l.open), transform: fixFrag(l.transform), lures }
}

/** 역할 이름 — 같은 유형 -01 묶음의 이름 위에 이 묶음 문항이 쓰는 역할을 더한다 */
const ROLE_EXTRA = {
  topic: '화제 제시', problem: '문제', contrast: '대비', conclusion: '결론', turn: '전환', evidence: '근거',
  history: '내력', advantage: '장점', trend: '추세', irrelevant: '끼어든 문장', off: '끼어든 문장', critique: '비판',
  merit: '장점', downside: '단점', result: '결과', analogy: '유추', break: '유추 깨짐', feeling: '느낌',
  claim: '주장', support: '뒷받침', example: '사례', background: '도입', concession: '양보', blank: '빈칸 문장',
  gloss: '풀이', underline: '밑줄', cause: '원인', effect: '결과', preview: '예고', mechanism: '과정', list: '열거',
  qualifier: '한정', given: '주어진 문장',
}
const BASE = { 'R-IMPLY': 'imply-01', 'R-BLANK': 'blank-01', 'R-IRRELEVANT': 'irrelevant-01', 'R-ORDER': 'order-01', 'R-INSERT': 'insert-01' }

/** 기존 묶음(이 조가 만든 것 제외)의 공부 · 전이 문항 */
const MINE = new Set()
function existingRoles() {
  const study = new Set()
  const transfer = new Set()
  for (const f of fs.readdirSync(BUNDLES)) {
    if (!/^[a-z][a-z0-9]*-\d{2}\.json$/.test(f)) continue
    const d = JSON.parse(fs.readFileSync(path.join(BUNDLES, f), 'utf8'))
    if (MINE.has(d.id)) continue
    for (const i of d.items) (i.role === 'transfer' ? transfer : study).add(i.id)
  }
  return { study, transfer }
}

const built = []
function build(spec) {
  MINE.add(spec.id)
  const [s1, s2, tr] = spec.items
  const items = [
    { id: s1, role: 'study', analysisVersion: item(s1).analysis_version },
    { id: s2, role: 'study', analysisVersion: item(s2).analysis_version },
    { id: tr, role: 'transfer', analysisVersion: item(tr).analysis_version, src: spec.src },
  ]
  for (const i of items) if (item(i.id).type_id !== spec.typeId) throw new Error(`${i.id} 유형이 ${spec.typeId} 가 아니다`)
  if (![s1, s2].includes(spec.src)) throw new Error(`${spec.id}: src 는 공부 문항이어야 한다`)
  const base = JSON.parse(fs.readFileSync(path.join(BUNDLES, `${BASE[spec.typeId]}.json`), 'utf8'))
  const itemNotes = Object.fromEntries(items.map((i) => [i.id, noteOf(i.id)]))
  const roleLabels = { ...base.roleLabels }
  for (const n of Object.values(itemNotes))
    for (const r of n.roles ?? []) {
      if (roleLabels[r]) continue
      if (!ROLE_EXTRA[r]) throw new Error(`${spec.id}: 역할 ${r} 의 이름이 없다`)
      roleLabels[r] = ROLE_EXTRA[r]
    }
  const def = {
    id: spec.id,
    version: 1,
    typeId: spec.typeId,
    title: spec.title,
    items,
    selection: spec.selection,
    task: spec.task,
    scene: base.scene,
    roleLabels,
    itemNotes,
    contrast: spec.contrast,
    criterion: spec.criterion,
    ...(ACCEPT[spec.id] ? { acceptEvidence: ACCEPT[spec.id] } : {}),
  }
  const lecture = {
    bundle: spec.id,
    spec: 'v2.2',
    refrain: spec.refrain,
    items: { [s1]: lectureOf(s1), [s2]: lectureOf(s2) },
    contrast: { cues: spec.contrastCues },
  }
  fs.writeFileSync(path.join(BUNDLES, `${spec.id}.json`), JSON.stringify(def, null, 2) + '\n')
  fs.writeFileSync(path.join(BUNDLES, `${spec.id}.lecture.json`), JSON.stringify(lecture, null, 2) + '\n')
  built.push({ id: spec.id, type: spec.typeId, study: [s1, s2], transfer: tr })
}

const ASK = '이 유형이 재는 관계는 무엇일까요?'

// ── 함축 ─────────────────────────────────────────────────────────────
const RI = '밑줄은 글의 핵심을 비유로 바꾼 말. 비유를 걷어 낸 뜻과 같은 선지.'
build({
  id: 'imply-02',
  typeId: 'R-IMPLY',
  title: '함축 의미 — 밑줄 문장 안의 조건이 정하는 뜻',
  items: ['2025#21', 'M2609#21', '2024#21'],
  src: '2025#21',
  refrain: RI,
  selection:
    '두 공부 문항은 같은 관계(비유를 푸는 말이 밑줄과 같은 문장 안에 있다)를 쓰지만 단서가 다르다. 2025#21 은 while 절이 밑줄의 주어(이론에만 기댄 사람)를 정하고, 앞의 두 축이 빠진 쪽을 정한다. M2609#21 은 each time 조건이 주파수는 달라졌음을 박고, 앞의 Note names repeat 가 돌아오는 것이 이름임을 정한다. 전이 2024#21 은 밑줄 앞 일반 진술과 뒤 조건 문장이 비유를 정하는 글이다. 세 문항 모두 imply-01 에 쓰이지 않았다.',
  task: {
    prompt: ASK,
    options: [
      '밑줄의 비유 낱말을 그대로 옮긴 선지를 고른다',
      '밑줄 문장 안의 절 · 조건과 글의 두 축으로 비유를 풀고, 그 뜻과 방향이 같은 선지를 고른다',
      '글에서 가장 많이 나온 화제가 들어간 선지를 고른다',
    ],
    accept: 1,
    why: '밑줄은 글이 하려는 말을 비유로 바꾼 표현입니다. 비유의 주어와 조건은 밑줄 문장 안의 절이 정하고, 무엇이 빠지고 무엇이 남는지는 글이 세운 두 축이 정합니다.',
  },
  contrast: {
    same: [
      '두 글 모두 밑줄은 글 마지막 문장 안에 있었고, 비유를 푸는 말이 같은 문장 안에 함께 있었다',
      '정답은 앞에서 세운 두 축(실무와 이론, 이름과 높이) 가운데 무엇이 남고 무엇이 달라지는지를 옮겼다',
      '오답은 지문 낱말을 빌려 한쪽 축만 키우거나, 같은 것이 그대로 돌아온다고 바꿨다',
    ],
    different: [
      '건축 글은 while 절이 밑줄의 주어를 이론에만 기댄 사람으로 정했다',
      '음 글은 주파수를 두 배로 할 때마다라는 조건이 붙어, 돌아오는 것이 주파수가 아니라 이름이었다',
      '건축 글의 축은 한 문장에 나란히 세워졌고, 음 글의 축은 이름이 되풀이된다는 문장과 비슷하게 들린다는 문장에 나뉘어 있었다',
    ],
    marks: [
      { item: '2025#21', at: 2, note: 'practical · theoretical — 두 축' },
      { item: 'M2609#21', at: 7, note: 'double — 높이는 달라진다' },
    ],
  },
  criterion: {
    rule: '밑줄 문장 안의 절과 조건이 비유의 주어와 범위를 정한다. 그 주어가 글의 두 축 가운데 어느 쪽에 서는지 보고, 남는 것과 달라지는 것이 같은 선지를 고른다.',
    condition: '밑줄이 문장 끝 비유이고, 같은 문장에 while · when · each time 같은 절이 붙어 있을 때',
    shortcut: '밑줄 문장 안의 절부터 읽어 비유의 주어와 조건을 적는다',
    breaks: '밑줄이 절 없이 짧은 문장에 홀로 있을 때, 조건이 밑줄과 다른 대상을 말할 때',
    fallback: '글이 세운 두 축이나 대조를 적고, 밑줄의 비유가 어느 쪽을 가리키는지 사람 말로 풀어 선지와 대 본다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '건축가와 음의 높이, 두 밑줄은 맨 끝 문장 안에 앉아 있었죠.',
      '비유를 풀 열쇠는 어디 있었어? // 밑줄과 같은 문장 안.'),
    c('wrapup', 'procedure',
      '건축 글에선', en('while'), '절이 비유의 주인을 정했어요. 이론에만 기댄 사람들.',
      '그 사람들에게 없는 건? // 실무 기술. 글이 처음에 두 축을 세워 뒀거든요.'),
    c('wrapup', 'procedure',
      '음 글에선 주파수를 두 배로 할 때마다라는 조건이 붙었고요.',
      '돌아온 건 주파수야, 이름이야? // 이름. 높이는 이미 달라졌어요.'),
    tip(c('wrapup', 'procedure',
      '그러니 비유를 풀기 전에 밑줄 문장 속 절과 조건을 먼저 읽어요.',
      '단, 그 절이 비유의 주어나 조건을 담고 있을 때 얘기예요.')),
    { ...c('wrapup', 'procedure',
      '밑줄이 짧은 문장에 홀로 서 있으면 이 수는 안 들어요.',
      '그때는 글이 세운 두 축에 밑줄을 대고, 남는 쪽을 사람 말로 풀어요.',
      RI), p: 900 },
  ],
})

// ── 무관 ─────────────────────────────────────────────────────────────
const RV = '소재가 아니라 흐름으로 본다. 빼도 앞뒤가 이어지면 그 문장.'
build({
  id: 'irrelevant-02',
  typeId: 'R-IRRELEVANT',
  title: '무관한 문장 — 지시어와 술어가 건너뛰는 자리',
  items: ['2025#35', 'M2606#35', '2024#35'],
  src: '2025#35',
  refrain: RV,
  selection:
    '두 공부 문항은 같은 관계(끼어든 문장이 화제 낱말을 쥐고 있지만, 빼면 뒤 문장이 앞에 바로 닿는다)를 쓰지만 단서가 다르다. 2025#35 는 끝 문장의 it 이 숙박 문장을 건너뛰어 자동차를 받는 지시 고리다. M2606#35 는 빙하가 줄어든다는 술어 사슬 속에 학교 과제라는 다른 술어가 끼어 있는 내용 고리다. 전이 2024#35 는 같은 운전 비유가 끼어든 문장을 건너뛰어 이어지는 글이다. 세 문항 모두 irrelevant-01 에 쓰이지 않았다.',
  task: {
    prompt: ASK,
    options: [
      '화제 낱말이 가장 적게 든 문장을 고른다',
      '문장마다 지시어가 받는 말과 술어의 방향을 이어, 빼야 앞뒤가 바로 붙는 문장을 고른다',
      '글에서 가장 구체적인 예시 문장을 고른다',
    ],
    accept: 1,
    why: '끼어든 문장은 대개 화제 낱말을 그대로 씁니다. 흐름은 지시어가 무엇을 받는지, 술어가 같은 쪽을 말하는지로 이어지고, 그 고리를 끊는 문장이 빠질 자리입니다.',
  },
  contrast: {
    same: [
      '두 글 모두 끼어든 문장은 화제 낱말(관광 성장, 빙하)을 그대로 썼다',
      '끼어든 문장을 빼면 그 뒤 문장이 바로 앞 문장에 붙어 흐름이 이어졌다',
      '오답 문장들은 화제에서 조금 벗어나 보여도 앞뒤 고리를 하나씩 쥐고 있었다',
    ],
    different: [
      '자동차 글은 끝 문장의 it 이 숙박 문장을 건너뛰어 자동차를 받는 지시 고리로 갈렸다',
      '빙하 글은 지시어 대신 녹는다 · 줄었다 · 사라진다는 술어가 줄을 섰고, 학교 과제 문장만 술어가 달랐다',
      '자동차 글의 함정은 자동차 역사를 다룬 문장이었고, 빙하 글의 함정은 기록 · 사진이라는 구체 증거 문장이었다',
    ],
    marks: [
      { item: '2025#35', at: 6, note: 'it — 숙박을 건너뛰어 자동차로' },
      { item: 'M2606#35', at: 5, note: 'science projects — 술어가 다른 문장' },
    ],
  },
  criterion: {
    rule: '문장마다 지시어가 받는 말과 술어가 말하는 방향을 이어 본다. 그 고리를 끊고, 빼면 앞뒤가 바로 붙는 문장이 빠질 문장이다.',
    condition: '끼어든 후보가 화제 낱말을 그대로 쓰고, 뒤 문장에 지시어나 같은 방향의 술어가 있을 때',
    shortcut: '뒤 문장 머리의 지시어가 무엇을 받는지 먼저 본다. 받는 말이 한 문장 건너에 있으면 그 사이 문장이 후보다',
    breaks: '지시어가 없거나 앞의 두 문장을 다 받을 수 있을 때, 앞뒤가 원래 느슨하게 나열된 글일 때',
    fallback: '문장마다 술어를 한 줄로 적어 방향(늘어남 · 줄어듦, 원인 · 결과)을 표시하고, 혼자 다른 방향이나 다른 관계를 말하는 문장을 뺀다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '관광 성장, 빙하 속 암석.',
      '두 글에서 끼어든 문장은 화제 낱말을 꼭 쥐고 있었어요.',
      '소재가 같으면 흐름도 같아? // 아니요. 빼 보고 앞뒤가 붙는지 봤죠.'),
    c('wrapup', 'procedure',
      '자동차 글의 열쇠는 끝 문장의', en('it'), '이었고요.',
      '그', en('it'), '이 받는 건 숙박이야, 자동차야? // 자동차. 끼어든 문장을 건너뛰어 닿아요.'),
    c('wrapup', 'procedure',
      '빙하 글엔 지시어 대신 술어가 줄을 섰어요. 녹는다, 줄었다, 사라진다.',
      '학교 과제 문장만 무엇을 말해? // 빙하 속 돌이 교육 소재가 됐다는 것.'),
    tip(c('wrapup', 'procedure',
      '확인은 빼고 앞뒤를 바로 이어 읽는 걸로 끝내요.',
      '다만 앞뒤가 원래 느슨한 글이면 그것만으로는 안 갈려요.')),
    { ...c('wrapup', 'procedure',
      '그럴 땐 지시어가 받는 말과 술어의 방향을 문장마다 적어 봐요.',
      '혼자 어긋난 문장이 빠질 문장이에요.',
      RV), p: 900 },
  ],
})

// ── 순서 ─────────────────────────────────────────────────────────────
const RO = '각 단락은 앞에 올 말을 요구한다. 앞 단락 끝이 남긴 말을 받는 단락을 잇는다.'
build({
  id: 'order-02',
  typeId: 'R-ORDER',
  title: '글의 순서 — 연결어가 요구하는 같은 꼴의 말',
  items: ['2025#36', 'M2706#37', 'M2706#36'],
  src: 'M2706#37',
  refrain: RO,
  selection:
    '두 공부 문항은 같은 관계(단락 머리 연결어가 바로 앞 단락에 같은 꼴 · 같은 말을 요구한다)를 쓰지만 단서가 다르다. 2025#36 은 Similarly 가 앞 단락 끝 a farmer can 문장과 같은 틀을 요구한다. M2706#37 은 In saying that 이 주어진 글 전체의 말을 받고, also 가 흉내만으로는 모자란다는 말 뒤를 요구한다. 전이 M2706#36 은 Nor are 가 혼자가 아닌 식물을 예고하는 글이다. 세 문항 모두 order-01 에 쓰이지 않았다.',
  task: {
    prompt: ASK,
    options: [
      '주어진 글과 같은 낱말이 가장 많은 단락을 맨 앞에 놓는다',
      '단락 머리 연결어가 요구하는 같은 꼴 · 같은 말이 바로 앞 단락 끝에 오도록 잇는다',
      '사건이 일어난 차례로 보이는 대로 단락을 놓는다',
    ],
    accept: 1,
    why: 'Similarly · In saying that · also 같은 연결어는 바로 앞에 같은 꼴의 문장이나 받을 말을 요구합니다. 그 말이 바로 앞 단락 끝에 오는 차례는 하나뿐입니다.',
  },
  contrast: {
    same: [
      '두 글 모두 단락 머리 연결어(Similarly, In saying that, also)가 바로 앞에 와야 할 말을 정했다',
      '정답 차례에서 그 말은 바로 앞 단락 끝 문장에 있었다',
      '오답 차례는 낱말이 겹치는 단락을 당겨 붙여 연결어가 받을 말을 한 단락 건너에 두었다',
    ],
    different: [
      '농사 글의 Similarly 는 지주가 할 수 있는 일을 꺼내, 농부가 할 수 있는 일로 끝나는 단락을 바로 앞에 요구했다',
      '볼거리 글의 In saying that 은 주어진 글의 말(문화의 틀 안에서 움직인다)을 받았고, also 는 흉내로는 모자란다는 말 뒤에 놀라워야 한다를 보탰다',
      '농사 글은 같은 문장 틀이 짝을 이뤘고, 볼거리 글은 앞 말을 받아 넓히거나 보태는 표지가 이어졌다',
    ],
    marks: [
      { item: '2025#36', at: 5, note: 'a farmer can — Similarly 가 요구하는 틀' },
      { item: 'M2706#37', at: 5, note: 'In saying that — 주어진 글을 받는다' },
    ],
  },
  criterion: {
    rule: '단락 머리 연결어는 바로 앞에 와야 할 말의 꼴을 정한다. 그 꼴의 문장이나 받을 말이 바로 앞 단락 끝에 오도록 잇고, 남은 단락으로 검산한다.',
    condition: '단락 머리에 Similarly · In saying that · also · By extension 같은 연결어가 있을 때',
    shortcut: '연결어마다 받을 말을 한 줄로 적고, 그 말로 끝나는 단락을 바로 앞에 놓는다',
    breaks: '받을 말이 두 단락에 함께 나올 때, 연결어가 주어진 글 전체를 받아 어느 단락 뒤에도 놓일 듯할 때',
    fallback: '세 차례를 모두 넣어 읽고, 이음매마다 연결어가 받을 말이 바로 앞에 있는지 하나씩 검산한다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      en('Similarly'), ',', en('In saying that'), ',', en('also'), '.',
      '두 글의 단락 머리엔 이런 말이 서 있었죠.',
      '연결어가 요구하는 건 뭐야? // 바로 앞에 와야 할 같은 꼴, 같은 말.'),
    c('wrapup', 'procedure',
      '농사 글의', en('Similarly'), '는 지주가 할 수 있는 일을 꺼내요.',
      '그럼 바로 앞엔 누가 할 수 있는 일이 와야 해? // 농부. 그 말로 끝나는 단락 뒤예요.'),
    c('wrapup', 'procedure',
      '볼거리 글은 주어진 글의 말, 문화의 틀 안에서 움직인다를 받아 이어 가요.',
      '그다음', en('also'), '는 뭘 보태요? // 흉내로는 모자라니, 놀라워야 한다.'),
    tip(c('wrapup', 'procedure',
      '연결어를 만나면 그 말이 받을 앞말부터 적어 둬요.',
      '단, 그 말이 앞 단락 끝에 한 번만 나올 때 통해요.')),
    { ...c('wrapup', 'procedure',
      '같은 말이 두 단락에 걸쳐 있으면 연결어만으로는 안 정해져요.',
      '그럴 땐 세 차례를 다 넣어 이음매마다 검산해요.',
      RO), p: 900 },
  ],
})

build({
  id: 'order-03',
  typeId: 'R-ORDER',
  title: '글의 순서 — 표지 없이 처음 꺼낸 말과 물음이 잇는 사슬',
  items: ['M2606#37', 'M2609#37', 'M2606#36'],
  src: 'M2606#37',
  refrain: RO,
  selection:
    '표층 단서가 약한 순서 문항 묶음(P4 규칙: 통하지 않는 범위). 두 공부 문항은 같은 관계(앞 단락이 처음 꺼낸 말이나 던진 물음을 다음 단락이 받는다)를 쓰지만 단서가 다르다. M2606#37 은 연결어 없이 (C) 끝에서 처음 나온 iteration 을 (A)의 the iteration 이 받는다. M2609#37 은 (B)가 어떻게 알아보느냐는 물음으로 끝나고 (A)가 겉보기 답을 꺼낸다. 전이 M2606#36 은 these changes 가 예고한 문제 목록이 뒤에 서는 글이다. 세 문항 모두 order-01 에 쓰이지 않았다.',
  task: {
    prompt: ASK,
    options: [
      '연결어가 없으면 단락 길이가 긴 것부터 놓는다',
      '처음 소개되는 말과 이미 아는 말을 가르고, 앞 단락이 꺼낸 말이나 물음을 받는 단락을 바로 뒤에 잇는다',
      '주어진 글의 화제 낱말이 든 단락을 모두 앞쪽에 모은다',
    ],
    accept: 1,
    why: '연결어가 없을 때도 단락은 앞에 있어야 할 말을 요구합니다. 정관사로 받는 말은 처음 소개된 뒤에, 답은 물음 뒤에 와야 하고, 그 차례는 하나뿐입니다.',
  },
  contrast: {
    same: [
      '두 글 모두 결정적인 이음매에 연결어가 없었고, 내용이 단락을 이었다',
      '정답 차례에서 뒤 단락은 앞 단락이 처음 꺼낸 말이나 던진 물음을 받았다',
      '오답 차례는 받을 말이 아직 나오지 않은 단락을 앞에 세웠다',
    ],
    different: [
      '진자 글은 반복(iteration)이라는 말이 한 단락 끝에서 처음 나오고, 정관사 붙은 같은 말이 다음 단락 머리에서 받았다',
      '수학 글은 한 단락이 어떻게 알아보느냐는 물음으로 끝나고, 다음 단락이 겉보기 답(기호)을 꺼냈다가 접었다',
      '진자 글은 낱말 하나가 고리였고, 수학 글은 물음과 답이라는 말의 차례가 고리였다',
    ],
    marks: [
      { item: 'M2606#37', at: 9, note: 'iteration — 처음 꺼낸 말' },
      { item: 'M2609#37', at: 4, note: 'recognise — 단락 끝 물음' },
    ],
  },
  criterion: {
    rule: '연결어가 없는 이음매는 처음 소개되는 말과 이미 아는 말, 물음과 답의 차례로 정한다. 정관사 · 지시어로 받는 말은 처음 꺼낸 단락 뒤에, 답은 물음 뒤에 놓는다.',
    condition: '단락 머리에 연결어가 없거나 약하고, 앞 단락이 새 낱말이나 물음으로 끝날 때',
    shortcut: '단락마다 처음 소개되는 말을 표시하고, 같은 말을 정관사로 받는 단락을 그 뒤에 놓는다',
    breaks: '같은 낱말이 여러 단락에 고루 퍼져 있을 때, 물음이 글 전체의 물음이라 어느 단락이든 답처럼 보일 때',
    fallback: '단락 끝이 물음이나 예고로 끝나는지 본다. 그 물음에 직접 답하거나 예고를 채우는 단락을 바로 뒤에 놓고 나머지 이음매를 검산한다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '머리 연결어가 거의 없는 두 글이었죠.',
      '그럼 무엇으로 이었어? // 앞 단락이 처음 꺼낸 말, 그리고 앞 단락이 던진 물음.'),
    c('wrapup', 'procedure',
      '진자 글은 반복이라는 말이 한 단락 끝에서 처음 나와요.',
      '정관사 붙은 그 반복은 어디 서야 해? // 처음 꺼낸 단락 바로 뒤.'),
    c('wrapup', 'procedure',
      '수학 글은 한 단락이 어떻게 알아보느냐고 묻고 끝나요.',
      '다음 단락은 뭘 해? // 겉보기 답, 기호를 꺼냈다가 요즘 것이라고 접어요.'),
    tip(c('wrapup', 'procedure',
      '그래서 먼저 가를 건 처음 소개되는 말과 이미 아는 말이에요.',
      '근데 낱말이 여러 단락에 고루 퍼져 있으면 그것만으로는 안 갈려요.')),
    { ...c('wrapup', 'procedure',
      '그럴 땐 단락 끝이 물음이나 예고로 끝나는지 봐요.',
      '그 물음에 답하는 단락이 바로 뒤예요.',
      RO), p: 900 },
  ],
})

build({
  id: 'order-04',
  typeId: 'R-ORDER',
  title: '글의 순서 — 귀결 · 더하기 표지가 되받는 앞 결과',
  items: ['2025#37', '2024#37', '2023#37'],
  src: '2024#37',
  refrain: RO,
  selection:
    '두 공부 문항은 같은 관계(단락 머리 표지가 앞 단락의 결과 · 생각을 되받아 넘어선다)를 쓰지만 단서가 다르다. 2025#37 은 not only … but also 가 앞 단락의 연구 결과를 되받고 더 불안했다는 관찰을 보탠다. 2024#37 은 Thus 가 처음 행동한 사람의 생각을 받아 처방으로 넘어가고, But some others 가 처방이 필요 없는 사람들로 닫는다. 전이 2023#37 은 Therefore 가 보수 조건을 받는 글이다. 2025#37 은 최근 회차, 2024#37 · 2023#37 은 어느 묶음에도 쓰이지 않았다.',
  task: {
    prompt: ASK,
    options: [
      'Thus · not only 같은 표지가 든 단락을 맨 끝에 놓는다',
      '표지가 되받는 앞 결과 · 생각이 바로 앞 단락 끝에 오도록 잇고, 그 결과를 넘어서는 단락을 뒤에 둔다',
      '사람 이름이 처음 나오는 단락을 맨 앞에 놓는다',
    ],
    accept: 1,
    why: '귀결 · 더하기 표지는 앞에 이미 결과나 생각이 있어야 섭니다. 그 결과가 바로 앞 단락 끝에 있는 차례가 정답이고, 표지 뒤 단락은 그것을 넘어서는 말을 합니다.',
  },
  contrast: {
    same: [
      '두 글 모두 단락 머리 표지(not only, Thus)가 앞 단락의 결과나 생각을 되받았다',
      '표지 뒤 단락은 되받은 말을 넘어섰다 — 관찰을 보태거나, 생각을 처방으로 옮겼다',
      '오답 차례는 표지 단락을 받을 결과보다 앞에 세웠다',
    ],
    different: [
      '새 글은 연구 결과 → 더 보탠 관찰 → 그 까닭을 따지는 단락으로 닫았다',
      '규범 글은 처음 행동한 사람의 생각 → 그래서 처방 → 처방이 필요 없는 다른 사람들로 닫았다',
      '새 글의 표지는 한 문장 안 짝(not only … but also)이었고, 규범 글의 표지는 단락 머리 Thus 와 But 둘이었다',
    ],
    marks: [
      { item: '2025#37', at: 6, note: 'not only — 앞 결과를 되받는다' },
      { item: '2024#37', at: 2, note: 'Thus — 생각을 처방으로' },
    ],
  },
  criterion: {
    rule: '귀결 · 더하기 표지는 앞에 결과나 생각이 있어야 선다. 그 결과가 바로 앞 단락 끝에 오도록 잇고, 표지 뒤 단락이 그것을 넘어서는지 본다.',
    condition: '단락 머리나 첫 문장에 Thus · Therefore · not only … but also · Additionally 같은 표지가 있을 때',
    shortcut: '표지가 되받을 결과 · 생각을 한 줄로 적고, 그 말로 끝나는 단락을 표지 단락 바로 앞에 놓는다',
    breaks: '결과가 두 단락에 나뉘어 있을 때, 표지가 주어진 글의 결과까지 받을 수 있을 때',
    fallback: '표지 뒤 말이 앞의 무엇을 넘어서는지 적는다. 넘어설 말이 바로 앞에 있는 차례만 남기고 마지막 단락이 글을 닫는지 검산한다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '새 글의', en('not only'), ', 규범 글의', en('Thus'), '.',
      '두 표지 모두 앞 단락의 결과를 되받았죠.',
      '새 글의 표지는 무엇을 되받았어? // 줄 선 새가 덜 맞춰 살폈다는 결과.'),
    c('wrapup', 'procedure',
      '규범 글의 표지는 무엇을 받아? // 처음 행동한 사람이 남도 그래야 한다고 여긴다는 생각.',
      '그 생각이 있어야 처방이 서죠.'),
    c('wrapup', 'procedure',
      '끝 단락에서 두 글이 갈려요. 새 글은 더 겁낸 까닭을 따지는 단락으로 닫았어요.',
      '규범 글은 무엇으로 닫았어? // 처방이 필요 없는 다른 사람들.'),
    tip(c('wrapup', 'procedure',
      '그러니 귀결 · 더하기 표지를 보면 바로 앞에 결과가 있는지부터 봐요.',
      '단, 결과가 두 단락에 나뉘어 있으면 어느 쪽인지 따로 따져야 해요.')),
    { ...c('wrapup', 'procedure',
      '그럴 땐 표지 뒤 말이 앞의 무엇을 넘어서는지 적어요.',
      '넘어설 말이 바로 앞에 있는 차례만 남겨요.',
      RO), p: 900 },
  ],
})

// ── 삽입 ─────────────────────────────────────────────────────────────
const RN = '주어진 문장은 앞을 받고, 뒤로 넘긴다. 두 고리가 다 걸리는 자리 하나.'
build({
  id: 'insert-02',
  typeId: 'R-INSERT',
  title: '문장 삽입 — 앞 고리 표지와 뒤 고리 표지',
  items: ['2026#39', '2025#39', 'M2606#38'],
  src: '2026#39',
  refrain: RN,
  selection:
    '두 공부 문항은 같은 관계(고리 하나가 표지로 걸린다)를 쓰지만 표지가 선 자리가 다르다. 2026#39 는 주어진 문장 머리 The difference is that 이 앞의 같은 점(As in the real world)을 요구하는 앞 고리다. 2025#39 는 뒤 문장 머리 Additionally 가 더할 첫 목록을 요구하고 그 목록을 주어진 문장이 대는 뒤 고리다. 전이 M2606#38 은 also 단점 표제가 장점 뒤를 요구하는 글이다. 세 문항 모두 insert-01 에 쓰이지 않았다.',
  task: {
    prompt: ASK,
    options: [
      '주어진 문장과 낱말이 가장 많이 겹치는 문장 바로 뒤에 넣는다',
      '주어진 문장 머리 표지가 요구하는 앞과, 뒤 문장 머리 표지가 요구하는 말이 함께 걸리는 자리에 넣는다',
      '글의 한가운데 자리에 넣고 앞뒤를 맞춘다',
    ],
    accept: 1,
    why: '표지는 주어진 문장 머리에도, 그 자리 뒤 문장 머리에도 설 수 있습니다. 앞 고리와 뒤 고리가 둘 다 걸리는 자리는 하나뿐입니다.',
  },
  contrast: {
    same: [
      '두 문항 모두 고리 하나가 표지(The difference is that, Additionally)로 걸렸다',
      '정답 자리에서 주어진 문장은 앞 문장의 말을 받고, 뒤 문장이 받을 말을 넘겼다',
      '오답 자리는 표지 하나만 걸리고 다른 쪽 고리가 끊겼다',
    ],
    different: [
      '게임 글은 표지가 주어진 문장 머리에 있어, 앞에 같은 점(현실처럼 지각에는 행동이 든다)을 요구했다',
      '사물 글은 표지가 뒤 문장 머리에 있어, 더할 첫 목록(고장 · 수리 · 보관 · 재발견)을 주어진 문장이 대야 했다',
      '게임 글은 앞 고리로 자리를 좁혔고, 사물 글은 뒤 고리로 자리를 좁혔다',
    ],
    marks: [
      { item: '2026#39', at: 3, note: 'As in the real world — 같은 점' },
      { item: '2025#39', at: 5, note: 'Additionally — 더할 첫 목록을 찾는다' },
    ],
  },
  criterion: {
    rule: '주어진 문장 머리 표지는 앞을, 자리 뒤 문장 머리 표지는 주어진 문장을 요구한다. 두 고리가 함께 걸리는 자리 하나에 넣는다.',
    condition: '주어진 문장이나 후보 자리 뒤 문장 머리에 The difference · Additionally · also · however 같은 표지가 있을 때',
    shortcut: '주어진 문장 머리 표지와, 자리마다 뒤 문장 머리 표지를 함께 본다',
    breaks: '뒤 문장 표지가 앞 문장 하나로도 채워질 때, 주어진 문장의 표지가 받을 말이 앞에 둘 이상일 때',
    fallback: '자리마다 주어진 문장을 넣고 앞 고리와 뒤 고리를 둘 다 걸어 본다. 하나만 걸리는 자리는 버린다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '두 문항 모두 고리 하나는 표지가 쥐고 있었죠.',
      '그 표지가 선 자리는 어디였어? // 한 번은 주어진 문장 머리, 한 번은 바로 뒤 문장 머리.'),
    c('wrapup', 'procedure',
      '게임 글은 주어진 문장이 차이를 꺼내요.',
      '그럼 바로 앞엔 뭐가 있어야 해? // 같은 점. 현실처럼 지각에는 행동이 든다는 말.'),
    c('wrapup', 'procedure',
      '사물 글은 뒤 문장의', en('Additionally'), '가 더할 첫 목록을 찾아요.',
      '그 목록은 누가 대? // 주어진 문장. 고장, 수리, 보관, 재발견.'),
    tip(c('wrapup', 'procedure',
      '그러니 자리마다 뒤 문장 머리 표지도 함께 봐 두세요.',
      '단, 뒤 문장 표지가 앞 문장 하나로도 채워지면 안 갈려요.')),
    { ...c('wrapup', 'procedure',
      '그럴 땐 앞 고리와 뒤 고리를 둘 다 걸어 봐요.',
      '하나만 걸리는 자리는 버려요.',
      RN), p: 900 },
  ],
})

build({
  id: 'insert-03',
  typeId: 'R-INSERT',
  title: '문장 삽입 — 표지 없이 뒤 문장이 깔고 가는 사건',
  items: ['2025#38', 'M2609#39', '2024#39'],
  src: '2025#38',
  refrain: RN,
  selection:
    '표층 단서가 약한 삽입 문항 묶음(P4 규칙: 통하지 않는 범위). 두 공부 문항은 같은 관계(뒤 문장이 연결어 없이, 주어진 문장만 꺼내는 사건 · 문제를 전제로 깐다)를 쓰지만 단서가 다르다. 2025#38 은 Once the idea is released 가 정보 유출 위험을 전제로 깐다. M2609#39 는 피라미드 문장이 오래감만이 중요함은 아니라고 반박하려면 살아남음의 문제 제기가 먼저 있어야 한다. 전이 2024#39 는 유추가 깨지는 자리를 내용으로 찾는 글이다. 세 문항 모두 insert-01 에 쓰이지 않았다.',
  task: {
    prompt: ASK,
    options: [
      '연결어가 없으면 글 맨 끝 자리에 넣는다',
      '뒤 문장이 이미 일어난 일처럼 깔고 가는 사건 · 문제를 찾아, 그것을 처음 꺼내는 주어진 문장을 그 앞에 넣는다',
      '주어진 문장의 화제 낱말이 처음 나오는 문장 앞에 넣는다',
    ],
    accept: 1,
    why: '연결어가 없을 때도 뒤 문장은 앞에 있어야 할 사건이나 문제를 전제로 깝니다. 그 전제를 주어진 문장만 꺼낸다면, 주어진 문장이 바로 그 앞입니다.',
  },
  contrast: {
    same: [
      '두 문항 모두 정답 자리 뒤 문장 머리에 연결어가 없었다',
      '뒤 문장은 주어진 문장만 꺼내는 사건(유출) · 문제(살아남음의 함정)를 이미 일어난 일처럼 깔고 갔다',
      '오답 자리는 화제 낱말은 이어져도 뒤 문장의 전제가 비었다',
    ],
    different: [
      '비밀 글은 앞이 비밀의 이점이고, 주어진 문장이 however 로 그 이점을 위험으로 돌렸다',
      '역사 글은 앞이 살아남은 사료 이야기이고, 주어진 문장이 그 살아남음을 문제로 세웠다',
      '비밀 글의 뒤 문장은 사건을 깔았고(풀려나면), 역사 글의 뒤 문장은 반박을 했다(오래감만이 아니다)',
    ],
    marks: [
      { item: '2025#38', at: 5, note: 'released — 깔고 가는 사건' },
      { item: 'M2609#39', at: 4, note: 'durability — 앞의 문제 제기를 요구' },
    ],
  },
  criterion: {
    rule: '뒤 문장이 연결어 없이 깔고 가는 사건 · 문제를 찾고, 그것을 처음 꺼내는 주어진 문장을 바로 앞에 넣는다. 앞 문장과의 고리까지 걸리는지 본다.',
    condition: '후보 자리 뒤 문장에 연결어가 없고, 그 문장이 앞에 없는 사건 · 문제를 이미 일어난 일처럼 말할 때',
    shortcut: '자리마다 뒤 문장이 전제로 깐 사건을 적고, 그 사건이 앞에 이미 있는지 본다. 없는 자리가 후보다',
    breaks: '그 사건이 앞쪽 여러 곳에 흩어져 있을 때, 뒤 문장의 전제가 글 첫머리 화제 하나로도 채워질 때',
    fallback: '주어진 문장을 넣고 앞 → 주어진 문장 → 뒤를 한 줄로 읽는다. 앞을 받고 뒤로 넘기는 자리만 남긴다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '이번엔 뒤 문장 머리에서 연결어를 찾아도 안 나왔죠.',
      '그럼 고리는 뭐였어? // 뒤 문장이 이미 일어난 일처럼 깔고 가는 말.'),
    c('wrapup', 'procedure',
      '비밀 글의 뒤 문장은 아이디어가 풀려나면, 하고 시작해요.',
      '풀려나는 사건은 어디서 처음 나와? // 주어진 문장. 직원이 정보를 흘릴 위험.'),
    c('wrapup', 'procedure',
      '역사 글은 피라미드가 오래 살아남았지만, 오래감만이 중요함은 아니래요.',
      '그 반박이 서려면 앞에 무슨 말이 있어야 해? // 살아남은 게 더 중요하진 않다는 문제 제기.'),
    tip(c('wrapup', 'procedure',
      '표지가 없을 땐 뒤 문장이 깔고 가는 사건이 앞에 있는지 봐요.',
      '단, 그 사건이 앞쪽 여러 곳에 흩어져 있으면 그것만으로는 안 정해져요.')),
    { ...c('wrapup', 'procedure',
      '그럴 땐 주어진 문장을 넣고 앞, 주어진 문장, 뒤를 한 줄로 읽어요.',
      '앞을 받고 뒤로 넘기는지 봐요.',
      RN), p: 900 },
  ],
})

build({
  id: 'insert-04',
  typeId: 'R-INSERT',
  title: '문장 삽입 — 대명사의 수와 지시어의 범위',
  items: ['M2609#38', 'M2606#39', '2023#38'],
  src: 'M2609#38',
  refrain: RN,
  selection:
    '두 공부 문항은 같은 관계(대명사 · 지시어가 받을 말이 자리를 정한다)를 쓰지만 단서가 다르다. M2609#38 은 단수 it 으로 이어지던 나무 이야기에서 뒤 문장의 복수 them 이 받을 잎을 주어진 문장만 댄다(뒤 고리 · 수). M2606#39 는 주어진 문장의 all of this · back and forth 가 앞으로 걷기와 뒤로 걷기를 다 요구한다(앞 고리 · 범위). 전이 2023#38 은 such a feeling 이 받을 느낌 문장 뒤를 찾는 글이다. 세 문항 모두 insert-01 에 쓰이지 않았다.',
  task: {
    prompt: ASK,
    options: [
      '대명사가 나오는 첫 문장 앞에 넣는다',
      '대명사의 수와 지시어가 묶는 범위를 세어, 받을 말이 바로 앞에 다 있고 뒤 대명사가 주어진 문장의 말을 받는 자리에 넣는다',
      '주어진 문장과 주어가 같은 문장 뒤에 넣는다',
    ],
    accept: 1,
    why: '대명사는 수가, 지시어는 범위가 맞아야 받습니다. 받을 말이 바로 앞에 모두 나와 있고, 뒤 문장의 대명사가 주어진 문장의 말을 받는 자리는 하나뿐입니다.',
  },
  contrast: {
    same: [
      '두 문항 모두 대명사 · 지시어가 받을 말이 자리를 정했다',
      '정답 자리에서는 받을 말이 빠짐없이 바로 앞에 있거나, 뒤 대명사가 주어진 문장의 말을 받았다',
      '오답 자리는 받을 말이 아직 덜 나왔거나 수가 맞지 않았다',
    ],
    different: [
      '나무 글은 나무 한 그루를 단수 it 으로 받다가 뒤 문장에 복수 them 이 나오고, 받을 잎은 주어진 문장에만 있었다',
      '걷기 글은 주어진 문장의 all of this · back and forth 가 앞으로 걷기와 뒤로 걷기를 다 요구해, 뺄셈 문장 뒤였다',
      '나무 글은 뒤 고리의 수를 셌고, 걷기 글은 앞 고리의 범위를 셌다',
    ],
    marks: [
      { item: 'M2609#38', at: 5, note: 'them — 복수가 받을 말' },
      { item: 'M2606#39', at: 5, note: 'backwards — back and forth 의 뒤쪽' },
    ],
  },
  criterion: {
    rule: '대명사의 수와 지시어의 범위를 센다. 받을 말이 바로 앞에 모두 있고, 뒤 문장의 대명사가 주어진 문장의 말을 받는 자리에 넣는다.',
    condition: '주어진 문장이나 자리 뒤 문장에 it · them · they · all of this · such 같은 대명사 · 지시어가 있을 때',
    shortcut: '대명사가 단수인지 복수인지, 지시어가 몇 가지를 묶는지 먼저 센다',
    breaks: '받을 말이 앞에 둘 이상 있을 때, 단수 · 복수가 같은 대상을 번갈아 받을 때',
    fallback: '넣고 읽어 앞에서 받은 말이 뒤로 그대로 넘어가는지 본다. 끊기는 자리는 버린다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '여러분, 두 문항 다 대명사와 지시어가 고리였어요.',
      '근데 무엇을 셌어? // 한 번은 수, 한 번은 범위.'),
    c('wrapup', 'procedure',
      '나무 글은 한동안 나무 한 그루를', en('it'), '으로만 받아요.',
      '그러다 복수', en('them'), '이 나와요. 받을 복수는 어디 있어? // 주어진 문장의 잎.'),
    c('wrapup', 'procedure',
      '걷기 글의 주어진 문장은 이 모든 것, 앞뒤로 걷기를 말해요.',
      '그럼 뒤로 걷기가 나온 뒤야, 앞이야? // 뒤. 뺄셈 문장 다음이에요.'),
    tip(c('wrapup', 'procedure',
      '요령 하나. 대명사의 수와 지시어의 범위부터 세는 거, 빨라요.',
      '단, 받을 말이 앞에 둘 이상 있으면 수만으로는 안 갈려요.')),
    { ...c('wrapup', 'procedure',
      '그럴 땐 넣고 읽어, 앞에서 받은 말이 뒤로 그대로 넘어가는지 봐요.',
      '끊기는 자리는 버려요.',
      RN), p: 900 },
  ],
})

// ── 빈칸 ─────────────────────────────────────────────────────────────
const RB = '빈칸은 지문에 이미 있는 말을 다시 말한 자리. 넣어 읽어 그 말과 같은 뜻인지 본다.'
const blankTask = (wrong1, right, wrong2, why) => ({ prompt: ASK, options: [wrong1, right, wrong2], accept: 1, why })

build({
  id: 'blank-02',
  typeId: 'R-BLANK',
  title: '빈칸 추론 — 바로 곁과 맨 앞이 다시 말한 말',
  items: ['2026#32', 'M2606#32', '2026#33'],
  src: '2026#32',
  refrain: RB,
  selection:
    '두 공부 문항은 같은 관계(빈칸 문장이 글에 이미 나온 말을 다시 말한다)를 쓰지만 다시 말할 말의 자리가 다르다. 2026#32 는 빈칸 바로 뒤 in effect 가 같은 말을 붙인다. M2606#32 는 첫 문장의 impression 이 끝 빈칸의 느낌을 정한다. 전이 2026#33 은 빈칸 바로 앞 문장(how each reacts)이 조건을 다시 말하는 글이다. 세 문항 모두 blank-01 에 쓰이지 않았다.',
  task: blankTask(
    '빈칸 문장의 낱말이 가장 많이 겹치는 선지를 고른다',
    '빈칸 문장이 다시 말하는 말을 바로 곁이나 글 머리에서 찾고, 넣어 읽어 같은 뜻인 선지를 고른다',
    '글의 화제 낱말이 들어간 선지를 고른다',
    '빈칸은 지문에 이미 있는 말을 다른 말로 다시 쓴 자리입니다. in effect 같은 바꿔 말하기 표지가 바로 곁에 붙기도 하고, 글 머리의 주장이 끝에서 되풀이되기도 합니다.',
  ),
  contrast: {
    same: [
      '두 빈칸 모두 글 끝 문장에 있었고, 글에 이미 나온 말을 다시 말하는 자리였다',
      '정답은 그 말을 다른 낱말로 옮겼다 — 곁에 없는 독자의 반응을 미리 짚기, 생김새를 들은 것 같은 느낌',
      '오답은 지문 낱말(문체, 지식, 무리)을 빌려 다른 쪽으로 갔다',
    ],
    different: [
      '글쓰기 글은 빈칸 바로 뒤 in effect 가 다시 말할 말(가상 대화의 양쪽을 다 상상하기)을 붙였다',
      '얼굴 묘사 글은 글 머리 문장의 인상(impression)까지 거슬러 가야 했고, 그사이 예시가 같은 말을 받쳤다',
      '한 글은 같은 문장 안에서, 다른 글은 글의 처음과 끝에서 같은 말이 짝을 이뤘다',
    ],
    marks: [
      { item: '2026#32', at: 6, note: 'in effect — 바로 곁에서 다시 말하기' },
      { item: 'M2606#32', at: 0, note: 'impression — 맨 앞의 같은 말' },
    ],
  },
  criterion: {
    rule: '빈칸 문장이 다시 말하는 말을 찾는다. 바로 곁의 바꿔 말하기 표지 뒤를 먼저 보고, 없으면 글 머리의 주장까지 거슬러 가 넣어 읽는다.',
    condition: '빈칸이 글 뒤쪽에 있고, 곁에 in effect · in other words 같은 표지가 있거나 글 머리 문장이 주장일 때',
    shortcut: '빈칸 바로 앞뒤의 바꿔 말하기 표지부터 찾는다',
    breaks: '표지가 없을 때, 곁의 문장이 예시라 같은 말이 아니라 사례일 때',
    fallback: '글 머리의 주장을 한 줄로 적고, 선지를 빈칸에 넣어 그 줄과 같은 뜻인지 대 본다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '여러분, 두 빈칸 다 글 끝 문장에 있었어요.',
      '그럼 다시 말할 말은 어디 있었어? // 한 번은 바로 곁, 한 번은 맨 앞.'),
    c('wrapup', 'procedure',
      '글쓰기 글은 빈칸 바로 뒤에', en('in effect'), '가 붙어요.',
      '그 뒤는 뭐래? // 가상 대화의 양쪽을 다 상상해야 한다.'),
    c('wrapup', 'procedure',
      '얼굴 묘사 글은 글 머리에서 작가는 인상만 준다고 했어요.',
      '그럼 끝의 빈칸은 무슨 느낌이야? // 생김새를 정확히 들은 것 같은 느낌.'),
    tip(c('wrapup', 'procedure',
      '요령 하나. 빈칸 곁의 바꿔 말하기 표지부터 보는 거, 빨라요.',
      '단, 그런 표지가 없으면 글 머리까지 거슬러 가야 해요.')),
    { ...c('wrapup', 'procedure',
      '그럴 땐 글 머리의 주장을 한 줄로 적어요.',
      '선지를 빈칸에 넣어 그 줄과 같은지 대 봐요.',
      RB), p: 900 },
  ],
})

build({
  id: 'blank-03',
  typeId: 'R-BLANK',
  title: '빈칸 추론 — 글 머리 빈칸을 뒤가 풀어 주는 글',
  items: ['2025#31', 'M2609#34', 'M2609#33'],
  src: '2025#31',
  refrain: RB,
  selection:
    '두 공부 문항은 같은 관계(빈칸이 첫 문장이고 뒤 문장들이 같은 말을 풀어 준다)를 쓰지만 단서가 다르다. 2025#31 은 inhabit · drawn into · shares 처럼 비슷한 묘사가 쌓여 같은 말을 되풀이한다. M2609#34 는 예시 하나 뒤 hence 결론(추첨이 필요하다)으로 접는다. 전이 M2609#33 은 글 머리 빈칸 뒤에 습지를 숲으로 바꾼 사례가 오는 글이다. 세 문항 모두 blank-01 에 쓰이지 않았다.',
  task: blankTask(
    '글 머리 빈칸이면 첫 문장 낱말만으로 선지를 고른다',
    '뒤에서 되풀이되는 말이나 예시 뒤 결론을 모아 한 말로 접고, 넣어 읽어 같은 뜻인 선지를 고른다',
    '뒤 문장에 가장 자주 나온 낱말이 든 선지를 고른다',
    '글 머리 빈칸은 글 전체가 풀어 주는 자리입니다. 비슷한 묘사가 되풀이되면 그것을 접고, 예시가 오면 예시 뒤 결론 문장까지 가서 접습니다.',
  ),
  contrast: {
    same: [
      '두 빈칸 모두 글 머리 문장에 있었고, 뒤 문장들이 같은 말을 풀어 주었다',
      '정답은 뒤에서 풀어 준 말을 한 말로 접었다 — 몸소 빠져드는 관여, 무작위나 다른 결정 수단',
      '오답은 뒤 낱말 하나(문학, 결정, 투표)를 빌려 접은 말과 다른 쪽으로 갔다',
    ],
    different: [
      '문학 글은 글 속에 들어가 산다 · 끌려 들어간다 · 감정을 나눈다처럼 비슷한 묘사가 여러 번 쌓였다',
      '투표 글은 둘이 서로 다른 쪽을 고르는 예시 하나 뒤에, 그래서 추첨이 필요하다는 결론으로 접었다',
      '한 글은 되풀이를 모아야 했고, 다른 글은 예시 다음 결론 문장까지 가야 했다',
    ],
    marks: [
      { item: '2025#31', at: 4, note: 'inhabit — 되풀이되는 묘사' },
      { item: 'M2609#34', at: 3, note: 'lotteries — 예시 뒤 결론' },
    ],
  },
  criterion: {
    rule: '글 머리 빈칸은 뒤가 풀어 준다. 되풀이되는 말을 모아 접거나 예시 뒤 결론 문장을 찾아, 넣어 읽어 같은 뜻인 선지를 고른다.',
    condition: '빈칸이 글 머리 문장이고, 뒤에 비슷한 묘사가 되풀이되거나 예시와 결론이 이어질 때',
    shortcut: '뒤에서 두 번 이상 되풀이되는 말을 모은다',
    breaks: '뒤가 예시 하나뿐일 때, 되풀이되는 말이 화제일 뿐 빈칸 자리 말이 아닐 때',
    fallback: '예시가 무엇을 보여 주려고 나왔는지 한 줄로 적고, 그 줄과 같은 뜻인 선지를 넣어 읽는다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '여러분, 두 빈칸 다 글 맨 앞에 있었어요.',
      '그럼 다시 말한 말은 어디 있었어? // 뒤 전체. 뒤가 빈칸을 풀어 줘요.'),
    c('wrapup', 'procedure',
      '문학 글은 같은 말을 여러 번 했어요. 글 속에 들어가 산다, 끌려 들어간다, 감정을 나눈다.',
      '그 셋을 한 말로 접으면? // 몸소 빠져드는 관여.'),
    c('wrapup', 'procedure',
      '투표 글은 예시 하나를 들었어요. 둘이 서로 다른 쪽을 고르면 정할 길이 없대요.',
      '그래서 뭐가 필요하대? // 추첨. 그게 빈칸 자리예요.'),
    tip(c('wrapup', 'procedure',
      '요령 하나. 뒤에서 되풀이되는 말을 모으는 거, 빨라요.',
      '단, 뒤가 예시 하나뿐이면 예시 다음 결론 문장까지 가야 해요.')),
    { ...c('wrapup', 'procedure',
      '그럴 땐 예시가 무엇을 보여 주려는지 한 줄로 적어요.',
      '그 줄과 같은 뜻인 선지를 넣어 읽어요.',
      RB), p: 900 },
  ],
})

build({
  id: 'blank-04',
  typeId: 'R-BLANK',
  title: '빈칸 추론 — 필자가 뒤집어 둔 방향을 잇는 자리',
  items: ['2025#32', 'M2609#32', '2025#34'],
  src: '2025#32',
  refrain: RB,
  selection:
    '두 공부 문항은 같은 관계(빈칸 앞에서 「A가 아니라 그 반대」로 방향을 뒤집어 두고, 빈칸이 그 방향을 잇는다)를 쓰지만 단서가 다르다. 2025#32 는 생각 통제가 아니라 정반대인 해방이라는 말이 빈칸 몇 문장 앞에 있다. M2609#32 는 공감이 갈등을 막지 못하고 오히려 키운다는 근거가 여럿 쌓인 뒤 Thus 로 접는다. 전이 2025#34 는 규칙이 막지 않고 만든다는 쪽으로 뒤집은 글이다. 세 문항 모두 blank-01 에 쓰이지 않았다.',
  task: blankTask(
    '빈칸 앞 낱말을 그대로 되풀이하는 선지를 고른다',
    '빈칸 앞에서 필자가 뒤집어 둔 방향을 찾고, 빈칸 문장이 그 방향을 잇는 선지를 넣어 읽어 고른다',
    '세상에서 흔히 하는 말과 같은 선지를 고른다',
    '필자는 흔한 생각을 not · In fact 로 뒤집고 그 반대쪽을 주장합니다. 빈칸 문장은 그 뒤집힌 방향을 이어 말하므로, 통념 쪽 선지는 방향이 거꾸로입니다.',
  ),
  contrast: {
    same: [
      '두 글 모두 빈칸 앞에서 「A가 아니라 그 반대」로 방향을 한 번 뒤집어 두었다',
      '정답은 뒤집힌 쪽(풀어 줌, 거꾸로 일함)을 다른 낱말로 이었다',
      '오답은 뒤집기 전 통념(받아들임, 해결의 실마리)이나 지문에 없는 쪽으로 갔다',
    ],
    different: [
      '교육 글은 생각 통제가 아니라 정반대인 해방이라는 짧은 뒤집기가 빈칸 몇 문장 앞에 있었다',
      '공감 글은 비판론의 근거가 여럿 쌓인 끝에 Thus 로 접어, 뒤집기는 비판론 첫머리에 있었다',
      '한 글은 짧게 거슬러 가면 됐고, 다른 글은 근거 여럿을 지나 비판론 첫머리까지 가야 했다',
    ],
    marks: [
      { item: '2025#32', at: 3, note: 'reverse — 뒤집은 방향' },
      { item: 'M2609#32', at: 2, note: 'worse — 막지 않고 키운다' },
    ],
  },
  criterion: {
    rule: '빈칸 앞에서 필자가 뒤집어 둔 방향(통념 → 그 반대)을 찾고, 빈칸 문장이 그 방향을 잇는지 넣어 읽어 본다.',
    condition: '빈칸 앞에 not · rather · In fact · the very reverse 같은 뒤집기 표지가 있을 때',
    shortcut: '뒤집기 표지가 있는 문장을 먼저 찾아, 뒤집힌 쪽을 한 낱말로 적는다',
    breaks: '뒤집기가 두 번 나올 때, 빈칸 문장 안에 다시 But 이 있어 방향이 한 번 더 꺾일 때',
    fallback: '빈칸 앞 문장들을 찬성 · 반대로 표시하고, 빈칸 문장이 어느 편 말을 잇는지 본 뒤 선지를 넣어 읽는다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '여러분, 두 글 다 빈칸 앞에서 방향을 한 번 뒤집어 놓았어요.',
      '교육 글은 생각 통제가 아니라 그 정반대, 정신의 해방이래요.',
      '그럼 빈칸은 묶는 쪽이야, 풀어 주는 쪽이야? // 풀어 주는 쪽.'),
    c('wrapup', 'procedure',
      '공감 글은 공감이 갈등을 막지 못하고 오히려 키운대요.',
      '그 뒤', en('Thus'), '로 접으니, 공감을 더 하라는 처방은 어떻게 돼? // 갈등 앞에선 거꾸로 일한다.'),
    c('wrapup', 'procedure',
      '달랐던 건 거리예요. 교육 글은 뒤집은 말이 빈칸 몇 문장 앞에 있었어요.',
      '공감 글은 어디까지 거슬러 갔어? // 근거 여럿을 지나 비판론 첫머리까지.'),
    tip(c('wrapup', 'procedure',
      '요령 하나. 뒤집기 표지가 든 문장부터 찾는 거, 빨라요.',
      '단, 뒤집기가 두 번 나오면 마지막 방향을 따라가야 해요.')),
    { ...c('wrapup', 'procedure',
      '그럴 땐 빈칸 앞 문장들을 찬성, 반대로 표시해 봐요.',
      '빈칸 문장이 어느 편을 잇는지 보고 넣어 읽어요.',
      RB), p: 900 },
  ],
})

build({
  id: 'blank-05',
  typeId: 'R-BLANK',
  title: '빈칸 추론 — 문장 틀이 정하는 방향',
  items: ['M2706#33', 'M2706#34', 'M2606#33'],
  src: 'M2706#33',
  refrain: RB,
  selection:
    '두 공부 문항은 같은 관계(빈칸 문장의 구문 틀이 빈칸 말의 방향 · 자리를 정하고, 내용은 지문의 다른 문장이 채운다)를 쓰지만 틀이 다르다. M2706#33 은 The more … 비례 틀이고 뒤 문장 the greater … the more biased 가 방향을 확정한다. M2706#34 는 not only A but B 틀이고 B 자리는 앞의 future presence 믿음이 채운다. 전이 M2606#33 은 For a brief moment … but 틀이 시간 길이로 이득과 손실을 가르는 글이다. 세 문항 모두 blank-01 에 쓰이지 않았다.',
  task: blankTask(
    '틀은 무시하고 지문 낱말이 많이 든 선지를 고른다',
    '빈칸 문장의 틀(비례 · 짝 · 대비)로 방향과 자리를 정하고, 같은 말을 한 지문 문장으로 내용을 채워 넣어 읽는다',
    '빈칸 앞 반쪽과 같은 낱말을 되풀이하는 선지를 고른다',
    '비례 · 짝 · 대비 틀은 빈칸에 올 말의 방향과 자리를 정합니다. 틀은 방향만 주므로, 내용은 같은 말을 한 지문 문장에서 가져와야 합니다.',
  ),
  contrast: {
    same: [
      '두 빈칸 모두 문장 틀(더할수록 더, A뿐 아니라 B)이 빈칸에 올 말의 방향과 자리를 먼저 정했다',
      '내용은 지문의 다른 문장이 채웠다 — 작은 닮음만으로도 잘못 본다, 작품의 앞날을 믿는다',
      '오답은 틀의 방향을 뒤집거나(더 많이 찾는다), 틀은 맞아도 지문에 없는 내용(당장의 이익)을 넣었다',
    ],
    different: [
      '감정 글은 비례 틀이라, 바로 뒤 문장의 the greater … the more 가 방향을 한 번 더 확정했다',
      '수집가 글은 not only A but B 틀이라, B 자리는 앞쪽 수표 문장의 앞날 믿음이 채웠다',
      '한 글은 방향을 빈칸 뒤에서, 다른 글은 내용을 빈칸 앞에서 가져왔다',
    ],
    marks: [
      { item: 'M2706#33', at: 8, note: 'greater — 비례의 방향' },
      { item: 'M2706#34', at: 2, note: 'future — B 자리를 채우는 말' },
    ],
  },
  criterion: {
    rule: '빈칸 문장의 틀로 빈칸 말의 방향과 자리를 먼저 정하고, 같은 말을 한 지문 문장으로 내용을 채워 넣어 읽는다.',
    condition: '빈칸 문장이 The more … the more · not only … but · For a moment … but 같은 짝 틀일 때',
    shortcut: '틀의 반대편(빈칸이 아닌 쪽)부터 읽어 방향을 정한다',
    breaks: '틀은 방향만 주고 내용은 주지 않을 때, 틀 안에 부정어가 섞여 방향이 한 번 꺾일 때',
    fallback: '틀로 정한 방향을 한 줄로 적고, 그 방향과 같은 말을 한 지문 문장을 찾아 선지를 넣어 읽는다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '여러분, 두 빈칸 다 문장 틀이 먼저 말을 걸었어요.',
      '하나는 더할수록 더, 하나는 이것뿐 아니라 저것도.',
      '틀이 정해 주는 건 뭐야? // 빈칸에 올 말의 방향과 자리.'),
    c('wrapup', 'procedure',
      '감정 글은 감정이 클수록, 하고 빈칸이 와요.',
      '닮음이 더 필요해, 덜 필요해? // 덜. 작은 닮음만으로도 잘못 본다고 했으니까요.'),
    c('wrapup', 'procedure',
      '수집가 글은 저것도 자리가 빈칸이에요.',
      '그 자리 말은 어디서 왔어? // 수표에 서명하며 작품의 앞날을 믿는다는 문장.'),
    tip(c('wrapup', 'procedure',
      '요령 하나. 짝 틀이 보이면 빈칸 반대편부터 읽는 거, 빨라요.',
      '단, 틀은 방향만 줘요. 내용은 지문의 다른 문장이 채워야 해요.')),
    { ...c('wrapup', 'procedure',
      '그래서 틀로 방향을 정한 뒤, 같은 말을 한 문장을 찾아 넣어 읽어요.',
      RB), p: 900 },
  ],
})

build({
  id: 'blank-06',
  typeId: 'R-BLANK',
  title: '빈칸 추론 — 사례가 보여 준 원리를 접는 자리',
  items: ['M2606#31', '2025#33', '2026#31'],
  src: 'M2606#31',
  refrain: RB,
  selection:
    '두 공부 문항은 같은 관계(구체 사례가 보여 준 것을 빈칸이 원리로 접는다)를 쓰지만 사례의 자리가 다르다. M2606#31 은 빈칸이 맨 앞이고, 뒤의 개미 · 범고래 사례와 왜 놓아주느냐는 물음이 의도를 가리킨다. 2025#33 은 광고 산업이 깨어 있는 시간을 팔아넘긴다는 사례가 앞에 있고, 빈칸이 공짜 뒤에서 팔리는 것을 결론으로 접는다. 전이 2026#31 은 양쪽 시장을 아는 일을 사업으로 삼았다는 사례가 빈칸의 열쇠를 정하는 글이다. 세 문항 모두 blank-01 에 쓰이지 않았다.',
  task: blankTask(
    '사례에 나온 낱말을 그대로 담은 선지를 고른다',
    '사례가 무엇을 보여 주려고 나왔는지 한 줄로 접고, 그 원리와 같은 뜻인 선지를 넣어 읽어 고른다',
    '사례와 상관없이 글의 화제를 가장 넓게 말한 선지를 고른다',
    '사례는 빈칸의 원리를 보여 주려고 나옵니다. 사례 속 낱말이 아니라, 사례가 왜 그렇게 되는지를 접은 말이 빈칸 자리입니다.',
  ),
  contrast: {
    same: [
      '두 글 모두 구체 사례(먹지 않을 물범을 되풀이해 잡는 범고래, 깨어 있는 시간을 파는 광고 산업)가 빈칸의 원리를 보여 주었다',
      '정답은 사례 속 낱말이 아니라, 사례가 왜 그런지를 접은 말(의도, 팔리는 것은 나)이었다',
      '오답은 사례 겉의 느낌(위안, 사생활 침해)을 원리처럼 세웠다',
    ],
    different: [
      '동물 글은 빈칸이 맨 앞이고 사례가 뒤에 와, 왜 놓아주느냐는 물음이 목적을 가리켰다',
      '광고 글은 사례가 앞에 오고 빈칸이 뒤에서 결론으로 접었다',
      '한 글은 물음이 원리를 짚었고, 다른 글은 공짜의 값을 누가 치르느냐는 조건문이 원리를 짚었다',
    ],
    marks: [
      { item: 'M2606#31', at: 3, note: 'release — 왜 놓아주는가' },
      { item: '2025#33', at: 1, note: 'selling — 시간을 판다' },
    ],
  },
  criterion: {
    rule: '사례가 무엇을 보여 주려고 나왔는지 한 줄로 접고, 그 원리와 같은 뜻인 선지를 빈칸에 넣어 읽는다.',
    condition: '빈칸 문장이 일반 진술이고, 앞이나 뒤에 구체 사례가 붙어 있을 때',
    shortcut: '사례 끝의 물음이나 조건문(왜 · if)이 무엇을 짚는지 먼저 본다',
    breaks: '사례가 둘 이상이고 서로 다른 점을 보일 때, 사례 겉의 감정 낱말이 선지에 그대로 있을 때',
    fallback: '사례마다 「그래서 무엇이 드러나나」를 한 줄로 적고, 두 줄에 공통인 말을 빈칸 자리로 삼는다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '여러분, 두 글 다 구체 사례가 빈칸의 원리를 보여 줬어요.',
      '범고래, 그리고 광고 산업.',
      '정답은 사례 속 낱말이었어? // 아니요. 사례가 왜 그런지를 접은 말.'),
    c('wrapup', 'procedure',
      '동물 글은 빈칸이 맨 앞이에요. 뒤에 범고래가 먹지도 않을 물범을 놓아줘요.',
      '왜 놓아주느냐는 물음이 짚는 건 뭐야? // 가르치려는 목적, 곧 의도.'),
    c('wrapup', 'procedure',
      '광고 글은 사례가 앞이에요. 깨어 있는 시간을 붙잡아 남에게 판대요.',
      '그럼 공짜 뒤에서 팔리는 건 누구야? // 나.'),
    tip(c('wrapup', 'procedure',
      '요령 하나. 사례 끝의 물음이나 조건문부터 보는 거, 빨라요.',
      '단, 사례가 둘이고 서로 다른 점을 보이면 그것만으로는 안 접혀요.')),
    { ...c('wrapup', 'procedure',
      '그럴 땐 사례마다 그래서 무엇이 드러나는지 적고, 공통인 말을 찾아요.',
      RB), p: 900 },
  ],
})

build({
  id: 'blank-07',
  typeId: 'R-BLANK',
  title: '빈칸 추론 — 앞 문장의 말을 다른 자리로 옮긴 빈칸',
  items: ['M2606#34', 'M2706#31', 'M2609#31'],
  src: 'M2606#34',
  refrain: RB,
  selection:
    '두 공부 문항은 같은 관계(빈칸 앞 문장에 같은 대상을 말하는 말이 이미 있고, 빈칸은 그 말을 다른 낱말로 옮긴다)를 쓰지만 옮기는 방식이 다르다. M2606#34 는 Moving up in scale 로 일상의 spatial circumstances 를 큰 규모로 옮긴다. M2706#31 은 usually for contemplation, research, display 처럼 목적이 붙은 상태를 한 낱말로 접는다. 전이 M2609#31 은 뒤의 크기 순서 배치가 빈칸의 장치를 다시 말하는 글이다. 세 문항 모두 blank-01 에 쓰이지 않았다.',
  task: blankTask(
    '빈칸 문장 안의 낱말과 소리가 비슷한 선지를 고른다',
    '빈칸 앞에서 같은 대상을 말한 말을 찾고, 그 말을 규모 · 낱말만 바꿔 옮긴 선지를 넣어 읽어 고른다',
    '빈칸 뒤 사례 하나에만 맞는 선지를 고른다',
    '빈칸은 앞에서 이미 말한 대상을 다른 자리에서 다시 부르는 말입니다. 규모가 커지거나 한 낱말로 접혀도, 같은 대상을 같은 방향으로 말해야 합니다.',
  ),
  contrast: {
    same: [
      '두 빈칸 모두 앞 문장에 같은 대상을 말한 말(공간 사정, 목적이 붙은 상태)이 이미 있었다',
      '정답은 그 말을 다른 낱말로 옮겼다 — 현상이 지표면에 어떻게 놓였는가, 바라는 상태',
      '오답은 화제 낱말(충돌, 자원, 불안정)을 빌려 앞 말과 다른 대상으로 갔다',
    ],
    different: [
      '지리 글은 Moving up in scale 로 일상의 공간 사정을 큰 규모로 옮겨 같은 말을 다시 했다',
      '보존 글은 관조 · 연구 · 전시라는 목적이 붙은 상태를 바라는이라는 한 낱말로 접었다',
      '한 글은 규모를 키웠고, 다른 글은 여러 말을 한 낱말로 줄였다',
    ],
    marks: [
      { item: 'M2606#34', at: 4, note: 'spatial — 앞의 같은 말' },
      { item: 'M2706#31', at: 1, note: 'display — 목적이 붙은 상태' },
    ],
  },
  criterion: {
    rule: '빈칸 앞에서 같은 대상을 말한 말을 찾고, 빈칸이 그 말을 규모나 낱말만 바꿔 옮긴 것인지 넣어 읽어 본다.',
    condition: '빈칸 바로 앞 문장이 같은 대상을 다른 크기 · 다른 말로 이미 말했을 때',
    shortcut: 'Moving up in scale · usually for 같은 넓히기 · 목적 표지를 찾아 그 앞 말을 적는다',
    breaks: '앞 문장이 같은 대상이 아니라 대비되는 대상을 말할 때, 목적이 여럿이라 한 낱말로 안 접힐 때',
    fallback: '빈칸 문장의 주어가 무엇을 하려는지 적고, 앞 문장 가운데 같은 주어 · 같은 대상을 말한 문장을 골라 선지를 넣어 읽는다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '여러분, 두 빈칸 다 앞 문장에 같은 말이 이미 있었어요.',
      '빈칸은 그 말을 어떻게 했어? // 다른 낱말로 옮겼어요.'),
    c('wrapup', 'procedure',
      '지리 글은 일상에도 공간 사정을 알아야 한다고 했어요.',
      '규모를 키우면 무엇을 알아야 해? // 현상이 지표면에 어떻게 놓였는가.'),
    c('wrapup', 'procedure',
      '보존 글은 관조, 연구, 전시를 위해 지킨다고 했죠.',
      '그런 목적이 붙은 상태를 한 낱말로 하면? // 바라는 상태.'),
    tip(c('wrapup', 'procedure',
      '요령 하나. 넓히기 표지나 목적 표지 앞 말을 적는 거, 빨라요.',
      '단, 앞 말이 같은 대상일 때만이에요. 대비되는 대상이면 거꾸로 가요.')),
    { ...c('wrapup', 'procedure',
      '그럴 땐 빈칸 문장의 주어가 무엇을 하려는지 적고, 같은 대상을 말한 문장과 대 봐요.',
      RB), p: 900 },
  ],
})

build({
  id: 'blank-08',
  typeId: 'R-BLANK',
  title: '빈칸 추론 — 인용된 말이 빈칸의 이유를 정하는 글',
  items: ['M2706#32', '2023#32', '2024#31'],
  src: 'M2706#32',
  refrain: RB,
  selection:
    '두 공부 문항은 같은 관계(앞에 인용된 권위의 말이 빈칸 문장의 이유를 정한다)를 쓰지만 이어 주는 표지가 다르다. M2706#32 는 Freud 의 말(누구도 비밀을 지키지 못한다) 뒤 No wonder 가 결과를 낸다. 2023#32 는 언어학자의 말(말투는 들은 것의 합성)을 If … then 으로 받고 because 빈칸이 그 이유를 다시 쓴다. 전이 2024#31 은 뒤 문장(적힌 말이 뜻하는 바가 아니다)이 빈칸을 정하는 글이다. M2706#32 는 최근 회차, 2023#32 · 2024#31 은 어느 묶음에도 쓰이지 않았다.',
  task: blankTask(
    '인용문 속 낱말을 그대로 옮긴 선지를 고른다',
    '인용된 말이 무엇을 주장하는지 한 줄로 적고, 빈칸 문장이 그 주장의 결과나 이유를 다시 말하는 선지를 넣어 읽어 고른다',
    '인용한 사람의 유명한 생각과 가장 가까운 선지를 고른다',
    '인용은 빈칸의 이유를 대려고 나옵니다. No wonder · because 같은 표지가 인용의 주장과 빈칸 문장을 잇고, 빈칸은 그 주장을 다른 말로 다시 씁니다.',
  ),
  contrast: {
    same: [
      '두 글 모두 앞에 인용된 말(누구도 비밀을 못 지킨다, 말투는 들은 것의 합성)이 빈칸의 이유를 댔다',
      '정답은 그 주장을 빈칸 자리 말로 옮겼다 — 속뜻과 감정을 숨기기 어렵다, 남과 가장 많이 마주친다',
      '오답은 인용 속 낱말이나 화제(비언어 행동, 예술가)를 빌려 이유와 다른 쪽으로 갔다',
    ],
    different: [
      '비언어 글은 인용 뒤 No wonder 가 결과를 냈고, 빈칸은 그 결과 쪽이었다',
      '도시 글은 인용을 If … then 으로 받아 조건을 세우고, because 빈칸이 그 조건을 이유로 다시 썼다',
      '한 글은 인용에서 결과로 내려갔고, 다른 글은 결과(도시가 취향을 바꾼다)에서 이유로 올라갔다',
    ],
    marks: [
      { item: 'M2706#32', at: 5, note: 'secret — 인용된 주장' },
      { item: '2023#32', at: 4, note: 'heard — 들은 것의 합성' },
    ],
  },
  criterion: {
    rule: '인용된 말이 무엇을 주장하는지 한 줄로 적고, 빈칸 문장이 그 주장의 결과나 이유를 다시 말하는지 넣어 읽어 본다.',
    condition: '빈칸 앞에 학자 · 인물의 말이 인용되고, No wonder · because · If … then 이 빈칸 문장과 잇고 있을 때',
    shortcut: '인용 바로 뒤 표지가 결과(No wonder)인지 이유(because)인지 먼저 본다',
    breaks: '인용이 필자가 반박하려고 든 말일 때, 인용과 빈칸 사이에 다른 근거 문장이 끼어 있을 때',
    fallback: '인용을 빼고 필자 자신의 말만 이어 읽어, 빈칸 문장이 앞 문장들의 결론인지 이유인지 정한 뒤 선지를 넣는다',
  },
  contrastCues: [
    c('wrapup', 'procedure',
      '여러분, 두 글 다 앞에 인용된 말이 빈칸의 이유를 댔어요.',
      '하나는 정신분석가, 하나는 언어학자.',
      '정답은 인용 속 낱말이었어? // 아니요. 그 주장을 빈칸 자리 말로 옮긴 것.'),
    c('wrapup', 'procedure',
      '비언어 글은 누구도 비밀을 못 지킨다는 말 뒤에', en('No wonder'), '가 와요.',
      '그래서 무엇이 어렵대? // 마주 앉아 속뜻과 감정을 숨기기.'),
    c('wrapup', 'procedure',
      '도시 글은 말투가 들은 것의 합성이라는 말을 조건으로 세웠어요.',
      '그럼 도시가 취향을 바꾸는 까닭은? // 남과 가장 많이 마주치니까.'),
    tip(c('wrapup', 'procedure',
      '요령 하나. 인용 뒤 표지가 결과인지 이유인지 먼저 보는 거, 빨라요.',
      '단, 필자가 반박하려고 든 인용이면 방향이 거꾸로예요.')),
    { ...c('wrapup', 'procedure',
      '그럴 땐 인용을 빼고 필자 말만 이어 읽어요.',
      '빈칸이 결론인지 이유인지 정하고 넣어 봐요.',
      RB), p: 900 },
  ],
})

// ── 전이 문항 단일 사용 검사 · 등록 목록 ─────────────────────────────
{
  const { study, transfer } = existingRoles()
  const myStudy = new Set(built.flatMap((b) => b.study))
  const myTransfer = built.map((b) => b.transfer)
  const errs = []
  for (const t of myTransfer) {
    if (study.has(t) || myStudy.has(t)) errs.push(`전이 ${t} 가 다른 묶음의 공부 문항이다`)
    if (transfer.has(t)) errs.push(`전이 ${t} 가 다른 묶음의 전이이기도 하다`)
    if (myTransfer.filter((x) => x === t).length > 1) errs.push(`전이 ${t} 가 이 조 안에서 두 번 쓰였다`)
  }
  for (const s of myStudy) if (transfer.has(s)) errs.push(`공부 ${s} 가 다른 묶음의 전이 문항이다`)
  if (errs.length) {
    console.error(errs.join('\n'))
    process.exit(1)
  }
  const camel = (id) => id.replace(/-(\d+)$/, '$1').replace(/-([a-z0-9])/g, (_, x) => x.toUpperCase())
  const reg = {
    crew: 2,
    note: 'load.ts 등록은 리드가 한다 — imports 를 import 줄에, entries 를 BUNDLES 배열에 넣는다',
    bundles: built,
    imports: built.flatMap((b) => [`import ${camel(b.id)} from './${b.id}.json'`, `import ${camel(b.id)}Lecture from './${b.id}.lecture.json'`]),
    entries: built.map((b) => `{ def: ${camel(b.id)} as unknown as BundleDef, lecture: lectureOf(${camel(b.id)}Lecture) },`),
  }
  if (!ONLY) fs.writeFileSync(path.join(__dirname, 'crew2-register.json'), JSON.stringify(reg, null, 2) + '\n')
  console.log('built', built.map((b) => b.id).join(' '))
}
