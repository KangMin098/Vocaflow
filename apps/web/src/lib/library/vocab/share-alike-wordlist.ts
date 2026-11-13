// apps/web/src/lib/library/vocab/share-alike-wordlist.ts
//
// CC BY-SA 4.0 단어 목록 내려받기 — 동일조건변경허락(share-alike) 원자료로 고른 세트는
// 그 「선별·재배열한 표제어 목록」을 같은 라이선스로 내놓는다(권리 조사 Option A).
//   · 내보내는 것은 **표제어만**(세트 순서). Vocaflow 가 독립 작성한 뜻·예문은 싣지 않는다 — Vocaflow 는
//     이를 목록과 별도의 저작물로 본다(Vocaflow 의 입장이며 확정된 법적 판단은 아니다).
//   · 머리 주석에 출처 고지·원 제공자의 저작권/라이선스/보증 부인/이전 변경 고지(있으면 그대로)·
//     라이선스 이름과 URL·자료별 변경 사항을 적는다(CC BY-SA 4.0 §3(a)(1)·(b)).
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
  /** 상한에서 잘렸으면 true — 조용히 끊지 않고 머리에 밝힌다. */
  truncated?: boolean
}): string {
  const lines: string[] = []
  lines.push(`# ${oneLine(input.setTitle)} — word list (headwords only, in set order)`)
  for (const s of input.sources) {
    const parts = [s.title, s.author, s.url].filter((v): v is string => !!v).map(oneLine)
    lines.push(`# Source: ${parts.join(' · ')} — ${oneLine(s.license)}`)
    if (s.attributionText) lines.push(`# Attribution: ${oneLine(s.attributionText)}`)
    if (s.copyrightNotice) lines.push(`# Copyright notice: ${oneLine(s.copyrightNotice)}`)
    if (s.licenseNotice) lines.push(`# License notice: ${oneLine(s.licenseNotice)}`)
    if (s.disclaimer) lines.push(`# Disclaimer: ${oneLine(s.disclaimer)}`)
    if (s.priorChanges) lines.push(`# Prior changes: ${oneLine(s.priorChanges)}`)
    if (s.modificationNote) lines.push(`# Changes to this source: ${oneLine(s.modificationNote)}`)
  }
  lines.push(`# License: ${CC_BY_SA_4_NAME} — ${CC_BY_SA_4_URL}`)
  lines.push(`# ${SHARE_ALIKE_CHANGES_NOTE}`)
  lines.push('# Meanings, examples and notes independently written by Vocaflow are not part of this list; Vocaflow treats them as separate works not licensed under CC BY-SA.')
  if (input.truncated) lines.push(`# Note: truncated to the first ${input.words.length} headwords of the set.`)
  lines.push('word')
  for (const w of input.words) {
    const t = oneLine(w)
    if (t) lines.push(cell(t))
  }
  return lines.join('\n') + '\n'
}
