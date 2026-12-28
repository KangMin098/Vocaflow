// scripts/play/own-stories/unit-fit4-status.mjs
// 29차 — 섬 4 이야기 판정 현황(읽기만): 묶음마다 Gemini(gemini2-X.json · text_sha 결속) + Claude(claude-X.json) 판정을 편마다 합친다.
// Gemini 판정은 지금 글의 text_sha 와 같을 때만 센다(글이 바뀌면 「다시」). Claude 판정 파일에는 sha 가 없어 판정 시각 뒤 글이 바뀌었는지를 --since 로 따로 본다.
//   node unit-fit4-status.mjs <scratch r29 dir>
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const dir = process.argv[2]
if (!dir) throw new Error('사용: unit-fit4-status.mjs <r29 dir>')
const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null)
const textSha = (s) => crypto.createHash('sha256').update(JSON.stringify({ pages: s.pages, question: s.question })).digest('hex')
const rows = []
for (const b of ['A', 'B', 'C', 'D', 'E']) {
  const st = read(path.join(dir, 'stories', `stories-isl4-${b}.json`))?.stories ?? []
  const g = read(path.join(dir, 'judge', `gemini2-${b}.json`))?.stories ?? []
  const c = read(path.join(dir, 'judge', `claude-${b}.json`))?.stories ?? []
  for (const s of st) {
    const gv = g.find((x) => x.id === s.id)
    const cv = c.find((x) => x.id === s.id)
    const gs = !gv ? '-' : gv.text_sha !== textSha(s) ? '다시' : gv.verdict
    rows.push({ b, unit: s.unitNo, id: s.id, gemini: gs, claude: cv?.verdict ?? '-', why: [gs === 'fail' ? `G: ${gv.why}` : '', cv?.verdict === 'fail' ? `C: ${cv.why}` : ''].filter(Boolean).join(' | ') })
  }
}
for (const r of rows) console.log(`${r.b} U${String(r.unit).padStart(2)} ${r.gemini.padEnd(4)} ${r.claude.padEnd(4)} ${r.id}${r.why ? ' · ' + r.why.slice(0, 220) : ''}`)
console.log(`둘 다 pass ${rows.filter((r) => r.gemini === 'pass' && r.claude === 'pass').length}/${rows.length}`)
