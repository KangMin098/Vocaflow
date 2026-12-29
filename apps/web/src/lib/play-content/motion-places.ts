// apps/web/src/lib/play-content/motion-places.ts
// 하루 안의 움직임 자리(PLAY_MASTER_DESIGN §5) — 자리마다 전환을 하나로 고정한다. 그리는 도구를 모른다.
// 켜기: 서버 환경값 PLAY_MOTION_ENABLED === '1'(app/kids/_data/motion-server.ts). 꺼져 있으면 앱은 이 파일의 어떤 것도 화면에 놓지 않는다.

/** 활동 사이 = 무리마다 다른 이음(day/turn-scene) · 레벨 사이 = 문짝 · 책 = 책장 넘김 */
export const MOTION_PLACES = { activity: 'turn', level: 'doors', book: 'page' } as const
export type MotionPlace = keyof typeof MOTION_PLACES
export type MotionCover = (typeof MOTION_PLACES)[MotionPlace]

/** 코스 화면이 받는 움직임 설정 — 꺼져 있으면 이 값 자체가 오지 않는다 */
export type PlayMotionView = {
  /** 「한 번 더」 성문 다리를 권해도 되는가(unit-fit-big-small 을 마친 아이만) */
  gate: boolean
  /**
   * 이 코스를 마친 뒤 오늘의 책 — 보는 이야기가 있는 책일 때만 그 책 id(영상 주소가 있을 때만 서버가 싣는다).
   * 기기의 「처음 튼 날」과 맞춰 오늘이 이야기 나오는 날이면 뜻 장면 0 · 유닛 마침 짧은 판(M5 · watch-story.ts isStoryDay).
   */
  storyBookId?: string
}

/**
 * 성문 다리의 낱말(up·down·red·blue·big·small·run·sit)을 다 만난 유닛 — 섬 1 의 1-11.
 * 게시판의 `unit-fit-big-small` 은 이 유닛의 맞춤 이야기(책) 이름이고, 꾸러미·완료 기록의 유닛 id 는 'big-small' 이다(island-one.bundle.json 11번째).
 */
export const GATE_AFTER_UNIT_ID = 'big-small'

/**
 * 성문 다리를 권해도 되는가. 유닛을 마쳤다 = 그 유닛의 코스를 모두 마쳤다(홈의 completedUnitIds 와 같은 셈).
 * finishingCourseId: 지금 마친(또는 마치는) 코스 — 권하기는 코스를 마친 화면에서만 하므로 그 코스도 마친 것으로 센다.
 */
export function gateOffered(units: readonly { id: string; courseIds: readonly string[] }[], completedCourseIds: readonly string[], finishingCourseId?: string | null): boolean {
  const unit = units.find(item => item.id === GATE_AFTER_UNIT_ID)
  if (!unit || !unit.courseIds.length) return false
  const done = new Set(completedCourseIds)
  if (finishingCourseId) done.add(finishingCourseId)
  return unit.courseIds.every(id => done.has(id))
}

/** 레벨 소리 찾기를 통과해 레벨이 바뀌었는가(서버 영수증: 같은 레벨 · 4점 이상 — curriculum-server 의 승급 판정과 같은 기준) */
export function promotionPassed(receipts: readonly { kind: string; levelId: string; score: number }[] | null | undefined, levelId: string): boolean {
  return !!receipts?.some(r => r.kind === 'promotion' && r.levelId === levelId && r.score >= 4)
}

/* ── 성문 다리 응답: 기기에만(N5 — 첫 시도만 근거) ──────────────────────── */
// 놀이 응답을 받을 서버 기록 자리가 없다(코스·퀴즈 기록 함수는 정해진 활동·문항만 받는다). DB 를 바꾸지 않고 기기에만 남긴다.
type KeyValue = Pick<Storage, 'getItem' | 'setItem'>
export type GateFirstTry = { ask: string; kind: string; picked: string; right: boolean; heardFull: boolean }
export type GateRoundRecord = { day: string; firstTries: GateFirstTry[] }
const KEEP_ROUNDS = 30
export const gateLedgerKey = (childId: string) => `everyen-play-gate:${childId}`

/** 한 판의 응답에서 첫 시도만 남긴다. 다시 고른 것은 연습이라 근거가 아니다 */
export function gateFirstTries(answers: readonly { ask: string; kind: string; picked: string; right: boolean; firstTry: boolean; heardFull: boolean }[]): GateFirstTry[] {
  return answers.filter(a => a.firstTry).map(({ ask, kind, picked, right, heardFull }) => ({ ask, kind, picked, right, heardFull }))
}

export function readGateRounds(storage: KeyValue | null | undefined, childId: string): GateRoundRecord[] {
  try {
    const raw = JSON.parse(storage?.getItem(gateLedgerKey(childId)) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter((r): r is GateRoundRecord => !!r && typeof r === 'object' && typeof (r as GateRoundRecord).day === 'string' && Array.isArray((r as GateRoundRecord).firstTries)) : []
  } catch { return [] }
}

export function recordGateRound(storage: KeyValue | null | undefined, childId: string, day: string, firstTries: readonly GateFirstTry[]): boolean {
  if (!storage || !childId || !firstTries.length) return false
  const rounds = [...readGateRounds(storage, childId), { day, firstTries: [...firstTries] }].slice(-KEEP_ROUNDS)
  try { storage.setItem(gateLedgerKey(childId), JSON.stringify(rounds)); return true } catch { return false }
}
