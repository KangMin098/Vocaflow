// apps/web/tests/e2e/fixtures/play-method-walk-plan.ts
// 「가로 패드 걷기」의 서버 판정 몫 — 실제 순수 함수(planDay·todayBookSlot·pickTodayBook·pickMoreBooks·unitCheckDue·gradeUnitCheck·readingTotals)로
// 장면 데이터를 만든다. node 에서 esbuild 로 묶어 부른다. DB·로그인 없음 — 책장은 아래 고정 책(공개 미디어 파일을 쓴다)이다.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { STAGE_INFO, stageOf } from '../../../src/lib/play-content/stages'
import { dayBudget, mayContinueCourse, planDay } from '../../../src/lib/play-content/day-plan'
import { pickTodayBook, todayBookSlot, withoutAnswers, storedBookMode, type TodayBook, type TodayBookMode } from '../../../src/lib/play-content/book-reads'
import { pickMoreBooks } from '../../../src/lib/play-content/more-books'
import { bookStorySeconds, bookWordCount, clampWay, dwellSummary, readingTotals, type ReadingRecord } from '../../../src/lib/play-content/reading-amount'
import { gradeUnitCheck, islandOfUnit, pickUnitCheckQuestions, unitCheckDue, unitCheckEligible } from '../../../src/app/kids/_data/unit-check'
import { catalogQuiz, validatePlayBundle } from '../../../src/app/kids/_data/bundles'
import { publicKidsQuiz } from '../../../src/app/kids/_data/quiz-catalog'

const RACE = '/kids/media/books/the-race-b0cfe86a'
const page = (n: number, text: string) => ({ image: `${RACE}/page-0${n}.webp`, imageAlt: `race page ${n}`, text, audio: `${RACE}/page-0${n}.wav` })
const choice = (name: string) => ({ image: `/kids/care-${name}.webp`, imageAlt: `${name} picture` })
const question = (prompt: string, answer: string, others: string[]) => ({ prompt, promptAudio: `${RACE}/page-01.wav`, choices: [answer, ...others].sort().map(choice), answer: `/kids/care-${answer}.webp` })

/** 구간 다(섬 4) 책장 — 아는 낱말로만 된 책 넷과 어려운 책 하나, 이미 읽은 책 하나. */
export const KNOWN_WORDS = ['duck', 'run', 'fast', 'cat', 'ball', 'cake', 'milk', 'big', 'red', 'see', 'go', 'look', 'sun', 'hop', 'dog']
function shelfFor4(): TodayBook[] {
  const qs = [question('Who runs?', 'duck', ['cake', 'milk']), question('What is red?', 'ball', ['duck', 'yarn']), question('What is big?', 'cake', ['ball', 'wand'])]
  const book = (id: string, title: string, texts: string[], extra: Partial<TodayBook> = {}): TodayBook => ({ id, title, level: 4, cover: `${RACE}/page-01.webp`, pages: texts.map((text, i) => page(i + 1, text)), questions: qs, author: 'Walk Studio', ...extra })
  return [
    book('walk-a', 'Duck Runs', ['The duck can run.', 'The duck is fast.', 'Look at the duck go!'], { series: { id: 'duck-days', order: 1 } }),
    book('walk-b', 'Duck and Ball', ['The duck has a red ball.', 'Hop, duck, hop!'], { series: { id: 'duck-days', order: 2 } }),
    book('walk-c', 'Big Cake', ['I see a big cake.', 'The cat can see it.'], { author: 'Other Studio' }),
    book('walk-d', 'Sun Dog', ['The dog can see the sun.', 'Go, dog, go!'], { author: 'Other Studio' }),
    book('walk-hard', 'Mysterious Expedition', ['Archaeologists discovered extraordinary hieroglyphics.', 'Expeditions require perseverance.']),
    book('walk-old', 'Old Duck', ['The duck can hop.']),
  ]
}

/** 구간 나(섬 2) 책장 — 그림으로 이해되는 책(읽어 주기, 질문 하나). */
function shelfFor2(): TodayBook[] {
  return [{ id: 'walk-picture', title: 'Red Ball', level: 2, pictureLed: true, cover: `${RACE}/page-02.webp`, pages: [page(1, 'A red ball.'), page(2, 'A big duck.')], questions: [question('What is red?', 'ball', ['duck', 'cake'])], author: 'Walk Studio' }]
}

const sha = (publicDir: string, url: string) => createHash('sha256').update(readFileSync(path.join(publicDir, url))).digest('hex')

/** 듣기만 — 이미 읽은 책 둘, 쪽마다 이야기 소리 한 문장(공개 wav, 실제 해시). */
function listenBooks(publicDir: string) {
  const voiced = (id: string, title: string, pages: number[]) => ({ id, title, level: 4, revision: 1, cover: `${RACE}/page-0${pages[0]}.webp`, pages: pages.map(n => ({ ...page(n, `Page ${n}.`), voice: [{ text: `Page ${n}.`, story: { url: `${RACE}/page-0${n}.wav`, sha256: sha(publicDir, `${RACE}/page-0${n}.wav`), seconds: 3 }, clear: null }] })) })
  return [voiced('walk-a', 'Duck Runs', [1, 2]), voiced('walk-b', 'Duck and Ball', [3, 4])]
}

export interface WalkRead { bookId: string; mode: TodayBookMode; responses: { index: number; choice: string }[]; reading: { source: 'today' | 'more'; pageSeconds: number[] } }

/** 화면이 보낸 완독 → 서버와 같은 계산으로 읽은 양 기록(recordTodayBookRead 의 칸 계산 부분). */
export function readingRecords(reads: readonly WalkRead[], at: string): ReadingRecord[] {
  const shelf = [...shelfFor4(), ...shelfFor2()]
  return reads.map(read => {
    const book = shelf.find(item => item.id === read.bookId)!
    const way = clampWay(read.mode, book.level)
    const listened = way === 'aloud' ? bookStorySeconds(book) : null
    return { bookId: book.id, at, mode: storedBookMode(read.mode, book.level), way, source: read.reading.source, wordCount: bookWordCount(book), ...(listened !== null ? { listenedSeconds: listened } : {}), ...dwellSummary(book.pages.length, read.reading.pageSeconds) }
  })
}
export function totalsOf(reads: readonly WalkRead[], at: string) { return readingTotals(readingRecords(reads, at)) }

export function buildWalk(input: { root: string; now: string }) {
  const now = new Date(input.now)
  const publicDir = path.join(input.root, 'apps/web/public')
  const letter = validatePlayBundle(JSON.parse(readFileSync(path.join(input.root, 'scripts/kids/letter-island/letter-island-release.bundle.json'), 'utf8')))
  const answersOf = (books: TodayBook[]) => Object.fromEntries(books.map(book => [book.id, book.questions.map(item => item.answer)]))

  // ── 장면 1: 구간 다(섬 4) — 책 먼저, 한 권 더, 남은 코스 ──
  const shelf4 = shelfFor4()
  const stageDa = stageOf(4)!
  const budgetDa = dayBudget({ stage: stageDa, storedLimit: 30, chosen: false, schoolGrade: 2 })
  const planDa = planDay(stageDa, budgetDa.minutes, { hasCourse: true, hasBook: true })
  const homeSlotDa = todayBookSlot({ order: STAGE_INFO[stageDa].order, bookReadAt: [], now }, 'home')
  const todayDa = pickTodayBook(shelf4, { learnedWords: KNOWN_WORDS, readBookIds: ['walk-old'], now, island: 4 })!
  const moreDa = pickMoreBooks(shelf4, { learnedWords: KNOWN_WORDS, readBookIds: ['walk-old'], after: todayDa.book, now, island: 4 })
  const afterSlotDa = todayBookSlot({ order: 'book-first', bookReadAt: [input.now], now }, 'home')
  const courseGate = { order: 'book-first' as const, deferLastActivity: planDa.deferLastActivity, bookMinutes: planDa.bookMinutes, remainingSeconds: planDa.courseMinutes * 60, status: 'course', activityIndex: 2, activityCount: 6, started: true }
  const daCourse = letter.courses.find(course => course.id === 'i2-l06-u1-day-2')!

  // ── 장면 2: 구간 나(섬 2) · 보호자가 고른 15분 ──
  const shelf2 = shelfFor2()
  const stageNa = stageOf(2)!
  const budgetNa = dayBudget({ stage: stageNa, storedLimit: 15, chosen: true, schoolGrade: 1 })
  const planNa = planDay(stageNa, budgetNa.minutes, { hasCourse: true, hasBook: true })
  const completeSlotNa = todayBookSlot({ order: STAGE_INFO[stageNa].order, deferLastActivity: planNa.deferLastActivity, atLastActivity: false, bookReadAt: [], now }, 'complete')
  const homeSlotNaLast = todayBookSlot({ order: STAGE_INFO[stageNa].order, deferLastActivity: planNa.deferLastActivity, atLastActivity: true, bookReadAt: [], now }, 'home')
  const homeSlotNaMid = todayBookSlot({ order: STAGE_INFO[stageNa].order, deferLastActivity: planNa.deferLastActivity, atLastActivity: false, bookReadAt: [], now }, 'home')
  const lastGate = { order: 'course-first' as const, deferLastActivity: planNa.deferLastActivity, bookMinutes: planNa.bookMinutes, limitReached: false, remainingSeconds: planNa.bookMinutes * 60 - 60, status: 'course', activityIndex: 5, activityCount: 6, started: true }
  const todayNa = pickTodayBook(shelf2, { learnedWords: [], readBookIds: [], now, island: 2 })!
  const naCourse = letter.courses.find(course => course.id === 'i2-l06-u1-day-1')!

  // ── 장면 3: 7세(초1) 시작 아이의 섬 2 첫 유닛 들머리 확인 ──
  const unitId = letter.islands[1].levels[0].unitIds[0]
  const unitIds = letter.units.map(unit => unit.id)
  const source = catalogQuiz(letter, unitId)!
  const questions = pickUnitCheckQuestions(source.questions)!
  const authored = { id: `${source.id}-check`, unitId, revision: source.revision, questions }
  const state = { status: 'course' as const, unitId, dayInUnit: 1, activityIndex: 0, promotionLevelId: undefined }
  const island = islandOfUnit(unitId, letter.islands)
  const eligibleSeven = unitCheckEligible({ schoolGrade: 1, placementIslands: [], unitIds, unitId, quizzes: [] })
  const eligibleYoung = unitCheckEligible({ schoolGrade: 0, placementIslands: [], unitIds, unitId, quizzes: [] })
  const due = (eligible: boolean, checked: string[] = []) => unitCheckDue({ state, island, eligible, checkedUnitIds: new Set(checked), hasQuestions: !!questions })

  return {
    day: {
      stage: stageDa, budget: budgetDa, plan: planDa, homeSlot: homeSlotDa, afterSlot: afterSlotDa,
      continueWithTime: mayContinueCourse({ ...courseGate, limitReached: false }), continueWhenOut: mayContinueCourse({ ...courseGate, limitReached: true }),
      todayPick: withoutAnswers(todayDa), morePicks: moreDa.map(withoutAnswers), answers: answersOf(shelf4), course: daCourse, resumeAt: courseGate.activityIndex,
    },
    short: {
      stage: stageNa, budget: budgetNa, plan: planNa, completeSlot: completeSlotNa, homeSlotAtLast: homeSlotNaLast, homeSlotMid: homeSlotNaMid,
      lastActivityAllowed: mayContinueCourse(lastGate), todayPick: withoutAnswers(todayNa), answers: answersOf(shelf2), course: naCourse,
    },
    check: {
      unitId, island, eligibleSeven, eligibleYoung, dueSeven: due(eligibleSeven), dueYoung: due(eligibleYoung), dueAgain: due(eligibleSeven, [unitId]),
      quiz: publicKidsQuiz(authored), answers: questions.map(item => ({ questionId: item.id, answer: item.answer, wrong: item.choices.find(c => c.word !== item.answer)!.word, labels: Object.fromEntries(item.choices.map(c => [c.word, c.ko])) })),
      grade: (submitted: unknown) => gradeUnitCheck(questions, submitted),
    },
    listen: { books: listenBooks(publicDir) },
  }
}
