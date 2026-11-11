// D:/workspace/vf-j07-review-20261111/validate.mjs — 검수 결과의 형식·지름길 검증기
//   node validate.mjs <review.json>  → 위반 목록 출력 · 위반 0이면 exit 0
import { readFileSync } from 'node:fs'

const PACK = JSON.parse(readFileSync(new URL('./input-v41/r5-central-meaning.v4.1.json', import.meta.url), 'utf8'))
const TARGET = ['r5-cm-teach-1', 'r5-cm-guided-1', 'r5-cm-ind-1', 'r5-cm-ind-2', 'r5-cm-transfer-1', 'r5-cm-transfer-2', 'r5-cm-ind-3', 'r5-cm-ind-4']
const ASSESS = new Set(['r5-cm-ind-1', 'r5-cm-ind-2', 'r5-cm-transfer-1', 'r5-cm-transfer-2', 'r5-cm-ind-3', 'r5-cm-ind-4'])
const file = process.argv[2]
const r = JSON.parse(readFileSync(file, 'utf8'))
const errors = []
const items = new Map(PACK.items.map((i) => [i.id, i]))

if (r.inputSha256 !== '8b4b50d0145dd5bfee2ff0082bcda8429f442119e39baf5532fa00afefb81bb1') errors.push('inputSha256 불일치')
if (!r.reviewer) errors.push('reviewer 없음')
const ids = (r.items ?? []).map((i) => i.id)
for (const t of TARGET) if (!ids.includes(t)) errors.push(`문항 누락: ${t}`)
for (const id of ids) if (!TARGET.includes(id)) errors.push(`대상 밖 문항: ${id}`)

const reasons = []
const passages = new Map(PACK.items.map((i) => [i.id, (i.body?.sentences ?? []).join(' ')]))
function checkReason(id, text, where) {
  if (typeof text !== 'string' || text.trim().length < 12) errors.push(`${id} ${where}: 이유가 짧다/없다`)
  else {
    reasons.push(text.trim())
    const p = passages.get(id) ?? ''
    for (let i = 0; i + 30 <= text.length; i += 10) {
      const chunk = text.slice(i, i + 30)
      if (/[A-Za-z]/.test(chunk) && p.includes(chunk)) {
        errors.push(`${id} ${where}: 원문 30자 복사`)
        break
      }
    }
  }
}
for (const it of r.items ?? []) {
  const src = items.get(it.id)
  if (!src) continue
  if (!['pass', 'fix', 'reject'].includes(it.verdict)) errors.push(`${it.id}: verdict 값 오류`)
  const counted = r.readEvidence?.sentencesCounted?.[it.id]
  if (counted !== src.body.sentences.length) errors.push(`${it.id}: 문장 수(${counted}) ≠ 실제(${src.body.sentences.length}) — 정독 증거 불일치`)
  if (ASSESS.has(it.id)) {
    for (const k of ['answerUnique', 'indices', 'relationProbe', 'distractors', 'facts', 'rights', 'language', 'requiredChanges']) if (!(k in it)) errors.push(`${it.id}: ${k} 없음`)
    checkReason(it.id, it.answerUnique?.reason, 'answerUnique')
    checkReason(it.id, it.relationProbe?.reason, 'relationProbe')
    const ds = it.distractors ?? []
    const want = (src.gold.distractors ?? []).map((d) => d.choice).sort()
    const got = ds.map((d) => d.choice).sort()
    if (JSON.stringify(want) !== JSON.stringify(got)) errors.push(`${it.id}: distractors choice 집합 불일치 ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`)
    for (const d of ds) {
      checkReason(it.id, d.reason, `distractor ${d.choice}`)
      if (!['good', 'weak', 'broken'].includes(d.quality)) errors.push(`${it.id}: distractor ${d.choice} quality 값 오류`)
    }
    if ((it.verdict === 'fix' || it.verdict === 'reject') && !(it.requiredChanges?.length > 0)) errors.push(`${it.id}: fix/reject 인데 requiredChanges 비어 있음`)
  } else {
    for (const k of ['facts', 'rights', 'language']) if (!(k in it)) errors.push(`${it.id}: ${k} 없음`)
  }
  if (!['none', 'low', 'medium', 'high'].includes(it.rights?.originalityRisk)) errors.push(`${it.id}: rights.originalityRisk 값 오류`)
  checkReason(it.id, it.rights?.reason, 'rights')
}
// 같은 이유 반복
const seen = new Map()
for (const t of reasons) seen.set(t, (seen.get(t) ?? 0) + 1)
for (const [t, n] of seen) if (n > 1) errors.push(`같은 이유 ${n}회 반복: "${t.slice(0, 40)}…"`)

if (errors.length) {
  console.log(errors.map((e) => '✗ ' + e).join('\n'))
  process.exit(1)
}
console.log('✓ 형식·지름길 검증 통과')
