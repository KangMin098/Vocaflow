// scripts/source-genre/band-anchors-s01.mjs
//
// 띠 기준 지문 보충(지시판 03:50 ① · BAND_BLIND_01.md 보강안) — G 의 ANCHORS21.json 은 고치지 않고 S 쪽 보충 파일 band-anchors-s01.json 을 만든다.
// 꼴은 ANCHORS21 과 같게(bands.<띠>.anchors[] = unit · exam_id · items · year · type · passage_sha256 …) + 지표 · 고른 근거 · 출처. 원문 본문은 넣지 않는다.
//   hak2_low : 기출 고2 학평 지문(exam-passages band=hak2 · prose) 가운데 ANCHORS21(기준 · 시험용)과 겹치지 않고 G 수치 모형(MODEL.json) 점수가 가장 낮은 쪽 — 유형마다 하나.
//              잣대 2.1 로 판정된 기출 고2 지문은 ANCHORS21 시험용 15편뿐이라(position low 0편 · 그 밖은 판정 없음) 「2.1 판정 low」 로 고를 수 없다 → 수치 모형 아래 끝으로 고르고 judged=false 로 적는다.
//   below_g9 : 잣대 2.1 판정 below · below_est 중3 인 공개 글(기출 아님 — 기출 · 학평은 모두 고1 이상이라 2.1 below 판정 기출 0편) 가운데 수치 모형 점수가 가장 높은(고1 에 가까운) 쪽 — 유형마다 하나.
// 읽기만(G 출력 · candidateSpans import) · DB 없음 · 원문 외부 전송 없음.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/band-anchors-s01.mjs [--n 4]

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const G = (process.env.G_CENSUS_DIR ?? 'D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_g/census').replace(/\\/g, '/')
const EB = `${G}/out/exam-band`
const { candidateSpans } = await import(`file:///${G}/tools/census-band-place.mjs`)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ni = process.argv.indexOf('--n')
const N = ni > 0 ? Number(process.argv[ni + 1]) : 4

const rj = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const nd = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l))
const M = rj(`${EB}/MODEL.json`)
const score = (x) => M.keys.reduce((s, k, i) => (x[k] == null ? s : s + M.w[i] * (x[k] - M.mu[i]) / M.sd[i]), 0)
const metrics = (x) => Object.fromEntries(M.keys.map((k) => [k, x[k] == null ? null : Math.round(x[k] * 1000) / 1000]))
const A = rj(`${EB}/ANCHORS21.json`).bands
const taken = new Set(Object.values(A).flatMap((b) => [...b.anchors, ...b.tests].map((a) => a.unit)))
const onePerType = (rows, typeOf, n) => { const seen = new Set(), out = []; for (const r of rows) { const t = typeOf(r); if (seen.has(t)) continue; seen.add(t); out.push(r); if (out.length >= n) break } return out }

// ㉠ 고2 아래 끝 — 기출 고2 학평
const units = rj(`${EB}/exam-passages.json`).units.filter((u) => u.band === 'hak2' && u.prose && !taken.has(u.unit) && M.keys.every((k) => u[k] != null))
const hak2 = onePerType(units.map((u) => ({ u, s: score(u) })).sort((a, b) => a.s - b.s || a.u.unit.localeCompare(b.u.unit)), (r) => r.u.types?.[0] ?? '?', N)
  .map(({ u, s }) => ({ unit: u.unit, exam_id: u.exam_id, items: u.items, year: u.year, type: (u.types ?? []).join(','), passage_sha256: u.passage_sha256, band5: 'hak2',
    position: 'low', judged: false, basis: `G MODEL.json 점수 ${Math.round(s * 1000) / 1000} — 기출 고2(${units.length}편 · ANCHORS21 제외) 가운데 낮은 쪽 · 유형마다 하나`, metrics: metrics(u), source: `${EB}/exam-passages.json` }))

// ㉡ 중3 — 2.1 판정 below · 중3(기출 아님)
const judged = new Map()
for (const f of fs.readdirSync(EB).filter((n) => /^v21-judge-.*\.ndjson$/.test(n)).sort()) for (const j of nd(`${EB}/${f}`)) if (!judged.has(j.key) && !j.key.startsWith('exam|')) judged.set(j.key, j)
const feat = new Map()
for (const f of fs.readdirSync(EB).filter((n) => /^candidates-.*\.ndjson$/.test(n))) for (const c of nd(`${EB}/${f}`)) feat.set(`${c.group}|${c.article_id}|${c.span_index}`, c)
const below = [...judged.values()].filter((j) => j.band === 'below' && j.below_est === '중3' && feat.has(j.key)).map((j) => ({ j, c: feat.get(j.key), s: score(feat.get(j.key)) })).sort((a, b) => b.s - a.s || a.j.key.localeCompare(b.j.key))
const groups = [...new Set(below.slice(0, 200).map((r) => r.j.key.split('|')[0]))]
const text = new Map()
for (const g of groups) { try { for (const c of candidateSpans({ groups: [g] })) text.set(`${c.group}|${c.article_id}|${c.span_index}`, c.text) } catch { /* 못 읽는 무리 건너뜀 */ } }
const g9 = onePerType(below.filter((r) => text.get(r.j.key)), (r) => r.j.as_type, N)
  .map(({ j, c, s }) => ({ unit: j.key, exam_id: null, items: [], year: null, type: j.as_type, passage_sha256: crypto.createHash('sha256').update(text.get(j.key)).digest('hex'), band5: 'below',
    below_est: '중3', judged: true, basis: `잣대 2.1 below · 중3 · G MODEL.json 점수 ${Math.round(s * 1000) / 1000}(below · 중3 ${below.length}편 가운데 높은 쪽 · 유형마다 하나) · 판정 까닭: ${j.reason_ko}`, metrics: metrics(c),
    source: `${EB}/v21-judge-*.ndjson + candidates-${c.group}.ndjson · 본문은 G candidateSpans(${c.group})`, origin: c.source ?? null, group: c.group }))

const out = {
  at: new Date().toISOString(),
  rule: 'S 보충(지시판 03:50 ①) — ANCHORS21 은 그대로 · hak2.anchors 에 고2 아래 끝을 더하고 below 띠 기준(중3)을 새로 둔다 · 본문 없음(unit · sha · 지표 · 출처) · 고른 근거는 basis',
  extends: `${EB}/ANCHORS21.json`,
  gaps: ['잣대 2.1 로 판정된 기출 고2 지문은 ANCHORS21 시험용 15편뿐(position low 0) — 고2 아래 끝은 수치 모형으로 고름(judged=false · 쓰기 전 2.1 판정 권장)', '기출 · 학평 가운데 2.1 below 판정 0편 — 중3 기준은 공개 비기출 글(below · 중3 판정)'],
  bands: { hak2: { anchors: hak2 }, below: { anchors: g9 } },
}
fs.writeFileSync(path.join(HERE, 'band-anchors-s01.json'), JSON.stringify(out, null, 1) + '\n')
console.log(JSON.stringify({ hak2_low: hak2.map((a) => `${a.unit} ${a.type}`), below_g9: g9.map((a) => `${a.unit.split('|')[0]} ${a.type}`), pool: { hak2: units.length, below_g9: below.length } }))
