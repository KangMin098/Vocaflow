// apps/web/src/lib/library/sourcing/author-name.ts
// 저자 이름 정규화 — 사망연도 조회(scripts/lcp/death-year/resolve.mjs)가 쓰는 이름 변형 후보. 순수 함수.
//
// 소스마다 이름 표기가 달라 같은 사람을 못 찾던 문제(⑨-2, Faded Page 사망연도 미상 362행):
//   - 괄호 본명: 「L. M. (Lucy Maud) Montgomery」「(Richard Horatio) Edgar Wallace」
//   - 경칭: 「Sir」「Baroness」「Lord」「Dr.」, 꼬리 「, Sir」
//   - 성·이름 순서: 「Montgomery, L. M. (Lucy Maud)」(Faded Page 정렬명)
//   - 이니셜 붙여 쓰기: 「L.M. Montgomery」 ↔ 「L. M. Montgomery」
//   - 가운데 이름: 「Aldous Leonard Huxley」 → 「Aldous Huxley」
// 공동·출판사 필명(Carolyn Keene · Laura Lee Hope · Franklin W. Dixon …)은 한 사람의 사망연도가 없다 → isHousePseudonym.

const HONORIFIC =
  /^(sir|dame|lady|lord|baroness|baron|count|countess|dr|mrs|mr|miss|ms|rev|reverend|capt|captain|major general|major|colonel|col|general|prof|professor|hon)\.?\s+/i
const TRAILING_HONORIFIC = /,\s*(sir|dame|lord|bart|bt|kt|ph\.?\s*d|m\.?\s*d)\.?\s*$/i

/** 공동 필명·출판사 필명·불명 — 사망연도를 찾지 않고 hold 로 둔다 */
const HOUSE_PSEUDONYMS = new Set([
  'carolyn keene',
  'laura lee hope',
  'franklin w dixon',
  'victor appleton',
  'victor appleton ii',
  'roy rockwood',
  'arthur m winfield',
  'clarence young',
  'alice b emerson',
  'margaret penrose',
  'stratemeyer syndicate',
  'ellery queen',
  'anonymous',
  'anon',
  'unknown',
  'various',
])

function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function isHousePseudonym(name: string | null | undefined): boolean {
  const f = fold(name ?? '')
  return !f || HOUSE_PSEUDONYMS.has(f)
}

function tidy(s: string): string {
  return s
    .replace(/\b([A-Z])\.(?=[A-Z]\.)/g, '$1. ') // L.M. → L. M.
    .replace(/\s+/g, ' ')
    .trim()
}

function stripHonorifics(s: string): string {
  let out = s.trim().replace(TRAILING_HONORIFIC, '')
  for (let i = 0; i < 3 && HONORIFIC.test(out); i++) out = out.replace(HONORIFIC, '')
  return out.trim()
}

/** 「Montgomery, L. M. (Lucy Maud)」 → 「L. M. (Lucy Maud) Montgomery」 (쉼표 하나·뒤가 이름일 때만) */
function unsort(s: string): string {
  const m = /^([^,]+),\s*([^,]+)$/.exec(s.trim())
  if (!m) return s
  const last = m[1]!.trim()
  const first = m[2]!.trim()
  if (/^(jr|sr|ii|iii|iv)\.?$/i.test(first)) return s
  return `${first} ${last}`
}

const isInitial = (t: string) => /^[A-Z]\.?$/.test(t)

/**
 * 조회용 이름 후보 — 원래 표기를 먼저, 그다음 정규화 변형(중복 제거, 순서 유지).
 * legalName: 소스가 따로 주는 정렬명·본명(Faded Page faded_page_author_sort 등) — 필명 뒤 실명 조회용.
 */
export function authorNameVariants(name: string | null | undefined, legalName?: string | null): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const add = (v: string) => {
    const t = tidy(v)
    const k = fold(t.replace(/[()]/g, ' _p_ ')) // 괄호 표기와 괄호 없는 꼴은 다른 후보
    if (!k || seen.has(k)) return
    seen.add(k)
    out.push(t)
  }
  for (const raw of [name, legalName]) {
    if (!raw || !raw.trim()) continue
    add(raw)
    const base = tidy(unsort(stripHonorifics(raw)))
    const noHon = tidy(stripHonorifics(base))
    add(noHon)
    const paren = /\(([^)]+)\)/.exec(noHon)
    if (paren) {
      const inner = paren[1]!.trim()
      const before = noHon.slice(0, paren.index).trim()
      const after = noHon.slice(paren.index + paren[0].length).trim()
      const beforeTokens = before.split(' ').filter(Boolean)
      // 괄호가 앞 이니셜을 풀어 쓴 것: 「L. M. (Lucy Maud) Montgomery」 → 「Lucy Maud Montgomery」
      if (beforeTokens.length && beforeTokens.every(isInitial)) add(`${inner} ${after}`)
      // 「F. Scott (Francis Scott Key) Fitzgerald」 처럼 일부만 이니셜 → 괄호 전체로 바꾼 꼴
      else if (before) add(`${inner} ${after}`)
      // 괄호가 맨 앞(「(Richard Horatio) Edgar Wallace」) → 괄호 넣은 꼴
      if (!before) add(`${inner} ${after}`)
      // 괄호를 뺀 꼴 · 괄호 기호만 뺀 꼴
      add(`${before} ${after}`)
      if (before) add(`${before} ${inner} ${after}`)
    }
    // 가운데 이름 생략: 첫 이름 + 성 — 3어절 이상이고 첫 어절·가운데가 모두 온전한 이름일 때만.
    // 가운데 이니셜을 지우면 다른 사람이 걸린다(「Robert A. Beezer」→ 판사 Robert R. Beezer) · 관사로 시작하면 이름이 아니다.
    for (const v of [...out]) {
      const toks = v.replace(/\([^)]*\)/g, ' ').split(/\s+/).filter(Boolean)
      const middle = toks.slice(1, -1)
      if (
        toks.length >= 3 &&
        !isInitial(toks[0]!) &&
        !/^(the|a|an|of)$/i.test(toks[0]!) &&
        middle.every((t) => !isInitial(t) && /^[A-Z][a-z]/.test(t)) &&
        !/^(jr|sr|ii|iii)\.?$/i.test(toks[toks.length - 1]!)
      ) {
        add(`${toks[0]} ${toks[toks.length - 1]}`)
      }
    }
  }
  // 괄호가 남은 변형은 검색어로 쓰지 않는다(원표기 제외)
  return out.filter((v, i) => i === 0 || !/[()]/.test(v))
}
