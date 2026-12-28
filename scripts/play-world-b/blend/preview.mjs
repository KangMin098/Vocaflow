// scripts/play-world-b/blend/preview.mjs
import { buildSync } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('../../../', import.meta.url)))
const dir = 'output/play-world-b/blend'
mkdirSync(dir, { recursive: true })
const result = buildSync({
  entryPoints: ['scripts/play-world-b/blend/kitchen-preview.tsx'],
  outdir: dir,
  tsconfig: 'apps/web/tsconfig.json',
  jsx: 'automatic',
  bundle: true,
  write: false,
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
})
const text = (ext) => result.outputFiles.find((f) => f.path.endsWith(ext)).text
const url = (file) =>
  'url(data:image/webp;base64,' +
  readFileSync('apps/web/public/kids/papercut/' + file + '.webp').toString('base64') +
  ')'
writeFileSync(
  dir + '/workshop.html',
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Book &amp; Cook · Motion preview</title><style>' +
    text('.css') +
    'body{margin:0;background:#302321;display:grid;place-items:center;height:100dvh}main{position:relative;width:min(100vw,150dvh);height:min(100dvh,76vw)}.bWorld{background-image:' +
    url('stage-stump-island1') +
    '}.bLeaves{background-image:' +
    url('home1-front') +
    '}.bActions{gap:16px}.bDock{font-size:clamp(14px,2vw,26px)}</style><body><main></main><script>' +
    text('.js').replaceAll('</script', '<\\/script') +
    '</script></body></html>'
)
