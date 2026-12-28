// Gemini judgment of the 50 isl3_course words without a Gemini result (r23). Key only in header.
import fs from 'node:fs'
const SP = 'C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad'
const R21 = 'D:/workspace/Vocaflow-play-method-admin/scripts/play/open-books/reviews/r21/isl3dict'
const OUT = 'D:/workspace/Vocaflow-play-method-admin/scripts/play/open-books/reviews/r23/isl3dict'
const MODEL = 'gemini-3.5-flash'
const key = process.env.GEMINI_API_KEY
if (!key) { console.error('no GEMINI_API_KEY'); process.exit(2) }
const rubric = fs.readFileSync(`${R21}/RUBRIC.md`, 'utf8')
const words = JSON.parse(fs.readFileSync(`${SP}/miss50.json`, 'utf8'))
const dict = JSON.parse(fs.readFileSync(`${SP}/dictmk.json`, 'utf8'))
const items = words.map(w => ({ word: w.word, set: 'isl3_course', app_meaning_ko: w.app_meaning_ko, dict_meaning_ko: dict[w.word] }))
const chunks = [items.slice(0, 25), items.slice(25)]
const sleep = ms => new Promise(r => setTimeout(r, ms))

function prompt(chunk) {
  return `너는 한국 초등학생용 영어 학습 앱(Play)의 낱말 관문 판정자다. 아래 판정표(RUBRIC)만 기준으로, 각 낱말을 따로 판정하라. 다른 판정자의 결과는 주어지지 않는다.

=== RUBRIC ===
${rubric}
=== END RUBRIC ===

각 낱말마다 kid_safe(yes/no/unsure), level0_ok(yes/no/unsure), reason(한국어 한 문장, 그 낱말에 맞는 까닭)을 적어라.
app_meaning_ko 는 앱 화면에 나오는 뜻이고, dict_meaning_ko 는 사전의 뜻 목록이다. 앱 뜻이 있으면 그 뜻을 기준으로 판정하라.
출력은 JSON 배열만: [{"word":"...","kid_safe":"yes","level0_ok":"yes","reason":"..."}] — 입력 순서·낱말 철자를 그대로, 모든 낱말을 빠짐없이.

입력(${chunk.length}개):
${JSON.stringify(chunk, null, 1)}`
}

async function call(chunk, idx) {
  for (let t = 1; t <= 6; t++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt(chunk) }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }),
    })
    if (res.status === 429 || res.status >= 500) {
      console.log(`chunk ${idx} try ${t} status ${res.status} -> wait ${30 * t}s`)
      if (t === 6) return { blocked: res.status }
      await sleep(30000 * t); continue
    }
    const j = await res.json()
    if (!res.ok) { console.log(`chunk ${idx} status ${res.status} ${JSON.stringify(j.error?.message ?? '').slice(0, 200)}`); return { blocked: res.status } }
    const text = j.candidates?.[0]?.content?.parts?.map(p => p.text ?? '').join('') ?? ''
    let arr; try { arr = JSON.parse(text) } catch { console.log(`chunk ${idx} parse fail`); if (t === 6) return { blocked: 'parse' }; continue }
    return { modelVersion: j.modelVersion, arr }
  }
}

const results = [], calls = [], remaining = []
for (let i = 0; i < chunks.length; i++) {
  const r = await call(chunks[i], i + 1)
  if (r.blocked) { calls.push({ chunk: i + 1, blocked: r.blocked }); remaining.push(...chunks[i].map(x => x.word)); continue }
  calls.push({ chunk: i + 1, requested_model: MODEL, modelVersion: r.modelVersion, n: r.arr.length })
  console.log(`chunk ${i + 1} ok modelVersion=${r.modelVersion} n=${r.arr.length}`)
  const want = new Set(chunks[i].map(x => x.word))
  for (const x of r.arr) if (want.has(x.word)) { results.push({ word: x.word, kid_safe: x.kid_safe, level0_ok: x.level0_ok, reason: x.reason }); want.delete(x.word) }
  remaining.push(...want)
}
const mv = [...new Set(calls.filter(c => c.modelVersion).map(c => c.modelVersion))]
fs.writeFileSync(`${OUT}/gemini-50.json`, JSON.stringify({ kind: 'ai_review', judge: 'gemini', model: MODEL, modelVersions: mv, calls, date: '2026-12-25', rubric: '../../r21/isl3dict/RUBRIC.md', independent_of: 'claude (claude.json not in prompt)', prompt_note: 'r21 chunk files lost; prompt rebuilt from RUBRIC.md + gemini.json output shape; input = word · app_meaning_ko (phonics-island.ts TABLE) · dict_meaning_ko (shared_dictionary)', remaining, results }, null, 1) + '\n')
console.log('results', results.length, 'remaining', remaining.length, JSON.stringify(remaining))
