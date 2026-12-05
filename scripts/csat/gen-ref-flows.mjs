// scripts/csat/gen-ref-flows.mjs
// 정답 대문 두 벌(motion-ref/map · kice -source-nofont.html)을 클라이언트 컴포넌트가 shadow DOM 에 그대로 올릴
// 자료(CSS · 마크업 · 실행 함수)로 옮긴다. 다시 실행해도 같은 결과(재실행 안전).
// 사용: node scripts/csat/gen-ref-flows.mjs [motion-ref 폴더]
// 원본은 저장소 안 apps/web/motion-ref/ 가 기본(묶음 12). 바깥 폴더는 인자나 CSAT_MOTION_REF 로 준다.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const REF = process.argv[2] ?? process.env.CSAT_MOTION_REF ?? 'apps/web/motion-ref'
const OUT = 'apps/web/src/components/csat/flows/ref'
mkdirSync(OUT, { recursive: true })

const between = (s, a, b) => { const i = s.indexOf(a); const j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error(`missing ${a}`); return s.slice(i + a.length, j) }

for (const name of ['map', 'kice']) {
  const src = readFileSync(join(REF, `${name}-source-nofont.html`), 'utf8').replace(/\r\n/g, '\n')
  let css = between(src, '<style>', '</style>')
  css = css.split('\n').filter((l) => !l.startsWith('@font-face')).join('\n')
  css = css
    .replace(/(^|\})\s*:root\{/m, '$1:host{')
    .replace(/(^|\})\s*html,body\{height:100%;margin:0;/m, '$1:host{display:block;height:100%;margin:0;')
    .replace(/"PV"/g, 'var(--vf-flow-sans)')
    .replace('--brand:#4A2BC2', '--brand:var(--csat-accent,#4A2BC2)')
    .replace(/--serif:[^;]*;/, '--serif:"Lora",Georgia,"Times New Roman",serif;')
  const html = between(src, '<body>', '<script>').trim()
  const script = between(src, '<script>', '</script>').trim()
  const body = `// ${OUT}/${name}.generated.ts
// 생성물 — scripts/csat/gen-ref-flows.mjs 가 motion-ref/${name}-source-nofont.html 에서 만든다. 손으로 고치지 않는다.
/* eslint-disable */
// @ts-nocheck
export const CSS = ${JSON.stringify(css)}
export const HTML = ${JSON.stringify(html)}
export function run(document, window, addEventListener, requestAnimationFrame, setTimeout, clearTimeout) {
${script}
}
`
  writeFileSync(join(OUT, `${name}.generated.ts`), body)
  console.log(name, css.length, html.length, script.length)
}
