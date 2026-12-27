// art-src/game/quality-r41/export-preview-r4.cjs
// Freeze the user quality reference, exact candidate bytes and real-controller preview.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../..'), web = path.join(root, 'apps/web'), prefix = 'art-src/game/quality-r41/';
const req = Module.createRequire(path.join(web, 'package.json'));
const esbuild = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }));
const read = file => fs.readFileSync(path.join(root, file)), json = file => JSON.parse(read(file));
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex'), ref = file => ({ path: file, sha256: sha(read(file)) });
const plan = json(prefix + 'production-plan-r2.json'), reportPath = 'output/play-quality-r41/preview-r4/results.json', report = json(reportPath);
if (report.results.length !== 20 || report.results.filter(row => row.quality_candidate).length !== 18 || ['failures', 'errors', 'missing', 'writes'].some(key => report[key].length)) throw Error('Clean20-frame real-controller preview required');
const assets = [plan.preserved_stage, ...plan.items];
for (const item of assets) for (const candidate of item.candidates) if (sha(read(candidate.path)) !== candidate.sha256) throw Error('Candidate changed');
const shim = path.join(web, 'tests/e2e/fixtures/kids-curriculum-shims.tsx');
const bundle = esbuild.buildSync({ absWorkingDir: root, entryPoints: [path.join(web, 'tests/e2e/fixtures/play-quality-r41-r2-entry.tsx')], outfile: 'quality.js', bundle: true, write: false, metafile: true, format: 'iife', jsx: 'automatic', external: ['/kids/*'], loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { '@/app/kids/_data/output-confirmation-actions': path.join(web, 'tests/e2e/fixtures/play-output-forbidden.ts'), '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"', REUSE_ACTIVITIES: JSON.stringify(report.selections), REUSE_WORDS: '[]' }, logLevel: 'silent' });
const dependencies = Object.keys(bundle.metafile.inputs).map(file => file.replaceAll('\\', '/')).filter(file => file.startsWith('apps/web/') || file.startsWith('packages/'));
const sources = [...new Set([...dependencies, 'apps/web/tests/e2e/play-quality-r41-r4.check.ts', prefix + 'preview-r4.css', 'packages/design-tokens/src/tokens.css', ...['kids.css', 'kids-tablet.css', 'play-motion.css'].map(file => 'apps/web/src/components/kids/' + file)])].sort().map(ref);
const packet = {
  scope: 'Minimum finish comparison against the exact new user reference. Two candidate assets and real-controller preview of authored buy/come/hurry, 3/4/5 letters, initial/retry/solved at1180x820 normal and1024x768 reduced. Not production adoption, live learning, audio or whole-book acceptance.',
  policy: ref(prefix + 'QUALITY_FLOOR.md'),
  user_reference: ref(prefix + 'reference-quality-floor.png'),
  production_plan: ref(prefix + 'production-plan-r2.json'),
  assets,
  layout_amendment: ref(prefix + 'layout-amendment-r3.json'),
  previous_input: ref(prefix + 'preview-r3.input.json'),
  previous_reviews: ['sol','terra'].map(name => ref(prefix + 'judge/' + name + '-preview-r3.json')),
  guide_condition_matches_actual_app: ref('apps/web/src/components/kids/KidsApp.tsx'),
  exclusions: ['Pip demo overlay, live audio, authentication and storage are outside this isolated preview'],
  app_sources: sources,
  report: ref(reportPath),
  captures: report.results.map(row => ({ name: row.name, word: row.word, state: row.state, quality_candidate: row.quality_candidate, ...ref('output/play-quality-r41/preview-r4/' + row.file) })),
  required_axes: ['learning_accuracy', 'materials', 'lighting_depth', 'color_composition', 'character_object_craft', 'screen_integration', 'delivery_originality'],
  required_direct_capture_names: report.results.filter(row => row.quality_candidate && row.state === 'solved').map(row => row.name),
  reuse_scope: 'Unchanged initial/retry visuals, three exact assets and earlier complete direct comparison are reused from the bound R3 input/reviews. Only the dock right coordinate projects the source work plane now; current full20-case technical execution is retained.',
  minimum_reference_finish_required: true,
  production_adopted: false,
  old_policy_PASS_is_not_new_floor_PASS: true,
};
const file = path.join(__dirname, 'preview-r4.input.json'), bytes = Buffer.from(JSON.stringify(packet, null, 2) + '\n');
if (fs.existsSync(file) && sha(fs.readFileSync(file)) !== sha(bytes)) throw Error('Frozen independent packet differs');
fs.writeFileSync(file, bytes);
console.log(JSON.stringify({ path: prefix + 'preview-r4.input.json', sha256: sha(bytes), captures: 20, candidate_captures: 18, app_sources: sources.length, new_floor_PASS: false }));
