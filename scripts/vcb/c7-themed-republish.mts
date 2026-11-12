// scripts/vcb/c7-themed-republish.mts
// R0 Cycle 7 — run_ref 없는 공개 컴포저(themed) 세트를 저장된 레시피로 다시 조립해 새 버전 SQL 을 만든다.
//
// **DB 쓰기 없음.** 읽기만 한다(옛 행·단어·모집단). 결과는 두 파일:
//   · --out-json : 세트별 단어 목록 diff(추가·제거·유지) + 채점 — 드라이런 보고
//   · --out-sql  : 승인 후 적용할 SQL(새 버전 INSERT + 옛 판 비공개 + 구독 이전). 적용은 사용자 승인 뒤 MCP 로.
//
// 실행 (레포 루트에서, service role 키가 든 env 파일 경로를 넘긴다 — 키 값은 출력하지 않는다):
//   npx tsx --tsconfig apps/web/tsconfig.json scripts/vcb/c7-themed-republish.mts \
//     --env-file apps/web/.env.local \
//     --out-json docs/final/review/wordset-republish-themed-20261112.dryrun.json \
//     --out-sql  docs/final/review/wordset-republish-themed-20261112.sql
//
// 레시피 복원: curation_query.blueprint 로 청사진을 고르고 build(params) 로 meta 를 만든 뒤,
//   population·select·organize·present 는 저장된 값으로 덮는다(옛 판과 같은 레시피를 재실행).
//   제목·설명·표지는 옛 판 값을 params 로 넘긴다. 채점 통과선 미달·빈 세트는 SQL 에서 빼고 JSON 에 사유를 남긴다.

import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { getBlueprint, type BlueprintParams } from '@/lib/vcb/compose/blueprints'
import { PASS_THRESHOLD } from '@/lib/vcb/compose/evaluate'
import { composedSetRow, toSharedWords } from '@/lib/vcb/compose/publish'
import { themedRepublishSql, type ThemedRepublishEntry } from '@/lib/vcb/compose/republish-sql'
import { fetchPublishedWords } from '@/lib/vcb/compose/resolve'
import { dryRunRecipe } from '@/lib/vcb/compose/run'
import type { Recipe } from '@/lib/vcb/compose/types'

const argv = process.argv.slice(2)
const arg = (name: string): string | undefined => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : undefined
}

const envFile = arg('env-file')
if (!envFile || !fs.existsSync(envFile)) {
  console.error('--env-file <path> 필요(NEXT_PUBLIC_SUPABASE_URL · SUPABASE_SERVICE_ROLE_KEY).')
  process.exit(1)
}
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]!]) process.env[m[1]!] = m[2]!.replace(/^["']|["']$/g, '')
}
const url = process.env['NEXT_PUBLIC_SUPABASE_URL']
const key = process.env['SUPABASE_SERVICE_ROLE_KEY']
if (!url || !key) {
  console.error('env 파일에 NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 없다')
  process.exit(1)
}
const outJson = arg('out-json') ?? 'docs/final/review/wordset-republish-themed-20261112.dryrun.json'
const outSql = arg('out-sql') ?? 'docs/final/review/wordset-republish-themed-20261112.sql'
const now = arg('now') ?? new Date().toISOString()

const client = createClient(url, key, { auth: { persistSession: false } })

interface OldRow {
  id: string
  slug: string
  title: string
  description: string | null
  cover_emoji: string | null
  version: number
  curation_query: Record<string, unknown> | null
}

const { data: olds, error } = await client
  .from('shared_word_sets')
  .select('id, slug, title, description, cover_emoji, version, curation_query, source_run_id')
  .eq('is_published', true)
  .eq('category', 'themed')
  .is('source_run_id', null)
if (error) throw new Error(`옛 세트 조회 실패: ${error.message}`)
const targets = ((olds ?? []) as unknown as OldRow[]).filter((r) => {
  const lin = (r.curation_query?.lineage ?? {}) as Record<string, unknown>
  return !(typeof lin.run_ref === 'string' && lin.run_ref.trim() !== '') && !(r.curation_query && 'superseded_by' in r.curation_query)
})
console.info(`대상 themed 세트 ${targets.length}`)

const existingWords = await fetchPublishedWords(client, { limitSets: 120 })
const helpers = (() => {
  const src = fs.readFileSync(path.resolve('docs/final/review/wordset-republish-20261112.sql'), 'utf8')
  const s = src.indexOf('-- @@BEGIN helpers')
  const e = src.indexOf('-- @@END helpers')
  if (s < 0 || e < 0) throw new Error('H 블록을 찾지 못했다')
  return src.slice(s, e)
})()

const report: Record<string, unknown>[] = []
const entries: ThemedRepublishEntry[] = []

for (const old of targets) {
  const cq = old.curation_query ?? {}
  const blueprintId = String(cq.blueprint ?? '')
  const blueprint = getBlueprint(blueprintId)
  const stored = cq.recipe as Pick<Recipe, 'population' | 'select' | 'organize' | 'present'> | undefined
  if (!blueprint || !stored) {
    report.push({ old_id: old.id, slug: old.slug, status: 'blocked', reason: `청사진(${blueprintId}) 또는 저장 레시피 없음` })
    continue
  }
  const pop = stored.population as { ids?: string[]; chapter_from?: number; chapter_to?: number }
  const params: BlueprintParams = {
    slug: old.slug,
    title: old.title,
    description: old.description ?? undefined,
    cover_emoji: old.cover_emoji ?? undefined,
    book_id: pop.ids?.[0],
    chapter_from: pop.chapter_from,
    chapter_to: pop.chapter_to,
  }
  const recipe: Recipe = {
    ...blueprint.build(params),
    population: stored.population,
    select: stored.select,
    organize: stored.organize,
    present: stored.present,
  }
  const result = await dryRunRecipe(client, blueprintId, recipe, { existingWords, maxPopulation: 8000, now })

  const { data: oldWords, error: wErr } = await client
    .from('shared_words')
    .select('word, sort_order')
    .eq('set_id', old.id)
    .order('sort_order')
  if (wErr) throw new Error(`옛 단어 조회 실패: ${wErr.message}`)
  const before = ((oldWords ?? []) as { word: string }[]).map((w) => w.word)
  const after = result.set.entries.map((e) => e.candidate.word)
  const b = new Set(before)
  const a = new Set(after)
  const diff = {
    before_count: before.length,
    after_count: after.length,
    kept: after.filter((w) => b.has(w)).length,
    added: after.filter((w) => !b.has(w)),
    removed: before.filter((w) => !a.has(w)),
    order_changed: before.join('\n') !== after.join('\n'),
  }

  const card = result.scorecard
  const blocked =
    after.length === 0
      ? '빈 세트'
      : !card.passed || card.total < PASS_THRESHOLD
        ? `채점 미달 total=${card.total.toFixed(3)} blockers=${card.blockers.join('; ')}`
        : null

  const { data: vers, error: vErr } = await client.from('shared_word_sets').select('version').eq('slug', old.slug)
  if (vErr) throw new Error(`version 조회 실패: ${vErr.message}`)
  const nextVersion = Math.max(0, ...((vers ?? []) as { version: number }[]).map((v) => v.version)) + 1

  report.push({
    old_id: old.id,
    slug: old.slug,
    blueprint: blueprintId,
    next_version: nextVersion,
    status: blocked ? 'blocked' : 'ready',
    reason: blocked,
    scorecard: { total: card.total, passed: card.passed, blockers: card.blockers, warnings: card.warnings },
    diff,
  })
  if (blocked) continue

  const row = composedSetRow(result.set, card, { nextVersion, publishedAt: now })
  const words = toSharedWords(result.set, old.id).map(({ set_id: _ignored, ...w }) => w)
  entries.push({ oldId: old.id, slug: old.slug, nextVersion, row, words })
  console.info(`  ${old.slug}: ${before.length} → ${after.length} (유지 ${diff.kept} · 추가 ${diff.added.length} · 제거 ${diff.removed.length})`)
}

fs.writeFileSync(outJson, JSON.stringify({ generated_at: now, marker: 'c7_republish_20261112', sets: report }, null, 2) + '\n')
const header = `-- ${outSql}
-- R0 Cycle 7 — 컴포저(themed) 세트 새 버전 재생산. scripts/vcb/c7-themed-republish.mts 가 ${now} 에 생성(손으로 고치지 말 것).
-- NOT APPLIED — 전문·SHA-256 을 사용자가 승인한 뒤 한 번의 execute_sql 호출로 적용(H 블록과 같은 세션).
-- 세트 ${entries.length}건 · 드라이런 보고: ${outJson}
-- 롤백: docs/final/review/wordset-republish-20261112.sql 의 4번 블록(같은 표식 c7_republish_20261112).`
fs.writeFileSync(outSql, themedRepublishSql(entries, helpers, header))
console.info(`\n드라이런 보고 → ${outJson}\nSQL(미적용) → ${outSql}\nDB 에는 아무것도 쓰지 않았다.`)
