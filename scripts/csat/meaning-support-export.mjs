// scripts/csat/meaning-support-export.mjs
//
// v3.1 원문 이해 교수 sidecar — **manifest 와 작성 입력**을 만든다. (C0 · C1)
//
//   node scripts/csat/meaning-support-export.mjs --manifest scripts/csat/meaning-support-drain/pilot-manifest.json [--source-root <dir>] [--dry]
//   node scripts/csat/meaning-support-export.mjs --wave 2   (확대 회차 — 아래 WAVES. 같은 manifest 의 다른 회차 문항은 그대로 두고 이 회차 문항만 갈아 끼운다)
//   npx tsx scripts/csat/meaning-support-export.mjs --wave 1|2 --from-db   (원문 입력 다시 뽑기 — 2026-11-15 S16)
//       로컬 원문 청크(chunk-inq|v3-*.json)가 없을 때, 개발 DB 의 문항(발문 · 지문 · 선지)에서 같은 문장 분할로 입력을 다시 만든다.
//       **검증된 것만 쓴다**: 다시 만든 입력의 sourceSnapshotHash 가 커밋된 manifest 의 값과 같고, 문장 분할의 units_hash 가 공개 기록의 값과 같을 때만.
//       하나라도 다르면 needs_source 로 남긴다(원문이 그 사이 바뀐 것 — 다시 쓰고 다시 검수해야 한다). 읽기 전용(DB 에 쓰지 않는다).
//       --wave 1 = 파일럿 8문항을 「이 회차만 갈아 끼우기」 로(다른 회차 문항을 manifest 에서 지우지 않는다).
//
// - manifest(커밋): 문항별 유형 · 분석 버전 · units_hash · basePublicHash · sourceSnapshotHash · inputRef · 문장 수 · 도표 여부 ·
//   기존 인용 기준선(단어 수 · 중복 제거 구간 · 원문 대비 비율) · 계획 지원 · 제외/보류 사유. **원문 본문은 넣지 않는다.**
// - 작성 입력(gitignore · meaning-support-drain/input-<id>.json): 원문 문장 · 발문 · 선지 · 공개 v3 · 결속 값.
// 원문 입력은 --source-root(기본 scripts/csat/inquiry-drain)의 chunk-inq|v3-*.json 에서만 읽는다. 없는 원문은 needs_source 로 남기고
// 기존 설명에서 복원하지 않는다. 재실행 안전: manifest 는 통째로 다시 쓰되 같은 입력이면 byte-identical, 작성 결과(.out.json)는 건드리지 않는다.
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'

import { basePublicHash, quoteBaseline, sourceSnapshotHash } from './lib-meaning-support.mjs'

const ROOT = process.cwd()
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const MANIFEST = arg('--manifest', 'scripts/csat/meaning-support-drain/pilot-manifest.json')
const SRC = arg('--source-root', 'scripts/csat/inquiry-drain')
const DRY = process.argv.includes('--dry')
const WAVE = arg('--wave', null)
if (process.argv.includes('--help')) {
  console.log('manifest 출력: --manifest <path> · 원문 입력 root: --source-root <dir> · --dry: 파일 안 씀 · 재실행 안전(작성 결과 보존)')
  process.exit(0)
}

// 파일럿 범위 — 설계 §7 · 지시문 §2(C0). 수직 구현은 #34 · #38 먼저
const PILOT = [
  { id: '2026#34', supports: ['meaning', 'simple', 'preserve', 'relation', 'whole', 'inference'], stage: 'C2' },
  { id: '2026#38', supports: ['meaning', 'simple', 'preserve', 'relation', 'whole'], stage: 'C2' },
  { id: '2026#36', supports: ['meaning', 'simple', 'preserve', 'relation', 'whole'], stage: 'C3' },
  { id: '2026#22', supports: ['meaning', 'simple', 'preserve', 'relation', 'whole'], stage: 'C3' },
  { id: '2026#23', supports: ['meaning', 'simple', 'preserve', 'relation', 'whole'], stage: 'C3' },
  { id: '2026#29', supports: ['meaning', 'simple', 'preserve', 'syntax', 'whole'], stage: 'C3' },
  { id: '2026#25', supports: ['meaning', 'simple', 'preserve'], stage: 'C3', note: '도표 본체가 입력에 없다 — 언어 명제만 공개 후보, 수치 판단은 원본 도표 확인 전 보류' },
  { id: '2026#43', supports: ['meaning', 'simple', 'preserve', 'relation', 'whole'], stage: 'C3', note: '43~45 공유 장문 — 44 · 45 는 이번 파일럿 밖' },
]

// 확대 회차(2026-10-14 · 보완안 「전체 문항 확대」) — 2026 수능 공개 v3 27문항 중 파일럿 8문항 밖 19문항.
//   18 은 실용문(안내 · 요청) 대표 사례, 25 와 같은 도표 문항은 없다. 44 · 45 는 43 과 같은 장문 — 같은 원문 번호를 유지한다.
const ALL = ['meaning', 'simple', 'preserve', 'relation', 'whole']
const WAVES = {
  1: null, // 아래에서 PILOT 으로 채운다(갈아 끼우기 방식으로 파일럿만 다시 뽑을 때)
  2: ['18', '20', '21', '24', '26', '27', '28', '30', '31', '32', '33', '35', '37', '39', '40', '41', '42', '44', '45'].map((n) => ({
    id: `2026#${n}`, supports: n === '30' || n === '28' ? [...ALL, 'inference'] : ALL, stage: 'W2',
    ...(n === '44' || n === '45' ? { note: '43~45 공유 장문 — 43 의 의미 단위와 겹쳐도 문항별로 따로 쓴다' } : {}),
  })),
}
WAVES[1] = PILOT
if (WAVE && !WAVES[WAVE]) { console.error(`알 수 없는 --wave ${WAVE}`); process.exit(1) }
const PLAN = WAVE ? WAVES[WAVE] : PILOT
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
const listOf = (o) => (Array.isArray(o) ? o : o.items ?? [])
const pub = readJson(join(ROOT, 'apps/web/src/lib/csat/inquiry-data.json')).items

// 원문 입력 — 같은 id 는 먼저 찾은 파일(이름 순)을 inputRef 로
const inputs = new Map()
if (existsSync(join(ROOT, SRC))) {
  for (const f of readdirSync(join(ROOT, SRC)).filter((f) => /^chunk-(inq|v3)-[\w-]+\.json$/.test(f) && !f.includes('.out.')).sort()) {
    for (const it of listOf(readJson(join(ROOT, SRC, f)))) if (!inputs.has(it.id)) inputs.set(it.id, { it, ref: `inquiry-origin:${f.replace(/\.json$/, '')}` })
  }
}

const OUTDIR = join(ROOT, dirname(MANIFEST))
// 파일럿 계약 · 앞선 결속 값 — --from-db 의 대조 기준
const prevForDb = existsSync(join(ROOT, MANIFEST)) ? JSON.parse(readFileSync(join(ROOT, MANIFEST), 'utf8')) : null
const prevRow = new Map((prevForDb?.items ?? []).map((x) => [x.itemId, x]))
const rederived = []
if (process.argv.includes('--from-db')) {
  const need = PLAN.map((x) => x.id).filter((id) => !inputs.has(id))
  if (need.length) {
    for (const f of ['apps/web/.env.local', '.env.local']) {
      try {
        for (const line of readFileSync(join(ROOT, f), 'utf8').split('\n')) {
          const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
          if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
        }
      } catch { /* 없으면 다음 후보 */ }
    }
    const { createClient } = await import('@supabase/supabase-js')
    const { splitSentences } = await import('../../apps/web/src/lib/csat/passage-skeleton.ts')
    const { createHash } = await import('node:crypto')
    // inquiry-v3-export.mjs 의 unitsHash 와 같은 식
    const unitsHash = (sentences) => createHash('sha256').update(sentences.map((x) => `${x.n}\u0001${String(x.text).replace(/\s+/g, ' ').trim()}`).join('\u0002')).digest('hex').slice(0, 16)
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    const { data, error } = await db.from('csat_items').select('id, type_id, stem, passage, choices, answer').in('id', need)
    if (error) { console.error(`문항 조회 실패: ${error.message}`); process.exit(1) }
    for (const r of data ?? []) {
      const passage = r.passage ?? ''
      const it = { id: r.id, type_id: r.type_id, stem: r.stem, answer: r.answer, choices: r.choices, sentences: passage ? splitSentences(passage).map((x, i) => ({ n: i + 1, text: passage.slice(x.start, x.end).trim() })) : [] }
      const prev = prevRow.get(r.id)
      const rec = pub[r.id]
      const snapOk = prev?.binding?.sourceSnapshotHash != null && sourceSnapshotHash(it, { chartChecked: false }) === prev.binding.sourceSnapshotHash
      const unitsOk = rec?.v3?.units_hash != null && unitsHash(it.sentences) === rec.v3.units_hash
      if (snapOk && unitsOk) { inputs.set(r.id, { it, ref: prev.inputRef }); rederived.push(r.id) }
      else console.error(`${r.id}: DB 에서 다시 만든 입력이 앞선 결속과 다르다(원문 스냅샷 ${snapOk ? '같음' : '다름'} · 문장 분할 ${unitsOk ? '같음' : '다름'}) — 쓰지 않는다`)
    }
  }
}
const items = []
for (const p of PLAN) {
  const rec = pub[p.id]
  const src = inputs.get(p.id)
  const row = { itemId: p.id, stage: p.stage, plannedSupports: p.supports }
  if (!rec || rec.review !== 'verified' || !rec.v3) { items.push({ ...row, status: 'needs_review', reason: '공개 v3(verified) 없음' }); continue }
  row.type = src?.it.type_id ?? null
  row.binding = { analysisVersion: rec.analysis_version, unitsHash: rec.v3.units_hash, basePublicHash: basePublicHash(rec) }
  if (!src) { items.push({ ...row, status: 'needs_source', reason: '로컬 원문 입력 없음 — 기존 설명에서 원문을 복원하지 않는다' }); continue }
  const hasChart = row.type === 'R-CHART'
  row.binding.sourceSnapshotHash = sourceSnapshotHash(src.it, { chartChecked: false })
  row.inputRef = src.ref
  row.sentences = src.it.sentences.length
  row.chart = hasChart ? { inputHasChartBody: false, chartChecked: false } : null
  row.quoteBaseline = quoteBaseline(src.it, rec)
  row.legacyMeanings = rec.v3.meanings.length
  row.status = 'ok'
  if (p.note) row.note = p.note
  items.push(row)
  if (!DRY) {
    mkdirSync(OUTDIR, { recursive: true })
    const it = src.it
    writeFileSync(join(OUTDIR, `input-${p.id.replace('#', '-')}.json`), JSON.stringify({
      itemId: p.id, type: it.type_id, inputRef: src.ref, binding: row.binding, chart: row.chart,
      stem: it.stem, answer: it.answer, sentences: it.sentences, choices: it.choices,
      v3: { requirement: rec.v3.requirement, meanings: rec.v3.meanings, choices: rec.v3.choices, design: rec.v3.design },
      distractors: rec.distractors, principle: rec.principle,
    }, null, 1))
  }
}

// 파일럿 계약(공개 대상 명시 목록)은 사람이 정한다 — 다시 뽑아도 기존 manifest 의 contract 를 그대로 둔다
const prevManifest = existsSync(join(ROOT, MANIFEST)) ? JSON.parse(readFileSync(join(ROOT, MANIFEST), 'utf8')) : null
const manifest = {
  contract: prevManifest?.contract ?? null,
  note: 'v3.1 원문 이해 교수 파일럿 manifest — meaning-support-export.mjs 가 생성. 원문 본문 없음(결속 · 기준선만).',
  basis: '커밋된 공개 inquiry-data.json + 로컬 원문 입력(비공개). live DB 통계 아님',
  sourceRoot: relative(ROOT, join(ROOT, SRC)).replace(/\\/g, '/'),
  items: WAVE && prevManifest ? [...prevManifest.items.filter((x) => !items.some((y) => y.itemId === x.itemId)), ...items] : items,
}
const out = JSON.stringify(manifest, null, 1) + '\n'
if (!DRY) { mkdirSync(OUTDIR, { recursive: true }); writeFileSync(join(ROOT, MANIFEST), out) }
for (const r of items) console.log(`${r.itemId} ${r.type ?? '-'} ${r.status} av${r.binding?.analysisVersion ?? '-'} sents ${r.sentences ?? '-'} quote ${r.quoteBaseline ? `${r.quoteBaseline.quoteWords}w ${(r.quoteBaseline.ratio * 100).toFixed(1)}%` : '-'}`)
if (rederived.length) console.log(`DB 에서 다시 만든 원문 입력(앞선 스냅샷 · 문장 분할 해시와 같음): ${rederived.length} — ${rederived.join(' ')}`)
console.log(`${DRY ? '(dry) ' : ''}manifest ${manifest.items.length}문항 · 이번 회차 ${items.length} · ok ${items.filter((r) => r.status === 'ok').length}`)
