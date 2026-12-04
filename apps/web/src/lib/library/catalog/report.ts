// apps/web/src/lib/library/catalog/report.ts
//
// catalog report — 소스별 행 수 · 가치 정보 채움률 · 권리 판정 분포 · 보유율 집계(읽기만).

export interface ReportRow {
  source: string
  imported_book_id: string | null
  curation_meta: Record<string, unknown> | null
}

export interface SourceStats {
  source: string
  rows: number
  harvested: number
  popularity: number
  appeal: number
  rights: { pass: number; hold: number; reject: number; none: number }
  owned: number
  primary: number
}

function pct(n: number, d: number): string {
  return d ? `${((n / d) * 100).toFixed(1)}%` : '—'
}

export function aggregate(rows: ReportRow[]): SourceStats[] {
  const by = new Map<string, SourceStats>()
  const get = (s: string) => {
    let v = by.get(s)
    if (!v) {
      v = { source: s, rows: 0, harvested: 0, popularity: 0, appeal: 0, rights: { pass: 0, hold: 0, reject: 0, none: 0 }, owned: 0, primary: 0 }
      by.set(s, v)
    }
    return v
  }
  for (const r of rows) {
    const m = r.curation_meta ?? {}
    for (const st of [get(r.source), get('(total)')]) {
      st.rows++
      if (m['harvest']) st.harvested++
      const value = m['value'] as { popularity?: unknown; appeal?: unknown } | undefined
      if (value?.popularity) st.popularity++
      if (typeof value?.appeal === 'string' && value.appeal.trim()) st.appeal++
      const verdict = (m['rights'] as { verdict?: string } | undefined)?.verdict
      if (verdict === 'pass' || verdict === 'hold' || verdict === 'reject') st.rights[verdict]++
      else st.rights.none++
      const work = m['work'] as { owned_book_id?: string | null; primary?: boolean } | undefined
      if (r.imported_book_id || work?.owned_book_id) st.owned++
      if (work?.primary) st.primary++
    }
  }
  return [...by.values()].sort((a, b) => (a.source === '(total)' ? 1 : b.source === '(total)' ? -1 : b.rows - a.rows))
}

export function renderReport(stats: SourceStats[], date: string, notes: string[] = []): string {
  const lines = [
    `# LCP 카탈로그 현황 — ${date}`,
    '',
    '`library_seed_catalog` 실측(catalog.mjs report · 읽기만).',
    '',
    '| 소스 | 행 | 수확 신호 | 인기 | 매력 | 권리 pass | hold | reject | 미판정 | 보유 | 대표 판본 |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...stats.map(
      (s) =>
        `| ${s.source} | ${s.rows} | ${pct(s.harvested, s.rows)} | ${pct(s.popularity, s.rows)} | ${pct(s.appeal, s.rows)} | ${s.rights.pass} | ${s.rights.hold} | ${s.rights.reject} | ${s.rights.none} | ${s.owned} (${pct(s.owned, s.rows)}) | ${s.primary} |`,
    ),
  ]
  if (notes.length) lines.push('', '## 메모', '', ...notes.map((n) => `- ${n}`))
  return lines.join('\n') + '\n'
}
