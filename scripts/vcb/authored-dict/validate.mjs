// scripts/vcb/authored-dict/validate.mjs
// 자체 작성 어휘 콘텐츠 검증기 — 형식·빈 값·예문 표제어·한글·중복, 그리고 (선택) 기존 원본과의 문자열 중복.
//
//   node scripts/vcb/authored-dict/validate.mjs [--run run-20261113]                  # 오프라인 형식 검사
//   node --tls-max-v1.2 scripts/vcb/authored-dict/validate.mjs --env-file apps/web/.env.local   # + 원본 중복 검사(읽기 전용)
//
// 원본 값은 출력하지 않는다(낱말과 사유만). 결과: <run>/validation.json
import fs from 'node:fs'
import path from 'node:path'

const argv = process.argv.slice(2)
const arg = (n) => {
  const i = argv.indexOf(`--${n}`)
  return i >= 0 ? argv[i + 1] : undefined
}
const dir = path.resolve('scripts/vcb/authored-dict', arg('run') ?? 'run-20261113')
const files = fs.readdirSync(dir).filter((f) => /^chunk-\d\d\.out\.json$/.test(f)).sort()

const HANGUL = /[가-힣]/
const POS = new Set(['noun', 'verb', 'adjective', 'adverb', 'preposition', 'conjunction', 'pronoun', 'determiner', 'interjection', 'numeral', 'phrasal verb', 'phrase', 'idiom', 'auxiliary', 'modal', 'article', 'prefix', 'suffix', 'abbreviation'])

/** 예문에 표제어(또는 흔한 굴절형)가 들어 있나 — 어간 앞 4자 이상 일치를 허용한다. */
export function exampleHasHeadword(word, example) {
  const ex = example.toLowerCase()
  const parts = word.toLowerCase().split(/\s+/)
  return parts.every((p) => {
    const stem = p.length > 4 ? p.slice(0, Math.max(4, p.length - 2)) : p
    return new RegExp(`(^|[^a-z])${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(ex)
  })
}

/** 'warn:' 으로 시작하는 항목은 제외 사유가 아니라 AI 검수 집중 대상이다(불규칙 굴절 went·gave 는 어간 비교로 못 잡는다). */
export const blocking = (issues) => issues.filter((i) => !i.startsWith('warn:'))

export function checkEntry(e) {
  const issues = []
  if (typeof e.word !== 'string' || !e.word) return ['no_word']
  if (e.skip_reason) return []
  if (typeof e.meaning_ko !== 'string' || !HANGUL.test(e.meaning_ko)) issues.push('meaning_ko_missing_or_not_korean')
  else if (e.meaning_ko.length > 40) issues.push('meaning_ko_too_long')
  if (!Array.isArray(e.senses) || e.senses.length === 0) issues.push('no_senses')
  else
    for (const s of e.senses) {
      if (!s.meaning_ko || !HANGUL.test(s.meaning_ko)) issues.push('sense_meaning_bad')
      if (s.pos && !POS.has(String(s.pos).toLowerCase().replace(/_/g, ' '))) issues.push(`sense_pos_unknown:${s.pos}`)
      if (s.example_en && !exampleHasHeadword(e.word, s.example_en)) issues.push('warn:sense_example_missing_headword')
    }
  if (typeof e.example_en !== 'string' || e.example_en.split(/\s+/).length < 3) issues.push('example_missing')
  else if (!exampleHasHeadword(e.word, e.example_en)) issues.push('warn:example_missing_headword')
  if (e.example_en && (typeof e.example_ko !== 'string' || !HANGUL.test(e.example_ko))) issues.push('example_ko_missing')
  for (const k of ['synonyms', 'collocations']) if (e[k] != null && !Array.isArray(e[k])) issues.push(`${k}_not_array`)
  if (!['high', 'medium', 'low'].includes(e.confidence)) issues.push('confidence_missing')
  return issues
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/[\s.,!?'"·()\-]/g, '')

async function main() {
  const all = []
  for (const f of files) for (const e of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) all.push({ ...e, _chunk: f })
  const seen = new Map()
  const problems = []
  for (const e of all) {
    const issues = checkEntry(e)
    if (seen.has(e.word)) issues.push('duplicate_word')
    seen.set(e.word, true)
    if (issues.length) problems.push({ word: e.word, chunk: e._chunk, issues })
  }

  // 원본 중복 검사(선택) — 원본은 이 검증기만 읽고 출력하지 않는다.
  let overlap = null
  const envFile = arg('env-file')
  if (envFile) {
    for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
    const { createClient } = await import('@supabase/supabase-js')
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    const words = all.map((e) => e.word)
    const orig = new Map()
    for (let i = 0; i < words.length; i += 300) {
      const { data, error } = await client.from('shared_dictionary').select('word, meaning_ko, example_en, korean_learner_note').in('word', words.slice(i, i + 300))
      if (error) throw new Error(error.message)
      for (const d of data ?? []) orig.set(d.word, d)
    }
    overlap = { example_identical: [], note_identical: [], meaning_identical: 0 }
    for (const e of all) {
      const o = orig.get(e.word)
      if (!o || e.skip_reason) continue
      const exs = [e.example_en, ...(e.senses ?? []).map((s) => s.example_en)].filter(Boolean).map(norm)
      if (o.example_en && exs.includes(norm(o.example_en))) overlap.example_identical.push(e.word)
      if (o.korean_learner_note && e.korean_learner_note && norm(o.korean_learner_note) === norm(e.korean_learner_note)) overlap.note_identical.push(e.word)
      // 짧은 뜻("사과")은 같을 수밖에 없다 — 수만 센다(복제 판단은 예문·설명 같은 긴 표현으로 한다).
      if (o.meaning_ko && norm(o.meaning_ko) === norm(e.meaning_ko)) overlap.meaning_identical += 1
    }
  }

  const summary = {
    files: files.length,
    entries: all.length,
    skipped: all.filter((e) => e.skip_reason).length,
    confidence: { high: 0, medium: 0, low: 0 },
    with_problems: problems.length,
    overlap_checked: overlap !== null,
    overlap: overlap && { example_identical: overlap.example_identical.length, note_identical: overlap.note_identical.length, meaning_identical: overlap.meaning_identical },
  }
  for (const e of all) if (summary.confidence[e.confidence] !== undefined) summary.confidence[e.confidence] += 1
  fs.writeFileSync(path.join(dir, 'validation.json'), JSON.stringify({ summary, problems, overlap_words: overlap && { example_identical: overlap.example_identical, note_identical: overlap.note_identical } }, null, 2) + '\n')
  console.info(JSON.stringify(summary, null, 2))
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) await main()
