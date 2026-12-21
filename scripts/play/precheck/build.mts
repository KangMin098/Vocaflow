// scripts/play/precheck/build.mts
// 들머리 확인 묶음 만들기(계약 판 8 §24 · PLAY_METHOD_ALIGNMENT_DESIGN §3.5) — 섬 2~3 유닛 60개 × 다섯 문항.
// Run (repo root): node_modules/.bin/tsx --tsconfig apps/web/tsconfig.json scripts/play/precheck/build.mts [--check]
//   읽기만: shared_dictionary · dictionary_kid_core · play_bundle_releases (REST GET). DB 에 쓰지 않는다.
//   쓰기: apps/web/src/lib/play-factory/precheck/island23-precheck.json · scripts/play/precheck/island23-precheck.report.json
//         · scripts/play/precheck/word-clips-needed-20261221.json (대기열은 건드리지 않는다 — 리드가 넣는다)
// 결정적: 사전 행은 낱말 순으로 정렬하고, 같은 입력이면 같은 출력. 기존 묶음의 reviews[] 는 보존한다.
// 낱말 고르기: 그 유닛 규칙(IPA) 맞음 · 가르친 낱말(그 유닛까지 newWords·sightWords·practiceWords + 글자 섬 꾸러미의 코스·퀴즈 낱말) 아님
//   · kid_safe 또는 dictionary_kid_core · 이름·감탄사·약어·소리 둘 낱말 제외. 보기 둘 = 한 글자(또는 한 글자 묶음)만 다른 아이용 낱말, 발음이 서로 다름.
//   read_pick 은 보기 셋이 모두 글자 섬 그림 낱말일 때만(유닛당 최대 2), 나머지는 listen_pick.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const { CURRICULUM_UNITS } = await import('../../../apps/web/src/lib/play-content/curriculum-plan')
const { precheckSlots, fitsUnitRule, phonemes, soundTokens, focusContrast, PRECHECK_EXCLUDED } = await import('../../../apps/web/src/lib/play-factory/precheck/rules')
const { checkUnitPrecheck, PRECHECK_SCHEMA } = await import('../../../apps/web/src/lib/play-factory/unit-precheck')
type UnitPrecheckBundle = import('../../../apps/web/src/lib/play-factory/unit-precheck').UnitPrecheckBundle
type PrecheckItem = import('../../../apps/web/src/lib/play-factory/unit-precheck').PrecheckItem

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..', '..')
const OUT = join(ROOT, 'apps/web/src/lib/play-factory/precheck/island23-precheck.json')
const REPORT = join(HERE, 'island23-precheck.report.json')
const CLIPS = join(HERE, 'word-clips-needed-20261221.json')
/** revision 2 에서 두 AI 가 모두 승인한 유닛 — 문항을 바이트 그대로 옮긴다(2026-12-21 2차 지시 C4). */
const FROZEN = join(HERE, 'island23-precheck.r2-dev.json')
const LETTER_BUNDLE = join(ROOT, 'scripts/kids/letter-island/letter-island-release.bundle.json')
const VOICE = join(ROOT, 'apps/web/src/lib/play-content/voice-g1.json')
// .env.local 은 메인 작업 공간에만 있다(작업 트리엔 없을 수 있음).
const ENV_PATH = [join(ROOT, 'apps/web/.env.local'), 'D:/workspace/Vocaflow-main-serving/apps/web/.env.local'].find(existsSync)
const checkOnly = process.argv.includes('--check')

/* ── DB 읽기(GET 만) ─────────────────────────────────────────────────────── */
function loadEnv(): { url: string; key: string } {
  if (!ENV_PATH) throw new Error('apps/web/.env.local not found')
  const raw = readFileSync(ENV_PATH, 'utf8')
  const pick = (name: string): string => {
    const m = raw.match(new RegExp('^\\s*' + name + '\\s*=\\s*(.+)\\s*$', 'm'))
    if (!m) throw new Error(name + ' not found in .env.local')
    return m[1]!.trim().replace(/^["']|["']$/g, '')
  }
  return { url: pick('NEXT_PUBLIC_SUPABASE_URL'), key: pick('SUPABASE_SERVICE_ROLE_KEY') }
}
const env = loadEnv()
const PAGE = 1000
function get<T>(path: string): T[] {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const body = execFileSync('curl', ['-s', '-S', '--http1.1', '--fail-with-body', '--retry', '4', '--retry-all-errors', '-H', `apikey: ${env.key}`, '-H', `Authorization: Bearer ${env.key}`,
      '-H', 'Range-Unit: items', '-H', `Range: ${from}-${from + PAGE - 1}`, `${env.url}/rest/v1/${path}`], { maxBuffer: 1 << 28, encoding: 'utf8' })
    const page = JSON.parse(body) as unknown
    if (!Array.isArray(page)) throw new Error(`unexpected response for ${path.split('?')[0]}`)
    rows.push(...(page as T[]))
    if (page.length < PAGE) return rows
  }
}
type DictRow = { word: string; ipa_us: string | null; ipa: string | null; frequency_rank: number | null; archived: boolean | null; kid_safe: boolean | null; primary_pos: string | null }
const SELECT = 'word,ipa_us,ipa,frequency_rank,archived,kid_safe,primary_pos'
const kidCore = new Set(get<{ word: string }>('dictionary_kid_core?select=word').map(r => r.word))
const safeRows = get<DictRow>(`shared_dictionary?select=${SELECT}&kid_safe=is.true`)
const coreRows: DictRow[] = []
const coreMissing = [...kidCore].filter(w => !safeRows.some(r => r.word === w)).sort()
for (let i = 0; i < coreMissing.length; i += 100) coreRows.push(...get<DictRow>(`shared_dictionary?select=${SELECT}&word=in.(${coreMissing.slice(i, i + 100).map(encodeURIComponent).join(',')})`))
const release = get<{ channel: string; bundle_id: string; bundle_revision: string | number }>('play_bundle_releases?select=channel,bundle_id,bundle_revision&channel=eq.default')[0]

/* ── 아이용 낱말 풀 ─────────────────────────────────────────────────────── */
/** 이름·감탄사·약어·영국식 철자·아이에게 맞지 않는 말·소리가 둘인 낱말(heteronym)·불규칙 사이트 워드.
 * 2026-12-21 두 AI 검수 반영: yes(감탄사·눈으로 아는 말) mate(아이 말 아님) include·confuse·refuse(학습어) robe(드묾) fool(욕) drawer. */
const EXCLUDE = new Set(`zero you aha hmm huh hey yeah okay bye mrs sec app email data boo moo wow bop thud mamma momma mama papa mum mummy cosy grey manly lowly
fat hate bully dumb sir tells comes liked times terms used user women taken given known doing going goes being
was were said does done gone come some one two once would could been any many are have give live lose move love other only
read lead tear wind bow row close use wound sow dove bass
the than that this then there they their what when where which while who whole why with from into onto upon
were sure pure tour hour pour four your our flour
etc via re ha hi ow ok ah oh doe sob rot rid angrily eagerly anyway wander cousin iron herb tease dare rare stall upside guard weird pity bore
sew view quite early cheat
yes mate include confuse refuse robe fool drawer`.split(/\s+/).filter(Boolean))
type Entry = { word: string; ipa: string; rank: number; noun: boolean }
const pool = new Map<string, Entry>()
for (const r of [...safeRows, ...coreRows].sort((a, b) => a.word.localeCompare(b.word))) {
  const ipa = r.ipa_us ?? r.ipa
  if (!ipa || r.archived || !/^[a-z]{3,10}$/.test(r.word) || EXCLUDE.has(r.word)) continue
  if (!(r.kid_safe || kidCore.has(r.word))) continue
  if (!pool.has(r.word)) pool.set(r.word, { word: r.word, ipa, rank: r.frequency_rank ?? 99999, noun: r.primary_pos === 'noun' })
}
/** 굴절형(-ing)은 뺀다 — 바탕 낱말이 풀에 있으면(taking·talking). */
for (const w of [...pool.keys()]) { const b = w.replace(/ing$/, ''); if (b !== w && (pool.has(b) || pool.has(b + 'e') || pool.has(b.slice(0, -1)))) pool.delete(w) }
const norm = (ipa: string) => ipa.replace(/[/ˈˌ.ː\s]/g, '').replace(/r/g, 'ɹ').replace(/ɒ/g, 'ɑ')
const soundCache = new Map<string, string[]>()
const sounds = (ipa: string) => soundCache.get(ipa) ?? soundCache.set(ipa, phonemes(norm(ipa))).get(ipa)!
/** 거리 계산용 — r 모음·/ju/ 를 한 덩이로(bark/back · cute/cut 이 소리 하나 차이). */
const tokenCache = new Map<string, string[]>()
const tokens = (ipa: string) => tokenCache.get(ipa) ?? tokenCache.set(ipa, soundTokens(norm(ipa))).get(ipa)!
/** 소리 편집 거리(음소 단위) — 보기는 정답과 소리 하나만 다르다(map/mop, ship/tip, cap/clap). */
function soundDistance(a: string, b: string): number {
  const x = tokens(a), y = tokens(b)
  const d = Array.from({ length: x.length + 1 }, (_, i) => [i, ...Array(y.length).fill(0)])
  for (let j = 1; j <= y.length; j++) d[0][j] = j
  for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1))
  return d[x.length][y.length]
}
/** 섬 2 에서 소리 내어 읽기 쉬운 꼴 — 짧은 모음 하나 + 자음(CVC·CCVC·VC·CVCC). 순위에만 쓴다. */
const DECODABLE2 = (w: string, ipa: string) => /^[b-df-hj-np-tv-z]{0,2}[aeiou][b-df-hj-np-tv-z]{1,2}$/.test(w) && sounds(ipa).filter(p => 'æɛɪɑʌ'.includes(p)).length === 1 && sounds(ipa).every(p => !['aɪ', 'aʊ', 'ɔɪ', 'eɪ', 'oʊ', 'i', 'u', 'ə', 'ɚ', 'ɝ'].includes(p))

/* ── 가르친 낱말(유닛별 누적) ─────────────────────────────────────────────── */
const letterBundle = JSON.parse(readFileSync(LETTER_BUNDLE, 'utf8')) as {
  units: { id: string; wordIds: string[]; courseIds: string[]; quizId?: string }[]; courses: { id: string }[]; quizzes: { id: string }[]
}
function wordsIn(v: unknown, out: Set<string>): void {
  if (Array.isArray(v)) { v.forEach(x => wordsIn(x, out)); return }
  if (!v || typeof v !== 'object') return
  for (const [k, x] of Object.entries(v)) {
    if ((k === 'word' || k === 'answer') && typeof x === 'string' && /^[a-z]+$/.test(x)) out.add(x)
    else wordsIn(x, out)
  }
}
const bundleWordsOf = new Map<string, Set<string>>()
for (const u of letterBundle.units) {
  const s = new Set<string>(u.wordIds)
  for (const c of letterBundle.courses.filter(c => u.courseIds.includes(c.id))) wordsIn(c, s)
  for (const q of letterBundle.quizzes.filter(q => q.id === u.quizId)) wordsIn(q, s)
  bundleWordsOf.set(u.id, s)
}
const taughtThrough = new Map<string, Set<string>>()
{
  const acc = new Set<string>()
  for (const u of letterBundle.units) if (!CURRICULUM_UNITS.some(c => c.id === u.id)) bundleWordsOf.get(u.id)!.forEach(w => acc.add(w)) // colors-race-01 등 섬 1 꾸러미 전용 유닛
  for (const u of CURRICULUM_UNITS) {
    for (const w of [...u.newWords, ...(u.sightWords ?? []), ...(u.practiceWords ?? [])]) acc.add(w)
    bundleWordsOf.get(u.id)?.forEach(w => acc.add(w))
    taughtThrough.set(u.id, new Set(acc))
  }
}
const PICTURED = new Set(CURRICULUM_UNITS.filter(u => u.island === 2).flatMap(u => u.newWords)) // = LETTER_ISLAND_ART_ORDER

/* ── 헷갈리는 보기 ───────────────────────────────────────────────────────── */
/** 앞뒤 같은 글자를 떼고 남는 다른 조각이 각각 2글자 이하(한 글자 또는 한 글자 묶음 바꿈·넣음). 차이 위치를 돌려준다. */
function diffAt(a: string, b: string): number | null {
  if (a === b) return null
  let p = 0
  while (p < a.length && p < b.length && a[p] === b[p]) p++
  let s = 0
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++
  const da = a.length - p - s, db = b.length - p - s
  if (da > 2 || db > 2 || da + db === 0) return null
  if (da + db > 3) return null
  return p
}
type Cand = { word: string; at: number; score: number }
/** tier 0 = 철자 한 글자(묶음)·소리 하나 차이. tier 1 = 물러섬: 철자는 묻지 않고 소리 하나 차이(you/zoo/two). tier 2 = 같은 글자 수에 소리 둘까지(yummy/tummy/funny). tier 3 = 마지막: 같은 첫 글자 · 글자 수 ±1 · 소리 셋까지. 1~3 은 듣고 고르기에서만.
 * 마법의 e 짝(cut/cute)은 소리 거리와 상관없이 늘 받는다. */
const distCache = new Map<string, Cand[]>()
function distractors(unitId: string, target: string, fit: (w: string, i: string) => boolean, allowed: (w: string) => boolean, tier = 0, contrast = 0, fitKey = ''): Cand[] {
  const key = `${unitId}|${target}|${tier}|${contrast}|${fitKey}`
  const hit = distCache.get(key)
  if (hit) return hit.filter(c => allowed(c.word))
  const all = distractorsAll(unitId, target, fit, tier, contrast)
  distCache.set(key, all)
  return all.filter(c => allowed(c.word))
}
/** 소리 하나가 s↔z 로만 바뀐 짝인가. */
function szOnly(a: string, b: string): boolean {
  const x = soundTokens(a), y = soundTokens(b)
  if (x.length !== y.length) return false
  const diff = x.map((p, i) => [p, y[i]]).filter(([p, q]) => p !== q)
  return diff.length === 1 && ['s', 'z'].includes(diff[0][0]) && ['s', 'z'].includes(diff[0][1])
}
function distractorsAll(unitId: string, target: string, fit: (w: string, i: string) => boolean, tier: number, contrast: number): Cand[] {
  // 마법의 e 짝은 섬 2(plan/plane)와 마법의 e 레벨(13)에서만 — 다른 섬 3 유닛에서는 굴절·파생 꼴(breath/breathe)이다
  const magicOk = unitId.startsWith('i2-') || unitId.startsWith('i3-l13-')
  const allowed = (_: string) => true
  const t = pool.get(target)!
  const out: Cand[] = []
  for (const e of pool.values()) {
    if (!allowed(e.word)) continue
    const at = tier ? 0 : diffAt(target, e.word)
    const dist = soundDistance(e.ipa, t.ipa)
    if (at === null || e.word === target || norm(e.ipa) === norm(t.ipa)) continue
    const magicE = e.word + 'e' === target || target + 'e' === e.word // 마법의 e 대비(cut/cute · hop/hope)
    if (magicE && !magicOk) continue
    if (!magicE && (tier < 2 ? dist !== 1 : tier === 2 ? (dist > 2 || e.word.length !== target.length) : (dist > 3 || Math.abs(e.word.length - target.length) > 1 || e.word[0] !== target[0]))) continue
    if (szOnly(t.ipa, e.ipa)) continue // race/raise — 끝소리 s·z 울림만 다른 짝은 한국 아이가 귀로 가르기 어렵다
    const fits = fit(e.word, e.ipa)
    if (contrast === 2 && fits) continue
    if (contrast === 3 && !(focusContrast(unitId, target, t.ipa, e.ipa, e.word) && (dist === 1 || magicE))) continue
    let score = 0
    if (!fits) score += 3
    if (magicE) score += 3 // 규칙 밖 보기 — 규칙 소리를 가려 들어야 고를 수 있다
    if (e.word.length === target.length) score += 2
    if (e.rank < 5000) score += 1
    out.push({ word: e.word, at, score })
  }
  return out.sort((a, b) => b.score - a.score || a.word.localeCompare(b.word))
}
/** 보기 둘 고르기 — 둘끼리도 발음이 달라야 한다. 가능하면 차이 자리가 같은 둘(map/mop/mat 보다 map/mop/mup 꼴). */
function pickTwo(target: string, cands: Cand[], contrast = 0): [string, string] | null {
  for (let i = 0; i < cands.length; i++) for (let j = i + 1; j < cands.length; j++) {
    const a = pool.get(cands[i].word)!, b = pool.get(cands[j].word)!
    if (norm(a.ipa) === norm(b.ipa)) continue
    if (contrast >= 1 && cands[i].score < 3 && cands[j].score < 3) continue // 둘 다 규칙 안 — 규칙 소리를 가리지 않는다
    return [a.word, b.word]
  }
  return null
}

/**
 * 손으로 정한 문항(자동 고르기가 약한 자리). 앞 자리부터 차례로 쓰고, 같은 검사(규칙·풀·가르침·소리 다름)를 그대로 받는다.
 * (revision 3 에서 비움 — 예전 i3-l13-u4 고정 문항은 판정 기준 5 를 자동 고르기로 채운다.)
 */
const PINS: Record<string, { word: string; two: [string, string] }[]> = {
}

/** 그림으로 가르기 어려운 낱말(추상어) — read_pick 보기에서 뺀다(fun). */
const ABSTRACT = new Set(['fun'])
/** 정답 낱말 추가 조건 — s 이어 소리 유닛은 sk·sm·sn·sp·st·sw 두 자음만(sc 철자·scr/str 세 자음 제외), or 유닛은 w 뒤 ar/or(warn·word) 철자 제외. */
const targetOk = (rule: string, w: string) => {
  const name = rule.split(':')[1]
  if (name === 's' && rule.startsWith('i3-')) return /^s[kmnptw][aeiouy]/.test(w)
  if (name === 'or') return !/w[ao]r/.test(w)
  return true
}

/* ── 유닛별 다섯 문항 ───────────────────────────────────────────────────── */
/** 들머리 확인을 두지 않는 유닛 — 글자 이름·대소문자 유닛은 첫소리 듣고 고르기로 재지 못한다(사용자 결정 거리, 2026-12-21 두 AI 검수). */
const EXCLUDED = PRECHECK_EXCLUDED
const units = CURRICULUM_UNITS.filter(u => (u.island === 2 || u.island === 3) && !EXCLUDED[u.id])
const frozen = JSON.parse(readFileSync(FROZEN, 'utf8')) as { dev_unit_ids: string[]; units: { unit_id: string; items: PrecheckItem[] }[] }
const frozenOf = new Map(frozen.units.map(u => [u.unit_id, u]))
if (frozen.dev_unit_ids.some(id => !frozenOf.has(id))) throw new Error('frozen snapshot misses a dev unit')
const usedTargets = new Set<string>()
/** 다른 유닛과 정답·보기 셋이 똑같은 문항은 다시 내지 않는다(앞 답을 기억으로 고르지 않게). */
const usedOptionSets = new Set<string>()
const optionKey = (word: string, two: readonly string[]) => [word, ...[...two].sort()].join('|')
// 굳힌 유닛의 정답·보기 셋은 다른 유닛이 다시 쓰지 않게 먼저 넣는다
for (const u of frozen.units) for (const it of u.items) { usedTargets.add(it.word); usedOptionSets.add(optionKey(it.word, it.options.filter(o => o !== it.word))) }
type ReportItem = { kind: string; word: string; rule: string; distractor_tier: number; contrast: number; focus_contrast: boolean; options: { word: string; ipa: string; taught: boolean; pictured: boolean }[] }
const report: { unit_id: string; focus: string; items: ReportItem[] }[] = []
const built: { unit_id: string; items: PrecheckItem[] }[] = []
/** 정답 자리 — (unit_id, n, 낱말) 해시로 정한다. 결정적이지만 순서 무늬가 없다. */
const answerSlot = (unitId: string, n: number, word: string) => (createHash('sha256').update(`${unitId}|${n}|${word}`).digest()[0] % 3) as 0 | 1 | 2

// (보기 겹침 허용, 철자 물러섬 tier, 대비 contrast: 3 = 보기 하나가 초점 소리에서만 다름 · 2 = 보기 둘 다 규칙 밖 · 1 = 하나 이상 · 0 = 묻지 않음)
const LADDER = [[false, 0, 3], [true, 0, 3], [false, 0, 2], [true, 0, 2], [false, 0, 1], [true, 0, 1], [true, 1, 3], [true, 1, 2], [true, 1, 1], [true, 2, 3], [true, 2, 1], [true, 2, 0], [true, 3, 3], [true, 3, 1], [true, 3, 0]] as const
// 철자 한 글자 차이(tier 0) 안에서 먼저 다른 유닛 정답을 다시 쓰지 않고, 그다음 다시 쓰기 허용 — 물러선 tier 도 같은 순서
const T0 = LADDER.filter(l => l[1] === 0), TN = LADDER.filter(l => l[1] > 0)
const STEPS = [...T0.map(l => [...l, true] as const), ...T0.map(l => [...l, false] as const), ...TN.map(l => [...l, true] as const), ...TN.map(l => [...l, false] as const)]

/** 판정 기준 5 를 못 채운 문항(사다리 전체에서 초점 대비 보기를 못 찾음). */
const weak: string[] = []
for (const unit of units) {
  const taught = taughtThrough.get(unit.id)!
  const fz = frozenOf.get(unit.id)
  if (fz) {
    built.push(fz)
    report.push({ unit_id: unit.id, focus: unit.focus, items: fz.items.map(it => ({ kind: it.kind, word: it.word, rule: 'frozen-r2', distractor_tier: -1, contrast: -1, focus_contrast: it.options.some(o => o !== it.word && focusContrast(unit.id, it.word, pool.get(it.word)!.ipa, pool.get(o)!.ipa, o)), options: it.options.map(o => ({ word: o, ipa: pool.get(o)!.ipa, taught: taught.has(o), pictured: PICTURED.has(o) })) })) })
    continue
  }
  const slots = precheckSlots(unit.id)
  const inUnit = new Set<string>()
  const items: PrecheckItem[] = []
  const rep: ReportItem[] = []
  let reads = 0
  const fresh = (w: string) => !taught.has(w) && !inUnit.has(w)
  /** 모음 글자 자리는 그 글자로 시작하는 낱말 먼저(첫 모음 보충은 뒤). */
  const late = (w: string, rule: string) => { const l = rule.split(':')[1]; return l && l.length === 1 && 'aeiou'.includes(l) && !w.startsWith(l) ? 1 : 0 }
  const rankTarget = (rule: string) => (a: Entry, b: Entry) =>
    late(a.word, rule) - late(b.word, rule) || Number(usedTargets.has(a.word)) - Number(usedTargets.has(b.word)) ||
    (unit.island === 2 ? Number(!DECODABLE2(a.word, a.ipa)) - Number(!DECODABLE2(b.word, b.ipa)) : 0) ||
    Number(a.word.length < 3 || a.word.length > 6) - Number(b.word.length < 3 || b.word.length > 6) || a.rank - b.rank || a.word.length - b.word.length || a.word.localeCompare(b.word)
  const unitTargets = new Set<string>()
  type SlotT = (typeof slots)[number]
  type Chosen = { kind: 'read_pick' | 'listen_pick'; word: string; two: [string, string]; rule: string; tier: number; contrast: number }
  /** 보기 둘 — contrast 3 은 초점 소리 짝 하나 + 나머지 규칙 대비 짝. 다른 유닛과 같은 문항(정답+보기 셋)은 거른다. */
  const pair = (word: string, slot: SlotT, allowed: (w: string) => boolean, tier: number, contrast: number): [string, string] | null => {
    const ok = (two: [string, string] | null) => (two && !usedOptionSets.has(optionKey(word, two)) ? two : null)
    if (contrast !== 3) {
      const cands = distractors(unit.id, word, slot.fit, allowed, tier, contrast, slot.rule)
      for (let i = 0; i < cands.length; i++) for (let j = i + 1; j < cands.length; j++) {
        const two = ok(pickTwo(word, [cands[i], cands[j]], contrast))
        if (two) return two
      }
      return null
    }
    const focusC = distractors(unit.id, word, slot.fit, allowed, tier, 3, slot.rule)
    const anyC = distractors(unit.id, word, slot.fit, allowed, tier, 1, slot.rule)
    for (const a of focusC) for (const b of anyC) {
      if (a.word === b.word) continue
      const two = ok(pickTwo(word, [a, b], 0))
      if (two) return two
    }
    return null
  }
  /** 한 자리 고르기. relaxed = 보기는 앞 문항의 (정답 아닌) 보기와 겹쳐도 된다. */
  const choose = (slot: SlotT, relaxed: boolean, tier: number, contrast: number, noReuse: boolean): Chosen | null => {
    const fitting = [...pool.values()].filter(e => fresh(e.word) && !(noReuse && usedTargets.has(e.word)) && slot.fit(e.word, e.ipa) && fitsUnitRule(unit.id, e.word, e.ipa) && targetOk(slot.rule, e.word)).sort(rankTarget(slot.rule))
    // 짧은 낱말 먼저(섬 2 3~6 · 섬 3 3~7), 모자라면 길이 제한 없이
    const short = fitting.filter(e => e.word.length >= 3 && e.word.length <= (unit.island === 2 ? 6 : 7))
    const targets = [...short, ...fitting.filter(e => !short.includes(e))]
    const free = (w: string) => (relaxed ? !unitTargets.has(w) : !inUnit.has(w))
    // read_pick: 보기 셋 모두 글자 섬 그림이 있는 이름씨(그림으로 가를 수 있는 낱말)일 때만(유닛당 최대 2)
    if (unit.island === 2 && reads < 2 && !tier) {
      const picturable = (w: string) => PICTURED.has(w) && pool.get(w)!.noun && !ABSTRACT.has(w)
      for (const t of targets.filter(e => picturable(e.word) && !usedTargets.has(e.word))) {
        const two = pair(t.word, slot, w => picturable(w) && free(w), 0, contrast)
        if (two) { reads++; return { kind: 'read_pick', word: t.word, two, rule: slot.rule, tier, contrast } }
      }
    }
    for (const t of targets) {
      const two = pair(t.word, slot, free, tier, contrast)
      if (two) return { kind: 'listen_pick', word: t.word, two, rule: slot.rule, tier, contrast }
    }
    return null
  }
  const pins = [...(PINS[unit.id] ?? [])]
  for (const [k, slot] of slots.entries()) {
    const pin = pins.shift()
    if (pin) {
      const t = pool.get(pin.word)
      const opts = [pin.word, ...pin.two].map(w => pool.get(w))
      if (!t || !fresh(t.word) || !fitsUnitRule(unit.id, t.word, t.ipa) || opts.some(o => !o) || new Set(opts.map(o => norm(o!.ipa))).size !== 3)
        throw new Error(`${unit.id}: pin ${pin.word} fails checks`)
    }
    let chosen: Chosen | null = pin ? { kind: 'listen_pick', word: pin.word, two: pin.two, rule: `${slot.rule}:pin`, tier: -1, contrast: -1 } : null
    // 그 자리 규칙으로 사다리 전체를 먼저(복습·섞어 읽기 유닛이 규칙마다 하나씩 되게), 모자라면 같은 유닛의 다른 규칙 자리
    const order = [slot, ...slots.filter(x => x.rule !== slot.rule)]
    // 유닛마다 다섯 가운데 둘 이상은 보기 하나가 초점 소리에서만 달라야 한다 — 남은 자리로 못 채우게 되면 그 자리는 초점 대비부터
    // revision 3: 모든 문항이 판정 기준 5 — 초점 대비 보기 하나 이상(사다리 전체·같은 유닛 다른 규칙 자리까지), 끝내 없으면 예전 사다리로 채우고 weak 로 알린다
    const strict = STEPS.filter(st => st[2] === 3)
    for (const steps of [strict, STEPS]) {
      for (const sl of order) {
        if (chosen) break
        for (const [relaxed, tier, contrast, noReuse] of steps) { chosen = choose(sl, relaxed, tier, contrast, noReuse); if (chosen) break }
      }
    }
    if (!chosen) throw new Error(`${unit.id} slot ${k + 1} (${slot.rule}): no word with two confusable options`)
    const n = k + 1, at = answerSlot(unit.id, n, chosen.word)
    const opts = [...chosen.two]
    opts.splice(at, 0, chosen.word)
    const ipa = pool.get(chosen.word)!.ipa
    items.push({ kind: chosen.kind, word: chosen.word, options: opts as [string, string, string], answer: at, ipa })
    for (const o of opts) inUnit.add(o)
    unitTargets.add(chosen.word)
    usedTargets.add(chosen.word)
    usedOptionSets.add(optionKey(chosen.word, chosen.two))
    const fc = chosen.two.some(o => focusContrast(unit.id, chosen!.word, ipa, pool.get(o)!.ipa, o))
    if (!fc) weak.push(`${unit.id}#${n}:${chosen.word}`)
    rep.push({ kind: chosen.kind, word: chosen.word, rule: chosen.rule, distractor_tier: chosen.tier, contrast: chosen.contrast, focus_contrast: fc, options: opts.map(o => ({ word: o, ipa: pool.get(o)!.ipa, taught: taught.has(o), pictured: PICTURED.has(o) })) })
  }
  const problems = checkUnitPrecheck({ unit_id: unit.id, items }, taught)
  if (problems.length) throw new Error(`${unit.id}: ${problems.join(', ')}`)
  built.push({ unit_id: unit.id, items })
  report.push({ unit_id: unit.id, focus: unit.focus, items: rep })
}

/* ── 낱말 클립(word/<w>) 필요 목록 ──────────────────────────────────────── */
const voice = JSON.parse(readFileSync(VOICE, 'utf8')) as { clips?: unknown }
const clipIds = new Set<string>(Array.isArray(voice.clips) ? (voice.clips as { id?: string }[]).map(c => c.id ?? '') : Object.keys((voice.clips ?? {}) as object))
const needed = new Map<string, Set<string>>()
const need = (w: string, unitId: string) => { if (!clipIds.has(`word/${w}`)) (needed.get(w) ?? needed.set(w, new Set()).get(w)!).add(unitId) }
for (const u of built) for (const it of u.items) {
  if (it.kind === 'listen_pick') need(it.word, u.unit_id)
  else for (const o of it.options) if (!PICTURED.has(o)) need(o, u.unit_id)
}
const clips = [...needed.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([word, us]) => ({ word, clip_id: `word/${word}`, units: [...us].sort() }))

/* ── 쓰기 ──────────────────────────────────────────────────────────────── */
const prev = existsSync(OUT) ? (JSON.parse(readFileSync(OUT, 'utf8')) as UnitPrecheckBundle) : null
const bundle: UnitPrecheckBundle & { dev_unit_ids: string[] } = {
  schema: PRECHECK_SCHEMA,
  revision: 3,
  release: 'dev',
  ...(release ? { course_bundle: { id: release.bundle_id, revision: String(release.bundle_revision) } } : {}),
  units: built,
  reviews: [],
  dev_unit_ids: frozen.dev_unit_ids,
}
const text = JSON.stringify(bundle, null, 1) + '\n'
const counts = { units: built.length, items: built.reduce((s, u) => s + u.items.length, 0), listen_pick: built.flatMap(u => u.items).filter(i => i.kind === 'listen_pick').length, read_pick: built.flatMap(u => u.items).filter(i => i.kind === 'read_pick').length, clips_needed: clips.length, pool: pool.size }
if (checkOnly) {
  const same = prev && JSON.stringify({ ...prev, reviews: [] }) === JSON.stringify({ ...bundle, reviews: [] })
  console.log(JSON.stringify({ ...counts, same_as_file: !!same }))
  process.exit(same ? 0 : 1)
}
writeFileSync(OUT, text)
writeFileSync(REPORT, JSON.stringify({ generated_by: 'scripts/play/precheck/build.mts', course_bundle: bundle.course_bundle ?? null, counts, excluded: Object.entries(EXCLUDED).map(([unit_id, reason]) => ({ unit_id, reason })), units: report }, null, 1) + '\n')
writeFileSync(CLIPS, JSON.stringify(clips, null, 1) + '\n')
console.log(JSON.stringify(counts))
console.log(JSON.stringify({ weak }))
