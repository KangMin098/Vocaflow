// scripts/csat/lib-stem-number.mjs
//
// 줄머리 `N.` 이 문항 머리인지 지문 속 숫자인지의 판정 하나 — 파일을 읽지 않는 순수 함수(발문 추출 lib-mock-parse · 지문 블록 lib-passage 가 함께 쓴다).

/**
 * 줄머리의 `N.` 이 문항 번호가 아니라 **지문 속 숫자**인가.
 * 지문이 `…by April` 에서 줄이 바뀌고 다음 줄이 `20. The rental fee is $50.` 로 시작하면 20번 문항으로 읽힌다
 * (2024년 3월 고2 학평 — 18번 지문의 뒷부분이 20번 자리에 실렸다).
 * 판정: 번호 뒤가 영어로 이어지고(한글 발문이 아님), 바로 앞줄이 문장 도중에 끝난 영어 줄이면 지문 속 숫자다.
 * 문항 머리의 앞줄은 빈 줄 · 선지(①~⑤) · 각주(*) · 한글 · 문장 끝(. ? ! ” ) ］ ])이다.
 */
export function isInPassageNumber(ls, i, rest) {
  if (!rest || /[가-힣]/.test(rest) || !/^[A-Za-z“"'‘(]/.test(rest.trim())) return false
  const prev = i > 0 ? ls[i - 1] : ''
  if (!prev.trim()) return false
  const t = prev.trim()
  if (/[가-힣]/.test(t) || /^[①②③④⑤*]/.test(t) || /^\s*[\[［]/.test(t)) return false
  if (!/[A-Za-z,;:]$/.test(t)) return false
  // 앞줄이 **선지의 이어지는 줄**일 수 있다(`⑤ The best means … make him` ↵ `your friend` ↵ `34. Just think…`).
  // 위로 몇 줄 안에 선지 기호로 시작하는 줄이 있으면 문항 머리다
  for (let k = i - 2; k >= 0 && k >= i - 4; k -= 1) {
    const u = ls[k].trim()
    if (!u) break
    if (/^[①②③④⑤]/.test(u)) return false
    if (/[.?!”"]$/.test(u)) break
  }
  return true
}
