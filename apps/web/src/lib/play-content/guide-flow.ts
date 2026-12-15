// apps/web/src/lib/play-content/guide-flow.ts
// 이끎(오늘의 책) 흐름의 출발값과 상태 기계 — 출발값은 이 파일 한 곳에만 둔다(CLAUDE_CODE_PLAY_APP_SESSION_INSTRUCTION §3).
// 정본: PLAY_GUIDE_LEARNER_DESIGN §3·§4, PLAY_TTS_DESIGN §16.

/** 출발값 — 걷기 실측으로 바꾼다(PLAY_APP_PROGRESS 에 기록). */
export const GUIDE_FLOW = {
  /** 열기(미리 답하기) 목표 길이, 초 */
  openSeconds: { min: 30, max: 45 },
  /** 짚기(확인 → 나란히 보기 → 말 한마디) 목표 길이, 초 */
  checkSeconds: { min: 60, max: 90 },
  /** 따라 읽기: 문장 뒤 멈춤 = 문장 길이 × 이 값 */
  echoPauseRatio: 1.3,
  /** 느리게 재생 속도 */
  slowRate: 0.8,
  /** 누구랑 할까: 이 날수만큼 내리 같은 것을 고르면 묻지 않는다 */
  sameWhoDaysToSkip: 3,
  /** 기기에 보관하는 책 수 */
  deviceBookLimit: 20,
  /** 받아쓰기에서 다시 듣기 허용 횟수 */
  dictationReplays: 1,
} as const

export type GuideLead = 'adult' | 'pip'
/** 보호자 기본값: 영어가 편해요 / 한국어로 할게요 / 핍이 해 주세요 */
export type GuideLeadDefault = 'adult_english' | 'adult_korean' | 'pip'

export type GuideStep = 'who' | 'meet' | 'open' | 'read' | 'check' | 'end' | 'link' | 'closed'
/** 차례 — meet(미리 만나기)는 계약 판 3 전까지 자리만(hasMeet=false 면 건너뜀). */
const ORDER: readonly GuideStep[] = ['who', 'meet', 'open', 'read', 'check', 'end', 'link', 'closed']

export interface GuideFlowInput {
  /** 이끎 꾸러미(고리)가 있는가 — 없으면 read·end 만(지금처럼) */
  guided: boolean
  /** 미리 만나기 낱말이 있는가(판 3 전에는 늘 false) */
  hasMeet: boolean
  /** 0번 화면을 건너뛰는가(보호자 기본값 pip 또는 사흘 같음) */
  skipWho: boolean
  /** 하루 시간 예산이 모자라면 잇기 카드만 남긴다(열기·짚기는 한 묶음으로 뺀다) */
  shortOnTime: boolean
}

export function guideSteps(input: GuideFlowInput): GuideStep[] {
  if (!input.guided) return ['read', 'end', 'closed']
  return ORDER.filter(step => {
    if (step === 'who') return !input.skipWho
    if (step === 'meet') return input.hasMeet
    if (step === 'open' || step === 'check') return !input.shortOnTime
    return true
  })
}

export function nextGuideStep(steps: readonly GuideStep[], current: GuideStep): GuideStep {
  const i = steps.indexOf(current)
  return i < 0 || i >= steps.length - 1 ? 'closed' : steps[i + 1]
}

/** 중간에 닫은 책을 다시 열 때의 자리: 열기를 답했으면 읽기부터, 읽기를 끝냈으면 짚기부터(§3 「이어서」). */
export interface GuideProgress { openAnswered: boolean; readFinished: boolean; checkDone: boolean; ended: boolean }
export function resumeGuideStep(steps: readonly GuideStep[], progress: GuideProgress | null): GuideStep {
  const first = steps[0] ?? 'read'
  if (!progress) return first
  const want: GuideStep = progress.ended ? 'link' : progress.checkDone ? 'end' : progress.readFinished ? 'check' : progress.openAnswered ? 'read' : first
  if (steps.includes(want)) return want
  // 그 단계가 이 흐름에 없으면(예: 시간 부족으로 check 없음) 다음 있는 단계로
  const order = ORDER.indexOf(want)
  return steps.find(step => ORDER.indexOf(step) >= order) ?? 'closed'
}

/** 누구랑 할까를 묻지 않아도 되는가: 기본값이 pip 이거나, 최근 N일이 모두 같은 이끈 이. history 는 최근 날부터, 하루 하나. */
export function shouldSkipWho(leadDefault: GuideLeadDefault | null, history: readonly GuideLead[]): { skip: boolean; lead: GuideLead | null } {
  if (leadDefault === 'pip') return { skip: true, lead: 'pip' }
  const recent = history.slice(0, GUIDE_FLOW.sameWhoDaysToSkip)
  if (recent.length === GUIDE_FLOW.sameWhoDaysToSkip && recent.every(lead => lead === recent[0])) return { skip: true, lead: recent[0] }
  return { skip: false, lead: null }
}
