// scripts/play/walk/snapshot-shelf.mjs
// 여섯 섬 걷기(코드)의 책장 재료 — 개발 DB 에서 승인된 책 꾸러미와 그 책 행을 읽어 고정 파일로 둔다(읽기만 · 54차).
//   node --tls-max-v1.2 --env-file=<.env.local> scripts/play/walk/snapshot-shelf.mjs
// 걷기 시험은 이 파일만 읽는다(DB 에 닿지 않는다). 책장이 바뀌면 다시 찍는다.
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'node:fs'

const OUT = 'apps/web/src/app/kids/_data/__tests__/fixtures/shelf-snapshot.json'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key || !url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 프로젝트 env 가 없다')
const db = createClient(url, key, { auth: { persistSession: false } })
const bundles = await db.from('play_book_bundles').select('book_id,status,revision,elements').eq('status', 'approved').order('book_id').order('revision', { ascending: false }).limit(2000)
if (bundles.error) throw bundles.error
const ids = [...new Set(bundles.data.map(row => row.book_id))]
const books = await db.from('library_books').select('id,title,author,cover_image_url,illustrations').in('id', ids).order('id')
if (books.error) throw books.error
writeFileSync(OUT, JSON.stringify({ taken: new Date().toISOString().slice(0, 10), note: 'play_book_bundles status=approved + 그 library_books (개발 DB · 읽기만). 개발 열림 책(§27)은 넣지 않았다.', bundles: bundles.data, books: books.data }) + '\n')
console.log(OUT, bundles.data.length, 'bundles', books.data.length, 'books')
