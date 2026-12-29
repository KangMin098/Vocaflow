// scripts/play/own-stories/unit-fit-check-isl2.mts
// 열리는 책 11차 §3 — 섬 2(글자 섬) 유닛 맞춤 이야기 검사(읽기만 · DB·네트워크 없음). 섬 1 검사(unit-fit-check.mts)와 같은 규칙에서 둘만 다르다:
//   6~10쪽 · 쪽마다 한두 문장(문장당 8낱말 이하). 배운 낱말 = unit-fit-steps-isl23.json(course-fit-isl23.mts --steps-out — 섬 1 을 마친 아이에게 섬 2 코스가 더한 낱말).
// 판정 = 앱 readAloudChoice(feat/play-method read-aloud-fit.ts 그대로). 처음 나오는 코스는 섬 1~3 코스 전체에서 찾고, 새 낱말을 더하는 섬 2 유닛이면 그 유닛 안이어야 한다.
// 실행(Vocaflow-play-method/apps/web): node <tsx cli> --tsconfig tsconfig.json ../../../Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-check-isl2.mts <stories.json> [--packet <packet.json>] [--json]
import fs from 'node:fs'
import path from 'node:path'
import { readAloudChoice, READ_ALOUD_FUNCTION_WORDS } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/read-aloud-fit'
import { knowledgeWords, surfaceWords } from '../../../apps/web/src/lib/play-content/word-tokens'

type Page = { n: number; picture: { words?: string[]; scene?: string; focus?: string }; text: string }
type Q = { prompt_ko: string; choices: number[]; answer: number; evidence: { illustration: number; basis: 'text' | 'picture'; quote?: string } }
type Story = { id: string; unitNo: number; unit: string; title: string; premeet?: string[]; pages: Page[]; question: Q }
export const PAGES = { min: 6, max: 10 }
export const SENTENCES = { min: 1, max: 2 }
export const WORDS_PER_SENTENCE_MAX = 8

const args = process.argv.slice(2)
const file = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--packet')
if (!file) throw new Error('사용: unit-fit-check-isl2.mts <stories.json> [--packet <packet.json>] [--json]')
const pi = args.indexOf('--packet')
const HERE = path.resolve('../../../Vocaflow-play-method-admin/scripts/play/own-stories')
const S = JSON.parse(fs.readFileSync(path.join(HERE, 'unit-fit-steps-isl23.json'), 'utf8')) as { units: { island: number; unitNo: number; unitInIsland: number; unit: string; new_words: string[]; learned_through: string[]; courses: number[] }[]; steps: { n: number; island: number; unitNo: number; unitInIsland: number; day: number; learned: string[] }[] }
const packetFile = pi >= 0 ? args[pi + 1] : 'C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/r11/packet2/packet.json'
const packet = JSON.parse(fs.readFileSync(packetFile, 'utf8')) as { words: Record<string, string | null> }
// 길이(쪽·문장 낱말 수)는 겉 낱말(surfaceWords · don't 한 낱말), 새 낱말 판정은 앎 판정(knowledgeWords · don't → do·not).
const tokens = (t: string) => surfaceWords(t)
const knowTokens = (t: string) => knowledgeWords(t)
const knownIn = (w: string, k: Set<string>) => k.has(w) || (w.endsWith('es') && k.has(w.slice(0, -2))) || (w.endsWith('s') && k.has(w.slice(0, -1)))
/** 문장 나누기: 끝 부호(. ! ?) 뒤 공백 또는 끝. */
export const sentencesOf = (t: string) => t.trim().split(/(?<=[.!?])\s+/).filter(Boolean)

export function checkStory(s: Story) {
  const issues: string[] = []
  // unitNo = 섬 2 안 유닛 번호(1~30)
  const u = S.units.find((x) => x.island === 2 && x.unitInIsland === s.unitNo)
  if (!u || u.unit !== s.unit) return { id: s.id, unitNo: s.unitNo, ok: false, issues: ['unit'], first: null, unitMatch: false, addsWords: false, fresh: [], unitWordsUsed: [], pages: 0 }
  const pages = s.pages ?? []
  if (pages.length < PAGES.min || pages.length > PAGES.max) issues.push(`pages:${pages.length}`)
  pages.forEach((p, i) => {
    if (p.n !== i + 1) issues.push(`page_n:${i + 1}`)
    const ss = sentencesOf(p.text)
    if (ss.length < SENTENCES.min || ss.length > SENTENCES.max || !/[.!?]$/.test(p.text.trim()) || ss.some((x) => !/[.!?]$/.test(x))) issues.push(`sentences:p${p.n}:${ss.length}`)
    if (ss.some((x) => tokens(x).length > WORDS_PER_SENTENCE_MAX)) issues.push(`long:p${p.n}`)
    const ws = p.picture?.words ?? []
    if (p.picture?.scene) { if (!fs.existsSync(p.picture.scene)) issues.push(`scene_missing:p${p.n}`) }
    else if (ws.length < 1 || ws.length > 2 || ws.some((w) => !packet.words[w])) issues.push(`picture:p${p.n}`)
  })
  const learned = new Set(u.learned_through)
  const premeet = (s.premeet ?? []).map((w) => w.toLowerCase())
  if (premeet.length > 3) issues.push(`premeet>3:${premeet.length}`)
  const fresh = new Set<string>()
  for (const p of pages) for (const w of knowTokens(p.text)) {
    if (READ_ALOUD_FUNCTION_WORDS.has(w) || knownIn(w, learned)) continue
    fresh.add(w)
    if (!premeet.some((m) => knownIn(w, new Set([m])))) issues.push(`word:${w}`)
  }
  const q = s.question
  const c = q?.choices ?? []
  if (!q || typeof q.prompt_ko !== 'string' || q.prompt_ko.trim().length < 4) issues.push('q.prompt')
  if (c.length < 2 || c.length > 3 || new Set(c).size !== c.length || c.some((i) => !Number.isInteger(i) || i < 0 || i >= pages.length)) issues.push('q.choices')
  if (!q || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= c.length) issues.push('q.answer')
  else if (q.evidence?.illustration !== c[q.answer]) issues.push('q.evidence_not_answer')
  else if (!['text', 'picture'].includes(q.evidence.basis)) issues.push('q.basis')
  let first: { n: number; island: number; unitInIsland: number; unitNo: number; day: number; base: number; premeetNeeded: number | null } | null = null
  for (const st of S.steps) {
    const r = readAloudChoice(pages.map((p) => ({ text: p.text })), st.learned, premeet)
    if (r.eligible) { first = { n: st.n, island: st.island, unitInIsland: st.unitInIsland, unitNo: st.unitNo, day: st.day, base: Math.round(r.base.ratio * 1000) / 10, premeetNeeded: r.premeetNeeded }; break }
  }
  if (!first) issues.push('never_appears')
  const addsWords = u.new_words.length > 0
  const unitMatch = !!first && first.unitNo === u.unitNo
  if (first && addsWords && !unitMatch) issues.push(`unit_mismatch:${first.island}-${first.unitInIsland}`)
  if (first && !addsWords && first.unitNo > u.unitNo) issues.push(`late:${first.island}-${first.unitInIsland}`)
  const unitWordsUsed = [...new Set(pages.flatMap((p) => knowTokens(p.text)).filter((w) => u.new_words.some((n) => knownIn(w, new Set([n])))))]
  return { id: s.id, unitNo: s.unitNo, ok: issues.length === 0, issues, first, unitMatch, addsWords, fresh: [...fresh], unitWordsUsed, pages: pages.length }
}

const data = JSON.parse(fs.readFileSync(file, 'utf8')) as { stories: Story[] }
const res = data.stories.map(checkStory)
if (args.includes('--json')) console.log(JSON.stringify(res, null, 1))
else for (const r of res) console.log(`${r.ok ? 'OK ' : 'NG '} 섬2-U${r.unitNo} ${r.id} · 처음 ${r.first ? `${r.first.n}(섬${r.first.island}-${r.first.unitInIsland}·${r.first.day}일 base ${r.first.base}% 미리${r.first.premeetNeeded})` : '없음'}${r.first ? ` · 유닛${r.unitMatch ? '맞음' : r.addsWords ? '다름' : '다름(낱말 안 더하는 유닛)'}` : ''}${r.issues.length ? ` · ${r.issues.join(' ')}` : ''}`)
