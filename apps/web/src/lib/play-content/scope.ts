// apps/web/src/lib/play-content/scope.ts
// Play 범위(PLAY_SCOPE_KR_DESIGN.md — 누구를 어디까지 데려가는가의 정본)를 앱이 읽는 한 곳. 순수 — 네트워크·DB 없음.
// - 섬의 나이대는 플랫폼 수준표의 한국 현실선(§3.2). 코스 데이터의 「학년 근사」 칸은 건드리지 않는다(참고로만 남는다).
// - 나이대는 보호자 화면의 안내 문구다. 아이에게 묻거나 아이 화면에 등급처럼 보이지 않는다.
// - 섬 4부터 아이 화면에 짧은 한국어 글을 허용한다(§3.3). 섬 판정은 여기 한 곳(koreanChildText).
// 값은 출발값 — 실제 자료와 아이 검증으로 고친다.
import schoolWordsFile from './school-words.json'

export type ScopeZone = 1 | 2 | 3 | 4 | 5 | 6 | 'open-sea'

export interface ZoneScope { zone: ScopeZone; nameKo: string; level: string; ageKo: string; aheadKo: string; courseWords: number | null }

/** §3.2 섬과 나이 — 보통 아이(현실선)·앞선 아이·코스 낱말 누적 */
export const ZONES: readonly ZoneScope[] = [
  { zone: 1, nameKo: '섬 1 소리', level: 'V0', ageKo: '5~6세', aheadKo: '4~5세', courseWords: 74 },
  { zone: 2, nameKo: '섬 2 글자', level: 'V0', ageKo: '6~7세', aheadKo: '5세', courseWords: 247 },
  { zone: 3, nameKo: '섬 3 파닉스', level: 'V1', ageKo: '7세~초1', aheadKo: '6세', courseWords: 498 },
  { zone: 4, nameKo: '섬 4 낱말', level: 'V1', ageKo: '초1', aheadKo: '6~7세', courseWords: 847 },
  { zone: 5, nameKo: '섬 5 문장', level: 'V2', ageKo: '초2', aheadKo: '7세', courseWords: 1222 },
  { zone: 6, nameKo: '섬 6 이야기', level: 'V2', ageKo: '초2~3', aheadKo: '7세~초1', courseWords: 1597 },
  { zone: 'open-sea', nameKo: '열린 바다', level: 'V3 · 듣기 V4', ageKo: '초3~4', aheadKo: '초1~3', courseWords: null },
]

/** Play 전체 나이(PLAY_METHOD_ALIGNMENT_DESIGN §3.1 — 5세~초4) */
export const PLAY_AGE_KO = '5세~초4'

export function zoneScope(zone: ScopeZone): ZoneScope {
  return ZONES.find(item => item.zone === zone) ?? ZONES[0]
}

/** 보호자 안내 한 줄: 「보통 5~6세 · 일찍 시작하면 4~5세」 */
export function zoneAgeLine(zone: ScopeZone): string {
  const z = zoneScope(zone)
  return `보통 ${z.ageKo} · 일찍 시작하면 ${z.aheadKo}`
}

/** 섬 4를 마치면 초등 영어 교과서 낱말(초등 목록)을 모두 만난다 — 낱말 계획의 사실(§3.2).
 *  목록 고정본: school-words.json(kcurr2022_1 − KCURR1_EXCLUSIONS). 수는 상수로 적지 않고 목록에서 센다. */
export const SCHOOL_WORDS: readonly string[] = (schoolWordsFile as { words: string[] }).words
export const SCHOOL_LIST_DONE_ISLAND = 4

/** 아이 화면에 짧은 한국어 글(잇기 카드 한 줄·처음 보는 활동 설명)을 보여도 되는 섬인가 — 섬 4부터(열린 바다 포함). */
export function koreanChildText(island: number | 'open-sea' | null | undefined): boolean {
  if (island === 'open-sea') return true
  return typeof island === 'number' && Number.isInteger(island) && island >= 4
}

// ── 열린 바다(§4) ──────────────────────────────────────────────────────────
/** 열린 바다를 여는 최소 책 수 — 그보다 적으면 「곧 열려요」로 닫아 둔다(빈 화면·오류가 아니다). */
export const OPEN_SEA_MIN_BOOKS = 1

export type OpenSeaState = { open: true; books: number } | { open: false; reason: 'no-books' }

/** 열린 바다에 쓸 책(이끎이 붙고 StoryWeaver 2단계 이상)이 있으면 연다. 섬 1~6 진행·보상 계산과 무관하다. */
/** entrance = 섬 6 을 다 마쳤다 — 책이 모자라도 들머리는 연다(빈 책장으로 · 책은 어드민 계약이 오면 찬다). */
export function openSeaState(openSeaBooks: number, entrance = false): OpenSeaState {
  return openSeaBooks >= OPEN_SEA_MIN_BOOKS || entrance ? { open: true, books: openSeaBooks } : { open: false, reason: 'no-books' }
}

/** 섬 6(꾸러미의 마지막 섬)의 유닛을 모두 마쳤는가 — 섬이 여섯이 아니면 닫는다(섬 6 이 아직 꾸러미에 없다). */
export function openSeaEntrance(islands: readonly { levels: readonly { unitIds: readonly string[] }[] }[], completedUnitIds: readonly string[]): boolean {
  if (islands.length < 6) return false
  const done = new Set(completedUnitIds)
  const last = islands[5].levels.flatMap(level => level.unitIds)
  return last.length > 0 && last.every(id => done.has(id))
}

/** 코스 없는 하루(§4.1): 오늘의 책이 첫 순서, 다음이 다시 만나기. 주 1회 탐험 유닛은 탐험 판이 오면 붙는다. */
export type OpenSeaStep = 'today-book' | 'meet-again'
export function openSeaDay(state: OpenSeaState): OpenSeaStep[] {
  return state.open ? ['today-book', 'meet-again'] : []
}

/**
 * 시작 정하기의 배치(§3.3 · §8): 섬 6 수준을 넘는 아이는 열린 바다로. 열린 바다가 닫혀 있으면 섬 6에 둔다(갈 곳이 없게 하지 않는다).
 * placedIsland 는 지금 시작 정하기가 낸 섬(1~6). beyondIsland6 은 섬 6 확인까지 넘었는가.
 */
export function placeStart(placedIsland: number, beyondIsland6: boolean, sea: OpenSeaState): ScopeZone {
  const island = Math.min(6, Math.max(1, Math.round(placedIsland))) as 1 | 2 | 3 | 4 | 5 | 6
  return beyondIsland6 && island === 6 && sea.open ? 'open-sea' : island
}

// ── 보호자 리포트(§3.3 · §8) ────────────────────────────────────────────────
export type ReadingStage = 'alone' | 'together' | 'listen'
export const READING_STAGE_KO: Record<ReadingStage, string> = { alone: '혼자 읽는 단계', together: '같이 읽는 단계', listen: '듣는 단계' }
/** 읽는 책의 단계를 말하려면 끝까지 읽은 책이 적어도 이만큼(출발값) */
export const READING_STAGE_MIN_BOOKS = 3

export interface FinishedRead { bookId: string; readMode: string | null; storyLevel: number | null }

/**
 * 읽는 책의 단계 — 끝까지 읽은 책 읽기 기록에서만. 책 단계(StoryWeaver 1~4)마다 가장 높은 방식(혼자 > 같이·따라 > 듣기)을 본다.
 * 근거가 모자라면(끝까지 읽은 책 < 3) null = 「아직 재지 않음」. 그림 산책은 읽기 방식으로 세지 않는다.
 */
export function readingStages(reads: readonly FinishedRead[]): { stage: ReadingStage; storyLevel: number | null }[] | null {
  const counted = reads.filter(read => read.readMode && read.readMode !== 'walk')
  if (new Set(counted.map(read => read.bookId)).size < READING_STAGE_MIN_BOOKS) return null
  const rank = (mode: string): ReadingStage => mode === 'alone' ? 'alone' : mode === 'together' || mode === 'echo' ? 'together' : 'listen'
  const order: ReadingStage[] = ['listen', 'together', 'alone']
  // 책 단계를 모르는 읽기는 단계만 세고, 수준은 지어내지 않는다(null)
  const best = new Map<ReadingStage, number | null>()
  for (const read of counted) {
    const stage = rank(read.readMode!)
    const prev = best.get(stage) ?? null, level = read.storyLevel ?? null
    best.set(stage, level === null ? prev : Math.max(prev ?? 0, level))
  }
  return order.filter(stage => best.has(stage)).reverse().map(stage => ({ stage, storyLevel: best.get(stage) ?? null }))
}

/** 학교 낱말 덮음을 말하려면 기억 기록이 있는 초등 목록 낱말이 적어도 이만큼(출발값) */
export const SCHOOL_COVERAGE_MIN_WORDS = 20

/**
 * 학교 낱말 덮음 — 초등 목록 가운데 기억하는 낱말의 비율. 실제 기억 기록(rememberedWords)에서만.
 * 목록이 없거나 기억한 목록 낱말이 모자라면 null = 「아직 재지 않음」.
 */
export function schoolWordCoverage(schoolList: readonly string[], rememberedWords: readonly string[]): { known: number; total: number; share: number } | null {
  const list = new Set(schoolList.map(word => word.toLowerCase()))
  if (!list.size) return null
  const known = new Set(rememberedWords.map(word => word.toLowerCase()).filter(word => list.has(word))).size
  if (known < SCHOOL_COVERAGE_MIN_WORDS) return null
  return { known, total: list.size, share: Math.round((known / list.size) * 1000) / 10 }
}

// ── 다음 앱(§5 · §6.2) ──────────────────────────────────────────────────────
/** 초3 이상 — 학년은 보호자가 넣은 값만 쓴다(아이에게 묻지 않는다). 모르면 판정하지 않는다. */
export interface NextAppInput { schoolGrade: number | null; finishedIsland6: boolean; readingSuggestPassed: boolean }
export type NextAppVerdict = { show: true; because: 'island6' | 'reading' } | { show: false; because: 'grade-unknown' | 'too-young' | 'not-yet' }

/** 「다음 앱을 해 볼 때」 — 권유이지 강제가 아니다. 다음 앱이 아직 없으므로 문구와 판정만(눌러서 가는 곳 없음). */
export function nextAppVerdict(input: NextAppInput): NextAppVerdict {
  if (input.schoolGrade === null || !Number.isFinite(input.schoolGrade)) return { show: false, because: 'grade-unknown' }
  if (input.schoolGrade < 3) return { show: false, because: 'too-young' }
  if (input.finishedIsland6) return { show: true, because: 'island6' }
  if (input.readingSuggestPassed) return { show: true, because: 'reading' }
  return { show: false, because: 'not-yet' }
}

/** 들고 갈 것(§6.2) — 다음 앱이 시작 수준을 정하고 읽은 책을 다시 주지 않게. 다리(기록 표 연결)는 다음 앱 설계의 몫. */
export interface CarryOver {
  schema: 'vocaflow/play-carry@1'
  /** 낱말 기억(간격 복습 상태) — 낱말과 마지막 기억 시각만 */
  words: { word: string; stability: number | null; lastAt: string | null }[]
  /** 끝까지 읽은 책(중복 없음, 최근부터) */
  books: string[]
  /** 네 모습의 계단(0~6) */
  stairs: Record<'listen' | 'read' | 'speak' | 'write', number>
}

export function carryOver(input: { words: CarryOver['words']; finishedBookIds: readonly string[]; stairs: CarryOver['stairs'] }): CarryOver {
  return {
    schema: 'vocaflow/play-carry@1',
    words: [...new Map(input.words.map(item => [item.word.toLowerCase(), { ...item, word: item.word.toLowerCase() }])).values()],
    books: [...new Set(input.finishedBookIds)],
    stairs: { ...input.stairs },
  }
}
