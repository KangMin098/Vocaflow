// apps/web/src/app/kids/_data/guide-actions.ts
'use server'
// 이끎 흐름의 서버 액션 — 확인 활동 채점(정답은 서버에만), 순간 기록, 잇기 「해 봤어요」, 보호자 한 줄.
// 순간 기록은 play_guide_moments(승인 ① 2026-12-15 적용) — 보호자 세션·RLS 로 읽고 쓴다.
import { guardianClient, ownedChild, UUID } from './profiles'
import { loadGuideBooks, loadGuidePack } from './guide-server'
import { guideMomentsStore } from './guide-moments-store'
import { checkedValue, judgeGuideCheck, laterLine, replyChoices } from '@/lib/play-content/guide-view'
import { emptyMoments, weekMoments, finishedBookIds, isReread, type GuideMomentsPort, type GuideMomentsRecord, type GuideMomentsRow, acceptMet, metForReview } from '@/lib/play-content/guide-moments'
import { STORY_MEET } from '@/lib/play-content/story-meet'
import { koreanChildText } from '@/lib/play-content/scope'
import { dictationAssisted, dictationPage, dictationSources, judgeDictation, GUIDE_DICTATION_KINDS, type GuideDictationKind } from '@/lib/play-content/guide-dictation'
import { responseTooLarge } from '@/lib/play-content/response-limits'
import { fitGuideShelf } from '@/lib/play-content/guide-shelf-fit'
import { bookPickIsland } from '@/lib/play-content/stages'
import type { GuideBook } from './guide-server'
import type { ExplorationUnit } from '@/lib/play-factory/stem'
import type { StemResponse, StemResult } from '@/lib/play-content/stem-view'
import type { ExploreGuardianView } from '@/components/kids/guide/GuardianExploreCard'

const bad = () => new Error('잘못된 요청이에요.')
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/

async function owned(childId: string) {
  if (!UUID.test(childId)) throw bad()
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  return { db, guardianId, store: guideMomentsStore(db, guardianId) }
}

/** 이 읽기의 행 — 같은 읽기(readAt)가 있으면 그것, 없으면 새 행. 새 행은 앞선 끝까지 읽은 기록으로 다시 읽기를 판정한다(클라이언트 값을 믿지 않는다). */
async function rowFor(store: GuideMomentsPort, childId: string, bookId: string, readAt: string, revision: number): Promise<GuideMomentsRow> {
  const latest = await store.latest(childId, bookId)
  if (latest && latest.readAt === readAt) {
    if (latest.moments.exploration) throw bad()
    return latest
  }
  const rows = await store.list(childId)
  const existing = rows.find(row => row.bookId === bookId && row.readAt === readAt)
  if (existing?.moments.exploration) throw bad()
  if (existing) return existing
  const moments = emptyMoments(revision)
  if (isReread(rows, bookId, readAt)) moments.reread = true
  return { childId, bookId, readAt, moments }
}

/** 내 책장(N2): 끝까지 읽은 책 id — 책 읽기 기록에서, 최근부터. */
export async function loadGuideReadBooks(childId: string): Promise<string[]> {
  const { store } = await owned(childId)
  return finishedBookIds(await store.list(childId))
}

/** 홈과 제출 시점 모두 서버의 현재 섬을 사용한다. 단계 확인 실패 시 일반 읽기는 유지한다. */
async function currentShelf(childId: string, now: Date, failure: 'empty' | 'retry' = 'empty') {
  const reviewed = new Map<string, ExplorationUnit>()
  const books = await loadGuideBooks(childId, now, reviewed, failure)
  const trials = new Map<string, ExplorationUnit>()
  if (!reviewed.size) return { books, trials }
  const { kidsCurriculumContext } = await import('./curriculum-server')
  const context = await kidsCurriculumContext(childId, now).catch(() => null)
  if (!context?.state.unitId) return { books, trials }
  const { stairOfCourse } = await import('./receipt-response')
  const island = stairOfCourse({ unitId: context.state.unitId }, context.catalog.islands)
  const { stemView } = await import('./stem-view-server')
  const shelf = books.map(book => {
    const unit = reviewed.get(book.id)
    if (!unit || unit.island !== island) return book
    trials.set(book.id, unit)
    return { ...book, exploration: stemView(unit) }
  })
  return { books: shelf, trials }
}

export async function loadGuideBooksFor(childId: string): Promise<GuideBook[]> {
  const { store } = await owned(childId)
  const now = new Date()
  const books = (await currentShelf(childId, now, 'retry')).books
  if (!books.length) return books
  // 6차: 새 이끎 책에도 오늘의 책과 같은 구간·바닥(섬 1~2 읽어 주기 80% · 미리 만나기 셋 이하). 끝까지 읽은 책은 그대로.
  // 7차: 섬을 모르면(유닛 없음 · 섬 목록 밖 · 교육과정 조회 실패) 섬 1·구간 가로 본다(bookPickIsland) — 조회 실패면 배운 낱말도 없음으로.
  // 읽은 기록을 못 읽으면 읽은 책 없음으로 본다(맞지 않는 책을 새 책으로 내지 않는 쪽).
  const { kidsCurriculumContext } = await import('./curriculum-server')
  const context = await kidsCurriculumContext(childId, now).catch(() => null)
  const { stairOfCourse } = await import('./receipt-response')
  const island = bookPickIsland(context?.state.unitId ? stairOfCourse({ unitId: context.state.unitId }, context.catalog.islands) : undefined)
  if (island > 3) return books
  const { learnedWordsOf } = await import('./today-book-server')
  const [learnedWords, readBookIds] = await Promise.all([context ? learnedWordsOf(context.state.completedCourseIds, childId) : Promise.resolve([] as string[]), Promise.resolve().then(() => store.list(childId)).then(finishedBookIds, () => [])])
  return fitGuideShelf(books, { island, learnedWords, readBookIds })
}

export async function finishStemTrial(childId: string, bookId: string, response: StemResponse): Promise<StemResult> {
  if (!UUID.test(bookId) || !response || responseTooLarge(response)) throw bad()
  const { store } = await owned(childId)
  const { books, trials } = await currentShelf(childId, new Date())
  const book = books.find(b => b.id === bookId)
  const unit = trials.get(bookId)
  if (!book || !unit) throw bad()
  const { judgeStem } = await import('./stem-view-server')
  const exploration = judgeStem(unit, response)
  if (!exploration) throw bad()
  // 독립 연습 기록. 글·녹음은 저장하지 않고 일반 읽기·계단·완독으로 세지 않는다.
  await store.save({ childId, bookId, readAt: new Date().toISOString(), moments: { ...emptyMoments(book.revision), exploration } })
  const { findCorrect, reallyCorrect, writingMatched } = exploration
  return {
    findCorrect, reallyCorrect, writingMatched,
    evidence: {
      find: [...new Set(unit.steps.find_out!.pages!)],
      really: [...new Set(unit.steps.really!.pages!)],
    },
  }
}

/** 확인의 첫 응답 채점 — 같은 읽기에서 두 번째부터는 처음 판정을 돌려준다(첫 응답만 센다). */
export async function checkGuideFirstResponse(childId: string, bookId: string, readAt: string, response: string[], assisted: boolean): Promise<{ correct: boolean; checked: string }> {
  if (typeof bookId !== 'string' || !ISO.test(readAt) || !Array.isArray(response) || response.length > 40 || responseTooLarge(response) || response.some(v => typeof v !== 'string' || v.length > 60)) throw bad()
  const { store } = await owned(childId)
  const found = await loadGuidePack(bookId, childId)
  if (!found) throw bad()
  const current = await rowFor(store, childId, bookId, readAt, found.revision)
  const checked = checkedValue(found.pack)
  if (current.moments.check) return { correct: current.moments.check.correct, checked }
  const correct = judgeGuideCheck(found.pack, response)
  const firstAssisted = assisted === true
  // 처음 보는 책의 확인이므로 처음 만나는 과제(unseen). 도움 없이 한 번에 하면 스스로 근거(PLAY_MOTTO_DESIGN §1.1).
  const previous = (await store.list(childId)).some(r => r.bookId === bookId && r.readAt !== readAt && r.moments.check)
  const unseen = !previous && !current.moments.reread
  current.moments.check = { method: found.pack.loop!.check.method, firstResponse: response.slice(0, 40), correct, assisted: firstAssisted, independent: !firstAssisted && unseen, unseen, island: found.pack.island }
  current.moments.matched = current.moments.estimate === null ? null : current.moments.estimate.trim().toLowerCase() === checked.trim().toLowerCase()
  await store.save(current)
  return { correct, checked }
}

type MomentPatch = Partial<Pick<GuideMomentsRecord, 'lead' | 'handedToPip' | 'estimate' | 'sayOne' | 'readMode' | 'met'>> & { ended?: boolean }

/** 흐름의 순간을 더한다(어림·이끈 이·말 한마디·읽기 방식). 책 끝(ended)이면 부모에게 갈 한 줄을 만든다. */
export async function saveGuideMoments(childId: string, bookId: string, readAt: string, patch: MomentPatch): Promise<{ laterLine: string | null }> {
  if (typeof bookId !== 'string' || !ISO.test(readAt) || !patch || typeof patch !== 'object' || responseTooLarge(patch)) throw bad()
  const { db, guardianId, store } = await owned(childId)
  const found = await loadGuidePack(bookId, childId)
  if (!found) throw bad()
  const row = await rowFor(store, childId, bookId, readAt, found.revision)
  const m = row.moments
  if (patch.lead === 'adult' || patch.lead === 'pip') m.lead = patch.lead
  if (patch.handedToPip === true) m.handedToPip = true
  if (typeof patch.estimate === 'string' && patch.estimate.length <= 40 && m.estimate === null) m.estimate = patch.estimate
  if (patch.sayOne && ['heard', 'tried', 'skipped'].includes(patch.sayOne)) m.sayOne = patch.sayOne
  // 미리 만난 낱말: 그 꾸러미의 premeet 에 있는 낱말만(클라이언트 값은 거른다).
  const met = acceptMet(patch.met, found.premeet, m.met)
  if (met) { m.met = met; m.metReview = metForReview(met, found.bookCounts, STORY_MEET.reviewMinBooks) }
  if (patch.readMode && ['listen', 'together', 'echo', 'alone', 'walk'].includes(patch.readMode)) m.readMode = patch.readMode
  if (patch.ended === true && !m.endedAt) m.endedAt = new Date().toISOString()
  if (patch.ended && m.estimate !== null && m.check && !m.reread) {
    const { data } = await db.from('kids_child_profiles').select('display_name').eq('id', childId).eq('guardian_id', guardianId).maybeSingle()
    const name = (data as { display_name?: unknown } | null)?.display_name
    m.laterLine = `오늘 《${found.title}》에서 ` + laterLine(found.pack, typeof name === 'string' && name ? name : '아이', m.estimate, checkedValue(found.pack))
  }
  await store.save(row)
  return { laterLine: m.laterLine }
}

/** 이어 가기 — 같은 책의 마지막 읽기(끝나지 않았으면) */
export async function resumeGuide(childId: string, bookId: string): Promise<{ readAt: string; openAnswered: boolean; checkDone: boolean; ended: boolean } | null> {
  const { store } = await owned(childId)
  let row = await store.latest(childId, bookId)
  if (row?.moments.exploration) row = (await store.list(childId)).find(r => r.bookId === bookId && !r.moments.exploration) ?? null
  if (!row || row.moments.laterLine || row.moments.endedAt || row.moments.reread) return null
  return { readAt: row.readAt, openAnswered: row.moments.estimate !== null, checkDone: !!row.moments.check, ended: false }
}

const GUIDE_MAIL_MAX = 200

/** pipKo 는 섬 4부터만 채운다(섬 1~3 아이 화면은 한국어 글 없음 — koreanChildText). */
export interface GuideMail { bookId: string; readAt: string; title: string; en: string; pipKo: string; done: boolean; reply: string | null }

/** 홈 우편 자리의 잇기 카드(최근 것부터, 최대 GUIDE_MAIL_MAX). 화면은 7개만 보이고, 나머지는 「다음 책」이 읽은 책을 다시 고르지 않게 쓴다. */
export async function loadGuideMail(childId: string): Promise<GuideMail[]> {
  const { store } = await owned(childId)
  const rows = (await store.list(childId)).filter(row => row.moments.laterLine).slice(0, GUIDE_MAIL_MAX)
  const books = new Map((await loadGuideBooks(childId)).map(book => [book.id, book]))
  return rows.flatMap(row => {
    const book = books.get(row.bookId)
    const link = book?.guide?.moments.link
    return book && link ? [{ bookId: row.bookId, readAt: row.readAt, title: book.title, en: link.en, pipKo: koreanChildText(book.guide!.island) ? link.pipKo : '', done: !!row.moments.linkDoneAt, reply: row.moments.reply ?? null }] : []
  })
}

export async function markGuideLinkDone(childId: string, bookId: string, readAt: string): Promise<{ done: boolean }> {
  if (typeof bookId !== 'string' || !ISO.test(readAt)) throw bad()
  const { store } = await owned(childId)
  await store.markLinkDone(childId, bookId, readAt, new Date().toISOString())
  return { done: true }
}

export interface GuardianGuideLine { bookId: string; readAt: string; line: string; replies: string[]; materialsKo: string | null; reply: string | null; met: { word: string; layer: 'curriculum' | 'story' }[]; thought: { questionEn: string; estimate: string } | null }

/** 보호자 「오늘」 맨 위 한 줄과 이번 주의 순간(최대 셋, 달랐던 것 먼저) */
export async function loadGuardianGuideLines(childId: string, now = new Date()): Promise<{ today: GuardianGuideLine[]; week: GuardianGuideLine[]; exploration?: ExploreGuardianView; thoughts: { bookId: string; readAt: string; questionEn: string; estimate: string }[] }> {
  const { store } = await owned(childId)
  const since = new Date(now.getTime() - 7 * 86400000).toISOString()
  const rows = await store.list(childId, since)
  let exploration: ExploreGuardianView | undefined
  if (rows.some(row => row.moments.exploration)) {
    const trials = new Map<string, ExplorationUnit>()
    await loadGuideBooks(childId, now, trials)
    for (const row of rows) {
      const u = trials.get(row.bookId), m = row.moments.exploration
      if (!m || !u || m.revision !== u.contentRevision) continue
      const { stemGuardian } = await import('./stem-view-server')
      exploration = stemGuardian(u, m)
      break
    }
  }
  const packs = new Map<string, Awaited<ReturnType<typeof loadGuidePack>>>()
  for (const id of new Set(rows.map(row => row.bookId))) packs.set(id, await loadGuidePack(id, childId))
  const toLine = (row: GuideMomentsRow): GuardianGuideLine[] => {
    const found = packs.get(row.bookId)
    return found && row.moments.laterLine ? [{ bookId: row.bookId, readAt: row.readAt, line: row.moments.laterLine, replies: replyChoices(found.pack), reply: row.moments.reply ?? null, thought: row.moments.estimate !== null && found.pack.loop ? { questionEn: found.pack.loop.question_en, estimate: row.moments.estimate } : null, materialsKo: found.pack.linkKind === 'together' ? found.pack.materialsKo ?? null : null, met: (row.moments.met ?? []).map(word => ({ word, layer: found.layers[word] ?? 'story' })) }] : []
  }
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' })
  const today = day.format(now)
  return {
    ...(exploration ? { exploration } : {}),
    today: rows.filter(row => day.format(new Date(row.readAt)) === today).flatMap(toLine),
    week: weekMoments(rows).flatMap(toLine),
    // 이번 주에 한 생각 — 책을 열기 전에 아이가 미리 고른 것(맞고 틀림 없이, 최근부터 최대 다섯)
    thoughts: rows.flatMap(toLine).flatMap(item => item.thought ? [{ bookId: item.bookId, readAt: item.readAt, ...item.thought }] : []).slice(0, 5),
  }
}

/** 보호자 돌려주기 — 그 책의 고정 보기 번호만 받는다(자유 글 없음). 한 번 고르면 바꿀 수 있고, 아이 우편 카드에 붙는다. */
export async function sendGuideReply(childId: string, bookId: string, readAt: string, choice: number): Promise<{ reply: string }> {
  if (typeof bookId !== 'string' || !ISO.test(readAt) || !Number.isInteger(choice) || choice < 0 || choice > 2) throw bad()
  const { store } = await owned(childId)
  const found = await loadGuidePack(bookId, childId)
  if (!found) throw bad()
  const row = (await store.list(childId)).find(r => r.bookId === bookId && r.readAt === readAt)
  if (!row || !row.moments.laterLine) throw bad()
  const reply = replyChoices(found.pack)[choice]
  row.moments.reply = reply
  await store.save(row)
  return { reply }
}

/**
 * 받아쓰는 활동의 첫 응답(단계 E) — 서버가 같은 책 본문의 받아쓰기 쪽으로 다시 판정한다. 한 읽기에 한 번만 센다.
 * 다시 들은 횟수(replays)만 받는다 — 처음 한 번 + 허용 횟수까지는 도움이 아니다.
 */
export async function checkGuideDictation(childId: string, bookId: string, readAt: string, kind: GuideDictationKind, response: string[], replays: number): Promise<{ correct: boolean }> {
  if (typeof bookId !== 'string' || !ISO.test(readAt) || !GUIDE_DICTATION_KINDS.includes(kind) || !Array.isArray(response) || response.length > 40 || response.some(v => typeof v !== 'string' || v.length > 40) || !Number.isInteger(replays) || replays < 0 || replays > 99) throw bad()
  const { store } = await owned(childId)
  const book = (await loadGuideBooks(childId)).find(item => item.id === bookId)
  const found = book && await loadGuidePack(bookId, childId)
  if (!book || !found) throw bad()
  const sources = dictationSources(book.pages, book.twoVoice)
  const page = dictationPage(sources)
  if (page < 0) throw bad()
  const row = await rowFor(store, childId, bookId, readAt, found.revision)
  if (row.moments.dictation) return { correct: row.moments.dictation.correct }
  const correct = judgeDictation(kind, sources[page].text, response)
  row.moments.dictation = { kind, page, firstResponse: response.slice(0, 40), correct, assisted: dictationAssisted(replays), replays }
  await store.save(row)
  return { correct }
}
