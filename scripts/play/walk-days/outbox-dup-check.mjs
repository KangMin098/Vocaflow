// scripts/play/walk-days/outbox-dup-check.mjs
// 6차 D 확인: 보낼 함으로 같은 읽기 기록을 두 번(보내는 중 새로고침) · 두 탭에서 동시에 보내도 play_book_reads 는 한 행인지.
// 실제 보낼 함 코드(book-read-outbox.ts)와 실제 서버 함수(play_record_book_read, service_role)를 쓴다 — 앱 쪽 중복 거르기(alreadyRecordedRead)는
// 일부러 거치지 않는다(DB 검사만 시험). 검사용 아이(구간 가) 한 명·책 한 권·출처 shelf 에 오늘 행 하나를 남긴다.
// 실행: apps/web 에서 node D:/workspace/Vocaflow-AI-Control/bin/qa-withenv.mjs --dotenv <main-serving>/apps/web/.env.local -- node ../../scripts/play/walk-days/outbox-dup-check.mjs
// 키 값은 출력하지 않는다.
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(path.join(process.cwd(), 'package.json'))
const { createClient } = require('@supabase/supabase-js')
const outbox = await import(path.join(process.cwd(), 'src/lib/play-content/book-read-outbox.ts').replace(/^([A-Za-z]):/, 'file:///$1:').replaceAll(path.sep, '/'))

const CHILD = '5146a57f-f1a9-4806-8ddc-8296e66c376c'
const GUARDIAN = '4820844c-7887-4209-9d0f-e66be804a8c5'
const BOOK = process.env.BOOK_ID ?? '161650de-9cbc-4c32-a96b-98768c7badf7'
const SOURCE = 'shelf'

// qa-withenv --dotenv 는 DOTENV_CONFIG_PATH 만 싣는다 — 그 파일을 이 프로세스에만 읽는다(값 비출력).
if (process.env.DOTENV_CONFIG_PATH && !process.env.SUPABASE_SERVICE_ROLE_KEY) process.loadEnvFile(process.env.DOTENV_CONFIG_PATH)
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('환경 값이 없다(--dotenv)')
const db = createClient(url, key, { auth: { persistSession: false } })

function memory() {
  const map = new Map()
  return { getItem: k => map.get(k) ?? null, setItem: (k, v) => { map.set(k, v) }, removeItem: k => { map.delete(k) } }
}
const kstDay = iso => new Date(Date.parse(iso) + 9 * 3600000).toISOString().slice(0, 10)
const today = kstDay(new Date().toISOString())

async function rows() {
  const { data, error } = await db.from('play_book_reads').select('id, read_at, way, source').eq('child_id', CHILD).eq('book_id', BOOK)
  if (error) throw new Error('읽기 실패: ' + error.code)
  return data.filter(r => r.way !== 'listen' && (r.source ?? 'today') === SOURCE && kstDay(r.read_at) === today)
}
const ids = []
async function rpc(item) {
  const { data, error } = await db.rpc('play_record_book_read', {
    p_guardian: GUARDIAN, p_child: CHILD, p_book_id: item.bookId, p_way: item.mode, p_source: item.reading.source,
    p_responses: item.responses, p_page_seconds: item.reading.pageSeconds ?? null, p_coverage: null,
  })
  if (error) throw new Error('RPC 실패: ' + error.code + ' ' + error.message)
  ids.push(data)
  return data
}

const before = await rows()
const readAt = new Date().toISOString()
const item = { bookId: BOOK, mode: 'aloud', responses: [], reading: { source: SOURCE, pageSeconds: [4, 5, 6] }, readAt }

// ① 보내는 중 새로고침: 서버엔 들어갔지만 응답 전에 화면이 닫혀 함에 남는다 → 다시 연 화면이 또 보낸다.
const s = memory()
outbox.pushBookRead(s, CHILD, item, 'r1')
const first = await outbox.flushBookReads(s, CHILD, async x => { await rpc(x); throw new Error('응답 전에 닫힘') })
const leftAfterClose = outbox.bookReadOutbox(s, CHILD).length
const second = await outbox.flushBookReads(s, CHILD, rpc)

// ② 두 탭(각자 함 사본 · 잠금 없음)이 같은 기록을 동시에 보낸다.
const a = memory(); const b = memory()
outbox.pushBookRead(a, CHILD, item, 'r2'); outbox.pushBookRead(b, CHILD, item, 'r2')
const [ra, rb] = await Promise.all([outbox.flushBookReads(a, CHILD, rpc), outbox.flushBookReads(b, CHILD, rpc)])

const after = await rows()
const result = {
  today, book: BOOK, source: SOURCE,
  before: before.length, after: after.length,
  rpcCalls: ids.length, distinctIds: [...new Set(ids)].length,
  sameIdAsRow: after.length === 1 && ids.every(id => id === after[0].id),
  step1: { first, leftAfterClose, second, leftAtEnd: outbox.bookReadOutbox(s, CHILD).length },
  step2: { tabA: ra, tabB: rb },
}
result.pass = result.after === Math.max(1, result.before) && result.distinctIds === 1 && result.rpcCalls === 4 && result.step1.leftAfterClose === 1 && result.step1.leftAtEnd === 0
console.log(JSON.stringify(result, null, 2))
if (!result.pass) process.exitCode = 1
