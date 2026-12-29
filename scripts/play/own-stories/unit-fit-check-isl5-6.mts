// scripts/play/own-stories/unit-fit-check-isl5-6.mts
// 29차(2026-12-27) — 섬 5(문장 섬)·섬 6(이야기 섬) 유닛 맞춤 이야기 검사(읽기만 · DB·네트워크 없음). 섬 4 검사(unit-fit-check-isl4.mts)를 섬 5·6 으로 넓힌 것:
//   낱말 범위 = unit-fit-steps-isl5-6.json(통합 가지 sentence-island.draft.ts · story-island.draft.ts 의 유닛별 실제 쓰인 낱말 + 터뜨린 사이트 워드)
//   단계 = 섬 1~3 날 단계(unit-fit-steps-isl1-6.json) + 섬 4 유닛 끝(unit-fit-steps-isl4.json) + 섬 5·6 유닛 끝 한 단계씩.
//   편마다 "island": 5|6 이 있어야 한다(unitNo = 그 섬 안 유닛 번호 1~30). 「섬 4 새 낱말 %」 대신 「그 섬 새 낱말 %」(정보).
// 한도(섬마다) — 섬 자기 코스 문장을 잰 값(29차 · 초안 전체 활동 text · 장면/자주 쓰는 낱말 문장 소리 대본):
//   섬 5 코스 문장 161개 = 2~7 낱말(4 낱말이 가장 많다 · 가장 긴 것 「Look at the state of my room!」 7) · 책 활동 2~6쪽 · 문형(reader.pattern)은 한 마디(I like ~. · How many ~?).
//   섬 6 코스 문장 181개 = 2~4 낱말(생성기가 그림 문장 틀 Look at the _. / I can _. / It is _. 만 쓴다) · 책 활동 2~5쪽.
//   → 코스 문장은 섬 4 한도(10)보다 길지 않다. 그래서 섬 5 는 섬 4 와 같은 한도를 둔다: 7~10쪽 · 쪽마다 1~2문장 · 문장당 겉 낱말 10 이하
//     (가장 긴 코스 문장 7 + 문형 뒤에 붙는 꾸밈 셋 · 「Can you see the big red kite in the sky?」 같은 한 마디 문형 문장이 들어간다).
//   섬 6 은 코스 문장이 아니라 그 섬 글 갈래(focus: 까닭 because · 따옴표 대화 · 방법 순서 first·then · 비교 -er · 편지 · 일기)가 두 마디 문장을 요구해서
//     7~12쪽 · 쪽마다 1~3문장 · 문장당 겉 낱말 12 이하로 한 칸 넓힌다(「I am happy because the sun is out.」 8 · 「"Can you help me?" said the cat.」 7 —
//     12 는 두 마디 + 꾸밈 여유). 따옴표 대화를 위해 문장 끝 `."` `!"` `?"` 도 문장 끝으로 본다. 섬 6 혼자 읽기 목표(그림책을 혼자 읽는다)는 ★ 로 본다.
// 낱말 판정은 앱과 같은 앎 판정 낱말(word-tokens.knowledgeWords — don't → do + not · let's → let + us · I'm → i + am)로 한다(섬 4 검사는 줄임꼴을 한 낱말로 봐 앱과 달랐다).
//   문장 길이는 겉 낱말(surfaceWords — don't 는 한 낱말)로 센다.
// 통과 = 읽어 주기 처음 코스가 그 유닛(새 낱말을 더하는 유닛) 또는 그 유닛 이전(새 낱말 없는 되짚기). 혼자 읽기는 표시만(★).
// 실행(Vocaflow-play-integration/apps/web): node <tsx cli> --conditions=react-server --tsconfig tsconfig.json ../../../Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-check-isl5-6.mts <stories.json> [--packet <packet.json>] [--json]
import fs from 'node:fs'
import path from 'node:path'
import { readAloudChoice, READ_ALOUD_FUNCTION_WORDS } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/read-aloud-fit'
import { bookCoverage } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/book-reads'
import { COVERAGE } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/motto'
import { knowledgeWords, surfaceWords } from '../../../../Vocaflow-play-integration/apps/web/src/lib/play-content/word-tokens'

type Page = { n: number; picture: { words?: string[] }; text: string }
type Q = { prompt_ko: string; choices: number[]; answer: number; evidence: { illustration: number; basis: 'text' | 'picture'; quote?: string } }
type Story = { id: string; island: number; unitNo: number; unit: string; title: string; premeet?: string[]; pages: Page[]; question: Q }
type Step = { n: number; island: number; unitNo: number; unitInIsland: number; day: number; learned: string[] }
type Unit = { island: number; unitInIsland: number; unit: string; new_words: string[]; learned_through: string[] }
export const LIMITS: Record<5 | 6, { pages: { min: number; max: number }; sentences: { min: number; max: number }; wordsPerSentence: number }> = {
  5: { pages: { min: 7, max: 10 }, sentences: { min: 1, max: 2 }, wordsPerSentence: 10 },
  6: { pages: { min: 7, max: 12 }, sentences: { min: 1, max: 3 }, wordsPerSentence: 12 },
}
const NOW = new Date('2026-12-27T00:00:00Z')

const args = process.argv.slice(2)
const file = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--packet')
if (!file) throw new Error('사용: unit-fit-check-isl5-6.mts <stories.json> [--packet <packet.json>] [--json]')
const pi = args.indexOf('--packet')
const HERE = path.resolve('../../../Vocaflow-play-method-admin/scripts/play/own-stories')
const U4 = (JSON.parse(fs.readFileSync(path.join(HERE, 'unit-fit-steps-isl4.json'), 'utf8')) as { units: Unit[] }).units
const U56 = (JSON.parse(fs.readFileSync(path.join(HERE, 'unit-fit-steps-isl5-6.json'), 'utf8')) as { units: Unit[] }).units
const base = JSON.parse(fs.readFileSync(path.join(HERE, 'unit-fit-steps-isl1-6.json'), 'utf8')) as { steps: Step[] }
const early = base.steps.filter((s) => s.island <= 3)
const last3 = early.at(-1)!
const later = [...U4.map((u) => ({ ...u, island: 4 })), ...U56]
const steps: Step[] = [...early, ...later.map((u, i) => ({ n: last3.n + i + 1, island: u.island, unitNo: last3.unitNo + i + 1, unitInIsland: u.unitInIsland, day: 5, learned: u.learned_through }))]
const unitNoOf = (u: Unit) => steps.find((st) => st.island === u.island && st.unitInIsland === u.unitInIsland && st.day === 5 && st.unitNo > last3.unitNo)!.unitNo
const packetFile = pi >= 0 ? args[pi + 1] : 'C:/Users/kille/AppData/Local/Temp/claude/ab709ecb0589c9ae/97589042-002c-4bd2-882f-a81d850d8126/scratchpad/r29/packet56/packet.json'
const packet = JSON.parse(fs.readFileSync(packetFile, 'utf8')) as { words: Record<string, string | null> }
const knownIn = (w: string, k: Set<string>) => k.has(w) || (w.endsWith('es') && k.has(w.slice(0, -2))) || (w.endsWith('s') && k.has(w.slice(0, -1)))
const END = /[.!?]["”’]?$/
export const sentencesOf = (t: string) => t.trim().split(/(?<=[.!?]["”’]?)\s+/).filter(Boolean)
const at = (st: Step | undefined) => st ? { n: st.n, island: st.island, unitInIsland: st.unitInIsland, unitNo: st.unitNo, day: st.day } : null
const pct = (x: number) => Math.round(x * 1000) / 10

export function checkStory(s: Story) {
  const issues: string[] = []
  const u = U56.find((x) => x.island === s.island && x.unitInIsland === s.unitNo)
  if (!u || u.unit !== s.unit || (s.island !== 5 && s.island !== 6)) return { id: s.id, island: s.island, unitNo: s.unitNo, ok: false, issues: ['unit'], aloud: null, alone: null, unitMatch: false, aloneInUnit: false, addsWords: false, fresh: [] as string[], unitWordsUsed: [] as string[], newPct: 0, coverageAtUnitEnd: 0, pages: 0 }
  const L = LIMITS[s.island as 5 | 6]
  const pages = s.pages ?? []
  if (pages.length < L.pages.min || pages.length > L.pages.max) issues.push(`pages:${pages.length}`)
  pages.forEach((p, i) => {
    if (p.n !== i + 1) issues.push(`page_n:${i + 1}`)
    const ss = sentencesOf(p.text)
    if (ss.length < L.sentences.min || ss.length > L.sentences.max || !END.test(p.text.trim()) || ss.some((x) => !END.test(x))) issues.push(`sentences:p${p.n}:${ss.length}`)
    if (ss.some((x) => surfaceWords(x).length > L.wordsPerSentence)) issues.push(`long:p${p.n}`)
    const ws = p.picture?.words ?? []
    if (ws.length < 1 || ws.length > 2 || ws.some((w) => !packet.words[w])) issues.push(`picture:p${p.n}`)
  })
  const learned = new Set(u.learned_through)
  const premeet = (s.premeet ?? []).map((w) => w.toLowerCase())
  if (premeet.length > 3) issues.push(`premeet>3:${premeet.length}`)
  const fresh = new Set<string>()
  const all = pages.flatMap((p) => knowledgeWords(p.text))
  for (const w of all) {
    if (READ_ALOUD_FUNCTION_WORDS.has(w) || knownIn(w, learned)) continue
    if (!fresh.has(w) && !premeet.some((m) => knownIn(w, new Set([m])))) issues.push(`word:${w}`)
    fresh.add(w)
  }
  const islandNew = new Set(U56.filter((x) => x.island === s.island && x.unitInIsland <= s.unitNo).flatMap((x) => x.new_words))
  const content = all.filter((w) => !READ_ALOUD_FUNCTION_WORDS.has(w))
  const newPct = content.length ? pct(content.filter((w) => knownIn(w, islandNew)).length / content.length) : 0
  const q = s.question
  const c = q?.choices ?? []
  if (!q || typeof q.prompt_ko !== 'string' || q.prompt_ko.trim().length < 4) issues.push('q.prompt')
  if (c.length < 2 || c.length > 3 || new Set(c).size !== c.length || c.some((i) => !Number.isInteger(i) || i < 0 || i >= pages.length)) issues.push('q.choices')
  if (!q || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= c.length) issues.push('q.answer')
  else if (q.evidence?.illustration !== c[q.answer]) issues.push('q.evidence_not_answer')
  else if (!['text', 'picture'].includes(q.evidence.basis)) issues.push('q.basis')
  else if (q.evidence.quote && !pages[c[q.answer]]?.text.includes(q.evidence.quote)) issues.push('q.quote_not_on_page')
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
  return { id: s.id, island: s.island, unitNo: s.unitNo, ok: issues.length === 0, issues, aloud: at(aloud), alone: at(alone), unitMatch, aloneInUnit, addsWords, fresh: [...fresh], unitWordsUsed, newPct, coverageAtUnitEnd: pct(bookCoverage(book, u.learned_through, NOW)), pages: pages.length }
}

const data = JSON.parse(fs.readFileSync(file, 'utf8')) as { stories: Story[] }
const res = data.stories.map(checkStory)
const f = (x: ReturnType<typeof at>) => x ? `${x.n}(섬${x.island}-${x.unitInIsland})` : '없음'
if (args.includes('--json')) console.log(JSON.stringify(res, null, 1))
else for (const r of res) console.log(`${r.ok ? 'OK ' : 'NG '} 섬${r.island}-U${r.unitNo} ${r.id} · 읽어 주기 ${f(r.aloud)}${r.aloud ? ` 유닛${r.unitMatch ? '맞음' : r.addsWords ? '다름' : '다름(낱말 안 더하는 유닛)'}` : ''} · 혼자 읽기 ${f(r.alone)}${r.aloneInUnit ? '★' : ''}(유닛 끝 ${r.coverageAtUnitEnd}%) · 섬${r.island} 새 낱말 ${r.newPct}% · 유닛 낱말 ${r.unitWordsUsed.join(',') || '-'}${r.issues.length ? ` · ${r.issues.join(' ')}` : ''}`)
