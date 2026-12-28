// art-src/game/phonics-finish-r36/prepare-legacy-reuse.cjs
// Reuse exact approved art and an explicit source crop; no new illustration.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const Module = require('node:module');
const root = path.resolve(__dirname, '../../..');
const req = Module.createRequire(path.join(root, 'apps/web/package.json'));
const sharp = req('sharp');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const read = file => fs.readFileSync(path.join(root, file));
const prefix = 'art-src/game/phonics-finish-r36/';
async function main() {
  const exposurePath = prefix + 'existing-exposure-final.input.json';
  const exposure = JSON.parse(read(exposurePath));
  const factoryPath = 'output/phonics-context/r35/current-factory.json';
  const factory = JSON.parse(read(factoryPath)).manifest;
  const groups = [];
  function visit(value, field = '$') {
    if (Array.isArray(value)) {
      const words = value.filter(row => row && typeof row.word === 'string');
      if (words.length) groups.push({ field, words });
      value.forEach((row, index) => visit(row, `${field}[${index}]`));
    } else if (value && typeof value === 'object') {
      for (const [key, row] of Object.entries(value)) visit(row, `${field}.${key}`);
    }
  }
  visit(factory);
  const records = [];
  const reuse = 'apps/web/public/kids/media/phonics-island/pics/decide.webp';
  for (const word of ['choose', 'pick']) {
    const original = exposure.rows.find(row => row.word === word);
    const preview = prefix + `_wip/legacy/${word}.png`;
    fs.mkdirSync(path.dirname(path.join(root, preview)), { recursive: true });
    const png = await sharp(read(reuse)).png().toBuffer();
    fs.writeFileSync(path.join(root, preview), png);
    records.push({ word, meaning: '고르다', original: original.picture, method: 'EXACT_APPROVED_REUSE', definition: '둘 이상의 선택지 중 하나를 고르다', contrast: '따다·잡다·만지다와 구별; 먹기 직전 장면으로 의미를 바꾸지 않는다', minimum_art: '두 접시의 사과와 바나나 중 사과를 명확히 가리키는 기존 동물 선택 장면', picture: { src: reuse.slice('apps/web/public'.length), x: 0, y: 0, columns: 1, rows: 1 }, source: { path: reuse, sha256: sha(read(reuse)) }, candidates: [{ path: preview, sha256: sha(png) }, { path: reuse, sha256: sha(read(reuse)) }], actual_uses: original.visual_uses, display_groups: groups.filter(group => group.words.some(row => row.word === word)), collision_check: { reused_for: ['decide', 'choose', 'pick'], simultaneous_duplicate_groups: groups.filter(group => group.words.filter(row => ['decide', 'choose', 'pick'].includes(row.word)).length > 1) } });
  }
  const original = exposure.rows.find(row => row.word === 'face');
  const source = 'art-src/game/phonics-new-r34/assets/child.png';
  const crop = { left: 530, top: 80, width: 450, height: 410 };
  const cropped = await sharp(read(source)).extract(crop).toBuffer();
  const webp = await sharp(cropped).resize(432, 432, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).extend({ top: 40, bottom: 40, left: 40, right: 40, background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ lossless: true }).toBuffer();
  const runtime = prefix + '_wip/legacy/face.webp';
  const preview = prefix + '_wip/legacy/face.png';
  fs.writeFileSync(path.join(root, runtime), webp);
  const png = await sharp(webp).png().toBuffer();
  fs.writeFileSync(path.join(root, preview), png);
  records.push({ word: 'face', meaning: '얼굴', original: original.picture, method: 'APPROVED_SOURCE_CROP', definition: '눈·코·입이 있는 얼굴 부위', contrast: '온몸·머리카락·옷을 중심으로 보이지 않고 눈·코·입이 중심인 동물 얼굴을 보인다', minimum_art: '기존 성체 곰의 얼굴을 원본에서 추출, 새 동물이나 표정 제작 없음', source: { path: source, sha256: sha(read(source)), size: [1254, 1254], crop, extracted_size: [450, 410] }, candidates: [{ path: preview, sha256: sha(png), size: [512, 512] }, { path: runtime, sha256: sha(webp), size: [512, 512] }], actual_uses: original.visual_uses, display_groups: groups.filter(group => group.words.some(row => row.word === 'face')), resolution_note: 'Existing raw is 1254px; extracted face is 450×410, reduced to at most432 and padded512. No claim of a new1024px face original.' });
  const input = { scope: 'Legacy restriction replacements using existing assets only; six-axis meaning and quality review required, no app acceptance', policy: { path: prefix + 'QUALITY_BAR.md', sha256: sha(read(prefix + 'QUALITY_BAR.md')) }, exposure: { path: exposurePath, sha256: sha(read(exposurePath)) }, factory: { path: factoryPath, sha256: sha(read(factoryPath)) }, records };
  const file = path.join(__dirname, 'legacy-reuse-01.input.json');
  const bytes = Buffer.from(JSON.stringify(input, null, 2) + '\n');
  if (fs.existsSync(file) && sha(fs.readFileSync(file)) !== sha(bytes)) throw Error('Frozen reuse input must not change');
  fs.writeFileSync(file, bytes);
  console.log(JSON.stringify({ words: records.map(row => row.word), input_sha256: sha(bytes), generated_illustrations: 0 }));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
