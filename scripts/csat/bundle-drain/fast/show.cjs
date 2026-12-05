// scripts/csat/bundle-drain/fast/show.cjs — input.json 요약 보기(읽기 전용)
const j = require(require('path').resolve(process.argv[2], 'input.json'))
for (const i of j.items) {
  console.log('=====', i.id, i.type_id, 'ans', i.answer, 'v', i.bind.version)
  console.log('STEM', i.stem)
  i.sentences.forEach((s) => console.log(s.k, s.text))
  console.log('LOCUS', JSON.stringify(i.locus))
  console.log('CA', JSON.stringify(i.choice_analysis))
}
