// art-src/game/tools/items.mjs
// 프롬프트 정본(prompts.mjs)에서 이름으로 탭 대기열 항목을 뽑는다 — node tools/items.mjs <id> ... > tools/q/<이름>.json
import { ITEMS } from './prompts.mjs'
const ids = process.argv.slice(2)
const out = ids.map((id) => {
  const it = ITEMS.find((x) => x.id === id)
  if (!it) throw new Error(`no item ${id}`)
  return { rel: it.file, text: it.prompt }
})
process.stdout.write(JSON.stringify(out))
