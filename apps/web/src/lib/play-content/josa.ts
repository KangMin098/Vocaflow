// apps/web/src/lib/play-content/josa.ts
// 받침에 맞춘 조사 — 「드래곤을(를)」처럼 괄호 조사를 아이 화면에 남기지 않는다. 한글이 아닌 끝 글자는 받침 없음으로 본다.

function finalOf(word: string): number {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  return code >= 0 && code <= 11171 ? code % 28 : 0
}

/** 받침이 있으면 withFinal(을·이·은·과), 없으면 withoutFinal(를·가·는·와) */
export function josa(word: string, withFinal: string, withoutFinal: string): string {
  return finalOf(word) ? withFinal : withoutFinal
}

/** 낱말 + 을/를 · 이/가 · 은/는 */
export const eul = (word: string) => word + josa(word, '을', '를')
export const iga = (word: string) => word + josa(word, '이', '가')
export const eun = (word: string) => word + josa(word, '은', '는')
/** 낱말 + 으로/로 — 받침 없음이나 ㄹ 받침(종성 8)은 「로」 */
export const euro = (word: string) => { const final = finalOf(word); return word + (final && final !== 8 ? '으로' : '로') }
