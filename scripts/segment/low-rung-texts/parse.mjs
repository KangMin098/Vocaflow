// scripts/segment/low-rung-texts/parse.mjs — resolved.txt(MCP SELECT 결과 "word=v:base" 공백 구분)를 resolved.json 으로 합친다.
import fs from 'node:fs'
const prev = fs.existsSync('resolved.json') ? JSON.parse(fs.readFileSync('resolved.json','utf8')) : []
const m = new Map(prev.map(r=>[r.word,r]))
for (const t of fs.readFileSync(process.argv[2]??'resolved.txt','utf8').trim().split(/\s+/)) {
  const [word, vb] = t.split('=')
  if (vb === '-') m.set(word, { word, v: null, base: null })
  else { const [v, base] = vb.split(':'); m.set(word, { word, v: Number(v), base }) }
}
fs.writeFileSync('resolved.json', JSON.stringify([...m.values()]))
console.log(m.size)
