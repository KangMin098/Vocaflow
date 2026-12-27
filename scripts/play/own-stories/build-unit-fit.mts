// scripts/play/own-stories/build-unit-fit.mts
// 열리는 책 8차 §4 — 유닛 맞춤 이야기(두 AI 통과본)의 쪽 그림·넣을 SQL·되돌리기 SQL·올릴 그림 목록 + 또렷한 벌 낭독 범위(요청 수·어림·sha).
// 쓰기 0: DB·Storage·대기열 어디에도 쓰지 않는다(파일은 <out-dir> 에만). 쓰기는 사용자가 SQL 전문·SHA 를 보고 승인한 뒤 따로.
//   쪽 그림 = build-books.mts 와 같은 방식(낱말 그림 칸 1~2개를 흰 바탕에 나란히 384px · 장면 쪽은 장면 그림 그대로).
//   책 행 = library_books source 'manual' · source_id 'own-unitfit-<unit>' · status 'ready'(발행 아님) · id 는 이야기 id 에서 정한 고정 uuid
//           (낭독 조각 id 가 책 id 를 품으므로, 넣기 전에 낭독 범위 sha 를 고정하려고 id 를 미리 정한다).
//   낭독 = draftDirection(섬 1) → buildScope(clear · 요청당 문장 4 이하 — 8차 지시).
// 실행(apps/web): node <tsx> --tsconfig tsconfig.json ../../scripts/play/own-stories/build-unit-fit.mts <passed.json> <packet-dir> <out-dir> --queue-dir <실행자 queue 폴더>
// 재실행 안전: 같은 입력이면 같은 그림·SQL·범위 sha. INSERT 는 ON CONFLICT (source, source_id) DO NOTHING.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { draftDirection } from '../../../apps/web/src/lib/play-content/narration'
import { normalizeQuotes } from '../../../apps/web/src/lib/play-content/word-tokens'
import { loadConfig } from '../../kids/voice/queue/config.mjs'
import { buildScope, scopeSha } from '../../kids/voice/queue/cli.mjs'
import { totals } from '../../kids/voice/queue/assemble.mjs'
import { readJsonFile } from '../../kids/voice/queue/queue.mjs'

const sharp = createRequire(path.resolve('package.json'))('sharp') as typeof import('sharp')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const [passedFile, packetDir, out] = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'))
const queueDir = val('queue-dir')
if (!passedFile || !packetDir || !out || !queueDir) throw new Error('사용: build-unit-fit.mts <passed.json> <packet-dir> <out-dir> --queue-dir <dir>')
const STORAGE = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets'
// 11차: 섬 2 도 같은 도구 — --round · --island · --prefix · --label 로 바꾼다(기본값 = 8차 섬 1 그대로).
const ROUND = val('round') ?? 'play-open-books-r8'
const ISLAND = Number(val('island') ?? 1)
const PREFIX = val('prefix') ?? 'own-unitfit-'
const TAG = val('tag') ?? '8차' // SQL 첫 줄 표시 — 기본값이면 8차 출력과 바이트까지 같다
const STORE_GLOB = val('store-glob') ?? 'unit-fit-*' // 되돌리기 SQL 의 Storage 안내 줄 — 섬 2 는 'unit-fit2-*'
const LABEL = val('label') ?? '섬 1 유닛 맞춤 이야기 31편 clear · 요청당 문장 4 이하 (열리는 책 8차 ③)'
const sha = (b: Buffer | string) => crypto.createHash('sha256').update(b).digest('hex')
/** 이야기 id → 고정 uuid(v4 꼴 · 이름 공간 문자열 + id 의 sha256 앞 16바이트). */
export const fixedUuid = (id: string) => { const h = Buffer.from(sha(`vocaflow/play/unit-fit/${id}`), 'hex').subarray(0, 16); h[6] = (h[6] & 0x0f) | 0x40; h[8] = (h[8] & 0x3f) | 0x80; const x = h.toString('hex'); return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}` }

type Page = { n: number; picture: { words?: string[]; scene?: string; focus?: string }; text: string }
type Story = { id: string; unitNo: number; unit: string; title: string; title_ko?: string; premeet?: string[]; pages: Page[]; question: unknown; first_course?: number; review?: unknown }
const passedRaw = fs.readFileSync(passedFile)
const passed = JSON.parse(passedRaw.toString('utf8')) as { stories: Story[]; reviewers?: string[] }
const packet = JSON.parse(fs.readFileSync(path.join(packetDir, 'packet.json'), 'utf8')) as { words: Record<string, string | null> }
const CARD = 384, GAP = 48, PAD = 48
const local = (p: string) => (fs.existsSync(p) ? p : path.join(packetDir, p.includes('scenes') ? 'scenes' : 'words', path.basename(p)))
async function pageImage(p: Page): Promise<Buffer> {
  if (p.picture.scene) return sharp(local(p.picture.scene)).webp({ quality: 82 }).toBuffer()
  const files = (p.picture.words ?? []).map((w) => packet.words[w]).filter((f): f is string => !!f).map(local)
  if (!files.length) throw new Error(`쪽 그림 없음: ${p.n} ${p.text}`)
  const cards = await Promise.all(files.map((f) => sharp(f).resize({ width: CARD, height: CARD, fit: 'contain', background: '#ffffff' }).png().toBuffer()))
  const width = PAD * 2 + cards.length * CARD + (cards.length - 1) * GAP
  return sharp({ create: { width, height: CARD + PAD * 2, channels: 3, background: '#ffffff' } })
    .composite(cards.map((input, i) => ({ input, left: PAD + i * (CARD + GAP), top: PAD })))
    .webp({ quality: 82 }).toBuffer()
}
const q = (s: string) => `'${s.replace(/'/g, "''")}'`
fs.mkdirSync(path.join(out, 'pages'), { recursive: true })
const uploads: { local: string; object: string; sha256: string; bytes: number }[] = []
const rows: string[] = []
const rowObjs: Record<string, unknown>[] = [] // 13차: --rows-out — 넣을 행을 JSON 으로도(DB 넣기 전 꾸러미 계획의 책 행 대신 · 쓰기 0)
const directions: Record<string, unknown>[] = []
for (const s of passed.stories) {
  const id = fixedUuid(s.id)
  const ill = []
  for (const [i, p] of s.pages.entries()) {
    const buf = await pageImage(p)
    const h = sha(buf)
    const object = `own-stories/${s.id}/${h}.webp`
    const file = path.join(out, 'pages', s.id, `${h}.webp`)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, buf)
    uploads.push({ local: file, object, sha256: h, bytes: buf.length })
    ill.push({ idx: i, url: `${STORAGE}/${object}`, alt: p.text, sha256: h, ...(p.picture.focus ? { focus: p.picture.focus } : {}), ...(p.picture.words ? { words: p.picture.words } : {}) })
  }
  // 겉 낱말 수 — 서버 play_record_book_read 와 같게(굽은 따옴표 정리 뒤 don't 한 낱말 · build-books.mts 와 같은 식).
  const words = normalizeQuotes(s.pages.map((p) => p.text).join(' ')).match(/[A-Za-z]+(?:'[A-Za-z]+)?/g)?.length ?? 0
  const meta = { own_story: { round: ROUND, kind: 'unit_fit', story_id: s.id, unit: s.unit, unit_no: s.unitNo, title_ko: s.title_ko ?? null, premeet: s.premeet ?? [], first_course: s.first_course ?? null, question: s.question, review: s.review ?? null, passed_file_sha256: sha(passedRaw) } }
  rows.push(`  (${q(id)}::uuid, ${q('manual')}, ${q(`${PREFIX}${s.unit}`)}, ${q(s.title)}, 'en', ${q('Vocaflow original (own work)')}, true, 'ready', 'kids', 'Vocaflow', ${words}, ${q(JSON.stringify(ill))}::jsonb, ${q(JSON.stringify(meta))}::jsonb)`)
  rowObjs.push({ id, source: 'manual', source_id: `${PREFIX}${s.unit}`, title: s.title, language: 'en', license: 'Vocaflow original (own work)', copyright_safe_in_kr: true, status: 'ready', age_band: 'kids', author: 'Vocaflow', word_count: words, illustrations: ill, curation_metadata: meta })
  directions.push({ ...draftDirection({ id, title: s.title, pages: s.pages.map((p) => p.text), island: ISLAND }), island: ISLAND, own_story: true })
}
const insert = `-- 열리는 책 ${TAG}: 섬 ${ISLAND} 유닛 맞춤 이야기 ${passed.stories.length}편을 library_books 에 넣는다(status ready · 발행 아님 · id 고정). 재실행 안전(ON CONFLICT DO NOTHING).
insert into library_books (id, source, source_id, title, language, license, copyright_safe_in_kr, status, age_band, author, word_count, illustrations, curation_metadata)
values
${rows.join(',\n')}
on conflict (source, source_id) do nothing;
`
const rollback = `-- ${TAG} 되돌리기: 위에서 넣은 행만 지운다(source_id 접두사 + round). 데이터 삭제이므로 실행 전 따로 승인.
delete from library_books where source = 'manual' and source_id like '${PREFIX}%' and curation_metadata->'own_story'->>'round' = '${ROUND}';
-- Storage: book-reader-assets 의 own-stories/${STORE_GLOB}/ 아래 ${uploads.length}개 객체(uploads.json 목록)를 지운다.
`
fs.writeFileSync(path.join(out, 'insert.sql'), insert)
fs.writeFileSync(path.join(out, 'rollback.sql'), rollback)
fs.writeFileSync(path.join(out, 'uploads.json'), JSON.stringify(uploads, null, 1))
if (val('rows-out')) fs.writeFileSync(val('rows-out')!, JSON.stringify({ rows: rowObjs }, null, 1) + '\n')
fs.writeFileSync(path.join(out, 'directions.json'), JSON.stringify({ source: `${ROUND} unit-fit (fixed ids)`, directions }, null, 1) + '\n')

// 낭독 범위: 또렷한 벌 · 요청당 문장 4 이하
const { cfg, cast } = loadConfig()
const ledger = readJsonFile(path.join(queueDir, 'ledger.json'), { clips: {} })
const scope = buildScope({ cfg: { ...cfg, sentences_per_request_max: 4 }, cast, ledger, guideLines: { clips: [] }, index: {}, directions, sets: ['clear'], include: { narration: true, number: false, guide: false, check: false } })
const ids = scope.requests.map((r: { id: string }) => r.id)
const maxSentences = Math.max(...scope.requests.map((r: { segments: unknown[] }) => r.segments.length))
fs.writeFileSync(path.join(out, 'narration-requests.json'), JSON.stringify(scope.requests.map((r: { id: string; book_id?: string; segments: { id: string; text: string }[] }) => ({ id: r.id, book_id: r.book_id, segments: r.segments.map((s) => [s.id, s.text]) })), null, 1) + '\n')
const sha8 = scopeSha(ids)
if (args.includes('--enqueue')) {
  // 승인(8차 ③) 뒤에만: 범위 sha 가 같을 때 대기열 잠금 안에서 넣고 그 항목만 approved.
  // 이미 대기·보냄 중인 다른 항목과 같은 열쇠(같은 글·목소리·말투·모델)인 조각은 enqueue 가 뺀다 →
  // 그 열쇠를 가진 조각의 aliases 에 이 문장 id 를 더해 통과 클립이 이 책 문장에도 올라가게 한다(7차 fix-plan-r7-alias 와 같은 까닭).
  if (val('confirm-sha') !== sha8) { console.error(`범위 sha 가 다르다: 지금 ${sha8}`); process.exit(2) }
  if (scope.rejected.length) { console.error('글 검사 걸림이 있어 넣지 않는다'); process.exit(2) }
  const { acquireLock } = await import('../../kids/voice/queue/lock.mjs')
  const { enqueue, writeJsonFile } = await import('../../kids/voice/queue/queue.mjs')
  const lock = acquireLock({ file: path.join(queueDir, '.run.lock') })
  if (!lock.ok) { console.error(`대기열 잠금 중(실행자 실행 중일 수 있음): ${JSON.stringify(lock.holder)}`); process.exit(3) }
  try {
    const qf = path.join(queueDir, 'queue.json')
    const qq = readJsonFile(qf, null)
    if (!qq?.items) throw new Error('대기열 파일 없음')
    const at = new Date().toISOString()
    type Seg = { id: string; key?: string; aliases?: string[] }
    type Item = { id: string; state: string; approved?: boolean; history?: unknown[]; segments: Seg[] }
    const holders = new Map<string, { i: Item; s: Seg }>()
    for (const i of qq.items as Item[]) if (i.state === 'queued' || i.state === 'sent') for (const s of i.segments) if (s.key && !holders.has(s.key)) holders.set(s.key, { i, s })
    const aliased: string[] = []
    const requests = scope.requests.map((r: Record<string, unknown>) => ({ ...r, priority: 0, round: ROUND }))
    for (const r of requests as { segments: Seg[] }[]) for (const s of r.segments) {
      const h = s.key ? holders.get(s.key) : null
      if (!h) continue
      h.s.aliases = [...new Set([...(h.s.aliases ?? []), s.id, ...(s.aliases ?? [])])]
      h.i.history = [...(h.i.history ?? []), { at, event: 'alias_added', id: s.id, by: ROUND }]
      aliased.push(`${s.id} → ${h.s.id}`)
    }
    const res = enqueue(qq, requests, at)
    const mine = new Set(ids)
    let approved = 0
    for (const it of qq.items as Item[]) if (mine.has(it.id) && it.state === 'queued' && it.approved !== true) { it.approved = true; approved++ }
    qq.approvals = [...(qq.approvals ?? []), { sha: sha8, requests: ids.length, at, by: val('by') ?? 'user-chat', scope: LABEL }]
    writeJsonFile(qf, qq)
    console.log(JSON.stringify({ ...res, approved, aliased }, null, 1))
  } finally { lock.release() }
}
console.log(JSON.stringify({
  books: passed.stories.length, pages: uploads.length, bytes: uploads.reduce((a, u) => a + u.bytes, 0),
  insert_sha256: sha(insert), rollback_sha256: sha(rollback), uploads_sha256: sha(JSON.stringify(uploads.map((u) => [u.object, u.sha256]))),
  narration: { ...totals(scope.requests, cfg), max_sentences_per_request: maxSentences, reused_from_ledger: scope.reused.length, rejected: scope.rejected.map((x: { id: string; why: string[] }) => `${x.id}: ${x.why.join(',')}`), scope_sha: scopeSha(ids) },
}, null, 1))
