// scripts/play/own-stories/unit-fit-check-isl4.mts
// 29차(2026-12-27) — 섬 4(낱말 섬) 유닛 맞춤 이야기 검사(읽기만 · DB·네트워크 없음). 섬 3 검사(unit-fit-check-isl3.mts)와 같은 규칙에서 다른 것:
//   낱말 범위 = unit-fit-steps-isl4.json(통합 가지 word-island.draft.ts 의 유닛별 실제 쓰인 낱말) · 단계 = 섬 1~3 날 단계 + 섬 4 유닛 끝 한 단계씩.
//   문장당 낱말 10 이하(섬 3 은 8) · 파닉스 % 대신 「섬 4 새 낱말 %」(기능어 아닌 낱말 중 섬 4 그 유닛까지 새 낱말 비율 · 정보).
// 통과 = 읽어 주기 처음 코스가 그 유닛(새 낱말을 더하는 유닛) 또는 그 유닛 이전(되짚기 6·12·18·24·30). 혼자 읽기는 표시만(★).
// 실행(Vocaflow-play-integration/apps/web): node <tsx cli> --conditions=react-server --tsconfig tsconfig.json ../../../Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-check-isl4.mts <stories.json> [--packet <packet.json>] [--json]
import fs from 'node:fs'
import path from 'node:path'
import { readAloudChoice, READ_ALOUD_FUNCTION_WORDS } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/read-aloud-fit'
import { bookCoverage } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/book-reads'
import { COVERAGE } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/motto'

type Page = { n: number; picture: { words?: string[] }; text: string }
type Q = { prompt_ko: string; choices: number[]; answer: number; evidence: { illustration: number; basis: 'text' | 'picture'; quote?: string } }
type Story = { id: string; unitNo: number; unit: string; title: string; premeet?: string[]; pages: Page[]; question: Q }
type Step = { n: number; island: number; unitNo: number; unitInIsland: number; day: number; learned: string[] }
type Unit = { unitInIsland: number; unit: string; new_words: string[]; learned_through: string[] }
export const PAGES = { min: 7, max: 10 }
export const SENTENCES = { min: 1, max: 2 }
export const WORDS_PER_SENTENCE_MAX = 10
const NOW = new Date('2026-12-27T00:00:00Z')

const args = process.argv.slice(2)
const file = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--packet')
if (!file) throw new Error('사용: unit-fit-check-isl4.mts <stories.json> [--packet <packet.json>] [--json]')
const pi = args.indexOf('--packet')
const HERE = path.resolve('../../../Vocaflow-play-method-admin/scripts/play/own-stories')
const U = (JSON.parse(fs.readFileSync(path.join(HERE, 'unit-fit-steps-isl4.json'), 'utf8')) as { units: Unit[] }).units
const base = JSON.parse(fs.readFileSync(path.join(HERE, 'unit-fit-steps-isl1-6.json'), 'utf8')) as { steps: Step[] }
const early = base.steps.filter((s) => s.island <= 3)
const last3 = early.at(-1)!
const steps: Step[] = [...early, ...U.map((u, i) => ({ n: last3.n + i + 1, island: 4, unitNo: last3.unitNo + i + 1, unitInIsland: u.unitInIsland, day: 5, learned: u.learned_through }))]
const unitNoOf = (u: Unit) => last3.unitNo + u.unitInIsland
const packetFile = pi >= 0 ? args[pi + 1] : 'C:/Users/kille/AppData/Local/Temp/claude/ab709ecb0589c9ae/97589042-002c-4bd2-882f-a81d850d8126/scratchpad/r29/packet4/packet.json'
const packet = JSON.parse(fs.readFileSync(packetFile, 'utf8')) as { words: Record<string, string | null> }
const tokens = (t: string) => t.toLowerCase().replace(/[’']/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) ?? []
const knownIn = (w: string, k: Set<string>) => k.has(w) || (w.endsWith('es') && k.has(w.slice(0, -2))) || (w.endsWith('s') && k.has(w.slice(0, -1)))
export const sentencesOf = (t: string) => t.trim().split(/(?<=[.!?])\s+/).filter(Boolean)
const at = (st: Step | undefined) => st ? { n: st.n, island: st.island, unitInIsland: st.unitInIsland, unitNo: st.unitNo, day: st.day } : null
const pct = (x: number) => Math.round(x * 1000) / 10

export function checkStory(s: Story) {
  const issues: string[] = []
  const u = U.find((x) => x.unitInIsland === s.unitNo)
  if (!u || u.unit !== s.unit) return { id: s.id, unitNo: s.unitNo, ok: false, issues: ['unit'], aloud: null, alone: null, unitMatch: false, aloneInUnit: false, addsWords: false, fresh: [] as string[], unitWordsUsed: [] as string[], newPct: 0, coverageAtUnitEnd: 0, pages: 0 }
  const pages = s.pages ?? []
  if (pages.length < PAGES.min || pages.length > PAGES.max) issues.push(`pages:${pages.length}`)
  pages.forEach((p, i) => {
    if (p.n !== i + 1) issues.push(`page_n:${i + 1}`)
    const ss = sentencesOf(p.text)
    if (ss.length < SENTENCES.min || ss.length > SENTENCES.max || !/[.!?]$/.test(p.text.trim()) || ss.some((x) => !/[.!?]$/.test(x))) issues.push(`sentences:p${p.n}:${ss.length}`)
    if (ss.some((x) => tokens(x).length > WORDS_PER_SENTENCE_MAX)) issues.push(`long:p${p.n}`)
    const ws = p.picture?.words ?? []
    if (ws.length < 1 || ws.length > 2 || ws.some((w) => !packet.words[w])) issues.push(`picture:p${p.n}`)
  })
  const learned = new Set(u.learned_through)
  const premeet = (s.premeet ?? []).map((w) => w.toLowerCase())
  if (premeet.length > 3) issues.push(`premeet>3:${premeet.length}`)
  const fresh = new Set<string>()
  const all = pages.flatMap((p) => tokens(p.text))
  for (const w of all) {
    if (READ_ALOUD_FUNCTION_WORDS.has(w) || knownIn(w, learned)) continue
    fresh.add(w)
    if (!premeet.some((m) => knownIn(w, new Set([m])))) issues.push(`word:${w}`)
  }
  const isl4New = new Set(U.filter((x) => x.unitInIsland <= s.unitNo).flatMap((x) => x.new_words))
  const content = all.filter((w) => !READ_ALOUD_FUNCTION_WORDS.has(w))
  const newPct = content.length ? pct(content.filter((w) => knownIn(w, isl4New)).length / content.length) : 0
  const q = s.question
  const c = q?.choices ?? []
  if (!q || typeof q.prompt_ko !== 'string' || q.prompt_ko.trim().length < 4) issues.push('q.prompt')
  if (c.length < 2 || c.length > 3 || new Set(c).size !== c.length || c.some((i) => !Number.isInteger(i) || i < 0 || i >= pages.length)) issues.push('q.choices')
  if (!q || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= c.length) issues.push('q.answer')
  else if (q.evidence?.illustration !== c[q.answer]) issues.push('q.evidence_not_answer')
  else if (!['text', 'picture'].includes(q.evidence.basis)) issues.push('q.basis')
  const book = { pages: pages.map((p) => ({ text: p.text })) } as never
  const aloud = steps.find((st) => readAloudChoice(pages.map((p) => ({ text: p.text })), st.learned, premeet).eligible)
  const alone = steps.find((st) => bookCoverage(book, st.learned, NOW) >= COVERAGE.independent)
  if (!aloud) issues.push('never_appears')
  const addsWords = u.new_words.length > 0
  const myNo = unitNoOf(u)
  const unitMatch = !!aloud && aloud.unitNo === myNo
  if (aloud && addsWords && !unitMatch) issues.push(`unit_mismatch:${aloud.island}-${aloud.unitInIsland}`)
  if (aloud && !addsWords && aloud.unitNo > myNo) issues.push(`late:${aloud.island}-${aloud.unitInIsland}`)
  const aloneInUnit = !!alone && (addsWords ? alone.unitNo === myNo : alone.unitNo <= myNo)
  const unitWordsUsed = [...new Set(all.filter((w) => u.new_words.some((n) => knownIn(w, new Set([n])))))]
  return { id: s.id, unitNo: s.unitNo, ok: issues.length === 0, issues, aloud: at(aloud), alone: at(alone), unitMatch, aloneInUnit, addsWords, fresh: [...fresh], unitWordsUsed, newPct, coverageAtUnitEnd: pct(bookCoverage(book, u.learned_through, NOW)), pages: pages.length }
}

const data = JSON.parse(fs.readFileSync(file, 'utf8')) as { stories: Story[] }
const res = data.stories.map(checkStory)
const f = (x: ReturnType<typeof at>) => x ? `${x.n}(섬${x.island}-${x.unitInIsland})` : '없음'
if (args.includes('--json')) console.log(JSON.stringify(res, null, 1))
else for (const r of res) console.log(`${r.ok ? 'OK ' : 'NG '} 섬4-U${r.unitNo} ${r.id} · 읽어 주기 ${f(r.aloud)}${r.aloud ? ` 유닛${r.unitMatch ? '맞음' : r.addsWords ? '다름' : '다름(낱말 안 더하는 유닛)'}` : ''} · 혼자 읽기 ${f(r.alone)}${r.aloneInUnit ? '★' : ''}(유닛 끝 ${r.coverageAtUnitEnd}%) · 섬4 새 낱말 ${r.newPct}% · 유닛 낱말 ${r.unitWordsUsed.join(',') || '-'}${r.issues.length ? ` · ${r.issues.join(' ')}` : ''}`)
