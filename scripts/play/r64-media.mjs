// scripts/play/r64-media.mjs
// 64차 4A — 섬 여는 영상 여섯 · 효과 열둘 · 주인공 둘째 자세 판 열둘 · 큰 피규어 돌려 보기 둘을 개발 Storage 에 올린다.
// 저장소에는 목록(apps/web/src/lib/play-world/motion/media-r64.json)만 둔다.
//   node scripts/play/r64-media.mjs plan            → 목록을 쓰고 sha256 · 개수 · 바이트를 찍는다(올리지 않음)
//   node --env-file=<web .env.local> scripts/play/r64-media.mjs upload   → 목록의 것을 upsert 로 올린다(재실행 안전 · 지우기 없음)
// apps/web 에서 돌린다(sharp · supabase-js 를 거기서 읽는다).
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const req = createRequire(join(process.cwd(), 'package.json'))
const OUT = 'D:/workspace/projects/vocaflow/play-codex-out'
const STAGE = join(OUT, '_r64-stage')
const MANIFEST = 'src/lib/play-world/motion/media-r64.json'
const IMG = { bucket: 'book-reader-assets', prefix: 'play-motion/v1' }
const VID = { bucket: 'play-story-anim', prefix: 'island-open/v1' }
const FX = ['color-bloom', 'spark-small', 'spark-large', 'splash', 'foot-dust', 'light-gather', 'book-open', 'friend-ring', 'growth', 'word-bubble', 'breeze', 'ripple']
const KITS = ['kit', 'jun', 'mo', 'ari'].flatMap(k => [1, 2, 3].map(n => `${k}-${n}`))
const BIG = { pip: 'pip-scene', tug: 'tug-scene' }

async function plan() {
  const sharp = req('sharp')
  mkdirSync(STAGE, { recursive: true })
  const files = [] // { bucket, key, src, type }
  const fx = {}, atlas2 = {}, videos = {}
  for (let n = 1; n <= 6; n++) {
    files.push({ bucket: VID.bucket, key: `isl${n}.mp4`, src: join(OUT, 'island-open-2', `isl${n}.mp4`), type: 'video/mp4' })
    files.push({ bucket: IMG.bucket, key: `island-open/isl${n}.jpg`, src: join(OUT, 'island-open-2', `isl${n}-1.jpg`), type: 'image/jpeg' })
    videos[n] = { video: `isl${n}.mp4`, poster: `island-open/isl${n}.jpg` }
  }
  for (const name of FX) {
    const m = JSON.parse(readFileSync(join(OUT, 'fx', name, 'sheet.json'), 'utf8'))
    files.push({ bucket: IMG.bucket, key: `fx/${name}.webp`, src: join(OUT, 'fx', name, 'sheet.webp'), type: 'image/webp' })
    fx[name] = { sheet: `fx/${name}.webp`, frameCount: m.frameCount, fps: m.fps, loop: m.loop, anchor: [m.anchor.x, m.anchor.y], frameWidth: m.frameWidth, frameHeight: m.frameHeight, columns: m.columns, mode: m.mode }
  }
  for (const kit of KITS) {
    const dir = join(OUT, 'heroes', kit)
    if (!existsSync(join(dir, 'atlas-2.webp'))) continue
    const a = JSON.parse(readFileSync(join(dir, 'atlas-2.json'), 'utf8'))
    files.push({ bucket: IMG.bucket, key: `anime/hero2/${kit}.webp`, src: join(dir, 'atlas-2.webp'), type: 'image/webp' })
    atlas2[kit] = { sheet: `anime/hero2/${kit}.webp`, frames: Object.fromEntries(Object.entries(a.frames).map(([k, f]) => [k, [f.frame.x, f.frame.y, f.frame.w, f.frame.h, f.spriteSourceSize.x, f.spriteSourceSize.y]])) }
  }
  for (const [friend, id] of Object.entries(BIG)) {
    const t = JSON.parse(readFileSync(join(OUT, 'goods-isl1', friend, 'turn', 'large-figure', 'turn.json'), 'utf8'))
    const frames = (t.frames ?? []).map(f => join(OUT, 'goods-isl1', f.file))
    const ok = frames.filter(existsSync)
    if (ok.length !== 8) throw new Error(`${friend} large-figure turn: ${ok.length}/8`)
    const dst = join(STAGE, `${id}-spin.webp`)
    await sharp({ create: { width: 512 * 8, height: 512, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(await Promise.all(ok.map(async (p, i) => ({ input: await sharp(p).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(), left: i * 512, top: 0 }))))
      .webp({ quality: 88, alphaQuality: 100 }).toFile(dst)
    files.push({ bucket: IMG.bucket, key: `goods/${id}-spin.webp`, src: dst, type: 'image/webp' })
  }
  const objects = {}
  for (const f of files) { const b = readFileSync(f.src).length; if (b > (f.type === 'video/mp4' ? 10485760 : 5000000)) throw new Error(`too big ${f.key}`); objects[`${f.bucket}/${f.key}`] = b }
  const manifest = { schema: 'vocaflow/play-media-r64@1', image: IMG, video: VID, objects, videos, fx, atlas2, spins: Object.values(BIG) }
  const text = JSON.stringify(manifest) + '\n'
  writeFileSync(MANIFEST, text)
  writeFileSync(join(STAGE, 'files.json'), JSON.stringify(files))
  const bytes = Object.values(objects).reduce((a, b) => a + b, 0)
  console.log(JSON.stringify({ count: files.length, bytes, sha256: createHash('sha256').update(text).digest('hex') }))
}

async function upload() {
  const { createClient } = req('@supabase/supabase-js')
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('env missing')
  const db = createClient(url, key, { auth: { persistSession: false } })
  const files = JSON.parse(readFileSync(join(STAGE, 'files.json'), 'utf8'))
  let ok = 0, failed = 0, bytes = 0
  for (const f of files) {
    const prefix = f.bucket === VID.bucket ? VID.prefix : IMG.prefix
    const body = readFileSync(f.src)
    const { error } = await db.storage.from(f.bucket).upload(`${prefix}/${f.key}`, body, { contentType: f.type, upsert: true, cacheControl: '31536000' })
    if (error) { failed++; console.log('fail', f.key, error.message) } else { ok++; bytes += body.length }
  }
  console.log(JSON.stringify({ ok, failed, bytes }))
}

await ({ plan, upload }[process.argv[2]] ?? (() => { throw new Error('plan | upload') }))()
