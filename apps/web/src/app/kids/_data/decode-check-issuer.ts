// apps/web/src/app/kids/_data/decode-check-issuer.ts
import 'server-only'
import { DECODE_CHECK_LENGTH, DECODE_POOL, pickDecodeItems, scoreDecodeCheck, type DecodeItem } from '@/lib/play-content/decode-check'

/** All snapshots and results must come from the authenticated server's owned-child DB reads. */
export interface TrustedDecodeSnapshot { attempt: number; words: string[]; choices: string[][] }
export interface TrustedDecodeRow extends TrustedDecodeSnapshot {
  answers: (number | null)[]
  correct: number
  wrong_words: string[]
  passed: boolean
}

const invalid = () => new Error('Decode check history is invalid')
const same = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((value, i) => value === b[i])
const isWord = (value: unknown): value is string => typeof value === 'string' && /^[a-z]{1,20}$/.test(value)
function validAnswers(answers: unknown): answers is (number | null)[] {
  return Array.isArray(answers) && answers.length === DECODE_CHECK_LENGTH && answers.every(value => value === null || (Number.isInteger(value) && value >= 0 && value <= 2))
}
function fromSnapshot(snapshot: TrustedDecodeSnapshot): DecodeItem[] {
  if (!Array.isArray(snapshot.words) || snapshot.words.length !== DECODE_CHECK_LENGTH || !snapshot.words.every(isWord) || new Set(snapshot.words).size !== DECODE_CHECK_LENGTH || !Array.isArray(snapshot.choices) || snapshot.choices.length !== DECODE_CHECK_LENGTH) throw invalid()
  return snapshot.words.map((word, index) => {
    const choices = snapshot.choices[index]
    if (!Array.isArray(choices) || choices.length !== 3 || !choices.every(isWord) || new Set(choices).size !== 3 || !choices.includes(word)) throw invalid()
    return { word, choices: [...choices], answer: choices.indexOf(word) }
  })
}

/** Old and pending questions use their immutable DB snapshot, not the current generator version. */
export function buildTrustedDecodeIssue(childId: string, attempt: number, rows: readonly TrustedDecodeRow[], pending?: TrustedDecodeSnapshot): DecodeItem[] {
  if (!childId || !Number.isInteger(attempt) || attempt < 1 || attempt > 100 || attempt > rows.length + 1 || rows.length > 100) throw invalid()
  if (pending && (pending.attempt !== attempt || attempt !== rows.length + 1)) throw invalid()
  let previousWrong: string[] = []
  let hasPassed = false
  let target: DecodeItem[] | undefined
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    if (hasPassed || row.attempt !== i + 1 || !Array.isArray(row.wrong_words) || !validAnswers(row.answers)) throw invalid()
    const items = fromSnapshot(row)
    if (row.attempt === attempt) target = items
    const score = scoreDecodeCheck(items, row.answers)
    if (!same(row.wrong_words, score.wrong) || row.correct !== score.correct || row.passed !== score.passed) throw invalid()
    previousWrong = score.wrong
    hasPassed = score.passed
  }
  if (attempt === rows.length + 1) {
    if (hasPassed) throw invalid()
    target = pending ? fromSnapshot(pending) : pickDecodeItems(childId, attempt, DECODE_POOL, previousWrong)
  }
  if (!target || target.length !== DECODE_CHECK_LENGTH) throw invalid()
  return target
}
