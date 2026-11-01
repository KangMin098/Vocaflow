// output/claude-team/fit-print-passage-choice/build.mjs — 하네스 번들(esbuild) + CSS(tailwind CLI)
import { build } from '../../../node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild/lib/main.js'
import { resolve } from 'node:path'
const here = resolve('output/claude-team/fit-print-passage-choice')
const web = resolve('apps/web')
await build({
  entryPoints: [resolve(here, 'harness-entry.tsx')],
  bundle: true, outfile: resolve(here, 'dist/app.js'), jsx: 'automatic', format: 'esm',
  alias: { '@': resolve(web, 'src') }, nodePaths: [resolve(web, 'node_modules')],
  define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }, logLevel: 'warning',
})
console.log('bundle ok')
