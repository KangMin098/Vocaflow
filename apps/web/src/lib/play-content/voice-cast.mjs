// apps/web/src/lib/play-content/voice-cast.mjs
// 목소리 배역(2026-12-28 19:53 사용자 방향 · PLAY_RUN_ORDER §9) — 소리 지도 줄과 덮어쓰기 색인이 받는 role 칸과
// 「책 한 권 = 낭독자 하나」 검사. 순수 함수(파일·네트워크 없음) — scripts/play/sound/r37/build-override.mjs 와 시험이 같이 쓴다.
// role 값: 'teacher'(배우는 목소리 — 낱말·안내·물음, 하나로 고정) · 'tier1' · 'tier2' · 'tier3'(섬 단계 무리 낭독자) · 'open-sea-<N>'(열린 바다 낭독자 N).
// role 이 없는 줄(지금의 cedar 지도)은 검사 밖 — 배역 지도가 오기 전까지 앱 동작은 바뀌지 않는다.

export const CAST_ROLES = ['teacher', 'tier1', 'tier2', 'tier3']
const OPEN_SEA = /^open-sea-([1-9]\d*)$/

/** role 값이 배역 목록에 있는가(teacher · tier1~3 · open-sea-N). */
export function isCastRole(role) {
  return typeof role === 'string' && (CAST_ROLES.includes(role) || OPEN_SEA.test(role))
}

/** 이야기 줄인가 — 섬 인사(cast/hello-*) · 말벗 한마디(friend/*) · 등대지기 대사(keeper/*). 섬 이야기꾼(낭독자 배역)이 말하는 자리라 lesson_narrator 검사 밖이다(63차). */
export function isStoryLineKey(key) {
  return typeof key === 'string' && /^(cast\/hello-[^/]+|friend\/[^/]+\/\d+|keeper\/[^/]+\/.+)$/.test(key)
}

/** 낭독자 배역인가(teacher 가 아닌 것). */
export function isNarratorRole(role) {
  return isCastRole(role) && role !== 'teacher'
}

/** 지도 줄 키가 책 낭독이면 책 id — `narr/<책>/<문장>-clear` 또는 `narr/own-r34/<책>/<문장>-clear`. 아니면 null. */
export function narrBookOf(key) {
  const own = /^narr\/own-r34\/([^/]+)\/p\d{2}s\d+-clear$/.exec(key)
  if (own) return `own-r34/${own[1]}`
  const m = /^narr\/([^/]+)\/p\d{2}s\d+-clear$/.exec(key)
  return m ? m[1] : null
}

/**
 * 배역 검사. entries = 지도 줄({ key, role?, source?: { voice? } }).
 * 문제 목록을 돌려준다(빈 배열 = 통과):
 * - role_unknown:<key>:<role> — 배역 목록에 없는 role
 * - narr_teacher:<key> — 책 낭독 줄이 teacher
 * - lesson_narrator:<key>:<role> — 책 밖 줄(낱말·안내·물음)이 낭독자 배역
 * - book_roles:<책>:<role,...> — 한 책에 낭독 배역이 둘 이상
 * - book_voices:<책>:<voice,...> — 한 책에 목소리(source.voice)가 둘 이상
 * - book_role_partial:<책> — 한 책에서 role 이 있는 줄과 없는 줄이 섞임
 */
export function castProblems(entries) {
  const problems = []
  const books = new Map()
  for (const e of entries) {
    const role = e.role
    const book = narrBookOf(e.key)
    if (role !== undefined && role !== null && !isCastRole(role)) problems.push(`role_unknown:${e.key}:${role}`)
    if (book) {
      const b = books.get(book) ?? { roles: new Set(), voices: new Set(), withRole: 0, without: 0 }
      if (role == null) b.without++
      else { b.withRole++; b.roles.add(role); if (role === 'teacher') problems.push(`narr_teacher:${e.key}`) }
      if (e.source?.voice) b.voices.add(e.source.voice)
      books.set(book, b)
    } else if (isNarratorRole(role) && !isStoryLineKey(e.key)) problems.push(`lesson_narrator:${e.key}:${role}`)
  }
  for (const [book, b] of books) {
    if (b.withRole && b.without) problems.push(`book_role_partial:${book}`)
    if (b.roles.size > 1) problems.push(`book_roles:${book}:${[...b.roles].sort().join(',')}`)
    if (b.voices.size > 1) problems.push(`book_voices:${book}:${[...b.voices].sort().join(',')}`)
  }
  return problems
}

/** 책 → 낭독 배역(role 이 있는 책만) — 덮어쓰기 색인의 narr_role 칸. */
export function bookRoles(entries) {
  const out = {}
  for (const e of entries) {
    const book = narrBookOf(e.key)
    if (book && isNarratorRole(e.role)) out[book] ??= e.role
  }
  return out
}

/** 「책 한 권 = 낭독자 하나」 강제 검사(60차) — 문제가 하나라도 있으면 멈춘다. build-override 가 지도마다 부른다. */
export function assertCast(label, entries) {
  const p = castProblems(entries)
  if (p.length) throw new Error(`${label} 배역 검사: ${p.slice(0, 5).join(' · ')}${p.length > 5 ? ` 외 ${p.length - 5}` : ''}`)
}

/** 지도 줄을 주소로 가른다: inside = base + clip + .wav 인 줄 · outside = 그 밖(다른 Storage 경로 · 주소 없음). */
export function splitByBase(entries, base) {
  const inside = [], outside = []
  for (const e of entries) (e.url && e.url === `${base}${e.clip}.wav` ? inside : outside).push(e)
  return { inside, outside }
}
