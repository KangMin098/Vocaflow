// apps/web/src/lib/library/sourcing/rights.ts
// 소싱 후보 권리 판정 — 순수 함수. 연도 경계는 주입한 now 로 계산한다(상수 금지).
//
// 규칙(설계 §5.2):
//   - 한국: 1962-12-31 이전 사망 저작자는 만료 유지(2013-07-01 70년 연장 비소급).
//           1963 이후 사망자는 사후 70년(사망 다음 해부터 계산) → nowYear >= death+71 이면 자유.
//   - 미국: 발표 후 95년 — 매년 1월 1일 한 해씩 전진. nowYear-96 이하 발표작이 PD(2026 → 1930 이하).
//           공유저작물 소스(PG·SE·Lit2Go·LibriVox)는 미국 PD 만 싣는다 — 발표연도가 있으면 재확인.
//   - 번역서는 번역자 사망연도도 같은 규칙. 번역자 불명 → hold.
//   - CC BY/CC0 pass(표기 필수) · BY-SA 기본 hold · NC 는 상업 요청 시 reject · ND 는 변경 요청 시 reject.
//   - 라이선스 표기 없음 → reject.
// 이 함수는 후보 거르기 용이다. 발행 차단은 DB 게이트(lb_compute_kr_safe)가 맡는다.

import type { SourcingRights } from './request'

export type RightsAxis = 'free' | 'restricted' | 'unknown'
export type LicenseClass = 'pd' | 'cc0' | 'cc_by' | 'cc_by_sa' | 'cc_nc' | 'cc_nd' | 'none'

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
}

export const KR_PRE_EXTENSION_LAST_DEATH_YEAR = 1962

export function classifyLicense(license: string | null): LicenseClass {
  const s = (license ?? '').trim()
  if (!s) return 'none'
  if (/\bCC0\b|CC-?ZERO|creative commons zero/i.test(s)) {
    // 'PD; SE editorial contributions CC0' — 본문은 PD(저자 사망연도로 판정), 편집분만 CC0
    return /public domain|^PD/i.test(s) ? 'pd' : 'cc0'
  }
  if (/CC[ -]?BY|creative commons attribution/i.test(s)) {
    if (/\bNC\b|non-?commercial/i.test(s)) return 'cc_nc'
    if (/\bND\b|no-?deriv/i.test(s)) return 'cc_nd'
    if (/\bSA\b|share-?alike/i.test(s)) return 'cc_by_sa'
    return 'cc_by'
  }
  if (/public domain|^PD\b|^PD-/i.test(s)) return 'pd'
  return 'none'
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

  if (cls === 'none') {
    reasons.push('라이선스 표기 없음')
    return { us, kr, commercial, derivatives, attribution, licenseClass: cls, verdict: 'reject', reasons }
  }

  if (cls === 'pd') {
    // 미국 — 소스가 PD 로 표기. 발표연도가 있으면 경계 확인.
    const last = usLastPdPublicationYear(now)
    if (input.publishedYear != null && input.publishedYear > last) {
      us = 'restricted'
      reasons.push(`미국: ${input.publishedYear} 발표 > ${last} 경계`)
    } else {
      us = 'free'
    }
    commercial = true
    derivatives = true

    // 한국 — 저자(·번역자) 사망연도
    let krAxis = krFreeByDeath(input.author?.deathYear ?? null, now)
    if (krAxis === 'unknown') reasons.push(`한국: 저자(${input.author?.name ?? '미상'}) 사망연도 모름`)
    if (krAxis === 'restricted') reasons.push(`한국: 저자 사망 ${input.author?.deathYear} — 사후 70년 미경과`)

    if (input.translated === true) {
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
    if (cls === 'cc_by_sa' && !rights.allowShareAlike) {
      hold = true
      reasons.push('CC BY-SA — 동일조건 전파(요청에서 허용 시 pass)')
    }
  }

  for (const m of rights.market) {
    const ax = m === 'KR' ? kr : us
    if (ax === 'restricted') reject = true
    if (ax === 'unknown') hold = true
  }

  const verdict = reject ? 'reject' : hold ? 'hold' : 'pass'
  return { us, kr, commercial, derivatives, attribution, licenseClass: cls, verdict, reasons }
}
