// scripts/play/own-stories/unit-fit-check.mts
// 열리는 책 8차 §2·§3 — 유닛 맞춤 이야기 검사(읽기만 · DB·네트워크 없음). 글쓴이·검수·관리 세션이 같은 검사를 쓴다.
// 판정 = 앱 readAloudChoice(feat/play-method read-aloud-fit.ts 그대로) · 배운 낱말 = unit-fit-steps.json(course-fit.mts --steps-out).
// 편마다: 4~8쪽 · 쪽마다 한 문장 · 낱말 = 그 유닛까지 배운 낱말 + 기능어 39 + 새 낱말(premeet) 셋 이하 · 질문 하나(모양 = 관문 questionIssues 와 같은 규칙)
//         · 쪽 그림(packet words 그림 칸 1~2 또는 장면 파일) · 처음 나오는 코스 번호와 그 유닛.
// 실행(apps/web): node <tsx cli> --tsconfig tsconfig.json ../../scripts/play/own-stories/unit-fit-check.mts <stories.json> [--packet <packet.json>] [--json]
import fs from 'node:fs'
import path from 'node:path'
import { readAloudChoice, READ_ALOUD_FUNCTION_WORDS } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/read-aloud-fit'
import { knowledgeWords, surfaceWords } from '../../../apps/web/src/lib/play-content/word-tokens'

type Page = { n: number; picture: { words?: string[]; scene?: string; focus?: string }; text: string }
type Q = { prompt_ko: string; choices: number[]; answer: number; evidence: { illustration: number; basis: 'text' | 'picture'; quote?: string } }
type Story = { id: string; unitNo: number; unit: string; title: string; premeet?: string[]; pages: Page[]; question: Q }
const args = process.argv.slice(2)
const file = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--packet')
if (!file) throw new Error('사용: unit-fit-check.mts <stories.json> [--packet <packet.json>] [--json]')
const pi = args.indexOf('--packet')
const HERE = path.resolve('../../scripts/play/own-stories')
const S = JSON.parse(fs.readFileSync(path.join(HERE, 'unit-fit-steps.json'), 'utf8')) as { units: { unitNo: number; unit: string; new_words: string[]; learned_through: string[]; courses: number[] }[]; steps: { n: number; unitNo: number; day: number; learned: string[] }[] }
const packetFile = pi >= 0 ? args[pi + 1] : 'C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/own-stories/packet.json'
const packet = JSON.parse(fs.readFileSync(packetFile, 'utf8')) as { words: Record<string, string | null> }
// 길이(쪽·문장 낱말 수)는 겉 낱말(surfaceWords · don't 한 낱말), 새 낱말 판정은 앎 판정(knowledgeWords · don't → do·not).
const tokens = (t: string) => surfaceWords(t)
const knowTokens = (t: string) => knowledgeWords(t)
const knownIn = (w: string, k: Set<string>) => k.has(w) || (w.endsWith('es') && k.has(w.slice(0, -2))) || (w.endsWith('s') && k.has(w.slice(0, -1)))

export function checkStory(s: Story) {
  const issues: string[] = []
  const u = S.units.find((x) => x.unitNo === s.unitNo)
  if (!u || u.unit !== s.unit) return { id: s.id, ok: false, issues: ['unit'] }
  const pages = s.pages ?? []
  if (pages.length < 4 || pages.length > 8) issues.push(`pages:${pages.length}`)
  pages.forEach((p, i) => {
    if (p.n !== i + 1) issues.push(`page_n:${i + 1}`)
    const sentences = (p.text.trim().match(/[.!?]+(?=\s|$)/g) ?? []).length
    if (sentences !== 1 || !/[.!?]$/.test(p.text.trim())) issues.push(`one_sentence:p${p.n}`)
    if (tokens(p.text).length > 8) issues.push(`long:p${p.n}`)
    const ws = p.picture?.words ?? []
    if (p.picture?.scene) { if (!fs.existsSync(p.picture.scene)) issues.push(`scene_missing:p${p.n}`) }
    else if (ws.length < 1 || ws.length > 2 || ws.some((w) => !packet.words[w])) issues.push(`picture:p${p.n}`)
  })
  // 낱말: 배운 낱말(그 유닛 끝까지) + 기능어 + 새 낱말(premeet 선언, 셋 이하)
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
  // 처음 나오는 코스(앱과 같은 판정)
  let first: { n: number; unitNo: number; day: number; base: number; premeetNeeded: number | null } | null = null
  for (const st of S.steps) {
    const r = readAloudChoice(pages.map((p) => ({ text: p.text })), st.learned, premeet)
    if (r.eligible) { first = { n: st.n, unitNo: st.unitNo, day: st.day, base: Math.round(r.base.ratio * 1000) / 10, premeetNeeded: r.premeetNeeded }; break }
  }
  if (!first) issues.push('never_appears')
  // 유닛 일치: 새 낱말을 더하는 유닛은 그 유닛에서 처음 나와야 한다. 낱말을 더하지 않는 유닛은 앞 유닛에서 나오는 것이 구조상 정해져 있다(표시만).
  const addsWords = u.new_words.length > 0
  const unitMatch = !!first && first.unitNo === s.unitNo
  if (first && addsWords && !unitMatch) issues.push(`unit_mismatch:${first.unitNo}`)
  if (first && !addsWords && first.unitNo > s.unitNo) issues.push(`late:${first.unitNo}`)
  const unitWordsUsed = [...new Set(pages.flatMap((p) => knowTokens(p.text)).filter((w) => u.new_words.some((n) => knownIn(w, new Set([n])))))]
  return { id: s.id, unitNo: s.unitNo, ok: issues.length === 0, issues, first, unitMatch, addsWords, fresh: [...fresh], unitWordsUsed, pages: pages.length }
}

const data = JSON.parse(fs.readFileSync(file, 'utf8')) as { stories: Story[] }
const res = data.stories.map(checkStory)
if (args.includes('--json')) console.log(JSON.stringify(res, null, 1))
else for (const r of res) console.log(`${r.ok ? 'OK ' : 'NG '} U${r.unitNo} ${r.id} · 처음 ${r.first ? `${r.first.n}(유닛${r.first.unitNo}·${r.first.day}일 base ${r.first.base}% 미리${r.first.premeetNeeded})` : '없음'}${'unitMatch' in r ? ` · 유닛${r.unitMatch ? '맞음' : r.addsWords ? '다름' : '다름(낱말 안 더하는 유닛)'}` : ''}${r.issues.length ? ` · ${r.issues.join(' ')}` : ''}`)
