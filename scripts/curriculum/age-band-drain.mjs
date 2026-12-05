// scripts/curriculum/age-band-drain.mjs
//
// **연령대(age_band) 판정 드레인** — 지시함 ③-7. 기준 정본: docs/curriculum/AGE_BAND_CRITERIA.md
//
// 3단 구조(AGENTS.md 「LLM 판단이 필요한 일」):
//   ① export — age_band IS NULL 인 행을 청크로 → scripts/curriculum/age-band/chunk-NN.json
//              이미 판정된 행(age_band 있음)은 내보내지 않는다 · 같은 번호의 .out.json 이 있으면
//              그 청크는 다시 쓰지 않는다(재실행 안전).
//   ② 에이전트가 각 항목에 { asset, id, age_band, reason } 을 채워 chunk-NN.out.json 저장.
//      age_band = kids | teen | all | adult | null(미판정으로 남김).
//   ③ import — .out.json 을 읽어 age_band 만 쓴다. 기본은 드라이런, 실제 쓰기는 --commit.
//      빈 값·모르는 값·이미 판정된 행은 건너뛰고 건너뛴 수를 출력한다(재실행 안전 — NULL 인 행만 고친다).
//
// 실행:
//   node scripts/curriculum/age-band-drain.mjs export [--asset books|articles|comics|word_sets] [--status published] [--size 50] [--limit 2000]
//   node scripts/curriculum/age-band-drain.mjs import            (드라이런)
//   node scripts/curriculum/age-band-drain.mjs import --commit

import fs from 'node:fs'
import path from 'node:path'

for (const line of fs.readFileSync(path.resolve('apps/web/.env.local'), 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const { createClient } = await import('@supabase/supabase-js')

const argv = process.argv.slice(2)
const cmd = argv[0]
const arg = (name, dflt) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : dflt
}
const COMMIT = argv.includes('--commit')
const DIR = path.resolve(arg('dir', 'scripts/curriculum/age-band'))
const BANDS = new Set(['kids', 'teen', 'all', 'adult'])
const MIN_REASON = 4
/** 판정자에게 넘길 본문 앞부분 길이 — 기준 문서의 표본 판정과 같은 양. */
const BODY_CHARS = 1500

/** 자산별 표·판정 재료 컬럼. */
const ASSETS = {
  books: { table: 'library_books', cols: 'id, title, author, status, is_picture_book, book_v_level' },
  articles: { table: 'library_articles', cols: 'id, title, content, status, source' },
  comics: { table: 'pd_comic_issues', cols: 'id, title, series_title, kind, status, published_year' },
  word_sets: { table: 'shared_word_sets', cols: 'id, title, status' },
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
)

async function doExport() {
  const which = arg('asset', 'books,articles,comics,word_sets').split(',')
  const status = arg('status', 'published')
  const size = Number(arg('size', '50'))
  const limit = Number(arg('limit', '2000'))
  fs.mkdirSync(DIR, { recursive: true })

  const items = []
  for (const asset of which) {
    const spec = ASSETS[asset]
    if (!spec) throw new Error(`모르는 자산: ${asset}`)
    let from = 0
    while (items.length < limit) {
      let q = supabase.from(spec.table).select(spec.cols).is('age_band', null).order('id').range(from, from + 499)
      if (status !== 'any') q = q.eq('status', status)
      const { data, error } = await q
      if (error) throw new Error(`${spec.table} 읽기 실패: ${error.message}`)
      for (const r of data) {
        const { content, ...rest } = r
        items.push({ asset, ...rest, ...(content != null ? { body_head: String(content).replace(/\s+/g, ' ').slice(0, BODY_CHARS) } : {}) })
        if (items.length >= limit) break
      }
      if (data.length < 500) break
      from += 500
    }
  }

  let written = 0
  let kept = 0
  for (let i = 0, n = 0; i < items.length; i += size, n += 1) {
    const name = `chunk-${String(n).padStart(2, '0')}`
    if (fs.existsSync(path.join(DIR, `${name}.out.json`))) {
      kept += 1
      continue
    }
    fs.writeFileSync(
      path.join(DIR, `${name}.json`),
      JSON.stringify({ criteria: 'docs/curriculum/AGE_BAND_CRITERIA.md', bands: [...BANDS], items: items.slice(i, i + size) }, null, 2),
    )
    written += 1
  }
  console.log(`미판정 ${items.length}건 → 청크 ${written}개 작성 · .out.json 이 있어 건너뛴 청크 ${kept}개 · ${DIR}`)
}

async function doImport() {
  if (!fs.existsSync(DIR)) {
    console.error(`청크 디렉터리가 없다: ${DIR} — 먼저 export.`)
    process.exit(1)
  }
  const outFiles = fs.readdirSync(DIR).filter((f) => f.endsWith('.out.json')).sort()
  if (outFiles.length === 0) {
    console.error('채워진 청크(*.out.json)가 없다.')
    process.exit(1)
  }
  const stats = { items: 0, ok: 0, skipEmpty: 0, skipBad: 0, skipFilled: 0, skipMissing: 0, wrote: 0 }
  const byAsset = new Map()
  for (const f of outFiles) {
    const payload = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))
    for (const it of payload.items ?? []) {
      stats.items += 1
      const band = typeof it.age_band === 'string' ? it.age_band.trim() : ''
      if (!band) { stats.skipEmpty += 1; continue }
      const reason = typeof it.reason === 'string' ? it.reason.trim() : ''
      if (!BANDS.has(band) || !ASSETS[it.asset] || !it.id || reason.length < MIN_REASON) { stats.skipBad += 1; continue }
      if (!byAsset.has(it.asset)) byAsset.set(it.asset, new Map())
      byAsset.get(it.asset).set(it.id, band)
      stats.ok += 1
    }
  }
  console.log(`청크 ${outFiles.length}개 · 항목 ${stats.items} · 적재 후보 ${stats.ok}`)

  for (const [asset, map] of byAsset) {
    const { table } = ASSETS[asset]
    const ids = [...map.keys()]
    for (let i = 0; i < ids.length; i += 200) {
      const batch = ids.slice(i, i + 200)
      const { data, error } = await supabase.from(table).select('id, age_band').in('id', batch)
      if (error) throw new Error(`${table} 읽기 실패: ${error.message}`)
      const now = new Map(data.map((r) => [r.id, r.age_band]))
      for (const id of batch) {
        if (!now.has(id)) { stats.skipMissing += 1; continue }
        // export 뒤 다른 세션·사람이 판정했으면 덮지 않는다.
        if (now.get(id) != null) { stats.skipFilled += 1; continue }
        if (COMMIT) {
          const { error: uErr } = await supabase.from(table).update({ age_band: map.get(id) }).eq('id', id).is('age_band', null)
          if (uErr) throw new Error(`쓰기 실패(${table} ${id}): ${uErr.message}`)
        }
        stats.wrote += 1
      }
    }
  }
  console.log(`  건너뜀 — 빈 값(미판정 유지) ${stats.skipEmpty} · 형식 오류 ${stats.skipBad} · 이미 판정됨 ${stats.skipFilled} · 행 없음 ${stats.skipMissing}`)
  console.log(COMMIT ? `적재 완료 — ${stats.wrote}행.` : `드라이런 — ${stats.wrote}행이 들어갈 예정. 실제 적재는 --commit.`)

  if (COMMIT && stats.wrote > 0) {
    const doneDir = path.join(DIR, 'done')
    fs.mkdirSync(doneDir, { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    for (const f of outFiles) fs.renameSync(path.join(DIR, f), path.join(doneDir, `${stamp}--${f}`))
    console.log(`  적재한 청크 ${outFiles.length}개를 done/ 으로 옮겼다.`)
  }
}

if (cmd === 'export') await doExport()
else if (cmd === 'import') await doImport()
else {
  console.error('사용법: age-band-drain.mjs export|import [--commit]')
  process.exit(1)
}
