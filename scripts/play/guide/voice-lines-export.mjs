// scripts/play/guide/voice-lines-export.mjs
// 이끎 꾸러미(guide pack) JSON 에서 책별 소리 대본을 뽑아 음성 공정 목록(scripts/kids/voice/book-guide-lines.json)을 만든다.
// 책마다: 영어 문장 3(model) · 핍 대사 3(pip, 한국어) · 「정말일까?」 1(model) — PLAY_GUIDE_PACK_CURATION_DESIGN §2.3.
// 클립 id 는 <bookId>-open 꼴이고, 음성 공정에서는 guide/<bookId>-open 이 된다(apps/web voice.ts guideClipSrc).
// 생성은 하지 않는다 — 생성은 gemini-tts.mjs 가 cast.json approved + VOICE_GEN_APPROVED=1 일 때만 한다.
// 재실행 안전: 목록을 통째로 다시 쓴다(입력에 있는 책만). DB·네트워크 없음.
// 사용: node scripts/play/guide/voice-lines-export.mjs <packs.json...> [--out path] [--merge]
//   입력 JSON: { bookId, guide } · 그 배열 · { books: [...] } 중 하나.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
export const DEFAULT_OUT = 'scripts/kids/voice/book-guide-lines.json'
const MOMENTS = ['open', 'point', 'link']
const PIP_KEY = { open: 'pip-open', point: 'pip-point', link: 'pip-link' }

const text = s => (typeof s === 'string' ? s.trim() : '')
const safeId = id => /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id)

/** 꾸러미 한 권 → 클립 목록. 빈 칸은 건너뛰고 skipped 에 남긴다. */
export function clipsForBook(bookId, guide) {
  const clips = [], skipped = []
  if (!safeId(String(bookId ?? ''))) return { clips, skipped: [`${bookId}:bookId`] }
  for (const m of MOMENTS) {
    const moment = guide?.moments?.[m]
    const en = text(moment?.en), pip = text(moment?.pipKo)
    if (en) clips.push({ id: `${bookId}-${m}`, role: 'model', lang: 'en', text: en, new: true }); else skipped.push(`${bookId}:${m}`)
    if (pip) clips.push({ id: `${bookId}-${PIP_KEY[m]}`, role: 'pip', lang: 'ko', text: pip, new: true }); else skipped.push(`${bookId}:${PIP_KEY[m]}`)
  }
  const mis = text(guide?.misconception?.childEn)
  if (mis) clips.push({ id: `${bookId}-misconception`, role: 'model', lang: 'en', text: mis, new: true })
  return { clips, skipped }
}

export function readBooks(json) {
  const list = Array.isArray(json) ? json : Array.isArray(json?.books) ? json.books : [json]
  return list.filter(b => b && b.bookId && b.guide)
}

/** 여러 권 → 목록. 같은 책이 두 번 오면 뒤의 것이 이긴다. */
export function buildManifest(books, previous = null) {
  const byId = new Map((previous?.clips ?? []).map(c => [c.id, c]))
  const skipped = []
  for (const b of books) {
    for (const id of [...byId.keys()]) if (id.startsWith(`${b.bookId}-`)) byId.delete(id)
    const r = clipsForBook(b.bookId, b.guide)
    for (const c of r.clips) byId.set(c.id, c)
    skipped.push(...r.skipped)
  }
  const clips = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id))
  return { manifest: { source: 'play-guide-pack', media: '/kids/media/guide', clips }, skipped }
}

function main() {
  const args = process.argv.slice(2)
  const at = args.indexOf('--out')
  const out = path.resolve(ROOT, at >= 0 ? args[at + 1] : DEFAULT_OUT)
  const inputs = args.filter((a, i) => !a.startsWith('--') && !(at >= 0 && i === at + 1))
  if (!inputs.length) { console.error('사용: voice-lines-export.mjs <packs.json...> [--out path] [--merge]'); process.exit(2) }
  const books = inputs.flatMap(f => readBooks(JSON.parse(fs.readFileSync(path.resolve(f), 'utf8'))))
  const previous = args.includes('--merge') && fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null
  const { manifest, skipped } = buildManifest(books, previous)
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, JSON.stringify(manifest, null, 1) + '\n')
  const roles = {}
  for (const c of manifest.clips) { const r = (roles[c.role] ??= { clips: 0, chars: 0 }); r.clips++; r.chars += c.text.length }
  console.log(`책 ${books.length} · 클립 ${manifest.clips.length} → ${path.relative(ROOT, out)}`)
  for (const [role, r] of Object.entries(roles)) console.log(`  ${role}: 클립 ${r.clips} · 글자 ${r.chars}`)
  if (skipped.length) console.log(`  빈 칸 건너뜀 ${skipped.length}: ${skipped.join(', ')}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
