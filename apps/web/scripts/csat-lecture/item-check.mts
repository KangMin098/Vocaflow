// apps/web/scripts/csat-lecture/item-check.mts
//
// **문항 단위 검사(지시 10 · P1).** 규격: docs/csat-learner/SCENE_DATA_SPEC.md (spec "item-v1").
// 묶음 검사기(bundle-check.mts)를 문항 하나로 넓힌 것 — 대조 조각은 보지 않는다. DB 를 읽거나 쓰지 않는다.
//
//   npx tsx scripts/csat-lecture/item-check.mts --file src/lib/csat/items/2026.json --source ../../scripts/csat/case-line/item-sample/input.json [--id 2026#18]
//   npx tsx scripts/csat-lecture/item-check.mts --file src/lib/csat/items/2026.json --voice-only   # 화법 하한(①~⑥)만 — --source 불필요
//
// --source 는 case-line-export.mts 형식(문항 · 결속 · 지문 문장 · 선지 · 정답 · locus · choice_analysis)이다.
// 원문은 검사에만 쓴다 — 출력은 위치와 수만 말한다(지문 8낱말 이상은 찍지 않는다).

import fs from 'node:fs'
import path from 'node:path'

import { estimateSec } from '../../src/lib/csat/lecture/speakable'
import type { LectureSegment } from '../../src/lib/csat/lecture/types'
import { TAKEAWAYS } from '../../src/lib/csat/takeaway'
import { endingLineFor, endingLines } from '../../src/lib/csat/takeaway-core'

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
  /** 함정 이름 도장 없음 — 오답 조각에 함정 이름을 요구하지 않고 금지한다(SCENE_DATA_SPEC §2) */
  noStamp?: boolean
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
  stem?: string
  bind: { analysis_id: string; version: number; passage_sha: string }
  sentences: { k: number; text: string }[]
  choices: unknown
  answer: number | null
  locus: { sentence_index: number[]; quote: string | null }
  choice_analysis: { n: number; trap?: string; verdict?: string }[] | null
}

const FILE = path.resolve(arg('file'))
const ONLY = arg('id')
if (!arg('file') || (!arg('source') && !process.argv.includes('--voice-only') && !process.argv.includes('--voice-metrics'))) throw new Error('--file · --source 필요(--voice-only 는 --source 없이 된다)')
const file = JSON.parse(fs.readFileSync(FILE, 'utf8')) as ItemFile
// --source 는 쉼표로 여러 개를 줄 수 있다(조마다 원천 파일이 따로다)
const sources = new Map(
  arg('source')
    .split(',')
    .filter((p) => p.trim())
    .flatMap((p) => (JSON.parse(fs.readFileSync(path.resolve(p.trim()), 'utf8')) as { items: Source[] }).items)
    .map((s) => [s.id, s]),
)

// ── 고정 어휘 ──────────────────────────────────────────────────────────
const CORE_TRAPS = ['어휘 함정', '반대 진술', '무관', '부분 사실', '지문 밖 상식', '주체 역전', '범위 과대', '범위 과소', '인과 역전']
/** 21:55 ① — 오답 조각 끝 문장이 이 이름(+ 이에요 · 예요 · 선지예요)으로 닫히면 이름표 끝 */
let TRAP_END_NAMES: string[] = [...CORE_TRAPS]
const ATLAS = JSON.parse(fs.readFileSync(path.resolve('src/lib/csat/trap-atlas.json'), 'utf8')) as { traps: { key: string; by_type?: Record<string, number> }[] }
TRAP_END_NAMES = [...new Set([...CORE_TRAPS, ...ATLAS.traps.map((t) => t.key)])].filter((n) => n.length >= 2)
// 2026-12-23 검수 세션: 오답 조각은 화면 도장과 같은 말을 부른다 — 분석 함정 이름 → 원장 오답 갈래(ledger/lure-names.json) → 부르는 말(method/lure-say.json).
const LURE_ATLAS = (JSON.parse(fs.readFileSync(path.resolve('src/lib/csat/method/ledger/lure-names.json'), 'utf8')) as { systems: { atlas: Record<string, string> } }).systems.atlas
const LURE_SAY = (JSON.parse(fs.readFileSync(path.resolve('src/lib/csat/method/lure-say.json'), 'utf8')) as { say: Record<string, string> }).say
/** 갈래로 이어진 옛 이름(「무관」 「그 밖」은 일상어라 뺀다) — 조각에서 더는 부르지 않는다 */
const OLD_LURE_NAMES = Object.entries(LURE_ATLAS).filter(([k, b]) => b !== '기타' && k !== '무관' && k !== '그 밖').map(([k]) => k)
const LURE_BRANCHES = new Set(Object.keys(LURE_SAY))
/** 화면 도장은 분석 overlay 를 먼저 읽고 없으면 DB 값을 쓴다(lib/csat/learner.ts · method/overlay.ts) — 검사도 같은 차례로 이름을 고른다. 뒤 줄이 이긴다. */
const OVERLAY_TRAPS = new Map<string, Map<string, string | null>>()
for (const e of (JSON.parse(fs.readFileSync(path.resolve('src/lib/csat/method/ledger/overlay.json'), 'utf8')) as { entries: { item_id: string; field: string; value: unknown }[] }).entries)
  if (e.field === 'choice_analysis' && Array.isArray(e.value)) OVERLAY_TRAPS.set(e.item_id, new Map((e.value as { n: number; trap?: string | null }[]).map((c) => [String(c.n), c.trap?.trim() || null])))
const SAY_FORMS = Object.entries(LURE_SAY).filter(([b]) => b !== '기타').map(([, v]) => v)
const BELITTLE = [/이걸\s*틀려/, /이것도\s*몰라/, /쉬운\s*문제/, /당연히\s*맞혀야/, /틀리면\s*안\s*돼/]
const BANNED = [/나가요|나가는\s*거|나가지|나가$/, /김지영/, /영어는\s*V/, /V\s*김/, /무조건/, /\d+\s*%/, /퍼센트/, /프로\s*(?:나와|맞)/, /한\s*층\s*위/, /경우(?:예요|이에요|다(?![가-힣]))/] // 한 층 위 · 경우예요 · 경우다: 검수 세션 19:45 ㉯ — 조건 밖 문장은 걸음 자리에서 쉬운 말로 // 「얘들아」는 허용(SPEC_V2 §5 ⑥) — 막는 것은 실존 강사의 고유 호칭 · 구호뿐
/** 단독 문항 길이(쉼 포함 초) — 대조 조각 없음. 하한은 금표본 심사(2026-12-05) 뒤 낮춤: 채우기 문장을 빼면 오답 긴 판 25~32초 · 짧은 판 6~10초가 실제 내용 길이였다(SCENE_DATA_SPEC §4) */
const RANGE: Record<string, [number, number]> = { open: [25, 45], transform: [50, 75], 'lure-long': [24, 60], 'lure-short': [5, 20] }
const SENT_MAX = 45
/** 강의 서수 금지 — 화면이 sentence:k 강조로 위치를 보이므로 「넷째 문장」은 쓸모없고 틀리기 쉽다(금표본 심사 2026-12-05: 탈락 4건 중 3건) */
const ORDINAL_TARGET = String.raw`(?:문장|줄|단락|문단|밑줄|칸)`
const ORDINAL = [
  new RegExp(String.raw`(?:첫|둘|두|셋|세|넷|네|다섯|여섯|일곱|여덟|아홉|열|열한|열두|열셋|열세|열넷|열네|열다섯|스물)\s*(?:번)?\s*째\s*` + ORDINAL_TARGET),
  new RegExp(String.raw`(?<![가-힣])첫\s*` + ORDINAL_TARGET),
  new RegExp(String.raw`마지막\s*` + ORDINAL_TARGET),
  new RegExp(String.raw`\d+\s*번\s*째\s*` + ORDINAL_TARGET),
  /(?:문장|단락|문단|밑줄|칸)\s*\d+\s*번/,
]
/** 회차 파일 안에서 같은 문장(공백 · 문장부호 제외 10자 이상)이 이 횟수 이상이면 틀 문장 — 2차 심사(2026-12-05)에서 「정확하게 얘기합시다」 같은 짧은 틀이 2회씩 되풀이돼 3→2 · 15→10자로 낮춤 */
const REPEAT_MAX = 2
const REPEAT_MIN = 10
/**
 * 반말 어미(존댓말 「여러분」 화법이 규격) — 문장 끝만 본다. 「」 안(학습자 속말 인용) · 영어 · 유형 한 줄은 뺀다.
 * 명사로 끝나는 조각(「단어」 · 「분야」 · 「반대」)이 걸리지 않게 어미를 낱낱이 적는다(2차 심사: 「이랬지」 「누구야?」 「됐지?」).
 */
const BANMAL_END =
  /(?:거야|이야|뭐야|누구야|어디야|아니야|잖아|었어|았어|였어|했어|됐어|봤어|있어|없어|같아|맞아|봐\s*봐|해\s*봐|봐라|보자|하자|가자|이랬지|그랬지|됐지|맞지|있지|없지|했지|거지|이지|볼까|할까|갈까|일까|하니|있니|뭐니|했니|이냐|하냐|거냐|뭐냐|해야지|돼|줘|해라|거든|는데|던데|구나|군|네)$/
/** 묶음 강의 잔재 — 단독 문항에는 앞 문항 · 묶음이 없다 */
const BUNDLE_LEFTOVER = /앞\s*문항|앞\s*글|두\s*문항|묶음/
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

function trapIssues(ko: string, label: string | undefined, typeId: string, noStamp = false): string[] {
  if (noStamp) {
    // 도장 없는 문항: 분석본에 오답 함정 이름이 없다 — 어떤 함정 이름도, 「함정」이라는 말도 쓰지 않는다
    const f = flat(ko)
    const said = [...new Set([...CORE_TRAPS, ...ATLAS.traps.map((t) => t.key), ...SAY_FORMS])].filter((n) => f.includes(flat(n)))
    const out: string[] = []
    if (said.length) out.push(`도장 없는 문항인데 함정 이름을 말한다: ${said.join(' · ')}`)
    if (f.includes('함정')) out.push('도장 없는 문항 오답 조각에 「함정」을 쓰지 않는다')
    return out
  }
  if (typeId === 'R-GRAMMAR') return flat(ko).includes('함정') ? ['어법 오답에 「함정」 이름을 쓰지 않는다'] : []
  const f = flat(ko)
  if (!label) return ['분석 자료에 함정 이름이 없다']
  // 분석 메모의 괄호 꼬리표(「첫 등장 위반 (the upper gates 가 …)」)는 빼고 본다(M2309 심사 5)
  label = label.replace(/\s*[(（].*[)）]\s*/, ' ').trim()
  const branch = LURE_BRANCHES.has(label) ? label : (LURE_ATLAS[label] ?? '기타')
  const say = LURE_SAY[branch]
  const out: string[] = []
  const old = OLD_LURE_NAMES.filter((n) => f.includes(flat(n)))
  if (old.length) out.push(`옛 함정 이름을 말한다(화면 도장과 다른 말): ${old.join(' · ')}`)
  // 갈래가 「기타」인 이름은 화면 도장도 「기타」다 — 부르는 말을 요구하지 않는다(풀어서 말한다)
  if (branch !== '기타' && say && !f.includes(flat(say))) out.push(`도장 말 「${say}」(${label} → ${branch})을 말하지 않는다`)
  const other = branch === '기타' ? [] : SAY_FORMS.filter((v) => v !== say && f.includes(flat(v)))
  if (other.length) out.push(`다른 갈래 말을 함께 말한다: ${other.join(' · ')}`)
  return out
}

// 회차 파일 전체의 강의 문장 수 — 틀 문장(여러 문항에 똑같이 되풀이) 검사용. --id 로 좁혀도 파일 전체를 센다.
const repeatCount = new Map<string, number>()
const LINES = new Set(Object.values(TAKEAWAYS).flatMap((t) => [t.line, t.conditionLine, ...t.branchLines.map((b) => b.line)].flatMap((l) => [l, ...(l.match(/[^.?!]+[.?!]*/g) ?? []), ...sentencesOf({ cues: [{ s: [l] }] } as unknown as Frag)]).map(repeatKey)))
/** 틀 문장 검사 대상 — 영어 인용과 유형 한 줄(같은 유형이면 끝 문장이 같아야 한다)은 뺀다. 한 문항 안에서는 한 번만 센다 */
/** 화법 장치는 되풀이가 규격이다(SPEC_V2 §5 ③④⑧⑨) — 틀 문장 검사에서 뺀다. 막을 것은 내용 없는 채움 문장(「정리해 볼게요」 「다시 맞대 보세요」)이다 */
const STYLE_DEVICE = /출제자가\s*(?:뭘|뭐를|여기)|왜\s*골랐는지\s*알아요|이랬지|이랬죠|번\s*고른\s*친구들|뭘\s*맞춘다|됐지|됐어요|봐\s*봐|뭐라고요|뭐다\?|왜\?/
const repeatable = (s: string) => !isEn(s) && !LINES.has(repeatKey(s)) && !STYLE_DEVICE.test(s) && [...repeatKey(s)].length >= REPEAT_MIN
for (const it of Object.values(file.items)) {
  if (!it.lecture) continue
  const frags = [it.lecture.open, it.lecture.transform, ...Object.values(it.lecture.lures).flatMap((l) => [l.long, l.short])]
  for (const k of new Set(frags.flatMap(sentencesOf).filter(repeatable).map(repeatKey))) repeatCount.set(k, (repeatCount.get(k) ?? 0) + 1)
}
/**
 * 세 문항 이상 같은 문장 — 짧은 문장(공백 · 문장부호 제외 5자 이상)까지 본다(3차 재심: 「정확하게 얘기합시다.」가 10자 미만이라 위 검사를 빠져 10문항에 퍼졌다).
 * 유형 한 줄 · 영어 · 화법 장치 · 함정 이름만 말하는 문장(「주체 역전 함정이에요.」)은 뺀다.
 */
const REPEAT3_ITEMS = 3
const REPEAT3_MIN = 5
const TRAP_KEYS = new Set([...CORE_TRAPS, ...ATLAS.traps.map((t) => t.key)].map(repeatKey))
const trapOnly = (k: string) => {
  const bare = k.replace(/(?:이에요|이죠)$/, '')
  return TRAP_KEYS.has(bare) || TRAP_KEYS.has(bare.replace(/함정$/, ''))
}
const repeatable3 = (s: string) => /[가-힣]/.test(s) && !isEn(s) && !LINES.has(repeatKey(s)) && !STYLE_DEVICE.test(s) && !trapOnly(repeatKey(s)) && [...repeatKey(s)].length >= REPEAT3_MIN
const repeat3Count = new Map<string, number>()
for (const it of Object.values(file.items)) {
  if (!it.lecture) continue
  const frags = [it.lecture.open, it.lecture.transform, ...Object.values(it.lecture.lures).flatMap((l) => [l.long, l.short])]
  for (const k of new Set(frags.flatMap(sentencesOf).filter(repeatable3).map(repeatKey))) repeat3Count.set(k, (repeat3Count.get(k) ?? 0) + 1)
}
/** 한 문항 안 반복 — 한 조각 안, 또는 같은 오답의 긴 판 · 짧은 판 사이에 같은 문장 */
function innerRepeats(it: ItemEntry): string[] {
  const out: string[] = []
  const dup = (label: string, ss: string[]) => {
    const seen = new Set<string>()
    for (const s of ss.filter(repeatable)) {
      const k = repeatKey(s)
      if (seen.has(k)) out.push(`${label} 같은 문장 반복(「${s.slice(0, 20)}…」)`)
      seen.add(k)
    }
  }
  if (!it.lecture) return out
  dup('open', sentencesOf(it.lecture.open))
  dup('transform', sentencesOf(it.lecture.transform))
  for (const [n, l] of Object.entries(it.lecture.lures)) dup(`lure ${n} 긴 판 · 짧은 판`, [...sentencesOf(l.long), ...sentencesOf(l.short)])
  return out
}
/** 반말 문장 */
function banmal(f: Frag): string[] {
  return sentencesOf(f)
    .filter((s) => /[가-힣]/.test(s) && !LINES.has(repeatKey(s)))
    .map((s) => s.replace(/「[^」]*」/g, '').replace(/[\s.?!…"'”’]+$/, '').trim())
    .filter((s) => /[가-힣]$/.test(s) && BANMAL_END.test(s))
}

// ── 판단 전 누설 · 사실 대조 ─────────────────────────────────────────────
const CIRCLED = ['', '①', '②', '③', '④', '⑤']
const EN_STOP = new Set('the a an of to in on for and or but with by from as at is are was were be been being that this these those it its their they them he she his her we our you your not no can could will would should may might must do does did have has had which who whom what when where how than then so such into about more most less very also only just'.split(' '))
/** 낱말 토막 — 영어는 4자 이상 비불용어, 한국어는 끝 조사 · 어미를 덜어 낸 2자 이상 어간 */
function contentWords(s: string): string[] {
  const en = words(s).filter((w) => w.length >= 4 && !EN_STOP.has(w))
  const ko = (s.match(/[가-힣]+/g) ?? [])
    .map((w) => w.replace(/(?:으로|에서|에게|까지|부터|처럼|보다|이라는|라는|이다|하다|한다|했다|된다|되는|하는|하고|이고|에는|으로는|과|와|은|는|이|가|을|를|의|에|도|만|로)$/, ''))
    .filter((w) => w.length >= 2)
  return [...en, ...ko]
}
const KO_GENERIC = new Set(['필자', '주장', '요지', '주제', '제목', '내용', '문장', '글의', '선지', '정답', '여러분', '이번', '무엇', '가장', '적절한', '것은', '지문', '빈칸', '들어갈', '순서', '위치', '흐름', '관계', '없는', '통해', '위해', '대한', '있는', '것이', '하는', '해야', '않는', '사람들', '자신의'])
/** 멈춤 질문까지 포함한 판단 전 문자열 */
function preJudgmentTexts(it: ItemEntry): string[] {
  if (!it.lecture) return []
  const out = stringsOf(it.lecture.open)
  for (const ps of (it.lecture.open.pauses ?? []) as { prompt?: string; options?: string[] }[]) out.push(ps.prompt ?? '', ...(ps.options ?? []))
  return out
}
/** 영어 인용 조각(«» · 「」 · {en}) */
function enQuotesOf(texts: string[], f?: Frag): string[] {
  const qs: string[] = []
  for (const t of texts) {
    for (const m of t.matchAll(/[«「"“]([^»」"”]*)[»」"”]/g)) if (isEn(m[1])) qs.push(m[1])
    if (isEn(t)) qs.push(t)
  }
  if (f) for (const c of f.cues) for (const x of c.s) if (typeof x !== 'string' && 'en' in x) qs.push(x.en)
  return qs
}
function preJudgmentLeaks(it: ItemEntry, src: Source, ans: number, evidence: Set<number>): string[] {
  const out: string[] = []
  const pre = preJudgmentTexts(it)
  const text = pre.join(' \n ')
  const choices = choiceTexts(src.choices)
  // (1) 정답 번호 — 멈춤 질문 · 보기까지(여는 말 본문은 6b 가 본다)
  const pauseText = pre.slice(stringsOf(it.lecture!.open).length).join(' ')
  if (new RegExp(`${ans}\\s*번|(?<![가-힣])${KO_NUM[ans]}\\s+번|${CIRCLED[ans]}`).test(pauseText)) out.push('멈춤 질문 · 보기가 정답 번호를 말한다')
  // (2) 정답 선지 핵심어 — 오답 선지 · 발문에도 있는 말은 핵심어가 아니다. 지문 영어 인용은 뺀다
  const at = choices[ans - 1]
  if (at) {
    const passageNorm = normEn(src.sentences.map((s) => s.text).join(' '))
    const stripped = text.replace(/[«「"“]([^»」"”]*)[»」"”]/g, (m, q: string) => (isEn(q) && passageNorm.includes(normEn(q)) ? ' ' : m))
    const other = new Set([...choices.filter((_, i) => i !== ans - 1), src.stem ?? ''].flatMap(contentWords))
    const core = [...new Set(contentWords(at))].filter((w) => !other.has(w) && !KO_GENERIC.has(w))
    // 어미 · 조사가 달라도 같은 어간이면 같은 말(「작사가들」 ~ 「작사가」 · 「기여한」 ~ 「기여」)
    const said = [...new Set(contentWords(stripped))]
    const hit = core.filter((c) => said.some((w) => w === c || (Math.min(w.length, c.length) >= 2 && (c.startsWith(w) || w.startsWith(c)))))
    if (hit.length >= 2) out.push(`정답 선지 핵심어 ${hit.length}개를 판단 전에 말한다(${hit.slice(0, 4).join(' · ')})`)
    if (pre.slice(stringsOf(it.lecture!.open).length).some((s) => sharesRun(s, at))) out.push('멈춤 질문 · 보기가 정답 선지와 6자 이상 겹친다')
  }
  // (3) 근거 문장 인용 — 판단 전 영어 인용(3낱말 이상)이 근거 문장 안에 있으면 근거를 먼저 건넨 것이다
  const ev = new Set([...evidence, ...(it.note.evidence ?? [])])
  const evNorm = src.sentences.filter((s) => ev.has(s.k)).map((s) => normEn(s.text))
  for (const q of enQuotesOf(pre, it.lecture!.open))
    for (const part of q.split(/…|\.\.\./).map((s) => s.trim()))
      if (words(part).length >= 3 && evNorm.some((e) => e.includes(normEn(part)))) out.push(`근거 문장 인용 「${part.slice(0, 30)}」`)
  // (4) 근거 문장 표지 낱말(검수 세션 21:08 ①) — 판단 전에 정답 근거 문장의 접속사 · 부정 · 한정 같은 표지를 말하면 정답 자리를 짚어 준 것이다
  for (const m of markerLeaks(it, src, pre)) out.push(m)
  return [...new Set(out)]
}
/** 근거 문장의 담화 표지 · 절 큐 — 판단 전에 말하면 정답 자리를 가리킨다 */
const MARKERS = new Set('but however yet not never only although though instead rather unless while whereas because so therefore thus also nevertheless nonetheless despite even still otherwise hence consequently moreover besides except until'.split(' '))
/** 특정 절 위치를 짚는 한국어 말(「뒤 절」 「앞 절」 「but 뒤」) */
const CLAUSE_POS = /(?:앞|뒤|뒷)\s*(?:절|구절)|(?<![A-Za-z])([A-Za-z]+)\s*(?:뒤|앞|다음|이후)(?![가-힣]{2})/g
function markerLeaks(it: ItemEntry, src: Source, pre: string[]): string[] {
  const out: string[] = []
  const evK = new Set([...(it.note.evidence ?? []), ...(it.case_line?.evidence ?? [])])
  const evWords = new Set(src.sentences.filter((s) => evK.has(s.k)).flatMap((s) => words(s.text)))
  const otherWords = new Set(src.sentences.filter((s) => !evK.has(s.k)).flatMap((s) => words(s.text)))
  if (!evWords.size) return out
  const said = new Set(pre.flatMap((t) => (t.match(/[A-Za-z][A-Za-z']*/g) ?? []).map((w) => w.toLowerCase())))
  // ① 표지 낱말 — 근거 문장에 있는 표지를 판단 전에 영어로 말한다
  const mk = [...said].filter((w) => MARKERS.has(w) && evWords.has(w))
  if (mk.length) out.push(`근거 문장 표지 낱말을 말한다(${mk.join(' · ')})`)
  // ② 근거 문장에만 있는 4자 이상 영어 낱말
  const only = [...said].filter((w) => w.length >= 4 && !EN_STOP.has(w) && !MARKERS.has(w) && evWords.has(w) && !otherWords.has(w))
  if (only.length) out.push(`근거 문장에만 있는 낱말을 말한다(${only.slice(0, 4).join(' · ')})`)
  // ③ 절 위치 짚기
  for (const t of pre)
    for (const m of t.matchAll(CLAUSE_POS)) {
      if (m[1] && !MARKERS.has(m[1].toLowerCase())) continue
      out.push(`특정 절 위치를 짚는다(「${m[0].trim()}」)`)
    }
  return out
}
const QTY_UNIT = /(\d+(?:\.\d+)?)\s*(?:%|퍼센트|배|명|개|년|살|세|달러|원|시간|분|km\b|kg\b)/g // 「위(순위)」는 도표 비교 결과라 원천 수가 아니다
function factMismatches(it: ItemEntry, src: Source, ans: number | null, evidence: Set<number>): string[] {
  const out: string[] = []
  if (!it.lecture) return out
  const ks = new Set(src.sentences.map((s) => s.k))
  const n2 = (s: string): number | null => {
    const d = /^\d$/.test(s) ? Number(s) : CIRCLED.indexOf(s) > 0 ? CIRCLED.indexOf(s) : KO_NUM.indexOf(s)
    return d >= 1 && d <= 5 ? d : null
  }
  const NUM = String.raw`([1-5①②③④⑤]|[일이삼사오](?=\s+번))\s*(?:번)?`
  const frags: [string, Frag, string | null][] = [
    ['open', it.lecture.open, null],
    ['transform', it.lecture.transform, null],
    ...Object.entries(it.lecture.lures).flatMap(([n, l]) => [[`lure ${n} long`, l.long, n], [`lure ${n} short`, l.short, n]] as [string, Frag, string | null][]),
  ]
  const nChoices = choiceTexts(src.choices).length || 5
  for (const [label, f, n] of frags) {
    const all = stringsOf(f).join(' ').replace(/「[^」]*」/g, ' ')
    // (a) 「정답은 N번」 — 원천 정답과 같아야 한다
    if (ans != null)
      for (const m of all.matchAll(new RegExp(String.raw`(?:정답|답)\s*(?:은|는|이|가)?\s*${NUM}`, 'g'))) {
        const v = n2(m[1])
        if (v != null && v !== ans) out.push(`${label} 「${m[0].trim()}」 — 원천 정답 ${ans}번`)
      }
    // (b) 「N번 고른/고르면」 — 오답 조각이면 그 오답 번호, 아니면 선지 범위 안
    for (const m of all.matchAll(new RegExp(String.raw`${NUM}\s*(?:고른|고르|을\s*고|를\s*고|선지)`, 'g'))) {
      const v = n2(m[1])
      if (v == null || v > nChoices) out.push(`${label} 「${m[0].trim()}」 — 선지 ${nChoices}개 밖`)
      else if (n && v !== Number(n) && v !== ans) out.push(`${label} 「${m[0].trim()}」 — 오답 ${n} 조각이 다른 오답 번호를 고른 것으로 말한다`)
    }
    // (c) 강조 문장 번호가 지문 안
    for (const c of f.cues) {
      const m = /^sentence:(\d+)$/.exec(c.t)
      if (m && !ks.has(Number(m[1]))) out.push(`${label} 강조 문장 ${m[1]} 이 지문 문장 번호 밖`)
    }
  }
  // (d) 근거 → 정답 조각은 분석 근거 문장 하나는 강조해야 한다(강조가 있을 때)
  const ev = new Set([...evidence, ...(it.note.evidence ?? []), ...(it.note.accept_evidence ?? []), ...(it.note.support ?? [])])
  const tk = it.lecture.transform.cues.map((c) => /^sentence:(\d+)$/.exec(c.t)).filter(Boolean).map((m) => Number(m![1]))
  if (tk.length && !tk.some((k) => ev.has(k))) out.push(`transform 강조 문장(${tk.join(',')})에 근거 문장(${[...ev].sort((a, b) => a - b).join(',')})이 없다`)
  // case_line.evidence 는 대조하지 않는다 — §1 ⑥ 에 따라 밑줄 · 주어진 문장 · 빈칸 문장도 넣는다
  // (f) 수량 — 단위 붙은 수는 지문 · 선지 · 발문에 있어야 한다
  const hay = [...src.sentences.map((s) => s.text), ...choiceTexts(src.choices), src.stem ?? ''].join(' ').replace(/,(?=\d{3})/g, '')
  const base = (hay.match(/\d+(?:\.\d+)?/g) ?? []).map(Number)
  // 원천 수에서 한 걸음 계산한 값(「a year later」 → 1953 · 두 값의 차 · 합 · 배)도 원천 수로 친다
  const nums = new Set<string>()
  for (const a of base) {
    for (const d of [0, 1, -1]) nums.add(String(Math.round((a + d) * 100) / 100))
    for (const b of base) for (const v of [a - b, a + b, b ? a / b : NaN]) if (Number.isFinite(v)) nums.add(String(Math.round(v * 100) / 100))
  }
  const say = [...frags.flatMap(([, f]) => stringsOf(f)), it.case_line?.cue ?? '', ...Object.values(it.note.lureHow ?? {})].join(' ').replace(/,(?=\d{3})/g, '')
  for (const m of say.matchAll(QTY_UNIT)) if (!nums.has(String(Number(m[1])))) out.push(`수 「${m[0]}」 가 지문 · 선지에 없다`)
  return [...new Set(out)]
}


// ── 화법 하한(검수 세션 19:45 KST · INBOX 즉시 1) — 금지가 아니라 「없으면 실패」 ─────────────
// 금표본 2026#18(목적)의 밀도가 기준이다. 반말 금지 · 「얘들아」 금지 · 장치 문구 틀 검사는 넣지 않는다.
//   규칙 ①~⑥ 의 문턱은 VOICE_MIN(금표본 보정 · 검수 세션 19:58 KST). 원측정값은 --voice-metrics 로 뽑는다.
//   ①a open 속말 「 」(실패) · ①b open 오해 깨기(경고) · ② 되묻기 · ③ 반말+높임 · ④ 가져갈 구절 + 맺음 · ⑤ 출제자 주어 · ⑥ 12자 이하 짧은 문장
// 오답이 없는 문항(②의 오답 부분 · ⑤)은 해당 없음으로 통과시킨다.
const VOICE_MISCONCEPTION = /아니|않|틀려|틀리|틀린|근데|그런데|하지만|착각|오해|속아|속는|헷갈/
const VOICE_CASUAL = /(?:거든|야|지|어|대|봐)$/
const VOICE_POLITE = /(?:요|죠|니다|니까)$/
const VOICE_SHORT_MAX = 12
const voiceEnd = (s: string) => s.replace(/「[^」]*」/g, '').replace(/[\s.?!…"'”’,~]+$/, '').trim()
/** 되묻기 = `//` 한 번 + 물음으로 끝난 말 조각 바로 뒤에 답이 오는 자리(금표본 2026#18 「이게 학생한테 뭘까?」 → 다음 cue 「배경이에요」) */
type TurnBack = { q: string; a: string }
/** 되묻기 자리(물음 · 답) — 위 정의 그대로 자리를 뽑는다. 세는 것은 내용 낱말 판정(딱지 막이 ㉡) 뒤다 */
function turnBackPairs(f: Frag): TurnBack[] {
  const ss = f.cues.flatMap((c) => c.s.filter((x): x is string => typeof x === 'string'))
  const out: TurnBack[] = []
  ss.forEach((s, i) => {
    const parts = s.split('//').map((x) => x.trim())
    const next = i + 1 < ss.length ? ss[i + 1].split('//')[0].trim() : ''
    for (let j = 0; j + 1 < parts.length; j++) out.push({ q: parts[j], a: parts[j + 1] || (j + 2 === parts.length ? next : '') })
    if (/\?\s*$/.test(s) && i + 1 < ss.length && !/\?\s*$/.test(ss[i + 1])) out.push({ q: parts.at(-1) ?? s, a: ss[i + 1].split('//')[0].trim() })
  })
  return out
}

// ── 딱지 막이(검수 세션 20:20 KST · INBOX 즉시 2) — 화법 하한보다 먼저 본다, 실패 ─────────────
// 하한을 넘기려고 붙인 「// 왜? // 봐 봐. // 됐지?」 꼴을 막는다.
//   ㉠ 같은 되묻기+답이 회차 파일 2문항 이상 ㉡ 되묻기는 문항 내용 낱말을 담아야 센다(하한 ② 셈에도 적용)
//   ㉢ 한 cue 의 한 말 조각 안 `//` 3개 이상 잇달아 ㉣ open 첫 문장 틀(「」 속 · 내용 낱말을 지운 꼴)이 다른 문항과 같다
const TAG_STOP = new Set(['왜', '봐', '봐요', '됐지', '됐죠', '됐어', '됐어요', '그렇지', '그렇죠', '그래', '그래요', '다음', '문장', '문장은', '이거', '이게', '그거', '그게', '뭐', '뭐야', '뭐죠', '뭘까', '맞지', '맞죠', '맞아', '맞아요', '아니', '아니야', '아니죠', '근데', '그럼', '여러분', '이제', '여기', '거기', '어디', '이건', '그건', '정답', '선지', '지문', '번째', '출제자', '학생', '문제', '함정', '근거', '이번', '무엇', '어떻게', '그래서', '그러면', '그렇다면', '하나', '두개', '진짜', '정말', '바로', '다시', '먼저'])
const KO_TAIL = /(?:으로는|으로|에서|에게|까지|부터|처럼|보다|이라는|라는|이에요|예요|이다|하다|한다|했다|된다|되는|하는|하고|이고|에는|이야|과|와|은|는|이|가|을|를|의|에|도|만|로|요|죠|야|지)$/
/** 내용 낱말 후보 — 한국어 2자 이상(끝 조사 · 어미를 덜어 냄) · 영어 2자 이상 비불용어 */
const contentTokens = (s: string): string[] => [
  ...words(s).filter((w) => w.length >= 2 && !EN_STOP.has(w)),
  ...(s.match(/[가-힣]+/g) ?? []).map((w) => w.replace(KO_TAIL, '')).filter((w) => w.length >= 2 && !TAG_STOP.has(w)),
]
/** 문항 내용 낱말 — 지문 · 선지 · 발문(--source 있을 때) + 분석 글(note 짝 · lureHow · case_line) */
function itemContentSet(it: ItemEntry, src?: Source): string[] {
  const texts: string[] = [it.case_line?.cue ?? '', ...(it.case_line?.quotes ?? []), ...Object.values(it.note.lureHow ?? {})]
  for (const pr of [...(it.note.pairs?.answer ?? []), ...Object.values(it.note.pairs?.lures ?? {}).flat()]) texts.push(pr.from, pr.to, pr.k)
  if (src) texts.push(...src.sentences.map((x) => x.text), ...choiceTexts(src.choices), src.stem ?? '')
  // 원천이 없을 때(--voice-only)는 이 문항의 영어 인용 · 오답 조각 · 멈춤 보기가 지문 · 선지 말을 옮긴 자리다(한국어 풀이 허용)
  if (it.lecture) {
    for (const l of Object.values(it.lecture.lures)) for (const f of [l.long, l.short]) if (f) texts.push(...stringsOf(f))
    for (const f of [it.lecture.open, it.lecture.transform]) {
      for (const c of f.cues) for (const x of c.s) if (typeof x !== 'string') texts.push('en' in x ? x.en : x.to)
      for (const ps of (f.pauses ?? []) as { prompt?: string; options?: string[] }[]) texts.push(...(ps.options ?? []))
    }
  }
  return [...new Set(texts.filter((x): x is string => typeof x === 'string').flatMap(contentTokens))]
}
const tokHit = (w: string, hay: string[]) => hay.some((h) => w === h || (Math.min(w.length, h.length) >= 2 && (h.startsWith(w) || w.startsWith(h))))
const hasContent = (text: string, hay: string[]) => contentTokens(text).some((w) => tokHit(w, hay))
const tbKey = (t: TurnBack) => `${repeatKey(t.q)}→${repeatKey(t.a)}`
let TB_HAY = new Map<ItemEntry, string[]>()
/** 금표본 id(P1 · df8036eab) — 2026 회차는 전부 금표본 */
const GOLD_IDS = new Set(['2015#34', '2017#42', '2018#42', 'M1809#30', 'M2609#29', 'M2609#36', 'M2609#30'])
/** 21:55 ② — open 둘째 문장이 「여러분」으로 시작하는 문항 id(회차) */
const YEOREOBUN2 = new Set<string>()
const fillYeoreobun2 = (items: Record<string, ItemEntry>) => {
  for (const [id, it] of Object.entries(items)) {
    if (!it.lecture) continue
    const ss = sentencesOf(it.lecture.open).filter((x) => /[가-힣]/.test(x))
    const head = (x?: string) => !!x && /^여러분/.test(x.replace(/^[\s/]+/, ''))
    // 둘째 문장 머리 또는 둘째 cue 첫 문장 머리(M2309 심사 7 — 심사는 cue 단위로 본다)
    const c2 = it.lecture.open.cues[1] ? sentencesOf({ cues: [it.lecture.open.cues[1]] } as Frag).find((x) => /[가-힣]/.test(x)) : undefined
    const first = it.lecture.open.cues[0]?.s.find((x): x is string => typeof x === 'string') ?? ''
    const afterQuote = /^「[^」]*」\s*여러분/.test(first.trim())
    if (head(ss[1]) || head(c2) || afterQuote) YEOREOBUN2.add(id)
  }
}
const turnBacks = (f: Frag, it?: ItemEntry) => {
  const hay = it ? TB_HAY.get(it) : undefined
  return turnBackPairs(f).filter((t) => !hay || hasContent(`${t.q} ${t.a}`, hay)).length
}
/** open 첫 문장 틀 — 「」 속 · 영어 · 내용 낱말을 지운 꼴(공백 · 문장부호 제외) */
function openFrame(it: ItemEntry): string {
  if (!it.lecture) return ''
  const first = sentencesOf(it.lecture.open).find((x) => /[가-힣]/.test(x)) ?? ''
  const hay = TB_HAY.get(it) ?? []
  let f = first.replace(/「[^」]*」/g, '「」').replace(/[«"“][^»"”]*[»"”]/g, '「」').replace(/[A-Za-z']+/g, '')
  for (const w of (f.match(/[가-힣]+/g) ?? []).map((x) => x.replace(KO_TAIL, '')).filter((x) => x.length >= 2 && tokHit(x, hay))) f = f.split(w).join('')
  return repeatKey(f)
}
function tagStopper(it: ItemEntry, pairCount: Map<string, number>, frameCount: Map<string, number>): string[] {
  const out: string[] = []
  if (!it.lecture) return out
  const hay = TB_HAY.get(it) ?? []
  const frags: [string, Frag][] = [['open', it.lecture.open], ['transform', it.lecture.transform], ...Object.entries(it.lecture.lures).flatMap(([n, l]) => [[`lure ${n} long`, l.long], [`lure ${n} short`, l.short]] as [string, Frag][])]
  for (const [label, f] of frags) {
    for (const t of turnBackPairs(f)) {
      const n = pairCount.get(tbKey(t)) ?? 0
      if (n >= 2) out.push(`딱지 ㉠: ${label} 되묻기 「${t.q.slice(0, 12)} → ${t.a.slice(0, 12)}」가 회차 ${n}문항에 글자 그대로`)
    }
    for (const c of f.cues) {
      const n = Math.max(0, ...c.s.map((x) => (typeof x === 'string' ? x.split('//').length - 1 : 0)))
      if (n >= 3) out.push(`딱지 ㉢: ${label} 한 말 조각에 // ${n}개 잇달아`)
    }
  }
  const empty = [it.lecture.open, it.lecture.transform].flatMap(turnBackPairs).filter((t) => !hasContent(`${t.q} ${t.a}`, hay))
  if (empty.length && process.env.TAG_DEBUG) console.error(empty.map((t) => `${t.q} → ${t.a}`).join(' ¦ '))
  // 실패는 내용 없는 되묻기가 한 조각 안에 2개 이상 잇달아 붙은 꼴(「// 왜? // 봐 봐. // 됐지?」) — 한 개는 하한 ② 셈에서 0회로만 친다
  for (const [label, f] of frags) {
    const ps = turnBackPairs(f)
    for (let i = 0; i + 1 < ps.length; i++)
      if (!hasContent(`${ps[i].q} ${ps[i].a}`, hay) && !hasContent(`${ps[i + 1].q} ${ps[i + 1].a}`, hay)) {
        out.push(`딱지 ㉡: ${label} 내용 낱말 없는 되묻기 잇달아(「${ps[i].q.slice(0, 10)}」 「${ps[i + 1].q.slice(0, 10)}」 — 하한 ② 셈에서 0회)`)
        break
      }
  }
  const fr = openFrame(it)
  if (fr.length >= 4 && (frameCount.get(fr) ?? 0) >= 2) out.push(`딱지 ㉣: open 첫 문장 틀이 회차 ${frameCount.get(fr)}문항과 같다(「${fr.slice(0, 16)}」)`)
  return [...new Set(out)]
}
const countIn = (hay: string, needle: string) => (needle ? flat(hay).split(flat(needle)).length - 1 : 0)
const VOICE_RULES = ['①', '②', '③', '④', '⑤', '⑥'] as const
type VoiceRule = (typeof VOICE_RULES)[number]
/** 문항 하나의 화법 원측정값 — 문턱은 VOICE_MIN 이 따로 쥔다(금표본 보정 · --voice-metrics 로 원값을 뽑는다) */
type VoiceMetrics = {
  hasLecture: boolean
  openQuote: boolean // ① open 에 속말 「 」
  misconceptionAt: number // ① 오해를 깨는 말이 처음 나오는 open 문장 번호(1부터, 없으면 0)
  tbOpen: number // ② open 되묻기
  tbTransform: number // ② transform 되묻기
  tbLureMax: number // ② 오답 긴 판 되묻기 최댓값(오답 없으면 -1)
  casual: number // ③ 반말 말끝 문장
  polite: number // ③ 높임 문장
  takeaway: number // ④ 가져갈 구절 transform 안 횟수(최댓값)
  takeawayClose: boolean // ④ transform 마지막 cue 에 가져갈 구절(맺음)
  examiner: boolean | null // ⑤ 오답 긴 판 출제자 주어(오답 없으면 null)
  shortOpen: number // ⑥
  shortTransform: number // ⑥
}
function voiceMetrics(it: ItemEntry): VoiceMetrics {
  const m: VoiceMetrics = { hasLecture: !!it.lecture, openQuote: false, misconceptionAt: 0, tbOpen: 0, tbTransform: 0, tbLureMax: -1, casual: 0, polite: 0, takeaway: 0, takeawayClose: false, examiner: null, shortOpen: 0, shortTransform: 0 }
  if (!it.lecture) return m
  const { open, transform } = it.lecture
  const longs = Object.values(it.lecture.lures).map((l) => l.long).filter(Boolean)
  m.openQuote = /「[^」]+」/.test(stringsOf(open).join(' '))
  m.misconceptionAt = sentencesOf(open).filter((s) => /[가-힣]/.test(s)).findIndex((s) => VOICE_MISCONCEPTION.test(s)) + 1
  m.tbOpen = turnBacks(open, it)
  m.tbTransform = turnBacks(transform, it)
  if (longs.length) m.tbLureMax = Math.max(...longs.map((f) => turnBacks(f, it)))
  const ends = [...sentencesOf(open), ...sentencesOf(transform)].filter((s) => /[가-힣]/.test(s) && !LINES.has(repeatKey(s))).map(voiceEnd).filter((s) => /[가-힣]$/.test(s))
  m.casual = ends.filter((s) => VOICE_CASUAL.test(s)).length
  m.polite = ends.filter((s) => VOICE_POLITE.test(s)).length
  const tw = TAKEAWAYS[it.type_id]
  const phrases = [tw?.core, tw?.method, tw?.but, it.case_line?.cue]
    .filter((x): x is string => !!x)
    .map((x) => x.trim().replace(/[.]$/, ''))
    .flatMap((x) => [x, x.replace(/^\S+에서는\s+/, '')]) // 「선지에서는 동사 하나, 목적어 하나」의 몸통 「동사 하나, 목적어 하나」
  m.takeaway = Math.max(0, ...phrases.map((ph) => countIn(stringsOf(transform).join(' '), ph)))
  const last = transform.cues.at(-1)
  const lastText = last ? last.s.map((x) => (typeof x === 'string' ? x : 'en' in x ? x.en : x.to)).join(' ') : ''
  m.takeawayClose = phrases.some((ph) => countIn(lastText, ph) > 0)
  if (longs.length) m.examiner = longs.some((f) => /출제자(?:가|는)/.test(stringsOf(f).join(' ')))
  const shorts = (f: Frag) => sentencesOf(f).filter((s) => /[가-힣]/.test(s) && [...s.replace(/[\s.,?!…·'"“”‘’「」()~]/g, '')].length <= VOICE_SHORT_MAX).length
  m.shortOpen = shorts(open)
  m.shortTransform = shorts(transform)
  return m
}
/**
 * 문턱 — 금표본(P1 24 · 2026 수능 28, 겹침 빼고 35문항)의 80% 이상이 통과하는 가장 높은 값(검수 세션 19:58 KST).
 * 보정 표: docs/csat-learner/COMPLETION_BASELINE.md 「화법 하한 금표본 보정」. 보정 뒤에도 금표본 50% 미만이면 경고(WARN)로 내린다.
 */
const VOICE_MIN = {
  misconceptionWithin: 99, // ①b 오해 깨기 — 첫 N 문장 안. 어느 문턱도 금표본 80% 미달(첫 2문장 9% · open 어디든 74%) → open 어디든 + 경고
  tbOpen: 1, // ② open 되묻기
  tbTransform: 3, // ② transform 되묻기
  tbLure: 1, // ② 오답 긴 판 되묻기(가장 많은 판) — 0 이면 보지 않는다
  casual: 1, // ③ 반말 말끝
  polite: 1, // ③ 높임
  takeaway: 1, // ④ 가져갈 구절 transform 안
  takeawayClose: true, // ④ 맺음 cue 에 구절
  shortOpen: 2, // ⑥
  shortTransform: 7, // ⑥
}
/** 실패가 아니라 경고로 내린 부분(금표본 50% 미만) */
const VOICE_WARN = new Set<string>(['①b'])
type VoiceFinding = { rule: VoiceRule; part: string; msg: string; warn: boolean }
function voiceFloor(it: ItemEntry): VoiceFinding[] {
  const out: VoiceFinding[] = []
  const add = (rule: VoiceRule, part: string, msg: string) => out.push({ rule, part, msg, warn: VOICE_WARN.has(part) })
  const m = voiceMetrics(it)
  if (!m.hasLecture) return [{ rule: '①', part: '①a', msg: '강의 조각 없음', warn: false }]
  const V = VOICE_MIN
  if (!m.openQuote) add('①', '①a', 'open 에 학습자 속말 「 」 없음')
  if (!m.misconceptionAt || m.misconceptionAt > V.misconceptionWithin) add('①', '①b', V.misconceptionWithin >= 99 ? 'open 에 오해를 깨는 말(아니 · 근데 · 틀려 …) 없음' : `open 첫 ${V.misconceptionWithin}문장에 오해를 깨는 말(아니 · 근데 · 틀려 …) 없음`)
  if (m.tbOpen < V.tbOpen) add('②', '②', `open 되묻기 ${m.tbOpen}회 — ${V.tbOpen}회 이상`)
  if (m.tbTransform < V.tbTransform) add('②', '②', `transform 되묻기 ${m.tbTransform}회 — ${V.tbTransform}회 이상`)
  if (V.tbLure > 0 && m.tbLureMax >= 0 && m.tbLureMax < V.tbLure) add('②', '②', `오답 긴 판 되묻기 최대 ${m.tbLureMax}회 — ${V.tbLure}회 이상`)
  if (m.casual < V.casual) add('③', '③', `반말 말끝 문장 ${m.casual}개 — ${V.casual}개 이상`)
  if (m.polite < V.polite) add('③', '③', `높임 문장 ${m.polite}개 — ${V.polite}개 이상(전부 반말)`)
  if (m.takeaway < V.takeaway) add('④', '④', `가져갈 구절(유형 한 줄 core · method 또는 case_line)이 transform 에 ${m.takeaway}회 — ${V.takeaway}회 이상`)
  if (V.takeawayClose && !m.takeawayClose) add('④', '④', 'transform 맺음 cue 에 가져갈 구절 없음')
  if (m.examiner === false) add('⑤', '⑤', '오답 긴 판에 출제자 주어(「출제자가」 · 「출제자는」) 없음')
  if (m.shortOpen < V.shortOpen) add('⑥', '⑥', `open 짧은 문장(${VOICE_SHORT_MAX}자 이하) ${m.shortOpen}개 — ${V.shortOpen}개 이상`)
  if (m.shortTransform < V.shortTransform) add('⑥', '⑥', `transform 짧은 문장(${VOICE_SHORT_MAX}자 이하) ${m.shortTransform}개 — ${V.shortTransform}개 이상`)
  return out
}
const VOICE_METRICS = process.argv.includes('--voice-metrics')
const VOICE_ONLY = VOICE_METRICS || process.argv.includes('--voice-only')

// ── 19:25 심사 탈락 항목(INBOX ⓑ4 · ⓑ6) — 경고가 아니라 실패 ─────────────
// ㉮ 분석 용어 ㉯ 회차 안 되풀이 문장(통념 숫자 포함) ㉰ 원장 걸음 문장 낭독
/** ㉮ 분석 용어 — 강의(한국어)에 나오면 해설문이다. 「축」은 홀로 선 명사만(축구 · 축하 · 압축 · 단축 · 축적은 아님) */
const JARGON: [string, RegExp][] = [
  ['성분', /성분/],
  ['축', /(?<![가-힣])축(?:이|을|은|의|에|으로|과|도|만)?(?![가-힣])|(?<![가-힣])축\s*문장/],
  ['역접', /역접/],
  ['대조·부정 말', /대조\s*[·ㆍ]?\s*부정\s*말|대조\s*말|부정\s*말/],
  ['대응', /대응/],
  ['층위', /층위/],
  ['표지', /표지/],
]
const JARGON_OPEN: [string, RegExp][] = [['모양', /모양/]]
const koStrings = (f: Frag) => f.cues.flatMap((c) => c.s.filter((x): x is string => typeof x === 'string'))
/** ㉯ 정규화 — 앞뒤 공백 · 겹친 공백 · 끝 문장부호. 15자 이상만 본다 */
const norm1925 = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/[\s.?!…~,]+$/, '')
const TAKE_PARTS = new Set(Object.values(TAKEAWAYS).flatMap((t) => [t.line, t.core, t.method, t.but, t.conditionLine, ...t.branchLines.map((b) => b.line), ...endingLines(t).flatMap((l) => l.match(/[^.?!]+[.?!]*/g) ?? [])]).filter(Boolean).map(norm1925))
const sentRepeat = new Map<string, Set<string>>()
for (const [id, it] of Object.entries(file.items)) {
  if (!it.lecture) continue
  const all = [it.lecture.open, it.lecture.transform, ...Object.values(it.lecture.lures).flatMap((l) => [l.long, l.short])]
  for (const s of all.filter(Boolean).flatMap(sentencesOf)) {
    const k = norm1925(s)
    if (!/[가-힣]/.test(k) || [...k].length < 15 || TAKE_PARTS.has(k)) continue
    sentRepeat.set(k, (sentRepeat.get(k) ?? new Set()).add(id))
  }
}
/**
 * ㉰ 원장 걸음 문장 낭독 — criteria.json types[type].method[].step 을 강의가 소리 내어 읽으면 탈락.
 * 걸음 문장은 지문 낱말을 끼워 넣어 읽히므로 전체 일치 대신 끝 「다.」를 뗀 앞머리 12자(공백 제외)가 transform 에 그대로 있는지만 본다.
 */
const LEDGER = JSON.parse(fs.readFileSync(path.resolve('src/lib/csat/method/ledger/criteria.json'), 'utf8')) as { types: Record<string, { method?: { step: string; say?: string }[] }> }
/**
 * 고정 함정 이름 대조용 정규화 — 강의 문자열은 영어를 지운 뒤 용어를 찾으므로 이름도 같은 꼴로 맞춘다(INBOX 20:55 #14).
 * 한글 없는 괄호(「(For example)」 · 「(to rule out)」)와 끝 괄호 꼬리표는 떼고, 영어를 지우고, 공백을 하나로 모은다.
 */
const normTrapName = (s: string, tail = true) =>
  s
    .replace(/\s*[(（][^)）가-힣]*[)）]/g, '')
    .replace(tail ? /\s*[(（][^)）]*[)）]\s*$/ : /(?!)/, ' ')
    .replace(/[A-Za-z]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
const TRAP_NAMES_ALL = new Set([...sources.values()].flatMap((src) => (src?.choice_analysis ?? []).map((c) => normTrapName(c.trap ?? '')).filter((n) => n.length >= 2)))
function lecture1925(it: ItemEntry): string[] {
  const out: string[] = []
  if (!it.lecture) return out
  const frags: [string, Frag][] = [['open', it.lecture.open], ['transform', it.lecture.transform], ...Object.entries(it.lecture.lures).flatMap(([n, l]) => [[`lure ${n} long`, l.long], [`lure ${n} short`, l.short]] as [string, Frag][])]
  for (const [label, f] of frags) {
    if (!f) continue
    for (const s of koStrings(f)) {
      // 분석 자료의 함정 이름(choices[].trap · 「삽입문 표지 근거 부재」 등)은 말해야 하는 고정 이름이라 용어 검사에서 뺀다(규칙끼리 충돌 해소)
      let ko = normTrapName(s, false) // 강의 쪽은 한글 든 괄호를 남긴다(용어가 숨지 않게)
      for (const nm of TRAP_NAMES_ALL) if (nm && ko.includes(nm)) ko = ko.split(nm).join(' ')
      for (const [name, re] of [...JARGON, ...(label === 'open' ? JARGON_OPEN : [])]) {
        const m = ko.match(re)
        if (m) out.push(`19:25 분석 용어 「${name}」: ${label} 「${s.slice(Math.max(0, (m.index ?? 0) - 8), (m.index ?? 0) + 12).trim()}」`)
      }
    }
    for (const s of sentencesOf(f)) {
      const ids = STYLE_DEVICE.test(s) ? undefined : sentRepeat.get(norm1925(s))
      if (ids && ids.size >= 2) out.push(`19:25 회차 되풀이 문장 ${ids.size}문항: ${label} 「${s.slice(0, 24)}…」`)
    }
  }
  // 맺음 한 줄 · 조건 갈래 맺음(core + but)은 원장 글자 그대로가 규칙이라 낭독 검사에서 뺀다
  const t1925 = TAKEAWAYS[it.type_id]
  const tr = flat(koStrings(it.lecture.transform).filter((x) => !t1925 || ![t1925.line, t1925.conditionLine, t1925.but].includes(x)).join(' '))
  for (const m of LEDGER.types[it.type_id]?.method ?? []) {
    const stem = flat(m.step.replace(/다\.?\s*$/, '')).slice(0, 12)
    if (stem.length >= 8 && tr.includes(stem)) out.push(`19:25 원장 걸음 문장 낭독: transform 「${m.step.slice(0, 20)}…」`)
  }
  // 20:05 2a — 변환 조각이 원장 걸음 이름(say)을 하나 이상 부른다(화면 걸음 제목과 같은 말). 없으면 옛 해설문이다
  const says = (LEDGER.types[it.type_id]?.method ?? []).map((m) => m.say).filter((x): x is string => !!x)
  if (says.length && !says.some((x) => tr.includes(flat(x)))) out.push('20:05 걸음 이름(say) 없음: transform 이 원장 걸음 이름을 한 번도 부르지 않는다')
  return [...new Set(out)]
}

// ── 20:55 #14 조건 갈래 맺음 — 조건 갈래로 푼 문항이 기본 맺음(takeaway.line)으로 끝나면 실패 ─────────────
// 규칙(19:45 ㉮): 원장 takeaway.but 의 조건 갈래로 푼 문항의 transform 끝 = conditionLine(core + but).
// 6a 는 line · conditionLine 둘 중 하나로 끝나기만 보므로 「갈래로 풀고 기본 맺음」(2017#23)을 못 잡았다.
// 「but 갈래로 풀었다」는 아래 신호 중 하나 — 오탐을 줄이려고 문항 자체의 명시 증거만 쓴다:
//   ㉠ fit — m5/fit/<EX>.json 이 「조건 밖」이고 그 condition 이 but 과 변별 낱말 2개 이상 겹친다(다른 갈래 조건은 but 맺음 대상이 아니다)
//   ㉡ 건너뜀↔맺음 모순 — transform 한 문장이 부정 · 건너뜀 말(아니에요 · 없어요 · 건너뛰 …)로 takeaway.method 에만 있는 낱말
//      (core · but · but 갈래 걸음 낱말을 뺀 것)을 부정한다. 기본 맺음이 방금 건너뛴 걸음을 다시 시키게 된다.
//      영어가 섞인 문장은 지문 낱말 이야기라 빼고, 부정 말은 그 낱말 뒤 8자(공백 제외) 안에 와야 하며 「~와 · ~과 · ~나」로 늘어놓은 낱말은 세지 않는다(「sending, 진짜 동사가 없어요」 「날짜 같은 다른 숫자와 섞일 일도 없어요」 오탐)
//      예: 2017#23 「뒤집는 말로 꺾이는 글은 아니에요」 → 맺음 「… 뒤집는 말 뒤를 잡는다」
//   ㉢ 부정 조건 성립 — but 조건 마디(첫 쉼표 앞)가 「없으면 · 않으면」 꼴이고, transform 이 부정 · 건너뜀 말로 그 조건 마디 낱말(영어 표지 포함)을 말한다.
//      예: R-BLANK 「뒤집는 말이 없으니 바로 같은 뜻 문장 찾기」
// 「A가 아니라 B」 · 「~만이 아니라」는 대조라 건너뜀 말로 치지 않는다(아니라 제외). 빈칸 · 단락 같은 자리 이름은 변별 낱말이 아니다.
// 갈래 걸음 이름(say)을 불렀다는 것만으로는 세지 않는다 — 기본 풀이 끝에 확인 걸음으로 부르는 강의가 많다(2025#30 「반대말 넣어 보기」).
const COND_GENERIC = new Set(['선지', '지문', '문장', '밑줄', '있으면', '없으면', '않으면', '없으니', '있는', '경우', '보고', '본다', '맞댄다', '가른다', '정한다', '먼저', '대신', '같은', '말이', '그대로', '빈칸', '단락', '첫머리', '머리'])
const COND_SKIP = /아니에요|아니죠|아니야|없어요|없죠|없으니|없네|없잖|건너뛰|건너뜀|생략|필요\s*없|안\s*봐도/
const FIT_FILE = path.resolve('../../scripts/csat/method/m5/fit', `${file.exam}.json`)
const FIT = fs.existsSync(FIT_FILE) ? (JSON.parse(fs.readFileSync(FIT_FILE, 'utf8')) as { items: Record<string, { fit?: string; condition?: string | null }> }).items : {}
type LedgerType = { method?: { step: string; say?: string }[]; entry?: { branches?: { ask: string; then_method_index: number[] }[] } }
const koToks = (s: string) => [...new Set((s.match(/[가-힣]+/g) ?? []).map((w) => w.replace(KO_TAIL, '')).filter((w) => w.length >= 2 && !COND_GENERIC.has(w)))]
const overlap = (a: string[], b: string[]) => a.filter((w) => tokHit(w, b)).length
// 21:15 #14 보강: fit 조건 말이 원장 but 과 낱말이 하나만 겹쳐 ㉠ 을 빠져나간 것(2021#26 「선지가 반대말로 바뀐 꼴이면」).
// 낱말 겹침 1개로 낮추면 다른 조건(R-SUMMARY 「결론이 한 문장으로…」 · R-PURPOSE 「용건이 흩어진 글」)까지 걸려, but 과 같은 뜻인 fit 조건을 닫힌 목록으로 둔다.
const BUT_ALIAS: Record<string, string[]> = {
  'R-FACT': ['선지가 반대말로 바뀐 꼴이면'],
  'R-INSERT': ['주어진 문장이 앞보다 뒤를 여는 꼴'],
  'X-BLANK': ['빈칸 뒤 문장이 빈칸 말을 받아 이을 때'],
  'R-BLANK': ['대조 신호 없이 같은 방향으로만 이어질 때'],
}
function conditionEnding(id: string, it: ItemEntry): string[] {
  const t = TAKEAWAYS[it.type_id]
  if (!t || !it.lecture) return []
  const trEnd = flat(sentencesOf(it.lecture.transform).join(' '))
  // 21:15 #14: fit 이 조건 밖이고 그 condition 갈래 줄이 있으면 맺음은 그 갈래 줄(endingLineFor)이어야 한다
  const fitE = FIT[id]
  const want = endingLineFor(t, fitE)
  if (fitE?.fit === '조건 밖' && t.branchLines.some((b) => b.when === fitE.condition)) {
    return trEnd.endsWith(flat(want)) ? [] : [`21:15 조건 갈래 맺음: fit 갈래 「${fitE.condition}」인데 transform 끝이 endingLineFor 줄 「${want}」이 아니다`]
  }
  if (endingLines(t).filter((l) => l !== t.line).some((l) => trEnd.endsWith(flat(l)))) return []
  const lt = (LEDGER.types[it.type_id] ?? {}) as LedgerType
  const butToks = koToks(t.but)
  const fired: string[] = []
  // ㉠
  const fit = FIT[id]
  if (fit?.fit === '조건 밖' && fit.condition && (overlap(koToks(fit.condition), butToks) >= 2 || BUT_ALIAS[it.type_id]?.includes(fit.condition))) fired.push(`㉠ fit 조건 「${fit.condition}」`)
  // 맺음 문장을 뺀 transform 문장들 — 부정 · 건너뜀 말이 든 것만
  const skipSents = koStrings(it.lecture.transform)
    .filter((x) => x !== t.line)
    .flatMap((x) => x.split('//'))
    .flatMap((x) => x.match(/[^.?!]+[.?!]*/g) ?? [])
    .map((x) => x.trim())
    .filter((x) => COND_SKIP.test(x))
  // ㉡
  const scored = (lt.entry?.branches ?? []).map((b) => ({ b, s: overlap(koToks(b.ask), butToks) })).sort((x, y) => y.s - x.s)
  const butSteps = scored[0]?.s >= 2 ? scored[0].b.then_method_index.map((i) => lt.method?.[i]).filter(Boolean) : []
  const keep = [...koToks(t.core), ...butToks, ...butSteps.flatMap((m) => koToks(`${m!.step} ${m!.say ?? ''}`))]
  const methodOnly = koToks(t.method).filter((w) => !tokHit(w, keep))
  // 21:15 #14: fit 이 「통함」이면 건너뜀 말은 기본 풀이 안의 판단(R-PURPOSE 「시키는 일은 없어요」 → 전하는 내용이 목적)이라 ㉡ 을 세지 않는다
  for (const s of fit?.fit === '통함' ? [] : skipSents.filter((x) => !/[A-Za-z]/.test(x))) {
    const f = flat(s)
    const neg = f.search(COND_SKIP)
    const hit = koToks(s).filter((w) => {
      const m = methodOnly.find((h) => tokHit(w, [h]))
      if (!m) return false
      const at = f.indexOf(w)
      return at >= 0 && neg > at && neg - (at + w.length) <= 8 && !/^(?:와|과|이나|나)/.test(f.slice(at + w.length))
    })
    if (hit.length) {
      fired.push(`㉡ 건너뜀 「${s.slice(0, 24)}」(${hit.join('·')})`)
      break
    }
  }
  // ㉢
  const condClause = t.but.split(',')[0]
  if (/(?:없|않|아니)(?:으면|면)/.test(condClause)) {
    const condKo = koToks(condClause)
    const condEn = new Set(words(condClause).filter((w) => w.length >= 2))
    for (const s of skipSents) {
      const hit = [...koToks(s).filter((w) => tokHit(w, condKo)), ...words(s).filter((w) => condEn.has(w))]
      if (hit.length) {
        fired.push(`㉢ 조건 성립 「${s.slice(0, 24)}」(${[...new Set(hit)].join('·')})`)
        break
      }
    }
  }
  if (!fired.length) return []
  return [`20:55 조건 갈래 맺음: but 갈래로 풀었는데 transform 끝이 conditionLine(core + but)이 아니다 — ${fired.join(' · ')}`]
}

const report: Record<string, string[]> = {}
const voiceReport: Record<string, string[]> = {}
const voiceWarn: Record<string, string[]> = {}
const voiceMetricsOut: Record<string, VoiceMetrics> = {}
const tagReport: Record<string, string[]> = {}
TB_HAY = new Map(Object.entries(file.items).map(([id, it]) => [it, itemContentSet(it, sources.get(id))]))
fillYeoreobun2(file.items)
const tbPairCount = new Map<string, number>()
const frameCount = new Map<string, number>()
for (const it of Object.values(file.items)) {
  if (!it.lecture) continue
  const all = [it.lecture.open, it.lecture.transform, ...Object.values(it.lecture.lures).flatMap((l) => [l.long, l.short])]
  for (const k of new Set(all.flatMap(turnBackPairs).map(tbKey))) tbPairCount.set(k, (tbPairCount.get(k) ?? 0) + 1)
  const fr = openFrame(it)
  if (fr) frameCount.set(fr, (frameCount.get(fr) ?? 0) + 1)
}
for (const [id, it] of Object.entries(file.items)) {
  if (ONLY && id !== ONLY) continue
  const p: string[] = []
  // 화법 하한 — 원천 자료 없이도 본다
  const vAll = voiceFloor(it)
  const tags = tagStopper(it, tbPairCount, frameCount)
  tagReport[id] = tags
  // 원천 자료가 없는 문항 · --voice-only 에서도 19:25 · 20:05 낱말 검사(용어 · 되풀이 · step 낭독 · say)는 원천 없이 돈다
  const l1925 = VOICE_ONLY || !sources.get(id) ? lecture1925(it) : []
  const vf = [...tags, ...conditionEnding(id, it), ...vAll.filter((v) => !v.warn).map((v) => `화법 하한 ${v.rule}: ${v.msg}`), ...l1925]
  voiceReport[id] = vf
  voiceWarn[id] = vAll.filter((v) => v.warn).map((v) => `화법 경고 ${v.rule}: ${v.msg}`)
  voiceMetricsOut[id] = voiceMetrics(it)
  if (VOICE_ONLY) continue
  const src = sources.get(id)
  if (!src) {
    report[id] = ['원천 자료(--source)에 문항이 없다', ...vf]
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
    // 인용은 case_line 근거 문장 안에 있어야 한다(2차 심사: 인용이 밑줄 · 주어진 문장 · 다른 문장에 있던 4건)
    const evText = normEn(src.sentences.filter((s) => it.case_line!.evidence.includes(s.k)).map((s) => s.text).join(' '))
    for (const q of it.case_line.quotes ?? [])
      for (const part of q.split(/…|\.\.\./).map((s) => s.trim()).filter((s) => words(s).length))
        if (!evText.includes(normEn(part))) p.push(`case_line 인용(${words(part).length}낱말)이 case_line 근거 문장 ${it.case_line.evidence.join(',')} 안에 없다`)
    if (BUNDLE_LEFTOVER.test(cue)) p.push('case_line 에 묶음 잔재 낱말')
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
    // 조건 갈래로 푼 문항은 끝 = core + but(검수 세션 19:45 ㉮)
    if (t) {
      const tEnd = flat(sentencesOf(it.lecture.transform).join(' '))
      if (![t.line, t.conditionLine, ...t.branchLines.map((b) => b.line)].some((l) => tEnd.endsWith(flat(l)))) p.push('근거→정답 조각 끝이 takeaway.ts 한 줄(또는 조건 갈래 맺음 core + but)과 글자 그대로 같지 않다')
    }
    // 6b 판단 전 누설 — 여는 말에 정답 번호 · 정답 선지 문구
    const open = stringsOf(it.lecture.open).join(' ')
    if (ans != null) {
      if (new RegExp(`${ans}\\s*번|(?<![가-힣])${KO_NUM[ans]}\\s+번|[①②③④⑤]`).test(open)) p.push('여는 말이 선지 번호를 말한다(판단 전 누설)')
      const at = choiceTexts(src.choices)[ans - 1]
      if (at && sharesRun(open, at)) p.push('여는 말이 정답 선지와 6자 이상 겹친다(판단 전 누설)')
    }
    // 6b' 판단 전 누설 확대(1차 심사 탈락 원인 1위 · INBOX 19:20 ②) — 판단 전에 보이는 것은 여는 말과 그 멈춤(prompt · options)이다
    if (ans != null) for (const m of preJudgmentLeaks(it, src, ans, allowed)) p.push(`판단 전 누설: ${m}`)
    // 6b'' 사실 대조(탈락 원인 3위) — 조각이 말하는 선지 번호 · 문장 위치 · 수가 원천과 맞는지
    for (const m of factMismatches(it, src, ans, allowed)) p.push(`사실 대조: ${m}`)
    // 6c 오답 조각: 오답마다 긴 판 · 짧은 판 + 함정 이름
    for (const n of wrong) {
      const l = it.lecture.lures[n]
      if (!l?.long || !l?.short) {
        p.push(`오답 ${n} 긴 판 · 짧은 판 누락`)
        continue
      }
      const onScreen = OVERLAY_TRAPS.get(id)
      const label = onScreen?.has(n) ? (onScreen.get(n) ?? undefined) : (src.choice_analysis ?? []).find((c) => String(c.n) === n)?.trap
      for (const [kind, f] of [['long', l.long], ['short', l.short]] as const) for (const m of trapIssues(stringsOf(f).join(' '), label, it.type_id, it.noStamp === true)) p.push(`오답 ${n} ${kind}: ${m}`)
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
      for (const s of sentencesOf(f)) if (/[가-힣]/.test(s) && syllables(s) > SENT_MAX && !LINES.has(repeatKey(s))) p.push(`${label} 한 문장 ${syllables(s)}음절 — ${SENT_MAX} 초과`)
      const all = stringsOf(f).join(' ')
      for (const re of [...BELITTLE, ...BANNED]) if (re.test(all)) p.push(`${label} 금지 낱말(${re.source})`)
      for (const re of ORDINAL) {
        const m = all.match(re)
        if (m) p.push(`${label} 서수로 위치를 말한다(「${m[0]}」) — 인용이나 내용으로 가리킨다`)
      }
      for (const s of sentencesOf(f).filter(repeatable)) {
        const n = repeatCount.get(repeatKey(s)) ?? 0
        if (n >= REPEAT_MAX) p.push(`${label} 틀 문장 — 회차 파일 ${n}문항(「${s.slice(0, 20)}…」)`)
      }
      for (const s of new Set(sentencesOf(f).filter((x) => repeatable3(x) && !repeatable(x)))) {
        const n = repeat3Count.get(repeatKey(s)) ?? 0
        if (n >= REPEAT3_ITEMS) p.push(`${label} 틀 문장 — 회차 파일 ${n}문항(「${s.slice(0, 20)}…」)`)
      }
      // 반말 검사는 뺀다(검수 세션 2026-12-05 17:50): SPEC_V2 §5 ⑥ — 높임과 반말을 오가는 것이 이 강의의 화법이다. 「이랬지」 「누구야?」 「됐지?」 「봐 봐」를 막으면 해설 낭독으로 돌아간다.
      void banmal
      if (BUNDLE_LEFTOVER.test(all)) p.push(`${label} 묶음 잔재 낱말(${all.match(BUNDLE_LEFTOVER)![0]})`)
    }
    p.push(...innerRepeats(it))
    // 6e sentence:k 조각의 영어 인용은 그 k 문장 안에 있어야 한다(3차 심사: 2026#19 인용이 옆 문장에 있었다)
    // 6f 오답 조각이 강조하는 문장 k 는 그 오답의 lureSpots 안이어야 한다(3차 심사: 2015#34)
    const fragsK: [string, Frag, string | null][] = [
      ['open', it.lecture.open, null],
      ['transform', it.lecture.transform, null],
      ...Object.entries(it.lecture.lures).flatMap(([n, l]) => [[`lure ${n} long`, l.long, n], [`lure ${n} short`, l.short, n]] as [string, Frag, string | null][]),
    ]
    for (const [label, f, n] of fragsK)
      for (const c of f.cues) {
        const m = /^sentence:(\d+)$/.exec(c.t)
        if (!m) continue
        const k = Number(m[1])
        const sk = normEn(src.sentences.find((s) => s.k === k)?.text ?? '')
        const qs: string[] = []
        for (const x of c.s) {
          if (typeof x !== 'string') {
            if ('en' in x) qs.push(x.en)
            continue
          }
          for (const mm of x.matchAll(/[«「]([^»」]*)[»」]/g)) if (isEn(mm[1])) qs.push(mm[1])
        }
        for (const q of qs)
          for (const part of q.split(/…|\.\.\./).map((s) => s.trim()).filter((s) => words(s).length))
            if (!sk.includes(normEn(part)) && !normEn(choiceTexts(src.choices).join(' ')).includes(normEn(part))) p.push(`${label} sentence:${k} 조각의 인용 「${part.slice(0, 30)}」 이 그 문장에 없다`)
        if (n && it.note.lureSpots?.[n] && !it.note.lureSpots[n].includes(k)) p.push(`${label} 강조 문장 ${k} 가 오답 ${n} 의 lureSpots(${it.note.lureSpots[n].join(',')}) 밖`)
      }
    // case_line · lureHow 도 서수 금지
    for (const s of [it.case_line?.cue ?? '', ...Object.values(it.note.lureHow ?? {})]) for (const re of ORDINAL) if (re.test(s)) p.push('case_line · lureHow 가 서수로 위치를 말한다')
    if (!stringsOf(it.lecture.open).join(' ').includes('여러분')) p.push('여는 말에 「여러분」 없음(WRITER)')
    // 21:55 즉시 ① 오답 조각 끝을 함정 이름 한 줄로 닫지 않는다 — 끝은 그 선지에서만 성립하는 한마디
    // 금표본(P1 · df8036eab)은 손대지 않으므로 이 규칙에서 뺀다
    if (!GOLD_IDS.has(id) && file.exam !== '2026') for (const [n, l] of Object.entries(it.lecture.lures))
      for (const [kind, fr] of [['long', l.long], ['short', l.short]] as [string, Frag | undefined][]) {
        if (!fr) continue
        const last = sentencesOf(fr).filter((x) => /[가-힣]/.test(x)).at(-1) ?? ''
        const endsOnName = TRAP_END_NAMES.some((nm) => new RegExp(`${nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(선지)?(이에요|예요|이죠|죠|입니다|이다|이야|야)?[.!…]*$`).test(last.trim()))
        if (endsOnName || /함정(이에요|이죠|입니다|이다|이야|예요)?[.!…]*$/.test(last.trim()) || /^\S+\s*함정[.,]/.test(last.trim())) p.push(`lure ${n} ${kind} 끝이 함정 이름 한 줄(「${last.slice(0, 20)}」) — 21:55 ①`)
      }
    // 21:55 즉시 ② 「여러분,」을 회차 안에서 늘 둘째 문장 머리에 두지 않는다 — 회차 3문항까지
    if (YEOREOBUN2.has(id) && YEOREOBUN2.size > 3) p.push(`open 둘째 문장 「여러분」 머리 틀 — 회차 ${YEOREOBUN2.size}문항(3까지) · 21:55 ②`)
    p.push(...lecture1925(it))
  }
  // 6g 묶음 잔재는 문항 객체의 모든 문자열에서 본다(3차 심사: pauses 의 prompt 「앞 문항에서…」가 빠져나갔다)
  const walk = (v: unknown, at: string): void => {
    if (typeof v === 'string') {
      const m = v.match(BUNDLE_LEFTOVER)
      if (m && !p.some((x) => x.includes('묶음 잔재'))) p.push(`${at} 묶음 잔재 낱말(${m[0]})`)
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`))
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, at ? `${at}.${k}` : k)
  }
  walk(it, '')
  report[id] = [...p, ...vf]
}

if (VOICE_METRICS) {
  console.log(JSON.stringify({ exam: file.exam, metrics: voiceMetricsOut }))
  process.exit(0)
}
if (VOICE_ONLY) {
  const vids = Object.keys(voiceReport)
  const vok = vids.filter((id) => !voiceReport[id].length)
  console.log(`${file.exam}: 화법 하한 통과 ${vok.length}/${vids.length} · 딱지 막이 실패 ${vids.filter((id) => tagReport[id].length).length}`)
  for (const r of ['㉠', '㉡', '㉢', '㉣']) console.log(` 딱지 ${r} 실패 ${vids.filter((id) => tagReport[id].some((m) => m.startsWith(`딱지 ${r}`))).length}`)
  for (const r of VOICE_RULES) console.log(` 규칙 ${r} 실패 ${vids.filter((id) => voiceReport[id].some((m) => m.startsWith(`화법 하한 ${r}`))).length}`)
  for (const id of vids) if (voiceReport[id].length) console.log(` · ${id}: ${voiceReport[id].join(' / ')}`)
  for (const id of vids) if (voiceWarn[id].length) console.log(` ! ${id}: ${voiceWarn[id].join(' / ')}`)
  process.exit(vok.length === vids.length ? 0 : 1)
}
const ids = Object.keys(report)
const ok = ids.filter((id) => !report[id].length)
console.log(`${file.exam}: 통과 ${ok.length}/${ids.length}`)
for (const id of ids) if (report[id].length) console.log(` · ${id}: ${report[id].join(' / ')}`)
// 경고(탈락 아님): 짧은 결론 문장(공백 · 문장부호 제외 REPEAT_MIN 자 미만)이 여러 문항에 똑같이 나온다 — 문항 근거로 바꿀 후보(3차 심사: 「지문 밖 상식이에요」)
const shortCount = new Map<string, { s: string; ids: Set<string> }>()
for (const [id, it] of Object.entries(file.items)) {
  if (!it.lecture) continue
  const frags = [it.lecture.open, it.lecture.transform, ...Object.values(it.lecture.lures).flatMap((l) => [l.long, l.short])]
  for (const s of frags.flatMap(sentencesOf)) {
    const k = repeatKey(s)
    const n = [...k].length
    if (isEn(s) || LINES.has(k) || STYLE_DEVICE.test(s) || n < 4 || n >= REPEAT_MIN) continue
    const e = shortCount.get(k) ?? { s, ids: new Set<string>() }
    e.ids.add(id)
    shortCount.set(k, e)
  }
}
for (const { s, ids: at } of shortCount.values()) if (at.size >= 2) console.log(` ! 경고 짧은 결론 문장 ${at.size}문항: 「${s}」 (${[...at].join(', ')})`)
process.exitCode = ok.length === ids.length ? 0 : 1
