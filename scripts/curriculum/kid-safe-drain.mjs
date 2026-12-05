// scripts/curriculum/kid-safe-drain.mjs
//
// **사전 낱말 어린이 적합(kid_safe) 판정 드레인** — 지시함 ④-2. 기준 정본: docs/curriculum/KID_SAFE_CRITERIA.md
//
// 3단 구조(AGENTS.md 「LLM 판단이 필요한 일」):
//   ① export — shared_dictionary 에서 kid_safe IS NULL · archived 아님 · v_level 범위 낱말을 청크로
//              → scripts/curriculum/kid-safe/chunk-NN.json. 이미 판정된 낱말은 내보내지 않고,
//              같은 번호 .out.json 이 있는 청크는 다시 쓰지 않는다(재실행 안전).
//   ② 에이전트가 { word, kid_safe: true|false|null, reason } 을 채워 chunk-NN.out.json 저장.
//   ③ import — kid_safe 만 쓴다. 기본 드라이런, 쓰기는 --commit. null·형식 오류·이미 판정된 낱말은
//      건너뛰고 수를 출력한다(NULL 인 행만 고치므로 재실행 안전).
//
// 실행:
//   node scripts/curriculum/kid-safe-drain.mjs export [--vmin 1] [--vmax 4] [--size 200] [--limit 5000]
//   node scripts/curriculum/kid-safe-drain.mjs import            (드라이런)
//   node scripts/curriculum/kid-safe-drain.mjs import --commit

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
const DIR = path.resolve(arg('dir', 'scripts/curriculum/kid-safe'))
const MIN_REASON = 2

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
)

async function doExport() {
  const vmin = Number(arg('vmin', '1'))
  const vmax = Number(arg('vmax', '4'))
  const size = Number(arg('size', '200'))
  const limit = Number(arg('limit', '5000'))
  fs.mkdirSync(DIR, { recursive: true })

  const items = []
  let from = 0
  while (items.length < limit) {
    const { data, error } = await supabase
      .from('shared_dictionary')
      .select('word, v_level, pos, meaning_ko, korean_learner_note')
      .is('kid_safe', null)
      .or('archived.is.null,archived.eq.false')
      .gte('v_level', vmin)
      .lte('v_level', vmax)
      .order('v_level')
      .order('word')
      .range(from, from + 999)
    if (error) throw new Error(`읽기 실패: ${error.message}`)
    for (const r of data) {
      items.push(r)
      if (items.length >= limit) break
    }
    if (data.length < 1000) break
    from += 1000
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
      JSON.stringify({ criteria: 'docs/curriculum/KID_SAFE_CRITERIA.md', items: items.slice(i, i + size) }, null, 2),
    )
    written += 1
  }
  console.log(`미판정 ${items.length}어 → 청크 ${written}개 작성 · .out.json 이 있어 건너뛴 청크 ${kept}개 · ${DIR}`)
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
  const stats = { items: 0, ok: 0, skipNull: 0, skipBad: 0, skipFilled: 0, skipMissing: 0, wrote: 0 }
  const verdicts = new Map()
  for (const f of outFiles) {
    const payload = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))
    for (const it of payload.items ?? []) {
      stats.items += 1
      if (it.kid_safe === null || it.kid_safe === undefined) { stats.skipNull += 1; continue }
      const reason = typeof it.reason === 'string' ? it.reason.trim() : ''
      if (typeof it.kid_safe !== 'boolean' || typeof it.word !== 'string' || !it.word || reason.length < MIN_REASON) {
        stats.skipBad += 1
        continue
      }
      verdicts.set(it.word, it.kid_safe)
      stats.ok += 1
    }
  }
  console.log(`청크 ${outFiles.length}개 · 항목 ${stats.items} · 적재 후보 ${stats.ok}`)

  const words = [...verdicts.keys()]
  for (let i = 0; i < words.length; i += 200) {
    const batch = words.slice(i, i + 200)
    const { data, error } = await supabase.from('shared_dictionary').select('word, kid_safe').in('word', batch)
    if (error) throw new Error(`읽기 실패: ${error.message}`)
    const now = new Map(data.map((r) => [r.word, r.kid_safe]))
    for (const w of batch) {
      if (!now.has(w)) { stats.skipMissing += 1; continue }
      if (now.get(w) != null) { stats.skipFilled += 1; continue }
      if (COMMIT) {
        const { error: uErr } = await supabase
          .from('shared_dictionary')
          .update({ kid_safe: verdicts.get(w) })
          .eq('word', w)
          .is('kid_safe', null)
        if (uErr) throw new Error(`쓰기 실패(${w}): ${uErr.message}`)
      }
      stats.wrote += 1
    }
  }
  console.log(`  건너뜀 — null(미판정 유지) ${stats.skipNull} · 형식 오류 ${stats.skipBad} · 이미 판정됨 ${stats.skipFilled} · 사전에 없음 ${stats.skipMissing}`)
  console.log(COMMIT ? `적재 완료 — ${stats.wrote}어.` : `드라이런 — ${stats.wrote}어가 들어갈 예정. 실제 적재는 --commit.`)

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
  console.error('사용법: kid-safe-drain.mjs export|import [--commit]')
  process.exit(1)
}
