// apps/web/scripts/csat-learner/soft-hyphen-audit.mts
//
// **부드러운 붙임표 복원 전수 측정 — 읽기 전용(S19 §1-1).**
// 화면의 글 읽기와 같은 함수(`pdf-frags.restoreSoftHyphens`)를 문제지 PDF 전체에 돌려, 쪽마다
//   글리프의 U+00AD 수 · 되살린 수 · 줄 끝이라 되살리지 않은 수 · 글리프와 글자층이 어긋나 손대지 않은 쪽
// 을 센다. U+00AD 가 없는 파일(평가원)은 조각이 받은 그대로인지(같은 배열)도 확인한다.
//
//   npx tsx scripts/csat-learner/soft-hyphen-audit.mts --dir <문제지 폴더> --out <JSON> [--match <파일 이름 정규식>]
import fs from 'node:fs'
import path from 'node:path'

const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined }
if (!arg('dir') || !arg('out')) throw new Error('--dir · --out 이 필요하다')
const MATCH = new RegExp(arg('match') ?? '문제지\\.pdf$')
const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs')
const { restoreSoftHyphens } = await import('../../src/lib/csat/reflow/pdf-frags')

const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.pdf$/i.test(e.name) ? [path.join(d, e.name)] : []))
const seen = new Set<string>()
const rows: Record<string, unknown>[] = []
for (const file of walk(path.resolve(arg('dir')!)).filter((f) => MATCH.test(path.basename(f))).sort()) {
  const base = path.basename(file)
  if (seen.has(base)) continue // 같은 이름의 사본은 한 번만
  seen.add(base)
  let doc
  try { doc = await getDocument({ data: new Uint8Array(fs.readFileSync(file)), useSystemFonts: false, verbosity: 0 }).promise } catch (e) { rows.push({ file: base, error: String((e as Error).message).slice(0, 80) }); continue }
  let soft = 0, restored = 0, lineEnd = 0, misaligned = 0, softOnMisaligned = 0, sameArray = 0
  const bad: number[] = []
  for (let p = 1; p <= doc.numPages; p += 1) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    const ops = (await page.getOperatorList()) as { fnArray: number[]; argsArray: unknown[] }
    const r = restoreSoftHyphens(content.items as unknown[], ops, OPS)
    soft += r.soft; restored += r.restored; lineEnd += r.lineEnd
    if (!r.aligned) { misaligned += 1; softOnMisaligned += r.soft; bad.push(p) }
    if (r.items === content.items) sameArray += 1
  }
  rows.push({ file: base, pages: doc.numPages, soft, restored, line_end: lineEnd, misaligned_pages: misaligned, soft_on_misaligned: softOnMisaligned, untouched_pages: sameArray, bad_pages: bad })
  await doc.loadingTask.destroy()
}
const sum = (k: string) => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0)
const summary = { files: rows.length, errors: rows.filter((r) => r.error).length, pages: sum('pages'), soft: sum('soft'), restored: sum('restored'), line_end: sum('line_end'), misaligned_pages: sum('misaligned_pages'), soft_on_misaligned: sum('soft_on_misaligned'), untouched_pages: sum('untouched_pages'), files_with_soft: rows.filter((r) => Number(r.soft) > 0).length }
fs.writeFileSync(path.resolve(arg('out')!), JSON.stringify({ summary, rows }, null, 1))
console.log(JSON.stringify(summary))
