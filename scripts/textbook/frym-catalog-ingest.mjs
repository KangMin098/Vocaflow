// scripts/textbook/frym-catalog-ingest.mjs
//
// **카탈로그에서 고른 FrYM 편을 원천 행으로 담는다** (Play STEM 후보 · 2026-12-17).
//
// `frym-ingest.mjs` 는 Crossref 피드를 커서로 훑는다 — 카탈로그(`library_seed_catalog`, source='frym')에서
// **사람이 고른 DOI 목록**을 담는 길이 없었다. 여기는 같은 함수(`ingestFrymArticle` → `ensureOriginal`)로
// 전문을 `frym-full:<DOI>` 원천 행(status 'queued')에 담기만 한다. 발췌·조각 행은 만들지 않는다.
//
// 권리: 카탈로그 `curation_meta.rights.verdict === 'pass'`(CC BY 4.0) 인 DOI 만 담는다. 그림은 담지 않는다
//   (`images_excluded` — 본문 텍스트만). 글에서 라이선스를 못 읽으면 `ingestFrymArticle` 이 던진다 → 넣지 않는다.
//
// 예절: 순차 · 편 사이 ≥5초 · 429/503 은 물러섰다(30s·60s·120s) 다시 · 막힘 3번이면 멈춘다.
// 재실행 안전: **그렇다** — `ensureOriginal` 이 `(source, source_id)` 로 먼저 조회해 있으면 건너뛴다.
// ⚠️ 기본 dry-run. `--commit` 없이는 쓰지 않는다.
//
// 실행:
//   pnpm dlx tsx scripts/textbook/frym-catalog-ingest.mjs --dois scripts/textbook/data/frym-play-stem-20261217.txt
//   pnpm dlx tsx scripts/textbook/frym-catalog-ingest.mjs --dois <파일> --commit

import fs from 'node:fs'
import path from 'node:path'

for (const line of fs.readFileSync(path.resolve('apps/web/.env.local'), 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}

const arg = (n) => {
  const i = process.argv.indexOf(`--${n}`)
  return i >= 0 ? process.argv[i + 1] : null
}
const COMMIT = process.argv.includes('--commit')
const DOIS_FILE = arg('dois')
const GAP_MS = Math.max(5000, Number(arg('gap-ms') ?? 5000))
if (!DOIS_FILE) {
  console.error('--dois <파일> 이 필요하다(한 줄에 DOI 하나, # 은 주석)')
  process.exit(1)
}

const { createScriptClient } = await import('../lib/supabase-client.mjs')
const { ingestFrymArticle, isShortBodyError } = await import('../../packages/library-pipeline/src/index.ts')
const { ensureOriginal } = await import('./_originals.mjs')

const db = createScriptClient()
const sleep = (ms) => new Promise((z) => setTimeout(z, ms))

const dois = fs
  .readFileSync(path.resolve(DOIS_FILE), 'utf8')
  .split('\n')
  .map((s) => s.replace(/#.*$/, '').trim())
  .filter(Boolean)

const { data: cat, error: catErr } = await db
  .from('library_seed_catalog')
  .select('source_id, title, curation_meta')
  .eq('source', 'frym')
  .in('source_id', dois)
if (catErr) throw new Error('카탈로그 조회 실패: ' + catErr.message)
const byDoi = new Map(cat.map((r) => [r.source_id, r]))

console.log(`FrYM 카탈로그 선정 ${dois.length}편${COMMIT ? '' : ' — dry-run'}\n`)
const tally = { inserted: 0, planned: 0, existed: 0, rights: 0, missing: 0, empty: 0, failed: 0 }
let blocks = 0

for (const doi of dois) {
  const row = byDoi.get(doi)
  if (!row) {
    tally.missing++
    console.log(`  ✗ 카탈로그에 없음 ${doi}`)
    continue
  }
  if (row.curation_meta?.rights?.verdict !== 'pass') {
    tally.rights++
    console.log(`  ⊘ 권리 ${row.curation_meta?.rights?.verdict ?? '없음'} — ${row.title.slice(0, 50)}`)
    continue
  }
  const url = `https://kids.frontiersin.org/articles/${doi}`
  let article = null
  for (let attempt = 0; attempt < 3 && !article; attempt++) {
    try {
      article = await ingestFrymArticle(url)
    } catch (e) {
      if (isShortBodyError(e) && !e.isEmpty && e.article) {
        article = e.article
        break
      }
      const msg = String(e?.message ?? e)
      if (/\b(429|503)\b/.test(msg)) {
        blocks++
        console.log(`  … 막힘 ${blocks}/3 (${msg.slice(0, 40)}) — ${30 * 2 ** attempt}s 물러섬`)
        if (blocks >= 3) break
        await sleep(30000 * 2 ** attempt)
        continue
      }
      tally[isShortBodyError(e) ? 'empty' : 'failed']++
      console.log(`  ✗ ${msg.slice(0, 70)} — ${doi}`)
      break
    }
  }
  if (blocks >= 3) {
    console.log('\n막힘 3번 — 멈춘다.')
    break
  }
  if (article) {
    try {
      const r = await ensureOriginal(
        db,
        { article, sourceId: `frym-full:${doi}`, licenseEvidence: row.curation_meta?.license_evidence ?? null },
        { commit: COMMIT },
      )
      tally[r.status === 'empty' ? 'empty' : r.status]++
      console.log(`  ${COMMIT ? '✓' : '·'} ${String(r.words).padStart(5)}어 ${r.status.padEnd(8)} ${article.title.slice(0, 50)}`)
    } catch (e) {
      tally.failed++
      console.log(`  ✗ ${String(e.message).slice(0, 70)}`)
    }
  }
  await sleep(GAP_MS)
}

console.log('\n' + Object.entries(tally).map(([k, v]) => `${k} ${v}`).join(' · '))
if (!COMMIT) console.log('dry-run 이었다. 실제로 쓰려면 --commit.')
