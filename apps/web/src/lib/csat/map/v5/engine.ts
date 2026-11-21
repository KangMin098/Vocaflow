// apps/web/src/lib/csat/map/v5/engine.ts
//
// 학습지도 계산 엔진 전환 스위치. v4 경로는 지우지 않는다 — 스위치가 v5 일 때만 v5 화면 · 계산을 연다.
// 값은 서버 환경 변수 CSAT_MAP_ENGINE(`v4` | `v5`). 없거나 다른 값이면 v4. 실제 학습자 공개 전환은 사용자 결정이다(이 스위치의 기본값을 바꾸지 않는다).

export type MapEngine = 'v4' | 'v5'
export const MAP_ENGINE_ENV = 'CSAT_MAP_ENGINE' as const

/** env 는 주입할 수 있다(테스트). 기본은 process.env */
export function mapEngine(env: Record<string, string | undefined> = process.env): MapEngine {
  return env[MAP_ENGINE_ENV] === 'v5' ? 'v5' : 'v4'
}
export const isV5 = (env?: Record<string, string | undefined>) => mapEngine(env) === 'v5'

/**
 * 「고3 · 수능 기준만으로 먼저 연다」(S41 · 학평 화면 권리를 정하기 전에 켤 수 있는 안). 서버 환경 변수 CSAT_GOAL_KICE3_ONLY=1 일 때만 켜진다 — 기본 꺼짐.
 * 켜면: 기준은 늘 고3 · 수능(고1 · 고2 기준 고르기 · 목표 · 제안을 숨기고 서버도 받지 않는다) · 응답지 회차 목록에서 고1 · 고2 학력평가를 뺀다 ·
 * 「분석할 문항」 에서 학력평가 문항 화면으로 가는 링크를 내지 않는다(고3 학력평가 포함). 응답지 저장 · 칸 계산 규칙은 그대로다.
 */
export const KICE3_ONLY_ENV = 'CSAT_GOAL_KICE3_ONLY' as const
export const kice3Only = (env: Record<string, string | undefined> = process.env) => env[KICE3_ONLY_ENV] === '1'
/**
 * 「학평 원문 노출」(S41 쪼개기 · 학평 권리 결정 A 안 「원문 없이 고1 · 고2 켜기」 용). 서버 환경 변수 CSAT_HAK_TEXT.
 * 값이 정확히 "0" 일 때만 닫힌다 — 없거나 다른 값이면 지금 그대로 열림(개발 미리 걷기는 원문 포함이었으므로 기본값을 바꾸지 않는다).
 * 닫으면: 목표 화면 「분석할 문항」 에서 학력평가 문항 화면 링크를 내지 않고(hak_closed) · 학습자 문항 화면이 학평 골격(근거 인용 = 지문 조각)을 읽지 않는다.
 * 고1 · 고2 기준(기준 고르기 · 목표 · 학평 응답지 회차)은 CSAT_GOAL_KICE3_ONLY 만 본다. KICE3_ONLY=1 이면 학평 링크도 지금처럼 닫힌다.
 */
export const HAK_TEXT_ENV = 'CSAT_HAK_TEXT' as const
export const hakTextOff = (env: Record<string, string | undefined> = process.env) => env[HAK_TEXT_ENV] === '0'
/** 목표 화면이 학력평가 문항 화면 링크를 내도 되나 — KICE3_ONLY 도 아니고 CSAT_HAK_TEXT=0 도 아닐 때만 */
export const hakItemLinksOpen = (env: Record<string, string | undefined> = process.env) => !kice3Only(env) && !hakTextOff(env)

/**
 * 「띠 맞춤」(S45 §3 · 기본 꺼짐). 서버 환경 변수 CSAT_MAP_BAND_FIT=1 일 때만 켜진다 — 시험 밖에서 켜지 않는다(공개 결정 전).
 * 켜면: 칸에 보이는 교재마다 지문의 실제 시험 띠(source_ledger_span_band · exam-band-2.1) 분포를 읽어 「이 기준에 맞음 / 한 단계 아래 · 위」 를 교재 곁의 말에 덧붙인다.
 * 띠 값이 없거나 적은(지문 절반 미만) 교재 · 읽기 실패는 지금 그대로다. 교재를 고르는 규칙(규칙 B) · 칸 상태는 바뀌지 않는다.
 */
export const BAND_FIT_ENV = 'CSAT_MAP_BAND_FIT' as const
export const bandFitOn = (env: Record<string, string | undefined> = process.env) => env[BAND_FIT_ENV] === '1'

/**
 * 「칸의 실제 기출 유형 구성」(S47 · 기본 꺼짐). 서버 환경 변수 CSAT_MAP_CELL_MIX=1 일 때만 켜진다 — 시험 밖에서 켜지 않는다(공개 결정 전).
 * 켜면: 정확히 맞는 교재가 없는 칸에서 (1) 이웃 교재 곁에 「이 칸의 실제 기출 n개 가운데 k% 가 이 교재와 같은 유형」 (2) 교재가 없는 칸에 「이 칸의 실제 기출은 …유형」 을 덧붙인다.
 * 교재를 고르는 규칙 B · 붙는 꼴(fit) · 칸 상태 · 판정은 바뀌지 않는다(말만).
 */
export const CELL_MIX_ENV = 'CSAT_MAP_CELL_MIX' as const
export const cellMixOn = (env: Record<string, string | undefined> = process.env) => env[CELL_MIX_ENV] === '1'

/**
 * 「도달」 의 칸 최소선 — 문항이 적은 칸(LONG_B 3단계 · 제안 `_f/B_REACH_RULE_PROPOSAL.md` · 기본 꺼짐 = 지금 정본 그대로).
 * 서버 환경 변수 CSAT_MAP_REACH_RULE = few_full | long_window 일 때만. 칸 상태 · 채울 칸 · 판정은 바뀌지 않고 **목표 도달 표시(minimumMet)만** 바뀐다.
 *   few_full    — 창(응답지 3장)이 이미 다 찼는데도 문항이 3~4개뿐인 「안정(문항 적음)」 칸은 최소선을 채운 것으로 센다(응답지를 더 넣어도 그 칸 문항은 늘지 않는다)
 *   long_window — 최소선을 볼 때만, 안정이 아닌 칸을 최근 응답지 REACH_WINDOW_EXAMS(6)장으로 다시 센다(5문항 · 0.75 문턱은 그대로)
 *   judgeable   — few_full + 긴 창(6장)으로도 문항이 3개 미만인 칸은 「응답지로 확인할 수 없는 칸」 으로 최소선에서 빼고 따로 말한다(확인할 수 있는 칸이 하나 이상 안정이어야 한다)
 */
export const REACH_RULE_ENV = 'CSAT_MAP_REACH_RULE' as const
/**
 * 전망 중간 신호(S52 · 기본 꺼짐) — 「채울 칸이 두 주기째 줄지 않음」 을 관리 고리의 한 줄로(stall.ts). CSAT_MAP_OUTLOOK_STALL=1 일 때만.
 * 전망 규칙(순조 · 주의 · 손볼 때)의 계산은 바꾸지 않고 화면의 사유 한 줄만 더한다. 채택 · 공개는 사용자 결정(_f/B_DECISIONS_FOR_USER.md).
 */
export const OUTLOOK_STALL_ENV = 'CSAT_MAP_OUTLOOK_STALL' as const
export const outlookStallOn = (env: Record<string, string | undefined> = process.env) => env[OUTLOOK_STALL_ENV] === '1'
/**
 * 교재 풀이 칸 보조 한 줄(S66 ②㉡ · 기본 꺼짐) — 채울 칸마다 정확 교재를 최근 2주에 안정적으로 맞혔으면 그 칸 아래 한 줄(bank-aux.ts).
 * CSAT_MAP_BANK_AUX=1 일 때만. 칸 상태 · 채울 칸 · 도달 · 계획의 계산은 바꾸지 않는다(말만 더한다).
 */
export const BANK_AUX_ENV = 'CSAT_MAP_BANK_AUX' as const
export const bankAuxOn = (env: Record<string, string | undefined> = process.env) => env[BANK_AUX_ENV] === '1'
/*   judgeable2  — judgeable + 점수 조건 「최근 두 장 연속 목표 등급 이상」(S66 · B_DECISIONS ①㉣ 채택 · 정본 후보 v5-canon-1.16 · 모의 거짓 0) */
/*   judgeable3  — (권고 · 지시판 B 3번 측정) 칸: 「문항 적은 안정」 인정 + 지금 창 문항 5 미만 「부족」 칸 제외 · 점수: 최근 세 기록 연속 목표 이상 */
/**
 * 도달 표시 두 단계(거짓 표시 줄이기 2 · 기본 꺼짐) — CSAT_MAP_REACH_CONFIRM=1 일 때만. 판정(cellsMet · scoreMet)은 그대로 두고
 * 처음 도달은 「도달한 것 같아요 — 한 번 더 확인」, 바로 앞 기록 시점에도 도달이었으면 확정으로 말한다(모의 b1 · b2 에서 확정 거짓 표시 학습자 48→28 · 38→15).
 */
export const REACH_CONFIRM_ENV = 'CSAT_MAP_REACH_CONFIRM' as const
export const reachConfirmOn = (env: Record<string, string | undefined> = process.env) => env[REACH_CONFIRM_ENV] === '1'
export type ReachRule = 'now' | 'few_full' | 'long_window' | 'judgeable' | 'judgeable2' | 'judgeable3'
export const REACH_RULES: readonly ReachRule[] = ['now', 'few_full', 'long_window', 'judgeable', 'judgeable2', 'judgeable3']
export const reachRuleOf = (env: Record<string, string | undefined> = process.env): ReachRule => { const v = env[REACH_RULE_ENV]; return (REACH_RULES as readonly (string | undefined)[]).includes(v) ? (v as ReachRule) : 'now' }
