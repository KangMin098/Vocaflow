// apps/web/src/lib/csat/map/v5/speed-check.ts
//
// 「짧은 확인」 — 읽기 속도 확인(S11 2단계 · 설계서 §0-보2 · 정본 §2-7). 순수 함수.
//   · 새로 쓴 글 2개를 평소처럼 읽고(시작 · 끝을 학습자가 누른다 · 앱이 잰다), 글마다 진술 4개를 「글에 나왔다 / 나오지 않았다」 로 가린다(글은 가린 채).
//   · 속도는 **진술 4개를 모두 맞게 가린 글만**으로 계산한다(트랙 A 규칙 — 실제로 읽었는지의 확인). 화면을 벗어난 글은 쓰지 않는다.
//   · 결과는 「분당 약 n단어」 와 「시간 안에 읽는 데 필요한 속도」(가정과 함께)를 나란히 말한다. 빠르다 · 느리다고 평가하지 않는다.
//   · **결과는 1층 칸 상태 · 채울 칸 · 전망의 재료가 아니다.** 지도 계산 쪽은 이 모듈을 부르지 않는다.
//   · 계산 · 기준값은 트랙 A 의 것(`check-tools/compute` readingSpeedFact · READING_REQUIRED — 재료 판본에 묶임).

import { READING_REQUIRED, READING_REQUIRED_BY_BASIS, type ReadingSpeedFact } from '../../check-tools/compute'
import type { Basis } from './definition'
import { BASELINE } from './plan'
import { basisOfResult, CHECK_BASIS, CHECK_BASIS_NAME, type BasicsMethod, type CheckCompare, type CheckLine } from './vocab-check'

/** 저장하는 결과 — A 의 사실 + 글마다의 처리(쓴 글 · 진술을 다 맞히지 못한 글 · 화면을 벗어난 글) */
export interface SpeedPassageOutcome { ref: string; seconds: number | null; away: boolean; statementsRight: number; statements: number }
export interface SpeedResult { kind: 'speed'; basis?: Basis; fact: ReadingSpeedFact; passages: SpeedPassageOutcome[] }
/** 고1 기준에 맞춰 쓴 글 묶음의 이름 — 트랙 A 가 내면 고1 기준에서 그것을 먼저 쓴다(지금은 없다 · RESULT_FORMAT §7-3) */
export const isG1SpeedSet = (setId: string) => setId.startsWith('speed-set-g1-')
/** 그 기준에서 낼 글 묶음 — 고1 기준: 고1 묶음이 있으면 그것만, 없으면 공용 묶음 · 그 밖의 기준: 공용 묶음만 */
export function speedSetsFor(basis: Basis, setIds: readonly string[]): string[] {
  const g1 = setIds.filter(isG1SpeedSet), common = setIds.filter((s) => !isG1SpeedSet(s))
  return basis === 'g1' && g1.length > 0 ? g1 : common
}

/** 화면이 보낸 글 한 개의 응답 — 읽은 시간(초) · 진술마다 나왔다(true) / 나오지 않았다(false) · 읽는 동안 화면을 벗어났는가 */
export interface SpeedPassageInput { ref: string; seconds: number; statements: (boolean | null)[]; away: boolean }

/** 채점 결과(진술마다 한 줄 — ref = `<글>#<번호>`) + 화면 응답 → 글마다의 처리 */
export function speedOutcomes(inputs: readonly SpeedPassageInput[], lines: readonly CheckLine[]): SpeedPassageOutcome[] {
  return inputs.map((p) => {
    const mine = lines.filter((l) => l.ref.startsWith(`${p.ref}#`))
    return { ref: p.ref, seconds: p.away ? null : Math.round(p.seconds), away: p.away, statementsRight: mine.filter((l) => l.correct).length, statements: p.statements.length }
  })
}

const tens = (n: number) => Math.round(n / 10) * 10
export interface SpeedSays {
  /** 잰 속도 — 말할 수 없으면 null */
  speed: string | null
  /** 속도를 말할 수 없을 때의 말 */
  none: string | null
  /** 시간 안에 읽는 데 필요한 속도(가정과 함께) — 견주어 평가하지 않고 나란히 놓는다 */
  required: string
  /** 폭 · 재료의 한계 · 쓰지 않은 글 */
  notes: string[]
}
export function speedSays(r: SpeedResult, setId = ''): SpeedSays {
  const f = r.fact, basis = basisOfResult(r), q = READING_REQUIRED_BY_BASIS[CHECK_BASIS[basis]], minutes = READING_REQUIRED.readingMinutes
  const away = r.passages.filter((p) => p.away).length
  const missed = r.passages.filter((p) => !p.away && p.statementsRight < p.statements).length
  const notes: string[] = []
  if (f.wpm !== null) notes.push(f.range ? `글 ${f.passagesUsed}개로 잰 값이라 폭이 넓어요(글마다 분당 ${f.range.min}~${f.range.max}낱말).` : '글 하나로 잰 값이라 폭이 넓어요.')
  notes.push(`새로 쓴 글이라 실제 ${basis === 'kice3' ? '수능' : CHECK_BASIS_NAME[basis]} 지문과 꼭 같지 않아요. 글 속의 사람 · 이름 · 수치는 지어낸 예예요.`)
  // 고1 기준인데 고1 에 맞춰 쓴 글이 아직 없다 — 잰 것은 고1 시험 지문보다 조금 긴 글의 속도다(RESULT_FORMAT §7-3)
  if (basis === 'g1' && !isG1SpeedSet(setId)) notes.push('이 글은 고1 시험 지문보다 조금 길어요.')
  if (away > 0) notes.push(`읽는 동안 화면을 벗어난 글 ${away}개는 쓰지 않았어요.`)
  // 진술은 다 맞게 가렸는데도 계산에서 빠진 글 — 잰 시간이 계산에 쓰는 범위 밖이다(왜 그런지는 짐작해 말하지 않는다)
  const offPace = Math.max(0, r.passages.filter((p) => !p.away && p.statementsRight === p.statements).length - f.passagesUsed)
  if (offPace > 0) notes.push(`잰 시간이 계산에 쓰는 범위를 벗어난 글 ${offPace}개는 쓰지 않았어요.`)
  if (missed > 0) notes.push(`진술 4개를 다 맞게 가리지 못한 글 ${missed}개는 쓰지 않았어요 — 진술 4개를 모두 맞게 가린 글만 속도에 써요.`)
  return {
    speed: f.wpm !== null ? `${f.passagesUsed > 1 ? '이 글들을' : '이 글을'} 분당 약 ${f.wpm}낱말로 읽었어요.` : null,
    none: f.wpm === null ? '이번에는 속도를 말할 수 없어요 — 다시 해 볼 수 있어요.' : null,
    // 고1 · 고2 학력평가는 회차마다 지문 길이의 폭이 넓어 한 번 읽기도 범위로 말한다(RESULT_FORMAT §7-2)
    required: basis === 'kice3'
      ? `수능 독해 지문을 시간 안에 한 번 읽으려면 약 ${q.wpmReadOnce.median}낱말, 생각할 시간까지 두려면 약 ${tens(q.wpmRead60Think40.min)}~${tens(q.wpmRead60Think40.max)}낱말이 필요해요(독해 ${minutes}분 · 읽기 60% 라는 가정).`
      : `${CHECK_BASIS_NAME[basis]} 독해 지문을 시간 안에 한 번 읽으려면 약 ${tens(q.wpmReadOnce.min)}~${tens(q.wpmReadOnce.max)}낱말, 생각할 시간까지 두려면 약 ${tens(q.wpmRead60Think40.min)}~${tens(q.wpmRead60Think40.max)}낱말이 필요해요(독해 ${minutes}분 · 읽기 60% 라는 가정 · 회차마다 지문 길이가 달라 범위로 말해요).`,
    notes,
  }
}

/** 앞 결과와 나란히 — 두 번의 사실만. 두 벌의 글 수준이 꼭 같지 않아 작은 차이는 달라졌다고 말하지 않는다 */
export function speedCompare(prior: { result: SpeedResult; setId: string; materialRev: string }, now: { result: SpeedResult; setId: string; materialRev: string }): CheckCompare {
  if (prior.materialRev !== now.materialRev) return { comparable: false, note: '확인에 쓰는 문항 묶음이 바뀌어 앞 결과와 나란히 놓지 않아요.', rows: [] }
  if (basisOfResult(prior.result) !== basisOfResult(now.result)) return { comparable: false, note: `앞 결과는 ${CHECK_BASIS_NAME[basisOfResult(prior.result)]} 기준에서, 이번 결과는 ${CHECK_BASIS_NAME[basisOfResult(now.result)]} 기준에서 한 것이라 나란히 놓지 않아요.`, rows: [] }
  const wpm = (r: SpeedResult) => (r.fact.wpm !== null ? `분당 약 ${r.fact.wpm}낱말` : '말할 수 없음')
  const used = (r: SpeedResult) => `${r.fact.passagesUsed}개 / ${r.passages.length}개`
  return {
    comparable: true,
    note: prior.setId === now.setId
      ? '같은 글로 다시 잰 것이라, 내용을 기억해서 빨라진 것이 섞였을 수 있어요. 글 2개로 잰 값이라 작은 차이는 달라졌다고 말하기 어려워요.'
      : '다른 글로 다시 잰 것이에요. 두 벌의 글 수준이 꼭 같지 않고 글 2개로 잰 값이라, 작은 차이는 달라졌다고 말하기 어려워요.',
    rows: [
      { key: 'wpm', label: '읽은 속도', before: wpm(prior.result), after: wpm(now.result) },
      { key: 'used', label: '속도에 쓴 글', before: used(prior.result), after: used(now.result) },
    ],
  }
}

export const SPEED_METHODS: readonly BasicsMethod[] = [
  // METHOD_MAP `timed_reread` — 출처 미대조(R2 에서 대조하지 않음) → 「아직 검증되지 않은 방법」
  { id: 'timed_reread', label: '시간 재고 다시 읽기', how: '글 하나를 시간을 재고 읽고 → 내용 확인 질문에 답하고 → 같은 글을 다시 재어 읽어요', perDay: `하루 ${BASELINE.dailyBasicsMinutes}분`, evidence: 'unverified' },
]
