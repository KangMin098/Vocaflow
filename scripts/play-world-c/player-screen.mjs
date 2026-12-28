// scripts/play-world-c/player-screen.mjs
// Isolated local playback only. The supplied titles are test fixtures.
// No Storage access, credentials, progress writes or learner session.
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { readFileSync, writeFileSync, unlinkSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { sha } from './audit.mjs'
const root = 'apps/web/src/components/kids/papercut/motion/story-theatre/'
const { stories } = JSON.parse(readFileSync(root + 'server/intake.json'))
const selected = process.argv.includes('--selected')
const bundle = await build({
  stdin: {
    contents: `
import {createRoot} from 'react-dom/client'
${selected ? "import {SelectedStory} from './src/components/kids/papercut/motion/story-theatre/SelectedStory'" : "import {PlayWatchStory} from './src/components/kids/papercut/motion/day/PlayWatchStory'"}
let exposed=0
const first={}
import {finishStory} from './src/components/kids/papercut/motion/story-theatre/playback'
const root=createRoot(document.querySelector('main'))
const story=window.story
const lines=new Set()
window.result=null
new MutationObserver(()=>{
const line=document.querySelector('.pw-caption')?.textContent
if(line){lines.add(line);first[line]??=document.querySelector('video').currentTime*1000}
}).observe(document.body,{subtree:true,childList:true,characterData:true})
const finish=r=>{
const v=document.querySelector('video')
const ranges=Array.from({length:v.played.length},(_,i)=>[v.played.start(i)*1000,v.played.end(i)*1000])
// These fixtures have no seeks or replays. No wall clock time for buffering.
const displayedMs=ranges.reduce((n,[x,y])=>n+y-x,0)
window.result={exposed,first,...r,lines:[...lines],audio:v.webkitAudioDecodedByteCount,muted:v.muted,account:finishStory(story,{playedMs:ranges,displayedMs,reachedEnd:r.watchedFull})}
root.render(<main data-return="book"/>)
}
document.querySelector('button').onclick=()=>root.render(${selected ? '<SelectedStory bookId={story.bookId} base="/v1" entry={{mode:"movie",story}} onExpose={()=>exposed++} renderExit={()=>null} onEnd={finish}/>' : '<PlayWatchStory bookId={story.bookId} base="/v1" stories={[story]} onEnd={finish}/>'})
`,
    loader: 'tsx',
    resolveDir: process.cwd() + '/apps/web',
  },
  loader: { '.woff2': 'dataurl' },
  plugins: [
    {
      name: 'isolate-parent',
      setup(b) {
        b.onResolve({ filter: /\/KidsJourney$/ }, () => ({
          path: 'KidsJourney',
          namespace: 'fixture',
        }))
        b.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
          contents: 'export const KidsHoldExit=()=>null',
        }))
      },
    },
  ],
  metafile: true,
  write: false,
  jsx: 'automatic',
  bundle: true,
  tsconfig: 'apps/web/tsconfig.json',
  outdir: 'out',
  external: ['/kids/*'],
  define: { 'process.env.NODE_ENV': '"production"' },
})
console.log(
  'legacy catalogue included:',
  Object.keys(bundle.metafile.inputs).some((x) => x.endsWith('/watch-stories.json'))
)
const lock = 'D:/workspace/.play-browser.lock',
  owner = JSON.stringify({ owner: 'play-world-c-player', pid: process.pid })
const dir = 'art-src/game/story-c-next/theatre'
mkdirSync(dir, { recursive: true })
writeFileSync(lock, owner, { flag: 'wx' })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  for (const name of ['broken', ...process.argv.slice(2).filter((x) => x !== '--selected')]) {
    const broken = name === 'broken'
    const item = stories.find((s) => s.storyId === 'unit-fit-' + (broken ? 'numbers' : name))
    assert(
      item?.audioMatch && item.sentences.every((line) => line.clipSha256),
      'missing verified narration'
    )
    const { bookId, title, file, sha256, bytes, durationMs, storyId } = item
    const raw = readFileSync(item.source)
    assert.equal(sha(raw), sha256)
    const sentences = item.sentences.map(
      ({ n, text, sceneStartMs, sceneEndMs, speechStartMs, speechEndMs }) => ({
        n,
        text,
        sceneStartMs,
        sceneEndMs,
        speechStartMs,
        speechEndMs,
      })
    )
    const page = await browser.newPage({ viewport: { width: 1180, height: 820 } })
    await page.route('**/*', (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/')
        return route.fulfill({
          contentType: 'text/html',
          body: '<main><button>Play</button></main>',
        })
      if (broken || path !== '/v1/' + file) return route.abort()
      const range = route
        .request()
        .headers()
        .range?.match(/^bytes=(\d+)-(\d*)$/)
      const start = Number(range?.[1] || 0),
        end = Number(range?.[2] || bytes - 1)
      return route.fulfill({
        status: range ? 206 : 200,
        contentType: 'video/mp4',
        headers: {
          'Accept-Ranges': 'bytes',
          ...(range ? { 'Content-Range': 'bytes ' + start + '-' + end + '/' + bytes } : {}),
        },
        body: raw.subarray(start, end + 1),
      })
    })
    page.on('pageerror', (e) => console.log(e.message))
    await page.goto('http://localhost/')
    await page.evaluate(
      (s) => {
        window.story = s
      },
      { bookId, title, file, sha256, bytes, durationMs, storyId, sentences }
    )
    await page.addStyleTag({
      content: bundle.outputFiles.find((f) => f.path.endsWith('.css')).text,
    })
    await page.addScriptTag({
      content: bundle.outputFiles.find((f) => f.path.endsWith('.js')).text,
    })
    await page.getByRole('button', { name: 'Play' }).click()
    if (!broken) {
      await page.waitForFunction(
        () => document.querySelector('video')?.currentTime > 1 || window.result
      )
      await page.screenshot({
        path: dir + '/' + name + (selected ? '-selected' : '') + '-screen.png',
      })
    }
    await page.locator('[data-return=book]').waitFor({ state: 'attached', timeout: 55000 })
    const r = await page.evaluate(() => window.result)
    console.log(name, r.account, r.audio, r.lines.length)
    if (selected) {
      assert.equal(r.exposed, broken ? 0 : 1)
      assert.equal(r.shownToday, !broken)
      console.log('visible', r.presentationSeconds)
      if (!broken)
        for (const [i, line] of sentences.entries())
          if (sentences[i - 1]?.text.endsWith('?')) {
            console.log('answer caption', r.first[line.text], line.speechEndMs)
            assert(r.first[line.text] >= line.speechEndMs)
          }
    }
    assert.equal(r.watchedFull, !broken)
    assert.equal(r.account.shownToday, !broken)
    assert.equal(r.listenedSeconds, r.account.listenedSeconds)
    assert.equal(r.muted, false)
    assert.equal(r.account.practiceOnly, !broken)
    if (broken) {
      assert.equal(r.listenedSeconds, 0)
      assert.equal(r.account.presentationSeconds, 0)
    }
    if (!broken) {
      assert(r.audio > 0)
      assert(Math.abs(r.account.presentationSeconds - durationMs / 1000) < 0.1)
      assert.deepEqual(r.lines, [...new Set(sentences.map((s) => s.text))])
    }
    await page.close()
  }
} finally {
  try {
    await browser?.close()
  } finally {
    if (readFileSync(lock, 'utf8') === owner) unlinkSync(lock)
  }
}
