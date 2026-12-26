// scripts/play/gemini-judge/agreement.mjs
// 세 모델(Claude · Codex · Gemini) 그림 판정 일치율 — 그림 한 장 = 한 단위. 분자/분모를 그대로 남긴다.
//   art-intake 칸 대응: verdict(세 모델) · style(Codex 는 시트 검사 style) · no_text(Codex 는 시트 검사 no-text)
//   shows · word_from_picture · no_extra · people_ok 는 Codex 판정에 칸이 없어(칸 하나 cell 로 묶임) Claude–Gemini 만 센다.
//   전체 = 모든 항목(verdict 포함)의 비교를 짝마다 더한 것.
import crypto from 'node:crypto'

export const PAIRS = [['claude', 'codex'], ['claude', 'gemini'], ['codex', 'gemini']]

/** 각 모델의 항목 값 꺼내기. codex = packet entry.codex · claude/gemini = results[] 한 줄. 없는 칸은 undefined. */
export function itemsOf(model, r) {
  if (!r) return {}
  if (model === 'codex') return { verdict: r.verdict, style: r.items?.style, no_text: r.items?.['no-text'] }
  const it = r.items ?? {}
  return { verdict: r.verdict, shows: it.shows, word_from_picture: it.word_from_picture, no_extra: it.no_extra, people_ok: it.people_ok, no_text: it.no_text, style: it.style }
}

export const ITEMS = ['verdict', 'shows', 'word_from_picture', 'no_extra', 'people_ok', 'no_text', 'style']

/** ids 순서대로 행을 만든다. 세 판정의 sha256 이 packet 과 다르면 그 모델 값을 쓰지 않는다(다른 그림 판정). */
export function agreement({ ids, packet, claude, gemini }) {
  const pe = new Map(packet.entries.map((e) => [e.id, e]))
  const cl = new Map((claude.results ?? []).map((r) => [r.id, r]))
  const ge = new Map((gemini.results ?? []).map((r) => [r.id, r]))
  const rows = ids.map((id) => {
    const e = pe.get(id)
    const c = cl.get(id), g = ge.get(id)
    const v = {
      codex: e ? itemsOf('codex', e.codex) : {},
      claude: c && c.sha256 === e?.sha256 ? itemsOf('claude', c) : {},
      gemini: g && g.sha256 === e?.sha256 ? itemsOf('gemini', g) : {},
    }
    return { id, sha256: e?.sha256 ?? null, ...Object.fromEntries(['claude', 'codex', 'gemini'].map((m) => [m, v[m].verdict ?? null])), values: v }
  })
  const table = {}
  for (const item of ITEMS) {
    const t = {}
    for (const [a, b] of PAIRS) {
      let n = 0, d = 0
      for (const r of rows) { const x = r.values[a][item], y = r.values[b][item]; if (x === undefined || y === undefined) continue; d++; if (x === y) n++ }
      t[`${a}-${b}`] = { n, d }
    }
    let n = 0, d = 0
    for (const r of rows) { const xs = ['claude', 'codex', 'gemini'].map((m) => r.values[m][item]); if (xs.some((x) => x === undefined)) continue; d++; if (xs[0] === xs[1] && xs[1] === xs[2]) n++ }
    t.all3 = { n, d }
    table[item] = t
  }
  const total = {}
  for (const k of [...PAIRS.map(([a, b]) => `${a}-${b}`), 'all3']) total[k] = ITEMS.reduce((s, i) => ({ n: s.n + table[i][k].n, d: s.d + table[i][k].d }), { n: 0, d: 0 })
  return { rows, table, total }
}

export const pct = ({ n, d }) => (d ? `${n}/${d} (${(100 * n / d).toFixed(1)}%)` : '—(비교 없음)')

/** 장부에 codex·claude 가 모두 있는 그림만, sha256(sha256) 오름차순으로 n 장(고르는 사람 손이 안 타는 고정 차례). */
export function pickBoth(packet, ledger, n) {
  return packet.entries
    .filter((e) => ledger?.shas?.[e.sha256]?.codex && ledger?.shas?.[e.sha256]?.claude)
    .map((e) => ({ id: e.id, k: crypto.createHash('sha256').update(e.sha256).digest('hex') }))
    .sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0))
    .slice(0, n)
    .map((x) => x.id)
}

/** agreement.md 본문. */
export function agreementMarkdown(res, meta) {
  const head = ['항목', 'Claude–Codex', 'Claude–Gemini', 'Codex–Gemini', '세 모델 모두']
  const line = (cells) => `| ${cells.join(' | ')} |`
  const rows = ITEMS.map((i) => line([i, ...['claude-codex', 'claude-gemini', 'codex-gemini', 'all3'].map((k) => pct(res.table[i][k]))]))
  const tot = line(['**전체(항목 합)**', ...['claude-codex', 'claude-gemini', 'codex-gemini', 'all3'].map((k) => `**${pct(res.total[k])}**`)])
  const per = res.rows.map((r) => line([r.id, r.claude ?? '—', r.codex ?? '—', r.gemini ?? '—', r.claude && r.claude === r.codex && r.codex === r.gemini ? '일치' : '어긋남']))
  return [
    `# 그림 판정 세 모델 일치율 (${meta.title})`,
    '',
    `- 단위: ${meta.unit}`,
    `- 고른 법: ${meta.pick}`,
    `- 모델: Claude ${meta.models.claude} · Codex ${meta.models.codex} · Gemini ${meta.models.gemini}`,
    `- Codex 칸 대응: style·no_text 는 Codex 시트 검사 값(시트 한 장에 하나 · 그림마다 같음), shows·word_from_picture·no_extra·people_ok 는 Codex 칸이 없어 Claude–Gemini 만 셌다.`,
    `- 판정: ${meta.decision}`,
    ...(meta.note ? [`- 참고: ${meta.note}`] : []),
    '',
    line(head), line(head.map(() => '---')), ...rows, tot,
    '',
    '## 그림별 verdict',
    '',
    line(['그림', 'Claude', 'Codex', 'Gemini', '세 모델']), line(['---', '---', '---', '---', '---']), ...per,
    '',
  ].join('\n')
}
