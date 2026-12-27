// scripts/play/guardian/week-export-r32.mts
// 32차 ⑤ (12-27 23:05 조율 5) — 보호자가 보는 「이번 주에 한 것」 한 장 글감의 바탕 자료(읽기만 · DB 쓰기 0).
//   유닛마다: 섬 · 유닛 id · 제목 · 배운 낱말(curriculum-plan newWords + 사이트 워드, 아이 화면 뜻 ko) · 읽은 이야기(그 유닛 맞춤 이야기 제목 · 한국어 제목 · 첫 쪽 글).
//   뜻은 각 섬 조립(build*)의 활동 낱말에서 — 화면이 아이에게 보여 주는 뜻 그대로. 이야기는 library_books own-unitfit*(archived 뺌).
//   출력 --out <json> 은 청크 판정(집에서 해 볼 한 가지 · 에이전트)의 입력이다.
// 실행(통합 apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json <이 파일> --out <json>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { activityWords } from '@/components/kids/contracts'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { buildWordIsland, wordIslandWord } from '@/lib/play-content/word-island.draft'
import { buildSentenceIsland, sentenceIslandWord } from '@/lib/play-content/sentence-island.draft'
import { buildStoryIsland, storyIslandWord } from '@/lib/play-content/story-island.draft'
import { phonicsIslandWord } from '@/lib/play-content/phonics-island'

const args = process.argv.slice(2)
const out = args[args.indexOf('--out') + 1]
if (args.indexOf('--out') < 0 || !out) throw new Error('--out <json>')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// 유닛 id → 그 유닛 활동 낱말의 뜻
const koByUnit = new Map<string, Map<string, string>>()
for (const m of [buildIslandOne(), buildLetterIsland(), buildPhonicsIsland(), buildWordIsland(), buildSentenceIsland(), buildStoryIsland()]) {
  const courses = new Map(m.courses.map((c) => [c.id, c]))
  for (const u of m.units) {
    const map = koByUnit.get(u.id) ?? new Map<string, string>()
    for (const cid of u.courseIds) for (const a of courses.get(cid)?.activities ?? []) for (const w of activityWords(a)) if (w.ko && !map.has(w.word)) map.set(w.word, w.ko)
    koByUnit.set(u.id, map)
  }
}
const allKo = new Map<string, string>()
for (const m of koByUnit.values()) for (const [w, k] of m) if (!allKo.has(w)) allKo.set(w, k)

type Own = { unit?: string; title_ko?: string }
const { data: books, error } = await db.from('library_books').select('id,title,source_id,illustrations,curation_metadata').eq('source', 'manual').like('source_id', 'own-unitfit%').neq('status', 'archived')
if (error) throw new Error(error.message)
const storyByUnit = new Map<string, { book_id: string; title: string; title_ko: string | null; first_page: string; pages: number }>()
for (const b of books ?? []) {
  const own = (b.curation_metadata?.own_story ?? {}) as Own
  const unit = own.unit ?? b.source_id.replace(/^own-unitfit\d?-/, '')
  const ills = ((b.illustrations ?? []) as { idx?: number; alt?: string }[]).slice().sort((x, y) => (x.idx ?? 0) - (y.idx ?? 0))
  if (!storyByUnit.has(unit)) storyByUnit.set(unit, { book_id: b.id, title: b.title, title_ko: own.title_ko ?? null, first_page: (ills[0]?.alt ?? '').trim(), pages: ills.length })
}

const units = CURRICULUM_UNITS.map((u) => {
  const ko = koByUnit.get(u.id) ?? new Map<string, string>()
  const table = ({ 3: phonicsIslandWord, 4: wordIslandWord, 5: sentenceIslandWord, 6: storyIslandWord } as Record<number, (w: string) => { ko: string }>)[u.island]
  const fromTable = (w: string) => { try { return table?.(w).ko ?? null } catch { return null } }
  const word = (w: string) => ({ word: w, ko: ko.get(w) ?? fromTable(w) ?? allKo.get(w) ?? null })
  return {
    island: u.island, island_id: u.islandId, unit_id: u.id, unit_no_in_level: u.unitInLevel, level: u.levelOrder, kind: u.kind, title: u.title, focus: u.focus,
    words: u.newWords.map(word), sight_words: (u.sightWords ?? []).map(word), practice_words: u.kind === 'review' ? (u.practiceWords ?? []).slice(0, 8) : [],
    reader: u.reader, story: storyByUnit.get(u.id) ?? null,
  }
})
const missingKo = units.flatMap((u) => [...u.words, ...u.sight_words].filter((w) => !w.ko).map((w) => `${u.unit_id}:${w.word}`))
fs.writeFileSync(out, JSON.stringify({ made: '2026-12-27 32차', units }, null, 1) + '\n')
console.log(JSON.stringify({ units: units.length, byIsland: Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [i, units.filter((u) => u.island === i).length])), withStory: units.filter((u) => u.story).length, missingKo: missingKo.length, missingKoSample: missingKo.slice(0, 12) }))
