// art-src/game/phonics-context-r35/prepare-final.cjs
// Preserve first-round judgments; bind clarified contexts and display-only cues.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
const root = path.resolve(__dirname, '../../..'), read = p => fs.readFileSync(path.join(root, p)), sha = b => crypto.createHash('sha256').update(b).digest('hex')
const original = JSON.parse(read('art-src/game/phonics-context-r35/input.json')), amendments = JSON.parse(read('art-src/game/phonics-context-r35/design-amendments.json'))
const stock = JSON.parse(read('output/phonics-context/r35/stock.json')), home = stock.find(r => r.word === 'home')
const cues = { course: 'route', far: 'distance', pay: 'payment', voice: 'voice' }
for (const row of original.rows) {
  if (amendments[row.word]) row.minimum_art = amendments[row.word]
  if (row.word === 'case') row.definition = '현재 정본 KO는 상자다. 물건을 담는 일반 상자에 한정하고 사건/경우는 제외한다. case와 box의 용기 모양 하위 구별은 현재 자료에 지정되지 않았다.'
  if (cues[row.word]) row.candidate.pictureCue = cues[row.word]
  if (row.word === 'far') { row.candidate.comparisonPicture = home.picture; row.candidate.comparison_file = home.file; row.candidate.comparison_sha256 = home.sha256 }
}
const extra = ['art-src/game/phonics-context-r35/input.json', 'art-src/game/phonics-context-r35/design-amendments.json', 'apps/web/src/components/kids/WordPictureCue.tsx', home.file]
original.sources.push(...extra.map(file => ({ path: file, sha256: sha(read(file)) })))
original.previous_reviews = ['sol', 'terra'].map(n => { const file = `art-src/game/phonics-context-r35/judge/${n}-context.json`; return { path: file, sha256: sha(read(file)) } })
original.presentation_note = 'Four display-only SVG annotations and one existing near-house sprite add direction/reference, without changing any image file. The case meaning is locked to authored Korean 상자. Previous HOLD/FAIL records remain preserved. Final art and app acceptance still required.'
original.proof = { path: 'output/phonics-context/r35/cue-proof.png', sha256: sha(read('output/phonics-context/r35/cue-proof.png')) }
fs.writeFileSync(path.join(__dirname, 'input-final.json'), JSON.stringify(original, null, 2) + '\n')
console.log(JSON.stringify({ meanings: original.rows.length, amended: Object.keys(amendments).length, cues: Object.keys(cues) }))
