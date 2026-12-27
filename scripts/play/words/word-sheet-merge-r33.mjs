// scripts/play/words/word-sheet-merge-r33.mjs
// 33차 ⑤ — word-sheet-input.json + 판정 청크(chunk-NN.out.json · Claude 한 번)를 「훑기 쉬운 한 장」으로 합친다(로컬 파일만 · DB 쓰기 0).
//   차례 = 의심 큰 것부터: check → look → ok, 같은 칸 안은 사람 확인 17 → 자동 표시 수 많은 것 → 섬 → 낱말.
//   칸 = 낱말 · 뜻(화면 뜻 / 사전 뜻) · 그림(낱장 또는 묶음 시트 칸) · 의심 까닭(판정 한 줄 + 자동 표시).
//   출력: <out.json>(같은 자료) · <out.html>(그림을 저장소 상대 경로로 보여 주는 한 장 — 통합 워크트리 docs/vocaflow-2.0 에 둔다).
// 실행: node word-sheet-merge-r33.mjs <input.json> <chunk-dir> <out.json> <out.html>
import fs from 'node:fs'
import path from 'node:path'

const [inFile, dir, outJson, outHtml] = process.argv.slice(2)
if (!outHtml) throw new Error('사용: word-sheet-merge-r33.mjs <input.json> <chunk-dir> <out.json> <out.html>')
const input = JSON.parse(fs.readFileSync(inFile, 'utf8'))
const judged = new Map()
let meta = null
for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.out\.json$/.test(x)).sort()) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
  meta ??= { model: j.model, actor: j.actor, kind: j.kind }
  for (const it of j.items) judged.set(it.i, it)
}
const RANK = { check: 0, look: 1, ok: 2 }
const missing = []
const rows = input.rows.map((r, i) => {
  const j = judged.get(i)
  if (!j || j.word !== r.word || !(j.level in RANK)) missing.push(r.word)
  return { ...r, level: j?.level ?? 'check', why: j?.why ?? '판정 없음', suggest_ko: j?.suggest_ko ?? null }
})
if (missing.length) throw new Error(`판정 빠짐·어긋남 ${missing.length}: ${missing.slice(0, 10).join(',')}`)
rows.sort((a, b) => RANK[a.level] - RANK[b.level] || Number(b.flag17) - Number(a.flag17) || b.auto.length - a.auto.length || a.island - b.island || a.word.localeCompare(b.word))
const summary = { rows: rows.length, check: rows.filter((r) => r.level === 'check').length, look: rows.filter((r) => r.level === 'look').length, ok: rows.filter((r) => r.level === 'ok').length, flag17: rows.filter((r) => r.flag17).length, suggest: rows.filter((r) => r.suggest_ko).length, byIsland: input.summary.byIsland }
fs.writeFileSync(outJson, JSON.stringify({ made: '2026-12-28 33차(04:10 조율 5)', judge: meta, summary, rows }, null, 1) + '\n')

// 한 장(HTML) — 그림 주소는 이 HTML 에서 저장소 apps/web/public 까지의 상대 경로
const rel = path.relative(path.dirname(path.resolve(outHtml)), path.resolve(path.dirname(path.resolve(outHtml)), '../../apps/web/public')).replace(/\\/g, '/')
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const pic = (p) => {
  if (!p) return '<span class="none">그림 없음</span>'
  if (p.file) return `<img src="${rel}/${esc(p.file.replace(/^apps\/web\/public\//, ''))}" alt="" loading="lazy">`
  const s = p.sheet
  const px = s.columns > 1 ? (s.x / (s.columns - 1)) * 100 : 0, py = s.rows > 1 ? (s.y / (s.rows - 1)) * 100 : 0
  return `<span class="cell" style="background-image:url('${rel}${esc(s.src)}');background-size:${s.columns * 100}% ${s.rows * 100}%;background-position:${px}% ${py}%"></span>`
}
const LV = { check: '꼭 보기', look: '한 번 보기', ok: '괜찮음' }
const tr = rows.map((r) => `<tr class="${r.level}"><td class="lv">${LV[r.level]}</td><td class="w"><b lang="en">${esc(r.word)}</b><small>섬 ${r.island}${r.pos ? ' · ' + esc(r.pos) : ''}</small></td><td>${esc(r.screen_ko ?? '—')}${r.suggest_ko ? `<br><small>제안 → ${esc(r.suggest_ko)}</small>` : ''}<br><small class="d">사전: ${esc(r.dict_ko ?? '—')}</small></td><td class="p">${pic(r.picture)}</td><td>${esc(r.why)}${r.auto.length ? `<br><small class="d">${r.auto.map(esc).join(' · ')}</small>` : ''}</td></tr>`).join('\n')
const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>낱말 표 확인 한 장</title>
<style>
:root{--bg:#fbfaf7;--fg:#22201c;--mute:#6b665d;--line:#e4e0d8;--check:#9C3A30;--look:#B5803A;--ok:#2E7D5A}
@media (prefers-color-scheme:dark){:root{--bg:#1b1a18;--fg:#ece8e1;--mute:#a39d92;--line:#3a3732}}
body{margin:0;padding:16px;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif;word-break:keep-all}
h1{font-size:20px;margin:0 0 4px}p{margin:0 0 12px;color:var(--mute)}
table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}
th{position:sticky;top:0;background:var(--bg)}small{color:var(--mute)}.d{font-size:12px}
.lv{font-weight:600;white-space:nowrap}.check .lv{color:var(--check)}.look .lv{color:var(--look)}.ok .lv{color:var(--ok)}
.w b{font-size:17px;display:block}.p img,.cell{display:block;width:72px;height:72px;object-fit:contain;background-repeat:no-repeat}.none{color:var(--mute);font-size:12px}
</style></head><body>
<h1>섬 3~6 낱말 표 — 운영 전 사람 확인 한 장</h1>
<p>${summary.rows}낱말(M7 #9 판정 509 + 사전 새 행 20 + 사람 확인 17 중 목록 밖 ${rows.length - 529 > 0 ? rows.length - 529 : 0}) · 꼭 보기 ${summary.check} · 한 번 보기 ${summary.look} · 괜찮음 ${summary.ok}. 차례 = 의심 큰 것부터. 판정 = Claude 한 번(ai_review · 사람 확인 아님). 표(앱 코드)는 고치지 않았다.</p>
<table><thead><tr><th>의심</th><th>낱말</th><th>뜻(화면 / 사전)</th><th>그림</th><th>의심 까닭</th></tr></thead><tbody>
${tr}
</tbody></table></body></html>
`
fs.writeFileSync(outHtml, html)
console.log(JSON.stringify(summary))
