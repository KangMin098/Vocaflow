// scripts/textbook/everyen-pilot.mts
// Original private thematic pilot: regular 10-unit/6-activity format, not a complete middle-school vocabulary syllabus.
import { buildQuality } from '../../apps/web/src/lib/textbook/quality-package'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import { parseLocalSample, renderLocalSample, type LocalSampleActivity } from '../../apps/web/src/lib/textbook/local-sample'

const out = resolve(process.argv[2] ?? '')
if (!process.argv[2]) throw new Error('usage: everyen-pilot.mts <new-directory>')
interface Lexeme { word: string; ko: string; context1: string; context2: string; recall: string; clue: string; distractors: string[]; why1: string; why2: string }
const words = JSON.parse(readFileSync('scripts/textbook/everyen-pilot-lexemes.json', 'utf8')) as Lexeme[]
const contrasts = JSON.parse(readFileSync('scripts/textbook/everyen-pilot-contrasts.json', 'utf8')) as Record<string, string>
const wrongReasons = JSON.parse(readFileSync('scripts/textbook/everyen-pilot-distractors.json', 'utf8')) as Record<string, string[]>
interface Context { clue: string; options: { label: string; reason: string }[] }
const contexts = JSON.parse(readFileSync('scripts/textbook/everyen-pilot-contexts.json', 'utf8')) as Record<string, Context>
if (words.length !== 20 || new Set(words.map((w) => w.word)).size !== 20) throw new Error('pilot_lexicon')
const activities: LocalSampleActivity[] = []
// Every word is introduced, compared in a later unit, then recalled after another unit gap.
const range = (start: number, end: number, round: number): [number, number][] => Array.from({ length: end - start }, (_, i) => [start + i, round])
const schedule: [number, number][][] = [
  range(0, 6, 0), [...range(6, 10, 0), ...range(0, 2, 1)], [...range(10, 14, 0), ...range(2, 4, 1)],
  [...range(14, 18, 0), ...range(4, 6, 1)], [...range(18, 20, 0), ...range(6, 8, 1), ...range(0, 2, 2)],
  [...range(8, 12, 1), ...range(2, 4, 2)], [...range(12, 16, 1), ...range(4, 6, 2)],
  [...range(16, 20, 1), ...range(6, 8, 2)], range(8, 14, 2), range(14, 20, 2),
]
for (let word = 0; word < words.length; word++) {
  const stages = [0, 1, 2].map((stage) => schedule.flatMap((entries, unit) => entries.filter(([w, s]) => w === word && s === stage).map(() => unit)))
  if (stages.some((s) => s.length !== 1) || stages[0]![0]! >= stages[1]![0]! || stages[1]![0]! >= stages[2]![0]!) throw new Error(`cumulative_review_schedule:${word}`)
}
for (let unit = 0; unit < 10; unit++) {
  for (const [j, [wordIndex, round]] of schedule[unit]!.entries()) {
    const w = words[wordIndex]!
    const passage = round === 0 ? w.context1 : round === 1 ? w.context2 : w.recall
    const context = contexts[w.word]
    if (!context?.clue.trim() || context.options.length !== 4 || context.options.some((o) => !o.label.trim() || !o.reason.trim())) {
      throw new Error(`missing_context_options:${w.word}`)
    }
    // Keep the second context's feedback attached to its specific distractor.
    const options = round === 1 ? context.options : w.distractors.map((label, i) => ({ label, reason: wrongReasons[w.word]?.[i] }))
    const choices = options.map((o) => o.label)
    const position = createHash('sha256').update(`everyen-pilot-4:${w.word}:${round}`).digest().readUInt32BE(0) % 5
    choices.splice(position, 0, w.ko)
    const clue = unit >= 8 ? w.clue.split(' 첫 글자')[0]! : w.clue
    const quote = (passage.match(/[^.!?]+[.!?]?/g) ?? [passage]).find((s) => new RegExp(`\\b${w.word}\\b`, 'i').test(s) && s.trim().length >= 8)?.trim() ?? passage
    if (wrongReasons[w.word]?.length !== 4) throw new Error(`missing_distractor_reasons:${w.word}`)
    activities.push({ id: `u${unit + 1}-item-${j + 1}`, type: round === 2 ? 'blank_word' : 'vocab_choice',
      title: `Unit ${unit + 1} · ${round === 0 ? '문맥 관찰' : round === 1 ? '새 문맥 비교' : '낱말 인출'} ${j + 1}`, passage,
      stem: round === 2 ? `이 권의 학습 낱말 ${words.length}개 중 조건에 맞는 소문자 낱말을 ___에 쓰세요. ${clue}` : `문장에서 ${w.word}의 뜻을 고르세요.`,
      choices: round === 2 ? [] : choices, answer: round === 2 ? w.word : String(position + 1), evidence_quotes: [quote],
      explanation: { observation: round === 2 ? `현재 원문은 “${passage}”입니다. 이 문장의 행동을 발문의 뜻 조건 “${clue}”와 대조하면, 요청한 행동과 필요한 낱말의 형태를 확인할 수 있습니다.` : round === 1 ? w.why2 : w.why1,
        interpretation: round === 2 ? `${clue} 이 조건과 문장의 문법에 맞는 학습 낱말은 ${w.word}입니다. ${contrasts[w.word]} 같은 뜻의 다른 표현까지 모두 채점하는 검사는 아닙니다.` : `정답은 '${w.ko}'입니다. ${round === 1 ? context.clue + ' ' : ''}${options.map(({ label, reason }) => `[${label}] ${reason}`).join(' ')}` } })
  }
}
const volume = parseLocalSample({ id: 'everyen-vocab-basic-private-pilot', series: 'vocab', step: 3, origin: 'Codex original authored thematic pilot; no commercial text copied', goal: '생활 행동 동사 20개를 두 문맥에서 구별하고 조건에 맞게 인출한다.', role: 'guided_practice', new_words: words.map((w) => w.word), activities })
const quality = buildQuality(volume)
if (quality.contentHolds.length || quality.findings.length) {
  throw new Error('pilot_editorial_hold: ' + JSON.stringify({ holds: quality.contentHolds, advice: quality.findings }))
}
mkdirSync(out) // never overwrite an earlier run
for (const [name, body] of Object.entries({ 'market-quality.json': JSON.stringify(quality, null, 2), 'volume.json': JSON.stringify(volume, null, 2), 'student.html': renderLocalSample(volume, 'student'), 'teacher.html': renderLocalSample(volume, 'teacher') })) writeFileSync(join(out, name), body, { flag: 'wx' })
console.log(JSON.stringify({ out, units: 10, activities: activities.length, target_words: 20, scope: 'private_regular_format_thematic_pilot_not_full_syllabus', database_writes: false }))
