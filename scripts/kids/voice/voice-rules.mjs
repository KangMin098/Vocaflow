// scripts/kids/voice/voice-rules.mjs
// §17 여덟 가지 확인의 결정(2026-12-16)을 소리 도구에 적용하는 순수 규칙. 출발값은 cast.json(content_styles · check_rules) 한 곳.
// - 질문: wh-질문은 끝 상승을 요구하지 않는다. 예/아니오 질문만 상승 요구·판정.
// - 또렷한 낭독 속도(낱말당 초) 판정에서 한 낱말 클립은 뺀다(앞뒤 여백이 길이를 지배).
// - 수: 낱개 클립을 이어 붙여 세지 않는다 — 「One, two, three…」 한 클립(countingLine).
// - 같은 낭독자 일관성: 낭독자 음높이 편차 ≤ 말투 없음 대조 편차 + 0.5반음.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const CAST = JSON.parse(fs.readFileSync(path.join(HERE, 'cast.json'), 'utf8'))
export const CONTENT_STYLES = CAST.content_styles
export const CHECK_RULES = CAST.check_rules

const WH = /^(what|where|when|why|who|whom|whose|which|how)\b/i

/** 문장 종류: 'wh' | 'yesno' | 'exclaim' | 'statement'. 쉼표 앞 부름말(「Bird, where…」)은 건너뛰지 않는다 — 첫 낱말 기준. */
export function questionKind(text) {
  const t = String(text).trim()
  if (t.endsWith('?')) return WH.test(t.replace(/^["'“‘(]+/, '')) ? 'wh' : 'yesno'
  if (t.endsWith('!')) return 'exclaim'
  return 'statement'
}

/** 질문 말투 — wh 는 상승 요구 없음, 예/아니오만 상승. 질문이 아니면 null. */
export function questionStyle(text) {
  const k = questionKind(text)
  return k === 'wh' ? CONTENT_STYLES.question_wh : k === 'yesno' ? CONTENT_STYLES.question_yesno : null
}

/** 상승 판정 대상 질문인가(cast.json check_rules.question_rise_applies_to). */
export const riseApplies = text => questionKind(text) === CHECK_RULES.question_rise_applies_to

export const wordCount = text => String(text).replace(/<[^>]+>/g, ' ').split(/\s+/).filter(w => /[a-z0-9]/i.test(w)).length
export const isSingleWord = text => wordCount(text) <= 1
/**
 * 말한 낱말 수(속도 잣대 · 2026-12-23 8차 ②): 셈 기호 + = 는 「plus」「equals」로 소리 나므로 한 낱말로 센다 —
 * 「1 + 2 = 3 snails」는 글 낱말 4개지만 말은 6낱말이다. 붙여 쓴 기호(「1+1=2」)도 같다. 그 밖은 wordCount 와 같다.
 */
export const spokenWordCount = text => {
  const t = String(text).replace(/<[^>]+>/g, ' ')
  return wordCount(t.replace(/[+=]/g, ' ')) + (t.match(/[+=]/g)?.length ?? 0)
}

/** 속도 판정에 넣는가 — 한 낱말 클립은 뺀다. */
/**
 * 낱말 목록(29차 · 2026-12-27): 문장마다 한 낱말뿐인 글(「afraid. way.」 섬 3 짝 문장)은 마침표 쉼이 낱말 사이에 들어가
 * 낱말당 시간이 길게 재진다 — 한 낱말 클립과 같은 까닭으로 빠르기 판정에서 뺀다(배치 시범 짝 22/22 가 pace 로만 걸림 · 받아 적기 21/22 일치).
 */
export const isWordList = text => { const parts = String(text ?? '').split(/[.!?]+/).map((x) => x.trim()).filter(Boolean); return parts.length > 1 && parts.every((p) => isSingleWord(p)) }
export const speedApplies = text => !(CHECK_RULES.speed_excludes_single_word && (isSingleWord(text) || isWordList(text)))

const NUMS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
export const NUMBER_WORDS = NUMS

/** 이어 세기 한 클립의 글 — countingLine(5) = 'One, two, three, four, five.' (from 부터 to 까지) */
export function countingLine(to, from = 1) {
  if (!(Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to <= 20 && to > from)) throw new Error('countingLine: 1~20, 둘 이상')
  const w = NUMS.slice(from - 1, to)
  return w.map((x, i) => (i === 0 ? x[0].toUpperCase() + x.slice(1) : x)).join(', ') + '.'
}

/** 이어 세기 클립 계획(id·글·말투). 눌러 세기는 이 한 클립의 구간을 박자에 맞춰 쓴다. */
export const countClip = (to, from = 1) => ({ id: `count/${from}-${to}`, kind: 'number_count', text: countingLine(to, from), style: CONTENT_STYLES.number_count })

/** 재생 목록에 수 낱개 클립을 둘 이상 이어 세는 것이 있으면 오류 문자열(없으면 null). seq = 클립 id 또는 글 배열. */
export function numberConcatError(seq) {
  const isNum = s => NUMS.includes(String(s).replace(/^word\//, '').replace(/[.!?,]/g, '').trim().toLowerCase())
  for (let i = 1; i < seq.length; i++) if (isNum(seq[i - 1]) && isNum(seq[i])) return `수 낱개 클립을 이어 세지 않는다(${seq[i - 1]} → ${seq[i]}) — countClip 한 클립을 쓴다`
  return null
}

/** 같은 낭독자 판정: 낭독자 음높이 편차 ≤ 대조 편차 + margin, 크기 편차 ≤ 기준. */
export function narratorConsistent({ pitchStd, plainPitchStd, loudnessStd }) {
  const margin = CHECK_RULES.narrator_pitch_margin_semitones
  return Number.isFinite(pitchStd) && Number.isFinite(plainPitchStd) && pitchStd <= plainPitchStd + margin && loudnessStd <= CHECK_RULES.narrator_loudness_std_db
}
