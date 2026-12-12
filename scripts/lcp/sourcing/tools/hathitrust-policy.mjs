// scripts/lcp/sourcing/tools/hathitrust-policy.mjs
// 미국 발행 판의 서지·열람 상태를 저작물 본국·저자 국적으로 오인하지 않는다.
export function hathitrustRightsMeta({ place, rights, reasons }) {
  const usEdition = /^[a-z]{2}u$/.test(String(place ?? '').trim())
  const reviewed = rights.length > 0 && rights.every((r) => r === 'pd' || r === 'pdus')
  const renewal = reviewed && reasons.includes('ren')
  return {
    publication_country: usEdition ? 'US' : null,
    origin_country: null,
    author_nationality: null,
    rights_hold_reason: usEdition
      ? '저자 미국 국적·최초 미국 발행 미확인 — 본국 확인 전 보류'
      : '미국 발행·저자 미국 국적·최초 발행국 미확인 — 본국 확인 전 보류',
    us_not_renewed: renewal,
    ...(renewal ? { us_not_renewed_evidence: `HathiTrust rights=${rights.join('/')} reason=ren(copyright renewal research)` } : {}),
  }
}
