// scripts/kids/letter-island/build-release.cjs
// 글자 섬(섬 2) 발행 후보 만들기 — DB에 쓰지 않는다.
//   1) 현재 default 발행 꾸러미를 읽는다(읽기 전용 · PostgREST · apps/web/.env.local 값은 출력하지 않음).
//   2) 그 뒤에 글자 섬 30유닛을 공장과 같은 assemblePlayUnit → appendFactoryUnit 으로 붙인다.
//      기존 유닛·코스·퀴즈는 순서·본문이 그대로여야 한다(진행 중 학습 주소 보존).
//   3) letter-island-release.bundle.json + 검수 요청(review-request.json)을 쓴다.
//   4) review.json(제작과 다른 독립 AI 검수 결과, manifest_sha256 일치)이 있을 때만 publish.sql 을 만든다.
//      publish.sql 은 적용 전 SQL 전문·SHA 승인 대상이며, 적용 시 default 가 이 기준 개정일 때만 바꾼다.
// 실행(저장소 루트): node scripts/kids/letter-island/build-release.cjs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
const { execFileSync } = require('node:child_process')
const { createRequire } = require('node:module'), requireTool = createRequire(path.resolve('apps/web/package.json'))
const esbuild = requireTool(requireTool.resolve('esbuild', { paths: [path.resolve('node_modules/.pnpm/node_modules')] }))

const DIR = 'scripts/kids/letter-island'
const RELEASE_ID = 'letter-island-release'
const RELEASE_REVISION = '1'

const stable = v => Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}` : JSON.stringify(v)
const sha = text => crypto.createHash('sha256').update(text).digest('hex')

function env() {
  const raw = fs.readFileSync('apps/web/.env.local', 'utf8')
  const pick = name => { const m = raw.match(new RegExp('^\\s*' + name + '\\s*=\\s*(.+)\\s*$', 'm')); if (!m) throw new Error(name + ' 없음'); return m[1].trim().replace(/^["']|["']$/g, '') }
  return { url: pick('NEXT_PUBLIC_SUPABASE_URL'), key: pick('SUPABASE_SERVICE_ROLE_KEY') }
}
function rest(query) {
  const { url, key } = env()
  // 이 머신은 Node fetch TLS 가 막히는 일이 있어 curl 로 읽는다(export-kcurr.mts 와 같음). 키는 인자 파일로 넘겨 프로세스 목록에 남기지 않는다.
  const headers = path.join(require('node:os').tmpdir(), `li-rest-${process.pid}.txt`)
  fs.writeFileSync(headers, `apikey: ${key}\nAuthorization: Bearer ${key}\n`, { mode: 0o600 })
  try { return JSON.parse(execFileSync('curl', ['-sS', '--fail', '-H', `@${headers}`, `${url}/rest/v1/${query}`], { maxBuffer: 64 * 1024 * 1024 }).toString('utf8')) }
  finally { fs.rmSync(headers, { force: true }) }
}

;(async () => {
  const result = await esbuild.build({ stdin: { contents: `import {letterIslandSpecs} from './apps/web/src/lib/play-content/letter-island'; import {appendFactoryUnit,assemblePlayUnit,factoryAssets} from './apps/web/src/lib/play-factory/model'; import {validatePlayBundle} from './apps/web/src/app/kids/_data/bundles'; import {KIDS_COURSES,KIDS_UNITS} from './apps/web/src/app/kids/_data/catalog'; import {KIDS_UNIT_QUIZZES} from './apps/web/src/app/kids/_data/quiz-catalog'; import {activityWords} from './apps/web/src/components/kids/contracts'; export {letterIslandSpecs,appendFactoryUnit,assemblePlayUnit,factoryAssets,validatePlayBundle,KIDS_COURSES,KIDS_UNITS,KIDS_UNIT_QUIZZES,activityWords};`, resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'cjs', write: false, tsconfig: 'apps/web/tsconfig.json', plugins: [{ name: 'server-only', setup(build) { build.onResolve({ filter: /^server-only$/ }, () => ({ path: 'server-only', namespace: 'empty' })); build.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: '' })) } }] })
  const Module = require('node:module'), m = new Module('letter-island-release', module); m.paths = module.paths; m._compile(result.outputFiles[0].text, 'letter-island-release.cjs'); const lib = m.exports

  const [release] = rest('play_bundle_releases?channel=eq.default&select=bundle_id,bundle_revision')
  if (!release) throw new Error('default 발행이 없습니다.')
  const [row] = rest(`play_content_bundles?id=eq.${encodeURIComponent(release.bundle_id)}&revision=eq.${encodeURIComponent(release.bundle_revision)}&status=eq.published&select=id,revision,manifest,manifest_sha256`)
  if (!row) throw new Error('default 꾸러미를 읽지 못했습니다.')
  const base = lib.validatePlayBundle(row.manifest)
  if (sha(stable(base)) !== row.manifest_sha256) throw new Error('기준 꾸러미 해시가 DB 기록과 다릅니다.')
  if (base.islands.some(i => i.id === 'letter-island')) throw new Error('기준 꾸러미에 이미 글자 섬이 있습니다.')

  const source = { units: lib.KIDS_UNITS, courses: lib.KIDS_COURSES, quizzes: lib.KIDS_UNIT_QUIZZES }
  let manifest = base
  for (const spec of lib.letterIslandSpecs()) manifest = lib.appendFactoryUnit(manifest, lib.assemblePlayUnit(spec, source))
  // 레벨 order 는 섬 전체를 잇는 순번이다(validatePlayBundle) — 섬 2 레벨은 기준 꾸러미 레벨 뒤로 이어 센다.
  let order = 0
  for (const island of manifest.islands) for (const level of island.levels) level.order = ++order
  manifest = lib.validatePlayBundle({ ...manifest, id: RELEASE_ID, revision: RELEASE_REVISION })

  // 기존 학습 주소 보존: 앞부분 유닛·코스·퀴즈가 본문까지 같아야 한다.
  for (const key of ['units', 'courses', 'quizzes']) base[key].forEach((item, i) => { if (stable(item) !== stable(manifest[key][i])) throw new Error(`기존 ${key}[${i}] 가 바뀌었습니다.`) })
  const missing = lib.factoryAssets(manifest).filter(asset => !fs.existsSync('apps/web/public' + asset))
  if (missing.length) throw new Error(`없는 파일 ${missing.length}개: ${missing.slice(0, 5).join(', ')}`)
  const words = [...new Set([...manifest.units.flatMap(u => [...u.wordIds]), ...manifest.courses.flatMap(c => c.activities.flatMap(lib.activityWords).map(w => w.word)), ...manifest.quizzes.flatMap(q => q.questions.flatMap(item => item.choices.map(w => w.word)))])].sort()

  const hash = sha(stable(manifest))
  const added = { units: manifest.units.length - base.units.length, courses: manifest.courses.length - base.courses.length, quizzes: manifest.quizzes.length - base.quizzes.length }
  fs.writeFileSync(path.join(DIR, 'letter-island-release.bundle.json'), JSON.stringify(manifest) + '\n')
  const request = {
    release: { id: RELEASE_ID, revision: RELEASE_REVISION, manifest_sha256: hash },
    base: { id: row.id, revision: row.revision, manifest_sha256: row.manifest_sha256 },
    added, totals: { units: manifest.units.length, courses: manifest.courses.length, quizzes: manifest.quizzes.length, words: words.length },
    reviewer_must_differ_from: 'claude (producer session of letter-island.ts, art, audio)',
    checks: ['word_picture', 'audio', 'unique_answers', 'child_safety', 'character_style'],
    inputs: ['apps/web/src/lib/play-content/letter-island.ts', 'apps/web/public/kids/media/letter-island/words-*.webp', 'scripts/kids/letter-island/media.json', 'scripts/kids/letter-island/image-prompts.json', `${DIR}/letter-island-release.bundle.json`],
    output: `${DIR}/review.json = { kind:'ai_review', model, manifest_sha256, checks:{5 booleans}, notes }`,
  }
  fs.writeFileSync(path.join(DIR, 'review-request.json'), JSON.stringify(request, null, 2) + '\n')

  const reviewPath = path.join(DIR, 'review.json')
  let sqlState = 'awaiting independent review (review.json)'
  if (fs.existsSync(reviewPath)) {
    const review = JSON.parse(fs.readFileSync(reviewPath, 'utf8'))
    if (review.kind !== 'ai_review' || review.manifest_sha256 !== hash || !review.checks || request.checks.some(k => review.checks[k] !== true) || /claude/i.test(String(review.model))) throw new Error('review.json 이 현재 꾸러미의 독립 승인 검수가 아닙니다.')
    const sql = `-- scripts/kids/letter-island/publish.sql
-- 글자 섬(섬 2) 발행 — 적용 전 SQL 전문·SHA 승인 필요. 학습 영수증·역할·숙달·FSRS 값은 넣거나 바꾸지 않는다.
-- 기준: ${row.id}@${row.revision} (${row.manifest_sha256}) → ${RELEASE_ID}@${RELEASE_REVISION} (${hash}), +${added.units}유닛 · +${added.courses}코스.
-- default 가 기준 개정일 때만 바꾼다. 복구: default 를 ${row.id}@${row.revision} 로 되돌린다(발행 행·학습 기록은 남김).
DO $publish$
DECLARE m jsonb := $manifest$${JSON.stringify(manifest)}$manifest$::jsonb; word_value text; active_id text; active_revision text;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('play-default-release'));
 SELECT bundle_id,bundle_revision INTO active_id,active_revision FROM public.play_bundle_releases WHERE channel='default' FOR UPDATE;
 IF active_id IS DISTINCT FROM '${row.id}' OR active_revision IS DISTINCT FROM '${row.revision}' THEN RAISE EXCEPTION 'default 가 기준 개정이 아닙니다: %@%', active_id, active_revision; END IF;
 FOR word_value IN SELECT DISTINCT trim(both '"' from value::text) FROM jsonb_path_query(m,'$.**.word') AS w(value) LOOP
  IF NOT EXISTS(SELECT 1 FROM public.dictionary_kid_core c JOIN public.shared_dictionary d USING(word) WHERE c.word=word_value AND c.kid_v_level=0 AND d.kid_safe=true) THEN RAISE EXCEPTION 'Approved V0 word required: %',word_value; END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.kids_curriculum_progress p WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(m->'courses') WITH ORDINALITY x(c,n) WHERE n-1=p.ordinal AND c->>'id'=p.course_id AND c->>'revision'=p.revision)) THEN RAISE EXCEPTION 'Existing progress addresses must survive'; END IF;
 INSERT INTO public.play_content_bundles(id,revision,status,manifest,manifest_sha256,review) VALUES('${RELEASE_ID}','${RELEASE_REVISION}','published',m,'${hash}',$review$${JSON.stringify(review)}$review$::jsonb) ON CONFLICT(id,revision) DO NOTHING;
 IF (SELECT manifest_sha256 FROM public.play_content_bundles WHERE id='${RELEASE_ID}' AND revision='${RELEASE_REVISION}') <> '${hash}' THEN RAISE EXCEPTION 'Published content revision conflict'; END IF;
 UPDATE public.play_bundle_releases SET bundle_id='${RELEASE_ID}', bundle_revision='${RELEASE_REVISION}' WHERE channel='default';
END $publish$;
`
    fs.writeFileSync(path.join(DIR, 'publish.sql'), sql)
    sqlState = `publish.sql sha256 ${sha(sql)}`
  }
  console.log(JSON.stringify({ base: `${row.id}@${row.revision}`, release: `${RELEASE_ID}@${RELEASE_REVISION}`, manifestHash: hash, added, totals: request.totals, sql: sqlState }))
})().catch(error => { console.error(error.message); process.exit(1) })
