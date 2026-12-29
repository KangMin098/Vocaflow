// scripts/kids/phonics-island/build-release.cjs
// 파닉스 섬(섬 3) 발행 후보 만들기(28차) — DB 에 쓰지 않고, DB 를 읽지도 않는다.
//   1) 기준 = 섬 2 개발 채널 꾸러미 scripts/play/bundle/dev-channel/letter-island-release.manifest.json(섬 1+2).
//      그 파일의 stable sha256 이 PLAN.md 의 manifest sha(c4808bc0…)와 같아야 한다 — 아니면 멈춘다.
//   2) 그 뒤에 섬 3 30유닛을 공장과 같은 assemblePlayUnit → appendFactoryUnit 으로 붙인다(자주 쓰는 낱말 99 포함 · phonics-island.ts).
//      기존 유닛·코스·퀴즈는 순서·본문이 그대로여야 한다(진행 중 학습 주소 보존). 기준에 섬 3 이 이미 있으면 멈춘다.
//   3) 10.4 낱말 읽기 확인을 이 꾸러미에 대 본다: 섬 3 유닛 id(islandUnitIds) = 붙인 30유닛 · 확인 낱말이 섬 1~3 어디에서도 안 가르친 낱말 · 확인 그림 파일.
//   4) 없는 소리·그림 파일을 세어 missing-assets.json 에 쓴다. 파일이 모두 있을 때만 「발행 후보」, 아니면 「초안」이다.
//      검수 요청·publish.sql 은 만들지 않는다 — 파일이 다 서고 섬 2 단계 3 이 끝난 뒤의 일이다.
// 실행(저장소 루트): node scripts/kids/phonics-island/build-release.cjs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
const { createRequire } = require('node:module'), requireTool = createRequire(path.resolve('apps/web/package.json'))
const esbuild = requireTool(requireTool.resolve('esbuild', { paths: [path.resolve('node_modules/.pnpm/node_modules')] }))

const DIR = 'scripts/kids/phonics-island'
// 48차: 기준을 개발 채널에 실제로 발행된 뜻 고침 꾸러미(letter-island-release@1 · 3c473d16…)로 옮겼다. 옛 기준 c4808bc0… 은 발행되지 않았다.
const BASE_FILE = 'scripts/play/bundle/dev-channel/letter-island-release.sense-fix.manifest.json'
const BASE_SHA = '3c473d16634def4b68e4e87a87507244b1c25b1be9b955187e8464fb084d73d9'
const RELEASE_ID = 'phonics-island-release'
const RELEASE_REVISION = '1'

const stable = v => Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}` : JSON.stringify(v)
const sha = text => crypto.createHash('sha256').update(text).digest('hex')

;(async () => {
  const entry = `
    import {phonicsIslandSpecs,phonicsIslandAudioManifest,buildPhonicsIsland,PHONICS_ISLAND_ID} from './apps/web/src/lib/play-content/phonics-island';
    import {PHONICS_ISLAND_FREQUENT} from './apps/web/src/lib/play-content/phonics-island';
    import {appendFactoryUnit,assemblePlayUnit,factoryAssets} from './apps/web/src/lib/play-factory/model';
    import {validatePlayBundle} from './apps/web/src/app/kids/_data/bundles';
    import {KIDS_COURSES,KIDS_UNITS} from './apps/web/src/app/kids/_data/catalog';
    import {KIDS_UNIT_QUIZZES} from './apps/web/src/app/kids/_data/quiz-catalog';
    import {activityWords} from './apps/web/src/components/kids/contracts';
    import {islandUnitIds,decodeCheckOffer,DECODE_POOL,DECODE_PICTURES,EMPTY_DECODE_RECORD} from './apps/web/src/lib/play-content/decode-check';
    export {phonicsIslandSpecs,phonicsIslandAudioManifest,buildPhonicsIsland,PHONICS_ISLAND_ID,PHONICS_ISLAND_FREQUENT,appendFactoryUnit,assemblePlayUnit,factoryAssets,validatePlayBundle,KIDS_COURSES,KIDS_UNITS,KIDS_UNIT_QUIZZES,activityWords,islandUnitIds,decodeCheckOffer,DECODE_POOL,DECODE_PICTURES,EMPTY_DECODE_RECORD};`
  const result = await esbuild.build({ stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'cjs', write: false, tsconfig: 'apps/web/tsconfig.json', loader: { '.json': 'json' }, plugins: [{ name: 'server-only', setup(build) { build.onResolve({ filter: /^server-only$/ }, () => ({ path: 'server-only', namespace: 'empty' })); build.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: '' })) } }] })
  const Module = require('node:module'), m = new Module('phonics-island-release', module); m.paths = module.paths; m._compile(result.outputFiles[0].text, 'phonics-island-release.cjs'); const lib = m.exports

  const base = lib.validatePlayBundle(JSON.parse(fs.readFileSync(BASE_FILE, 'utf8')))
  const baseHash = sha(stable(base))
  if (baseHash !== BASE_SHA) throw new Error(`기준 꾸러미 해시가 계획과 다릅니다: ${baseHash}`)
  if (base.islands.some(i => i.id === lib.PHONICS_ISLAND_ID)) throw new Error('기준 꾸러미에 이미 파닉스 섬이 있습니다.')

  const source = { units: lib.KIDS_UNITS, courses: lib.KIDS_COURSES, quizzes: lib.KIDS_UNIT_QUIZZES }
  let manifest = base
  const specs = lib.phonicsIslandSpecs()
  for (const spec of specs) manifest = lib.appendFactoryUnit(manifest, lib.assemblePlayUnit(spec, source))
  // 레벨 order 는 섬 전체를 잇는 순번이다(validatePlayBundle) — 섬 3 레벨은 섬 1·2 레벨 뒤로 이어 센다.
  let order = 0
  for (const island of manifest.islands) for (const level of island.levels) level.order = ++order
  manifest = lib.validatePlayBundle({ ...manifest, id: RELEASE_ID, revision: RELEASE_REVISION })

  // 기존 학습 주소 보존: 앞부분 유닛·코스·퀴즈가 본문까지 같아야 한다.
  for (const key of ['units', 'courses', 'quizzes']) base[key].forEach((item, i) => { if (stable(item) !== stable(manifest[key][i])) throw new Error(`기존 ${key}[${i}] 가 바뀌었습니다.`) })
  // 섬 3 몫은 섬 생성기 단독 결과와 본문이 같아야 한다(이어 붙이기가 섬 3 을 바꾸지 않는다).
  const alone = lib.buildPhonicsIsland()
  for (const key of ['units', 'courses', 'quizzes']) alone[key].forEach((item, i) => { if (stable(item) !== stable(manifest[key][base[key].length + i])) throw new Error(`섬 3 ${key}[${i}] 가 단독 생성과 다릅니다.`) })

  const used = (mf, pick) => new Set([...mf.units.filter(pick).flatMap(u => [...u.wordIds]), ...mf.courses.filter(c => pick(mf.units.find(u => u.id === c.unitId) ?? {})).flatMap(c => c.activities.flatMap(lib.activityWords).map(w => w.word)), ...mf.quizzes.filter(q => pick(mf.units.find(u => u.id === q.unitId) ?? {})).flatMap(q => q.questions.flatMap(item => item.choices.map(w => w.word)))])
  const allWords = used(manifest, () => true)
  const island3Words = used(alone, () => true)

  // 자주 쓰는 낱말 99(die 뺌)이 섬 3 활동에 모두 있다.
  const frequent = [...new Set([...lib.PHONICS_ISLAND_FREQUENT.values()].flat().map(e => e.word))].filter(w => w !== 'die')
  const frequentMissing = frequent.filter(w => !island3Words.has(w))

  // 10.4 확인을 이 꾸러미에 대 보기.
  const island3UnitIds = lib.islandUnitIds(manifest.islands)
  const notAllDone = lib.decodeCheckOffer({ island3UnitIds, completedUnitIds: island3UnitIds.slice(0, -1), record: lib.EMPTY_DECODE_RECORD })
  const allDone = lib.decodeCheckOffer({ island3UnitIds, completedUnitIds: island3UnitIds, record: lib.EMPTY_DECODE_RECORD })
  const decodeTaught = lib.DECODE_POOL.filter(w => allWords.has(w))
  const decodePicturesMissing = lib.DECODE_POOL.filter(w => !lib.DECODE_PICTURES[w] || !fs.existsSync('apps/web/public' + lib.DECODE_PICTURES[w]))
  const decode = {
    island3Units: island3UnitIds.length,
    sameAsAppended: stable(island3UnitIds) === stable(alone.units.map(u => u.id)),
    offerBeforeLastUnit: notAllDone.due, offerAfterAllUnits: allDone.due,
    poolTaughtSomewhere: decodeTaught, poolPicturesMissing: decodePicturesMissing,
  }
  if (!decode.sameAsAppended || decode.island3Units !== specs.length || decode.offerBeforeLastUnit || !decode.offerAfterAllUnits || decodeTaught.length) throw new Error(`10.4 확인이 이 꾸러미에 맞지 않습니다: ${JSON.stringify(decode)}`)

  // 없는 파일: 섬 3 몫만(섬 1·2 는 기준 꾸러미가 이미 검사됨).
  const baseAssets = new Set(lib.factoryAssets(base))
  const island3Assets = lib.factoryAssets(manifest).filter(asset => !baseAssets.has(asset))
  const missing = island3Assets.filter(asset => !fs.existsSync('apps/web/public' + asset))
  const kindOf = asset => /\.(wav|mp3|m4a|ogg)$/.test(asset) ? 'audio' : /\.(webp|png|jpg|svg)$/.test(asset) ? 'picture' : 'other'
  const missingBy = missing.reduce((acc, a) => { (acc[kindOf(a)] ??= []).push(a); return acc }, {})
  const clips = lib.phonicsIslandAudioManifest(alone)
  const clipMissing = clips.filter(c => !fs.existsSync('apps/web/public' + c.path))
  const sheetMissing = [...new Set((missingBy.picture ?? []).filter(a => /\/words-\d+\.webp$/.test(a)))]

  const hash = sha(stable(manifest))
  const state = missing.length ? 'draft — 없는 파일이 있어 발행 후보가 아니다' : 'candidate — 파일이 모두 있다(독립 검수 · 섬 2 단계 3 뒤 publish.sql)'
  const added = { units: manifest.units.length - base.units.length, courses: manifest.courses.length - base.courses.length, quizzes: manifest.quizzes.length - base.quizzes.length }
  fs.mkdirSync(DIR, { recursive: true })
  fs.writeFileSync(path.join(DIR, 'phonics-island-release.bundle.json'), JSON.stringify(manifest) + '\n')
  const status = {
    release: { id: RELEASE_ID, revision: RELEASE_REVISION, manifest_sha256: hash, state },
    base: { file: BASE_FILE, id: base.id, revision: base.revision, manifest_sha256: baseHash },
    added, totals: { units: manifest.units.length, courses: manifest.courses.length, quizzes: manifest.quizzes.length, words: allWords.size, island3Words: island3Words.size },
    frequent: { words: frequent.length, missingFromActivities: frequentMissing },
    decode,
    assets: { island3: island3Assets.length, missing: missing.length, byKind: Object.fromEntries(Object.entries(missingBy).map(([k, v]) => [k, v.length])), audioClips: { total: clips.length, missing: clipMissing.length }, sheetsMissing: sheetMissing },
    notChecked: ['V0 사전 승인(dictionary_kid_core · kid_safe) — DB 를 읽어야 한다(발행 SQL 이 낱말마다 막는다)'],
  }
  fs.writeFileSync(path.join(DIR, 'build-status.json'), JSON.stringify(status, null, 2) + '\n')
  fs.writeFileSync(path.join(DIR, 'missing-assets.json'), JSON.stringify({ manifest_sha256: hash, audio: clipMissing.map(c => ({ id: c.id, path: c.path, lang: c.lang, role: c.role, text: c.text })), picture: missingBy.picture ?? [], other: missingBy.other ?? [] }, null, 2) + '\n')
  if (frequentMissing.length) throw new Error(`자주 쓰는 낱말 ${frequentMissing.length}개가 섬 3 활동에 없습니다: ${frequentMissing.join(',')}`)
  console.log(JSON.stringify({ release: `${RELEASE_ID}@${RELEASE_REVISION}`, manifestHash: hash, state, added, missing: status.assets.byKind, audioClips: status.assets.audioClips, decode: { units: decode.island3Units, after: decode.offerAfterAllUnits, picturesMissing: decodePicturesMissing.length } }))
})().catch(error => { console.error(error.message); process.exit(1) })
