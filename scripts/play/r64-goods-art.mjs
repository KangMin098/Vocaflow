// scripts/play/r64-goods-art.mjs
// 64차 4B — 선실 세 단계 · 항구 가게 배경 넷 · 소품 39(art-src/game/anime-world)와 Ren 말벗 판 둘(public 에 있는 것)을 개발 Storage 에 올린다.
// 저장소에는 목록만 둔다: apps/web/src/lib/play-world/friends/goods-art.json(배경 · 소품) · motion-bundle.json 에 Ren 두 줄.
//   node scripts/play/r64-goods-art.mjs plan     → 목록을 쓰고 개수 · 바이트 · sha256 을 찍는다(올리지 않음)
//   node --env-file=<web .env.local> scripts/play/r64-goods-art.mjs upload   → upsert 로 올린다(재실행 안전 · 지우기 없음)
// apps/web 에서 돌린다(supabase-js 를 거기서 읽는다).
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const req = createRequire(join(process.cwd(), 'package.json'))
const ROOT = join(process.cwd(), '..', '..')
const SRC = join(ROOT, 'art-src/game/anime-world')
const BUCKET = 'book-reader-assets', PREFIX = 'play-motion/v1'
const GOODS = 'src/lib/play-world/friends/goods-art.json'
const BUNDLE = 'src/lib/play-world/motion/motion-bundle.json'
const ROOMS = { cabin1: 'flat-cabin1', cabin2: 'flat-cabin2', cabin3: 'flat-cabin3', shop: 'flat-harbor-shop' }
const MAX = 5000000

function files() {
  const out = [] // { key, src }
  for (const name of Object.values(ROOMS)) out.push({ key: `goods-room/${name}.webp`, src: join(SRC, 'flat', `${name}.webp`) })
  for (const f of readdirSync(join(SRC, 'items')).filter(f => f.endsWith('.webp')).sort()) out.push({ key: `goods-room/items/${f}`, src: join(SRC, 'items', f) })
  for (const form of ['a', 'b']) out.push({ key: `anime/friend/ren-${form}.webp`, src: join(process.cwd(), `public/kids/papercut/anime/friend/ren-${form}.webp`) })
  return out
}

function plan() {
  const list = files(), sizes = {}
  for (const f of list) { const b = readFileSync(f.src).length; if (b > MAX) throw new Error(`too big ${f.key}`); sizes[f.key] = b }
  const rooms = Object.fromEntries(Object.entries(ROOMS).map(([k, n]) => [k, `goods-room/${n}.webp`]))
  const items = Object.fromEntries(list.filter(f => f.key.startsWith('goods-room/items/')).map(f => [f.key.slice('goods-room/items/'.length, -5), f.key]))
  const goods = { schema: 'vocaflow/play-goods-art@1', bucket: BUCKET, prefix: PREFIX, rooms, items, objects: Object.fromEntries(Object.entries(sizes).filter(([k]) => k.startsWith('goods-room/'))) }
  const gText = JSON.stringify(goods, null, 1) + '\n'
  writeFileSync(GOODS, gText)
  const bundle = JSON.parse(readFileSync(BUNDLE, 'utf8'))
  for (const [k, b] of Object.entries(sizes)) if (k.startsWith('anime/friend/')) bundle.objects[k] = b
  bundle.objects = Object.fromEntries(Object.entries(bundle.objects).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
  const bText = JSON.stringify(bundle) + '\n'
  writeFileSync(BUNDLE, bText)
  const bytes = Object.values(sizes).reduce((a, b) => a + b, 0)
  const sha = t => createHash('sha256').update(t).digest('hex')
  console.log(JSON.stringify({ count: list.length, bytes, goodsSha256: sha(gText), bundleSha256: sha(bText) }))
}

async function upload() {
  const { createClient } = req('@supabase/supabase-js')
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('env missing')
  const db = createClient(url, key, { auth: { persistSession: false } })
  let ok = 0, failed = 0, bytes = 0
  for (const f of files()) {
    const body = readFileSync(f.src)
    const { error } = await db.storage.from(BUCKET).upload(`${PREFIX}/${f.key}`, body, { contentType: 'image/webp', upsert: true, cacheControl: '31536000' })
    if (error) { failed++; console.log('fail', f.key, error.message) } else { ok++; bytes += body.length }
  }
  console.log(JSON.stringify({ ok, failed, bytes }))
}

const cmd = process.argv[2]
if (cmd === 'plan') plan()
else if (cmd === 'upload') await upload()
else { console.log('usage: plan | upload'); process.exit(1) }
