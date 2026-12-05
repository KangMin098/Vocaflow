// scripts/csat/bundle-drain/p4/crew3-build.cjs
//
// P4 묶음조 3 — 요약 · 어법 · 어휘 묶음을 회차 문항 자료(items/<회차>.json)에서 엮는다.
// 공부 문항의 note · lecture(open · transform · lures)는 문항 자료를 그대로 쓰고(이미 item-check 통과),
// 묶음 고유의 대조(같았던 것 / 달랐던 것) · 기준 네 칸 · 대조 강의 조각만 여기서 쓴다.
// 밑줄 문장 번호는 청크(지문)에서 원 문자를 찾아 정한다 — 청크는 커밋하지 않는 작업 폴더에 있다.
//
//   node scripts/csat/bundle-drain/p4/crew3-build.cjs
//
// 재실행 안전 — 같은 입력이면 같은 파일을 덮어쓴다.

const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '../../../..')
const ITEMS = path.join(ROOT, 'apps/web/src/lib/csat/items')
const OUT = path.join(ROOT, 'apps/web/src/lib/csat/bundles')
const CHUNKS = ['chunk-bundle-p4c3-all.json', 'chunk-bundle-p4c3-more.json', 'chunk-bundle-p4c3-m2309.json']
  .map((f) => path.join(ROOT, 'scripts/csat/lecture-drain', f))

const sentencesOf = new Map()
for (const c of CHUNKS) {
  if (!fs.existsSync(c)) continue
  for (const it of JSON.parse(fs.readFileSync(c, 'utf8')).items) sentencesOf.set(it.id, it.source.sentences)
}
const item = (id) => {
  const exam = id.split('#')[0]
  const x = JSON.parse(fs.readFileSync(path.join(ITEMS, `${exam}.json`), 'utf8')).items[id]
  if (!x) throw new Error(`문항 자료 없음: ${id}`)
  return x
}
const underlinesOf = (id) => {
  const ss = sentencesOf.get(id)
  if (!ss) throw new Error(`청크에 지문 없음: ${id}`)
  return ss.filter((s) => /[①②③④⑤]/.test(s.text)).map((s) => s.k)
}

const LABELS = {
  background: '도입', support: '뒷받침', claim: '결론', summary: '요약문', concession: '양보', mechanism: '원리',
  context: '맥락', rel: '관계사 절', verb: '동사 · 수', form: '밑줄 자리', pronoun: '대명사',
  frame: '글의 틀', case: '사례 · 비유', point: '필자의 결론', misread: '통념', contrast: '대조', result: '결과', example: '예시',
}

function build(spec) {
  const notes = {}
  const lecture = { bundle: spec.id, spec: 'v2.2', refrain: spec.refrain, items: {}, contrast: enify(spec.contrastLecture) }
  const refs = []
  const roleKeys = new Set()
  for (const id of spec.study) {
    const x = item(id)
    const note = JSON.parse(JSON.stringify(x.note))
    if (!note.cue && x.case_line?.cue) note.cue = x.case_line.cue
    notes[id] = note
    ;(note.roles ?? []).forEach((r) => roleKeys.add(r))
    const own = LECTURES[id]
    if (!own) throw new Error(`묶음 강의 조각 없음: ${id}`)
    lecture.items[id] = enify(own)
    refs.push({ id, role: 'study', analysisVersion: x.analysis_version })
  }
  {
    const x = item(spec.transfer)
    const n = x.note
    const t = { roles: n.roles, evidence: n.evidence }
    if (n.support) t.support = n.support
    t.frame = n.frame
    t.cue = x.case_line?.cue ?? n.cue
    if (n.typeScene) t.typeScene = n.typeScene
    notes[spec.transfer] = t
    ;(n.roles ?? []).forEach((r) => roleKeys.add(r))
    refs.push({ id: spec.transfer, role: 'transfer', analysisVersion: x.analysis_version, src: spec.src })
  }
  const roleLabels = {}
  for (const k of roleKeys) {
    if (!LABELS[k]) throw new Error(`역할 이름 없음: ${k}`)
    roleLabels[k] = LABELS[k]
  }
  const def = {
    id: spec.id, version: 1, typeId: spec.typeId, title: spec.title, items: refs,
    ...(spec.noStamp ? { noStamp: true } : {}),
    selection: spec.selection, task: spec.task, scene: spec.scene, roleLabels,
    ...(spec.underlines ? { underlines: Object.fromEntries([...spec.study, spec.transfer].map((id) => [id, underlinesOf(id)])) } : {}),
    itemNotes: notes, contrast: spec.contrast, criterion: spec.criterion,
  }
  fs.writeFileSync(path.join(OUT, `${spec.id}.json`), JSON.stringify(def, null, 2) + '\n')
  fs.writeFileSync(path.join(OUT, `${spec.id}.lecture.json`), JSON.stringify(lecture, null, 2) + '\n')
  console.log(`${spec.id}: 공부 ${spec.study.join(' · ')} · 전이 ${spec.transfer}`)
}

const LECTURES = require('./crew3-lectures.cjs')
/** 한국어 문자열 속 로마자(구 단위)를 en-US 조각으로 뺀다 — 화면 · 음성이 언어별로 읽는다 */
const LATIN = /[A-Za-z]+(?:['’-][A-Za-z]+)*(?:\s+[A-Za-z]+(?:['’-][A-Za-z]+)*)*/g
function splitLatin(str) {
  const out = []
  let last = 0
  for (const m of str.matchAll(LATIN)) {
    const before = str.slice(last, m.index).trim()
    if (before) out.push(before)
    out.push({ en: m[0] })
    last = m.index + m[0].length
  }
  const rest = str.slice(last).trim()
  if (rest) out.push(rest)
  return out
}
function enify(v) {
  if (Array.isArray(v)) return v.map(enify)
  if (v && typeof v === 'object') {
    const o = {}
    for (const [k, x] of Object.entries(v)) o[k] = k === 's' ? x.flatMap((y) => (typeof y === 'string' ? splitLatin(y) : [y])) : enify(x)
    return o
  }
  return v
}

const cue = (s, extra = {}) => ({ r: 'wrapup', t: 'procedure', p: 700, ...extra, s })

const SPECS = require('./crew3-specs.cjs')(cue)
for (const s of SPECS) build(s)
