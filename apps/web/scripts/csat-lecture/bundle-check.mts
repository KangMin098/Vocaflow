// apps/web/scripts/csat-lecture/bundle-check.mts
//
// **묶음 강의 조각(v2) 검사.** `docs/csat-lecture/SPEC_V2.md` 의 조각을 v1 검사기(validateLecture)로
// 조각마다 돌린다. 조각에 맞지 않는 통강의 조건(큐 수 · 총 길이 · 필수 역할 · 역할 순서 · 오답 전부 덮기 ·
// 「여러분」)만 빼고, 조각 길이(§2) · 여는 말 정답 누설 · 멈춤 accept 범위를 더한다.
//
//   npx tsx scripts/csat-lecture/bundle-check.mts [--bundle purpose-01] [--chunk <청크 json 경로>]
//
// 원문은 검사에만 쓴다 — 출력은 위치와 수만 말한다.

import fs from 'node:fs'
import path from 'node:path'

import { withFocus } from '../../src/lib/csat/lecture/focus'
import { estimateSec, rawNumeralIssues, speakSegments } from '../../src/lib/csat/lecture/speakable'
import type { Lecture, LectureCue, LectureRole, LectureSegment } from '../../src/lib/csat/lecture/types'
import { validateLecture, withComputedTimes } from '../../src/lib/csat/lecture/validate'

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

const BUNDLE = arg('bundle', 'purpose-01')
const CHUNK = arg('chunk', 'D:/workspace/Vocaflow-main-serving/scripts/csat/lecture-drain/chunk-bundle-purpose.json')
const LECTURE = path.resolve(`src/lib/csat/bundles/${BUNDLE}.lecture.json`)

type Short = { r: LectureRole; t: string; p?: number; s: (string | { en: string })[] }
type Pause = { after: string; ask: 'pick-sentence' | 'pick-option'; prompt: string; options?: string[]; accept: number | number[] }
type Frag = { cues: Short[]; pauses?: Pause[] }
type ItemFrags = { open?: Frag; transform?: Frag; lures?: Record<string, { long?: Frag; short?: Frag }> }
type LectureFile = { bundle: string; spec: string; items: Record<string, ItemFrags>; contrast?: Frag }
type ChunkItem = {
  id: string
  answer: number | null
  targets: { analysis: string[]; anchor: string[]; useMap: boolean }
  analysis: {
    measured_ability: string | null
    design_intent: string | null
    evidence_reasoning: string | null
    choices: { n: number; verdict?: string; why_tempting?: string | null; how_to_reject?: string | null; why_correct?: string | null }[]
    procedure: { step: string; on_fail?: string }[]
  }
  source: { stem: string | null; sentences: { k: number; text: string }[]; choices: unknown }
}

const DEFAULT_PAUSE: Record<LectureRole, number> = {
  intro: 500, strategy: 500, structure: 600, evidence: 700, eliminate: 400, trap: 600, vocab: 500, wrapup: 900,
}
/** 조각에 해당하지 않는 통강의 조건 */
const IGNORED = new Set(['cue-count', 'total', 'missing-role', 'role-order', 'eliminate-missing', 'address'])
/** SPEC_V2 §2 — 쉼 포함 초 */
const RANGE: Record<string, [number, number]> = {
  open: [15, 30], transform: [30, 60], 'lure-long': [25, 45], 'lure-short': [8, 18], contrast: [45, 90],
}
const ROLE_OF: Record<string, LectureRole[]> = {
  open: ['intro'], transform: ['evidence'], 'lure-long': ['eliminate', 'trap'], 'lure-short': ['eliminate', 'trap'], contrast: ['wrapup'],
}
const KO_NUM: Record<number, string> = { 1: '일', 2: '이', 3: '삼', 4: '사', 5: '오' }

const lec = JSON.parse(fs.readFileSync(LECTURE, 'utf8')) as LectureFile
const chunk = JSON.parse(fs.readFileSync(CHUNK, 'utf8')) as { items: ChunkItem[] }
const byId = new Map(chunk.items.map((i) => [i.id, i]))
const clean = (s: string | null | undefined) => (s ?? '').trim()

const problems: string[] = []
const lines: string[] = []
let anyKoAddress = false

function expand(id: string, f: Frag, sentenceCount: number) {
  const raw: string[] = []
  const cues: LectureCue[] = f.cues.map((c, i) => {
    const segs: LectureSegment[] = c.s.map((x) => (typeof x === 'string' ? { lang: 'ko-KR' as const, text: x } : { lang: 'en-US' as const, text: x.en }))
    for (const g of segs) if (g.lang === 'ko-KR') for (const m of rawNumeralIssues(g.text)) raw.push(`c${i + 1} raw-numeral ${m}`)
    return {
      id: `c${i + 1}`,
      order: i + 1,
      role: c.r,
      target: c.t.startsWith('sentence:') ? { kind: 'anchor', id: c.t } : { kind: 'analysis', id: c.t },
      segments: speakSegments(segs),
      est_sec: 0,
      pause_after_ms: c.p ?? DEFAULT_PAUSE[c.r] ?? 500,
    }
  })
  const lecture: Lecture = withComputedTimes({ item_id: id, version: 1, total_sec_est: 0, generated_by: 'bundle-check', rubric_score: 0, cues: withFocus(cues, sentenceCount) })
  return { lecture, raw }
}

function ctxFor(it: ChunkItem) {
  const chs = it.analysis.choices ?? []
  return {
    targets: it.targets,
    answer: it.answer,
    wrongChoices: chs.filter((c) => c.verdict === 'distractor').map((c) => c.n),
    hasTrapLabels: false,
    hasVocab: false,
    analysisTexts: [
      it.analysis.measured_ability, it.analysis.design_intent, it.analysis.evidence_reasoning,
      ...chs.flatMap((c) => [c.why_correct, c.why_tempting, c.how_to_reject]),
      ...it.analysis.procedure.flatMap((p) => [p.step, p.on_fail]),
    ].map(clean).filter(Boolean),
    sourceTexts: [
      clean(it.source.stem), ...it.source.sentences.map((s) => s.text),
      ...(Array.isArray(it.source.choices) ? (it.source.choices as unknown[]).map((x) => String(x)) : []),
    ].filter(Boolean),
  }
}

function check(label: string, kind: string, f: Frag | undefined, ctxItems: ChunkItem[]) {
  if (!f?.cues?.length) {
    problems.push(`${label}: 조각이 없다`)
    return
  }
  if (f.cues.length > 5) problems.push(`${label}: 큐 ${f.cues.length}개 — 1~5 밖`)
  const base = ctxItems[0]
  // contrast 는 두 문항 원문 · 분석을 모두 대 본다
  const ctx = ctxFor(base)
  for (const extra of ctxItems.slice(1)) {
    const e = ctxFor(extra)
    ctx.analysisTexts.push(...e.analysisTexts)
    ctx.sourceTexts.push(...e.sourceTexts)
  }
  const { lecture, raw } = expand(base.id, f, base.targets.useMap ? base.targets.anchor.length : 0)
  const v = validateLecture(lecture, ctx)
  for (const r of raw) problems.push(`${label}: ${r}`)
  for (const i of v.issues) if (!IGNORED.has(i.code)) problems.push(`${label}: ${i.code}${i.cue ? ` ${i.cue}` : ''} — ${i.msg}`)
  for (const c of f.cues) if (!ROLE_OF[kind].includes(c.r)) problems.push(`${label}: 역할 ${c.r} 은 ${kind} 조각에 맞지 않는다`)
  if (kind === 'contrast') for (const c of f.cues) if (c.t !== 'procedure') problems.push(`${label}: contrast 타깃은 procedure 여야 한다 (${c.t})`)
  const ko = lecture.cues.flatMap((c) => c.segments.filter((g) => g.lang === 'ko-KR').map((g) => g.text)).join(' ')
  if (ko.includes('여러분')) anyKoAddress = true
  if (kind === 'contrast' && /번째\s*문장|첫\s*문장/.test(ko)) problems.push(`${label}: contrast 에 문장 번호(문항 사실)가 있다`)
  if (kind === 'open') {
    if (/정답/.test(ko)) problems.push(`${label}: 여는 말이 「정답」을 말한다`)
    if (base.answer != null && new RegExp(`(?:^|[\\s,.])${KO_NUM[base.answer]} 번(?!째)`).test(ko)) problems.push(`${label}: 여는 말이 정답 번호를 말한다`)
    if (/번째\s*문장|첫\s*문장/.test(ko)) problems.push(`${label}: 여는 말이 문장 자리를 말한다`)
  }
  // 멈춤
  const pauses = f.pauses ?? []
  if (pauses.length && kind !== 'open' && kind !== 'transform') problems.push(`${label}: 멈춤은 open · transform 에만`)
  if (pauses.length > 1) problems.push(`${label}: 멈춤 ${pauses.length}개 — 하나까지`)
  const ids = new Set(lecture.cues.map((c) => c.id))
  const n = base.source.sentences.length
  for (const p of pauses) {
    if (!ids.has(p.after) || p.after === lecture.cues.at(-1)?.id) problems.push(`${label}: 멈춤 after ${p.after} 가 큐 사이가 아니다`)
    if (p.ask === 'pick-sentence') {
      const acc = Array.isArray(p.accept) ? p.accept : [p.accept]
      if (!acc.length || acc.some((k) => !Number.isInteger(k) || k < 0 || k >= n)) problems.push(`${label}: pick-sentence accept 범위 밖 (0~${n - 1})`)
    } else if (p.ask === 'pick-option') {
      const k = p.accept as number
      if (!p.options || p.options.length < 2 || !Number.isInteger(k) || k < 0 || k >= p.options.length) problems.push(`${label}: pick-option accept 범위 밖`)
    } else problems.push(`${label}: 모르는 멈춤 ${String((p as { ask: string }).ask)}`)
  }
  // 길이 — 쉼 포함
  const sec = Math.round((lecture.cues.reduce((a, c) => a + estimateSec(c.segments), 0) + lecture.cues.reduce((a, c) => a + c.pause_after_ms, 0) / 1000) * 10) / 10
  const [lo, hi] = RANGE[kind]
  if (sec < lo || sec > hi) problems.push(`${label}: ${sec}초 — ${lo}~${hi} 밖`)
  lines.push(`${label.padEnd(28)} ${String(sec).padStart(5)}초 · 큐 ${f.cues.length}`)
}

const studyIds = Object.keys(lec.items)
for (const id of studyIds) {
  const it = byId.get(id)
  if (!it) {
    problems.push(`${id}: 청크에 없다`)
    continue
  }
  const fr = lec.items[id]
  check(`${id} open`, 'open', fr.open, [it])
  check(`${id} transform`, 'transform', fr.transform, [it])
  const wrong = (it.analysis.choices ?? []).filter((c) => c.verdict === 'distractor').map((c) => String(c.n))
  for (const n of wrong) {
    check(`${id} lure ${n} long`, 'lure-long', fr.lures?.[n]?.long, [it])
    check(`${id} lure ${n} short`, 'lure-short', fr.lures?.[n]?.short, [it])
  }
  for (const n of Object.keys(fr.lures ?? {})) if (!wrong.includes(n)) problems.push(`${id}: ${n}번은 오답이 아니다`)
  for (const [kind, f] of [['lure', fr.lures], ['open', fr.open], ['transform', fr.transform]] as const) void kind, void f
}
check('contrast', 'contrast', lec.contrast, studyIds.map((id) => byId.get(id)!).filter(Boolean))
if (!anyKoAddress) problems.push('전체: 학습자를 「여러분」으로 부르지 않는다')

console.log(lines.join('\n'))
if (problems.length) {
  console.log(`\n문제 ${problems.length}건`)
  for (const p of problems) console.log(' · ' + p)
  process.exit(1)
}
console.log('\n문제 0건')
