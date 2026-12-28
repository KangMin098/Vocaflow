// scripts/play/open-books/reviews/inspect-board44.cjs
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const base = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(base, 'board-44-books-db.json'), 'utf8'));
const elementsFile = process.argv[2];
const elements = elementsFile ? JSON.parse(fs.readFileSync(elementsFile, 'utf8')) : [];
const sha = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const canon = value => Array.isArray(value) ? value.map(canon) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key,canon(value[key])])) : value;
for (const row of data.rows) {
  const file = path.join(base, '..', 'audit-records', row.bundle_id + '.json');
  const audit = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  const found = elements.find(e => e.id === row.bundle_id && e.elements_sha256 === row.elements_sha256);
  let normalizedMatch = null, clipsMatch = null;
  if (audit && found) {
    const normalized = {...found.elements};
    for (const key of ['release','word_count','word_count_basis','series','narration_sets','listen_read']) delete normalized[key];
    normalizedMatch = sha(canon(normalized)) === audit.elements_sha256;
    const clips = (found.elements.narration_v2?.sentences || []).flatMap(s => ['clear','story'].filter(set=>s[set]?.url).map(set=>[s.id,set,String(s[set].sha256).toLowerCase()])).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]<b[1]?-1:a[1]>b[1]?1:0);
    clipsMatch = sha(clips) === audit.clips_sha;
  }
  console.log(JSON.stringify({title:row.title,bundle:row.bundle_id,revision:row.revision,release:row.release,clear:`${row.clear}/${row.total}`,krSafe:row.copyright_safe_in_kr,audit:audit ? {elementsMatch:audit.elements_sha256===row.elements_sha256,normalizedMatch,clipsMatch,model:audit.model,served:audit.served_models,runner:audit.runner_model,clips:audit.clips,heard:audit.heard,meaningChanges:audit.meaning_changes} : null}));
}
