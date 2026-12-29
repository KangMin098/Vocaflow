// scripts/play/story-anime-table.mjs
// 63차 4 · 64차 4B — 섬 1~6 이야기 쪽 애니 결 그림 표. PLAY_WORD_FRIENDS_PAGE_REDRAW.json 의 redraw=yes 쪽 가운데
// apps/web/public/kids/papercut/story-anime/<source_id>/p<N>.webp 가 실제로 있는 쪽만 싣는다(없는 쪽은 옛 종이 쪽 그대로).
// 쓰기: node scripts/play/story-anime-table.mjs     확인만: --check (다르면 exit 1)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const redraw = JSON.parse(readFileSync(join(root, 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_PAGE_REDRAW.json'), 'utf8'))
const outPath = join(root, 'apps/web/src/lib/play-content/story-anime.generated.json')

const books = {}
let pages = 0, missing = 0
for (const r of redraw.rows ?? []) {
  if (r.redraw !== 'yes' || !(r.island >= 1 && r.island <= 6) || typeof r.book_id !== 'string' || !/^own-[a-z0-9-]+$/.test(r.source_id ?? '') || !Number.isInteger(r.page)) continue
  const src = `/kids/papercut/story-anime/${r.source_id}/p${r.page}.webp`
  if (!existsSync(join(root, 'apps/web/public', src))) { missing++; continue }
  const b = (books[r.book_id] ??= { source: r.source_id, pages: {} })
  b.pages[r.page] = { text: r.text, src }
  pages++
}
const sorted = Object.fromEntries(Object.keys(books).sort().map(k => [k, books[k]]))
const out = JSON.stringify({ source: 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_PAGE_REDRAW.json', books: sorted }, null, 1) + '\n'
if (process.argv.includes('--check')) {
  const same = existsSync(outPath) && readFileSync(outPath, 'utf8') === out
  console.log(same ? 'story-anime table up to date' : 'story-anime table differs')
  process.exit(same ? 0 : 1)
}
writeFileSync(outPath, out)
console.log(`books ${Object.keys(sorted).length} · pages ${pages} · redraw rows without file ${missing}`)
