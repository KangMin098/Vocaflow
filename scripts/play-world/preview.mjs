// scripts/play-world/preview.mjs
// node scripts/play-world/preview.mjs → tmp/EveryEnPlay.html. Local, no server.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { resolve, extname, sep } from 'node:path'
import { realpathSync, readFileSync } from 'node:fs'
import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs'

const web = fileURLToPath(new URL('../../apps/web/', import.meta.url))
const req = createRequire(resolve(web, 'package.json'))
const { build } = createRequire(req.resolve('tsx'))('esbuild')
// Build course snapshots on Node. Only the selected days leave the factory.
const snapshot = await build({
  stdin: { resolveDir: web, contents: `import { buildIslandOne } from '@/lib/play-content/island-one'
import { buildWordIslandDraft } from '@/lib/play-content/word-island.draft'
import { gateOffered } from '@/lib/play-content/motion-places'
function courseState(path) {
  const draft = path === 'fruit' || path === 'beans'
  const manifest = draft ? buildWordIslandDraft() : buildIslandOne()
  const unitId = draft ? (path === 'fruit' ? 'i4-l17-u4' : 'i4-l20-u1') : 'big-small'
  const days = manifest.courses.filter(c => c.unitId === unitId)
  const course = days.at(path === 'before' ? -2 : -1)
  const done = days.slice(0, days.indexOf(course)).map(c => c.id)
  // Unpublished island 4 books have no art or recordings in this worktree.
  if (draft) course.activities = course.activities.filter(a => a.kind !== 'book')
  const gate = gateOffered(manifest.units, done, course.id)
  return { view: 'complete', key: course.id, childId: '', course, rewardsEnabled: false, motion: { gate } }
}

console.log(JSON.stringify(Object.fromEntries(['before','bridge','fruit','beans'].map(id => [id,courseState(id)]))))` },
  alias: { '@': resolve(web, 'src') }, platform: 'node', conditions: ['react-server'], bundle: true, write: false,
})
const { execFileSync } = await import('node:child_process')
const examples = JSON.parse(execFileSync(process.execPath, ['-'], { input: snapshot.outputFiles[0].contents, encoding: 'utf8' }))
const mime = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.css': 'text/css', '.js': 'text/javascript' }

// No Next server, child id, account, analytics or writable API in this process.
const files = new Map()
const result = await build({
  entryPoints: { preview: fileURLToPath(new URL('./preview.jsx', import.meta.url)) },
  nodePaths: [resolve(web, 'node_modules')], alias: { '@': resolve(web, 'src') },
  bundle: true, write: false, outdir: 'out', jsx: 'automatic', minify: true,
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_PLAY_GAMEART': '"on"',
    'process.env.NEXT_PUBLIC_PLAY_ART': '"papercut"', 'process.env': '{}' },
  loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, external: ['/kids/*', '/fonts/*'],
  plugins: [{ name: 'preview-only', setup(b) {
    b.onLoad({ filter: /motion[\\/](market-scale|castle-room|castle|rail|post|crane|stamp|blend)[\\/].*\.ts$/ }, args => ({
      loader: 'ts', contents: readFileSync(args.path, 'utf8')
        .replace('await PIXI.Assets.load(urls)', 'urls.forEach((src, i) => { urls[i] = window.stock[src] }); await PIXI.Assets.load(urls)')
        .replace('PIXI.Assets.get<Texture>(u)', 'PIXI.Assets.get<Texture>(window.stock[u] ?? u)'),
    }))
    b.onLoad({ filter: /game-art[\\/]context\.tsx$/ }, args => ({
      loader: 'tsx', contents: readFileSync(args.path, 'utf8').replace('GameAssetKey, ...a }', 'GameAssetKey, ...a, src: window.stock[a.src] ?? a.src }'),
    }))
    b.onResolve({ filter: /^(next\/(link|image)|@\/lib\/analytics\/client|@\/app\/kids\/_data\/[a-z-]+-actions)$/ }, args => ({ path: args.path, namespace: 'local' }))
    b.onLoad({ filter: /.*/, namespace: 'local' }, args => ({ resolveDir: web, loader: 'jsx', contents:
      args.path === 'next/link' ? 'export default function Link({prefetch,replace,scroll,href,...props}) {return <a {...props} href="#"/>}' :
      args.path === 'next/image' ? 'export default function Image({priority,fill,unoptimized,loader,...props}) {return <img {...props}/>}' :
      args.path.includes('analytics') ? 'export function track(){}' :
      'const blocked=()=>{throw Error("No account in preview")};export {blocked as loadGuardianGuideLines,blocked as sendGuideReply,blocked as loadGuardianScope,blocked as exportPlayCarryOver,blocked as saveChildGrade,blocked as confirmPlayOutput,blocked as playOutputConfirmed,blocked as readMonthlyCollection,blocked as checkTodayBookAnswer,blocked as loadCourseFinishBook,blocked as loadMoreBooks,blocked as recordTodayBookRead}' }))
  } }],
})
for (const file of result.outputFiles) files.set('/' + file.path.split(sep).at(-1), file.contents)

const pub = resolve(web, 'public')
const stock = {}
function add(file) {
  if (!/^\/(kids|audio)\/[\w./-]+$/.test(file) || file.includes('..') || !mime[extname(file)]) throw Error(file)
  const source = resolve(pub, '.' + file)
  if (!existsSync(source)) return false
  if (!realpathSync(source).startsWith(realpathSync(pub) + sep)) throw Error(file)
  stock[file] = 'data:' + mime[extname(file)] + ';base64,' + readFileSync(source, 'base64')
  return true
}
const art = [
  'market-scale/bg',
  'castle-room/tower',
  'post/postoffice',
  'rail/valley',
  'blend/mill',
  'blend/parts',
  'stamp/scene',
  'stamp/press',
  'crane/harbor/stage',
  'market-scale/parts',
  'friends/squirrel-atlas',
  'map-cloud-a',
  'prop-star',
  'prop-flower',
  'prop-openbook',
  'prop-stamp',
  'paper-grain',
  'prop-hornbird',
  'prop-megaphone',
  'pip-pose-idle',
  'pip-mouth-a',
  'pip-mouth-e',
  'pip-mouth-o',
  'pip-pose-point',
  'pip-pose-wave',
  'pip-pose-cheer',
  'pip-pose-nope',
  'pip-pose-think',
  'pip-pose-listen',
  'pip-pose-walk-a',
  'pip-pose-walk-b',
  'pip-pose-sleepy',
  'pip-pose-read',
  'home-piphouse',
  'home1-far',
  'home1-mid',
  'prop-bookblank',
  'words/big',
  'castle/castle-atlas',
  'castle/wave-1',
  'castle/castle-bg',
  'castle/wave-2',
  'castle/pip-sit',
  'pip-sheet-walk',
  'castle/wave-3',
  'prop-butterfly',
  'prop-crayon',
  'castle-room/furniture',
  'post/mailparts',
  'friends/hedgehog-atlas',
  'friends/penguin-atlas',
  'rail/engine',
  'machine/machine-atlas',
  'stamp/die',
  'crane/harbor/jib',
  'crane/harbor/parts',
  'crane/harbor/loads',
  'body/body-atlas',
  'map-sea-bg7',
  'words/small',
  'words/horse',
  'words/car',
]
for (const name of art) add('/kids/papercut/' + name + '.webp')
for (const i of ['01','02','09','10']) add('/kids/media/letter-island/words-' + i + '.webp')
const swaps = req('./src/lib/play-content/voice-g1.json').swap
function audio(name) {
  if (!add(name)) throw Error('Missing recording ' + name)
  if (swaps[name]) add(swaps[name])
}
for (const w of 'up down red blue big small run sit one two'.split(' ')) audio('/kids/media/expansion/' + w + '.wav')
for (const w of 'sand sea sky toy taxi tire page park paper map cap man'.split(' ')) audio('/kids/media/letter-island/words/' + w + '.wav')
for (const w of ['s','t','p']) audio('/kids/media/letters/letter-' + w + '.wav')
for (const name of readdirSync(resolve(pub,'audio/play-sfx'))) if (name.endsWith('.m4a')) add('/audio/play-sfx/' + name)
for (const {course} of Object.values(examples)) {
  audio(course.completeAudio)
  const book = course.activities.find(a => a.kind === 'book')
  for (const file of JSON.stringify(book ?? {}).match(/\/kids\/[\w./-]+\.(?:webp|wav)/g) ?? []) {
    if (file.endsWith('.wav')) audio(file)
    else add(file)
  }
}
// Resolve only the exported media. Keep all changes local to the standalone document.
function offline() {
  const local = src => {
    if (typeof src !== 'string' || /^(data|blob):/.test(src)) return src
    const file = src.match(/\/(?:kids|audio)\/[^?#]+/)?.[0]
    return window.stock[file] ?? src
  }
  const nativeFetch = window.fetch.bind(window)
  window.fetch = (url, opts) => nativeFetch(local(url), opts)
  const AudioElement = window.Audio
  window.Audio = function (src) { return new AudioElement(local(src)) }
  for (const type of [HTMLImageElement, HTMLMediaElement]) {
    const descriptor = Object.getOwnPropertyDescriptor(type.prototype, 'src')
    Object.defineProperty(type.prototype, 'src', { ...descriptor, set(value) { descriptor.set.call(this, local(value)) } })
  }
  const setAttr = HTMLImageElement.prototype.setAttribute
  HTMLImageElement.prototype.setAttribute = function(key, value) {
    return setAttr.call(this, key, key === 'src' ? local(value) : value)
  }
}
const css = Buffer.from(files.get('/preview.css')).toString().replace(/url\(["']?(\/kids\/[^"')]+)["']?\)/g,
  (all, src) => stock[src] ? 'url("' + stock[src] + '")' : all)
const script = 'window.stock=' + JSON.stringify(stock) + ';window.examples=' + JSON.stringify(examples) + ';(' +
  offline.toString() + ')();' + Buffer.from(files.get('/preview.js')).toString()
const html = '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<meta http-equiv="Content-Security-Policy" content="default-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\' \'unsafe-eval\'; worker-src blob:; base-uri \'none\'">' +
  '<link rel="icon" href="data:,"><title>everyEn Play · 놀이 체험</title><style>' + css + '</style><body style="margin:0"><div id="app">everyEn Play</div><script>' +
  script.replace(/<\/script/gi, '<\\/script') + '</script></body></html>'
const out = fileURLToPath(new URL('../../tmp/EveryEnPlay.html', import.meta.url))
mkdirSync(resolve(out,'..'), {recursive:true})
writeFileSync(out, html)
console.log(out, Buffer.byteLength(html))
