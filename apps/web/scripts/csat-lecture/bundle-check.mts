// apps/web/scripts/csat-lecture/bundle-check.mts
//
// **묶음 강의 조각(v2) 검사.** `docs/csat-lecture/SPEC_V2.md` 의 조각을 v1 검사기(validateLecture)로
// 조각마다 돌린다. 조각에 맞지 않는 통강의 조건(큐 수 · 총 길이 · 필수 역할 · 역할 순서 · 오답 전부 덮기 ·
// 「여러분」)만 빼고, 조각 길이(§2) · 여는 말 정답 누설 · 멈춤 accept 범위를 더한다.
// v2 는 「큐마다 지시어」를 요구하지 않는다(지시어는 화면 자리를 실제로 가리킬 때만) — 「여기 N번째 문장」 ↔ 타깃
// 일치(pointing)는 그대로 검사한다. 오답 조각의 함정 이름은 trap-atlas.json 계열 이름(공통 + 그 유형 고유)만 허용한다.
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
import { takeawayOf } from '../../src/lib/csat/takeaway'

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

const BUNDLE = arg('bundle', 'purpose-01')
const CHUNK = arg('chunk', 'D:/workspace/Vocaflow-main-serving/scripts/csat/lecture-drain/chunk-bundle-purpose.json')
const LECTURE = path.resolve(`src/lib/csat/bundles/${BUNDLE}.lecture.json`)
const BUNDLE_JSON = path.resolve(`src/lib/csat/bundles/${BUNDLE}.json`)
const ATLAS = path.resolve('src/lib/csat/trap-atlas.json')

type Short = { r: LectureRole; t: string; p?: number; s: (string | { en: string } | { to: string })[]; tip?: boolean }
type Pause = { after: string; ask: 'pick-sentence' | 'pick-option'; prompt: string; options?: string[]; accept: number | number[] }
type Frag = { cues: Short[]; pauses?: Pause[]; punch?: string }
type ItemFrags = { open?: Frag; transform?: Frag; lures?: Record<string, { long?: Frag; short?: Frag }> }
type LectureFile = { bundle: string; spec: string; refrain?: string; items: Record<string, ItemFrags>; contrast?: Frag }
type ChunkItem = {
  id: string
  answer: number | null
  targets: { analysis: string[]; anchor: string[]; useMap: boolean }
  analysis: {
    measured_ability: string | null
    design_intent: string | null
    evidence_reasoning: string | null
    choices: { n: number; verdict?: string; trap?: string; why_tempting?: string | null; how_to_reject?: string | null; why_correct?: string | null }[]
    procedure: { step: string; on_fail?: string }[]
  }
  source: { stem: string | null; sentences: { k: number; text: string }[]; choices: unknown }
}

const DEFAULT_PAUSE: Record<LectureRole, number> = {
  intro: 500, strategy: 500, structure: 600, evidence: 700, eliminate: 400, trap: 600, vocab: 500, wrapup: 900,
}
/** 조각에 해당하지 않는 통강의 조건 */
const IGNORED = new Set(['cue-count', 'total', 'missing-role', 'role-order', 'eliminate-missing', 'address'])
/** v2 에서 뺀 v1 규칙 — 큐마다 지시어(SPEC_V2 §2) */
const IGNORED_V2 = new Set(['directive'])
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
const ignored = (code: string) => IGNORED.has(code) || ((lec.spec === 'v2' || lec.spec === 'v2.1' || lec.spec === 'v2.2') && IGNORED_V2.has(code)) || (lec.spec === 'v2.2' && (code === 'cue-long' || code === 'sentence-long'))

// ── 함정 이름 고정 어휘 ─────────────────────────────────────────────────────
const CORE_TRAPS = ['어휘 함정', '반대 진술', '무관', '부분 사실', '지문 밖 상식', '주체 역전', '범위 과대', '범위 과소', '인과 역전']
const bundleDef = JSON.parse(fs.readFileSync(BUNDLE_JSON, 'utf8')) as { typeId: string; noStamp?: boolean }
const typeId = bundleDef.typeId
/** 도장 없는 묶음(model.ts noStamp) — 오답 조각에 함정 이름을 요구하지 않고 오히려 금지한다. 이 묶음에만 적용된다 */
const NO_STAMP = bundleDef.noStamp === true
/** 원장 한 줄(기본 · 조건 갈래) — 이 유형 것 */
const TAKE = takeawayOf(typeId)
const TAKE_LINES = new Set(TAKE ? [TAKE.line, TAKE.conditionLine] : [])
const atlas = JSON.parse(fs.readFileSync(ATLAS, 'utf8')) as { traps: { key: string; by_type?: Record<string, number> }[] }
const atlasKeys = new Set(atlas.traps.map((t) => t.key))
/** 어법은 atlas 계열 대신 어법 포인트 고정 어휘를 쓴다(SPEC_V2 §2) — 분석 자료 이름은 문항마다 달라 대조하지 않는다 */
const GRAMMAR_POINTS = ['관계사 선택', '수 일치', '분사 · 준동사', '형용사 · 부사 자리', '대명사 지시 · 수 · 격', '능동 · 수동', '병렬', '동사 자리', '시제 · 조동사']
const IS_GRAMMAR = typeId === 'R-GRAMMAR'
const TRAP_NAMES = IS_GRAMMAR
  ? [...GRAMMAR_POINTS]
  : [...new Set([...CORE_TRAPS, ...atlas.traps.filter((t) => t.by_type?.[typeId]).map((t) => t.key)])]
  .sort((a, b) => b.length - a.length)
const norm = (s: string) => s.replace(/[\s]+/g, '')
/** 조각 글에서 함정 이름을 검사한다 — 「…함정」 앞은 어휘 안의 이름이어야 하고, 분석 자료 이름이 어휘에 있으면 그 이름을 말해야 한다. */
function trapVocabIssues(ko: string, analysisLabel: string | undefined): string[] {
  const out: string[] = []
  const flat = norm(ko)
  if (IS_GRAMMAR) {
    const said = GRAMMAR_POINTS.filter((n) => flat.includes(norm(n)))
    if (said.length !== 1) out.push(`어법 포인트 이름이 ${said.length}개다(고정 어휘에서 정확히 하나)`)
    if (flat.includes('함정')) out.push('어법 오답에 「함정」 이름을 쓰지 않는다(어법 포인트 어휘만)')
    return out
  }
  if (NO_STAMP) {
    const said = TRAP_NAMES.filter((n) => flat.includes(norm(n)))
    if (said.length) out.push(`도장 없는 묶음인데 함정 이름을 말한다: ${said.join(' · ')}`)
    if (flat.includes('함정')) out.push('도장 없는 묶음 오답 조각에 「함정」을 쓰지 않는다')
    return out
  }
  // 한 선지의 함정 이름은 분석 자료 한 곳에서만 온다(지시문 9 §1) — 장면 도장 · 「내가 걸린 곳」 · 다른 오답 보기가 읽는 그 이름
  const names = [...TRAP_NAMES, ...(analysisLabel ? [analysisLabel] : [])].map(norm)
  for (let i = flat.indexOf('함정'); i >= 0; i = flat.indexOf('함정', i + 2)) {
    const upto = flat.slice(0, i + 2) // 「어휘 함정」은 이름 자체가 「함정」으로 끝난다
    const before = flat.slice(0, i)
    if (!names.some((n) => upto.endsWith(n) || before.endsWith(n))) out.push(`함정 이름이 어휘 밖이다 (「…${flat.slice(Math.max(0, i - 10), i + 2)}」)`)
  }
  const said = TRAP_NAMES.filter((n) => flat.includes(norm(n)))
  if (!analysisLabel) {
    if (!said.length) out.push('함정 계열 이름이 없다(어휘 안 이름을 말해야 한다)')
    return out
  }
  const label = norm(analysisLabel)
  if (!flat.includes(label)) out.push(`분석 자료의 함정 이름 「${analysisLabel}」을 말하지 않는다(장면 도장과 같은 이름이어야 한다)`)
  // 다른 계열 이름을 함께 말하면 학습자에게 이름이 둘로 들린다 — 분석 이름 안에 든 말은 빼고 센다
  const rest = flat.split(label).join('')
  const other = TRAP_NAMES.filter((n) => !label.includes(norm(n)) && rest.includes(norm(n)))
  if (other.length) out.push(`분석 자료 이름 「${analysisLabel}」과 다른 함정 이름을 말한다: ${other.join(' · ')}`)
  return out
}

const splitBreaks = (s: string) => s.split('//').map((x) => x.trim()).filter(Boolean)
const BREAK_SEC = 0.5
const breaksOf = (f: Frag) => f.cues.reduce((n, c) => n + c.s.reduce((m, x) => m + (typeof x === 'string' ? x.split('//').length - 1 : 0), 0), 0)

// ── 규격 v2.1 전달 층 검사(SPEC_V2 §5) ─────────────────────────────────
const V21 = lec.spec === 'v2.1'
/** 문장 목록 — 한국어는 . ? ! 로 끊고(쉼 // 도 끊음), 영어 조각은 그 자리의 한 덩어리 */
function sentencesOf(f: Frag): string[] {
  const out: string[] = []
  for (const c of f.cues)
    for (const x of c.s) {
      if (typeof x !== 'string') {
        if ('en' in x) out.push(x.en)
        continue
      }
      for (const part of splitBreaks(x)) out.push(...(part.match(/[^.?!]+[.?!]*/g) ?? []).map((s) => s.trim()).filter(Boolean))
    }
  return out
}
/** 음절 — 한글 음절 · 숫자 한 자씩, 영어 낱말은 두 음절로 친다 */
const syllables = (s: string) => (s.match(/[가-힣0-9]/g)?.length ?? 0) + 2 * (s.match(/[A-Za-z]+(?:'[a-z]+)?/g)?.length ?? 0)
const BELITTLE = [/이걸\s*틀려/, /이것도\s*몰라/, /쉬운\s*문제/, /당연히\s*맞혀야/, /틀리면\s*안\s*돼/]
const flatS = (s: string) => s.replace(/\s+/g, '')
function v21Issues(label: string, kind: string, f: Frag, refrainHere: boolean): string[] {
  const out: string[] = []
  const sents = sentencesOf(f)
  const refrain = lec.refrain ? sentencesOf({ cues: [{ r: 'wrapup', t: 'procedure', s: [lec.refrain] }] }) : []
  let body = sents
  if (refrainHere) {
    if (!refrain.length) out.push('후렴(refrain)이 정해지지 않았다')
    else if (flatS(sents.slice(-refrain.length).join(' ')) !== flatS(refrain.join(' '))) out.push('후렴이 조각 끝에 글자 그대로 없다')
    else body = sents.slice(0, -refrain.length)
  }
  if (!f.punch) out.push('한 방(punch)이 없다')
  else {
    if (flatS(body.at(-1) ?? '') !== flatS(f.punch)) out.push(`마지막 문장(「${body.at(-1) ?? ''}」)이 한 방이 아니다`)
    const n = syllables(f.punch)
    if (n > 16) out.push(`한 방 ${n}음절 — 12음절 안팎`)
  }
  const ko = sents.filter((s) => /[가-힣]/.test(s))
  const avg = ko.length ? ko.reduce((a, s) => a + syllables(s), 0) / ko.length : 0
  if (avg > 15) out.push(`평균 문장 ${avg.toFixed(1)}음절 — 15 이하`)
  const asks = sents.filter((s) => s.endsWith('?')).length
  if (asks > 2) out.push(`되묻기 ${asks}회 — 조각당 2회까지`)
  f.cues.forEach((c, i) => {
    if (!c.tip) return
    const here = [c, f.cues[i + 1]].filter(Boolean).some((x) => x!.s.some((y) => typeof y === 'string' && y.includes('단,')))
    if (!here) out.push(`c${i + 1} 요령 문장 뒤에 「단,」이 없다`)
  })
  if (kind === 'contrast' && !sents.some((s) => s.includes('단,'))) out.push('대조 조각에 요령의 조건(「단,」)이 없다')
  const all = sents.join(' ')
  for (const re of BELITTLE) if (re.test(all)) out.push(`깎아내리는 말(${re.source})`)
  return out.map((m) => `${label}: v2.1 ${m}`)
}

// ── 규격 v2.2 전달 층 검사(SPEC_V2 §5 · 지시문 4B §5) ─────────────────
const V22 = lec.spec === 'v2.2'
/** v2.2 길이(4B §3) — 쉼 포함 초 */
const RANGE_V22: Record<string, [number, number]> = {
  open: [30, 45], transform: [50, 75], 'lure-long': [40, 60], 'lure-short': [12, 20], contrast: [60, 90],
}
const CUE_SEC_V22 = 35
const SENT_V22 = 45
/** 요령 뒤 조건 문장 표지 */
const CONDITION = /단,|근데|다만|그게 항상|항상 되느냐|경우에는|그럴 땐|그럴 때/
/** 금지 낱말 — 실존 강사 · 채널 · 구호 · 단정 예측 · 수치 과장 */
/** 지시문 5 §1 — 뜻이 흐린 「나가요」 */
const BANNED_V22 = [/나가요|나가는\s*거|나가지|나가$/, /김지영/, /영어는\s*V/, /V\s*김/, /무조건/, /\d+\s*%/, /퍼센트/, /프로\s*(?:나와|맞)/]
function v22Issues(label: string, kind: string, f: Frag, refrainHere: boolean): string[] {
  const out: string[] = []
  const sents = sentencesOf(f)
  if (refrainHere) {
    const refrain = lec.refrain ? sentencesOf({ cues: [{ r: 'wrapup', t: 'procedure', s: [lec.refrain] }] }) : []
    if (!refrain.length) out.push('후렴(refrain)이 정해지지 않았다')
    else if (flatS(sents.slice(-refrain.length).join(' ')) !== flatS(refrain.join(' ')) && !(TAKE && flatS(sents.join(' ')).endsWith(flatS(TAKE.conditionLine)))) out.push('후렴이 조각 끝에 글자 그대로 없다') // 조건 갈래 맺음(19:45 ㉮)도 맺음
  }
  const asks = sents.filter((s) => s.endsWith('?')).length
  const [lo, hi] = kind === 'lure-short' ? [1, 3] : [3, 5]
  if (asks < lo || asks > hi) out.push(`되묻기 ${asks}회 — ${lo}~${hi}`)
  const all = sents.join(' ')
  if (kind === 'lure-long') {
    if (!/「[^」]+」/.test(all)) out.push('속말 인용(「 」)이 없다')
    if (!all.includes('출제자')) out.push('출제자 호명이 없다')
  }
  const plead = (all.replace(/진짜\s*동사/g, "").match(/제발|진짜/g) ?? []).length
  if (plead > 1) out.push(`「제발」「진짜」 ${plead}회 — 조각당 1회까지`)
  f.cues.forEach((c, i) => {
    if (!c.tip) return
    const here = [c, f.cues[i + 1]].filter(Boolean).some((x) => x!.s.some((y) => typeof y === 'string' && CONDITION.test(y)))
    if (!here) out.push(`c${i + 1} 요령 뒤 조건 문장이 없다`)
  })
  if (kind === 'contrast' && !CONDITION.test(all)) out.push('대조 조각에 요령의 조건 문장이 없다')
  for (const s of sents) if (/[가-힣]/.test(s) && syllables(s) > SENT_V22) out.push(`한 문장 ${syllables(s)}음절 — ${SENT_V22} 초과`)
  for (const re of [...BELITTLE, ...BANNED_V22]) if (re.test(all)) out.push(`금지 낱말(${re.source})`)
  return out.map((m) => `${label}: v2.2 ${m}`)
}

const problems: string[] = []
const lines: string[] = []
let anyKoAddress = false

function expand(id: string, f: Frag, sentenceCount: number) {
  const raw: string[] = []
  // 큐 안 시점 표시({ to }) 자리에서 나눈다 — load.ts splitAtMarks 와 같은 규칙
  const cues: LectureCue[] = []
  const rawOf: number[] = []
  f.cues.forEach((c, i) => {
    const pieces: { t: string; segs: LectureSegment[] }[] = [{ t: c.t, segs: [] }]
    for (const x0 of c.s) {
      // 원장 한 줄(맺음)은 글자 그대로 둬야 한다(takeaway 테스트) — 그 안의 But · this 같은 낱말은 낭독 표기 검사에서 뺀다
      const x = typeof x0 === 'string' && TAKE_LINES.has(x0.trim()) ? x0.replace(/[A-Za-z]+/g, '영') : x0
      if (typeof x === 'string') pieces.at(-1)!.segs.push(...splitBreaks(x).map((text) => ({ lang: 'ko-KR' as const, text })))
      else if ('en' in x) pieces.at(-1)!.segs.push({ lang: 'en-US', text: x.en })
      else if (pieces.at(-1)!.segs.length) pieces.push({ t: x.to, segs: [] })
      else pieces.at(-1)!.t = x.to
    }
    const ps = pieces.filter((p) => p.segs.length)
    ps.forEach((p, j) => {
      for (const g of p.segs) if (g.lang === 'ko-KR') for (const m of rawNumeralIssues(g.text)) raw.push(`c${i + 1} raw-numeral ${m}`)
      const n = cues.length + 1
      cues.push({
        id: `c${n}`,
        order: n,
        role: c.r,
        target: p.t.startsWith('sentence:') ? { kind: 'anchor', id: p.t } : { kind: 'analysis', id: p.t },
        segments: speakSegments(p.segs),
        est_sec: 0,
        pause_after_ms: j < ps.length - 1 ? 0 : c.p ?? DEFAULT_PAUSE[c.r] ?? 500,
      })
      rawOf.push(i)
    })
  })
  const lecture: Lecture = withComputedTimes({ item_id: id, version: 1, total_sec_est: 0, generated_by: 'bundle-check', rubric_score: 0, cues: withFocus(cues, sentenceCount) })
  return { lecture, raw, rawOf }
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

function check(label: string, kind: string, f: Frag | undefined, ctxItems: ChunkItem[], trapLabel?: string) {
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
  const { lecture, raw, rawOf } = expand(base.id, f, base.targets.useMap ? base.targets.anchor.length : 0)
  const v = validateLecture(lecture, ctx)
  for (const r of raw) problems.push(`${label}: ${r}`)
  // 큐 안 시점 표시로 나뉜 앞 조각은 쉼 0 이 정상이다(load.ts 와 같다)
  const splitIds = new Set(lecture.cues.filter((c, k) => rawOf[k] === rawOf[k + 1]).map((c) => c.id))
  for (const i of v.issues) if (!ignored(i.code) && !(i.code === 'pause' && i.cue && splitIds.has(i.cue))) problems.push(`${label}: ${i.code}${i.cue ? ` ${i.cue}` : ''} — ${i.msg}`)
  for (const c of f.cues) if (!ROLE_OF[kind].includes(c.r)) problems.push(`${label}: 역할 ${c.r} 은 ${kind} 조각에 맞지 않는다`)
  if (kind === 'contrast') for (const c of f.cues) if (c.t !== 'procedure') problems.push(`${label}: contrast 타깃은 procedure 여야 한다 (${c.t})`)
  const ko = lecture.cues.flatMap((c) => c.segments.filter((g) => g.lang === 'ko-KR').map((g) => g.text)).join(' ')
  if (ko.includes('여러분')) anyKoAddress = true
  if (kind.startsWith('lure')) for (const m of trapVocabIssues(ko, trapLabel)) problems.push(`${label}: ${m}`)
  if (V21) problems.push(...v21Issues(label, kind, f, kind === 'contrast' || kind === 'transform'))
  if (V22) {
    problems.push(...v22Issues(label, kind, f, kind === 'contrast' || kind === 'transform'))
    // 원 큐 하나 35초까지(나뉜 큐 합)
    const per = new Map<number, number>()
    lecture.cues.forEach((c, k) => per.set(rawOf[k], (per.get(rawOf[k]) ?? 0) + estimateSec(c.segments)))
    for (const [i, s] of per) if (s > CUE_SEC_V22) problems.push(`${label}: v2.2 c${i + 1} ${s.toFixed(1)}초 — ${CUE_SEC_V22}초 초과`)
  }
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
  const ids = new Set(f.cues.map((_, i) => `c${i + 1}`))
  const n = base.source.sentences.length
  for (const p of pauses) {
    if (!ids.has(p.after) || p.after === `c${f.cues.length}`) problems.push(`${label}: 멈춤 after ${p.after} 가 큐 사이가 아니다`)
    if (p.ask === 'pick-sentence') {
      const acc = Array.isArray(p.accept) ? p.accept : [p.accept]
      if (!acc.length || acc.some((k) => !Number.isInteger(k) || k < 0 || k >= n)) problems.push(`${label}: pick-sentence accept 범위 밖 (0~${n - 1})`)
    } else if (p.ask === 'pick-option') {
      const k = p.accept as number
      if (!p.options || p.options.length < 2 || !Number.isInteger(k) || k < 0 || k >= p.options.length) problems.push(`${label}: pick-option accept 범위 밖`)
    } else problems.push(`${label}: 모르는 멈춤 ${String((p as { ask: string }).ask)}`)
  }
  // 길이 — 쉼 포함
  const sec = Math.round((lecture.cues.reduce((a, c) => a + estimateSec(c.segments), 0) + lecture.cues.reduce((a, c) => a + c.pause_after_ms, 0) / 1000 + breaksOf(f) * BREAK_SEC) * 10) / 10
  const [lo, hi] = (V22 ? RANGE_V22 : RANGE)[kind]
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
  const distractors = (it.analysis.choices ?? []).filter((c) => c.verdict === 'distractor')
  const wrong = distractors.map((c) => String(c.n))
  for (const c of distractors) {
    const n = String(c.n)
    check(`${id} lure ${n} long`, 'lure-long', fr.lures?.[n]?.long, [it], c.trap)
    check(`${id} lure ${n} short`, 'lure-short', fr.lures?.[n]?.short, [it], c.trap)
  }
  for (const n of Object.keys(fr.lures ?? {})) if (!wrong.includes(n)) problems.push(`${id}: ${n}번은 오답이 아니다`)
}
check('contrast', 'contrast', lec.contrast, studyIds.map((id) => byId.get(id)!).filter(Boolean))
if (V22) {
  // 지시문 7 §1 — 후렴 = 가져갈 한 줄: 두 마디(본질 · 방법), 마디마다 16음절 안팎 · 「~를 아니까」 묶음당 두 번까지(5 §1-2)
  const parts = (lec.refrain ?? '').split(/(?<=[.。])\s+/).filter(Boolean)
  if (parts.length !== 2) problems.push(`전체: 후렴 ${parts.length}마디 — 본질 · 방법 두 마디`)
  // 후렴이 원장 한 줄이면 길이는 원장이 정한다(19:45 — 맺음 = 원장 한 줄 글자 그대로)
  for (const [k, part] of TAKE_LINES.has(lec.refrain ?? '') ? [] : parts.entries()) {
    const rs = syllables(part)
    if (rs > 20) problems.push(`전체: 후렴 ${k + 1}마디 ${rs}음절 — 16 안팎`)
  }
  const knows = (JSON.stringify(lec).match(/(?:을|를|걸|건)\s*아니까/g) ?? []).length
  if (knows > 2) problems.push(`전체: v2.2 「~를 아니까」 ${knows}회 — 묶음당 두 번까지`)
}
if (!anyKoAddress) problems.push('전체: 학습자를 「여러분」으로 부르지 않는다')
// ── M5 강의 지침(docs/csat-learner/method/M5_LECTURE_GUIDE.md ★ 19:25 · 19:45) — 경고가 아니라 실패 ──
{
  const LEDGER = JSON.parse(fs.readFileSync(path.resolve('src/lib/csat/method/ledger/criteria.json'), 'utf8')) as {
    types: Record<string, { method?: { step: string; say: string }[]; entry?: { branches?: { then_method_index: number[] }[]; otherwise?: { then_method_index: number[] } }; takeaway?: { provisional?: boolean; shown_as?: string } }>
  }
  const ledgerType = LEDGER.types[typeId]
  const method = ledgerType?.method ?? []
  const SAYS = method.map((m) => m.say)
  const ORDERS = [...(ledgerType?.entry?.branches ?? []).map((b) => b.then_method_index), ledgerType?.entry?.otherwise?.then_method_index ?? []].filter((o) => o.length)
  const JARGON: [string, RegExp][] = [
    ['성분', /성분/],
    ['축', /(?<![가-힣])축(?:이|을|은|의|에|으로|과|도|만)?(?![가-힣])|(?<![가-힣])축\s*문장/],
    ['역접', /역접/],
    ['대조·부정 말', /대조\s*[·ㆍ]?\s*부정\s*말|대조\s*말|부정\s*말/],
    ['대응', /대응/],
    ['층위', /층위/],
    ['한 층 위', /한\s*층\s*위/],
    ['경우예요', /경우(?:예요|이에요|다(?![가-힣]))/],
    ['모양', /모양/],
    ['표지', /표지/],
  ]
  const strs = (f: Frag | undefined) => (f?.cues ?? []).flatMap((c) => c.s.filter((x): x is string => typeof x === 'string'))
  const flat = (s: string) => s.replace(/\s+/g, '')
  const frags: [string, Frag | undefined][] = []
  const trapOf = new Map<string, string>() // 분석 자료 함정 이름(장면 도장과 같은 이름) 안의 낱말은 분석 용어 검사에서 뺀다
  for (const [id, fr] of Object.entries(lec.items)) {
    frags.push([`${id} open`, fr.open], [`${id} transform`, fr.transform])
    for (const [n, l] of Object.entries(fr.lures ?? {})) { const tn = byId.get(id)?.analysis.choices?.find((c) => String(c.n) === n)?.trap; trapOf.set(`${id} lure ${n}`, tn ?? ''); frags.push([`${id} lure ${n} long`, l.long], [`${id} lure ${n} short`, l.short]) }
  }
  frags.push(['contrast', lec.contrast])
  for (const [label, f] of frags) {
    const tn = trapOf.get(label.replace(/ (long|short)$/, '')) ?? ''
    const ko = strs(f).filter((s) => !TAKE_LINES.has(s.trim())).join(' ').split(tn || '0000').join(' ')
    for (const [name, re] of JARGON) if (re.test(ko)) problems.push(`${label}: M5 분석 용어 「${name}」`)
  }
  /** 걸음 이름이 글에 처음 나오는 차례 */
  const saysIn = (text: string) =>
    SAYS.map((s, i) => ({ i, at: flat(text).indexOf(flat(s)) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at).map((x) => x.i)
  const isSubseq = (xs: number[], ys: number[]) => { let j = 0; for (const y of ys) if (y === xs[j]) j++; return j === xs.length }
  const fitOf = (id: string) => {
    const p = path.resolve('../../scripts/csat/method/m5/fit', `${id.split('#')[0]}.json`)
    if (!fs.existsSync(p)) return null
    return (JSON.parse(fs.readFileSync(p, 'utf8')) as { items: Record<string, { fit: string }> }).items[id] ?? null
  }
  const ids = Object.keys(lec.items)
  for (const [k, id] of ids.entries()) {
    const fr = lec.items[id]
    const tr = strs(fr.transform)
    const text = tr.filter((s) => !TAKE_LINES.has(s.trim())).join(' ')
    const got = saysIn(text)
    if (SAYS.length && !got.length) problems.push(`${id} transform: M5 걸음 이름(say)이 하나도 없다 (${SAYS.join(' · ')})`)
    else if (ORDERS.length && got.length && !ORDERS.some((o) => isSubseq(got, o))) problems.push(`${id} transform: M5 걸음 순서 ${got.map((i) => SAYS[i]).join(' → ')} 가 원장 갈래 순서와 다르다`)
    // 원장 걸음 문장 낭독 — 끝 「다.」를 뗀 앞머리 12자
    for (const m of method) {
      const stem = flat(m.step.replace(/다\.?\s*$/, '')).slice(0, 12)
      if (stem.length >= 8 && flat(tr.filter((s) => !TAKE_LINES.has(s.trim())).join(' ')).includes(stem)) problems.push(`${id} transform: M5 원장 걸음 문장 낭독 「${m.step.slice(0, 20)}…」`)
    }
    const last = (tr.at(-1) ?? '').trim()
    const fit = fitOf(id)
    if (TAKE) {
      if (!TAKE_LINES.has(last)) problems.push(`${id} transform: M5 맺음이 원장 한 줄이 아니다`)
      else if (fit?.fit === '조건 밖' && last !== TAKE.conditionLine) problems.push(`${id} transform: M5 조건 밖 문항인데 맺음이 조건 갈래 한 줄이 아니다`)
      else if (fit && fit.fit !== '조건 밖' && last !== TAKE.line) problems.push(`${id} transform: M5 조건 갈래 아닌 문항인데 맺음이 조건 갈래 한 줄이다`)
    }
    // 통념 숫자(어림 · 「기출 …」)는 묶음 첫 문항 여는 말에서 한 번만
    const myth = strs(fr.open).filter((s) => /기출/.test(s) && /(열에|가운데|한 번도|문항 중)/.test(s))
    if (k > 0 && myth.length) problems.push(`${id} open: M5 통념 숫자는 묶음 첫 문항에서 한 번만 (「${myth[0].slice(0, 24)}…」)`)
    for (const s of [...strs(fr.open), ...strs(fr.transform)]) if (/\d|퍼센트|%/.test(s.replace(/\{[^}]*\}/g, ''))) problems.push(`${id}: M5 숫자는 어림 한글로 (「${s.slice(0, 20)}…」)`)
  }
  // 회차 안 되풀이 — 두 문항 open · transform 에 같은 문장(15자 이상)
  const seen = new Map<string, string>()
  for (const id of ids) {
    const fr = lec.items[id]
    for (const s of [...strs(fr.open), ...strs(fr.transform)].flatMap((x) => x.split(/(?<=[.?!])\s+|\s*\/\/\s*/))) {
      const key = s.trim().replace(/[\s.?!,]+$/, '')
      if ([...key].length < 15 || TAKE_LINES.has(s.trim()) || [...TAKE_LINES].some((l) => l.includes(key))) continue
      if (seen.has(key) && seen.get(key) !== id) problems.push(`${id}: M5 다른 문항과 같은 문장 「${key.slice(0, 24)}…」`)
      else seen.set(key, id)
    }
  }
  // 대조 — 두 문항이 같은 걸음으로 풀린다를 걸음 이름으로
  const ct = strs(lec.contrast).filter((s) => !TAKE_LINES.has(s.trim())).join(' ')
  if (SAYS.length && !saysIn(ct).length) problems.push(`contrast: M5 같은 걸음을 걸음 이름(say)으로 말하지 않는다 (${SAYS.join(' · ')})`)
}
// 지시문 6 §3 — 대조 표시(marks)의 자리가 그 낱말이 든 문장인가(메모 속 영어 낱말이 그 문장 원문에 있어야 한다)
{
  const marks = (JSON.parse(fs.readFileSync(BUNDLE_JSON, 'utf8')) as { contrast?: { marks?: { item: string; at: number; note: string }[] } }).contrast?.marks ?? []
  for (const m of marks) {
    const words = m.note.match(/[A-Za-z][A-Za-z'-]+/g) ?? []
    const src = byId.get(m.item)?.source.sentences.find((s) => s.k === m.at)?.text
    if (!src) problems.push(`대조 표시 ${m.item}@${m.at}: 그 문장이 원문에 없다`)
    else if (words.length && !words.some((w) => new RegExp(`\\b${w}`, 'i').test(src))) {
      const right = byId.get(m.item)?.source.sentences.filter((s) => words.some((w) => new RegExp(`\\b${w}`, 'i').test(s.text))).map((s) => s.k)
      problems.push(`대조 표시 ${m.item}@${m.at}: 「${words.join(' ')}」 가 그 문장에 없다(든 문장: ${right?.join(', ') || '없음'})`)
    }
  }
}

console.log(lines.join('\n'))
if (problems.length) {
  console.log(`\n문제 ${problems.length}건`)
  for (const p of problems) console.log(' · ' + p)
  process.exit(1)
}
console.log('\n문제 0건')
