// scripts/lcp/book-cover-drain.mjs
// Read-only DB export; generation/review/import update local versioned assets only.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { COVER_POLICY, coverRequest, coverProgress, hash, reviewCover } from './book-cover-core.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const catalogPath = path.join(root, 'scripts/lcp/book-covers/catalog.json')
const manifestPath = path.join(root, 'apps/web/src/lib/library/book-cover-artwork.json')
const registryPath = path.join(root, 'apps/web/src/lib/library/book-cover-registry.json')
const publicDir = path.join(root, 'apps/web/public')
const args = process.argv.slice(2)
const flag = key => args[args.indexOf(key) + 1]
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))
function write(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(value, null, 2)}\n`)
  fs.renameSync(`${file}.tmp`, file)
}
const manifest = fs.existsSync(manifestPath) ? read(manifestPath) : { policy: COVER_POLICY, assets: [] }
if (manifest.policy !== COVER_POLICY) throw new Error('표지 manifest 정책 불일치')

async function main() {
  if (args[0] === 'export') {
    const { makeClient } = await import('../dict-common.mjs')
    const db = makeClient()
    const books = []
    for (let from = 0; ; from += 500) {
      const { data, error } = await db.from('library_books')
        .select('id,title,author,status,source,source_id,category_tags,is_picture_book,curation_metadata')
        .in('status', ['published', 'ready', 'curating']).order('id').range(from, from + 499)
      if (error || !data) throw new Error(`도서 조회 실패: ${error?.message ?? 'no data'}`)
      books.push(...data)
      if (data.length < 500) break
    }
    const requests = books.map(coverRequest).sort((a, b) => Number(b.status === 'published') - Number(a.status === 'published') || a.title.localeCompare(b.title))
    write(catalogPath, { policy: COVER_POLICY, requests })
    console.log(JSON.stringify({ exported: requests.length, published: requests.filter(row => row.status === 'published').length, db_writes: 0 }))
    return
  }
  if (!fs.existsSync(catalogPath)) throw new Error('먼저 export로 도서별 내용 근거를 가져오세요.')
  const { requests } = read(catalogPath)
  const registry = fs.existsSync(registryPath) ? read(registryPath) : { assets: [] }
  // A missing/corrupt file remains pending even if an old manifest entry survives.
  const usableAssets = manifest.assets.filter(asset => {
    const request = requests.find(row => row.id === asset.id)
    if (!request || !/^\/images\/book-covers\/[a-f0-9-]+-[a-f0-9]{16}\.webp$/.test(asset.url ?? '')) return false
    try {
      reviewCover(request, asset)
      return hash(fs.readFileSync(path.join(publicDir, asset.url))) === asset.sha256 &&
        registry.assets.some(row => row.id === asset.id && row.title === asset.title && row.url === asset.url)
    } catch { return false }
  })
  const progress = coverProgress(requests, usableAssets)
  if (args[0] === 'status') {
    for (const status of ['published', 'ready', 'curating']) {
      const total = requests.filter(row => row.status === status).length
      const pending = progress.pending.filter(row => row.status === status).length
      console.log(`${status}: ${total - pending}/${total} 완료 · ${pending} 생성 대기`)
    }
    console.log(JSON.stringify({ media: progress.media, policy: COVER_POLICY, db_writes: 0 }))
    return
  }
  if (args[0] === 'next') {
    const request = args[1] ? requests.find(row => row.id === args[1]) : progress.pending[0]
    if (!request) { console.log('해당 표지 요청 없음.'); return }
    console.log(JSON.stringify(request, null, 2))
    console.log('생성 → 원본/160px 썸네일 시각 검수 → 검수 JSON → accept --id <id> --image <원본> --review <검수.json>. 생성하지 않은 표지를 완료로 기록하지 않습니다.')
    return
  }
  if (args[0] === 'accept') {
    for (const key of ['--id', '--image', '--review']) if (!args.includes(key) || !flag(key)) throw new Error(`${key} 필요`)
    const request = requests.find(row => row.id === flag('--id'))
    if (!request) throw new Error('카탈로그에 없는 도서')
    const review = reviewCover(request, read(path.resolve(flag('--review'))))
    const original = fs.readFileSync(path.resolve(flag('--image')))
    if (hash(original) !== review.image_sha256) throw new Error('검수한 이미지와 입력 이미지 SHA가 다릅니다.')
    const { encodeCover } = await import('./book-cover-image.mjs')
    const metadata = await encodeCover(original)
    if (!metadata.width || !metadata.height || metadata.width < 768 || metadata.height < 1152 || Math.abs(metadata.width / metadata.height - 2 / 3) > .025) {
      throw new Error('2:3 세로 표지, 최소 768×1152 필요. 자동 크롭으로 내용을 자르지 않습니다.')
    }
    const bytes = metadata.bytes
    const sha256 = hash(bytes)
    const url = `/images/book-covers/${request.id}-${sha256.slice(0, 16)}.webp`
    const destination = path.join(publicDir, url)
    fs.mkdirSync(path.dirname(destination), { recursive: true })
    if (fs.existsSync(destination) && hash(fs.readFileSync(destination)) !== sha256) throw new Error('기존 파일 불일치')
    fs.writeFileSync(destination, bytes)
    const asset = { ...review, title: request.title, author: request.author, url, sha256, width: metadata.width, height: metadata.height }
    manifest.assets = [...manifest.assets.filter(row => row.id !== request.id), asset].sort((a, b) => a.title.localeCompare(b.title))
    write(manifestPath, manifest)
    // Keep prompts, review notes and local generation paths out of browser bundles.
    write(registryPath, { policy: COVER_POLICY, assets: manifest.assets.map(({ id, title, url }) => ({ id, title, url })) })
    console.log(JSON.stringify({ accepted: request.title, url, bytes: bytes.length, db_writes: 0 }))
    return
  }
  throw new Error('사용법: book-cover-drain.mjs export | status | next [book-id] | accept --id <id> --image <path> --review <json>')
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
