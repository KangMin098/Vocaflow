// output/claude-team/arcade-key-guard/harness/build.mjs — node build.mjs [--baseline]
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../../../../apps/web')
const { build } = createRequire(path.join(web, 'package.json'))(path.resolve(web, '../../node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild'))
const base = process.argv.includes('--baseline')
const out = path.join(here, base ? 'dist-base' : 'dist')
fs.mkdirSync(out, { recursive: true })
await build({
  entryPoints: [path.join(here, 'entry.tsx')], bundle: true, outfile: path.join(out, 'app.js'),
  format: 'esm', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"', 'process.env': '{}' }, logLevel: 'error',
  nodePaths: [path.join(web, 'node_modules')],
  alias: {
    ...(base ? {
      '@/components/game/silent-rule/SilentRuleGame': path.join(here, 'baseline-src/SilentRuleGame.tsx'),
      '@/components/game/ghost-race/GhostRaceGame': path.join(here, 'baseline-src/GhostRaceGame.tsx'),
      '@/components/game/lexicon-estate/LexiconEstateGame': path.join(here, 'baseline-src/LexiconEstateGame.tsx'),
    } : {}),
    '@': path.join(web, 'src'),
  },
})
fs.writeFileSync(path.join(out, 'index.html'), '<!doctype html><html lang="ko"><head><meta charset="utf-8"></head><body><div id="root"></div><script type="module" src="app.js"></script></body></html>')
console.log('built', out)
