// apps/web/scripts/csat-lecture/item-check.mts
//
// **문항 단위 검사(지시 10 · P1).** 규격: docs/csat-learner/SCENE_DATA_SPEC.md (spec "item-v1").
// 묶음 검사기(bundle-check.mts)를 문항 하나로 넓힌 것 — 대조 조각은 보지 않는다. DB 를 읽거나 쓰지 않는다.
//
//   npx tsx scripts/csat-lecture/item-check.mts --file src/lib/csat/items/2026.json --source ../../scripts/csat/case-line/item-sample/input.json [--id 2026#18]
//
// --source 는 case-line-export.mts 형식(문항 · 결속 · 지문 문장 · 선지 · 정답 · locus · choice_analysis)이다.
// 원문은 검사에만 쓴다 — 출력은 위치와 수만 말한다(지문 8낱말 이상은 찍지 않는다).

import fs from 'node:fs'
import path from 'node:path'

import { estimateSec } from '../../src/lib/csat/lecture/speakable'
import type { LectureSegment } from '../../src/lib/csat/lecture/types'
import { TAKEAWAYS } from '../../src/lib/csat/takeaway'

function arg(name: string, fallback = ''): string {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}

type Seg = string | { en: string } | { to: string }
type Short = { r: string; t: string; p?: number; s: Seg[]; tip?: boolean }
type Frag = { cues: Short[]; pauses?: { accept: number | number[] }[] }
type Pair = { from: string; to: string; k: string; kind?: string; keep?: string }
type ItemEntry = {
  type_id: string
  analysis_version: number
  passage_sha: string
  note: {
    evidence: number[]
    support?: number[]
    accept_evidence?: number[]
    lureSpots?: Record<string, number[]>
    lureHow?: Record<string, string>
    pairs?: { answer: Pair[]; lures?: Record<string, Pair[]> }
    [k: string]: unknown
  }
  case_line: { cue: string; evidence: number[]; quotes: string[] } | null
  lecture: { spec: string; open: Frag; transform: Frag; lures: Record<string, { long: Frag; short: Frag }> } | null
}
type ItemFile = { exam: string; spec: string; items: Record<string, ItemEntry> }
type Source = {
  id: string
  type_id: string
  bind: { analysis_id: string; version: number; passage_sha: string }
  sentences: { k: number; text: string }[]
  choices: unknown
  answer: number | null
  locus: { sentence_index: number[]; quote: string | null }
  choice_analysis: { n: number; trap?: string; verdict?: string }[] | null
}

const FILE = path.resolve(arg('file'))
const SOURCE = path.resolve(arg('source'))
const ONLY = arg('id')
if (!arg('file') || !arg('source')) throw new Error('--file · --source 필요')
const file = JSON.parse(fs.readFileSync(FILE, 'utf8')) as ItemFile
const sources = new Map((JSON.parse(fs.readFileSync(SOURCE, 'utf8')) as { items: Source[] }).items.map((s) => [s.id, s]))

// ── 고정 어휘 ──────────────────────────────────────────────────────────
const CORE_TRAPS = ['어휘 함정', '반대 진술', '무관', '부분 사실', '지문 밖 상식', '주체 역전', '범위 과대', '범위 과소', '인과 역전']
const ATLAS = JSON.parse(fs.readFileSync(path.resolve('src/lib/csat/trap-atlas.json'), 'utf8')) as { traps: { key: string; by_type?: Record<string, number> }[] }
const BELITTLE = [/이걸\s*틀려/, /이것도\s*몰라/, /쉬운\s*문제/, /당연히\s*맞혀야/, /틀리면\s*안\s*돼/]
const BANNED = [/나가요|나가는\s*거|나가지|나가$/, /김지영/, /영어는\s*V/, /V\s*김/, /무조건/, /\d+\s*%/, /퍼센트/, /프로\s*(?:나와|맞)/, /얘들아/]
/** 단독 문항 길이(쉼 포함 초) — 대조 조각 없음. 하한은 금표본 심사(2026-12-05) 뒤 낮춤: 채우기 문장을 빼면 오답 긴 판 25~32초 · 짧은 판 6~10초가 실제 내용 길이였다(SCENE_DATA_SPEC §4) */
const RANGE: Record<string, [number, number]> = { open: [25, 45], transform: [50, 75], 'lure-long': [24, 60], 'lure-short': [5, 20] }
const SENT_MAX = 45
/** 강의 서수 금지 — 화면이 sentence:k 강조로 위치를 보이므로 「넷째 문장」은 쓸모없고 틀리기 쉽다(금표본 심사 2026-12-05: 탈락 4건 중 3건) */
const ORDINAL = [
  /(?:첫|둘|두|셋|세|넷|네|다섯|여섯|일곱|여덟|아홉|열|열한|열두|열셋|열세|열넷|열네|열다섯|스물)\s*(?:번)?\s*째\s*(?:문장|줄|단락|문단)/,
  /\d+\s*번\s*째\s*(?:문장|줄|단락|문단)/,
  /(?:문장|단락|문단)\s*\d+\s*번/,
]
/** 회차 파일 안에서 같은 문장(공백 · 문장부호 제외 15자 이상)이 이 횟수 이상이면 틀 문장 */
const REPEAT_MAX = 3
const repeatKey = (s: string) => s.replace(/[\s.,?!·…'"“”‘’「」()]/g, '')
const KO_NUM = ['', '일', '이', '삼', '사', '오']

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean)
const normEn = (s: string) => words(s).join(' ')
const flat = (s: string) => s.replace(/\s+/g, '')
const syllables = (s: string) => (s.match(/[가-힣0-9]/g)?.length ?? 0) + 2 * (s.match(/[A-Za-z]+(?:'[a-z]+)?/g)?.length ?? 0)
const isEn = (s: string) => /[A-Za-z]/.test(s) && !/[가-힣]/.test(s)

function stringsOf(f: Frag): string[] {
  const out: string[] = []
  for (const c of f.cues) for (const x of c.s) out.push(typeof x === 'string' ? x : 'en' in x ? x.en : x.to)
  return out
}
function sentencesOf(f: Frag): string[] {
  const out: string[] = []
  for (const c of f.cues)
    for (const x of c.s) {
      if (typeof x !== 'string') {
        if ('en' in x) out.push(x.en)
        continue
      }
      for (const part of x.split('//')) out.push(...(part.match(/[^.?!]+[.?!]*/g) ?? []).map((s) => s.trim()).filter(Boolean))
    }
  return out
}
function secOf(f: Frag): number {
  let sec = 0
  for (const c of f.cues) {
    const segs: LectureSegment[] = c.s.map((x) => (typeof x === 'string' ? { lang: 'ko-KR', text: x.replace(/\/\//g, ' ') } : 'en' in x ? { lang: 'en-US', text: x.en } : { lang: 'ko-KR', text: x.to })) as LectureSegment[]
    sec += estimateSec(segs) + (c.p ?? 500) / 1000
    sec += c.s.reduce((n, x) => n + (typeof x === 'string' ? x.split('//').length - 1 : 0), 0) * 0.5
  }
  return Math.round(sec * 10) / 10
}
/** 지문과 8낱말 이상 연속 일치하는 구간 수 */
function longRuns(text: string, passageWords: string[], n = 8): number {
  const w = words(text)
  if (w.length < n) return 0
  const grams = new Set<string>()
  for (let i = 0; i + n <= passageWords.length; i++) grams.add(passageWords.slice(i, i + n).join(' '))
  let hits = 0
  for (let i = 0; i + n <= w.length; i++) if (grams.has(w.slice(i, i + n).join(' '))) hits++
  return hits
}
function sharesRun(a: string, b: string, n = 6): boolean {
  const x = flat(a)
  const y = flat(b)
  for (let i = 0; i + n <= x.length; i++) if (y.includes(x.slice(i, i + n))) return true
  return false
}
const choiceTexts = (c: unknown): string[] => (Array.isArray(c) ? c.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))) : [])

/** 분석 근거 문장(0부터) — locus.quote 가 든 문장. 번호(sentence_index)는 문항마다 0/1 기준이 어긋나 인용으로 정한다. */
function analysisEvidence(src: Source): Set<number> {
  const ev = new Set<number>()
  const parts = (src.locus.quote ?? '').split(/[①②③④⑤…]|\.\.\.|\s\/\s/).map(normEn).filter((p) => p.split(' ').length >= 3)
  for (const s of src.sentences) if (parts.some((p) => normEn(s.text).includes(p))) ev.add(s.k)
  if (!ev.size) for (const i of src.locus.sentence_index) ev.add(i), ev.add(i - 1)
  return ev
}

function trapIssues(ko: string, label: string | undefined, typeId: string): string[] {
  if (typeId === 'R-GRAMMAR') return flat(ko).includes('함정') ? ['어법 오답에 「함정」 이름을 쓰지 않는다'] : []
  const names = [...new Set([...CORE_TRAPS, ...ATLAS.traps.filter((t) => t.by_type?.[typeId]).map((t) => t.key)])]
  const f = flat(ko)
  if (!label) return ['분석 자료에 함정 이름이 없다']
  const out: string[] = []
  if (!f.includes(flat(label))) out.push(`분석 함정 이름 「${label}」을 말하지 않는다`)
  const rest = f.split(flat(label)).join('')
  const other = names.filter((n) => !flat(label).includes(flat(n)) && rest.includes(flat(n)))
  if (other.length) out.push(`다른 함정 이름을 함께 말한다: ${other.join(' · ')}`)
  return out
}

// 회차 파일 전체의 강의 문장 수 — 틀 문장(여러 문항에 똑같이 되풀이) 검사용. --id 로 좁혀도 파일 전체를 센다.
const repeatCount = new Map<string, number>()
for (const it of Object.values(file.items)) {
  if (!it.lecture) continue
  const frags = [it.lecture.open, it.lecture.transform, ...Object.values(it.lecture.lures).flatMap((l) => [l.long, l.short])]
  for (const s of frags.flatMap(sentencesOf)) {
    const k = repeatKey(s)
    if ([...k].length >= 15) repeatCount.set(k, (repeatCount.get(k) ?? 0) + 1)
  }
}

const report: Record<string, string[]> = {}
for (const [id, it] of Object.entries(file.items)) {
  if (ONLY && id !== ONLY) continue
  const p: string[] = []
  const src = sources.get(id)
  if (!src) {
    report[id] = ['원천 자료(--source)에 문항이 없다']
    continue
  }
  // 0 결속
  if (it.analysis_version !== src.bind.version) p.push(`결속: 분석 판본 ${it.analysis_version} ≠ 최신 ${src.bind.version}`)
  if (it.passage_sha !== src.bind.passage_sha) p.push('결속: 지문 해시 불일치')
  if (it.type_id !== src.type_id) p.push(`유형 ${it.type_id} ≠ ${src.type_id}`)
  const ks = new Set(src.sentences.map((s) => s.k))
  const passageWords = words(src.sentences.map((s) => s.text).join(' '))
  const passageNorm = passageWords.join(' ')
  const ans = src.answer
  const wrong = (src.choice_analysis ?? []).filter((c) => c.n !== ans).map((c) => String(c.n))

  // 1 근거 ⊆ 분석 근거(+ 허용)
  const allowed = new Set([...analysisEvidence(src), ...(it.note.accept_evidence ?? [])])
  if (!it.note.evidence?.length) p.push('note.evidence 없음')
  for (const e of it.note.evidence ?? []) {
    if (!ks.has(e)) p.push(`근거 ${e} 가 지문 문장 번호 밖`)
    else if (!allowed.has(e)) p.push(`근거 ${e} 가 분석 근거(${[...allowed].sort((a, b) => a - b).join(',')}) 밖 — accept_evidence 에 사유와 함께 적어야 한다`)
  }
  for (const [n, spots] of Object.entries(it.note.lureSpots ?? {})) for (const e of spots) if (!ks.has(e)) p.push(`오답 ${n} 자리 ${e} 가 지문 밖`)

  // 2 짝
  if (!it.note.pairs?.answer?.length) p.push('변환 짝(정답) 없음')
  for (const n of wrong) {
    if (!it.note.pairs?.lures?.[n]?.length) p.push(`오답 ${n} 짝 없음`)
    else for (const lp of it.note.pairs.lures[n]) if (!lp.kind || lp.keep == null) p.push(`오답 ${n} 짝에 바뀐 종류(kind) · 그대로 간 말(keep) 누락`)
    if (!it.note.lureHow?.[n]) p.push(`오답 ${n} lureHow 없음`)
  }

  // 3 인용 ≤ 6낱말 · 지문 존재
  const quotes: string[] = []
  for (const pr of [...(it.note.pairs?.answer ?? []), ...Object.values(it.note.pairs?.lures ?? {}).flat()]) if (isEn(pr.from)) quotes.push(pr.from)
  if (it.lecture) for (const f of [it.lecture.open, it.lecture.transform, ...Object.values(it.lecture.lures).flatMap((l) => [l.long, l.short])]) for (const c of f.cues) for (const x of c.s) if (typeof x !== 'string' && 'en' in x) quotes.push(x.en)
  for (const q of it.case_line?.quotes ?? []) quotes.push(q)
  for (const q of quotes) {
    if (words(q).length > 6) p.push(`인용 ${words(q).length}낱말 — 6 이하`)
    // 말줄임(… · ...)으로 이은 인용은 조각마다 본다. 선지 문구(빈칸 · 요약 · 어법 · 함축의 선지 말)를 부르는 인용은 선지에 있으면 된다
    const choiceNorm = normEn(choiceTexts(src.choices).join(' '))
    const parts = q.split(/…|\.\.\./).map((s) => s.trim()).filter((s) => words(s).length)
    if (parts.some((s) => !passageNorm.includes(normEn(s)) && !choiceNorm.includes(normEn(s)))) p.push(`인용이 지문 · 선지에 없다(${words(q).length}낱말)`)
  }

  // 4 지문 8낱말 연속 일치 0
  const allText = [
    ...(it.lecture ? [it.lecture.open, it.lecture.transform, ...Object.values(it.lecture.lures).flatMap((l) => [l.long, l.short])].flatMap(stringsOf) : []),
    it.case_line?.cue ?? '',
    ...Object.values(it.note.lureHow ?? {}),
  ].join(' \n ')
  const runs = longRuns(allText, passageWords)
  if (runs) p.push(`지문과 8낱말 연속 일치 ${runs}곳`)

  // 5 「이번 문항」 한 줄
  if (!it.case_line) p.push('case_line 없음')
  else {
    const cue = it.case_line.cue.trim()
    const len = [...cue].length
    if (len < 25 || len > 80) p.push(`case_line 길이 ${len}자(25~80)`)
    if (/[.?!]\s/.test(cue.replace(/[.?!]$/, ''))) p.push('case_line 한 문장이 아니다')
    if (/[①②③④⑤]|\d번/.test(cue)) p.push('case_line 이 선지 번호를 쓴다')
    for (const e of it.case_line.evidence) if (!ks.has(e)) p.push(`case_line 근거 ${e} 가 지문 밖`)
    const t = TAKEAWAYS[it.type_id]
    if (t && (cue.includes(t.core.replace(/[.]$/, '')) || cue.includes(t.method.replace(/[.]$/, '')))) p.push('case_line 이 유형 한 줄을 그대로 썼다')
  }

  // 6 강의
  const t = TAKEAWAYS[it.type_id]
  if (!t) p.push(`takeaway.ts 에 ${it.type_id} 한 줄 없음`)
  if (!it.lecture) p.push('강의 조각 없음')
  else {
    if (it.lecture.spec !== 'v2.2') p.push(`강의 규격 ${it.lecture.spec} — v2.2`)
    // 6a 끝 문장 = 유형 한 줄(글자 그대로)
    if (t && !flat(sentencesOf(it.lecture.transform).join(' ')).endsWith(flat(t.line))) p.push('근거→정답 조각 끝이 takeaway.ts 한 줄과 글자 그대로 같지 않다')
    // 6b 판단 전 누설 — 여는 말에 정답 번호 · 정답 선지 문구
    const open = stringsOf(it.lecture.open).join(' ')
    if (ans != null) {
      if (new RegExp(`${ans}\\s*번|(?<![가-힣])${KO_NUM[ans]}\\s+번|[①②③④⑤]`).test(open)) p.push('여는 말이 선지 번호를 말한다(판단 전 누설)')
      const at = choiceTexts(src.choices)[ans - 1]
      if (at && sharesRun(open, at)) p.push('여는 말이 정답 선지와 6자 이상 겹친다(판단 전 누설)')
    }
    // 6c 오답 조각: 오답마다 긴 판 · 짧은 판 + 함정 이름
    for (const n of wrong) {
      const l = it.lecture.lures[n]
      if (!l?.long || !l?.short) {
        p.push(`오답 ${n} 긴 판 · 짧은 판 누락`)
        continue
      }
      const label = (src.choice_analysis ?? []).find((c) => String(c.n) === n)?.trap
      for (const [kind, f] of [['long', l.long], ['short', l.short]] as const) for (const m of trapIssues(stringsOf(f).join(' '), label, it.type_id)) p.push(`오답 ${n} ${kind}: ${m}`)
    }
    // 6d 길이 · 문장 · 금지 낱말
    const frags: [string, string, Frag][] = [
      ['open', 'open', it.lecture.open],
      ['transform', 'transform', it.lecture.transform],
      ...Object.entries(it.lecture.lures).flatMap(([n, l]) => [[`lure ${n} long`, 'lure-long', l.long], [`lure ${n} short`, 'lure-short', l.short]] as [string, string, Frag][]),
    ]
    for (const [label, kind, f] of frags) {
      const sec = secOf(f)
      const [lo, hi] = RANGE[kind]
      if (sec < lo || sec > hi) p.push(`${label} ${sec}초 — ${lo}~${hi}`)
      for (const s of sentencesOf(f)) if (/[가-힣]/.test(s) && syllables(s) > SENT_MAX) p.push(`${label} 한 문장 ${syllables(s)}음절 — ${SENT_MAX} 초과`)
      const all = stringsOf(f).join(' ')
      for (const re of [...BELITTLE, ...BANNED]) if (re.test(all)) p.push(`${label} 금지 낱말(${re.source})`)
      for (const re of ORDINAL) {
        const m = all.match(re)
        if (m) p.push(`${label} 서수로 위치를 말한다(「${m[0]}」) — 인용이나 내용으로 가리킨다`)
      }
      for (const s of sentencesOf(f)) {
        const n = repeatCount.get(repeatKey(s)) ?? 0
        if (n >= REPEAT_MAX) p.push(`${label} 틀 문장 — 회차 파일에 ${n}번(「${s.slice(0, 20)}…」)`)
      }
    }
    // case_line · lureHow 도 서수 금지
    for (const s of [it.case_line?.cue ?? '', ...Object.values(it.note.lureHow ?? {})]) for (const re of ORDINAL) if (re.test(s)) p.push('case_line · lureHow 가 서수로 위치를 말한다')
    if (!stringsOf(it.lecture.open).join(' ').includes('여러분')) p.push('여는 말에 「여러분」 없음(WRITER)')
  }
  report[id] = p
}

const ids = Object.keys(report)
const ok = ids.filter((id) => !report[id].length)
console.log(`${file.exam}: 통과 ${ok.length}/${ids.length}`)
for (const id of ids) if (report[id].length) console.log(` · ${id}: ${report[id].join(' / ')}`)
process.exitCode = ok.length === ids.length ? 0 : 1
