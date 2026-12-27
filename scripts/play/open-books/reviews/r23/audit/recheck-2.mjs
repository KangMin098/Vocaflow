// 23차: 전수 듣기에서 걸린 두 클립만 하나씩 다시 듣기(읽기 전용 · 기록만)
import { createRequire } from 'node:module'
const { createClient } = createRequire('D:/workspace/Vocaflow-main-serving/apps/web/package.json')('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const want = [['7a0ae43b-eea8-471b-9d6c-2a647f7aadaa', 'p05s1', 'clear'], ['97ed006c-bc06-4f10-bb5a-eb5a2c562be4', 'p03s4', 'story']]
for (const [b, id, set] of want) {
  const { data } = await db.from('play_book_bundles').select('id,elements->narration_v2').eq('id', b)
  const s = data[0].narration_v2.sentences.find((x) => x.id === id)
  const buf = Buffer.from(await (await fetch(s[set].url)).arrayBuffer())
  for (const m of ['gemini-3.5-flash', 'gemini-pro-latest']) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'audio/wav', data: buf.toString('base64') } }, { text: 'Transcribe all speech in this English audio clip verbatim. Output only the transcript.' }] }], generationConfig: { temperature: 0 } }) })
    const j = await r.json().catch(() => ({}))
    console.log(b, id, set, `「${s.text}」`, 'bytes', buf.length, 'secs', s[set].seconds, '|', m, r.status, j.modelVersion ?? '', '→', JSON.stringify((j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text).join('').trim()))
  }
}
