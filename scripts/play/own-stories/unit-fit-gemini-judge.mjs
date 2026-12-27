// scripts/play/own-stories/unit-fit-gemini-judge.mjs
// 29차(2026-12-27 빠른 길) — 유닛 맞춤 이야기 「다른 모델 한 번」 판정. 글쓴이(Claude)와 다른 계열(Gemini)이 쪽 그림 PNG 를 직접 보고
// _UNIT_FIT_ISL3_REVIEW_PROMPT 의 넷(picture_match · language_ok · kid_ok · question_ok)을 판정한다. 편마다 한 번 호출(그림 inline).
// 응답 모델 이름(modelVersion)을 그대로 기록한다 — 요청 모델과 다르면 둘 다 적는다. 낱말 범위·처음 코스는 검사기 몫이라 보지 않는다.
//   node unit-fit-gemini-judge.mjs <stories.json> <packet.json> <out.json> [--model gemini-pro-latest]
// 쓰는 것: <out.json> 하나(저장소·DB 0). 키는 출력하지 않는다.
import fs from 'node:fs'
import crypto from 'node:crypto'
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
The island's new words have no pictures yet. This is an accepted, deliberate rule of this series: a sentence that is clearly a wish, need, hope, like or thought of the speaker (I want a pot. I need a jar. I hope I see a camel. I like coffee. I think a tower is tall.) MAY name things that are NOT in the picture — that is NOT a picture_match failure, because it does not claim the thing is there. Not every sentence has to mention the pictured card.
What IS a picture_match failure: a sentence that states something as present or happening (I see X. Here is X. It is X. X is red. The dog runs.) when the picture does not show it; calling the pictured thing by a wrong name ("I think it is an owl" under a cat card, "biscuit" for a pictured cookie); a wrong colour/count/time; an action not drawn; a relation between the two separate cards.
Judge four things for the story:
- picture_match: on every page, is every statement of fact true of the picture (see the rule above; wish/thought sentences about unpictured things are allowed)?
- language_ok: correct, natural English (articles, plurals, word order, capitals, punctuation, word use).
- kid_ok: suitable for children (no fear, no sad ending, no adult topics), short 1-2 sentences per page, has a small story flow.
- question_ok: prompt_ko is easy Korean; the choice pages (0-based page indexes) show different pictures; the answer page is the ONLY correct answer by text and picture.
verdict = "pass" only if all four are true, else "fail" with why (page numbers, sentence, reason).
Return JSON only: {"picture_match":bool,"language_ok":bool,"kid_ok":bool,"question_ok":bool,"verdict":"pass"|"fail","pages":[{"page":n,"match":bool,"why":"..."}],"why":"one or two lines"}`

async function judge(s) {
  // 29차: answer 는 choices 안의 자리(0부터)다 — 쪽 번호로 오해해 맞는 물음을 떨어뜨린 일이 둘(U6·U23). 정답 쪽을 풀어서 준다.
  const q = s.question
  const answerIdx = q?.choices?.[q.answer]
  const answerNote = q ? `\nQuestion key, already resolved for you: "answer" is a position INSIDE "choices" (0-based), not a page index. The answer page is choices[${q.answer}] = page index ${answerIdx} = page n ${answerIdx + 1}. The other choices are page n ${q.choices.filter((_, i) => i !== q.answer).map((c) => c + 1).join(', ')}.` : ''
  const parts = [{ text: RULES }, { text: `Story JSON (pages are 1-based in "n"; question choices are 0-based page indexes):\n${JSON.stringify({ title: s.title, pages: s.pages, question: s.question })}${answerNote}` }]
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

// 이어 하기: 출력 파일이 있으면 같은 글(text_sha)로 이미 판정한 편은 건너뛴다. 편마다 저장. 429/5xx 가 이어지면 그 편만 남기고 다음 편으로.
const textSha = (s) => crypto.createHash('sha256').update(JSON.stringify({ pages: s.pages, question: s.question })).digest('hex')
const out = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : { requested_model: MODEL, kind: 'ai_review', actor: 'gemini-unit-fit-judge-r29', stories: [] }
const save = () => { out.reviewed_at = new Date().toISOString(); out.model = [...new Set(out.stories.map((x) => x.model))].join(','); fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n') }
let left = 0
for (const s of stories) {
  const sha = textSha(s)
  if (out.stories.some((x) => x.id === s.id && x.text_sha === sha)) continue
  let v
  try { v = { ...(await judge(s)), text_sha: sha, at: new Date().toISOString() } } catch (e) { console.log(`SKIP ${s.id} · ${e.message}`); left++; continue }
  out.stories = out.stories.filter((x) => x.id !== s.id).concat(v)
  save()
  console.log(`${v.verdict === 'pass' ? 'PASS' : 'FAIL'} ${s.id} · ${v.model}${v.verdict === 'pass' ? '' : ' · ' + String(v.why).slice(0, 200)}`)
}
save()
if (left) console.log(`남은 편 ${left} — 다시 돌리면 이어 한다`)
console.log(`판정 ${out.stories.length} · 통과 ${out.stories.filter((x) => x.verdict === 'pass').length} · 응답 모델 ${out.model}`)
