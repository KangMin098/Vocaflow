// apps/web/src/lib/library/catalog/language.ts
// 카탈로그 행의 원문 언어 추정 — 소스가 언어를 주지 않을 때(Faded Page 등 전부 'en' 기본값) 제목·소개·출판사로 판별한다.
// 기능어(관사·전치사·접속사) 빈도 비교. 확신이 없으면 null(기존 값 유지). 외부 호출 없음.

const STOP: Record<string, readonly string[]> = {
  en: ['the', 'and', 'of', 'to', 'in', 'is', 'was', 'with', 'his', 'her', 'for', 'that', 'a', 'an', 'on', 'by', 'from', 'this', 'are', 'who'],
  fr: ['le', 'la', 'les', 'des', 'du', 'et', 'est', 'une', 'un', 'dans', 'pour', 'sur', 'avec', 'qui', 'que', 'au', 'aux', 'sa', 'son', 'ses', 'par', 'ce', 'cette', 'ne', 'pas', 'il', 'elle'],
  de: ['der', 'die', 'das', 'und', 'ist', 'ein', 'eine', 'mit', 'von', 'den', 'dem', 'zu', 'im', 'auf', 'nicht', 'sich', 'des', 'für', 'als', 'auch', 'wie', 'er', 'sie'],
  es: ['el', 'los', 'las', 'del', 'y', 'es', 'una', 'con', 'por', 'para', 'se', 'su', 'como', 'pero', 'más'],
  it: ['il', 'gli', 'della', 'di', 'che', 'è', 'per', 'con', 'una', 'nel', 'sono', 'dei'],
  nl: ['het', 'een', 'van', 'niet', 'zijn', 'voor', 'met', 'op', 'dat'],
}

/** 출판사 이름 꼬리로 확실한 경우 — 「Verlag」(독) · 「Éditions/Librairie/Imprimerie」(불) */
const PUBLISHER_HINT: Array<[RegExp, string]> = [
  [/\bverlag\b/i, 'de'],
  [/\b(éditions?|librairie|imprimerie|calmann|gallimard|flammarion|hachette)\b/i, 'fr'],
]

export interface LanguageGuess {
  language: string
  confidence: 'high' | 'medium'
  evidence: string
}

/**
 * 제목+소개(+출판사)로 언어 추정. 영어 판정은 기능어 우세로만, 비영어는 영어보다 확실히 많을 때만.
 * 소개에 원어+영어 번역이 함께 있으면(독일어 원문 뒤 영어 요약 등) 제목 쪽 언어를 우선한다.
 */
export function guessLanguage(input: { title?: string | null; description?: string | null; publisher?: string | null }): LanguageGuess | null {
  const count = (text: string) => {
    const words = text.toLowerCase().match(/[a-zà-ÿß]+/g) ?? []
    const out: Record<string, number> = {}
    for (const [lang, list] of Object.entries(STOP)) out[lang] = words.filter((w) => list.includes(w)).length
    return { out, n: words.length }
  }
  const title = input.title ?? ''
  const desc = input.description ?? ''
  // 발견용 영어 피드에도 Telugu 항목이 섞여 있었다. 영어 제목의 인용 단어 하나는 잡지 않는다.
  const teTitle = title.match(/[\u0C00-\u0C7F]/g)?.length ?? 0
  const teDesc = desc.match(/[\u0C00-\u0C7F]/g)?.length ?? 0
  const letters = `${title} ${desc}`.match(/\p{L}/gu)?.length ?? 0
  if (teTitle >= 8 && teDesc >= 8 && teTitle + teDesc > letters * 0.6) {
    return { language: 'te', confidence: 'high', evidence: '제목·소개가 Telugu 문자 우세(각 8자 이상·전체 60% 초과)' }
  }
  const t = count(title)
  const d = count(desc)
  const total: Record<string, number> = {}
  for (const k of Object.keys(STOP)) total[k] = (t.out[k] ?? 0) * 2 + (d.out[k] ?? 0)
  const ranked = Object.entries(total).sort((a, b) => b[1] - a[1])
  const [topLang, topN] = ranked[0]!
  const en = total.en ?? 0

  const pub = input.publisher ?? ''
  const hint = PUBLISHER_HINT.find(([re]) => re.test(pub))?.[1] ?? null
  // 독일어 특유 글자(ß·ä·ö·ü)·불어 특유 글자(é·è·ç·à)가 제목에 있으면 가산
  const titleDe = /[ßäöü]/i.test(title)
  const titleFr = /[éèêçàùœ]/i.test(title)

  // 확신이 약한 비영어(기능어 6 미만)는 판정하지 않는다 — 영어 본문에 외국어 제목을 단 글(SCP-4028 등)이 걸린다
  if (topLang !== 'en' && topN >= 6 && topN >= en * 2) {
    return { language: topLang, confidence: 'high', evidence: `기능어 ${topLang} ${topN} · en ${en}` }
  }
  // 제목이 외국어 기능어만 갖고 소개 앞부분도 같은 언어면 — 소개 뒤에 영어 번역이 붙은 경우(Musil 등)
  const titleLang = Object.entries(t.out).find(([k, v]) => k !== 'en' && v > 0 && (t.out.en ?? 0) === 0)?.[0]
  if (titleLang) {
    const head = count(desc.slice(0, Math.max(120, Math.floor(desc.length / 2))))
    if ((head.out[titleLang] ?? 0) >= 5 && (head.out[titleLang] ?? 0) > (head.out.en ?? 0) * 2) {
      return { language: titleLang, confidence: 'high', evidence: `제목·소개 앞 ${titleLang} ${head.out[titleLang]} · en ${head.out.en ?? 0}` }
    }
  }
  if (hint && en < 3 && ((hint === 'de' && (titleDe || (total.de ?? 0) > 0)) || (hint === 'fr' && (titleFr || (total.fr ?? 0) > 0)))) {
    return { language: hint, confidence: 'medium', evidence: `출판사 ${pub} · 제목/기능어 ${hint}` }
  }
  if (en >= 3 && en >= topN) return { language: 'en', confidence: en >= 6 ? 'high' : 'medium', evidence: `기능어 en ${en}` }
  return null
}

/** 영어 원문이 아닌 행 — 주문 후보에서 뺄 사유(rights-apply 가 hold 로 내린다). 'en'·null 이면 null. */
export function nonEnglishHoldReason(language: string | null | undefined): string | null {
  // LibriVox 등은 'English'·'en-US' 처럼 이름·지역 꼬리로 준다
  const l = language?.trim().toLowerCase() ?? ''
  if (!l || l === 'en' || l === 'english' || l.startsWith('en-') || l.startsWith('en_')) return null
  return `영어 원문 아님(language=${language}) — 영어 학습 서가 후보 제외`
}
