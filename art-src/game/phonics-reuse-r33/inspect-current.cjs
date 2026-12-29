// art-src/game/phonics-reuse-r33/inspect-current.cjs
// Export current pure factory data for local picture inspection. No DB/network.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module')
const root = path.resolve(__dirname, '../../..')
const req = Module.createRequire(path.join(root, 'apps/web/package.json'))
const esbuild = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
;(async () => {
  const result = await esbuild.build({ stdin: { contents: "export {buildPhonicsIsland,PHONICS_ISLAND_ART_ORDER} from './apps/web/src/lib/play-content/phonics-island'; export {KIDS_COURSES} from './apps/web/src/app/kids/_data/catalog'; export {PLAY_WORDS} from './apps/web/src/lib/play-content/words'; export {LETTER_ISLAND_ART_ORDER,letterIslandWord} from './apps/web/src/lib/play-content/letter-island';", resolveDir: root }, bundle: true, platform: 'node', format: 'cjs', write: false, tsconfig: path.join(root, 'apps/web/tsconfig.json'), plugins: [{ name: 'server-only', setup(build) { build.onResolve({ filter: /^server-only$/ }, () => ({ path: 'server-only', namespace: 'empty' })); build.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: '' })) } }] })
  const m = new Module('r33-current', module); m.paths = module.paths; m._compile(result.outputFiles[0].text, 'r33-current.cjs')
  const lib = m.exports, manifest = lib.buildPhonicsIsland()
  const output = path.join(root, 'output/phonics-reuse/r33'); fs.mkdirSync(output, { recursive: true })
  fs.writeFileSync(path.join(output, 'current-factory.json'), JSON.stringify({ manifest, baselineCourses: lib.KIDS_COURSES, artOrder: lib.PHONICS_ISLAND_ART_ORDER, libraryWords: [...Object.values(lib.PLAY_WORDS), ...lib.LETTER_ISLAND_ART_ORDER.map(lib.letterIslandWord)] }))
  console.log(JSON.stringify({ units: manifest.units.length, courses: manifest.courses.length, quizzes: manifest.quizzes.length, output }))
})().catch(e => { console.error(e); process.exitCode = 1 })
