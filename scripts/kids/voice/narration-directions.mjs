// scripts/kids/voice/narration-directions.mjs
// 두 벌 낭독(story·clear) 연출표 초안 — 시범 12권(play_book_bundles elements.release='dev', 책마다 최신 개정)의
// 쪽 글(library_books.illustrations[].alt)로 문장별 연출표를 만들어 저장소 JSON 에 쓴다. TTS 호출 없음 · DB 쓰기 없음(읽기만).
// 실행:
//   node --tls-max-v1.2 scripts/kids/voice/narration-directions.mjs          DB 읽기 → JSON 쓰기(재실행 안전: 같은 입력이면 같은 출력)
//   node scripts/kids/voice/narration-directions.mjs --dry                   저장된 JSON 으로 생성 계획만 출력(네트워크 없음)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { draftDirection, narrationPlan, NARRATION_PRICE } from '../../../apps/web/src/lib/play-content/narration.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
export const OUT = path.join(ROOT, 'apps/web/src/lib/play-content/narration-directions.json')

function loadEnv() {
  const f = path.join(ROOT, 'apps/web/.env.local')
  if (!fs.existsSync(f)) return
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

export function printPlan(directions) {
  const plan = narrationPlan(directions)
  console.log(`생성 계획(실행 안 함) — 모델 ${plan.model} 고정 · $${NARRATION_PRICE.dollarsPerMillionAudioTokens}/1M 오디오 토큰 · ${NARRATION_PRICE.audioTokensPerSecond} 토큰/초`)
  console.log(`  책 ${plan.books} · 문장 ${plan.sentences} · 클립 ${plan.clips.total}(story ${plan.clips.story} + clear ${plan.clips.clear}, 되풀이 다시 씀) · 글자 ${plan.chars} · 예상 ${plan.seconds}초(${plan.minutes}분) · ${plan.audioTokens} 토큰 · $${plan.dollars}`)
  for (const d of directions) {
    const p = narrationPlan([d])
    console.log(`  - ${d.title} [${d.flavor}·${d.narrator}·${d.pace}] 문장 ${p.sentences} · 클립 ${p.clips.total} · 인물 ${d.characters.length} · 되풀이 ${d.refrains.length} · ${p.seconds}초 · $${p.dollars}`)
  }
  return plan
}

async function main() {
  if (process.argv.includes('--dry')) {
    printPlan(JSON.parse(fs.readFileSync(OUT, 'utf8')).directions)
    return
  }
  loadEnv()
  const { createClient } = await import('@supabase/supabase-js')
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const { data: rows, error } = await db.from('play_book_bundles').select('book_id, revision, elements').eq('elements->>release', 'dev').order('revision', { ascending: false })
  if (error) throw new Error(error.message)
  const latest = new Map()
  for (const r of rows) if (!latest.has(r.book_id)) latest.set(r.book_id, r)
  const ids = [...latest.keys()]
  const { data: books, error: e2 } = await db.from('library_books').select('id, title, illustrations').in('id', ids)
  if (e2) throw new Error(e2.message)
  const directions = books
    .map((b) => {
      const pages = (Array.isArray(b.illustrations) ? b.illustrations : []).slice().sort((x, y) => (x.idx ?? 0) - (y.idx ?? 0)).map((i) => String(i.alt ?? '').trim()).filter(Boolean)
      const island = Number(latest.get(b.id).elements?.guide?.island) || null
      return { ...draftDirection({ id: b.id, title: b.title, pages, island }), island, bundle_revision: latest.get(b.id).revision }
    })
    .sort((a, b) => a.title.localeCompare(b.title))
  fs.writeFileSync(OUT, JSON.stringify({ made: '2026-12-16', source: "play_book_bundles elements.release='dev' + library_books.illustrations[].alt", directions }, null, 1) + '\n')
  console.log(`연출표 ${directions.length}권 → ${path.relative(ROOT, OUT)}`)
  printPlan(directions)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(String(e.message ?? e)); process.exit(1) })
