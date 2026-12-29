// apps/web/src/app/kids/_data/today-book-server.ts
// 오늘의 책 고르기(서버) — 아이가 끝낸 코스의 낱말을 known 으로 TextFit 적합도를 잰다(PROGRESS R4 어댑터).
import 'server-only'
import { activityReadWords } from '@/components/kids/contracts'
import { pickTodayBook, todayBookSlot, withoutAnswers, type TodayBookPick } from '@/lib/play-content/book-reads'
import { todayBookShelf, withDevOpenRows, type ShelfBook, type ShelfBundleRow } from '@/lib/play-content/today-book-shelf'
import { loadDevOpenBooks } from '@/lib/play-factory/band-stock-server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { SupabaseClient } from '@supabase/supabase-js'
import { stairOfCourse } from './receipt-response'
import { loadKidsCourse } from './load-course'
import { guardianClient, ownedChild } from './profiles'
import { createSupabaseBookReads } from './play-motto-db'
import { isTodayBookRead } from '@/lib/play-content/reading-amount'
import { kidsCurriculumContext } from './curriculum-server'
import { kstDate } from './curriculum'
import { STAGE_INFO, bookPickIsland } from '@/lib/play-content/stages'
import { dayBudget, planDay } from '@/lib/play-content/day-plan'
import { currentStage, loadSchoolGrade } from './day-plan-server'
import { bundleRelease, isReadableRelease, releaseEnvFromProcess, type ReleaseEnv } from '@/lib/play-factory/dev-release'
import { isProductionNodeEnv, productionAudioReadable } from '@/lib/play-factory/audio-provenance'
import { withOpenaiNarration } from '@/lib/play-content/voice-openai'
import { pictureWalkOffer, pictureWalkShelf, walksFirst, type PictureWalkBook } from '@/lib/play-content/picture-walk'
import { wordClipSrc } from '@/lib/play-content/voice'
import { devGuideBranchOpen } from './guide-server'
import { cookies } from 'next/headers'
import { BOOK_SHOWN_COOKIE, bookShownMeetings } from '@/lib/play-device/book-shown'
import { DECODE_PASS_COOKIE, decodePassedIn } from '@/lib/play-content/decode-check'
import type { BookMeeting } from '@/lib/play-content/book-reads'
import { playMotionEnabled, playStoryVideoBase } from './motion-server'
import { loadDevPlayEdition } from './edition-server'
import { editionElements, editionIllustrations } from '@/lib/play-content/play-edition'
import { animeIllustrations } from '@/lib/play-content/story-anime'

/**
 * 개발 확인용 그림 산책 앞세우기(10차 — 실제 화면 확인): 개발 가지가 열린 자녀(devGuideBranchOpen)에게만 PLAY_DEV_WALK_FIRST 의 책 id 를 앞에 세운다.
 * 운영에서는 늘 빈 목록(devGuideBranchOpen 이 거짓). DB 는 쓰지 않는다.
 */
export function devWalkFirstIds(childId: string, env: Record<string, string | undefined> = process.env): string[] {
  if (!devGuideBranchOpen(childId, env)) return []
  return (env.PLAY_DEV_WALK_FIRST ?? '').split(',').map(id => id.trim()).filter(Boolean)
}

/**
 * 개발 확인용 오늘의 책 다시 열기(17차 — 새 책 화면 실제 걷기): 개발 가지가 열린 자녀에게만 PLAY_DEV_TODAY_FIRST 의 책 id 를 오늘의 책 후보 앞에 세우고,
 * 오늘 이미 읽었어도 책 자리를 닫지 않는다(읽은 책은 그대로 후보에서 빠진다 — 같은 책을 두 번 주지 않는다).
 * 운영에서는 늘 빈 목록(devGuideBranchOpen 이 거짓). DB 는 쓰지 않는다.
 */
export function devTodayFirstIds(childId: string, env: Record<string, string | undefined> = process.env): string[] {
  if (!devGuideBranchOpen(childId, env)) return []
  return (env.PLAY_DEV_TODAY_FIRST ?? '').split(',').map(id => id.trim()).filter(Boolean)
}

/**
 * 개발 발행(release:'dev') 꾸러미는 개발 환경에서만 오늘의 책 후보가 된다(PLAY_CONTRACT_HANDOFF 요청-to-app).
 * 운영 환경은 운영 소리 관문(audio-provenance.ts · 소리 길 결정)도 통과한 꾸러미만 — Gemini · 출처 모름 소리가 든 꾸러미는 빠진다.
 */
export function readableBundleRows<T extends { elements?: unknown }>(rows: readonly T[], env: ReleaseEnv): T[] {
  return rows.filter(row => isReadableRelease(bundleRelease(row.elements), env) && productionAudioReadable(row.elements, env))
}

/** 개발에서 열리는 책 목록을 다시 셀 간격 — 목록은 꾸러미 전부를 읽어 세므로(어드민 재고와 같은 계산) 요청마다 읽지 않는다. */
export const DEV_OPEN_TTL_MS = 5 * 60_000
let devOpenMemo: { at: number; ids: Promise<ReadonlySet<string>> } | null = null

/**
 * 계약 판 9 §27 — 개발 환경에서만 loadDevOpenBooks() 의 책 id(조건 넷: 아이용·권리 · 또렷한 벌 모든 문장 · 개발 쓰임 판정 · 승인 또는 release:'dev').
 * 운영·시험 환경은 빈 집합(운영은 승인·isReadableRelease 그대로). 읽지 못하면 빈 집합 — 오늘의 책은 지금처럼 승인 꾸러미만.
 * nowMs 는 주입(DEV_OPEN_TTL_MS 동안 같은 목록을 쓴다).
 */
export async function devOpenBookIds(env: ReleaseEnv, nowMs: number, load: () => Promise<{ bookId: string }[]> = loadDevOpenBooks): Promise<ReadonlySet<string>> {
  if (env !== 'development') return new Set()
  if (devOpenMemo && nowMs - devOpenMemo.at >= 0 && nowMs - devOpenMemo.at < DEV_OPEN_TTL_MS) return devOpenMemo.ids
  // 19차 걷기: 한 번 읽지 못한 빈 집합을 TTL 동안 기억하면, 화면이 내보인 개발 책을 서버 동작(정답 확인·읽기 기록)이 「잘못된 요청」으로 거절했다.
  // 실패는 기억하지 않고(다음 요청이 다시 읽는다) 마지막으로 읽은 목록을 쓴다. 한 번도 읽지 못했으면 빈 집합.
  const memo = { at: nowMs, ids: Promise.resolve(new Set<string>() as ReadonlySet<string>) }
  memo.ids = load().then(books => {
    const set = new Set(books.map(book => book.bookId)) as ReadonlySet<string>
    devOpenLastGood = set
    return set
  }, () => {
    if (devOpenMemo === memo) devOpenMemo = null
    return devOpenLastGood ?? (new Set<string>() as ReadonlySet<string>)
  })
  devOpenMemo = memo
  return memo.ids
}
let devOpenLastGood: ReadonlySet<string> | null = null
/** 시험용 — 기억한 개발 열림 목록을 지운다. */
export function resetDevOpenBookIds(): void { devOpenMemo = null; devOpenLastGood = null }

/** 이 아이가 읽은 오늘의 책 기록(보호자 소유 확인 뒤 play_book_reads). */
export async function loadBookReads(childId: string) {
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  return createSupabaseBookReads(db, guardianId).list(childId)
}

export async function learnedWordsOf(completedCourseIds: readonly string[], childId?: string): Promise<string[]> {
  const courses = await Promise.all([...new Set(completedCourseIds)].map(id => loadKidsCourse(id, undefined, childId).then(result => result.course).catch(() => null)))
  // 58차: 사이트 낱말(sight-pop 정답)도 배운 낱말 — 책 맞춤 셈 전용(activityReadWords).
  return [...new Set(courses.flatMap(course => course ? course.activities.flatMap(activityReadWords) : []))]
}

/**
 * 승인된 책 꾸러미에서 오늘의 책 후보를 읽는다(F2 — fixture 대신 실제 재료). 꾸러미에는 정답이 있어 인증된 클라이언트로 직접 읽지 않고,
 * 보호자 확인 뒤 서버 전용 관리 클라이언트로 읽는다(bundle-server.ts 와 같은 원칙). 조회 실패 시 오늘의 책 추천은 건너뛰고, 다시 읽기 책장은 재시도를 제공한다.
 */
/** 56차: id 목록을 150 개씩 나눠 묻는다 — 개발 열림 책이 수백 권이라 한 번에 넣으면 주소가 길고, 행 한도(500)에서 최신 개발 판이 잘렸다. */
const ID_CHUNK = 150
function chunks<T>(items: readonly T[], size = ID_CHUNK): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
/** 개발 발행(release 'dev') 판만 — 책마다 최신 개정이 앞에 온다. 읽지 못한 조각은 건너뛴다(그 책은 승인 판만). */
export async function devReleaseRows(db: SupabaseClient, devIds: readonly string[]): Promise<ShelfBundleRow[]> {
  const parts = await Promise.all(chunks(devIds).map(part => db.from('play_book_bundles').select('book_id,status,revision,elements').in('book_id', part).is('edition_id', null).neq('status', 'approved').eq('elements->>release', 'dev').order('revision', { ascending: false }).limit(1000)))
  return parts.flatMap(part => !part.error && Array.isArray(part.data) ? part.data as ShelfBundleRow[] : []).sort((a, b) => (b.revision ?? 1) - (a.revision ?? 1))
}
export async function shelfBooksOf(db: SupabaseClient, ids: readonly string[]): Promise<ShelfBook[]> {
  const parts = await Promise.all(chunks(ids).map(part => db.from('library_books').select('id,title,author,cover_image_url,illustrations').in('id', part)))
  if (parts.some(part => part.error || !Array.isArray(part.data))) throw new Error('books unavailable')
  // 63차: PLAY_FRIENDS === '1' 이면 섬 1~3 쪽을 애니 결 그림으로(표에 있고 쪽 글이 맞는 쪽만 · 없으면 옛 쪽).
  // 섬 1·2 새 판(isl12-e2 · 개발 채널 전용): 판의 쪽 그림을 입힌다 — 순번 · 쪽 글이 맞는 쪽만. 운영 · 판 없음이면 그대로.
  const edition = await loadDevPlayEdition(db)
  return parts.flatMap(part => part.data as ShelfBook[]).map(book => ({ ...book, illustrations: animeIllustrations(book.id, editionIllustrations(book.id, Array.isArray(book.illustrations) ? book.illustrations : [], edition).illustrations, process.env.PLAY_FRIENDS === '1') }))
}

export async function loadTodayBookShelf(failure: 'empty' | 'retry' = 'empty', nowMs: number = Date.now()): Promise<ReturnType<typeof todayBookShelf>> {
  return (await loadBookShelves(failure, nowMs)).today
}

/**
 * 한 번 읽어 두 책장을 만든다: 오늘의 책(읽어 줄 책) · 그림 산책(계약 판 10 — 글 없는 책, 낭독 없음).
 * 그림 산책도 받는 조건은 같다(승인, 또는 개발에서 열리는 책). 실패 처리는 loadTodayBookShelf 와 같다.
 */
export async function loadBookShelves(failure: 'empty' | 'retry' = 'empty', nowMs: number = Date.now()): Promise<{ today: ReturnType<typeof todayBookShelf>; walks: PictureWalkBook[] }> {
  try {
    const db = createAdminClient() as unknown as SupabaseClient
    const env = releaseEnvFromProcess()
    const bundles = await db.from('play_book_bundles').select('book_id,status,revision,elements').eq('status', 'approved').order('book_id').order('revision', { ascending: false }).limit(2000)
    if (bundles.error || !Array.isArray(bundles.data)) throw new Error('bundles unavailable')
    let rows = readableBundleRows(bundles.data as ShelfBundleRow[], env)
    // 개발에서만: 열리는 책(§27)의 최신 개정이 승인 전 개발 발행(release:'dev')이면 그 판도 후보로 합친다. 승인 꾸러미는 위 질의에 이미 있다. 읽지 못하면 지금처럼 승인 꾸러미만.
    const devOpen = await devOpenBookIds(env, nowMs)
    const devIds = [...devOpen]
    if (devIds.length) rows = withDevOpenRows(rows, readableBundleRows(await devReleaseRows(db, devIds), env).filter(row => bundleRelease(row.elements) === 'dev'), devOpen)
    if (!rows.length) return { today: [], walks: [] }
    // 58차: 개발에서만 섬 4~6 책 낭독을 OpenAI cedar 문장 클립으로 다시 잇는다(옛 Gemini 쪽 파일은 쓰지 않는다). 운영 꾸러미는 그대로.
    if (!isProductionNodeEnv(env)) rows = rows.map(row => (row.elements && typeof row.elements === 'object' ? { ...row, elements: withOpenaiNarration(row.elements as Record<string, unknown>, row.book_id) } : row))
    // 섬 1·2 새 판: 섬 1 물음 15 새 안(읽어 주기 첫 물음). 판이 본 옛 물음과 같을 때만 바꾼다.
    const edition = await loadDevPlayEdition(db)
    if (edition) rows = rows.map(row => (row.elements && typeof row.elements === 'object' ? { ...row, elements: editionElements(row.book_id, row.elements as Record<string, unknown>, edition) } : row))
    const shelfBooks = await shelfBooksOf(db, [...new Set(rows.map(row => row.book_id))])
    return { today: todayBookShelf(rows, shelfBooks, { devOpen }), walks: pictureWalkShelf(rows, shelfBooks, word => wordClipSrc(`word/${word}`), { devOpen }) }
  } catch {
    if (failure === 'retry') throw new Error('책장을 불러오지 못했어요.')
    return { today: [], walks: [] }
  }
}

/** 기기가 적은 「책 자리에 내보인 날」(12차). 요청 밖(쿠키를 못 읽는 곳)이면 빈 목록. */
async function shownMeetingsOf(childId: string, shelfIds: readonly string[]): Promise<BookMeeting[]> {
  try { return bookShownMeetings((await cookies()).get(BOOK_SHOWN_COOKIE)?.value, childId, shelfIds) }
  catch { return [] }
}

/** 보완 10.4: 이 기기에서 아이가 섬 3 「New words!」 확인을 통과했는가(쿠키 — 못 읽으면 통과 전). 오늘의 책 차례만 바꾼다. */
async function decodePassOf(childId: string): Promise<boolean> {
  try { return decodePassedIn((await cookies()).get(DECODE_PASS_COOKIE)?.value, childId) }
  catch { return false }
}

/** 보호자 설정의 예산 칸(daily_limit · daily_limit_chosen). 칸이 없는 옛 DB(42703)면 daily_limit 만 다시 읽는다. 읽지 못하면 행 없음. */
async function guardianLimitOf(childId: string): Promise<{ storedLimit: number | null; chosen: boolean | null }> {
  const { db, guardianId } = await guardianClient()
  const read = (columns: string) => db.from('kids_guardian_settings').select(columns).eq('child_id', childId).eq('guardian_id', guardianId).maybeSingle()
  let { data, error } = await read('daily_limit,daily_limit_chosen')
  if (error && (error as { code?: string }).code === '42703') ({ data, error } = await read('daily_limit'))
  if (error || !data) return { storedLimit: null, chosen: null }
  const row = data as unknown as { daily_limit: unknown; daily_limit_chosen?: unknown }
  return { storedLimit: Number(row.daily_limit), chosen: typeof row.daily_limit_chosen === 'boolean' ? row.daily_limit_chosen : null }
}

/**
 * 오늘의 책을 이 자리(완료 화면·홈)에 둘지 정해 고른다(PLAY_METHOD_ALIGNMENT_DESIGN §3.2 — 책은 다음 날로 밀리지 않는다).
 * 구간 다·라는 홈 첫 순서, 가·나는 코스 뒤(예산이 모자라는 날은 마지막 활동 앞에서 홈 첫 순서). 둘 자리가 아니면 null.
 */
export async function loadTodayBookFor(place: 'complete' | 'home', childId: string, now: Date): Promise<TodayBookPick | null> {
  return (await loadDayBookFor(place, childId, now)).todayBook
}

/**
 * 하루의 책 자리: 오늘의 책(읽어 줄 책)과, 구간 가에서 읽어 줄 책이 없을 때만 그림 산책 후보(계약 판 10 · 보완 2026-12-21 저녁).
 * 그림 산책은 기기에서 하루 한 권을 고른다(pickPictureWalk) — 서버는 후보만 넘긴다.
 */
export async function loadDayBookFor(place: 'complete' | 'home', childId: string, now: Date, finishing?: string): Promise<{ todayBook: TodayBookPick | null; pictureWalks: PictureWalkBook[] }> {
  const [context, reads, limit] = await Promise.all([kidsCurriculumContext(childId, now), loadBookReads(childId), guardianLimitOf(childId)])
  const devFirst = devTodayFirstIds(childId)
  const island = context.state.unitId ? stairOfCourse({ unitId: context.state.unitId }, context.catalog.islands) : undefined
  const stage = currentStage(context.state.unitId, context.catalog.islands)
  const course = context.state.status === 'course' && context.state.courseId ? context.catalog.courses.find(item => item.id === context.state.courseId) : undefined
  const plan = stage ? planDay(stage, dayBudget({ stage, ...limit, schoolGrade: await loadSchoolGrade(context.db, context.guardianId, childId) }).minutes, { hasCourse: !!course, hasBook: true }) : null
  const slot = todayBookSlot({
    order: stage ? STAGE_INFO[stage].order : 'course-first',
    deferLastActivity: plan?.deferLastActivity ?? false,
    atLastActivity: !!course && course.activities.length > 1 && context.state.activityIndex === course.activities.length - 1,
    // 오늘(KST) 코스를 이미 끝냈거나 코스 날이 아니면 가·나도 홈에 책을 둔다(독립 검토 ① — 완료 화면에서 건너뛴 책이 하루 밀리지 않게).
    courseOpen: !!course && !context.progress.some(row => !!row.completed_at && kstDate(row.completed_at) === kstDate(now)),
    // 한 권 더·다시 읽기·듣기만 기록은 오늘의 책을 읽은 것으로 세지 않는다(§3.3·§3.6).
    bookReadAt: devFirst.length ? [] : reads.filter(isTodayBookRead).map(read => read.at), now,
  }, place)
  if (slot === 'none') return { todayBook: null, pictureWalks: [] }
  // 마지막 활동에서 미리 고를 때(9차): 지금 하는 코스(이 아이의 열린 코스일 때만)를 마친 것으로 보고 고른다 — 완료 뒤 고른 것과 같다.
  const done = finishing && finishing === context.state.courseId ? [...context.state.completedCourseIds, finishing] : context.state.completedCourseIds
  const [learnedWords, shelves] = await Promise.all([learnedWordsOf(done, childId), loadBookShelves('empty', now.getTime())])
  // 아이 화면으로 나가는 값 — 정답은 지운다(채점·정답 보여 주기는 서버 액션).
  const pickIsland = bookPickIsland(island)
  // 12차 만남: 서버의 읽은 책 기록 먼저, 읽지 않고 지나간 날은 기기에 적힌 「책 자리에 내보인 날」(쿠키 — 못 읽으면 읽은 기록만).
  const meetings: BookMeeting[] = [...reads.map(read => ({ bookId: read.bookId, at: read.at })), ...await shownMeetingsOf(childId, shelves.today.map(book => book.id))]
  const decodePassed = pickIsland === 3 ? await decodePassOf(childId) : false
  const pickFrom = (books: typeof shelves.today) => pickTodayBook(books, { learnedWords, readBookIds: reads.map(read => read.bookId), now, island: pickIsland, meetings, decodePassed })
  const firstShelf = devFirst.length ? devFirst.flatMap(id => shelves.today.filter(book => book.id === id)) : []
  const pick = (firstShelf.length ? pickFrom(firstShelf) : null) ?? pickFrom(shelves.today)
  // 읽어 줄 책이 없으면 그림 산책(보완 2026-12-22 — 첫 걷기 §1). 그림 산책 책은 구간 가 책이라(섬 값 없음 · 계약 판 10) 구간 가에만 — 구간 나는 맞는 책이 없으면 자리를 비운다(§2 구간 일치).
  // 섬을 모르면(끝낸 유닛 없음 · 유닛이 섬 목록에 없음) 섬 1·구간 가로 본다(7차 bookPickIsland) — 학년으로 짐작하지 않는다.
  const pictureWalks = pictureWalkOffer({ stageIsGa: stage === '가' || (!stage && pickIsland === 1), slotOpen: true, hasReadAloud: !!pick, walks: walksFirst(shelves.walks, devWalkFirstIds(childId)), readBookIds: reads.map(read => read.bookId) })
  // 보완 10.3: 아이의 섬을 함께 보낸다 — 책 끝 다시 말하기 걸음(섬 5·6)을 화면이 고른다.
  // 움직임(PLAY_MOTION_ENABLED): 켜져 있을 때만 motion 을 싣는다 — 꺼져 있으면 값이 지금과 같다.
  const motion = playMotionEnabled() ? { motion: { videoBase: playStoryVideoBase() } } : {}
  return { todayBook: pick ? { ...withoutAnswers(pick), island: pickIsland, ...motion } : null, pictureWalks }
}
