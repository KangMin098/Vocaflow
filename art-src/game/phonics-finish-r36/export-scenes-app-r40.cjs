// art-src/game/phonics-finish-r36/export-scenes-app-r40.cjs
// Freeze the real-controller dependency graph, exact captures and all visual paths.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
const { sha } = require('./deliver-scenes.cjs');
const root = path.resolve(__dirname, '../../..'), web = path.join(root, 'apps/web'), prefix = 'art-src/game/phonics-finish-r36/';
const req = Module.createRequire(path.join(web, 'package.json'));
const esbuild = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }));
const read = file => fs.readFileSync(path.join(root, file)), json = file => JSON.parse(read(file));
const ref = file => ({ path: file, sha256: sha(read(file)) });
const reportPath = 'output/phonics-finish/r40/browser/results.json', report = json(reportPath);
if (report.results.length !== 20 || report.bindings !== 21 || report.unavailableKinds.length || ['failures', 'errors', 'missing', 'writes'].some(key => report[key].length)) throw Error('Exact clean20-case next21 bundle required');
const maps = [39, 40].map(round => `apps/web/src/lib/play-content/reviewed-phonics-pictures-r${round}.generated.json`), fresh = maps.flatMap(json);
const words = fresh.map(row => ({ word: row.word, ko: row.meanings[0], picture: row.original, kind: 'shape', value: 'box', audio: `/kids/media/phonics-island/words/${row.word}.wav` }));
const shim = path.join(web, 'tests/e2e/fixtures/kids-curriculum-shims.tsx');
const bundle = esbuild.buildSync({ absWorkingDir: root, entryPoints: [path.join(web, 'tests/e2e/fixtures/play-phonics-reuse-entry.tsx')], outfile: 'reuse.js', bundle: true, write: false, metafile: true, format: 'iife', jsx: 'automatic', external: ['/kids/*'], loader: { '.woff2': 'dataurl', '.woff': 'dataurl' }, alias: { '@/app/kids/_data/output-confirmation-actions': path.join(web, 'tests/e2e/fixtures/play-output-forbidden.ts'), '@': path.join(web, 'src'), 'next/image': shim, 'next/link': shim, 'next/navigation': shim, '@/lib/analytics/client': shim }, define: { 'process.env.NODE_ENV': '"development"', REUSE_ACTIVITIES: JSON.stringify(report.selectedActivities), REUSE_WORDS: JSON.stringify(words) }, logLevel: 'silent' });
const dependencies = Object.keys(bundle.metafile.inputs).map(file => file.replaceAll('\\', '/')).filter(file => file.startsWith('apps/web/') || file.startsWith('packages/'));
const app_sources = [...new Set([...dependencies, 'apps/web/tests/e2e/play-phonics-scenes-r40.check.ts', prefix + 'audit-connected-r40.cjs', 'packages/design-tokens/src/tokens.css', ...['kids.css', 'kids-tablet.css', 'play-motion.css'].map(file => 'apps/web/src/components/kids/' + file)])].sort().map(ref);
const actualWords = new Set();
for (const result of report.results.filter(row => !row.name.includes('-gallery-'))) for (const row of fresh) if (result.pictures.some(picture => picture.src.includes(row.picture.src))) actualWords.add(row.word);
const packet = {
  scope: 'Next21 accepted bindings across two publication batches. Eight actual activity controllers and two galleries at two landscape configurations; exact static audit of all417 visual paths. Not all activities/pages or whole-book acceptance.',
  deliveries: [ref(prefix + 'scenes-delivery-r39.json'), ref(prefix + 'scenes-delivery-r40.json')],
  app_sources,
  actual_path_audit: ref('output/phonics-finish/r40/actual-paths.json'),
  report: ref(reportPath),
  captures: report.results.map(row => ({ name: row.name, ...ref('output/phonics-finish/r40/browser/' + row.name + '.png') })),
  accepted_words: fresh.map(row => row.word),
  actual_activity_words: [...actualWords],
  gallery_only_words: fresh.filter(row => !actualWords.has(row.word)).map(row => row.word),
  book_scope: report.bookScope,
  external_pending: { physical_pad_touch: false, live_auth_and_microphone: false, audio_playback_verified: false, whole_book_content_accepted: false },
};
const target = path.join(__dirname, 'scenes-app-r40.input.json'), encoded = Buffer.from(JSON.stringify(packet, null, 2) + '\n');
if (fs.existsSync(target) && sha(fs.readFileSync(target)) !== sha(encoded)) throw Error('Frozen packet already differs');
fs.writeFileSync(target, encoded);
console.log(JSON.stringify({ path: prefix + 'scenes-app-r40.input.json', sha256: sha(encoded), captures: packet.captures.length, app_sources: app_sources.length, actual_activity_words: packet.actual_activity_words, gallery_only_words: packet.gallery_only_words }));
