// scripts/kids/sentence-island/build-release.cjs
// 문장 섬(섬 5) 발행 후보 만들기(52차 · M5) — DB 에 쓰지 않고, DB 를 읽지도 않는다. 섬 4 의 build-release.cjs 와 같은 꼴.
//   1) 기준 = 개발 채널에 발행된 섬 4 꾸러미 scripts/play/bundle/dev-channel/word-island-release.manifest.json(섬 1~4 · 2c4e5d27…).
//   2) 그 뒤에 섬 5 30유닛을 공장과 같은 assemblePlayUnit → appendFactoryUnit 으로 붙인다(sentence-island.draft.ts · 자주 쓰는 낱말 섬 5 몫(spear · wound 뺌)).
//      기존 유닛·코스·퀴즈는 순서·본문이 그대로여야 한다(진행 중 학습 주소 보존). 섬 5 몫은 buildSentenceIsland() 단독 결과와 같아야 한다.
//   3) 없는 소리·그림 파일을 세어 missing-assets.json 에 쓴다. 파일이 모두 있을 때만 「발행 후보」, 아니면 「초안」(빈 자리로 세운다 — 화면은 파일이 다 있는 코스만 보인다).
// 실행(저장소 루트): node scripts/kids/sentence-island/build-release.cjs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
const { createRequire } = require('node:module'), requireTool = createRequire(path.resolve('apps/web/package.json'))
const esbuild = requireTool(requireTool.resolve('esbuild', { paths: [path.resolve('node_modules/.pnpm/node_modules')] }))

const DIR = 'scripts/kids/sentence-island'
const BASE_FILE = 'scripts/play/bundle/dev-channel/word-island-release.manifest.json'
const BASE_SHA = '2c4e5d27363acb161dffc7b1a924aabba420d8433e945b9185c4a7958a461305'
const RELEASE_ID = 'sentence-island-release'
const RELEASE_REVISION = '1'

const stable = v => Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}` : JSON.stringify(v)
const sha = text => crypto.createHash('sha256').update(text).digest('hex')

;(async () => {
  const entry = `
    export {sentenceIslandDraft,buildSentenceIsland,sentenceIslandAudioManifest,sentenceIslandMeasures,SENTENCE_ISLAND_ID,SENTENCE_ISLAND_FREQUENT} from './apps/web/src/lib/play-content/sentence-island.draft';
    export {appendFactoryUnit,assemblePlayUnit,factoryAssets} from './apps/web/src/lib/play-factory/model';
    export {validatePlayBundle} from './apps/web/src/app/kids/_data/bundles';
    export {KIDS_COURSES,KIDS_UNITS} from './apps/web/src/app/kids/_data/catalog';
    export {KIDS_UNIT_QUIZZES} from './apps/web/src/app/kids/_data/quiz-catalog';`
  const result = await esbuild.build({ stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'cjs', write: false, tsconfig: 'apps/web/tsconfig.json', loader: { '.json': 'json' }, plugins: [{ name: 'server-only', setup(build) { build.onResolve({ filter: /^server-only$/ }, () => ({ path: 'server-only', namespace: 'empty' })); build.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: '' })) } }] })
  const Module = require('node:module'), m = new Module('sentence-island-release', module); m.paths = module.paths; m._compile(result.outputFiles[0].text, 'sentence-island-release.cjs'); const lib = m.exports

  const base = lib.validatePlayBundle(JSON.parse(fs.readFileSync(BASE_FILE, 'utf8')))
  const baseHash = sha(stable(base))
  if (baseHash !== BASE_SHA) throw new Error(`기준 꾸러미 해시가 계획과 다릅니다: ${baseHash}`)
  if (base.islands.some(i => i.id === lib.SENTENCE_ISLAND_ID)) throw new Error('기준 꾸러미에 이미 문장 섬이 있습니다.')

  const source = { units: lib.KIDS_UNITS, courses: lib.KIDS_COURSES, quizzes: lib.KIDS_UNIT_QUIZZES }
  const draft = lib.sentenceIslandDraft()
  if (draft.frequentCarried.length) throw new Error(`자주 쓰는 낱말 ${draft.frequentCarried.length}개가 섬 5 안에 못 실렸습니다: ${draft.frequentCarried.join(',')}`)
  let manifest = base
  for (const spec of draft.specs) manifest = lib.appendFactoryUnit(manifest, lib.assemblePlayUnit(spec, source))
  // 레벨 order 는 섬 전체를 잇는 순번이다(validatePlayBundle) — 섬 5 레벨은 섬 1~4 레벨 뒤로 이어 센다.
  let order = 0
  for (const island of manifest.islands) for (const level of island.levels) level.order = ++order
  manifest = lib.validatePlayBundle({ ...manifest, id: RELEASE_ID, revision: RELEASE_REVISION })

  for (const key of ['units', 'courses', 'quizzes']) base[key].forEach((item, i) => { if (stable(item) !== stable(manifest[key][i])) throw new Error(`기존 ${key}[${i}] 가 바뀌었습니다.`) })
  const alone = lib.buildSentenceIsland()
  for (const key of ['units', 'courses', 'quizzes']) alone[key].forEach((item, i) => { if (stable(item) !== stable(manifest[key][base[key].length + i])) throw new Error(`섬 5 ${key}[${i}] 가 단독 생성과 다릅니다.`) })
  const island5 = manifest.islands.find(i => i.id === lib.SENTENCE_ISLAND_ID)
  if (!island5 || island5.levels.length !== 5 || island5.levels.some(l => l.unitIds.length !== 6)) throw new Error('섬 5 레벨이 5 × 6 유닛이 아닙니다.')

  const words = mf => new Set([...mf.units.flatMap(u => [...u.wordIds])])
  const island5Words = words(alone)
  const frequent = [...new Set([...lib.SENTENCE_ISLAND_FREQUENT.values()].flat().map(e => e.word))]

  const baseAssets = new Set(lib.factoryAssets(base))
  const island5Assets = lib.factoryAssets(manifest).filter(asset => !baseAssets.has(asset))
  const missing = island5Assets.filter(asset => !fs.existsSync('apps/web/public' + asset))
  const kindOf = asset => /\.(wav|mp3|m4a|ogg)$/.test(asset) ? 'audio' : /\.(webp|png|jpg|svg)$/.test(asset) ? 'picture' : 'other'
  const missingBy = missing.reduce((acc, a) => { (acc[kindOf(a)] ??= []).push(a); return acc }, {})
  const clips = lib.sentenceIslandAudioManifest(alone)
  const clipPaths = new Set(clips.map(c => c.path))
  const clipMissing = clips.filter(c => !fs.existsSync('apps/web/public' + c.path))
  // 섬 5 가 처음 부르는 다른 섬 경로의 소리(섬 3 · 4 낱말 등) — 그 섬 목록이 맡지만 여기서도 센다.
  const borrowedMissing = (missingBy.audio ?? []).filter(a => !clipPaths.has(a))

  const hash = sha(stable(manifest))
  const state = missing.length ? 'draft — 없는 파일이 있어 발행 후보가 아니다(빈 자리로 세운다)' : 'candidate — 파일이 모두 있다'
  const added = { units: manifest.units.length - base.units.length, courses: manifest.courses.length - base.courses.length, quizzes: manifest.quizzes.length - base.quizzes.length }
  fs.mkdirSync(DIR, { recursive: true })
  fs.writeFileSync(path.join(DIR, 'sentence-island-release.bundle.json'), JSON.stringify(manifest) + '\n')
  const status = {
    release: { id: RELEASE_ID, revision: RELEASE_REVISION, manifest_sha256: hash, state },
    base: { file: BASE_FILE, id: base.id, revision: base.revision, manifest_sha256: baseHash },
    added, totals: { units: manifest.units.length, courses: manifest.courses.length, quizzes: manifest.quizzes.length, island5Words: island5Words.size },
    frequent: { words: frequent.length, carried: draft.frequentCarried },
    contrast: { measured: draft.contrastMeasured.size, unmeasured: draft.contrastUnmeasured },
    assets: { island5: island5Assets.length, missing: missing.length, byKind: Object.fromEntries(Object.entries(missingBy).map(([k, v]) => [k, v.length])), audioClips: { total: clips.length, missing: clipMissing.length }, borrowedAudioMissing: borrowedMissing.length },
    notChecked: ['V0 사전 승인(dictionary_kid_core · kid_safe) — DB 를 읽어야 한다(play-island5-words 가 맞춘다)'],
  }
  fs.writeFileSync(path.join(DIR, 'build-status.json'), JSON.stringify(status, null, 2) + '\n')
  fs.writeFileSync(path.join(DIR, 'missing-assets.json'), JSON.stringify({ manifest_sha256: hash, audio: clipMissing.map(c => ({ id: c.id, path: c.path, lang: c.lang, role: c.role, text: c.text })), borrowedAudio: borrowedMissing, picture: missingBy.picture ?? [], other: missingBy.other ?? [] }, null, 2) + '\n')
  fs.writeFileSync('scripts/play/bundle/dev-channel/sentence-island-release.manifest.json', JSON.stringify(manifest, null, 1) + '\n')
  console.log(JSON.stringify({ release: `${RELEASE_ID}@${RELEASE_REVISION}`, manifestHash: hash, state, added, missing: status.assets.byKind, audioClips: status.assets.audioClips, borrowed: borrowedMissing.length, words: island5Words.size }))
})().catch(error => { console.error(error.message); process.exit(1) })
