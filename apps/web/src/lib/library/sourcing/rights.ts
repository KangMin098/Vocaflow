// apps/web/src/lib/library/sourcing/rights.ts
// 소싱 후보 권리 판정 — 순수 함수. 연도 경계는 주입한 now 로 계산한다(상수 금지).
//
// 규칙(설계 §5.2):
//   - 한국: 1962-12-31 이전 사망 저작자는 만료 유지(2013-07-01 70년 연장 비소급).
//           1963 이후 사망자는 사후 70년(사망 다음 해부터 계산) → nowYear >= death+71 이면 자유.
//   - 미국: 발표 후 95년 — 매년 1월 1일 한 해씩 전진. nowYear-96 이하 발표작이 PD(2026 → 1930 이하).
//           공유저작물 소스(PG·SE·LibriVox)는 미국 PD 만 싣는다 — 발표연도가 있으면 재확인.
//   - 번역서는 번역자 사망연도도 같은 규칙. 번역자 불명 → hold.
//   - CC BY/CC0 pass(표기 필수) · NC 는 상업 요청 시 reject · ND 는 변경 요청 시 reject.
//   - 라이선스 표기 없음 → reject.
// (⑧ 2026-12-05) 2축 판정 — kr_status·us_status(pd|protected|licensed|unknown)·basis·territory:
//   - 한국 PD 인데 미국 보호 중(또는 미국 미상) → rights.allowKrOnly 이면 pass + territory=kr_only.
//   - 본국 만료(저작권법 제3조 제4항): 본국=미국 + 미국 PD(경계 이전 발행, 또는 PG 가 갱신 누락으로 판정)
//     → 사망연도와 무관하게 kr pd · basis=origin_expired_us · needs_legal_check=true.
//     본국이 불확실하면(originCountry 가 'US' 아님) 쓰지 않는다. 번역서에는 쓰지 않는다(번역자 규칙 유지).
//   - PG 갱신 누락 근거 → takedown_on_request=true.
//   - CC BY-SA → rights.allowShareAlike 이면 pass + share_alike=true (아니면 hold).
//   - 미국 정부 저작물 표기 → hold(한국 내 지위 미확정).
// 이 함수는 후보 거르기 용이다. 새 발행 차단은 DB 게이트(lb_publish_rights_gate)가 맡는다.

import { isHousePseudonym } from './author-name'
import type { SourcingRights } from './request'

export type RightsAxis = 'free' | 'restricted' | 'unknown'
export type LicenseClass = 'pd' | 'cc0' | 'cc_by' | 'cc_by_sa' | 'cc_nc' | 'cc_nd' | 'none'
export type TerritoryStatus = 'pd' | 'protected' | 'licensed' | 'unknown'

export interface RightsPerson {
  name: string
  deathYear: number | null
}

export interface RightsInput {
  license: string | null
  author: RightsPerson | null
  /** true=번역서 · false=원작 영어 · null=모름(원작 언어 미상은 원작으로 본다) */
  translated: boolean | null
  translators: RightsPerson[]
  /** 삽화를 함께 쓸 때만 확인 — 기본은 본문만 */
  useIllustrations?: boolean
  illustrators?: RightsPerson[]
  publishedYear: number | null
  /** 저작물의 본국(최초 발행국) — 'US' 일 때만 본국 만료 규칙을 쓴다. 불확실하면 null */
  originCountry?: string | null
  /** Project Gutenberg 가 「미국 저작권 갱신 없음」으로 통과시킨 책(머리말 문구 근거) */
  usNotRenewed?: boolean
}

export interface RightsVerdict {
  us: RightsAxis
  kr: RightsAxis
  commercial: boolean | null
  derivatives: boolean | null
  attribution: string | null
  licenseClass: LicenseClass
  verdict: 'pass' | 'hold' | 'reject'
  reasons: string[]
  kr_status: TerritoryStatus
  us_status: TerritoryStatus
  /** 판정 근거 — kr_death_rule · origin_expired_us · license_cc · us_government_work · none */
  basis: string
  /** reject 면 null */
  territory: 'global' | 'kr_only' | null
  needs_legal_check: boolean
  share_alike: boolean
  takedown_on_request: boolean
}

export const KR_PRE_EXTENSION_LAST_DEATH_YEAR = 1962

export function classifyLicense(license: string | null): LicenseClass {
  const s = (license ?? '').trim()
  if (!s) return 'none'
  if (/\bCC0\b|CC-?ZERO|creative commons zero/i.test(s)) {
    // 'PD; SE editorial contributions CC0' — 본문은 PD(저자 사망연도로 판정), 편집분만 CC0
    return /public domain|^PD/i.test(s) ? 'pd' : 'cc0'
  }
  if (/CC[ -]?BY|creative commons:?\s*attribution/i.test(s)) {
    // 띄어 쓴 표기(「Attribution-Non Commercial 3.0」 · ASB id 2707)도 같은 요소로 읽는다
    if (/\bNC\b|non[\s-]*commercial/i.test(s)) return 'cc_nc'
    if (/\bND\b|no[\s-]*deriv/i.test(s)) return 'cc_nd'
    if (/\bSA\b|share[\s-]*alike/i.test(s)) return 'cc_by_sa'
    return 'cc_by'
  }
  if (/public domain|^PD\b|^PD-/i.test(s)) return 'pd'
  // 「out of copyright in countries with life+70…」(Roy Glashan's Library 등) — 사이트 진술. 한국 판정은 저자 사망연도가 한다(⑫)
  if (/out of copyright/i.test(s)) return 'pd'
  if (isUsGovernmentWork(s)) return 'pd'
  return 'none'
}

/** 미국 정부 저작물 표기 — 미국 안에서는 PD 지만 해외 지위가 불확실하다 */
export function isUsGovernmentWork(license: string | null): boolean {
  return /\b(US|U\.S\.|United States)\s+(federal\s+)?gov(ernment)?\b|\bPD-USGov/i.test(license ?? '')
}

/** 한국 보호기간 — 그 사람의 저작이 now 기준 자유 이용인지 */
export function krFreeByDeath(deathYear: number | null, now: Date): RightsAxis {
  if (deathYear == null) return 'unknown'
  if (deathYear <= KR_PRE_EXTENSION_LAST_DEATH_YEAR) return 'free'
  return now.getUTCFullYear() >= deathYear + 71 ? 'free' : 'restricted'
}

/** 미국 공유저작물 경계 — now 의 해 기준 마지막 PD 발표연도(2026 → 1930) */
export function usLastPdPublicationYear(now: Date): number {
  return now.getUTCFullYear() - 96
}

function worst(a: RightsAxis, b: RightsAxis): RightsAxis {
  if (a === 'restricted' || b === 'restricted') return 'restricted'
  if (a === 'unknown' || b === 'unknown') return 'unknown'
  return 'free'
}

const toStatus = (ax: RightsAxis, licensed: boolean): TerritoryStatus =>
  ax === 'restricted' ? 'protected' : ax === 'unknown' ? 'unknown' : licensed ? 'licensed' : 'pd'

/** 거절·보류 사유는 한국 기준(「한국:」)을 첫 줄로 — report 에서 「미국: 경계」보다 결정 사유가 먼저 읽히게(⑨-3). 순서 외 불변 */
function krFirst(reasons: string[]): string[] {
  return [...reasons.filter((r) => r.startsWith('한국')), ...reasons.filter((r) => !r.startsWith('한국'))]
}

export function rightsVerdict(input: RightsInput, rights: SourcingRights, now: Date): RightsVerdict {
  const reasons: string[] = []
  const cls = classifyLicense(input.license)
  let us: RightsAxis = 'unknown'
  let kr: RightsAxis = 'unknown'
  let commercial: boolean | null = null
  let derivatives: boolean | null = null
  let attribution: string | null = null
  let hold = false
  let reject = false
  let basis = 'none'
  let needsLegal = false
  let shareAlike = false
  let takedown = false
  const licensed = cls !== 'pd'
  const done = (verdict: 'pass' | 'hold' | 'reject', territory: 'global' | 'kr_only' = 'global'): RightsVerdict => ({
    us,
    kr,
    commercial,
    derivatives,
    attribution,
    licenseClass: cls,
    verdict,
    reasons: verdict !== 'pass' ? krFirst(reasons) : reasons,
    kr_status: toStatus(kr, licensed),
    us_status: toStatus(us, licensed),
    basis,
    territory: verdict === 'reject' ? null : territory,
    needs_legal_check: needsLegal,
    share_alike: shareAlike,
    takedown_on_request: takedown,
  })

  if (cls === 'none') {
    reasons.push('라이선스 표기 없음')
    return done('reject')
  }

  if (cls === 'pd' && isUsGovernmentWork(input.license)) {
    us = 'free'
    basis = 'us_government_work'
    reasons.push('미국 정부 저작물 — 한국 내 지위 미확정')
    return done('hold')
  }

  if (cls === 'pd') {
    // 미국 — 경계 이전 발행이거나 PG 갱신 누락 판정이면 PD
    const last = usLastPdPublicationYear(now)
    if (input.publishedYear == null) {
      us = 'unknown'
      reasons.push('미국: 발행연도 미상 — 보호기간 확인 전 미상')
    } else if (input.publishedYear > last) {
      if (input.usNotRenewed) {
        us = 'free'
        takedown = true
        reasons.push(`미국: ${input.publishedYear} 발표 — PG 갱신 누락 판정(권리자 요청 시 내림)`)
      } else {
        us = 'restricted'
        reasons.push(`미국: ${input.publishedYear} 발표 > ${last} 경계`)
      }
    } else {
      us = 'free'
    }
    commercial = true
    derivatives = true

    // 한국 — 저자(·번역자) 사망연도, 또는 본국(미국) 만료
    const byDeath = krFreeByDeath(input.author?.deathYear ?? null, now)
    let krAxis = byDeath
    basis = 'kr_death_rule'
    const translated = input.translated === true
    const originUs = (input.originCountry ?? '').trim().toUpperCase() === 'US'
    if (byDeath !== 'free' && originUs && us === 'free' && !translated) {
      krAxis = 'free'
      basis = 'origin_expired_us'
      needsLegal = true
      reasons.push(
        `한국: 본국(미국) 보호 만료 — 저작권법 제3조 제4항(저자 사망 ${input.author?.deathYear ?? '미상'}) · 법률 확인 필요`,
      )
    } else {
      if (byDeath === 'unknown') {
        // 보류 사유 구분(⑩): 필명·공동 저자는 개인 사망연도가 없고, 그 밖은 조회 실패(확인 불가)
        const name = input.author?.name ?? null
        const kind = isHousePseudonym(name) ? '필명·공동 저자' : /(association|society|committee|department|board|council)/i.test(name ?? '') ? '단체 저자' : '확인 불가'
        reasons.push(`한국: 저자(${name ?? '미상'}) 사망연도 모름 — ${kind}`)
      }
      if (byDeath === 'restricted') reasons.push(`한국: 저자 사망 ${input.author?.deathYear} — 사후 70년 미경과`)
    }

    if (translated) {
      if (input.translators.length === 0) {
        krAxis = worst(krAxis, 'unknown')
        us = worst(us, 'unknown')
        reasons.push('번역서인데 번역자 불명')
      }
      for (const t of input.translators) {
        const ax = krFreeByDeath(t.deathYear, now)
        if (ax === 'unknown') reasons.push(`한국: 번역자(${t.name}) 사망연도 모름`)
        if (ax === 'restricted') reasons.push(`한국: 번역자 ${t.name} 사망 ${t.deathYear} — 사후 70년 미경과`)
        krAxis = worst(krAxis, ax)
      }
    }
    if (input.useIllustrations) {
      for (const p of input.illustrators ?? []) {
        const ax = krFreeByDeath(p.deathYear, now)
        if (ax !== 'free') reasons.push(`삽화가 ${p.name} 권리 ${ax === 'unknown' ? '미확인' : '보호 중'}`)
        krAxis = worst(krAxis, ax)
      }
    }
    kr = krAxis
  } else {
    // CC 계열 — 국가 무관하게 라이선스가 결정
    us = 'free'
    kr = 'free'
    basis = 'license_cc'
    attribution = `${input.author?.name ?? 'Unknown'} · ${input.license}`
    commercial = cls !== 'cc_nc'
    derivatives = cls !== 'cc_nd'
    if (cls === 'cc_nc' && rights.commercial) {
      reject = true
      reasons.push('CC NC — 상업 이용 불가')
    }
    if (cls === 'cc_nd' && rights.derivatives) {
      reject = true
      reasons.push('CC ND — 변경(수준 조절·발췌·번역) 불가')
    }
    if (cls === 'cc_by_sa') {
      shareAlike = true
      if (rights.allowShareAlike) {
        reasons.push('CC BY-SA — 개작본도 같은 라이선스로 표시')
      } else {
        hold = true
        reasons.push('CC BY-SA — 동일조건 전파(요청에서 허용 시 pass)')
      }
    }
  }

  // 시장별 — 미국만 막히고 한국이 자유면 kr_only 로 통과(허용 시)
  let territory: 'global' | 'kr_only' = 'global'
  for (const m of rights.market) {
    const ax = m === 'KR' ? kr : us
    if (ax === 'free') continue
    if (m === 'US' && rights.allowKrOnly && kr === 'free') {
      territory = 'kr_only'
      continue
    }
    // 미국은 막혔지만 한국 판정이 아직 미상(사망연도 모름)이면 kr_only 가능성이 남는다 → reject 가 아니라 hold
    if (m === 'US' && rights.allowKrOnly && kr === 'unknown') {
      hold = true
      continue
    }
    if (ax === 'restricted') reject = true
    else hold = true
  }
  if (territory === 'kr_only' && !reject && !hold) reasons.push('미국 보호 중·미상 — 한국 전용(kr_only)')

  return done(reject ? 'reject' : hold ? 'hold' : 'pass', territory)
}
