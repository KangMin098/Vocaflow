// apps/web/src/lib/play-factory/play-license.ts
// Play 권리 관문의 라이선스 판정 정본 — 순수·의존 없음(node 스크립트도 그대로 import 한다).
// 원천마다 같은 라이선스를 다르게 적는다: StoryWeaver 「CC BY 4.0」 · GDL 「CC-BY-4.0」.
// 표기 변형(공백·하이픈·대소문자)만 같은 라이선스로 보고, 조건이 붙은 것(NC·ND·SA)은 계속 막는다.

/** 「CC BY <버전>」 정규 표기 — CC BY(개작·재배포·상업 이용 허용)일 때만, 아니면 null. */
export function normalizeCcBy(license: string | null | undefined): string | null {
  const m = String(license ?? '').trim().match(/^cc[\s-]+by[\s-]+v?([0-9]+(?:\.[0-9]+)?)$/i)
  return m ? `CC BY ${m[1]}` : null
}

/** Play 권리 관문(guideGateFor·devGateFor·slate-directions·kid-judge 같은 식) — CC BY 계열(NC·ND·SA 제외)만 통과. */
export function playLicenseOk(license: string | null | undefined): boolean {
  return normalizeCcBy(license) !== null
}

/** 우리가 직접 쓴 자체 이야기(own-stories build-books)의 라이선스 표기 — 이 정확한 문자열만. */
export const OWN_WORK_LICENSE = 'Vocaflow original (own work)'

/**
 * 열리는 책 관문(읽어 줄 책·그림 산책, 계약 판 11)의 권리 — CC BY 계열, 또는 source manual 의 자체 저작물.
 * 운영 재고(band-stock-server 의 licenseOk)도 이 함수다(13차 결정 2026-12-24).
 * 이끎 관문(guideGateFor)·kid-judge 는 playLicenseOk 그대로다(넓히지 않는다).
 */
export function openBookRightsOk(source: string | null | undefined, license: string | null | undefined): boolean {
  return playLicenseOk(license) || (source === 'manual' && String(license ?? '').trim() === OWN_WORK_LICENSE)
}
