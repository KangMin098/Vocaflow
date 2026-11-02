// output/claude-team/reader-bookmark-read-state/css/build-css.mjs
// 스크린숏용 CSS — 실제 globals.css(토큰) + tailwind.config 로 컴포넌트 클래스(지문 화면 · UnifiedHeader)를 만든다. 결과 app.css 는 T0398_CSS 로 넘긴다.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../apps/web')
const g = (p) => JSON.stringify(path.join(web, p).replaceAll(path.sep, '/'))
fs.writeFileSync(path.join(here, 'tw.config.cjs'), `const base = require(${JSON.stringify(path.join(web, 'tailwind.config.ts'))});\nmodule.exports = { ...(base.default ?? base), content: [${g('src/components/**/*.tsx')}, ${g('src/app/(main)/text/**/*.tsx')}] };\n`)
const tokens = path.resolve(web, '../../packages/design-tokens/src').split(path.sep).join('/')
fs.writeFileSync(path.join(here, 'globals.input.css'), fs.readFileSync(path.join(web, 'src/app/globals.css'), 'utf8').replaceAll('@vocaflow/design-tokens/', tokens + '/'))
execFileSync(process.execPath, [path.join(web, 'node_modules/tailwindcss/lib/cli.js'), '-c', path.join(here, 'tw.config.cjs'), '-i', path.join(here, 'globals.input.css'), '-o', path.join(here, 'app.css')], { cwd: web, stdio: 'inherit' })
