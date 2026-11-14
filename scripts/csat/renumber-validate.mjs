// scripts/csat/renumber-validate.mjs
//
// **문장 번호 맞추기 드레인 — 검사.** 에이전트가 쓴 `<id>.out.json` 을 입력 `<id>.json` 과 견준다. 읽기 전용(DB 를 건드리지 않는다).
//
// 통과 조건(문항마다 전부):
//   ① 번호 말고는 한 글자도 안 바뀌었다 — 번호 언급의 숫자와 `sentence_index` 를 가린 내용이 입력과 같다
//   ② 번호가 범위 안이다 — **바꾼** 번호 언급과 `sentence_index` 모두 1 ~ 골격 문장 수(손대지 않은 범위 밖 번호는 세어서 알린다)
//   ③ 정답 근거 번호(`sentence_index`)가 **정답 근거 인용이 실제로 있는 골격 문장**과 겹친다
//   (예외) out 의 `drops` 로 명시한 문장 삭제는 ① 에서 입력에서도 똑같이 지우고 견준다(`renumber-lib.mjs` applyDrops)
//   ④ 「N번 문장 '인용'」 꼴에서 인용이 그 번호의 골격 문장 글 안에 있다(확인된 쌍 / 견준 쌍 — 하나라도 어긋나면 실패)
// 출력에는 문항 id · 건수 · 실패 사유뿐이다(지문 글자 없음). 종료 코드: 전부 통과 0 · 아니면 1.
//
//   node scripts/csat/renumber-validate.mjs --work D:/tmp/renumber

import fs from 'node:fs'
import path from 'node:path'

import { CONTENT_FIELDS, MENTION, applyDrops, maskedContent, normText, quotedMentions, strings } from './renumber-lib.mjs'

const i = process.argv.indexOf('--work')
const work = i < 0 ? null : path.resolve(process.argv[i + 1])
if (!work) throw new Error('--work <폴더> 가 필요하다')

const ins = fs.readdirSync(work).filter((f) => f.endsWith('.json') && !f.endsWith('.out.json') && !f.startsWith('_'))
let pass = 0
let pending = 0
const fails = []
const stats = { mentionsBefore: 0, mentionsChanged: 0, quotePairs: 0, quoteOk: 0, indexChanged: 0, unchanged: 0, keptOutOfRange: 0, drops: 0 }
for (const f of ins) {
  const inputRaw = JSON.parse(fs.readFileSync(path.join(work, f), 'utf8'))
  let input = inputRaw
  const outFile = path.join(work, f.replace(/\.json$/, '.out.json'))
  if (!fs.existsSync(outFile)) { pending++; continue }
  const reasons = []
  let out
  try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')) } catch { fails.push({ id: input.id, reasons: ['out 파일이 JSON 이 아니다'] }); continue }
  const next = out.analysis
  if (out.id !== input.id || !next) { fails.push({ id: input.id, reasons: ['id 불일치 또는 analysis 없음'] }); continue }
  // 명시한 문장 삭제(drops)가 있으면 입력에서 똑같이 지운 것을 기준으로 견준다 — 삭제 수를 센다
  try { input = { ...inputRaw, analysis: applyDrops(inputRaw.analysis, out.drops) } } catch (e) { fails.push({ id: inputRaw.id, reasons: [e.message] }); continue }
  stats.drops += (out.drops ?? []).length
  for (const k of Object.keys(next)) if (!CONTENT_FIELDS.includes(k)) reasons.push(`허용되지 않은 칸 ${k}`)
  // ① 번호 말고는 같은가
  if (maskedContent(next) !== maskedContent(input.analysis)) reasons.push('번호 말고 다른 글자가 바뀌었다')
  const n = input.sentences.length
  // ② 범위
  const before = strings(input.analysis)
  const after = strings(next)
  let changed = 0
  after.forEach((s, j) => {
    const a = [...s.text.matchAll(MENTION)].map((m) => m[0])
    const b = [...(before[j]?.text ?? '').matchAll(MENTION)].map((m) => m[0])
    stats.mentionsBefore += b.length
    a.forEach((m, x) => {
      const same = m === b[x]
      if (!same) changed++
      for (const d of m.match(/\d{1,2}/g) ?? []) {
        if (Number(d) >= 1 && Number(d) <= n) continue
        // 바꾼 번호가 범위 밖이면 실패. 손대지 않은 범위 밖 번호는 문장 번호가 아닌 것(문항 번호 「43번」 등)일 수 있어 세기만 한다
        if (same) stats.keptOutOfRange++
        else reasons.push(`범위 밖 번호 ${d}(문장 ${n}개) — ${s.path}`)
      }
    })
  })
  stats.mentionsChanged += changed
  const rawIdx = next.answer_locus?.sentence_index
  const idx = (Array.isArray(rawIdx) ? rawIdx : rawIdx == null ? [] : [rawIdx])
  if (!idx.length || idx.some((d) => !Number.isInteger(d) || d < 1 || d > n)) reasons.push(`sentence_index 가 비었거나 범위 밖 ${JSON.stringify(rawIdx)}`)
  if (JSON.stringify(rawIdx) !== JSON.stringify(input.analysis.answer_locus?.sentence_index)) stats.indexChanged++
  // ③ 정답 근거 인용이 있는 문장과 겹치는가(줄임표로 나뉜 조각마다 찾는다)
  const sent = input.sentences.map((s) => normText(s.text))
  const parts = normText(next.answer_locus?.quote).split(/\s*(?:…|\.\.\.|~|\[\.\.\.\])\s*/).map((x) => x.replace(/^["'(]+|["').,;:]+$/g, '').trim()).filter((x) => x.length >= 8)
  const whole = sent.join(' ')
  const home = new Set()
  for (const p of parts) {
    const at = whole.indexOf(p)
    if (at < 0) continue
    // 조각이 걸친 문장들
    let pos = 0
    sent.forEach((t, k) => { const s0 = pos; const e0 = pos + t.length; if (at < e0 && at + p.length > s0) home.add(k + 1); pos = e0 + 1 })
  }
  if (!home.size) reasons.push('정답 근거 인용을 골격 문장에서 찾지 못했다(검사 불가)')
  else if (!idx.some((d) => home.has(d))) reasons.push(`sentence_index ${JSON.stringify(rawIdx)} 가 인용이 있는 문장 ${[...home].join(',')} 과 겹치지 않는다`)
  // ④ 번호 + 인용 쌍
  for (const s of after) for (const q of quotedMentions(s.text)) {
    const needle = normText(q.quote).replace(/[.,;:!?]+$/g, '')
    if (needle.length < 6 || !whole.includes(needle)) continue // 지문에 없는 영어(분석자의 말 · 선지 글)는 견주지 않는다
    stats.quotePairs++
    const span = q.numbers.filter((d) => d >= 1 && d <= n).map((d) => sent[d - 1]).join(' ')
    if (span.includes(needle)) stats.quoteOk++
    else reasons.push(`「${q.numbers.join('~')}번」 뒤 인용(${needle.split(' ').length}낱말)이 그 문장에 없다 — ${s.path}`)
  }
  if (changed === 0 && JSON.stringify(rawIdx) === JSON.stringify(input.analysis.answer_locus?.sentence_index)) stats.unchanged++
  if (reasons.length) fails.push({ id: input.id, reasons: [...new Set(reasons)] })
  else pass++
}
console.log(`검사 ${ins.length - pending}문항 · 통과 ${pass} · 실패 ${fails.length} · 아직 out 없음 ${pending}`)
console.log(`번호 언급 ${stats.mentionsBefore}곳 중 바뀐 것 ${stats.mentionsChanged} · sentence_index 바뀐 문항 ${stats.indexChanged} · 아무것도 안 바뀐 문항 ${stats.unchanged} · 번호+인용 쌍 ${stats.quoteOk}/${stats.quotePairs} 일치 · 손대지 않은 범위 밖 번호 ${stats.keptOutOfRange}(문항 번호 등 — 표본에서 확인) · 명시한 문장 삭제 ${stats.drops}`)
for (const x of fails) console.log(`  ✗ ${x.id}: ${x.reasons.join(' / ')}`)
process.exit(fails.length ? 1 : 0)
