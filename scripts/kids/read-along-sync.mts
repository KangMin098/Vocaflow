// scripts/kids/read-along-sync.mts
// Play 따라 읽기 표시 보강 — 검증된 정렬(바이트 동일 재합성)을 public.play_read_along_lines 에 올린다.
//   node --experimental-strip-types scripts/kids/read-along-sync.mts [--commit]
// 출처: scripts/kids/curriculum/read-along.json · scripts/kids/book-adaptations/*.json 의 pages[].line.
// 올리기 전 공개 WAV 의 SHA-256 을 다시 재서 기록 해시와 다르면 그 쪽은 건너뛴다. upsert 라 재실행 안전.
// 꾸러미·카탈로그·학습 기록은 건드리지 않는다. --commit 없으면 대상만 출력한다.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

type Line = { text: string; cues: number[] }
type Row = { audio: string; audio_sha256: string; line: Line; method: 'installed_voice_respeak_byte_identical' }
const repository = path.resolve(import.meta.dirname, '../..')
const publicDir = path.join(repository, 'apps/web/public')
const sha = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const rows: Row[] = []
const skipped: string[] = []
function add(audio: string, expected: string, line: Line) {
  const file = path.join(publicDir, audio)
  if (!fs.existsSync(file) || sha(file) !== expected) { skipped.push(audio); return }
  rows.push({ audio, audio_sha256: expected, line: { text: line.text, cues: line.cues }, method: 'installed_voice_respeak_byte_identical' })
}

const curriculum = JSON.parse(fs.readFileSync(path.join(repository, 'scripts/kids/curriculum/read-along.json'), 'utf8')) as { lines: Record<string, Line & { sha256: string }> }
for (const [audio, entry] of Object.entries(curriculum.lines)) add(audio, entry.sha256, entry)

const adaptations = path.join(repository, 'scripts/kids/book-adaptations')
for (const name of fs.readdirSync(adaptations).filter(file => file.endsWith('.json'))) {
  const adaptation = JSON.parse(fs.readFileSync(path.join(adaptations, name), 'utf8')) as { assets?: Record<string, string>; activity?: { pages?: { audio?: string; line?: Line }[] } }
  for (const page of adaptation.activity?.pages ?? []) {
    if (!page.audio || !page.line) continue
    const expected = adaptation.assets?.[page.audio]
    if (expected) add(page.audio, expected, page.line); else skipped.push(page.audio)
  }
}

console.log(`대상 ${rows.length}쪽${skipped.length ? ` · 해시 불일치로 건너뜀 ${skipped.length}: ${skipped.join(', ')}` : ''}`)
if (process.argv.includes('--commit')) {
  const env = Object.fromEntries(fs.readFileSync(path.join(repository, 'apps/web/.env.local'), 'utf8').split(/\r?\n/).filter(text => /^[A-Z_]+=/.test(text)).map(text => [text.slice(0, text.indexOf('=')), text.slice(text.indexOf('=') + 1).replace(/^"|"$/g, '')]))
  const client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const { error } = await client.from('play_read_along_lines').upsert(rows.map(row => ({ ...row, updated_at: new Date().toISOString() })), { onConflict: 'audio' })
  if (error) { console.error(`올리지 못함: ${error.message}`); process.exit(1) }
  console.log(`올림 ${rows.length}쪽`)
}
