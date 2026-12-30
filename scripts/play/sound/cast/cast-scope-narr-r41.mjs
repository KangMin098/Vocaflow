// scripts/play/sound/cast/cast-scope-narr-r41.mjs
// 41차 ② 목소리를 정한 뒤 기다리던 낭독 — 섬 4~5 이야기꾼(tier2 · ash)과 열린 바다 272권(sea_* 여섯 목소리)의 scope.
//   섬 4~5 = r37 지도 n4 · n5 의 줄(키 narr/<책>/<문장>-clear · app_paths 그대로).
//   열린 바다 = r33 책장(shelf-menu.json books) · 꾸러미 narration_v2.sentences 가 있으면 그 글, 없으면 page_words 쪽 글을 문장으로 가른다.
//     키 narr/<책>/pNNsK-clear · app_paths /kids/media/narr/<책>/pNNsK-clear.wav(앞 판과 같은 꼴).
//     목소리 = PLAY_VOICE_CAST.md §3 열린 바다 배정 규칙(옛이야기·긴 단계 4 → cedar · 앎 → shimmer · 잠·밤·달·꿈·조용 → sage · 여행·탈것·모험 → echo · 웃김·놀이·동물 장난 → verse · 나머지 → alloy).
//     같은 지은이 · 묶음 규칙(1)은 책장에 지은이 칸이 없어 이번에는 쓰지 못했다(책마다 따로).
//   보고서(review-av/REPORT.md)의 잡음 두 문장(verse · cedar)은 같은 목소리로 다시 만드는 줄로 넣는다(group remake).
// DB 읽기만. 실행(작업 폴더 뿌리): node --env-file=<env> --tls-max-v1.2 scripts/play/sound/cast/cast-scope-narr-r41.mjs <out.json>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { ROLES } from './cast.mjs'
const require = createRequire(path.resolve('apps/web/package.json'))
const { createClient } = require('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const [out] = process.argv.slice(2)
const S = 'scripts/play/sound/'
const rows = []
for (const [g, isl] of [['n4', 4], ['n5', 5]]) for (const e of JSON.parse(fs.readFileSync(`${S}r37/map/map-${g}.json`, 'utf8')).entries) rows.push({ key: e.key, app_paths: e.app_paths, text: e.text, kind: 'narration', role: 'tier2', island: isl, book: e.key.split('/')[1], group: g })

const shelf = JSON.parse(fs.readFileSync('scripts/play/open-books/reviews/r33/shelf-menu.json', 'utf8')).books
const splitS = (t) => (t.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+["”’']*|[^.!?]+$/g) ?? [t]).map((s) => s.trim()).filter((s) => /[A-Za-z]/.test(s))
const voiceOf = (b, text, pages) => {
  const all = [b.theme, ...(b.themes ?? [])]
  if (all.includes('folk_tale') || (b.stage === 4 && pages > 16)) return ['sea_tale', 'rule 2 옛이야기 · 긴 단계 4']
  if (all[0] === 'stem') return ['sea_fact', 'rule 3 앎']
  if (/\b(sleep|sleepy|night|moon|dream|quiet|bedtime|goodnight)\b/i.test(text)) return ['sea_calm', 'rule 4 잠 · 밤 · 달 · 꿈 · 조용']
  if (all.includes('vehicles') || /\b(trip|journey|adventure|explore|travel)\b/i.test(text)) return ['sea_quest', 'rule 5 여행 · 탈것 · 모험']
  if (['animals', 'school_play'].includes(all[0]) || /\b(funny|silly|laugh|joke)\b/i.test(text)) return ['sea_play', 'rule 6 웃김 · 놀이 · 동물 장난']
  return ['sea_life', 'rule 7 집 · 학교 · 가족 · 하루']
}
const books = []
for (let i = 0; i < shelf.length; i += 40) {
  const ids = shelf.slice(i, i + 40).map((b) => b.bookId)
  const { data, error } = await db.from('play_book_bundles').select('book_id, revision, edition_id, elements').in('book_id', ids).is('edition_id', null)
  if (error) throw error
  const last = new Map()
  for (const r of data) if (!last.has(r.book_id) || last.get(r.book_id).revision < r.revision) last.set(r.book_id, r)
  for (const b of shelf.slice(i, i + 40)) {
    const r = last.get(b.bookId)
    if (!r) { books.push({ book: b.bookId, title: b.title, skipped: 'no bundle' }); continue }
    const e = r.elements
    let sents = e.narration_v2?.sentences?.map((s, k) => ({ page: s.page, text: s.say_text ?? s.text, k })) ?? []
    if (!sents.length) sents = (e.page_words ?? []).flatMap((p, pi) => splitS(p.text ?? '').map((text, k) => ({ page: p.page ?? pi + 1, text, k })))
    const pages = new Set(sents.map((s) => s.page)).size
    const [role, why] = voiceOf(b, sents.map((s) => s.text).join(' '), pages)
    const per = {}
    for (const s of sents) {
      per[s.page] = (per[s.page] ?? 0) + 1
      const id = `p${String(s.page).padStart(2, '0')}s${per[s.page]}`
      rows.push({ key: `narr/${b.bookId}/${id}-clear`, app_paths: [`/kids/media/narr/${b.bookId}/${id}-clear.wav`], text: s.text, kind: 'narration', role, voice: ROLES[role].voice, island: null, book: b.bookId, group: 'sea' })
    }
    books.push({ book: b.bookId, title: b.title, stage: b.stage, theme: b.theme, role, voice: ROLES[role].voice, why, sentences: sents.length })
  }
}
// 잡음 두 문장 다시 만들기(보고서 목록) — 같은 글 · 같은 목소리 · 이번 말투로 새 클립
for (const [voice, role, text] of [['verse', 'sea_play', 'Six cats waiting for the dog.'], ['cedar', 'sea_tale', 'A white cat and a grey cat are sleeping.']]) rows.push({ key: `remake/${voice}/${text.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '')}`, text, kind: 'narration', role, voice, island: null, group: 'remake', note: 'REPORT.md 잡음 목록 — 다시 만듦' })
const by = {}
for (const r of rows) by[`${r.group}:${r.voice ?? r.role}`] = (by[`${r.group}:${r.voice ?? r.role}`] ?? 0) + 1
fs.writeFileSync(out, JSON.stringify({ made: '2026-12-29 41차 ②', by, books, rows }, null, 1) + '\n')
console.log(JSON.stringify({ rows: rows.length, by, books: books.length, skipped: books.filter((b) => b.skipped).length, byVoice: Object.fromEntries(Object.keys(ROLES).filter((k) => k.startsWith('sea')).map((k) => [ROLES[k].voice, books.filter((b) => b.role === k).length])) }))
