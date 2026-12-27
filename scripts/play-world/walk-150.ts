// scripts/play-world/walk-150.ts
// 29차 §2 — 아이의 150일 걷기(기계). 움직임을 모두 켠 채 섬 1 코스 150개를 하루 하나씩, 가상 아이 셋(다 맞힘 · 반쯤 · 거의 틀림)으로 코드로 돌린다.
// 날마다: 오늘의 책(없으면 까닭) · 계획한 뜻 장면 수와 건너뛴 수(까닭 = 이야기 날 · 틀림 · 그림 못 받음 · 준비 늦음) · 보는 시간 비율 ·
//          「한 번 더」와 「다시 만나기」에 나온 낱말 수 · 상징물 조각 수 · 계단 변화. 끝에 어긋난 날 목록.
// 앱 판단 함수를 그대로 부른다(planScenes · pickTodayBook · isStoryDay · onceMoreWords · reviewWords · pieceNumber · independentStair). DB · 네트워크 0.
// 「준비 늦음」은 기계로 잴 수 없다(내려받기 시간) — 0 으로 두지 않고 「재지 않음」으로 적는다. 그림 못 받음 = 장면 그림 파일이 public 에 없음.
// 돌리기(export-courses.ts 와 같은 방법): 이 파일을 apps/web/src/components/kids/papercut/motion/day/__tests__/zz-walk.test.ts 로 잠시 복사하고
//   cd apps/web && OUT=<json> npx vitest run src/components/kids/papercut/motion/day/__tests__/zz-walk.test.ts   → 끝나면 복사본을 지운다(커밋하지 않는다).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { it } from 'vitest'
import { activityWords, type KidsAttempt, type KidsCourse } from '@/components/kids/contracts'
import { onceMoreWords } from '@/components/kids/PlayOnceMore'
import { activityMaterial } from '@/app/kids/_data/receipt-response'
import { receiptEvidence, reviewWords, type WordEvidence } from '@/app/kids/_data/word-memory'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { pickTodayBook, type BookMeeting, type TodayBook } from '@/lib/play-content/book-reads'
import { independentStair, seoulDay, type GrowthReceipt } from '@/lib/play-content/growth'
import { isStoryDay, WATCH_STORIES, type WatchSeen } from '@/lib/play-content/watch-story'
import { MODEL_FIRST_KINDS } from '@/components/kids/contracts'
import { WORD_ART } from '../../../game-art/word-art.generated'
import { planScenes, sceneOptions } from '../word-scenes'
import { sceneAssets } from '../useWordScenes'
import { endsUnit } from '../unit-end'
import { pieceNumber } from '../../symbol/plan'

/** 브라우저 걷기에서 잰 장면 하나의 길이(28차 walk28: 3.8초 · 두 장면 9.4초 → 평균 4.3초) */
const SCENE_SEC = 4.3
/** 활동 하나의 아이 시간 — 잰 값이 없어 가정(20초). 비율은 이 가정에 달려 있다 */
const ACTIVITY_SEC = 20
const EXPOSURE = new Set(['trace', 'repeat', 'book', 'picture-card', 'picture-match', 'word-bingo', 'chant'])
const KIDS = { all: { label: '다 맞힘', rate: 1 }, half: { label: '반쯤 맞힘', rate: 0.5 }, low: { label: '거의 틀림', rate: 0.15 } } as const
type Kid = keyof typeof KIDS
const hash = (s: string) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return ((h >>> 0) % 10000) / 10000 }

type Story = { id: string; unitNo: number; title: string; premeet: string[]; pages: { n: number; text: string }[] }
const stories = (JSON.parse(readFileSync(resolve(process.cwd(), '../../scripts/play/own-stories/unit-fit-passed-20261223.json'), 'utf8')) as { stories: Story[] }).stories
const books: TodayBook[] = stories.map(story => ({ id: story.id, title: story.title, level: 1, cover: '', pictureLed: true, questions: [], premeet: story.premeet.map(w => w.toLowerCase()), pages: [...story.pages].sort((a, b) => a.n - b.n).map(page => ({ image: '', imageAlt: '', text: page.text, audio: '' })) }))
// 보는 이야기는 DB 책 id 에 붙어 있다 — 유닛 맞춤 고정본과 제목으로 잇는다(같은 제목 둘이면 앞의 것)
const watchOf = (bookId: string) => { const title = books.find(b => b.id === bookId)?.title; const s = WATCH_STORIES.find(w => w.title === title); return s && books.find(b => b.title === title)?.id === bookId ? s : null }

it('섬 1 150일 걷기', () => {
  const manifest = buildIslandOne()
  const byId = new Map(manifest.courses.map(c => [c.id, c as KidsCourse]))
  const unitOrder = manifest.islands[0].levels.flatMap(l => l.unitIds)
  const courses = unitOrder.flatMap(u => manifest.units.find(x => x.id === u)!.courseIds.map(id => byId.get(id)!))
  const start = Date.parse('2026-12-01T03:00:00Z')
  const artOk = (src: string) => existsSync(join(process.cwd(), 'public', src))
  const out: Record<string, unknown> = { courses: courses.length, assumptions: { SCENE_SEC, ACTIVITY_SEC, late: '재지 않음(기계)' } }
  for (const kid of Object.keys(KIDS) as Kid[]) {
    const rate = KIDS[kid].rate
    const learned = new Set<string>(), reads: string[] = [], meetings: BookMeeting[] = [], seen: WatchSeen = {}, material = new Set<string>()
    const evidence: WordEvidence[] = [], receipts: GrowthReceipt[] = []
    let prevStair = { listen: 1, read: 1, speak: 1, write: 1 } as Record<string, number>, pieces = 0
    const days: Record<string, unknown>[] = []
    courses.forEach((course, k) => {
      const now = new Date(start + k * 86400000), day = seoulDay(now), dayKey = now.toISOString().slice(0, 10)
      // 다시 만나기: 오늘 묶음을 같은 맞힘 비율로 답한다(앱 PlayReview 의 답이 다음 날 기억 계산에 들어가는 것과 같게)
      const dueAll = reviewWords(evidence, now, 10_000).length
      const reviewList = reviewWords(evidence, now)
      const review = reviewList.length
      for (const m of reviewList) evidence.push({ word: m.word, correct: hash(`${kid}:review:${k}:${m.word}`) < rate, at: new Date(now.getTime() - 1800000) })
      for (const a of course.activities) for (const w of activityWords(a)) learned.add(w.word.toLowerCase())
      // 오늘의 책(마친 화면과 같은 고르기 · 이 코스를 마친 것으로)
      const pick = pickTodayBook(books, { learnedWords: learned, readBookIds: reads, now, island: 1, meetings })
      const book = pick?.book.id ?? null
      const candidates = pick ? null : books.length
      const story = book ? watchOf(book) : null
      const storyDay = isStoryDay(story, seen, dayKey)
      // 활동 첫 응답
      const attempts: KidsAttempt[] = course.activities.map(a => ({ activityId: a.id, kind: a.kind, assisted: false, firstCorrect: EXPOSURE.has(a.kind) ? null : hash(`${kid}:${course.id}:${a.id}`) < rate, firstResponse: [] }))
      course.activities.forEach((a, i) => {
        const correct = attempts[i].firstCorrect
        const keys = activityMaterial(a, day)
        const unseen = !!keys && keys.every(key => !material.has(key))
        receipts.push({ kind: a.kind, correct: correct === null ? null : correct, assisted: false, at: now, independent: !MODEL_FIRST_KINDS.has(a.kind), unseen, stair: 1 })
        for (const key of keys ?? []) material.add(key)
        if (correct !== null) evidence.push(...receiptEvidence(a, { correct, assisted: false }, now))
      })
      // 뜻 장면
      const plan = planScenes(course, WORD_ART)
      const options = [...new Set(course.activities.slice(0, -1).flatMap(a => sceneOptions(a, WORD_ART).map(o => o.word)))]
      const skipped = { story: 0, wrong: 0, art: 0 }
      let shown = 0
      const sceneWords: string[] = []
      for (const [i, s] of plan) {
        if (storyDay) skipped.story++
        else if (attempts[i].firstCorrect === false) skipped.wrong++
        else if (!sceneAssets(s, WORD_ART).images.every(artOk)) skipped.art++
        else { shown++; sceneWords.push(s.word) }
      }
      const watchSec = shown * SCENE_SEC + (storyDay && story ? story.durationMs / 1000 : 0)
      const totalSec = course.activities.length * ACTIVITY_SEC + watchSec
      const onceMore = onceMoreWords(course, attempts).words.length
      // 유닛 마침 상징물
      let piece: number | null = null
      if (endsUnit(course)) {
        const u = CURRICULUM_UNITS.find(x => x.id === course.unitId)
        piece = u ? pieceNumber(u.levelOrder, u.unitInLevel) : -1
        if (piece > 0) pieces = piece
      }
      const stairs = independentStair(receipts)
      const stairNow = Object.fromEntries(Object.entries(stairs).map(([s, v]) => [s, v.stair])) as Record<string, number>
      const stairChange = Object.keys(stairNow).filter(s => stairNow[s] !== prevStair[s]).map(s => `${s} ${prevStair[s]}→${stairNow[s]}`)
      prevStair = stairNow
      if (book) { reads.push(book); meetings.push({ bookId: book, at: new Date(now.getTime() + 3600000).toISOString(), shown: true }, { bookId: book, at: new Date(now.getTime() + 7200000).toISOString() }) }
      if (storyDay && story && !seen[story.storyId]) seen[story.storyId] = dayKey
      days.push({ n: k + 1, course: course.id, unit: course.unitId, dayInUnit: course.dayInUnit, book, noBook: book ? null : `읽어 줄 맞는 책 없음(후보 ${candidates}권 모두 readAloudChoice 미달)`, storyDay, planned: plan.size, shown, skipped, sceneWords, options, watchPct: Math.round((watchSec / totalSec) * 1000) / 10, onceMore, review, backlog: dueAll, piece, pieces, stairChange, listenNext: stairs.listen.nextNeed })
    })
    out[kid] = { label: KIDS[kid].label, days }
  }
  writeFileSync(process.env.OUT ?? 'walk-150.json', JSON.stringify(out, null, 1))
}, 600_000)
