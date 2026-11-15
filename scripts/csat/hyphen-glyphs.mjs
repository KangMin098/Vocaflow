// scripts/csat/hyphen-glyphs.mjs
//
// **문제지 PDF 가 실제로 그리는 붙임표 낱말을 뽑는다 — 읽기 전용(2026-11-16 S18).**
//
// 학력평가 문제지 PDF 는 낱말 속 붙임표(`thirteen-year-old`)를 「부드러운 붙임표」 글리프(U+00AD)로 그린다.
// PDF.js 의 글자층(`getTextContent`)은 그 글자를 버린다 → 추출기(ingest-hakpyeong)와 화면의 기기 추출본 모두 `thirteenyearold` 가 된다.
// 그리는 명령(`getOperatorList` 의 글리프)에는 남아 있으므로, 거기서 「글자 + U+00AD + 글자」 꼴의 낱말을 회차별로 모은다.
//   · 한 줄 안(글자 사이)의 U+00AD = 확실한 붙임표
//   · 줄 끝의 U+00AD(뒤에 글자가 없음) = 붙임표 낱말이 줄에서 갈린 것일 수도, 줄바꿈 표시일 수도 있다 → 따로 센다(line_end)
// 원문은 저장소 밖(--dir). 산출물에는 낱말만 싣는다(지문 문장은 싣지 않는다).
//
//   node scripts/csat/hyphen-glyphs.mjs --dir <문제지 폴더> --out <JSON> [--match <파일 이름 정규식>] [--kind hakpyeong|any]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const DIR = arg('--dir')
const OUT = arg('--out')
if (!DIR || !OUT) throw new Error('--dir · --out 이 필요하다')
const KIND = arg('--kind', 'hakpyeong')
const MATCH = arg('--match') ? new RegExp(arg('--match')) : null
const require = createRequire(import.meta.url)
const pdfjsRoot = path.dirname(require.resolve('pdfjs-dist/package.json')).split(path.sep).join('/')
const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs')

const RE_HAK = /^(\d{4})학년도 (\d{1,2})월 고([123]) 전국연합학력평가.*?문제지\.pdf$/
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.pdf$/i.test(e.name) ? [path.join(d, e.name)] : []))
const files = walk(DIR).filter((f) => (KIND === 'hakpyeong' ? RE_HAK.test(path.basename(f)) : true) && (!MATCH || MATCH.test(path.basename(f))))
const SH = '­'
const out = []
for (const file of files.sort()) {
  const base = path.basename(file)
  const m = RE_HAK.exec(base)
  const exam = m ? `H${m[1].slice(2)}${m[2].padStart(2, '0')}G${m[3]}` : base
  let doc
  try {
    doc = await getDocument({ data: new Uint8Array(fs.readFileSync(file)), cMapUrl: `${pdfjsRoot}/cmaps/`, cMapPacked: true, standardFontDataUrl: `${pdfjsRoot}/standard_fonts/`, wasmUrl: `${pdfjsRoot}/wasm/`, useSystemFonts: false, isEvalSupported: false, verbosity: 0 }).promise
  } catch (e) { out.push({ exam, file: base, error: String(e.message ?? e).slice(0, 120) }); continue }
  const words = new Map() // 붙임표 꼴(소문자) → 횟수
  let soft = 0, lineEnd = 0, hard = 0
  for (let p = 1; p <= doc.numPages; p += 1) {
    const ops = await (await doc.getPage(p)).getOperatorList()
    for (let i = 0; i < ops.fnArray.length; i += 1) {
      if (ops.fnArray[i] !== OPS.showText && ops.fnArray[i] !== OPS.showSpacedText) continue
      const text = (ops.argsArray[i][0] ?? []).map((g) => (g && typeof g === 'object' ? String(g.unicode ?? '') : '')).join('')
      if (!text) continue
      hard += (text.match(/[A-Za-z]-[A-Za-z]/g) ?? []).length
      if (!text.includes(SH)) continue
      soft += text.split(SH).length - 1
      if (/[A-Za-z]­\s*$/.test(text)) lineEnd += 1
      for (const w of text.match(/[A-Za-z]+(?:­[A-Za-z]+)+/g) ?? []) { const k = w.split(SH).join('-').toLowerCase(); words.set(k, (words.get(k) ?? 0) + 1) }
    }
  }
  out.push({ exam, file: base, soft_hyphen_glyphs: soft, in_word: [...words.values()].reduce((a, b) => a + b, 0), line_end: lineEnd, hard_hyphen_words: hard, words: Object.fromEntries([...words].sort()) })
  console.log(`${exam}  U+00AD ${soft} · 낱말 속 ${out.at(-1).in_word} · 줄 끝 ${lineEnd} · 보통 붙임표 낱말 ${hard}`)
}
fs.writeFileSync(path.resolve(OUT), JSON.stringify(out, null, 1))
const sum = (k) => out.reduce((a, x) => a + (x[k] ?? 0), 0)
console.log(JSON.stringify({ files: out.length, errors: out.filter((x) => x.error).length, soft_hyphen_glyphs: sum('soft_hyphen_glyphs'), in_word: sum('in_word'), line_end: sum('line_end'), hard_hyphen_words: sum('hard_hyphen_words') }))
