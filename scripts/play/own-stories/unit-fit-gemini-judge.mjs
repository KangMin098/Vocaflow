// scripts/play/own-stories/unit-fit-gemini-judge.mjs
// 29차(2026-12-27 빠른 길) — 유닛 맞춤 이야기 「다른 모델 한 번」 판정. 글쓴이(Claude)와 다른 계열(Gemini)이 쪽 그림 PNG 를 직접 보고
// _UNIT_FIT_ISL3_REVIEW_PROMPT 의 넷(picture_match · language_ok · kid_ok · question_ok)을 판정한다. 편마다 한 번 호출(그림 inline).
// 응답 모델 이름(modelVersion)을 그대로 기록한다 — 요청 모델과 다르면 둘 다 적는다. 낱말 범위·처음 코스는 검사기 몫이라 보지 않는다.
//   node unit-fit-gemini-judge.mjs <stories.json> <packet.json> <out.json> [--model gemini-pro-latest]
// 쓰는 것: <out.json> 하나(저장소·DB 0). 키는 출력하지 않는다.
import fs from 'node:fs'
import { loadKey } from '../../../../../main/scripts/kids/voice/gemini-tts.mjs'

const [storiesFile, packetFile, outFile] = process.argv.slice(2)
if (!outFile) throw new Error('사용: unit-fit-gemini-judge.mjs <stories.json> <packet.json> <out.json> [--model m]')
const mi = process.argv.indexOf('--model')
const MODEL = mi > 0 ? process.argv[mi + 1] : 'gemini-pro-latest'
const key = loadKey()
if (!key) throw new Error('Gemini 키 없음')
const stories = JSON.parse(fs.readFileSync(storiesFile, 'utf8')).stories
const packet = JSON.parse(fs.readFileSync(packetFile, 'utf8'))

const RULES = `You are one independent AI reviewer (ai_review, not a human check) for a picture book for Korean children aged 8-10 who are beginning English.
Each page shows one or two SEPARATE word cards (pictures) side by side on a white stage, plus 1-2 short sentences. After reading, a question asks the child to pick a page picture.
The island's new words have no pictures yet, so the text may wrap a pictured thing in thought/feeling words (I think, I like, I want, I need, I hope, I know, Look!). Those thought words themselves need not be visible. But anything the text states as present, happening, or having a colour/number/size must actually be visible in that page's picture(s).
Judge four things for the story:
- picture_match: on every page, does the text say only what the picture really shows? Fail if it states an absent object/place/event as present, a wrong colour/count, an action not drawn, a property that does not fit, or a relation between the two separate cards (in/on/under/with/owning/position/doing together).
- language_ok: correct, natural English (articles, plurals, word order, capitals, punctuation, word use).
- kid_ok: suitable for children (no fear, no sad ending, no adult topics), short 1-2 sentences per page, has a small story flow.
- question_ok: prompt_ko is easy Korean; the choice pages (0-based page indexes) show different pictures; the answer page is the ONLY correct answer by text and picture.
verdict = "pass" only if all four are true, else "fail" with why (page numbers, sentence, reason).
Return JSON only: {"picture_match":bool,"language_ok":bool,"kid_ok":bool,"question_ok":bool,"verdict":"pass"|"fail","pages":[{"page":n,"match":bool,"why":"..."}],"why":"one or two lines"}`

async function judge(s) {
  const parts = [{ text: RULES }, { text: `Story JSON (pages are 1-based in "n"; question choices are 0-based page indexes):\n${JSON.stringify({ title: s.title, pages: s.pages, question: s.question })}` }]
  for (const p of s.pages) {
    parts.push({ text: `Page ${p.n} picture cards: ${(p.picture.words ?? []).join(' + ')}` })
    for (const w of p.picture.words ?? []) {
      const f = packet.words[w]
      if (!f) throw new Error(`${s.id} p${p.n}: ${w} 그림 없음`)
      parts.push({ inline_data: { mime_type: 'image/png', data: fs.readFileSync(f).toString('base64') } })
    }
  }
  const body = { contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } }
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) })
    const j = await res.json().catch(() => ({}))
    if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 8000 * (attempt + 1))); continue }
    if (!res.ok) throw new Error(`${s.id}: HTTP ${res.status} ${JSON.stringify(j.error ?? {}).slice(0, 200)}`)
    const text = j.candidates?.[0]?.content?.parts?.map((x) => x.text ?? '').join('') ?? ''
    const v = JSON.parse(text.replace(/^```json\s*|```$/g, ''))
    return { id: s.id, ...v, model: j.modelVersion ?? MODEL }
  }
  throw new Error(`${s.id}: 다시 해도 429/5xx`)
}

const out = { requested_model: MODEL, reviewed_at: new Date().toISOString(), kind: 'ai_review', actor: 'gemini-unit-fit-judge-r29', stories: [] }
for (const s of stories) {
  const v = await judge(s)
  out.stories.push(v)
  console.log(`${v.verdict === 'pass' ? 'PASS' : 'FAIL'} ${s.id} · ${v.model}${v.verdict === 'pass' ? '' : ' · ' + String(v.why).slice(0, 200)}`)
}
out.model = [...new Set(out.stories.map((x) => x.model))].join(',')
fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n')
console.log(`판정 ${out.stories.length} · 통과 ${out.stories.filter((x) => x.verdict === 'pass').length} · 응답 모델 ${out.model}`)
