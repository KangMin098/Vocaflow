// scripts/play/walk/snapshot-shelf.mts
// 여섯 섬 걷기(코드)의 책장 재료 — 개발 DB 에서 오늘의 책 서버(today-book-server loadBookShelves)와 같은 길로 읽어 고정 파일로 둔다(읽기만 · 54차 · 57차 개발 열림 보강).
//   cd apps/web && TSX=$(node -e "console.log(require.resolve('tsx/cli',{paths:[process.cwd()]}))")
//   node --env-file=<.env.local> --tls-max-v1.2 "$TSX" --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/walk/snapshot-shelf.mts
// 담는 것: ① 승인 꾸러미(status approved) ② 개발 열림 책(§27 loadDevOpenBooks — 섬 3~6 맞춤 이야기 solo_read · read_aloud 포함)의 최신 release:'dev' 판 한 행 ③ 그 책 행(id·제목·지은이·표지·쪽 그림).
// 뺀 것: 쓰임 구간이 열린 바다('open')뿐인 혼자 읽기 책 — 섬 오늘의 책에는 나오지 않는다(today-book-shelf SOLO_BAND_OF_LEVEL · 열린 바다 책장은 sea:true 길). 걷기 시험은 이 파일만 읽는다(DB 에 닿지 않는다). 책장이 바뀌면 다시 찍는다.
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadDevOpenBooks } from '@/lib/play-factory/band-stock-server'
import type { ShelfBook, ShelfBundleRow } from '@/lib/play-content/today-book-shelf'

const OUT = resolve(process.cwd(), 'src/app/kids/_data/__tests__/fixtures/shelf-snapshot.json')
if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 프로젝트 env 가 없다')
const db = createAdminClient() as unknown as SupabaseClient
// today-book-server 의 devReleaseRows · shelfBooksOf 와 같은 질의(그 파일은 next 서버 모듈을 끌어와 스크립트에서 못 읽는다).
const chunks = <T,>(items: readonly T[], size = 150): T[][] => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size))
async function devReleaseRows(devIds: readonly string[]): Promise<ShelfBundleRow[]> {
  const parts = await Promise.all(chunks(devIds).map(part => db.from('play_book_bundles').select('book_id,status,revision,elements').in('book_id', part).is('edition_id', null).neq('status', 'approved').eq('elements->>release', 'dev').order('revision', { ascending: false }).limit(1000)))
  if (parts.some(part => part.error || !Array.isArray(part.data))) throw new Error('dev bundles unavailable')
  return parts.flatMap(part => part.data as ShelfBundleRow[]).sort((a, b) => (b.revision ?? 1) - (a.revision ?? 1))
}
async function shelfBooksOf(ids: readonly string[]): Promise<ShelfBook[]> {
  const parts = await Promise.all(chunks(ids).map(part => db.from('library_books').select('id,title,author,cover_image_url,illustrations').in('id', part)))
  if (parts.some(part => part.error || !Array.isArray(part.data))) throw new Error('books unavailable')
  return parts.flatMap(part => part.data as ShelfBook[]).map(book => ({ ...book, illustrations: Array.isArray(book.illustrations) ? book.illustrations : [] }))
}
const bundles = await db.from('play_book_bundles').select('book_id,status,revision,elements').eq('status', 'approved').order('book_id').order('revision', { ascending: false }).limit(2000)
if (bundles.error || !bundles.data) throw bundles.error ?? new Error('bundles')
const open = await loadDevOpenBooks(db)
const islandOpen = open.filter(book => !(book.kind === 'solo_read' && book.usageBands.every(band => band === 'open')))
const devOpen = islandOpen.map(book => book.bookId).sort()
// 책마다 최신 개발 판 한 행(withDevOpenRows 가 쓰는 것과 같다) — 옛 개정은 파일만 키운다.
const latest = new Map<string, ShelfBundleRow>()
for (const row of await devReleaseRows(devOpen)) if (!latest.has(row.book_id)) latest.set(row.book_id, row)
const devBundles = [...latest.values()].sort((a, b) => a.book_id.localeCompare(b.book_id))
const ids = [...new Set([...bundles.data.map(row => row.book_id), ...devBundles.map(row => row.book_id)])]
const books = (await shelfBooksOf(ids)).sort((a, b) => a.id.localeCompare(b.id))
writeFileSync(OUT, JSON.stringify({
  taken: new Date().toISOString().slice(0, 10),
  note: 'play_book_bundles status=approved + 개발 열림 책(§27 loadDevOpenBooks · 섬 구간 책만 — 열린 바다 전용 혼자 읽기 뺌) devOpen · devBundles(책마다 최신 release dev 판) + 그 library_books (개발 DB · 읽기만). 다시 찍기: scripts/play/walk/snapshot-shelf.mts',
  bundles: bundles.data, books, devOpen, devBundles,
}) + '\n')
console.log(OUT, bundles.data.length, 'approved', devOpen.length, 'devOpen', `(of ${open.length})`, devBundles.length, 'devBundles', books.length, 'books')
