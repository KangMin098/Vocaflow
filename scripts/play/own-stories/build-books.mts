// scripts/play/own-stories/build-books.mts
// 섬 1 자체 이야기(열리는 책 3차 · 승인 「마」 준비) — 두 AI 통과본으로 쪽 그림을 만들고, 넣을 SQL·되돌리기 SQL·올릴 그림 목록을 쓴다.
// 이 스크립트는 DB·저장소(Storage)에 아무것도 쓰지 않는다. 쓰기는 사용자가 SQL 전문·SHA 를 보고 승인한 뒤 따로 한다.
//   쪽 그림: 낱말 그림 칸 1~2개를 흰 바탕에 나란히(앱 무대 카드처럼) · 장면 쪽은 장면 그림 그대로(focus 는 메타로 남김)
//   책 행: library_books source='manual' · source_id='own-island1-<id>' · status='ready'(발행 아님) · illustrations[{idx,url,alt,sha256,focus?}]
//   alt = 그 쪽 글(Play 책 쪽 글 자리) · url = book-reader-assets/own-stories/<id>/<sha>.webp(승인 뒤 올림)
// 실행(apps/web): node <tsx cli> --tsconfig tsconfig.json ../../scripts/play/own-stories/build-books.mts <packet-dir> <out-dir>
//   <packet-dir> = picture-packet.mts 가 만든 폴더(packet.json · words/ · scenes/)
// 재실행 안전: 같은 입력이면 같은 그림·같은 SQL(SHA 같음). INSERT 는 ON CONFLICT (source, source_id) DO NOTHING.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { normalizeQuotes } from '../../../apps/web/src/lib/play-content/word-tokens'

const sharp = createRequire(path.resolve('package.json'))('sharp') as typeof import('sharp')
const [packetDir, out] = process.argv.slice(2)
if (!packetDir || !out) throw new Error('사용: build-books.mts <packet-dir> <out-dir>')
const HERE = path.resolve('../../scripts/play/own-stories')
const PASSED = path.join(HERE, 'stories-passed-20261221.json')
const STORAGE = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/book-reader-assets'
const sha = (b: Buffer | string) => crypto.createHash('sha256').update(b).digest('hex')

type Page = { n: number; picture: { words?: string[]; scene?: string; focus?: string }; text: string }
type Story = { id: string; unit: string; sight_words?: string[]; story_words?: string[]; ratio: number; review_round: number; pages: Page[] }
const passedRaw = fs.readFileSync(PASSED)
const passed = JSON.parse(passedRaw.toString('utf8')) as { stories: Story[] }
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
const titleOf = (id: string) => id.replace(/^island-one-/, '').replace(/^curriculum-/, '').replace(/^pip-/, 'pip ').split(/[-\s]/).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')
fs.mkdirSync(path.join(out, 'pages'), { recursive: true })
const uploads: { local: string; object: string; sha256: string; bytes: number }[] = []
const rows: string[] = []
for (const s of passed.stories) {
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
  // 읽기 양(겉 낱말 수) — 줄임꼴은 한 낱말(don’t = 1). 서버 play_record_book_read(17차)와 같게 굽은 따옴표만 곧은 ' 로 바꾼 뒤 센다.
  const words = normalizeQuotes(s.pages.map((p) => p.text).join(' ')).match(/[A-Za-z]+(?:'[A-Za-z]+)?/g)?.length ?? 0
  const meta = { own_story: { round: 'play-open-books-r3', unit: s.unit, sight_words: s.sight_words ?? [], story_words: s.story_words ?? [], known_ratio: s.ratio, review: { kind: 'ai_review', round: s.review_round, models: ['claude-opus-5-5', 'GPT-6 Codex'] }, passed_file_sha256: sha(passedRaw) } }
  rows.push(`  (${q('manual')}, ${q(`own-island1-${s.id}`)}, ${q(titleOf(s.id))}, 'en', ${q('Vocaflow original (own work)')}, true, 'ready', 'kids', 'Vocaflow', ${words}, ${q(JSON.stringify(ill))}::jsonb, ${q(JSON.stringify(meta))}::jsonb)`)
}

const insert = `-- 승인 마: 섬 1 자체 이야기 ${passed.stories.length}편을 library_books 에 넣는다(status ready · 발행 아님). 재실행 안전(ON CONFLICT DO NOTHING).
insert into library_books (source, source_id, title, language, license, copyright_safe_in_kr, status, age_band, author, word_count, illustrations, curation_metadata)
values
${rows.join(',\n')}
on conflict (source, source_id) do nothing;
`
const rollback = `-- 승인 마 되돌리기: 위에서 넣은 행만 지운다(이 스크립트가 만든 source_id 접두사 · 다른 manual 책은 건드리지 않는다). 데이터 삭제이므로 실행 전 따로 승인.
delete from library_books where source = 'manual' and source_id like 'own-island1-%' and curation_metadata->'own_story'->>'round' = 'play-open-books-r3';
-- Storage: book-reader-assets 의 own-stories/ 아래 ${uploads.length}개 객체(uploads.json 목록)를 지운다.
`
fs.writeFileSync(path.join(out, 'insert.sql'), insert)
fs.writeFileSync(path.join(out, 'rollback.sql'), rollback)
fs.writeFileSync(path.join(out, 'uploads.json'), JSON.stringify(uploads, null, 1))
console.log(JSON.stringify({ books: passed.stories.length, pages: uploads.length, bytes: uploads.reduce((a, u) => a + u.bytes, 0), insert_sha256: sha(insert), rollback_sha256: sha(rollback), uploads_sha256: sha(JSON.stringify(uploads.map((u) => [u.object, u.sha256]))) }))
