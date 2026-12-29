// scripts/play/own-stories/premeet-fill-r37.mts
// 37차 18:15 조율 ④ — 섬 5 유닛 맞춤 이야기 가운데 이야기 파일에 미리 만남 낱말(premeet)이 적혀 있는데
//   DB 꾸러미 premeet.words 가 비어 있는 책을 채운다(코스가 가르치지 않는 낱말을 책 앞에서 만나게 — 글·문형은 그대로).
//   쪽 = 그 낱말이 처음 나오는 쪽(1부터 · 「Let's」 는 let · us 로 셈). 다른 칸은 건드리지 않는다. savePlayBundle(판 +1 · draft · release 칸 그대로).
//   기본은 계획만. --commit 으로 저장. 삭제 없음.
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/own-stories/premeet-fill-r37.mts --actor <uuid> [--commit]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import type { PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'

const req = createRequire(path.resolve('package.json'))
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = req('@supabase/supabase-js').createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const args = process.argv.slice(2)
const actor = args[args.indexOf('--actor') + 1]
const commit = args.includes('--commit')
const HERE = path.resolve('../../scripts/play/own-stories')
const stories = JSON.parse(fs.readFileSync(path.join(HERE, 'unit-fit5-passed-20261227.json'), 'utf8'))
const list = (Array.isArray(stories) ? stories : stories.stories ?? stories.items ?? Object.values(stories)) as { unit: string; title: string; premeet?: string[]; pages: { n: number; text: string }[] }[]
const map = JSON.parse(fs.readFileSync(path.resolve('../../docs/vocaflow-2.0/PLAY_UNIT_STORY_BOOKS_ISL4-6.json'), 'utf8')).books as { unit: string; book_id: string }[]
const toks = (t: string) => t.toLowerCase().replace(/[’]/g, "'").replace(/\blet's\b/g, 'let us').match(/[a-z']+/g) ?? []
const out: Record<string, unknown>[] = []
for (const s of list.filter((x) => x.premeet?.length)) {
  const bookId = map.find((m) => m.unit === s.unit)?.book_id
  if (!bookId) { out.push({ unit: s.unit, skip: '책 id 없음' }); continue }
  const { data: row } = await db.from('play_book_bundles').select('revision,elements').eq('book_id', bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1).single()
  const e = row!.elements as PlayBookBundleElements & { premeet?: { words: { word: string }[]; names: string[] } }
  const have = new Set((e.premeet?.words ?? []).map((w) => w.word))
  const add = s.premeet!.filter((w) => !have.has(w)).map((w) => ({ word: w, layer: 'story' as const, page: s.pages.find((p) => toks(p.text).includes(w))?.n ?? 0 }))
  const bad = add.filter((a) => !a.page)
  if (!add.length || bad.length) { out.push({ unit: s.unit, skip: add.length ? `글에 없음: ${bad.map((b) => b.word)}` : '이미 있음' }); continue }
  const next = { ...e, premeet: { names: e.premeet?.names ?? [], met: (e.premeet as { met?: unknown[] } | undefined)?.met ?? [], words: [...(e.premeet?.words ?? []), ...add] } } as unknown as PlayBookBundleElements
  if (!commit) { out.push({ unit: s.unit, title: s.title, bookId, revision: row!.revision, add }); continue }
  const r = await savePlayBundle(actor, bookId, row!.revision, next, false, db)
  out.push({ unit: s.unit, title: s.title, bookId, add, saved: r.bundle ? `revision ${r.bundle.revision} · release ${(r.bundle.elements as { release?: string }).release ?? '-'}` : `거절 ${r.check.issues.join(' | ')}` })
}
console.log(JSON.stringify(out, null, 1))
