// scripts/play/word-anime-table.mjs
// 64차 4B — 낱말 그림 애니 결(papercut/words-anime) 대응표. 옛 주소 → 새 주소, 새 그림 파일과 옛 그림 파일이 둘 다 있을 때만 싣는다.
//  - 섬 1: /kids/papercut/words/<낱말>.webp → /kids/papercut/words-anime/<낱말>.webp
//  - 섬 2~6 묶음: /kids/media/<묶음>/pics/<낱말>.webp → /kids/papercut/words-anime/<묶음>/<낱말>.webp
//  - red 는 옛 그림 그대로(D1 · PLAY_LATER).
// 쓰기: node scripts/play/word-anime-table.mjs     확인만: --check (다르면 exit 1)
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const pub = join(root, 'apps/web/public')
const base = join(pub, 'kids/papercut/words-anime')
const outPath = join(root, 'apps/web/src/lib/play-content/word-anime.generated.json')
const KEEP_OLD = new Set(['red'])

const map = {}
let skipped = 0
for (const entry of readdirSync(base).sort()) {
  const full = join(base, entry)
  if (statSync(full).isDirectory()) {
    for (const f of readdirSync(full).sort()) {
      if (!f.endsWith('.webp') || KEEP_OLD.has(f.slice(0, -5))) continue
      const old = `/kids/media/${entry}/pics/${f}`
      if (existsSync(join(pub, old))) map[old] = `/kids/papercut/words-anime/${entry}/${f}`
      else skipped++
    }
  } else if (entry.endsWith('.webp') && !KEEP_OLD.has(entry.slice(0, -5))) {
    const old = `/kids/papercut/words/${entry}`
    if (existsSync(join(pub, old))) map[old] = `/kids/papercut/words-anime/${entry}`
    else skipped++
  }
}
const out = JSON.stringify({ source: 'apps/web/public/kids/papercut/words-anime', map }, null, 1) + '\n'
if (process.argv.includes('--check')) {
  const same = existsSync(outPath) && readFileSync(outPath, 'utf8') === out
  console.log(same ? 'word-anime table up to date' : 'word-anime table differs')
  process.exit(same ? 0 : 1)
}
writeFileSync(outPath, out)
console.log(`pictures ${Object.keys(map).length} · without old picture ${skipped}`)
