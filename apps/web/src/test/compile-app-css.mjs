// apps/web/src/test/compile-app-css.mjs
// 실제 앱 CSS(globals.css → 디자인 토큰 5 @import + Tailwind)를 파일 하나로 굽는다.
//   사용: node src/test/compile-app-css.mjs <out.css>   (cwd = apps/web — tailwind content 글롭이 cwd 기준이다)
// Next 와 같은 입력(postcss.config.mjs 의 tailwindcss + globals.css)을 postcss API 로 직접 돌린다.
// `@import '@vocaflow/design-tokens/…'` 는 package.json `exports` 서브패스라 postcss-import 의 기본
//   해석기(resolve 패키지 · exports 미지원)가 못 찾는다 → Node 의 require.resolve(exports 지원)로 바꿔 끼운다.
//   임시 사본 · 절대 경로 치환이 필요 없다.
// postcss-import 는 tailwindcss 3 의 의존성이다 — tailwindcss 위치에서 require 한다(apps/web 직접 의존 아님).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const web = process.cwd()
const require = createRequire(path.join(web, 'package.json'))
const tailwindRequire = createRequire(require.resolve('tailwindcss/package.json'))

const postcss = require('postcss')
const tailwindcss = require('tailwindcss')
const postcssImport = tailwindRequire('postcss-import')

const out = process.argv[2]
if (!out) {
  console.error('usage: node src/test/compile-app-css.mjs <out.css>')
  process.exit(2)
}
const input = path.join(web, 'src/app/globals.css')
const configPath = path.join(web, 'tailwind.config.ts')

const t0 = performance.now()
const css = fs.readFileSync(input, 'utf8')
const result = await postcss([
  postcssImport({
    resolve: (id, basedir) => createRequire(path.join(basedir, 'noop.js')).resolve(id),
  }),
  tailwindcss({ config: configPath }),
]).process(css, { from: input, map: false })

for (const w of result.warnings()) console.warn('[compile-app-css]', w.toString())
fs.mkdirSync(path.dirname(out), { recursive: true })
const tmp = `${out}.${process.pid}.tmp`
fs.writeFileSync(tmp, result.css)
fs.renameSync(tmp, out)
console.info('[compile-app-css]', { out, bytes: result.css.length, ms: Math.round(performance.now() - t0) })
