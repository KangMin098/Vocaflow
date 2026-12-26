// scripts/kids/voice/queue/targets.mjs
// 만들 대상(조각) 목록 + 글 검사(무료, 호출 없음). 조각 = 소리 한 클립이 될 글 하나.
// 조각 모양: { id, out, group, kind, lane, priority, lang, text, voice, style, model, book_id?, set?, sentence?, order }
// 우선순위(설계 §2.4): 1 앱이 막힌 것(수·빠진 이끎 영어·또렷한 낭독) · 2 이야기 낭독 · 3 소리 확인 남은 것(시험) · 4 이야기 낱말 · 5 발행 그림책 전체
import fs from 'node:fs'
import path from 'node:path'

import { NARRATORS, synthesisInput } from '../../../../apps/web/src/lib/play-content/narration.ts'
import { NUMBER_WORDS, CONTENT_STYLES } from '../voice-rules.mjs'
import { ROOT } from './config.mjs'

/** 대기열에 들어가면 막히는 종류(§5 독립 검토 6). */
export const BLOCKED_KINDS = new Set(['letter_phoneme', 'phoneme', 'chant', 'song'])
const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/

/** 낱소리 가능성 시험(26차-3 사용자 지시) — 시험 길 · checks/ 출력에서만. 아이 화면 소리(/kids/media)·생산·고침 길은 막는다. */
export const PROBE_KIND = 'phoneme_probe'
export const PROBE_OUT_PREFIX = 'scripts/kids/voice/checks/'

/** 막힘 사유(없으면 null) — 한국어 음성·글자 낱소리·챈트. */
export function blockedReason(seg) {
  if (seg.lang && seg.lang !== 'en') return 'korean_voice_blocked'
  if (HANGUL.test(String(seg.text ?? ''))) return 'korean_voice_blocked'
  if (seg.kind === PROBE_KIND) {
    if (seg.lane !== 'test') return 'phoneme_probe_test_lane_only'
    const out = String(seg.out ?? '')
    if (!out.startsWith(PROBE_OUT_PREFIX) || out.includes('..')) return 'phoneme_probe_checks_out_only'
  }
  if (BLOCKED_KINDS.has(seg.kind)) return seg.kind === 'chant' || seg.kind === 'song' ? 'chant_blocked' : 'letter_phoneme_blocked'
  return null
}

/** 글 검사(무료): 빈 글·길이·표시 문법(합성 글 안에 표시가 섞이면 소리로 읽힌다)·이렇게 읽기 표·막힌 종류. 빈 배열 = 통과. */
export function textCheck(seg, { sayAs = [] } = {}) {
  const out = []
  const blocked = blockedReason(seg)
  if (blocked) out.push(blocked)
  const text = String(seg.text ?? '').trim()
  if (!text) out.push('empty')
  if (text.length > 400) out.push('too_long')
  if (/[<>[\]{}]/.test(text)) out.push('markup_in_text')
  if (!/[a-z0-9]/i.test(text)) out.push('no_letters')
  if (!seg.voice) out.push('no_voice')
  for (const s of sayAs) if (s?.word && new RegExp(`\\b${s.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)) out.push(`say_as_unapplied:${s.word}`)
  return out
}


/** 두 벌 낭독 조각 — 되풀이 구절은 첫 문장 클립을 다시 쓰므로 만들지 않는다. perSegmentStyle=false 면 이야기 낭독은 책 한 줄 연출만. */
export function narrationTargets(directions, { model, perSegmentStyle = true } = {}) {
  const segs = []
  for (const d of directions) {
    d.sentences.forEach((s, i) => {
      if (s.refrain_of) return
      for (const set of ['clear', 'story']) {
        const input = synthesisInput(d, s, set)
        const style = set === 'story' && !perSegmentStyle ? d.line : input.style
        segs.push({
          id: input.clipId, out: `/kids/media/narr/${d.book_id}/${s.id}-${set}.wav`, group: 'narration', kind: set === 'clear' ? 'narration_clear' : 'narration_story',
          lane: 'production', priority: set === 'clear' ? 1 : 2, lang: 'en', text: input.text, voice: input.voice, style, model,
          book_id: d.book_id, title: d.title, set, sentence: s.id, order: i, narrator: set === 'clear' ? NARRATORS.warm : NARRATORS[d.narrator],
          say_as: d.say_as ?? [],
        })
      }
    })
  }
  return segs
}

/** 수 이어 세기 클립 one~twenty(소리 확인 5 결정: 낱개를 잇지 않고 한 클립으로 센다). count/1-N, N=1..20. */
export function numberTargets(cast, { model } = {}) {
  const role = cast.roles.model
  return NUMBER_WORDS.map((_, i) => {
    const to = i + 1
    const text = NUMBER_WORDS.slice(0, to).map((w, j) => (j === 0 ? w[0].toUpperCase() + w.slice(1) : w)).join(', ') + '.'
    return { id: `count/1-${to}`, out: `/kids/media/${cast.revision}/count/1-${to}.wav`, group: 'number', kind: 'number_count', lane: 'production', priority: 1, lang: 'en', text, voice: role.voice, style: CONTENT_STYLES.number_count, model, order: i }
  })
}

/** 빠진 이끎 영어 클립 — 대사 목록(book-guide-lines.json)의 영어 줄 중 색인(guide 맵)에 없거나 파일이 없는 것. 핍 한국어는 넣지 않는다. */
export function guideTargets(cast, { model, lines, index, exists = (p) => fs.existsSync(path.join(ROOT, 'apps/web/public', p)) } = {}) {
  const role = cast.roles.model
  const guide = index?.guide ?? {}
  return (lines?.clips ?? [])
    .filter((c) => c.lang === 'en' && c.role === 'model')
    .filter((c) => { const url = guide[`guide/${c.id}`]; return !url || !exists(url) })
    .map((c, i) => ({ id: `guide/${c.id}`, out: `/kids/media/${cast.revision}/guide/${c.id}.wav`, group: 'guide', kind: 'guide_line', lane: 'production', priority: 1, lang: 'en', text: c.text, voice: role.voice, style: role.style, model, order: i }))
}

/**
 * 소리 확인 여덟 가지의 남은 것(시험 몫) — 확인 7(예/아니오 질문 끝 올림)은 12-15 책에 예/아니오 질문이 없어 판정 불가였다.
 * 시범 12권의 예/아니오 질문 문장을 최대 n개 이야기 말투로 만든다.
 */
export function checkTargets(directions, { model, n = 6 } = {}) {
  const out = []
  for (const d of directions) for (const s of d.sentences) {
    if (out.length >= n || s.kind !== 'yesno' || s.refrain_of) continue
    out.push({ id: `check7/${d.book_id}/${s.id}`, out: `scripts/kids/voice/checks/queue/check7-${d.book_id.slice(0, 8)}-${s.id}.wav`, group: 'check', kind: 'check7_yesno', lane: 'test', priority: 3, lang: 'en', text: s.say_text, voice: NARRATORS[d.narrator], style: `${d.line} ${CONTENT_STYLES.question_yesno}`, model, order: out.length })
  }
  return out
}
