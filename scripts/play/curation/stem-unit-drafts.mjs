// scripts/play/curation/stem-unit-drafts.mjs
//
// STEM 탐험 유닛 초안(계약 판 6 §18) 검사·적재. 두 AI 가 STEM 맞춤에 합의한 책만(stem-agree.json) 받는다.
// 검사: readStemUnit 모양 · 섬 4~6 · 고리 = ISLAND_LOOP[섬] · estimate_scored false · 다섯 걸음 · questionsKo 2개 ·
//       homeTryHazards 0 · 근거 쪽이 책 쪽 수 안 · status draft. 통과한 것만 curation_metadata.play_stem_unit 키 하나로 쓴다
//       (키가 이미 있으면 건너뜀 · 다른 키 보존 · 삭제 없음). 발행하지 않는다(status draft · ai_review 만).
// 실행: pnpm dlx tsx --tsconfig apps/web/tsconfig.json scripts/play/curation/stem-unit-drafts.mjs --dir <run> [--commit]
// 재실행 안전: 이미 유닛이 있는 책은 건너뛴다.

import fs from 'node:fs'
import path from 'node:path'

import { ISLAND_LOOP, homeTryHazards, readStemUnit } from '../../../apps/web/src/lib/play-factory/stem.ts'

const arg = (n) => {
  const i = process.argv.indexOf(`--${n}`)
  return i >= 0 ? process.argv[i + 1] : null
}
const dir = path.resolve(arg('dir') ?? '.')
const STEPS = ['wonder', 'story', 'find_out', 'really', 'say_write']

export function checkUnit(u, agreeIds, pageCount) {
  const issues = []
  if (!readStemUnit({ play_stem_unit: u })) issues.push('shape')
  if (!agreeIds.has(u?.centerBook?.id)) issues.push('not_agreed')
  if (![4, 5, 6].includes(u.island)) issues.push('island')
  else if (u.loop?.kind !== ISLAND_LOOP[u.island]) issues.push('loop_kind')
  if (u.loop?.estimate_scored !== false) issues.push('estimate_scored')
  if (u.status !== 'draft') issues.push('status')
  for (const k of STEPS) if (!u.steps?.[k]?.en) issues.push(`step:${k}`)
  if (!Array.isArray(u.parent?.questionsKo) || u.parent.questionsKo.length !== 2) issues.push('questionsKo')
  if (homeTryHazards(u.parent ?? {}).length) issues.push('hazard')
  const pages = STEPS.flatMap((k) => u.steps?.[k]?.pages ?? [])
  if (pages.some((p) => !Number.isInteger(p) || p < 1 || p > pageCount)) issues.push('page_range')
  return issues
}

const agree = JSON.parse(fs.readFileSync(path.join(dir, 'stem-agree.json'), 'utf8'))
const agreeIds = new Set(agree.map((a) => a.id))
const input = new Map(JSON.parse(fs.readFileSync(path.join(dir, 'stem-input.json'), 'utf8')).map((b) => [b.id, b]))
const units = fs.readdirSync(dir).filter((f) => /^unit-out-\d+\.json$/.test(f)).flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
const ok = []
const bad = []
for (const u of units) {
  const issues = checkUnit(u, agreeIds, input.get(u?.centerBook?.id)?.pages.length ?? 0)
  if (issues.length) bad.push({ id: u?.centerBook?.id, title: u?.centerBook?.title, issues })
  else ok.push({ ...u, ai_review: { review: 'ai_review', basis: 'stem-fit two_ai_agree', approval: 'play-curation-20261217' } })
}
console.log(JSON.stringify({ units: units.length, ok: ok.length, bad }, null, 1))

if (process.argv.includes('--commit')) {
  const f = path.resolve('apps/web/.env.local')
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
  const { createClient } = await import('@supabase/supabase-js')
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const tally = { written: 0, skipped: 0, conflict: 0 }
  for (const u of ok) {
    const id = u.centerBook.id
    const { data, error } = await db.from('library_books').select('curation_metadata').eq('id', id).single()
    if (error) throw new Error(error.message)
    const cur = data.curation_metadata ?? {}
    if ('play_stem_unit' in cur) { tally.skipped++; continue }
    const q = db.from('library_books').update({ curation_metadata: { ...cur, play_stem_unit: u } }).eq('id', id)
    const { data: upd, error: e } = await (data.curation_metadata == null ? q.is('curation_metadata', null) : q.eq('curation_metadata', JSON.stringify(data.curation_metadata))).select('id')
    if (e) throw new Error(e.message)
    tally[upd.length ? 'written' : 'conflict']++
  }
  console.log(JSON.stringify(tally))
}
