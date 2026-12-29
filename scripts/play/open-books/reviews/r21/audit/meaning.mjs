// 21차 1) 어긋남 가르기: 뜻이 바뀌는 것(부정어 · 수 · 이름) 먼저. full-audit.json → meaning.json · 걸린 책 내리기 계획(sha).
// 사용: node meaning.mjs full-audit.json meaning.json
import fs from 'node:fs'
import crypto from 'node:crypto'
const [inFile, outFile] = process.argv.slice(2)
const a = JSON.parse(fs.readFileSync(inFile, 'utf8'))
const NUM = new Map(Object.entries({ zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100, first: 1, second: 2, third: 3 }))
const toks = (t) => String(t ?? '').replace(/[’]/g, "'").toLowerCase().replace(/n't\b/g, ' not').replace(/\bcannot\b/g, 'can not').replace(/\bwon\b(?= not)/g, 'will').replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean)
const NEG = new Set(['not', 'no', 'never', 'nothing', 'nobody', 'none', 'nowhere', 'neither', 'nor'])
const count = (xs, f) => xs.filter(f).length
const nums = (xs) => xs.map((w) => (/^\d+$/.test(w) ? Number(w) : NUM.has(w) ? NUM.get(w) : null)).filter((x) => x !== null).sort((p, q) => p - q).join(',')
// 이름: 본문에서 문장 첫 낱말이 아닌 대문자 낱말 + premeet.names. 받아 적기에 그 꼴(소문자 비교)이 없으면 이름 어긋남.
const capsOf = (text) => String(text).split(/(?<=[.!?]["”’]?)\s+/).flatMap((s) => s.replace(/^["“‘(]+/, '').split(/\s+/).slice(1)).map((w) => w.replace(/[^A-Za-z'’-]/g, '')).filter((w) => /^[A-Z][a-z]/.test(w) && !/^(I|I'm|I'll|Mom|Dad|Mr|Mrs|Ms)$/.test(w))
function classify(s, names) {
  const t = toks(s.text), h = toks(s.heard)
  const kinds = []
  if (count(t, (w) => NEG.has(w)) !== count(h, (w) => NEG.has(w))) kinds.push('negation')
  if (nums(t) !== nums(h)) kinds.push('number')
  const hs = new Set(h)
  const nm = [...new Set([...capsOf(s.text), ...names.filter((n) => s.text.includes(n))])].filter((n) => !n.toLowerCase().split(/[\s'-]+/).every((p) => hs.has(p)))
  if (nm.length) kinds.push('name')
  // 다른 문장: 글 낱말 중 받아 적기에 있는 비율 < 0.5 (이웃 문장 밀림 · 다른 말)
  const tset = [...new Set(t)], cover = tset.filter((w) => hs.has(w)).length / Math.max(1, tset.length)
  if (cover < 0.5) kinds.push('wrong_sentence')
  return { kinds, names_missing: nm }
}
const rows = []
for (const b of a.books) for (const s of b.sentences) {
  if (s.result === 'ok') continue
  const c = s.result === 'mismatch' ? classify(s, b.names ?? []) : { kinds: [s.result], names_missing: [] }
  rows.push({ book_id: b.book_id, bundle_id: b.bundle_id, elements_sha256: b.elements_sha256, title: b.title, model: b.model, id: s.id, text: s.text, heard: s.heard, heard_batch: s.heard_batch, result: s.result, ...c, meaning: c.kinds.some((k) => ['negation', 'number', 'wrong_sentence', 'download_fail', 'sha_mismatch'].includes(k)) })
}
const all = a.books.flatMap((b) => b.sentences)
const tally = (f) => rows.filter(f).length
const bad = new Map()
for (const r of rows.filter((x) => x.meaning)) { const k = r.bundle_id; if (!bad.has(k)) bad.set(k, { bundle_id: r.bundle_id, book_id: r.book_id, title: r.title, expected_sha: r.elements_sha256, why: [] }); bad.get(k).why.push(`${r.id.split('/').pop()} ${r.kinds.join('+')}: 「${r.text}」→「${r.heard ?? ''}」`) }
const plan = [...bad.values()].sort((p, q) => p.bundle_id.localeCompare(q.bundle_id))
const planSha = crypto.createHash('sha256').update(JSON.stringify(plan.map((p) => [p.bundle_id, p.expected_sha, 'unrelease']))).digest('hex')
const out = { books: a.books.length, models: [...new Set(a.books.map((b) => b.model))], sentences: all.length, ok: all.filter((s) => s.result === 'ok').length, mismatch_rows: rows.length,
  kinds: { negation: tally((r) => r.kinds.includes('negation')), number: tally((r) => r.kinds.includes('number')), name: tally((r) => r.kinds.includes('name')), other_text: tally((r) => r.result === 'mismatch' && !r.kinds.length), wrong_sentence: tally((r) => r.kinds.includes('wrong_sentence')), no_clip: tally((r) => r.result === 'no_clip'), non_text_other: tally((r) => r.result !== 'mismatch' && r.result !== 'no_clip') },
  unrelease_plan: { rule: '부정어·수 어긋남 · 다른 문장(글 낱말 절반 미만) · 클립 내려받기/sha 문제가 있는 책. 이름 어긋남은 표기 차이가 많아 따로 보고, no_clip 은 제품이 narrationMissing/clearMissing 으로 이미 표시·섬1~2 듣기 제외(계약 §12)하므로 내리기 사유가 아니라 낭독 범위 빈칸으로 따로 센다', books: plan.length, plan_sha: planSha, rows: plan }, rows }
fs.writeFileSync(outFile, JSON.stringify(out, null, 1))
const { rows: _r, unrelease_plan: up, ...head } = out
console.log(JSON.stringify({ ...head, unrelease_books: up.books, plan_sha: up.plan_sha }, null, 1))
for (const p of plan) console.log(`- ${p.title}: ${p.why.join(' ; ')}`)
