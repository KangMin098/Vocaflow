// scripts/csat/lib-body-suspect.mjs
//
// 코퍼스 지문 의심 판정(build-corpus 의 `body_suspect` → `csat_items.body_ok`). 회귀 테스트를 위해
// build-corpus.mjs 에서 그대로 옮겼다(내용 변경은 R-SUMMARY 의 ④ 한 곳뿐).

/** 빈칸이 지문 안에 있어야 하는 유형 — 빈칸 위치가 곧 정답 근거다 */
export const BLANK_TYPES = new Set(['R-BLANK', 'R-BLANK2', 'R-SUMMARY', 'X-BLANK', 'X-BLANK2'])

/**
 * **선지가 지문 안에 기호로 박히는 유형.** 여기서는 지문에 ①~⑤ 가 있는 것이 정상이다.
 * 실측(2026-09-02): R-INSERT 52/52 · R-GRAMMAR 30/30 · R-CHART 28/30 · R-IRRELEVANT 26/28.
 */
export const SYMBOL_CHOICE_TYPES = new Set([
  'R-INSERT', 'R-ORDER', 'R-IRRELEVANT', 'R-GRAMMAR', 'R-VOCAB', 'R-CHART', 'R-REFER',
  'X-ORDER', 'X-REFER', 'X-VOCAB',
])

/**
 * **지문을 믿어도 되는가.** 넷 중 하나라도 걸리면 드레인이 원문 블록을 함께 싣는다.
 *
 *   ① 한글이 남았다 — 발문 꼬리·각주·옆 단이 섞였다
 *   ② 홀로 선 마침표(` . `) — 옆 단 조각이 문장 사이로 들어왔다
 *      (실측 2023#34: `it is not that . I that the realities…`)
 *   ③ 한 글자짜리 낱말이 a·A·I 가 아니다 — 단 자르기가 낱말 가운데를 지났다
 *      (실측 M2306#31: `computer r artist`)
 *   ④ 빈칸 유형인데 빈칸 표시가 없다 — 빈칸이 빈 줄로 와서 위치가 사라졌다
 *      (실측 M2309#34: `may have to order to` — 빈칸과 `in` 이 함께 증발)
 *
 * ④가 가장 중요하다. 빈칸추론은 **빈칸 위치가 정답 근거**라, 위치를 모르면 분석이
 * 성립하지 않는데도 지문은 멀쩡해 보인다. 사람 눈에 안 띄는 실패라 기계가 잡아야 한다.
 */
/**
 * ② 의 예외(2026-11-15 S17) — **빈칸 뒤 마침표 · 요약문 자리 뒤 마침표는 홀로 선 마침표가 아니다.**
 *   `… only because ______ . The most …`(문장 끝 빈칸) · `… are (B) .`(학평 요약문의 자리 글자 — 빈칸 표시가 지워진 꼴)
 * 문제지 조판이 빈칸과 마침표 사이를 띄울 뿐 옆 단 조각이 끼어든 것이 아니다. 실측: 학평 발행 문항 275건의 `body_ok` 아님 가운데
 * 171건이 앞의 꼴 · 25건이 뒤의 꼴이었다(원문은 멀쩡). 줄임표(`. . .`)와 그 밖의 홀로 선 마침표는 그대로 의심한다.
 */
export function hasLoneDot(passage) {
  const eased = passage.replace(/(_{3,})\s+\.(?=\s|$)/g, '$1.').replace(/(\((?:A|B|C)\))\s+\.(?=\s|$)/g, '$1.')
  return /\s\.\s/.test(eased)
}

/**
 * ③ 의 예외(2026-11-16 S18) — **한 글자 낱말이 모두 잘린 낱말은 아니다.**
 *   · 대문자 한 글자 이름: `from A to B` · `vitamin C` · `Gen Z` · `the X chromosome` · `Bank X` · `T ball`
 *   · 숫자 뒤의 단위: `5 m × 5 m` · `the 100 m`
 * 계속 잡는 것: 소문자 한 글자(`ente r` · `r ed` · `w ho` · `a s` · `e mail` — 낱말이 쪼개졌거나 붙임표가 빠졌다) ·
 *   **문장 첫머리의 대문자 한 글자 + 소문자로 시작하는 조각**(`U nlike ineffective coaches` — 첫 글자가 떨어져 나간 꼴).
 * 소문자 글자 이름(`an s at both ends` · `the i for a y`)은 잘린 낱말과 가를 수 없어 그대로 의심한다.
 * 실측(S17): 학평 발행 문항의 ③ 29건 중 21건이 위 두 예외였다.
 */
export function hasBrokenLetter(passage) {
  const tokens = passage.split(/\s+/).filter(Boolean)
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i]
    if (!/^[A-Za-z]$/.test(t) || /^[aAI]$/.test(t)) continue
    const prev = tokens[i - 1] ?? ''
    const next = tokens[i + 1] ?? ''
    if (/^[A-Z]$/.test(t)) {
      // 문장 첫머리(지문 처음 · 문장 끝 부호 뒤)에서 소문자 조각이 이어지면 첫 글자가 떨어진 낱말이다
      const sentenceStart = i === 0 || /[.!?]["”’)]*$/.test(prev)
      if (sentenceStart && /^[a-z]/.test(next)) return true
      continue
    }
    if (/^\d+(?:[.,]\d+)?$/.test(prev)) continue // 숫자 뒤의 단위
    return true
  }
  return false
}

/**
 * ⑤ 의 예외(2026-11-16 S18) — **숫자로 끝난 문장 뒤의 새 문장은 다른 문항 번호가 아니다.**
 *   `… between June 1 and August 31. Winners will …` · `… the age of 35. Well, …` · `Step 1. Take a stamp tour map`
 * 계속 잡는 것: **다른 문항 번호가 끼어든 꼴** — 번호 앞이 지문의 처음이거나, 문장 끝 부호 · 선지 기호 · 또 다른 번호다
 *   (`… changes over time. 35. Because the environment …` · `37.        39. Instead of that`).
 * 실측(S17): 학평 발행 문항의 ⑤ 29건이 모두 앞의 꼴(문장 끝 숫자)이었다.
 */
export function hasForeignItemNumber(passage) {
  const re = /(^|\s)(\d{1,2})\.\s+[A-Z]/g
  for (let m = re.exec(passage); m; m = re.exec(passage)) {
    const before = passage.slice(0, m.index + m[1].length).trimEnd()
    const prev = before.split(/\s+/).pop() ?? ''
    if (!prev || /[.!?]["”’)]*$/.test(prev) || /[①②③④⑤]$/.test(prev)) return true
    re.lastIndex = m.index + m[0].length - 1
  }
  return false
}

/**
 * opts.legacyLoneDot / legacyLetter / legacyItemNumber = true 면 그 규칙을 예외 없이(고치기 전 규칙) 잰다 —
 * 규칙을 바꿔 달라지는 문항을 세는 데만 쓴다.
 */
export function suspectBody(passage, typeId, opts = {}) {
  if (!passage) return false
  if ((passage.match(/[가-힣]/g) ?? []).length >= 4) return true
  if (opts.legacyLoneDot ? /\s\.\s/.test(passage) : hasLoneDot(passage)) return true
  if (opts.legacyLetter ? /(?:^|\s)(?![aAI](?:$|\s))[A-Za-z](?=$|\s)/.test(passage) : hasBrokenLetter(passage)) return true
  //    요약문은 (A)·(B) 글자가 빈칸 자리다 — 학평 코퍼스는 `______` 를 지우므로(build-corpus 「빈칸 복원」)
  //    두 글자가 모두 남아 있으면 위치가 살아 있다(2026-10-24 실측: 학평 요약문 101건이 이 규칙에만 걸렸다).
  if (BLANK_TYPES.has(typeId) && !passage.includes('______') && !(typeId === 'R-SUMMARY' && /\(A\)/.test(passage) && /\(B\)/.test(passage))) return true
  // ⑤ 지문 안에 **다른 문항의 번호**가 박혀 있다 — 단이 안 갈린 페이지에서 두 문항이 한 줄에
  //    붙어 같은 블록을 쓰게 된 것이다(실측: M2306 의 `37.        39.` 한 줄 → 37·39 지문 동일).
  if (opts.legacyItemNumber ? /(?:^|\s)\d{1,2}\.\s+[A-Z]/.test(passage) : hasForeignItemNumber(passage)) return true
  // ⑥ **선지 기호가 지문에 있는데 그럴 유형이 아니다.**
  //    삽입·순서·어법·어휘·도표·무관은 ①~⑤ 가 본문에 박히는 것이 설계다. 그 밖의 유형에서
  //    기호가 지문에 있으면 선지 블록이 지문 꼬리에 뭉개진 것이다 — 이때 `choices` 는
  //    비어 있지 않아서 `body_ok` 가 true 로 남는다(실측 2016#31: 선지 5개가 지문 끝에 붙어
  //    있었는데 딱지가 안 붙어 원문 블록이 안 실렸다. 서브에이전트가 손으로 복원해야 했다).
  if (!SYMBOL_CHOICE_TYPES.has(typeId) && /[①②③④⑤]/.test(passage)) return true
  // ⑨ **지문이 기능어로 끝난다** — `…and` · `…of the` · `…trying to` · `…was so`.
  //    영어 문단은 기능어로 끝나지 않는다. 끝났다면 그 자리에서 잘린 것이다.
  //    「마침표가 없다」로 재면 144건이 걸리는데 대부분 쪽번호·각주·서명 줄이라 못 쓴다(오탐 88).
  //    기능어 목록으로 좁히면 **13건 · 오탐 0** 이다(2026-09-02 전수 확인). 좁은 자가 쓰인다.
  if (TRUNCATED_TAIL.test(passage.trim())) return true
  return false
}

/** 영어 문단이 여기서 끝날 리 없는 낱말들 — 끝났다면 잘린 것이다 */
export const TRUNCATED_TAIL =
  /\b(?:a|an|the|of|to|in|on|at|for|with|and|or|but|that|which|is|are|was|were|be|been|as|by|from|it|its|their|his|her|this|these|those|not|has|have|had|can|will|would|should|could|may|might|than|then|when|while|because|if|so|such|into|about|over|under|between|through)\s*$/i
