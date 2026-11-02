// output/claude-team/verify-email-resend-feedback/build-css.mjs
// T-0464 — 실제 앱 CSS(globals.css + Tailwind)를 한 파일로 만든다. PC 화면 캡처(T0455_CSS)에 쓴다.
//   실행(저장소 루트): node output/claude-team/verify-email-resend-feedback/build-css.mjs <out.css>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const WEB = path.resolve(HERE, '../../../apps/web')
const req = createRequire(path.join(WEB, 'package.json'))
const postcss = req('postcss')
const tailwindcss = req('tailwindcss')
function inlineImports(file, seen = new Set()) {
  if (seen.has(file)) return ''
  seen.add(file)
  return fs.readFileSync(file, 'utf8').replace(/^@import\s+['"]([^'"]+)['"];?\s*$/gm, (_m, spec) =>
    inlineImports(spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : req.resolve(spec), seen))
}
process.chdir(WEB)
const globals = path.join(WEB, 'src/app/globals.css')
const css = (await postcss([tailwindcss({ config: path.join(WEB, 'tailwind.config.ts') })]).process(inlineImports(globals), { from: globals })).css
fs.writeFileSync(process.argv[2], css)
console.log('css bytes', css.length)
