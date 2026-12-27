// scripts/play/words/word-sheet-export-r33.mts
// 33차 ⑤ (12-28 04:10 조율 5) — 운영 전 사람 확인을 줄일 준비: M7 #9 의 「kid_safe · V0 판정 509 낱말 + 사전 새 행 20」과
//   낱말 표 뜻 다시 보기의 「사람 확인 17」을 한 장으로 훑게 할 바탕 자료(읽기만 · DB 쓰기 0).
//   낱말 목록: 섬 3 = play-island3-words/up.sql 의 배열 113 · 섬 4~6 = shared_dictionary.field_provenance.play_island{4,5,6} 이 있는 행(판정 kid_safe NULL→true + 새 행).
//   낱말마다: 섬 · 화면 뜻(아이 화면 낱말 표 ko) · 사전 뜻(meaning_ko) · 품사 · 새 행 여부 · core 층 · 그림(낱장 pics/<낱말>.webp 또는 묶음 시트 칸) · 자동 표시.
//   자동 표시(의심 까닭 후보): 사람 확인 17 · 뜻 여럿(사전 뜻에 , ; /) · 화면 뜻 ≠ 사전 첫 뜻 · 그림 없음 · 새 행(source manual) · 어른 말·무서운 말 낱말 목록에 걸림.
// 실행(통합 워크트리 apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json <이 파일> --out <json>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { activityWords } from '@/components/kids/contracts'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { buildWordIsland } from '@/lib/play-content/word-island.draft'
import { buildSentenceIsland } from '@/lib/play-content/sentence-island.draft'
import { buildStoryIsland } from '@/lib/play-content/story-island.draft'

const args = process.argv.slice(2)
const out = args[args.indexOf('--out') + 1]
if (args.indexOf('--out') < 0 || !out) throw new Error('--out <json>')
const ADMIN = path.resolve('../../../Vocaflow-play-method-admin')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// 화면 뜻 · 그림 — 섬 3~6 조립 결과의 활동 낱말
const MEDIA: Record<number, string> = { 3: 'phonics-island', 4: 'word-island', 5: 'sentence-island', 6: 'story-island' }
const screen = new Map<string, { island: number; ko: string; picture: unknown }>()
for (const [island, m] of [[3, buildPhonicsIsland()], [4, buildWordIsland()], [5, buildSentenceIsland()], [6, buildStoryIsland()]] as const) {
  for (const c of m.courses) for (const a of c.activities) for (const w of activityWords(a)) {
    const k = `${island}|${w.word}`
    if (!screen.has(k) && w.ko) screen.set(k, { island, ko: w.ko, picture: (w as { picture?: unknown }).picture ?? null })
  }
}

// 낱말 목록
// 각 섬 SQL 의 낱말 배열(w text[]) — 섬 3 은 113 모두 · 섬 4~6 은 그 가운데 field_provenance.play_island<n> 이 남은 행(판정 NULL→true · 새 행)만.
const sqlWords = (n: number) => {
  const m = /text\[\] := ARRAY\[([^\]]*)\]/.exec(fs.readFileSync(`../../scripts/db/play-island${n}-words/up.sql`, 'utf8'))
  if (!m) throw new Error(`섬 ${n} 배열을 못 찾음`)
  return [...m[1].matchAll(/'((?:[^']|'')*)'/g)].map((x) => x[1].replace(/''/g, "'"))
}
type Dict = { word: string; pos: string | null; meaning_ko: string | null; source: string | null; kid_safe: boolean | null; field_provenance: Record<string, { new_row?: boolean }> | null }
const entries: { island: number; d: Dict | null; word: string }[] = []
for (const n of [3, 4, 5, 6]) {
  const words = sqlWords(n)
  const got: Dict[] = []
  for (let i = 0; i < words.length; i += 100) {
    const { data, error } = await db.from('shared_dictionary').select('word,pos,meaning_ko,source,kid_safe,field_provenance').in('word', words.slice(i, i + 100))
    if (error) throw new Error(error.message)
    got.push(...data)
  }
  for (const w of words) {
    const d = got.find((x) => x.word === w) ?? null
    if (n === 3 || d?.field_provenance?.[`play_island${n}`]) entries.push({ island: n, word: w, d })
  }
}
const { data: core, error: e4 } = await db.from('dictionary_kid_core').select('word,kid_v_level').in('word', [...new Set(entries.map((e) => e.word))])
if (e4) throw new Error(e4.message)
const coreOf = new Map((core as { word: string; kid_v_level: number }[]).map((c) => [c.word, c.kid_v_level]))

const poly = JSON.parse(fs.readFileSync(path.join(ADMIN, 'scripts/play/open-books/reviews/r31/polysemy-review.json'), 'utf8')).items as { island: number; word: string; ko: string; tag: string; verdict: string; why: string; fix_ko: string | null }[]
const flag17 = poly.filter((x) => x.verdict === 'flag')
// 어른 말 · 무서운 말 · 몸·약·돈 같은 운영 전 사람이 한 번 볼 낱말(넓게 잡는다 — 걸려도 「틀림」 이 아니라 「먼저 보라」).
const WATCH = /^(kill|die|dead|death|blood|gun|knife|fight|war|beer|wine|drunk|kiss|marry|wedding|wife|husband|sexy|devil|ghost|monster|witch|hell|hate|stupid|ugly|fat|poor|rich|cash|money|pay|price|cheap|bet|smoke|drug|pill|medicine|sick|hospital|hurt|pain|cry|scared|afraid|danger|fire|burn|steal|thief|police|jail|bomb|shoot|hunt|whip|mummy|lie|court)$/i

const rows = entries.map((e) => {
  const s = screen.get(`${e.island}|${e.word}`) ?? null
  const dictKo = e.d?.meaning_ko ?? null
  const first = dictKo ? dictKo.split(/[,;/·]/)[0].trim() : null
  const pic = fs.existsSync(`public/kids/media/${MEDIA[e.island]}/pics/${e.word}.webp`) ? { file: `apps/web/public/kids/media/${MEDIA[e.island]}/pics/${e.word}.webp` } : s?.picture ? { sheet: s.picture } : null
  const auto: string[] = []
  const f17 = flag17.find((x) => x.word === e.word && x.island === e.island)
  if (f17) auto.push(`사람 확인 17: ${f17.why}`)
  if (e.d && /[,;/]/.test(dictKo ?? '')) auto.push('사전 뜻 여럿')
  if (s && first && s.ko.replace(/_/g, ' ') !== first) auto.push(`화면 뜻 「${s.ko}」 ≠ 사전 첫 뜻 「${first}」`)
  if (!pic) auto.push('그림 없음')
  if (!e.d || e.d.field_provenance?.[`play_island${e.island}`]?.new_row || e.d.source === 'manual') auto.push('사전 새 행(manual)')
  if (WATCH.test(e.word)) auto.push('어른 말·무서운 말 목록')
  if (!s) auto.push('화면 낱말 표에 없음')
  return { island: e.island, word: e.word, screen_ko: s?.ko ?? null, dict_ko: dictKo, pos: e.d?.pos ?? null, kid_safe: e.d?.kid_safe ?? null, core_level: coreOf.get(e.word) ?? null, picture: pic, flag17: !!f17, auto }
})
// 사람 확인 17 가운데 이 목록 밖(섬 3~6 표의 다른 낱말)도 한 장에 넣는다.
for (const f of flag17) if (!rows.some((r) => r.word === f.word && r.island === f.island)) {
  const s = screen.get(`${f.island}|${f.word}`) ?? null
  const pic = fs.existsSync(`public/kids/media/${MEDIA[f.island]}/pics/${f.word}.webp`) ? { file: `apps/web/public/kids/media/${MEDIA[f.island]}/pics/${f.word}.webp` } : s?.picture ? { sheet: s.picture } : null
  rows.push({ island: f.island, word: f.word, screen_ko: s?.ko ?? f.ko, dict_ko: null, pos: f.tag, kid_safe: null, core_level: null, picture: pic, flag17: true, auto: [`사람 확인 17: ${f.why}`, ...(pic ? [] : ['그림 없음'])] })
}
const summary = { rows: rows.length, byIsland: Object.fromEntries([3, 4, 5, 6].map((n) => [n, rows.filter((r) => r.island === n).length])), flag17: rows.filter((r) => r.flag17).length, new_rows: rows.filter((r) => r.auto.includes('사전 새 행(manual)')).length, no_picture: rows.filter((r) => !r.picture).length, watch: rows.filter((r) => r.auto.includes('어른 말·무서운 말 목록')).length }
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, JSON.stringify({ made: '2026-12-28 33차', summary, rows }, null, 1) + '\n')
console.log(JSON.stringify(summary))
