// scripts/source-order/_paper-filter.mjs
//
// 논문 읽기 주문(P2 골라 읽기 · 지시판 20:16 ②)의 발췌 후보 거름 규칙 — 순수 함수(DB · 파일 없음).
// 절 나누기는 census 도구의 sections()(도입 intro · 논의 discussion 만 남김)를 그대로 받아 쓰고, 그 위에 문단 거름을 더한다.
// 인용 꼴은 scripts/csat/lib-plos.mjs CITE_ANY 와 같은 꼴을 쓴다(호출하는 쪽이 넘김 — 두 벌 정의를 만들지 않음).
//
// 문단 거름(차례대로 · 처음 걸린 까닭 하나만 센다):
//   cut_heading   방법 · 윤리 · 자료 가용성 · 이해충돌 · 재원 · 한계 등의 절 제목(짧은 문단) — 그 뒤 문단은 그 글 끝까지 버린다
//                 (sections() 가 모르는 제목이 논의 절 뒤에 붙어 오는 경우를 막는다).
//   deixis_start  This · These · Such · It · Those · They 로 시작 — 앞 문단 없이는 서지 않는다.
//   cite_heavy    인용 괄호 MAX_CITES 개 이상 — 문헌 요약 문단.
//   (그 밖은 인용 괄호를 지우고 낱말 수를 다시 센다)
// 길이 창: 순서 자리 WINDOW 150~182 낱말 — 한 문단, 또는 같은 절에서 이어지는 두 문단(둘째는 지시어 시작이어도 됨 · 앞 문단이 있으므로).

export const PAPER_FILTER_REV = 'paper-filter-1'
export const WINDOW = Object.freeze({ min: 150, max: 182 })
export const MAX_CITES = 4
export const CUT_HEADING = /^(?:\d+(?:\.\d+)*[.)]?\s*)?(materials? and methods?|methods?|methodology|ethics(?: statement)?|ethical (?:approval|considerations?|statement)|data availability(?: statement)?|availability of data|competing interests?|conflicts? of interests?|declaration of interests?|funding|acknowledg(?:e)?ments?|author contributions|limitations|supporting information|references)\b/i
export const DEIXIS_START = /^\s*["“(]?(This|These|Such|It|Those|They)\b/

const countWords = (s) => (String(s).match(/\b[A-Za-z]+(?:['’-][A-Za-z]+)*\b/g) ?? []).length

/** 문단 하나 거르기 → { keep, why, text(인용 지운 글), words } . cite 는 인용 정규식(전역 g). */
export function screenParagraph(text, cite) {
  const t = String(text ?? '').trim()
  if (CUT_HEADING.test(t) && countWords(t) <= 12) return { keep: false, why: 'cut_heading', cut: true }
  if (DEIXIS_START.test(t)) return { keep: false, why: 'deixis_start', deixis: true }
  const cites = t.match(new RegExp(cite.source, cite.flags.includes('g') ? cite.flags : cite.flags + 'g')) ?? []
  if (cites.length >= MAX_CITES) return { keep: false, why: 'cite_heavy' }
  const stripped = t.replace(new RegExp(cite.source, 'g'), '').replace(/\s+([,.;:])/g, '$1').replace(/\s{2,}/g, ' ').trim()
  return { keep: true, why: null, text: stripped, words: countWords(stripped), cites: cites.length }
}

/**
 * 한 글의 발췌 후보. paragraphs = sections(content).paragraphs([{ n, text }] · 도입 · 논의만).
 * 돌려줌: { candidates: [{ from, to, words }](문단 번호만 · 글은 돌려주지 않음), drops: { 까닭: 수 } }
 */
export function paperCandidates(paragraphs, cite) {
  const drops = {}
  const no = (k) => void (drops[k] = (drops[k] ?? 0) + 1)
  const screened = []
  for (const p of paragraphs) {
    const s = screenParagraph(p.text, cite)
    if (s.cut) { no('cut_heading'); break }
    screened.push({ n: p.n, ...s })
  }
  const candidates = []
  for (let i = 0; i < screened.length; i++) {
    const a = screened[i]
    if (!a.keep) { no(a.why); continue }
    if (a.words >= WINDOW.min && a.words <= WINDOW.max) { candidates.push({ from: a.n, to: a.n, words: a.words }); continue }
    const b = screened[i + 1]
    // 둘째 문단: 지시어 시작은 앞 문단이 있으니 받는다(인용 지운 낱말 수로) · 인용 많은 문단 · 잘린 절은 안 받음.
    if (a.words < WINDOW.min && b && b.n === a.n + 1 && (b.keep || b.why === 'deixis_start')) {
      const bw = b.keep ? b.words : countWords(paragraphs.find((p) => p.n === b.n)?.text ?? '')
      const w = a.words + bw
      if (w >= WINDOW.min && w <= WINDOW.max) { candidates.push({ from: a.n, to: b.n, words: w }); continue }
    }
    no(a.words < WINDOW.min ? 'too_short' : 'too_long')
  }
  return { candidates, drops }
}

/** 원천별 요약 + 주문 묶음(후보 있는 글 id 차례 첫 count 편). */
export function summarize(results, { count = 100 } = {}) {
  const bySource = {}
  for (const r of results) {
    const s = (bySource[r.source] ??= { scanned: 0, no_sections: 0, with_candidates: 0, candidates: 0, drops: {} })
    s.scanned++
    if (!r.sectionsFound) s.no_sections++
    if (r.candidates.length) { s.with_candidates++; s.candidates += r.candidates.length }
    for (const [k, v] of Object.entries(r.drops)) s.drops[k] = (s.drops[k] ?? 0) + v
  }
  const picked = results.filter((r) => r.candidates.length).sort((a, b) => String(a.id).localeCompare(String(b.id))).slice(0, count)
  return { bySource, picked: picked.map((r) => ({ id: r.id, source: r.source, source_id: r.source_id, candidates: r.candidates.map((c) => [c.from, c.to, c.words]) })) }
}
