// scripts/play/own-stories/pack-unit-fit-r30.mts
// 열리는 책 30차 ③ (12-27 20:35 조율 2) — 섬 4·5·6 유닛 맞춤 이야기 90편 꾸러미(글 · 질문 · 미리 만남) — 낭독 칸 없음 · 「소리 대기」.
//   책 행(own-unitfit{4,5,6}-<unit>)은 먼저 넣어 둔다(build-unit-fit insert). 이 도구는 꾸러미 판 1 계획을 만들고(쓰기 0),
//   --commit --confirm-sha <계획 sha> --actor <uid> 일 때만 savePlayBundle 로 draft 를 넣는다(이미 꾸러미가 있는 책은 건너뜀 · 삭제 없음).
//   꾸러미(자동 · 이야기 원고와 그림 카드에서만 — 지어낸 사실 없음):
//     level = 섬 · series theme:island-N-units(order = 유닛 번호) · premeet = 이야기 premeet(처음 나오는 쪽 · 가리키기만) ·
//     read_aloud 층 = 이야기 질문 하나 + Claude 한 번 판정(r29 · 두 번째 AI 는 소리가 온 뒤 · 그 전엔 관문이 낭독에서 막힘) ·
//     opening = 1쪽 그림 카드 낱말 · words = 그림 카드 낱말(쪽 글에 있는 것 3~6) · questions = 이야기 질문 + 그림 카드 질문 하나(자동 · 정답 하나) ·
//     sound = { status: 'waiting' } (낭독·낱말 클립 없음 — 소리가 오면 narration_v2 를 더하고 'ready').
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/own-stories/pack-unit-fit-r30.mts
//   --out <plan.json> [--commit --confirm-sha <sha> --actor <uid> --backup <파일>]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../apps/web/src/lib/play-factory/book-shelf-server'
import { BUNDLE_SCHEMA, type PlayBookBundleElements } from '../../../apps/web/src/lib/play-factory/book-bundle'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'
import { evalOpenBook, sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'
import { bookPagesSha, readAloudQuestionsSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import { questionIssues, type AiJudge, type ReadAloudQuestion } from '../../../apps/web/src/lib/play-factory/open-book-gate'
import { openBookRightsOk } from '../../../apps/web/src/lib/play-factory/play-license'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const need = (n: string) => { const v = val(n); if (!v) throw new Error(`--${n} 필요`); return v }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v
/** build-unit-fit.mts fixedUuid 와 같은 규칙(그 파일은 실행 스크립트라 import 하지 않는다). */
const fixedUuid = (id: string) => { const h = Buffer.from(createHash('sha256').update(`vocaflow/play/unit-fit/${id}`).digest('hex'), 'hex').subarray(0, 16); h[6] = (h[6] & 0x0f) | 0x40; h[8] = (h[8] & 0x3f) | 0x80; const x = h.toString('hex'); return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}` }
const AT = '2026-12-27T12:00:00.000Z'
const REVIEW = { model: 'claude-opus-5-5', actor: 'claude-unit-fit-reviewer-r29', at: '2026-12-27T10:00:00.000Z' }
const NAME: Record<number, string> = { 4: 'Word Island unit stories', 5: 'Sentence Island unit stories', 6: 'Story Island unit stories' }

type Page = { n: number; picture: { words?: string[] }; text: string }
type Story = { id: string; unitNo: number; unit: string; title: string; premeet?: string[]; pages: Page[]; question: ReadAloudQuestion & { evidence: { quote?: string } } }
const toks = (s: string) => (s.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [])
const hasWord = (text: string, w: string) => { const t = toks(text); return t.includes(w) || t.includes(`${w}s`) || t.includes(`${w}es`) }
const art = (w: string) => `${/^[aeiou]/.test(w) ? 'an' : 'a'} ${w}`
const agree = (sha: string): AiJudge => ({ kind: 'ai_review', ...REVIEW, verdict: 'agree', sha })

const plan: { bundles: { bookId: string; title: string; island: number; unit: string; unitNo: number; elements: Record<string, unknown>; after_sha: string }[] } = { bundles: [] }
const rows: Record<string, unknown>[] = []
for (const island of [4, 5, 6]) {
  const stories = JSON.parse(fs.readFileSync(path.join(HERE, `unit-fit${island}-passed-20261227.json`), 'utf8')).stories as Story[]
  for (const s of stories) {
    const bookId = fixedUuid(s.id)
    const why: string[] = []
    const { data: b } = await db.from('library_books').select('id,source,source_id,license,age_band,illustrations').eq('id', bookId).maybeSingle()
    if (!b) { rows.push({ island, unit: s.unit, title: s.title, pass: false, why: ['book_none'] }); continue }
    const { data: ex } = await db.from('play_book_bundles').select('id').eq('book_id', bookId).limit(1)
    if (ex?.length) { rows.push({ island, unit: s.unit, title: s.title, bookId, pass: false, why: ['bundle_exists'] }); continue }
    const ills = sortedIlls(b.illustrations)
    const texts = ills.map((i) => (i.alt ?? '').trim())
    const pagesSha = bookPagesSha(ills.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' })))
    const gp = texts.map((t) => ({ text: t, image: true }))
    // 그림 카드 낱말 중 그 쪽 글에 있는 것(쪽 차례)
    const cardWords: { word: string; page: number }[] = []
    s.pages.forEach((p, i) => { for (const w of p.picture.words ?? []) if (hasWord(p.text, w) && !cardWords.some((c) => c.word === w)) cardWords.push({ word: w, page: i }) })
    const q1: ReadAloudQuestion = { prompt_ko: s.question.prompt_ko, choices: s.question.choices, answer: s.question.answer, evidence: s.question.evidence }
    if (questionIssues(q1, gp).length) why.push(`question.shape:${questionIssues(q1, gp).join('/')}`)
    // 둘째 질문(자동): 카드 낱말 w 가 그 쪽 카드·글에만 있고, 다른 두 보기 쪽에는 카드에도 글에도 없다
    let q2: { prompt_ko: string; choices: number[]; answer: number } | null = null
    for (const c of cardWords) {
      if (q1.evidence.illustration === c.page) continue
      const others = s.pages.map((p, i) => ({ p, i })).filter(({ p, i }) => i !== c.page && !(p.picture.words ?? []).includes(c.word) && !hasWord(p.text, c.word)).map(({ i }) => i)
      const only = s.pages.filter((p) => (p.picture.words ?? []).includes(c.word) || hasWord(p.text, c.word)).length === 1
      if (!only || others.length < 2) continue
      const pick = [others[0], others[others.length - 1]]
      const choices = [pick[0], c.page, pick[1]].sort((a, b) => a - b)
      q2 = { prompt_ko: `「${c.word}」 그림이 있는 쪽은 어디인가요?`, choices, answer: choices.indexOf(c.page) }
      break
    }
    // 카드로 못 만들면: 한 쪽 글에만 나오는 낱말(4자 이상)로 — 「…가 나오는 쪽」
    if (!q2) {
      for (const [i, t] of texts.entries()) {
        if (i === q1.evidence.illustration) continue
        const u = toks(t).find((w) => w.length >= 4 && texts.filter((x) => toks(x).includes(w)).length === 1)
        if (!u) continue
        const others = texts.map((_, k) => k).filter((k) => k !== i && texts[k].trim())
        if (others.length < 2) continue
        const choices = [others[0], i, others[others.length - 1]].sort((a, b) => a - b)
        q2 = { prompt_ko: `「${u}」 낱말이 나오는 쪽은 어디인가요?`, choices, answer: choices.indexOf(i) }
        break
      }
    }
    if (!q2) why.push('question2_none')
    const words = cardWords.map((c) => c.word).slice(0, 6)
    if (words.length < 3) why.push(`words_${words.length}`)
    const open = cardWords.find((c) => c.page === 0) ?? cardWords[0]
    // 미리 만나기 — 이야기 premeet(처음 나오는 쪽 · 가리키기만)
    const pm = (s.premeet ?? []).map((w) => w.toLowerCase()).map((w) => ({ word: w, layer: 'story' as const, page: texts.findIndex((t) => toks(t).includes(w)) + 1 })).filter((w) => w.page > 0)
    const layer = { version: 1, questions: [q1], question_judges: [agree(readAloudQuestionsSha([q1]))], text_picture_judges: [agree(pagesSha)], ...(pm.length ? { point_only: pm.map((w) => w.word) } : {}) }
    const wc = texts.flatMap(toks).length
    const elements = {
      schema: BUNDLE_SCHEMA, opening: { illustration: open?.page ?? 0, word: open?.word ?? '' }, story: { source: 'original' }, words,
      questions: [{ prompt_ko: q1.prompt_ko, choices: q1.choices, answer: q1.answer }, ...(q2 ? [q2] : [])],
      try: { kind: 'repeat', note_ko: '마음에 드는 쪽의 문장을 하나 골라 소리 내어 읽어 봐요.' },
      home_mission_ko: '집에서 이야기에 나온 물건을 하나 찾아 영어로 말해 봐요.',
      talk_card: { question_ko: '이야기에서 무엇을 보았나요?', answer_en: `I see ${art(open?.word ?? 'cat')}.` },
      level: island, premeet: { words: pm, met: [], names: [] }, read_aloud: layer,
      word_count: wc, word_count_basis: { method: 'pages@1', pages: texts.length, excluded: [], counts: [wc, wc], counted_at: AT },
      series: { id: `theme:island-${island}-units`, kind: 'theme', order: s.unitNo, name: NAME[island], judged: [] },
      sound: { status: 'waiting', since: AT, note: '낭독·낱말 클립 없음(소리 추후 · 20:35 조율) — 소리가 오면 narration_v2 를 더하고 ready' },
      own_unit: { island, unit: s.unit, unit_no: s.unitNo, story_id: s.id },
    } as unknown as PlayBookBundleElements & Record<string, unknown>
    if (why.length) { rows.push({ island, unit: s.unit, title: s.title, bookId, pass: false, why }); continue }
    // 여는 장면·대화 카드 낱말은 Play 범위 안이어야 한다 — 카드 낱말을 차례로 대 보고 처음 통과하는 것(없으면 첫 낱말 그대로 → 실패로 남김)
    let check = await checkBundleAgainstBook(bookId, elements, db)
    // 카드 낱말 다음은 쪽 글의 다른 낱말(긴 것 먼저)
    const FUNC = new Set(['here', 'there', 'this', 'that', 'the', 'and', 'see', 'like', 'have', 'has', 'want', 'need', 'are', 'can', 'you', 'your', 'its', 'our', 'with', 'for', 'too', 'now', 'not', 'is', 'was', 'what', 'where', 'how', 'who', 'they', 'she', 'him', 'her', 'his', 'them', 'think', 'know', 'hope'])
    const textWords = texts.flatMap((t, page) => [...new Set(toks(t))].filter((w) => w.length >= 3 && !FUNC.has(w)).sort((a, b) => b.length - a.length).map((word) => ({ word, page, text: true })))
    for (const c of [...cardWords, ...textWords] as { word: string; page: number; text?: boolean }[]) {
      if (check.passed || !check.issues.every((x) => x.startsWith('여는 장면') || x.startsWith('대화 카드'))) break
      const e = elements as unknown as Record<string, unknown>
      e.opening = { illustration: c.page, word: c.word }
      // 카드 낱말은 그림의 것(명사) — 「I see a …」, 글 낱말은 품사를 모르므로 낱말을 넣지 않은 문장
      e.talk_card = { question_ko: c.text ? '이 이야기가 좋았나요?' : '이야기에서 무엇을 보았나요?', answer_en: c.text ? 'I like it.' : `I see ${art(c.word)}.` }
      check = await checkBundleAgainstBook(bookId, elements, db)
    }
    const gate = evalOpenBook(elements, { license_ok: openBookRightsOk(b.source, b.license), age_band: b.age_band, illustrations: b.illustrations }, false)
    if (!check.passed) { rows.push({ island, unit: s.unit, title: s.title, bookId, pass: false, why: check.issues }); continue }
    plan.bundles.push({ bookId, title: s.title, island, unit: s.unit, unitNo: s.unitNo, elements, after_sha: bundleSha256(elements) })
    rows.push({ island, unit: s.unit, unitNo: s.unitNo, title: s.title, bookId, source_id: b.source_id, pass: true, gate_left: gate.reasons })
  }
}
const planSha = createHash('sha256').update(JSON.stringify(canon(plan))).digest('hex')
const fails = rows.filter((r) => !r.pass)
const summary = { stories: rows.length, pass: rows.length - fails.length, byIsland: Object.fromEntries([4, 5, 6].map((k) => [k, rows.filter((r) => r.island === k && r.pass).length])), plan_sha: planSha }
fs.writeFileSync(need('out'), JSON.stringify({ summary, rows, plan }, null, 1) + '\n')
console.log(JSON.stringify(summary))
for (const f of fails.slice(0, 20)) console.log(`✗ 섬${f.island} ${f.unit} ${f.title}: ${(f.why as string[]).join(' | ')}`)
if (!args.includes('--commit')) process.exit(0)
if (need('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다: 지금 ${planSha}`); process.exit(2) }
const actor = need('actor')
fs.writeFileSync(need('backup'), JSON.stringify({ plan_sha: planSha, at: new Date().toISOString(), note: '쓰기 전 꾸러미 0행(새 책)', bundles: [] }, null, 1) + '\n')
let n = 0
for (const b of plan.bundles) {
  const { data: ex } = await db.from('play_book_bundles').select('id').eq('book_id', b.bookId).limit(1)
  if (ex?.length) { console.log(`건너뜀(이미 있음) ${b.title}`); continue }
  const r = await savePlayBundle(actor, b.bookId, 0, b.elements as unknown as PlayBookBundleElements, false, db)
  if (!r.bundle) throw new Error(`저장 거절 ${b.title}: ${r.check.issues.join(' | ')} — 멈춤(${n}권 씀)`)
  if (r.bundle.elements_sha256 !== b.after_sha) throw new Error(`저장된 내용이 계획과 다름 ${b.title} — 멈춤`)
  n++
}
console.log(JSON.stringify({ written: n, plan_sha: planSha }))
