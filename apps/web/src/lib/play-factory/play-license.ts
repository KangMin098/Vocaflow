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
