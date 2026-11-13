// apps/web/src/lib/library/vocab/attributions.ts
//
// 단어장 출처 표시 — `shared_word_sets.source_attributions`(jsonb 배열)를 판권면이 읽을 모양으로 좁힌다.
//
// 원칙(2026-11-12 사용자 결정 「출처·권리 기록해 재공개」):
//   · 권리 검토를 마친 항목(rights_status = confirmed | attribution_required | attribution_required_share_alike)만
//     「출처」로 싣는다 — 저작자·자료명·라이선스·가공 여부·링크.
//   · 그 밖의 항목(rights_status 없음·모르는 값·라이선스 없음)은 **적법 공개 자료처럼 보이게 하지 않는다** —
//     개수만 세어 「권리 검토 미완료」로 따로 알린다.
//   · jsonb 라 모양이 보장되지 않는다. 문자열이 아닌 값은 버리고, 링크는 http(s)만 받는다.

export type RightsStatus = 'confirmed' | 'attribution_required' | 'attribution_required_share_alike'

export interface SetAttribution {
  title: string
  author: string | null
  license: string
  licenseUrl: string | null
  url: string | null
  /** 원자료를 가공(선별·재배열 등)했는가. 모르면 null. */
  modified: boolean | null
  modificationNote: string | null
  rightsStatus: RightsStatus
  attributionText: string | null
  /** 원 제공자가 자료와 함께 준 고지 — 있으면 그대로 보존해 전달한다(CC BY-SA 4.0 §3(a)(1)(A)). */
  copyrightNotice?: string | null
  licenseNotice?: string | null
  disclaimer?: string | null
  /** 앞선 제공자의 변경 표시. */
  priorChanges?: string | null
}

export interface SetAttributionSummary {
  reviewed: SetAttribution[]
  /** 권리 검토가 끝나지 않은 항목 수 — 출처로 싣지 않는다. */
  unreviewedCount: number
}

const STATUSES: ReadonlySet<string> = new Set(['confirmed', 'attribution_required', 'attribution_required_share_alike'])

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null)
const link = (v: unknown): string | null => {
  const s = str(v)
  return s && /^https?:\/\//i.test(s) ? s : null
}

export function parseSourceAttributions(raw: unknown): SetAttributionSummary {
  const out: SetAttributionSummary = { reviewed: [], unreviewedCount: 0 }
  if (!Array.isArray(raw)) return out
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const r = item as Record<string, unknown>
    const status = str(r.rights_status)
    const title = str(r.title)
    const license = str(r.license)
    if (!status || !STATUSES.has(status) || !title || !license) {
      out.unreviewedCount++
      continue
    }
    out.reviewed.push({
      title,
      author: str(r.author),
      license,
      licenseUrl: link(r.license_url),
      url: link(r.url) ?? link(r.source_url),
      modified: typeof r.modified === 'boolean' ? r.modified : null,
      modificationNote: str(r.modification_note),
      rightsStatus: status as RightsStatus,
      attributionText: str(r.attribution_text),
      copyrightNotice: str(r.copyright_notice),
      licenseNotice: str(r.license_notice),
      disclaimer: str(r.disclaimer),
      priorChanges: str(r.prior_changes),
    })
  }
  return out
}

export const RIGHTS_STATUS_LABEL: Record<RightsStatus, string> = {
  confirmed: '권리 확인됨',
  attribution_required: '출처 표시 조건으로 이용',
  attribution_required_share_alike: '출처 표시 · 동일조건변경허락 조건으로 이용',
}
