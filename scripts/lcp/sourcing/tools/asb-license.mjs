// scripts/lcp/sourcing/tools/asb-license.mjs
// African Storybook 뒷표지 라이선스 문구 → CC 코드.
// 뒷표지 표기는 「Attribution-Non Commercial 3.0」 처럼 띄어 쓴 형태가 실제로 있다(id 2707, 2026-12-13 발견).
// 붙임표·공백·없음을 모두 같은 요소로 읽는다 — 하나라도 놓치면 NC/ND/SA 책이 CC BY 로 통과한다.

const NC = /non[\s-]*commercial/i
const SA = /share[\s-]*alike/i
const ND = /no[\s-]*deriv/i

/** 뒷표지 텍스트에서 「Creative Commons: … 3.0」 줄을 찾아 { raw, label, url } (없으면 null) */
export function asbLicense(txt) {
  const m = String(txt ?? '').match(/Creative Commons:\s*([A-Za-z -]+?)\s*(\d\.\d)/)
  if (!m) return null
  const parts = m[1]
  const code = ['by']
  if (NC.test(parts)) code.push('nc')
  if (SA.test(parts)) code.push('sa')
  if (ND.test(parts)) code.push('nd')
  return { raw: m[0], label: `CC ${code.join('-').toUpperCase()} ${m[2]}`, url: `https://creativecommons.org/licenses/${code.join('-')}/${m[2]}/` }
}
