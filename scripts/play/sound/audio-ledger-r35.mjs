// scripts/play/sound/audio-ledger-r35.mjs
// 35차 ② (12-28 07:55 조율 2) — 이미 만든 음원 장부: Gemini(대기열 장부) + SAPI(설치 음성 Zira·Heami) + 이야기 영상.
//   다른 길(다른 TTS · 사람 녹음)로 바꿀 때 그대로 다시 만들 수 있게 줄마다 글 · 말투 · 목소리 · 경로를 둔다.
//   읽기만: main 대기열 ledger.json · queue.json · scripts/kids/*/media.json · public/kids/media 디스크. 쓰기 = 출력 두 파일뿐(DB·대기열·voice-g1.json 0).
// 실행: node audio-ledger-r35.mjs <rows.json> <summary.json>
import fs from 'node:fs'
import path from 'node:path'

const MAIN = 'D:/workspace/projects/vocaflow/main'
const INTEG = 'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration'
const [rowsFile, sumFile] = process.argv.slice(2)
if (!sumFile) throw new Error('사용: audio-ledger-r35.mjs <rows.json> <summary.json>')
const L = JSON.parse(fs.readFileSync(`${MAIN}/scripts/kids/voice/queue/ledger.json`, 'utf8'))
const Q = JSON.parse(fs.readFileSync(`${MAIN}/scripts/kids/voice/queue/queue.json`, 'utf8'))
const OWN = JSON.parse(fs.readFileSync(new URL('../open-books/reviews/board-44-books-db.json', import.meta.url), 'utf8')).rows

// 대기열 조각: id → 글·말
const seg = new Map()
for (const it of Q.items) for (const s of it.segments ?? []) if (!seg.has(s.id)) seg.set(s.id, { text: s.text, lang: s.lang, kind: s.kind ?? it.kind, title: s.title ?? it.title, say_as: s.say_as ?? [] })

// 말투 표: 글 → 짧은 열쇠
const styles = new Map()
const styleKey = (s) => { if (!styles.has(s)) styles.set(s, `S${String(styles.size + 1).padStart(2, '0')}`); return styles.get(s) }

const ownIds = new Set(OWN.map((r) => r.book_id))
const kindOf = (id, k) => {
  if (id.startsWith('narr/')) return 'narration'
  if (id.startsWith('word/') || /-words-/.test(id) || k === 'word') return 'word'
  if (id.startsWith('guide/') || k === 'guide_line') return 'guide'
  if (id.startsWith('book-questions/')) return 'question'
  return 'sentence'
}
const rows = []
const seenOut = new Set()
const addGemini = (c, status) => {
  const sg = seg.get(c.id)
  const kind = kindOf(c.id, sg?.kind)
  rows.push({ engine: 'gemini', status, kind, video_narration: kind === 'narration' && ownIds.has(c.book_id) ? true : undefined,
    id: c.id, text: sg?.text ?? null, lang: sg?.lang ?? 'en', say_as: sg?.say_as?.length ? sg.say_as : undefined,
    voice: c.voice, style: styleKey(c.style), model: c.model, out: c.out, seconds: c.seconds, sha256: c.sha256, made: c.made, book_id: c.book_id, set: c.set })
  seenOut.add(c.out)
}
for (const c of Object.values(L.clips)) addGemini(c, 'live')
for (const k of ['aside_batch', 'aside_meaning']) for (const c of Object.values(L[k] ?? {})) if (!seenOut.has(c.out)) addGemini(c, k)

// SAPI: media.json 의 clips(id · lang · text) + 목소리 표
const pub = `${MAIN}/apps/web/public`
const walk = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : []
const audio = walk(`${pub}/kids/media`).filter((f) => /\.(wav|mp3|m4a|ogg)$/i.test(f)).map((f) => '/' + path.relative(pub, f).split(path.sep).join('/'))
const sapiText = new Map()
for (const m of ['curriculum', 'expansion', 'letter-island', 'letters', 'sun-moon']) {
  const f = `${MAIN}/scripts/kids/${m}/media.json`
  if (!fs.existsSync(f)) continue
  const j = JSON.parse(fs.readFileSync(f, 'utf8'))
  for (const c of j.clips ?? []) {
    const v = { text: c.text ?? c.transcript ?? null, lang: c.lang ?? 'en', voice: j.voices?.[c.lang] ?? j.voices?.en ?? null, rate: j.rate ?? null, manifest: `scripts/kids/${m}/media.json` }
    sapiText.set(`${m}/${c.id}`, v)
    if (c.path) sapiText.set(c.path, v)
  }
}
// 노래(chants) 글 = play-content/chant-lines.json(설치 음성 한 번 읽기)
const CH = JSON.parse(fs.readFileSync(`${MAIN}/apps/web/src/lib/play-content/chant-lines.json`, 'utf8'))
for (const [p, x] of Object.entries(CH.lines ?? {})) sapiText.set(p, { text: x.text, lang: 'en', voice: CH.voice, manifest: 'apps/web/src/lib/play-content/chant-lines.json' })
// 쪽 이음(page-NN) = 문장 clip 을 assemble.mjs 로 이은 것 — 다시 만들 대상 아님
// voice-g1.json(읽기만 · 고치지 않음) — swap = SAPI 경로 → 같은 글의 Gemini 파일(앱이 바꿔 낀다)
const G1 = JSON.parse(fs.readFileSync(`${MAIN}/apps/web/src/lib/play-content/voice-g1.json`, 'utf8'))
const swapTo = new Map(Object.entries(G1.swap ?? {}))
const swapFrom = new Map([...swapTo].map(([a, b]) => [b, a]))
const pageOuts = new Set([...Object.values(L.pages ?? {}), ...Object.values(L.aside_pages ?? {})].map((p) => p.out))
for (const out of audio) {
  if (seenOut.has(out)) continue
  const parts = out.split('/') // '', kids, media, <folder>, ...
  const folder = parts[3]
  const base = path.basename(out).replace(/\.\w+$/, '')
  const from = swapFrom.get(out)
  if (from) {
    const ft = sapiText.get(from) ?? sapiText.get(`${from.split('/')[3]}/${path.basename(from).replace(/\.\w+$/, '')}`)
    rows.push({ engine: 'gemini', status: 'voice_g1_swap', kind: /guide-/.test(base) ? 'guide' : ft?.text && !/\s/.test(ft.text.trim()) ? 'word' : 'sentence', id: out, text: ft?.text ?? null, lang: ft?.lang ?? null, voice: null, model: G1.model, out, replaces: from, source: 'apps/web/src/lib/play-content/voice-g1.json swap(읽기만)' })
    continue
  }
  const t = sapiText.get(out) ?? sapiText.get(`${folder}/${base}`)
  const isG1 = folder === 'voice-g1' || folder === 'narr' || folder === 'phonics-island'
  if (pageOuts.has(out)) { rows.push({ engine: 'gemini_assembled_page', status: 'on_disk', kind: 'narration_page', id: out, out }); continue }
  rows.push({ engine: isG1 ? 'gemini_unledgered' : 'sapi', status: 'on_disk', kind: /guide-/.test(base) ? 'guide' : folder === 'chants' ? 'chant' : folder === 'books' ? 'narration' : t && t.text && !/\s/.test(t.text.trim()) ? 'word' : 'sentence',
    id: `${folder}/${base}`, replaced_by: swapTo.get(out), text: t?.text ?? null, lang: t?.lang ?? null, voice: t?.voice ?? (isG1 ? null : 'Microsoft Zira Desktop 또는 Heami(만든 스크립트로 확인)'), rate: t?.rate ?? undefined, manifest: t?.manifest, out })
}

// 이야기 영상(낭독 = 이미 있던 Gemini 낭독을 얹음 · 새 소리 0 — PLAY_STORY_ANIM_PILOT.md)
const animDir = `${INTEG}/art-src/game/story-anim`
const videos = fs.existsSync(animDir) ? fs.readdirSync(animDir).filter((f) => f.endsWith('.mp4') && !/review/.test(f)) : []

const count = (arr, f) => arr.reduce((m, x) => { const k = f(x); m[k] = (m[k] ?? 0) + 1; return m }, {})
const secs = (arr) => Math.round(arr.reduce((a, x) => a + (x.seconds ?? 0), 0))
const gem = rows.filter((r) => r.engine === 'gemini')
const summary = {
  made: '2026-12-28 35차(07:55 조율 2) · 콘텐츠 세션 · 읽기만',
  sources: ['main scripts/kids/voice/queue/ledger.json(clips · aside_batch · aside_meaning)', 'main scripts/kids/voice/queue/queue.json(조각 글)', 'main scripts/kids/*/media.json(SAPI 글·목소리)', 'main apps/web/public/kids/media(디스크)', 'integration art-src/game/story-anim(영상)'],
  gemini: {
    live: { clips: gem.filter((r) => r.status === 'live').length, seconds: secs(gem.filter((r) => r.status === 'live')), by_kind: count(gem.filter((r) => r.status === 'live'), (r) => r.kind) },
    voice_g1_swap: { files: gem.filter((r) => r.status === 'voice_g1_swap').length, missing_text: gem.filter((r) => r.status === 'voice_g1_swap' && !r.text).length, by_kind: count(gem.filter((r) => r.status === 'voice_g1_swap'), (r) => r.kind), note: '장부 clips 밖의 첫 Gemini 판(voice-g1) — SAPI 경로를 앱에서 바꿔 끼움 · 글은 바뀌는 SAPI 원본의 글' },
    aside: { clips: gem.filter((r) => !['live', 'voice_g1_swap'].includes(r.status)).length, seconds: secs(gem.filter((r) => !['live', 'voice_g1_swap'].includes(r.status))), note: '만들었으나 판정 전·뜻 문제로 비켜 둔 것(ledger aside_*) — 같은 글로 다시 만들 때 함께 센다' },
    video_narration_clips: gem.filter((r) => r.video_narration).length,
    by_voice: count(gem, (r) => r.voice), model: [...new Set(gem.map((r) => r.model))],
    missing_text: gem.filter((r) => !r.text).length,
    assembled_pages: Object.keys(L.pages ?? {}).length,
  },
  voice_g1_word_775: '35차 조율의 「SAPI 낱말 소리 775」는 voice-g1/word 775 파일이다 — 이 파일들은 Gemini 장부 clips 의 sha256 와 775/775 같다(목소리 Sulafat). SAPI 가 아니라 Gemini 로 셈한다.',
  sapi: { files: rows.filter((r) => r.engine === 'sapi').length, replaced_by_gemini_in_app: rows.filter((r) => r.engine === 'sapi' && r.replaced_by).length, by_folder: count(rows.filter((r) => r.engine === 'sapi'), (r) => r.out.split('/')[3]), by_kind: count(rows.filter((r) => r.engine === 'sapi'), (r) => r.kind), missing_text: rows.filter((r) => r.engine === 'sapi' && !r.text).length, rights: '모름(PLAY_RIGHTS_CHECK_R34.json sapi)' },
  gemini_assembled_pages: { files: rows.filter((r) => r.engine === 'gemini_assembled_page').length, note: '문장 clip 을 이은 쪽 소리(ledger pages · aside_pages) — 문장을 다시 만들면 assemble.mjs 로 다시 잇는다' },
  gemini_unledgered: { files: rows.filter((r) => r.engine === 'gemini_unledgered').length, by_folder: count(rows.filter((r) => r.engine === 'gemini_unledgered'), (r) => r.out.split('/')[3]), note: 'narr·voice-g1·phonics-island 폴더에 있으나 장부 clips·pages 에 없는 파일(장부 밖 · 출처 확인 필요) — 글이 없으면 다시 만들 수 없다' },
  videos: { files: videos, narration: '이미 있던 Gemini 낭독(Sulafat clear)을 얹음 · 새 소리 0 · 15권(board-44)의 낭독 줄은 rows 의 video_narration=true', books_15: OWN.map((r) => ({ book_id: r.book_id, title: r.title })) },
  styles: Object.fromEntries([...styles].map(([s, k]) => [k, s])),
  remake: '다른 길로 다시 만들 때: rows 에서 engine=gemini · status=live(필요하면 aside 포함)의 text · lang · say_as · style(위 styles) · out 그대로. 문장 쪽 이음(pages)은 assemble.mjs 가 clips 로 다시 만든다. SAPI 는 manifest 의 text 그대로.',
}
fs.writeFileSync(rowsFile, JSON.stringify({ made: summary.made, styles: summary.styles, rows }, null, 0).replace(/\},\{/g, '},\n{') + '\n')
fs.writeFileSync(sumFile, JSON.stringify(summary, null, 1) + '\n')
console.log(JSON.stringify({ gemini: summary.gemini, sapi: summary.sapi, unledgered: summary.gemini_unledgered.files, videos: videos.length }, null, 1))
