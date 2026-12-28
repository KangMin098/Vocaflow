// scripts/play/own-books/own-books-check-r34.mjs
// 34차(12-28 06:15 조율 1·2) — 우리 글 책 검사(읽기만 · DB·네트워크 없음). 유닛 맞춤 이야기 검사기(unit-fit-check-isl5-6.mts)와 같은 길:
//   쪽 · 쪽마다 문장 · 문장당 겉 낱말 · 낱말 범위 · 질문 하나(근거 문장이 쪽 글에 그대로 · 160자 이하) · 쪽 그림 설명.
//   책 두 갈래:
//   ① kind "stage4" — 열린 바다 단계 4 를 우리 글로 채우는 책. 원천 수준이 없으므로 단계 = 낱말 수(open-sea-stage.ts 경계 145·320·740) → 740 이상이어야 단계 4.
//      아는 낱말 = 섬 1~6 을 마친 아이(33차 책장 차림표와 같은 셈: guardian-week-r32 learned_words 180유닛 합집합 ∪ 섬 6 끝 learned_through ∪ 기능어 39 ·
//      굴절 -s/-es/-ies/-ed/-d/-ing 맞춤 · 이름 뺌). 아는 낱말 비율 ≥ 0.95(차림표 단계 4 중앙값 0.78 보다 훨씬 쉽게) · 모르는 낱말은 new_words 에 모두 적고 20 갈래 이하.
//      옛이야기(theme folk_tale)는 source_tale{name, origin, public_domain_basis} 가 있어야 한다(권리가 끝난 원전만 · 현대 개작본을 옮기지 않음).
//   ② kind "cast" — 열두 캐릭터의 책. 첫 무리(Pip Tug Fen Zig) 단계 1 · 둘째(Bix Rok Kol Jot) 단계 2 · 셋째(Ren Lum Vox Wim) 단계 3.
//      낱말 = 그 무리를 만나는 때까지 배운 것(유닛 맞춤 이야기와 같은 판정 — 겉 낱말을 앱 knowledgeWords 규칙으로 풀고 복수 -s/-es/-ies 만 맞춤):
//        첫 무리 = 섬 3 끝(첫 무리는 처음에 만나지만 책장은 섬 1~3 을 지나며 읽는다) · 둘째 무리 = 섬 3 끝(섬 3 마침에 만남) · 셋째 무리 = 섬 5 끝(섬 5 마침에 만남)
//        + 기능어 39 + 그 무리까지의 캐릭터 이름 + premeet 셋까지(지닌 것 낱말 — 되도록 0).
//   단계 경계(낱말 수 = 겉 낱말): 1 < 145 · 2 = 145~319 · 3 = 320~739 · 4 ≥ 740.
// 실행: node own-books-check-r34.mjs <books.json> [--json]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const OWN = path.join(here, '..', 'own-stories')
const file = process.argv[2]
const asJson = process.argv.includes('--json')

// 앱 word-tokens.knowledgeWords 와 같은 규칙(shelf-menu-r33.mjs 에서 옮김 — 고치면 함께 고친다)
const WHOLE = { "can't": ['can', 'not'], "won't": ['will', 'not'], "shan't": ['shall', 'not'], "ain't": ['is', 'not'], "let's": ['let', 'us'], "y'all": ['you', 'all'] }
function expand(w) {
  if (WHOLE[w]) return WHOLE[w]
  let m
  if ((m = /^(.+)n't$/.exec(w))) return [m[1], 'not']
  if ((m = /^(.+)'ll$/.exec(w))) return [m[1], 'will']
  if ((m = /^(.+)'re$/.exec(w))) return [m[1], 'are']
  if ((m = /^(.+)'ve$/.exec(w))) return [m[1], 'have']
  if ((m = /^(.+)'m$/.exec(w))) return [m[1], 'am']
  if ((m = /^(.+)'d$/.exec(w))) return [m[1], 'would']
  if ((m = /^(it|he|she|that|what|who|where|there|here|how)'s$/.exec(w))) return [m[1], 'is']
  if ((m = /^(.+)'s$/.exec(w))) return [m[1]]
  if ((m = /^(.+)s'$/.exec(w))) return [m[1] + 's']
  return [w]
}
const clean = (t) => String(t ?? '').replace(/[‘’ʼ]/g, "'")
export const words = (t) => (clean(t).toLowerCase().match(/[a-z]+(?:'[a-z]+)*/g) ?? []).flatMap(expand)
export const surface = (t) => clean(t).match(/[A-Za-z]+(?:'[A-Za-z]+)*/g) ?? []
export const sentencesOf = (t) => clean(t).trim().split(/(?<=[.!?]["”’]?)\s+/).filter(Boolean)
const END = /[.!?]["”’]?$/

const FUNC = JSON.parse(fs.readFileSync(path.join(OWN, 'read-aloud-function-words.json'), 'utf8')).words
const steps = JSON.parse(fs.readFileSync(path.join(OWN, 'unit-fit-steps-isl1-6.json'), 'utf8')).steps
const U56 = JSON.parse(fs.readFileSync(path.join(OWN, 'unit-fit-steps-isl5-6.json'), 'utf8')).units
const isl3 = steps.filter((s) => s.island <= 3).at(-1).learned
const isl5 = U56.filter((u) => u.island === 5).at(-1).learned_through
const isl6 = U56.filter((u) => u.island === 6).at(-1).learned_through
const guardian = JSON.parse(fs.readFileSync(path.join(here, '..', 'guardian', 'guardian-week-r32.json'), 'utf8')).units.flatMap((u) => u.learned_words.flatMap((w) => words(w.word)))
const HEROES = JSON.parse(fs.readFileSync(path.join(OWN, 'heroes.json'), 'utf8')).cast
export const SETS = {
  isl3: new Set([...isl3, ...FUNC].map((w) => w.toLowerCase())),
  isl5: new Set([...isl5, ...FUNC].map((w) => w.toLowerCase())),
  all6: new Set([...guardian, ...isl6, ...FUNC].map((w) => w.toLowerCase())),
}
const plural = (w, k) => k.has(w) || (w.endsWith('ies') && k.has(w.slice(0, -3) + 'y')) || (w.endsWith('es') && k.has(w.slice(0, -2))) || (w.endsWith('s') && k.has(w.slice(0, -1)))
const lenient = (w, k) => plural(w, k)
  || (w.endsWith('ied') && k.has(w.slice(0, -3) + 'y')) || (w.endsWith('ed') && (k.has(w.slice(0, -2)) || k.has(w.slice(0, -1)) || (w.length > 4 && w.at(-3) === w.at(-4) && k.has(w.slice(0, -3)))))
  || (w.endsWith('ing') && (k.has(w.slice(0, -3)) || k.has(w.slice(0, -3) + 'e') || (w.length > 5 && w.at(-4) === w.at(-5) && k.has(w.slice(0, -4)))))
const BOUNDS = [145, 320, 740]
export const stageOfWords = (n) => { const i = BOUNDS.findIndex((b) => n < b); return i < 0 ? 4 : i + 1 }
// 쪽 · 문장 한도 — 단계 4 는 차림표 단계 4 31권의 쪽(중앙값 16 · 쪽당 글 50~70 낱말)을 따라 넓다. 캐릭터 책은 유닛 맞춤 이야기 섬 3·5·6 한도에 맞춘다.
export const LIMITS = {
  1: { words: [50, 144], pages: [6, 10], sentences: [1, 2], perSentence: 8 },
  2: { words: [145, 319], pages: [8, 12], sentences: [1, 3], perSentence: 10 },
  3: { words: [320, 739], pages: [10, 16], sentences: [1, 4], perSentence: 12 },
  4: { words: [740, 1200], pages: [12, 20], sentences: [1, 6], perSentence: 14 },
}
const THEMES = ['animals', 'family_friends', 'vehicles', 'nature', 'food', 'stem', 'feelings', 'school_play', 'home_town', 'folk_tale']
// 아이 책에 두지 않는 말 — 걸리면 판정자가 보는 것이 아니라 고친다(겁·폭력·어른 말·상표·점수).
const BAN = /\b(kill|killed|kills|blood|bloody|dead|die|dies|died|death|gun|guns|knife|knives|bomb|shoot|war|hate|stupid|ugly|fat|dumb|beer|wine|drunk|smoke|cigarette|drug|drugs|sexy|kiss|hell|devil|damn|god|disney|pixar|pokemon|lego|barbie|nintendo|youtube|score|points|winner|loser)\b/i

function namesOf(pages, known) {
  const cap = new Set(), low = new Set()
  for (const p of pages) for (const s of sentencesOf(p.text)) {
    const toks = surface(s.replace(/^["“]/, ''))
    toks.forEach((t, i) => { const b = expand(t.toLowerCase())[0]; if (/^[a-z]/.test(t)) low.add(b); else if (i > 0 && t !== 'I') cap.add(b) })
  }
  return new Set([...cap].filter((w) => !low.has(w) && !known.has(w)))
}

export function checkBook(b) {
  const issues = []
  const stage = b.kind === 'stage4' ? 4 : b.kind === 'cast' ? HEROES[b.who]?.group : null
  if (!stage) return { id: b.id, ok: false, issues: [`kind/who ${b.kind}/${b.who}`] }
  const L = LIMITS[stage]
  const pages = b.pages ?? []
  if (pages.length < L.pages[0] || pages.length > L.pages[1]) issues.push(`쪽 ${pages.length} (한도 ${L.pages.join('~')})`)
  pages.forEach((p, i) => {
    if (p.n !== i + 1) issues.push(`쪽 번호 ${p.n} ≠ ${i + 1}`)
    const ss = sentencesOf(p.text)
    if (ss.length < L.sentences[0] || ss.length > L.sentences[1]) issues.push(`쪽 ${p.n} 문장 ${ss.length}`)
    for (const s of ss) {
      if (!END.test(s)) issues.push(`쪽 ${p.n} 문장 끝 「${s}」`)
      const n = surface(s).length
      if (n > L.perSentence) issues.push(`쪽 ${p.n} 문장 ${n}낱말 「${s}」`)
    }
    if (!String(p.art ?? '').trim() || String(p.art).length > 400) issues.push(`쪽 ${p.n} 그림 설명 없음·400자 넘음`)
    if (BAN.test(p.text)) issues.push(`쪽 ${p.n} 금지 말 「${BAN.exec(p.text)[0]}」`)
  })
  if (BAN.test(b.title ?? '')) issues.push('제목 금지 말')
  const total = pages.reduce((a, p) => a + surface(p.text).length, 0)
  if (total < L.words[0] || total > L.words[1]) issues.push(`낱말 ${total} (단계 ${stage} = ${L.words.join('~')})`)
  if (stageOfWords(total) !== stage) issues.push(`낱말 수 단계 ${stageOfWords(total)} ≠ ${stage}`)
  if (!THEMES.includes(b.theme)) issues.push(`주제 ${b.theme}`)

  const textAll = [b.title, ...pages.map((p) => p.text)].join(' ')
  let known, unknown, ratio, names
  if (stage === 4) {
    known = SETS.all6
    names = namesOf([{ text: b.title }, ...pages], known)
    const toks = pages.flatMap((p) => words(p.text)).filter((w) => !names.has(w))
    const unk = toks.filter((w) => !lenient(w, known))
    ratio = toks.length ? (toks.length - unk.length) / toks.length : 0
    unknown = [...new Set(unk)]
    if (ratio < 0.95) issues.push(`아는 낱말 비율 ${ratio.toFixed(3)} < 0.95`)
    const listed = new Set((b.new_words ?? []).map((x) => String(x.word).toLowerCase()))
    const notListed = unknown.filter((w) => !listed.has(w) && !lenient(w, listed))
    if (notListed.length) issues.push(`new_words 에 없는 모르는 낱말 ${notListed.join(',')}`)
    if (unknown.length > 20) issues.push(`모르는 낱말 ${unknown.length} 갈래 > 20`)
    if ((b.new_words ?? []).some((x) => !String(x.ko ?? '').trim())) issues.push('new_words 뜻 빈 칸')
    if (b.theme === 'folk_tale') { const s = b.source_tale ?? {}; if (!s.name || !s.origin || !s.public_domain_basis) issues.push('옛이야기 원전 source_tale 빈 칸') }
  } else {
    known = new Set([...(stage === 3 ? SETS.isl5 : SETS.isl3)])
    const castNames = Object.values(HEROES).filter((h) => h.group <= stage).map((h) => h.name.toLowerCase())
    const allowed = new Set([...castNames, ...(b.premeet ?? []).map((w) => w.toLowerCase())])
    if ((b.premeet ?? []).length > 3) issues.push(`premeet ${b.premeet.length} > 3`)
    const toks = words(textAll)
    const unk = toks.filter((w) => !plural(w, known) && !plural(w, allowed))
    unknown = [...new Set(unk)]
    if (unknown.length) issues.push(`배운 낱말 밖 ${unknown.join(',')}`)
    const name = HEROES[b.who].name
    if (!pages.some((p) => new RegExp(`\\b${name}\\b`).test(p.text))) issues.push(`주인공 이름 ${name} 이 글에 없음`)
    names = new Set()
    const toksKnown = toks.filter((w) => plural(w, known))
    ratio = toks.length ? toksKnown.length / toks.length : 0
  }
  // 질문 하나(읽고 난 뒤 그림 고르기 — 앱 책장이 쓰는 모양)
  const q = b.question
  if (!q) issues.push('질문 없음')
  else {
    const ch = q.choices ?? []
    if (ch.length < 2 || ch.length > 3 || ch.some((c) => !Number.isInteger(c) || c < 0 || c >= pages.length) || new Set(ch).size !== ch.length) issues.push(`질문 choices ${JSON.stringify(ch)}`)
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= ch.length) issues.push('질문 answer')
    else {
      const ev = q.evidence ?? {}
      if (ev.illustration !== ch[q.answer]) issues.push('evidence.illustration ≠ 정답 쪽')
      const quote = String(ev.quote ?? '')
      if (!quote || quote.length > 160 || !clean(pages[ch[q.answer]]?.text ?? '').includes(clean(quote))) issues.push('evidence.quote 가 정답 쪽 글에 그대로 없음(160자 이하)')
    }
    if (!String(q.prompt_ko ?? '').trim()) issues.push('prompt_ko 없음')
  }
  return { id: b.id, kind: b.kind, who: b.who ?? null, theme: b.theme, stage, ok: issues.length === 0, issues, pages: pages.length, words: total, known_ratio: Math.round(ratio * 1000) / 1000, unknown, names: [...(names ?? [])] }
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'))
  const res = (data.books ?? []).map(checkBook)
  if (asJson) console.log(JSON.stringify(res, null, 1))
  else for (const r of res) console.log(`${r.ok ? 'OK ' : 'NG '} ${r.id} · 단계 ${r.stage} · ${r.pages}쪽 · ${r.words}낱말 · 아는 비율 ${r.known_ratio}${r.unknown?.length ? ` · 모름 ${r.unknown.length}(${r.unknown.slice(0, 12).join(',')})` : ''}${r.issues.length ? `\n     - ${r.issues.join('\n     - ')}` : ''}`)
  if (!asJson) console.log(`합계 ${res.filter((r) => r.ok).length}/${res.length} OK`)
}
