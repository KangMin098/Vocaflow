// art-src/game/phonics-finish-r36/audit-connected-r40.cjs
// Read-only exact authored-path and actual display resolver audit for the next bundle.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
const { sha } = require('./deliver-scenes.cjs');
const root = path.resolve(__dirname, '../../..'), req = Module.createRequire(path.join(root, 'apps/web/package.json'));
const sharp = req('sharp'), esbuild = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }));
const read = file => fs.readFileSync(path.join(root, file)), json = file => JSON.parse(read(file));
const source = 'apps/web/src/lib/play-content/';
async function main() {
  const factoryPath = 'output/phonics-context/r35/current-factory.json', inventoryPath = 'art-src/game/phonics-reuse-r33/inventory.json';
  const factory = json(factoryPath).manifest, inventory = json(inventoryPath);
  const maps = [source + 'reviewed-phonics-pictures-r39.generated.json', source + 'reviewed-phonics-pictures-r40.generated.json'];
  const fresh = maps.flatMap(json), byWord = new Map(fresh.map(row => [row.word, row]));
  if (byWord.size !== 21) throw Error('Exact next21 nonduplicate bindings required');
  const adapter = esbuild.buildSync({ entryPoints: [path.join(root, source + 'reviewed-phonics-pictures.ts')], bundle: true, write: false, platform: 'node', format: 'cjs', logLevel: 'silent' });
  const mod = new Module('r40-display-resolver');
  mod._compile(adapter.outputFiles[0].text, 'r40-display-resolver.cjs');
  const flat = new Module('r40-flat-art');
  flat._compile(esbuild.transformSync(read(source + 'flat-art.ts').toString(), { loader: 'ts', format: 'cjs' }).code, 'r40-flat-art.cjs');
  const uses = [], pictures = new Map(), before = JSON.stringify(factory);
  for (const row of inventory.rows.filter(row => byWord.has(row.word))) for (const use of row.uses.filter(use => use.visual)) {
    const base = use.quiz_id ? factory.quizzes.find(quiz => quiz.id === use.quiz_id) : factory.courses.find(course => course.id === use.course_id)?.activities.find(activity => activity.id === use.activity_id);
    const tokens = use.field.match(/[^.$\[\]]+/g) ?? [];
    const authored = tokens.reduce((value, token) => value?.[token], base);
    const binding = byWord.get(row.word);
    if (!authored || authored.word !== row.word || !binding.meanings.includes(authored.ko)) throw Error('Authored word/sense/path changed');
    const resolved = mod.exports.reviewedPhonicsWordPicture(Object.freeze({ ...authored, picture: Object.freeze({ ...authored.picture }) }));
    if (!resolved.picture || Object.entries(binding.picture).some(([key, value]) => resolved.picture[key] !== value)) throw Error('Actual app resolver does not bind authored path: ' + row.word);
    const picture = { ...resolved.picture, src: flat.exports.flatArt(resolved.picture.src) }, key = JSON.stringify(picture);
    if (!pictures.has(key)) {
      const file = 'apps/web/public' + picture.src, bytes = read(file), metadata = await sharp(bytes).metadata();
      const width = Math.floor(metadata.width / picture.columns), height = Math.floor(metadata.height / picture.rows);
      const buffer = await sharp(bytes).extract({ left: picture.x * width, top: picture.y * height, width, height }).ensureAlpha().raw().toBuffer();
      let visible = 0, transparent = 0;
      for (let at = 3; at < buffer.length; at += 4) { if (buffer[at]) visible++; else transparent++; }
      if (!visible || !transparent) throw Error('Blank/nontransparent display candidate');
      pictures.set(key, { picture, file, sha256: sha(bytes), width, height, visible_pixels: visible, transparent_pixels: transparent });
    }
    uses.push({ word: row.word, meaning: authored.ko, ...use, displayed: picture });
  }
  if (JSON.stringify(factory) !== before || fresh.some(row => !uses.some(use => use.word === row.word))) throw Error('Data changed or missing actual visual usage');
  const sources = [factoryPath, inventoryPath, source + 'reviewed-phonics-pictures.ts', source + 'flat-art.ts', ...maps].map(file => ({ path: file, sha256: sha(read(file)) }));
  const out = 'output/phonics-finish/r40';
  fs.mkdirSync(path.join(root, out), { recursive: true });
  fs.writeFileSync(path.join(root, out, 'actual-paths.json'), JSON.stringify({ scope: 'All exact visual references for next21 mappings; static renderer/path audit, not live content or whole-book acceptance', sources, bindings: fresh.length, actual_visual_refs: uses.length, learning_refs: uses.filter(use => use.role === 'learning').length, assessment_refs: uses.filter(use => use.role === 'assessment').length, uses, pictures: [...pictures.values()], failures: [], writes: 0 }, null, 2) + '\n');
  console.log(JSON.stringify({ bindings: fresh.length, actual_visual_refs: uses.length, distinct_pictures: pictures.size, failures: 0, writes: 0 }));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
