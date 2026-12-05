// scripts/segment/low-rung-texts/make-import-chunks.mjs
//
// texts.json → import/v<칸>/chunk-01.out.json (write-drain-import 입력).
// 재실행 안전: 매번 texts.json 에서 통째로 다시 쓴다(texts.json 은 읽기만 한다).
// slot 은 칸 안 순서대로 lr1.. → source_id original:v<칸>-lr<n>.
//
// 실행: node scripts/segment/low-rung-texts/make-import-chunks.mjs

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const { texts } = JSON.parse(fs.readFileSync(path.join(here, 'texts.json'), 'utf8'))

for (const rung of [...new Set(texts.map((t) => t.rung))].sort((a, b) => a - b)) {
  const rows = texts
    .filter((t) => t.rung === rung)
    .map((t, i) => ({
      slot: `lr${i + 1}`,
      title: t.title,
      content: t.body,
      source_id: `original:v${rung}-lr${i + 1}`,
    }))
  const dir = path.join(here, 'import', `v${rung}`)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'chunk-01.out.json'), JSON.stringify(rows, null, 2) + '\n')
  const failing = texts.filter((t) => t.rung === rung && !t.pass).length
  console.log(`V${rung}: ${rows.length}편${failing ? ` · ⚠️ 게이트 미통과 ${failing}편` : ''}`)
}
