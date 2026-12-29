// scripts/play/own-books/own-books-narration-r59.mts
// 59차 — DB 에 들어온 캐릭터 책(library_books source_id own-book-*) 가운데 최신 꾸러미에 clear 낭독이 다 없는 책에
//   map-nb(feat/play-method-admin scripts/play/sound/r37/map/map-nb.json) 의 cedar 문장 클립을 narration_v2 로 적는다.
//   새 판(revision+1)으로만 저장(savePlayBundle → play_book_bundle_save). 덮어쓰기·삭제 없음. 문장 하나라도 클립이 없거나 글이 다르면 그 책은 건너뜀.
//   기본은 계획만. --commit --confirm-sha <sha> --actor <uuid> 이면 저장.
// 실행(apps/web): node --env-file=<env> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/own-books/own-books-narration-r59.mts
//   --map <map-nb.json> --out <plan.json> [--commit --confirm-sha <sha> --actor <uuid>]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { draftDirection, NARRATION_SCHEMA } from '../../../apps/web/src/lib/play-content/narration'

const req = createRequire(path.resolve('package.json'))
const { createClient } = req('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
const read = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'))

const BOOKS = read(path.resolve('../../scripts/play/own-books/r34/books.json')).books as { id: string; title: string; pages: { n: number; text: string }[] }[]
const NB = read(need('map')).entries as { key: string; url: string; seconds: number; text: string; source: { model: string; voice: string; made: string; file_sha256: string } }[]
const clipOf = new Map(NB.map((e) => [e.key, e]))

const { data: rows, error } = await db.from('library_books').select('id,source_id,title').eq('source', 'manual').like('source_id', 'own-book-%')
if (error) throw new Error(error.message)
type Item = { id: string; bookId: string; revision: number; ok: boolean; why: string[]; sentences: number; before_sha: string | null; elements: Record<string, unknown> | null }
const items: Item[] = []
for (const r of (rows ?? []) as { id: string; source_id: string; title: string }[]) {
  const ownId = r.source_id.replace(/^own-book-/, '')
  const b = BOOKS.find((x) => x.id === ownId)
  const { data: bs } = await db.from('play_book_bundles').select('revision,elements,elements_sha256').eq('book_id', r.id).is('edition_id', null).order('revision', { ascending: false }).limit(1)
  const latest = bs?.[0] as { revision: number; elements: Record<string, unknown>; elements_sha256: string | null } | undefined
  const why: string[] = []
  if (!b) why.push('no_text')
  if (!latest) why.push('no_bundle')
  const have = ((latest?.elements?.narration_v2 as { sentences?: { clear?: unknown }[] } | undefined)?.sentences ?? [])
  if (have.length && have.every((s) => s.clear)) why.push('already_clear')
  let sentences: Record<string, unknown>[] = []
  let direction: unknown = null
  if (b && !why.length) {
    const d = draftDirection({ id: b.id, title: b.title, pages: b.pages.map((p) => p.text) })
    direction = d
    sentences = d.sentences.map((s) => {
      const c = clipOf.get(`narr/own-r34/${b.id}/${s.id}-clear`)
      return { id: s.id, page: s.page, text: s.text, speaker: 'narrator', ...(c && c.text === s.text ? { clear: { url: c.url, sha256: c.source.file_sha256, seconds: c.seconds, model: c.source.model, voice: c.source.voice, style: 'narration', made_at: c.source.made, audio_source: 'openai_tts' } } : {}) }
    })
    const missing = sentences.filter((s) => !('clear' in s)).map((s) => s.id)
    if (missing.length) why.push(`no_clip:${missing.join('/')}`)
  }
  const elements = !why.length && latest ? { ...latest.elements, narration_v2: { schema: NARRATION_SCHEMA, direction, sentences }, narration_sets: ['clear'] } : null
  items.push({ id: ownId, bookId: r.id, revision: latest?.revision ?? 0, ok: !why.length, why, sentences: sentences.length, before_sha: latest?.elements_sha256 ?? null, elements })
}
const plan = items.filter((i) => i.ok).map((i) => ({ bookId: i.bookId, expected_revision: i.revision, elements: i.elements }))
const planSha = sha(JSON.stringify(canon(plan)))
const out = need('out')
fs.writeFileSync(out, JSON.stringify({ plan_sha: planSha, rows: items.map(({ elements: _e, ...x }) => x), plan }, null, 1) + '\n')
console.log(JSON.stringify({ plan_sha: planSha, rows: items.map((i) => ({ id: i.id, ok: i.ok, why: i.why.join(','), sentences: i.sentences, revision: i.revision })) }, null, 1))
if (!args.includes('--commit')) process.exit(0)
if (need('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: 지금 ${planSha}`); process.exit(2) }
const result: Record<string, unknown>[] = []
for (const p of plan) {
  const r = await savePlayBundle(need('actor'), p.bookId, p.expected_revision, p.elements as unknown as PlayBookBundleElements, false, db)
  result.push({ bookId: p.bookId, saved: r.bundle ? `revision ${r.bundle.revision}` : `거절 ${r.check.issues.join(' | ')}` })
}
console.log(JSON.stringify(result, null, 1))
fs.writeFileSync(out.replace(/\.json$/, '.result.json'), JSON.stringify({ plan_sha: planSha, result }, null, 1) + '\n')
