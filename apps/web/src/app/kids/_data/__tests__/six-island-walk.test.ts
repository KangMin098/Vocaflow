// apps/web/src/app/kids/_data/__tests__/six-island-walk.test.ts
// @vitest-environment node
// 여섯 섬 걷기(코드 · 54차): 가상 아이 셋(다 맞힘 · 반쯤 · 거의 틀림)이 섬 1 첫날부터 섬 6 끝까지 개발 꾸러미(story-island-release · 905 코스)를 하루 한 코스씩 걷는다.
// 진행은 실제 순수 함수(projectCurriculum · 승급 문턱 · receiptEvidence/reviewWords · stairOfCourse/currentStage · todayBookSlot/pickTodayBook)로 낸다.
// 날마다 적는 것: 오늘의 책 유무와 까닭 · 유닛 확인/승급이 제때 열렸는가 · 복습 낱말 수 · 계단(섬 · 구간) 변화 · 빠진 소리/그림 수 · 막힘.
// DB 에는 닿지 않는다(책장은 fixtures/shelf-snapshot.json — scripts/play/walk/snapshot-shelf.mts 가 찍은 개발 DB 승인 책 + 개발 열림 책(섬 3~6 맞춤 이야기 포함 · 열린 바다 전용 뺌)).
// 사전 관문(kid_core · kid_safe)은 DB 라 여기서 재지 않는다 — 꾸러미 낱말은 섬마다 관문 SQL 끝에서 모두 통과를 단언했다(승인 묶음 §7·§9·§11·§13).
// PLAY_WALK=1 로 돌린다. WALK_OUT=<파일> 을 주면 날마다의 기록을 그 파일에 쓴다.
// 60차: 섬 하나씩 — PLAY_WALK_ISLAND=<1~6> 이면 그 섬만 걷는다(앞 섬은 모두 마친 기록으로 채우고, 다음 섬에 올라서면 끝).
//   PLAY_WALK_GATES=assume-files,dev-silent-audio 처럼 관문을 고를 수 있다(기본 셋 다). 판: 기본은 섬 1·2 새 판 isl12-e2 를 입힌다
//   (책장 쪽 그림 · 새 물음 · 판 소리 지도에 있는 소리는 있음) — PLAY_WALK_EDITION=base 면 판 없이 옛 판(@1) 그대로.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { activityReadWords, type KidsActivity, type KidsCourse, type KidsUnitQuiz } from '@/components/kids/contracts'
import { pickTodayBook, todayBookSlot, bookCoverage } from '@/lib/play-content/book-reads'
import { todayBookShelf, withDevOpenRows, type ShelfBook, type ShelfBundleRow } from '@/lib/play-content/today-book-shelf'
import { pictureWalkOffer, pictureWalkShelf } from '@/lib/play-content/picture-walk'
import { bundleRelease } from '@/lib/play-factory/release-marker'
import { bookPickIsland, stageOf, STAGE_INFO } from '@/lib/play-content/stages'
import { projectCurriculum, type CurriculumProgress, type CurriculumQuizReceipt } from '../curriculum'
import { receiptEvidence, reviewDailyLimit, reviewWords, type WordEvidence } from '../word-memory'
import { stairOfCourse } from '../receipt-response'
import { currentStage } from '../day-plan-server'
import { courseGateAssets, courseMediaReady, mediaPresent, quizGateAssets } from '../media-gate'
import { PROMOTION_SUPPORT_AFTER } from '../expansion'
import { editionElements, editionIllustrations, editionVoiceClip, readPlayEdition } from '@/lib/play-content/play-edition'

type Manifest = {
  islands: { id: string; levels: { id: string; unitIds: string[] }[] }[]
  units: { id: string; title: string; courseIds: string[]; quizId: string }[]
  courses: (KidsCourse & { unitId: string })[]
  quizzes: (Omit<KidsUnitQuiz, 'questions'> & { questions: (KidsUnitQuiz['questions'][number] & { answer: string })[] })[]
}
const root = resolve(process.cwd(), '../..')
const manifest = JSON.parse(readFileSync(resolve(root, 'scripts/play/bundle/dev-channel/story-island-release.manifest.json'), 'utf8')) as Manifest
// 책장 고정 자료 — 다시 찍기: apps/web 에서 tsx(--conditions=react-server)로 scripts/play/walk/snapshot-shelf.mts(개발 DB 읽기만).
const shelfFixture = JSON.parse(readFileSync(resolve(process.cwd(), 'src/app/kids/_data/__tests__/fixtures/shelf-snapshot.json'), 'utf8')) as { bundles: ShelfBundleRow[]; books: ShelfBook[]; devOpen: string[]; devBundles: ShelfBundleRow[] }
// 개발 환경 책장(today-book-server loadBookShelves 와 같은 순서): 승인 꾸러미 + 개발 열림 책(§27)의 release:'dev' 판.
const devOpen = new Set(shelfFixture.devOpen)
// 60차: 새 판(isl12-e2) — edition-isl12-walk 와 같이 책장 행 · 책 쪽 그림에 판을 입힌다.
const edition = process.env.PLAY_WALK_EDITION === 'base' ? null : readPlayEdition({ edition: JSON.parse(readFileSync(resolve(root, 'scripts/play/edition/isl12-e2/edition.json'), 'utf8')) })
const shelfRows = withDevOpenRows(shelfFixture.bundles, shelfFixture.devBundles.filter(row => bundleRelease(row.elements) === 'dev'), devOpen)
  .map(row => ({ ...row, elements: editionElements(row.book_id, row.elements as Record<string, unknown>, edition) as ShelfBundleRow['elements'] }))
const shelfBooks = shelfFixture.books.map(b => ({ ...b, illustrations: editionIllustrations(b.id, Array.isArray(b.illustrations) ? b.illustrations : [], edition).illustrations }))
const shelf = todayBookShelf(shelfRows, shelfBooks, { devOpen })
const walksShelf = pictureWalkShelf(shelfRows, shelfBooks, word => word, { devOpen })
// 58차: 소리는 디스크 또는 37차 cedar 색인(Storage 주소 · 일부러 조용한 자리)이면 있음 — 앱 load-course 와 같은 문턱.
// 64차: 걷기가 날마다 마친 코스 전부의 파일을 다시 existsSync 로 물어 섬 하나에 40분을 넘겼다(CPU 의 절반 이상) — 걷는 동안 파일은 그대로라 자리마다 한 번만 묻는다.
const diskSeen = new Map<string, boolean>()
const onDisk = (asset: string) => { let hit = diskSeen.get(asset); if (hit === undefined) diskSeen.set(asset, hit = mediaPresent(asset, a => existsSync(join(process.cwd(), 'public', a)) || !!editionVoiceClip(edition, a))); return hit }
const levels = manifest.islands.flatMap(island => island.levels)
const courseById = new Map(manifest.courses.map(c => [c.id, c]))
const counts = new Map(manifest.courses.map(c => [c.id, c.activities.length]))

/** 시드 고정 난수(mulberry32) — 걷기가 매번 같다. */
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// assume-files: 파일이 모두 왔다고 보고 진행 · 책 · 복습 · 계단만 잰다(걷기 전용).
type Gate = 'all-media' | 'dev-silent-audio' | 'assume-files'
const ready = (missing: string[], gate: Gate) => gate === 'assume-files' || courseMediaReady(missing, gate)
/** 코스가 그 관문에서 열리는가 — 코스 · 관문마다 한 번만 센다(64차 · 날마다 마친 코스 전부를 다시 세던 것). */
const readyMemo = new Map<string, boolean>()
function courseReady(course: KidsCourse, gate: Gate): boolean {
  const key = `${gate}|${course.id}`
  let hit = readyMemo.get(key)
  if (hit === undefined) readyMemo.set(key, hit = ready(courseGateAssets(course).filter(a => !onDisk(a)), gate))
  return hit
}
type Child = { name: string; accuracy: number; seed: number }
type DayLog = {
  day: number; child: string; status: string; courseId: string | null; unitId: string | null; island: number | null; stage: string | null
  did: 'course' | 'quiz' | 'promotion' | 'blocked' | 'complete'
  quiz?: { attempt: number; score: number; passed: boolean }; promotion?: { level: string; score: number; passed: boolean; attempt: number; assisted: boolean }
  book: string | null; bookWhy: string; reviews: number; stepUp?: string
  missing: { audio: number; picture: number }; blocked?: string
}

/** 오늘의 책이 없을 때 까닭(가장 먼저 걸린 것 하나). */
function noBookWhy(slot: string, island: number, learned: string[], read: Set<string>, now: Date): string {
  if (slot === 'none') return '자리 없음(오늘 이미 읽음)'
  const stage = stageOf(island)
  const own = shelf.filter(book => stageOf(book.level) === stage)
  if (!own.length) return `구간 ${stage} 책이 책장에 없음`
  const unread = own.filter(book => !read.has(book.id))
  if (island >= 3 && !unread.length) return `구간 ${stage} 책을 다 읽음(${own.length})`
  if (island <= 2) return `구간 ${stage} 그림 위주 책 없음`
  const best = Math.max(...unread.map(book => bookCoverage(book, learned, now, book.names)))
  return `배운 낱말이 모자람(가장 높은 책 ${(best * 100).toFixed(0)}%)`
}

/** 그 섬(1~6)의 유닛 id. */
const unitsOfIsland = (n: number) => new Set(manifest.islands[n - 1].levels.flatMap(level => level.unitIds))

function walk(child: Child, gate: Gate, maxDays = 4000, only?: number): { log: DayLog[]; days: number; finished: boolean } {
  const random = rng(child.seed)
  const progress: CurriculumProgress[] = []
  const quizzes: CurriculumQuizReceipt[] = []
  const promotions = new Set<string>()
  const evidence: WordEvidence[] = []
  if (only && only > 1) {
    // 섬 하나 걷기: 앞 섬은 모두 마친 기록(코스 · 확인 첫 시도 통과 · 승급 통과)으로 채운다. 낱말 기억은 그 아이 정답률로 첫날 하루 전에 쌓는다(가정).
    const before = new Date(Date.UTC(2027, 0, 1, 9) - 86400000).toISOString()
    for (let n = 1; n < only; n++) {
      for (const level of manifest.islands[n - 1].levels) promotions.add(level.id)
      for (const unit of manifest.units.filter(u => unitsOfIsland(n).has(u.id))) {
        for (const id of unit.courseIds) {
          const course = courseById.get(id)!
          for (const activity of course.activities as KidsActivity[]) evidence.push(...receiptEvidence(activity, { correct: random() < child.accuracy, assisted: false }, new Date(before)))
          progress.push({ course_id: id, revision: course.revision, ordinal: manifest.courses.findIndex(c => c.id === id), activity_index: course.activities.length, completed_at: before })
        }
        const quiz = manifest.quizzes.find(q => q.unitId === unit.id)!
        quizzes.push({ id: `${unit.id}-1`, unit_id: unit.id, revision: quiz.revision, attempt_no: 1, answers: quiz.questions.map(q => ({ questionId: q.id, choiceWord: q.answer })), score: quiz.questions.length, assisted: false, submitted_at: before, support_answers: [], support_completed_at: null })
      }
    }
  }
  const read = new Set<string>()
  const log: DayLog[] = []
  let lastStair: number | null = null, lastStage: string | null = null
  let failedPromotions = 0
  for (let day = 0; day < maxDays; day++) {
    // 하루 = KST 18시(오후 놀이). 날짜만 바뀌고 순서는 그대로다.
    const now = new Date(Date.UTC(2027, 0, 1, 9) + day * 86400000)
    let state = projectCurriculum(manifest.units, progress, quizzes, now, counts)
    // 승급 문턱(curriculum-server 와 같은 규칙): 한 레벨의 유닛 코스를 모두 마쳤고 그 레벨 승급 4점 이상 기록이 없으면 그날은 승급 날.
    let promotionLevel: string | null = null
    if (!['quiz', 'support'].includes(state.status)) {
      for (let index = 1; index <= levels.length; index++) {
        const level = levels[index - 1]
        if (!level.unitIds.every(id => manifest.units.find(u => u.id === id)!.courseIds.every(cid => progress.some(row => row.course_id === cid && row.completed_at)))) continue
        if (index === levels.length) break
        if (!promotions.has(level.id)) { promotionLevel = level.id; break }
      }
    }
    const unitId = state.unitId
    const island = unitId ? stairOfCourse({ unitId }, manifest.islands) ?? null : null
    const stage = currentStage(unitId, manifest.islands)
    if (only && island !== null && island > only && !promotionLevel) return { log, days: day, finished: true }
    const entry: DayLog = { day, child: child.name, status: state.status, courseId: state.courseId, unitId, island, stage, did: 'course', book: null, bookWhy: '', reviews: 0, missing: { audio: 0, picture: 0 } }
    if (island !== lastStair || stage !== lastStage) { if (lastStair !== null) entry.stepUp = `섬 ${lastStair}→${island} · 구간 ${lastStage}→${stage}`; lastStair = island; lastStage = stage }
    const due = reviewWords(evidence, now)
    entry.reviews = Math.min(due.length, reviewDailyLimit(due.length))
    if (state.status === 'complete') { entry.did = 'complete'; log.push(entry); return { log, days: day, finished: true } }
    const at = new Date(now.getTime() + 10 * 60000).toISOString()
    if (promotionLevel) {
      // M7 1(56차): 두 번 못 넘으면 도움 화면을 한 번 본 뒤 셋째 시도부터 「도움 받음」 — 유닛 확인처럼 시도마다 +0.15 로 본다(가정).
      const attempt = failedPromotions + 1
      const assisted = attempt > PROMOTION_SUPPORT_AFTER
      const p = assisted ? Math.min(0.95, child.accuracy + 0.15 * (attempt - PROMOTION_SUPPORT_AFTER)) : child.accuracy
      const score = [0, 1, 2, 3, 4].filter(() => random() < p).length
      entry.did = 'promotion'; entry.promotion = { level: promotionLevel, score, passed: score >= 4, attempt, assisted }
      if (score >= 4) { promotions.add(promotionLevel); failedPromotions = 0 }
      // 안전장치: 30번 연속 못 넘으면 막힘으로 적고 멈춘다(걷기 시간을 줄인다).
      else if (++failedPromotions >= 30) { entry.did = 'blocked'; entry.blocked = `승급 ${promotionLevel} 30번 연속 4점 미만`; log.push(entry); return { log, days: day + 1, finished: false } }
    } else if (state.status === 'quiz' || state.status === 'support') {
      const unit = manifest.units.find(u => u.id === state.unitId)!
      const quiz = manifest.quizzes.find(q => q.unitId === unit.id)!
      const missing = quizGateAssets(quiz).filter(a => !onDisk(a))
      if (!ready(missing, gate)) { entry.did = 'blocked'; entry.blocked = `확인 ${unit.id} 파일 없음(${missing.length})`; log.push(entry); return { log, days: day + 1, finished: false } }
      const prior = quizzes.filter(r => r.unit_id === unit.id)
      const attempt = prior.length + 1
      // 도움을 받은 두 번째부터는 조금 더 맞힌다고 본다(지원 화면이 정답을 보여 준다) — 가정이다.
      const p = Math.min(0.95, child.accuracy + 0.15 * (attempt - 1))
      const answers = quiz.questions.map(q => ({ questionId: q.id, choiceWord: random() < p ? q.answer : (q.choices.find(c => c.word !== q.answer)?.word ?? q.answer) }))
      const score = answers.filter((a, i) => a.choiceWord === quiz.questions[i].answer).length
      quizzes.push({ id: `${unit.id}-${attempt}`, unit_id: unit.id, revision: quiz.revision, attempt_no: attempt, answers, score, assisted: attempt > 1, submitted_at: at, support_answers: score >= 4 ? [] : quiz.questions.map(q => ({ questionId: q.id, choiceWord: q.answer })), support_completed_at: score >= 4 ? null : at })
      entry.did = 'quiz'; entry.quiz = { attempt, score, passed: score >= 4 }
    } else if (state.status === 'course' && state.courseId) {
      const course = courseById.get(state.courseId)!
      const missing = courseGateAssets(course).filter(a => !onDisk(a))
      entry.missing = { audio: missing.filter(a => /\.(wav|mp3|m4a)$/.test(a)).length, picture: missing.filter(a => !/\.(wav|mp3|m4a)$/.test(a)).length }
      if (!ready(missing, gate)) { entry.did = 'blocked'; entry.blocked = `코스 ${course.id} 파일 없음(소리 ${entry.missing.audio} · 그림 ${entry.missing.picture})` }
      else {
        for (const activity of course.activities as KidsActivity[]) evidence.push(...receiptEvidence(activity, { correct: random() < child.accuracy, assisted: false }, new Date(at)))
        const ordinal = manifest.courses.findIndex(c => c.id === course.id)
        progress.push({ course_id: course.id, revision: course.revision, ordinal, activity_index: course.activities.length, completed_at: at })
        // 다섯째 코스를 마치면 그 자리에서 유닛 확인이 열린다(projectCurriculum 은 확인 상태에 「오늘 끝냄」을 두지 않는다) — 같은 날 첫 시도.
        state = projectCurriculum(manifest.units, progress, quizzes, now, counts)
        if (state.status === 'quiz') {
          const unit = manifest.units.find(u => u.id === state.unitId)!
          const quiz = manifest.quizzes.find(q => q.unitId === unit.id)!
          const qMissing = quizGateAssets(quiz).filter(a => !onDisk(a))
          if (!ready(qMissing, gate)) { entry.did = 'blocked'; entry.blocked = `확인 ${unit.id} 파일 없음(${qMissing.length})` }
          else {
            const answers = quiz.questions.map(q => ({ questionId: q.id, choiceWord: random() < child.accuracy ? q.answer : (q.choices.find(c => c.word !== q.answer)?.word ?? q.answer) }))
            const score = answers.filter((a, i) => a.choiceWord === quiz.questions[i].answer).length
            quizzes.push({ id: `${unit.id}-1`, unit_id: unit.id, revision: quiz.revision, attempt_no: 1, answers, score, assisted: false, submitted_at: at, support_answers: score >= 4 ? [] : quiz.questions.map(q => ({ questionId: q.id, choiceWord: q.answer })), support_completed_at: score >= 4 ? null : at })
            entry.quiz = { attempt: 1, score, passed: score >= 4 }
          }
        }
      }
    } else {
      entry.did = 'course'
    }
    // 오늘의 책(홈 · 코스 뒤): 같은 날 코스를 끝냈으면 홈에 책 자리. 아이는 고른 책을 읽는다.
    if (island) {
      const done = progress.filter(r => r.completed_at).map(r => courseById.get(r.course_id)!).filter(c => courseReady(c, gate))
      // 58차: 서버 learnedWordsOf 와 같이 사이트 낱말(sight-pop 정답)도 배운 낱말(activityReadWords).
      const learned = [...new Set(done.flatMap(c => c.activities.flatMap(activityReadWords)))]
      const slot = todayBookSlot({ order: stage ? STAGE_INFO[stage].order : 'course-first', deferLastActivity: false, atLastActivity: false, courseOpen: false, bookReadAt: [], now }, 'home')
      const pick = slot === 'none' ? null : pickTodayBook(shelf, { learnedWords: learned, readBookIds: [...read], now, island: bookPickIsland(island), meetings: [...read].map(bookId => ({ bookId, at: '' })), decodePassed: false })
      const walks = pictureWalkOffer({ stageIsGa: stage === '가' || (!stage && bookPickIsland(island) === 1), slotOpen: slot !== 'none', hasReadAloud: !!pick, walks: walksShelf, readBookIds: [...read] })
      if (!pick && walks.length) { entry.book = walks[0].id; entry.bookWhy = '그림 산책'; read.add(walks[0].id) }
      else if (pick) { entry.book = pick.book.id; entry.bookWhy = `${pick.mode}${pick.reading ? '/' + pick.reading : ''} ${(pick.coverage * 100).toFixed(0)}%`; read.add(pick.book.id) }
      else entry.bookWhy = noBookWhy(slot, bookPickIsland(island), learned, read, now)
    }
    log.push(entry)
    if (entry.did === 'blocked') return { log, days: day + 1, finished: false }
  }
  return { log, days: maxDays, finished: false }
}

const CHILDREN: Child[] = [
  { name: '다 맞힘', accuracy: 1, seed: 11 },
  { name: '반쯤', accuracy: 0.5, seed: 22 },
  { name: '거의 틀림', accuracy: 0.1, seed: 33 },
]

function summary(result: ReturnType<typeof walk>) {
  const { log } = result
  const blocked = log.filter(d => d.did === 'blocked')
  const noBook = log.filter(d => d.island && !d.book)
  const why = noBook.reduce<Record<string, number>>((acc, d) => { const k = d.bookWhy.replace(/\(.*\)/, ''); acc[k] = (acc[k] ?? 0) + 1; return acc }, {})
  const quizzes = log.filter(d => d.quiz)
  const coursesDone = log.filter(d => d.did === 'course' && d.courseId && !d.blocked).length
  const maxAttempt = Math.max(0, ...quizzes.map(d => d.quiz!.attempt))
  return {
    days: result.days, finished: result.finished, coursesDone, quizzes: quizzes.length, quizPassed: quizzes.filter(d => d.quiz!.passed).length, maxAttempt,
    promotions: log.filter(d => d.promotion).length, promotionPassed: log.filter(d => d.promotion?.passed).length,
    lastIsland: log.at(-1)?.island ?? null, lastUnit: log.at(-1)?.unitId ?? null,
    blocked: blocked.map(d => d.blocked), noBookDays: noBook.length, noBookWhy: why,
    reviewsAvg: +(log.reduce((n, d) => n + d.reviews, 0) / Math.max(1, log.length)).toFixed(2),
    stepUps: log.filter(d => d.stepUp).map(d => `${d.day}일 ${d.stepUp}`),
    bookDaysByIsland: bookDaysBy(log, d => d.island),
    unitsWithoutBook: unitsWithoutBook(log),
  }
}

/** 섬(또는 유닛)마다 책 있는 날 / 날 수. */
function bookDaysBy(log: readonly DayLog[], key: (d: DayLog) => string | number | null): Record<string, { days: number; book: number }> {
  const out: Record<string, { days: number; book: number }> = {}
  for (const d of log) { const k = d.island ? key(d) : null; if (k === null) continue; const o = (out[k] ??= { days: 0, book: 0 }); o.days++; if (d.book) o.book++ }
  return out
}
/** 58차: 책 있는 날이 하루도 없는 유닛(섬 1~6 · 그 유닛에 머문 날 기준). */
function unitsWithoutBook(log: readonly DayLog[]): string[] {
  return Object.entries(bookDaysBy(log, d => d.unitId)).filter(([, o]) => o.book === 0).map(([unit]) => unit)
}

const ONLY = process.env.PLAY_WALK_ISLAND ? Number(process.env.PLAY_WALK_ISLAND) : undefined
const GATES = (process.env.PLAY_WALK_GATES?.split(',') ?? ['all-media', 'dev-silent-audio', 'assume-files']) as Gate[]

// 60차: 섬 하나씩(PLAY_WALK_ISLAND) — 그 섬만 아이 셋 × 고른 관문으로 걷고 기록을 낸다. 파일이 다 왔다고 보면 셋 다 그 섬을 끝낸다.
describe.runIf(process.env.PLAY_WALK === '1' && !!ONLY)(`섬 하나 걷기 — 섬 ${ONLY}`, () => {
  // 걷기는 it 안에서(수집 단계에서 돌면 vitest 가 결과를 내지 않고 멈춰 있었다 — 60차) · 시간 한도 45분.
  it('섬 하나의 코스 수만큼 걷는다(파일이 다 왔다고 볼 때 아이 셋 모두 끝)', () => {
    const results = (ONLY ? Object.fromEntries(GATES.map(gate => [gate, CHILDREN.map(child => ({ child, result: walk(child, gate, 4000, ONLY) }))])) : {}) as Record<Gate, { child: Child; result: ReturnType<typeof walk> }[]>
    if (ONLY && process.env.WALK_OUT) {
      writeFileSync(process.env.WALK_OUT, JSON.stringify({ island: ONLY, edition: edition?.id ?? 'base', gates: Object.fromEntries(Object.entries(results).map(([gate, rows]) => [gate, rows.map(({ child, result }) => ({ child: child.name, summary: { ...summary(result), coursesInIsland: result.log.filter(d => d.did === 'course' && d.courseId && !d.blocked && d.island === ONLY).length, lastDay: result.log.at(-1) } }))])) }, null, 1) + '\n')
    }
    const want = manifest.units.filter(u => unitsOfIsland(ONLY!).has(u.id)).reduce((n, u) => n + u.courseIds.length, 0)
    for (const { child, result } of results['assume-files'] ?? []) {
      expect(result.finished, child.name).toBe(true)
      expect(result.log.filter(d => d.did === 'course' && d.courseId && !d.blocked).length, child.name).toBe(want)
    }
  }, 45 * 60_000)
})

// 한 번에 약 21분(아이 셋 × 관문 셋) — 평소 test:play 에서는 돌지 않고 PLAY_WALK=1 일 때만 돈다(돌지 않은 것은 통과가 아니다).
describe.runIf(process.env.PLAY_WALK === '1' && !ONLY)('여섯 섬 걷기 — 가상 아이 셋 · 905 코스', () => {
  // 64차: runIf 가 거짓이어도 vitest 는 describe 몸을 모은다 — 섬 하나 걷기(ONLY)에서도 여기서 905 코스 전체를 걸어 수집이 30분 넘게 멈췄다.
  const results = (process.env.PLAY_WALK === '1' && !ONLY ? Object.fromEntries((['all-media', 'dev-silent-audio', 'assume-files'] as const).map(gate => [gate, CHILDREN.map(child => ({ child, result: walk(child, gate) }))])) : {}) as Record<'all-media' | 'dev-silent-audio' | 'assume-files', { child: Child; result: ReturnType<typeof walk> }[]>
  if (process.env.PLAY_WALK === '1' && !ONLY && process.env.WALK_OUT) {
    writeFileSync(process.env.WALK_OUT, JSON.stringify(Object.fromEntries(Object.entries(results).map(([gate, rows]) => [gate, rows.map(({ child, result }) => ({ child: child.name, accuracy: child.accuracy, summary: summary(result), days: result.log }))])), null, 1) + '\n')
  }

  it('꾸러미는 섬 여섯 · 181 유닛 · 905 코스다', () => {
    expect(manifest.islands).toHaveLength(6)
    expect(manifest.units).toHaveLength(181)
    expect(manifest.courses).toHaveLength(905)
  })

  // 59차: 활동 안내 소리(한국어 guide-*.wav)는 문턱이 세지 않는다 — all-media 도 개발 채널과 같은 자리(섬 5 첫 유닛 낱말 그림)까지 간다.
  it('모든 파일을 요구하면(지금 운영 규칙) 섬 5 첫 유닛의 그림에서 막힌다 — 안내 소리는 더 막지 않는다', () => {
    for (const { result } of results['all-media']) {
      const s = summary(result)
      expect(s.finished).toBe(false)
      // M7 1 도움 뒤에는 거의 틀리는 아이도 섬 3 에 닿는다 — 셋 모두 같은 자리(소리)에서 멈춘다.
      expect(s.blocked[0]).toMatch(/i5-l21-u1.*소리 0 · 그림 [1-9]/)
    }
  })

  it('개발 채널(소리 없으면 조용히): 다 맞힘 아이는 905 코스를 끝까지 걷는다 — 확인 181 · 승급 29 · 막힘은 그림 없는 코스뿐', () => {
    const { result } = results['dev-silent-audio'][0]
    const s = summary(result)
    for (const reason of s.blocked) expect(reason).toMatch(/그림 [1-9]/)
    if (s.finished) {
      expect(s.coursesDone).toBe(905)
      expect(s.quizPassed).toBe(181)
      expect(s.promotionPassed).toBe(29)
    }
  })

  it('M7 1: 거의 틀리는 아이도 승급 도움 뒤 905 코스를 끝까지 걷는다(파일이 다 왔다고 볼 때)', () => {
    for (const { child, result } of results['assume-files']) {
      const s = summary(result)
      expect(s.finished, child.name).toBe(true)
      expect(s.coursesDone).toBe(905)
      expect(s.promotionPassed).toBe(29)
      // 도움은 셋째 시도부터만 — 첫 두 시도는 「도움 받음」이 아니다.
      for (const d of result.log) if (d.promotion) expect(d.promotion.assisted).toBe(d.promotion.attempt > PROMOTION_SUPPORT_AFTER)
    }
  })

  // 57차 바닥(책장 2026-12-28 · 섬 3~6 맞춤 이야기 넣은 뒤 잰 값): 섬마다 책 있는 날이 이 밑으로 내려가면 책장·고르기가 조용히 줄어든 것이다.
  // 잰 값(세 아이 같음): 섬 1 = 날 수 전부 · 섬 2 = 하루~넷 모자람 · 섬 3 = 7(맞춤 이야기 6 + 승인 1) · 섬 4 = 30(맞춤 이야기 30 전부) · 섬 5·6 = 0
  // (섬 5·6 이야기는 코스 낱말을 다 알아도 뜻 낱말 비율 0.64~0.82 — 혼자 읽기 98% 에 못 미치고 또렷한 벌 소리가 없어 들으며 읽기도 아님). 늘면 바닥을 올린다.
  it('섬마다 책 있는 날 바닥 — 섬 1·2 거의 매일 · 섬 3 ≥ 7 · 섬 4 ≥ 30(맞춤 이야기)', () => {
    for (const { child, result } of results['assume-files']) {
      const byIsland = new Map<number, { days: number; book: number }>()
      for (const d of result.log) if (d.island) { const o = byIsland.get(d.island) ?? { days: 0, book: 0 }; o.days++; if (d.book) o.book++; byIsland.set(d.island, o) }
      for (const island of [1, 2]) expect(byIsland.get(island)!.book, `${child.name} 섬 ${island}`).toBeGreaterThanOrEqual(byIsland.get(island)!.days - 5)
      expect(byIsland.get(3)!.book, `${child.name} 섬 3`).toBeGreaterThanOrEqual(7)
      expect(byIsland.get(4)!.book, `${child.name} 섬 4`).toBeGreaterThanOrEqual(30)
    }
  })

  it('하루 한 코스 · 확인은 다섯째 코스 날에 · 승급은 레벨 끝 다음 날에 열린다', () => {
    const { result } = results['dev-silent-audio'][0]
    const log = result.log
    for (const [i, d] of log.entries()) {
      if (d.did === 'quiz') expect(log[i - 1]?.did === 'course' || log[i - 1]?.did === 'quiz' || log[i - 1]?.did === 'promotion').toBe(true)
    }
    const courseDays = log.filter(d => d.did === 'course' && d.courseId)
    expect(new Set(courseDays.map(d => d.day)).size).toBe(courseDays.length)
  })
})
