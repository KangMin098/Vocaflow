// apps/web/src/lib/library/vocab/share-alike-wordlist.ts
//
// CC BY-SA 4.0 단어 목록 내려받기 — 동일조건변경허락(share-alike) 원자료로 고른 세트는
// 그 「선별·재배열한 표제어 목록」을 같은 라이선스로 내놓는다(권리 조사 Option A).
//   · 내보내는 것은 **표제어만**(세트 순서). Vocaflow 가 쓴 뜻·예문은 싣지 않는다 — BY-SA 대상이 아니다.
//   · 머리 주석에 출처 고지·라이선스 이름과 URL·변경 사항을 적는다(CC BY-SA 4.0 §3(a)(1)·(b)).
import type { SetAttribution, SetAttributionSummary } from './attributions'

export const CC_BY_SA_4_URL = 'https://creativecommons.org/licenses/by-sa/4.0/'
export const CC_BY_SA_4_NAME = 'Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)'
export const SHARE_ALIKE_CHANGES_NOTE = 'Changes: selected and reordered by Vocaflow.'

export function isShareAlike(a: SetAttribution): boolean {
  return a.rightsStatus === 'attribution_required_share_alike' || /BY-SA/i.test(a.license)
}

export function shareAlikeSources(summary: SetAttributionSummary | null | undefined): SetAttribution[] {
  return summary ? summary.reviewed.filter(isShareAlike) : []
}

/** 줄바꿈이 주석 밖으로 새지 않게 한 줄로 접는다. */
const oneLine = (s: string): string => s.replace(/[\r\n]+/g, ' ').trim()

/** CSV 한 칸 — 쉼표·따옴표가 있으면 따옴표로 감싼다. */
const cell = (s: string): string => (/[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)

export function buildShareAlikeWordlistCsv(input: {
  setTitle: string
  words: readonly string[]
  sources: readonly SetAttribution[]
}): string {
  const lines: string[] = []
  lines.push(`# ${oneLine(input.setTitle)} — word list (headwords only, in set order)`)
  for (const s of input.sources) {
    const parts = [s.title, s.author, s.url].filter((v): v is string => !!v).map(oneLine)
    lines.push(`# Source: ${parts.join(' · ')} — ${oneLine(s.license)}`)
    if (s.attributionText) lines.push(`# Attribution: ${oneLine(s.attributionText)}`)
  }
  lines.push(`# License: ${CC_BY_SA_4_NAME} — ${CC_BY_SA_4_URL}`)
  lines.push(`# ${SHARE_ALIKE_CHANGES_NOTE}`)
  lines.push('# Meanings, examples and notes written by Vocaflow are not part of this list and are not licensed under CC BY-SA.')
  lines.push('word')
  for (const w of input.words) {
    const t = oneLine(w)
    if (t) lines.push(cell(t))
  }
  return lines.join('\n') + '\n'
}
