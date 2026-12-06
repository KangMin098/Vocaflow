// scripts/lcp/sourcing/tools/verify-wikidot-licenses.mjs
// Wikidot 개별 권리 검증 사전조건. 현재 약관은 공식 제공되지 않은 자동 페이지 읽기를 금지한다(RSS 예외).
// 직접 페이지 순회·인증·우회는 하지 않는다. 목록의 다른 키를 보존하고 미검증 hold 근거만 기록한다.
// 실행: node scripts/lcp/sourcing/tools/verify-wikidot-licenses.mjs [--record-hold]
// 기본 dry-run. 같은 정책·같은 입력 재실행은 변경 0. 제공기관의 허락/공식 경로 없이는 검증 pass를 만들지 않는다.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

export const WIKIDOT_TERMS = 'https://www.wikidot.com/legal:terms-of-service'
export const WIKIDOT_HOLD = 'Wikidot 약관상 비공식 자동 페이지 열람 금지(RSS 예외) — 항목별 권리 검증 허락·공식 경로 확보 전 보류'
const POLICY = {
  status: 'blocked_terms',
  policy_url: WIKIDOT_TERMS,
  policy_section: 'Prohibited content and usage — Other prohibited usage 6',
  policy_checked_on: '2026-12-06',
  reason: '공식 제공되지 않은 자동 Content reading 금지. RSS feeds access만 명시적 예외. CC 라이선스를 접근 방식 허락으로 추정하지 않음.',
  item_pages_fetched: 0,
}
const SOURCES = ['backrooms_wiki', 'wanderers_library']

/** 검증하지 못한 항목을 pass로 올리지 않는다. 이미 있는 다른 권리 보류 사유·모든 원래 키는 보존한다. */
export function recordBlockedVerification(row) {
  const previous = row.curation_meta ?? {}
  const priorReason = typeof previous.rights_hold_reason === 'string' ? previous.rights_hold_reason.trim() : ''
  const reason = priorReason && !priorReason.includes(WIKIDOT_HOLD) ? `${priorReason} · ${WIKIDOT_HOLD}` : (priorReason || WIKIDOT_HOLD)
  const next = {
    ...row,
    curation_meta: {
      ...previous,
      item_license_verified: false,
      item_license_verification: { ...POLICY },
      rights_hold_reason: reason,
    },
  }
  return isDeepStrictEqual(next, row) ? null : next
}

export function run({ recordHold = false } = {}) {
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../runs/catalog')
  for (const source of SOURCES) {
    const file = resolve(dir, `${source}.jsonl`)
    const rows = readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line.trim()).map((line) => JSON.parse(line))
    let changed = 0
    const next = rows.map((row) => {
      if (row.source !== source) throw new Error(`소스 불일치: ${source} 파일에 ${row.source}`)
      const result = recordBlockedVerification(row)
      if (result) changed++
      return result ?? row
    })
    if (recordHold && changed) writeFileSync(file, next.map((row) => JSON.stringify(row)).join('\n') + '\n')
    console.log(JSON.stringify({ source, rows: rows.length, status: POLICY.status, item_pages_fetched: 0, changed, recorded: recordHold, policy_url: WIKIDOT_TERMS }))
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  if (args.some((arg) => arg !== '--record-hold')) throw new Error('지원 인자: --record-hold. 자동 페이지 순회는 지원하지 않음.')
  run({ recordHold: args.includes('--record-hold') })
}
