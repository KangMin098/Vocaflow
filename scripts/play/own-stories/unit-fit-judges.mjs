// scripts/play/own-stories/unit-fit-judges.mjs
// 열리는 책 선택표(decide-unit-fit.mts) — 「두 AI(Claude·Codex) 둘 다 pass 일 때만 넣음」 판단. 순수 함수(파일·DB·시계 없음).
//   · 둘 다 그 회차 판정에 이야기가 있고 verdict = pass · question_ok ≠ false · picture_match ≠ false
//   · 두 판정자의 모델 계열이 서로 다르고(비어 있지 않음) 행위자도 서로 다르다 — open-book-gate.aiAgreed 와 같은 규칙
//     (계열 = apps/web/src/lib/play-factory/model-family.ts modelFamily 그대로).
import { modelFamily } from '../../../apps/web/src/lib/play-factory/model-family.ts'

export { modelFamily }

/** 선택표에 넣는 두 판정자 차례 */
export const UNIT_FIT_JUDGES = /** @type {const} */ (['claude', 'codex'])

/**
 * 한 판정이 통과인가.
 * @param {{ verdict?: string, question_ok?: boolean, picture_match?: boolean } | undefined | null} v
 */
export function unitFitPass(v) {
  return !!v && v.verdict === 'pass' && v.question_ok !== false && v.picture_match !== false
}

/**
 * 이야기 하나의 판정자 — 둘 다 pass 이고 계열이 다르면 { ok: true, judges }, 아니면 { ok: false, reason }.
 * @param {string} storyId
 * @param {number} round
 * @param {Record<'claude' | 'codex', { model?: string, at: string, stories: { id: string, verdict?: string, question_ok?: boolean, picture_match?: boolean }[] }>} reviews 그 회차 두 판정 파일
 * @param {string} tag 행위자 꼬리(예 r8)
 * @returns {{ ok: true, judges: { who: 'claude' | 'codex', model: string, actor: string, at: string }[] } | { ok: false, reason: string }}
 */
export function unitFitJudges(storyId, round, reviews, tag) {
  const judges = []
  for (const who of UNIT_FIT_JUDGES) {
    const r = reviews[who]
    const v = r?.stories?.find((x) => x.id === storyId)
    if (!r || !unitFitPass(v)) return { ok: false, reason: `${storyId}: ${round}회차 두 AI 통과 아님` }
    judges.push({ who, model: r.model, actor: `${who}-${tag}-unitfit-r${round}`, at: r.at })
  }
  const families = new Set(judges.map((j) => modelFamily(j.model)).filter(Boolean))
  const actors = new Set(judges.map((j) => j.actor))
  if (families.size < 2 || actors.size < 2) return { ok: false, reason: `${storyId}: ${round}회차 두 AI 모델 계열이 같거나 모름(${judges.map((j) => j.model ?? '?').join(' · ')})` }
  return { ok: true, judges }
}
