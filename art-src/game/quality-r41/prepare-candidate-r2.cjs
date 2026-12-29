// art-src/game/quality-r41/prepare-candidate-r2.cjs
// Preserve bounded repair originals and trim only fully transparent rail margins.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../..'), req = Module.createRequire(path.join(root, 'apps/web/package.json'));
const sharp = req('sharp'), sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const arg = key => process.argv.find(value => value.startsWith('--' + key + '='))?.slice(key.length + 3);
async function main() {
  const file = path.join(__dirname, 'production-plan-r2.json'), plan = JSON.parse(fs.readFileSync(file, 'utf8'));
  const item = plan.items.find(row => row.id === arg('id'));
  if (!item || item.candidates) throw Error('Preserve existing candidate');
  const png = fs.readFileSync(arg('raw')), meta = await sharp(png).metadata();
  if (!meta.hasAlpha || (item.kind === 'tile' ? Math.min(meta.width, meta.height) < 1024 : meta.width < 1536 || meta.height < 128)) throw Error('Transparent square1024px tile or wide1536px rail original required');
  let pipeline = sharp(png), crop;
  if (item.kind === 'tile') pipeline = pipeline.resize(432, 432, { fit: 'contain', background: '#0000' }).extend({ top: 40, bottom: 40, left: 40, right: 40, background: '#0000' });
  else {
    const rgba = await sharp(png).ensureAlpha().raw().toBuffer();
    let left = meta.width, top = meta.height, right = -1, bottom = -1;
    for (let y = 0; y < meta.height; y++) for (let x = 0; x < meta.width; x++) if (rgba[(y * meta.width + x) * 4 + 3] > 0) { left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y); }
    if (right < left) throw Error('Blank rail');
    crop = { left, top, width: right - left + 1, height: bottom - top + 1, threshold: 'all alpha >0 preserved' };
    pipeline = pipeline.extract({ left, top, width: crop.width, height: crop.height }).resize({ width: 1536, withoutEnlargement: true }).extend({ top: 16, bottom: 16, left: 16, right: 16, background: '#0000' });
  }
  const webp = await pipeline.webp({ lossless: true, effort: 5 }).toBuffer(), runtime = await sharp(webp).metadata();
  const base = 'art-src/game/quality-r41/candidates/' + item.id;
  for (const [ext, bytes] of [['.png', png], ['.webp', webp]]) {
    const target = path.join(root, base + ext);
    if (fs.existsSync(target) && sha(fs.readFileSync(target)) !== sha(bytes)) throw Error('Preserve sibling bytes');
    fs.writeFileSync(target, bytes);
  }
  item.candidates = [{ path: base + '.png', sha256: sha(png), size: [meta.width, meta.height] }, { path: base + '.webp', sha256: sha(webp), size: [runtime.width, runtime.height] }];
  if (crop) item.source_crop = crop;
  if (item.kind === 'rail') item.resolution_note = 'Wide component original; actual dimensions retained. Only fully transparent margins extracted, no upscaling or claim of1024px short side.';
  item.production_tool = 'image_gen'; item.production_model_variant = null;
  item.status = 'NEW_FLOOR_PENDING'; item.calls = 1;
  fs.writeFileSync(file, JSON.stringify(plan, null, 2) + '\n');
  console.log(JSON.stringify({ id: item.id, candidates: item.candidates, crop, adopted: false }));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
