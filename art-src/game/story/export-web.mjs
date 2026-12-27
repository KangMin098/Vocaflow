// art-src/game/story/export-web.mjs
// 10회차 ④ — 완성한 이야기 책(complete-books.json)의 쪽 그림을 웹 앱 로컬 파일로 내보낸다(DB·Storage 쓰기 없음).
//   그림: apps/web/public/kids/papercut/story/<sid>/p<n>.webp (판정 통과 webp 바이트 그대로 · sha 대조)
//   목록: apps/web/src/components/kids/papercut/story-books.ts (책·쪽·문장·그림 주소·크기) — 그래픽 가지에서 책 화면 모습을 맞추는 데만 쓴다.
// 실제 학습자 책(BookActivity 의 pages)은 아직 이 그림으로 바꾸지 않는다(제품 스위치는 끈 채) — 캡처 고정 화면만 이 목록을 읽는다.
// 사용(art-src/game 에서): node story/export-web.mjs · 재실행 안전(덮어씀 · 목록에 없는 옛 파일은 지운다)
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
const PUB = path.join(ROOT, 'apps/web/public/kids/papercut/story')
const TS = path.join(ROOT, 'apps/web/src/components/kids/papercut/story-books.ts')
const books = JSON.parse(fs.readFileSync(path.join(HERE, 'complete-books.json'), 'utf8')).complete
const manifest = JSON.parse(fs.readFileSync(path.join(HERE, 'manifest.json'), 'utf8'))
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')

const keep = new Set()
const out = books.map((b) => ({
  id: b.story_id,
  unitNo: b.unitNo,
  pages: b.pages.map((p) => {
    const row = manifest.find((m) => m.story_id === b.story_id && m.page === p.page)
    if (!row || row.verdict !== 'pass') throw new Error(`통과 안 한 쪽: ${b.story_id} p${p.page}`)
    const src = path.join(ROOT, row.webp)
    if (sha(src) !== row.webp_sha256) throw new Error(`sha 다름: ${row.webp}`)
    const rel = `${b.story_id}/p${p.page}.webp`
    fs.mkdirSync(path.join(PUB, b.story_id), { recursive: true })
    fs.copyFileSync(src, path.join(PUB, rel))
    keep.add(rel)
    return { page: p.page, text: row.text, src: `/kids/papercut/story/${rel}`, width: row.width, height: row.height }
  }),
}))
// 목록에서 빠진 옛 파일 정리(이 폴더는 이 스크립트만 쓴다)
for (const d of fs.existsSync(PUB) ? fs.readdirSync(PUB) : []) for (const f of fs.readdirSync(path.join(PUB, d))) if (!keep.has(`${d}/${f}`)) fs.rmSync(path.join(PUB, d, f))

const ts = `// apps/web/src/components/kids/papercut/story-books.ts
// 생성물 — art-src/game/story/export-web.mjs 가 complete-books.json·manifest.json 에서 만든다. 손으로 고치지 않는다.
// 완성한 이야기 책 ${out.length}권(모든 쪽이 독립 판정 통과)의 쪽 그림 로컬 주소. 그래픽 가지의 책 화면 캡처 고정 화면만 읽는다 —
// 학습자 책 자료(BookActivity pages)는 아직 바꾸지 않는다.

export interface StoryBookPage { page: number; text: string; src: string; width: number; height: number }
export interface StoryBook { id: string; unitNo: number; pages: readonly StoryBookPage[] }

export const STORY_BOOKS: readonly StoryBook[] = ${JSON.stringify(out, null, 2).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'")}
`
fs.writeFileSync(TS, ts)
console.log(`책 ${out.length}권 · 쪽 ${keep.size} → ${path.relative(ROOT, PUB)} · ${path.relative(ROOT, TS)}`)
