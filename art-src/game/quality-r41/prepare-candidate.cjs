// art-src/game/quality-r41/prepare-candidate.cjs
// Preserve each original and prepare exact, unadopted runtime candidates.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../..'), req = Module.createRequire(path.join(root, 'apps/web/package.json'));
const sharp = req('sharp'), sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const arg = name => process.argv.find(value => value.startsWith('--' + name + '='))?.slice(name.length + 3);
async function main() {
  const file = path.join(__dirname, 'production-plan.json'), plan = JSON.parse(fs.readFileSync(file, 'utf8'));
  const row = plan.items.find(item => item.id === arg('id'));
  if (!row || row.candidates || !arg('raw')) throw Error('Exact new candidate required; preserve previous attempts');
  const bytes = fs.readFileSync(arg('raw')), meta = await sharp(bytes).metadata();
  if (Math.min(meta.width, meta.height) < 1024) throw Error('At least1024px original required');
  const tile = row.id.startsWith('letter-tile');
  if (tile && !meta.hasAlpha) throw Error('True tile transparency required');
  let pipeline = sharp(bytes);
  if (tile) pipeline = pipeline.resize(432, 432, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).extend({ top: 40, bottom: 40, left: 40, right: 40, background: { r: 0, g: 0, b: 0, alpha: 0 } });
  const runtime = await pipeline.webp({ lossless: true, effort: 5 }).toBuffer();
  const dir = path.join(__dirname, 'candidates');
  fs.mkdirSync(dir, { recursive: true });
  const base = 'art-src/game/quality-r41/candidates/' + row.id;
  for (const [suffix, data] of [['.png', bytes], ['.webp', runtime]]) {
    const target = path.join(root, base + suffix);
    if (fs.existsSync(target) && sha(fs.readFileSync(target)) !== sha(data)) throw Error('Preserve sibling candidate');
    fs.writeFileSync(target, data);
  }
  row.production_tool = 'image_gen'; row.production_model_variant = null;
  row.calls = 1; row.status = 'NEW_FLOOR_PENDING';
  row.candidates = [{ path: base + '.png', sha256: sha(bytes), size: [meta.width, meta.height] }, { path: base + '.webp', sha256: sha(runtime), size: tile ? [512, 512] : [meta.width, meta.height] }];
  fs.writeFileSync(file, JSON.stringify(plan, null, 2) + '\n');
  console.log(JSON.stringify({ id: row.id, status: row.status, candidates: row.candidates, adopted: false }));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
