// scripts/play/sound/cast/cast-judge.mjs
// 37차 20:00 ⑤ 다른 모델 한 번 — 듣는 모델(gpt-audio-1.5)에게 배역마다 선생님 한 줄 + 그 이야기꾼 두 줄을 들려주고
//   ① 아이에게 친근한가 ② 지루하지 않은가 ③ 선생님과 이야기꾼이 뚜렷이 갈리는가 를 1~5 와 한 줄로 받는다. 읽기만(Storage 쓰기 없음).
// 실행(apps/web): node --env-file=<env> --tls-max-v1.2 ../../scripts/play/sound/cast/cast-judge.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const HERE = path.dirname(fileURLToPath(import.meta.url))
const j = JSON.parse(fs.readFileSync(path.join(HERE, 'samples.json'), 'utf8'))
const b64 = async (u) => Buffer.from(await (await fetch(u)).arrayBuffer()).toString('base64')
const teacher = j.lines.find((l) => l.role === 'teacher' && l.text.includes('butterflies'))
const out = []
for (const role of Object.keys(j.roles).filter((r) => r !== 'teacher')) {
  const ns = j.lines.filter((l) => l.role === role && l.ok).slice(0, 2)
  const content = [
    { type: 'text', text: 'These clips are for an English-learning app for Korean children aged 5-9. Clip 1 is the TEACHER voice. Clips 2 and 3 are a STORY NARRATOR voice. Listen and rate 1-5: friendly (warm and friendly for a young child), lively (not boring or flat, but not exaggerated), distinct (the narrator is clearly a different voice from the teacher). Reply only JSON: {"friendly":n,"lively":n,"distinct":n,"note":"one short sentence"}' },
    { type: 'input_audio', input_audio: { data: await b64(teacher.url), format: 'wav' } },
    ...(await Promise.all(ns.map(async (n) => ({ type: 'input_audio', input_audio: { data: await b64(n.url), format: 'wav' } })))),
  ]
  const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'gpt-audio-1.5', modalities: ['text'], messages: [{ role: 'user', content }] }) })
  const body = await r.json()
  if (!r.ok) throw new Error(`판정 ${r.status} ${body.error?.code ?? ''}`)
  const txt = body.choices[0].message.content
  let v = null
  try { v = JSON.parse(txt.replace(/```json|```/g, '').trim()) } catch { v = { raw: txt } }
  out.push({ role, voice: j.roles[role].voice, ...v })
  console.log(role, j.roles[role].voice, JSON.stringify(v))
}
fs.writeFileSync(path.join(HERE, 'judge.json'), JSON.stringify({ made: '2026-12-28 37차 20:00 ⑤ 다른 모델 한 번', model: 'gpt-audio-1.5', teacher: teacher.voice, rows: out }, null, 1) + '\n')
