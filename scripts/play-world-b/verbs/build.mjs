// scripts/play-world-b/verbs/build.mjs
import { buildSync } from 'esbuild'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('../../../', import.meta.url)))
const out = 'output/play-world-b/verbs'
mkdirSync(out, { recursive: true })
const js = buildSync({
  entryPoints: ['scripts/play-world-b/verbs/game.mjs'],
  bundle: true,
  write: false,
  minify: true,
}).outputFiles[0].text
const bg = readFileSync('apps/web/public/kids/papercut/machine/machine-bg.webp').toString('base64')
const paper = readFileSync('apps/web/public/kids/papercut/stage/paper.webp').toString('base64')
const css = readFileSync('scripts/play-world-b/verbs/game.css', 'utf8')
  .replace('ASSET', bg)
  .replace('PAPER', paper)
export const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>태엽새 공방 · 읽기 연습</title><style>${css}</style><body>
<main><button id="leave" aria-label="마치기">닫기</button>
<h1 lang="en"></h1>
<section>${[1, 2, 3].map((n) => `<button class="bay" aria-label="${n}번 기계"><span></span><i>${n}</i></button>`).join('')}</section>
<footer><button id="again">다시 보기</button><output aria-live="polite"></output><button id="help">도움</button><button id="next" hidden></button></footer>
</main>
<aside hidden><button id="start">다시 놀기</button></aside><script>${js}</script></body></html>`
writeFileSync(out + '/birds.html', html)
