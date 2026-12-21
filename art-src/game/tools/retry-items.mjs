// art-src/game/tools/retry-items.mjs — 판정 실패 그림의 재생성 항목(원래 프롬프트 + 고칠 문장)을 JSON 으로 낸다.
// 사용: node tools/retry-items.mjs <id>:<attempt> ... (판정 파일 judge/*.json 의 fix 를 붙인다)
import fs from 'node:fs'
import path from 'node:path'
import { ITEMS } from './prompts.mjs'
const dir = path.resolve(import.meta.dirname, '../judge')
const fixes = {}
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
  for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))) if (v && v.fix) fixes[k] = v.fix
}
const out = process.argv.slice(2).map(arg => {
  const [id, attempt] = arg.split(':')
  const it = ITEMS.find(i => i.id === id)
  if (!it) throw new Error('no item ' + id)
  const rel = it.file.replace(/\.png$/, `.r${attempt}.png`)
  const fix = fixes[id] ? ` IMPORTANT FIX: ${fixes[id]}` : ''
  return { rel, text: it.prompt + fix, refs: it.refs === false ? false : undefined }
})
process.stdout.write(JSON.stringify(out))
