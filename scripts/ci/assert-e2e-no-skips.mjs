#!/usr/bin/env node
// scripts/ci/assert-e2e-no-skips.mjs
// R0 스킵 게이트(VG-L3-D2-01 「스킵은 실패 처리」) — Playwright JSON 보고서를 읽어
//   · 전체 실행의 expected / skipped / failed / flaky 수를 명시적으로 출력하고
//   · 핵심 묶음(manifest 의 specs)의 각 파일이 1건 이상 실행 · skipped 0 · failed 0 인지 단언한다.
// 사용: node scripts/ci/assert-e2e-no-skips.mjs <report.json> [--core <manifest.json>] [--all]
//   --all  : 핵심 묶음 밖의 skip 도 실패로 처리한다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** 보고서의 모든 test 를 { file, title, status } 로 펼친다. status 는 Playwright 의 test.status(expected|skipped|unexpected|flaky). */
export function collectTests(report) {
  const out = []
  const walk = (suite, file) => {
    const f = suite.file ?? file
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        out.push({ file: path.basename(spec.file ?? f ?? ''), title: spec.title, status: t.status })
      }
    }
    for (const child of suite.suites ?? []) walk(child, f)
  }
  for (const s of report.suites ?? []) walk(s, s.file)
  return out
}

export function evaluate(report, coreSpecs, { all = false } = {}) {
  const tests = collectTests(report)
  const count = (list, st) => list.filter((t) => t.status === st).length
  const totals = {
    total: tests.length,
    expected: count(tests, 'expected'),
    skipped: count(tests, 'skipped'),
    failed: count(tests, 'unexpected'),
    flaky: count(tests, 'flaky'),
  }
  const errors = []
  const perSpec = []
  for (const spec of coreSpecs) {
    const mine = tests.filter((t) => t.file === spec)
    const row = { spec, total: mine.length, skipped: count(mine, 'skipped'), failed: count(mine, 'unexpected') }
    perSpec.push(row)
    if (row.total === 0) errors.push(`${spec}: 실행된 테스트 0건(누락 = 실패)`)
    if (row.skipped > 0) errors.push(`${spec}: skipped ${row.skipped}건`)
    if (row.failed > 0) errors.push(`${spec}: failed ${row.failed}건`)
  }
  if (all && totals.skipped > 0) errors.push(`전체 실행 skipped ${totals.skipped}건(--all)`)
  if (totals.failed > 0 && !errors.some((e) => e.includes('failed'))) errors.push(`전체 실행 failed ${totals.failed}건`)
  return { totals, perSpec, errors, ok: errors.length === 0 }
}

function main(argv) {
  const args = argv.slice(2)
  const reportPath = args.find((a) => !a.startsWith('--'))
  const coreIdx = args.indexOf('--core')
  const corePath = coreIdx >= 0 ? args[coreIdx + 1] : null
  if (!reportPath) {
    console.error('usage: assert-e2e-no-skips.mjs <report.json> [--core <manifest.json>] [--all]')
    return 2
  }
  if (!fs.existsSync(reportPath)) {
    console.error(`::error::보고서 없음: ${reportPath} — e2e 가 실행되지 않았다(미실행 = 실패)`)
    return 1
  }
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'))
  const coreSpecs = corePath ? JSON.parse(fs.readFileSync(corePath, 'utf8')).specs ?? [] : []
  const r = evaluate(report, coreSpecs, { all: args.includes('--all') })
  const t = r.totals
  console.log(`E2E 결과: total=${t.total} passed=${t.expected} skipped=${t.skipped} failed=${t.failed} flaky=${t.flaky}`)
  for (const p of r.perSpec) console.log(`  core ${p.spec}: total=${p.total} skipped=${p.skipped} failed=${p.failed}`)
  const coreSkipped = r.perSpec.reduce((n, p) => n + p.skipped, 0)
  console.log(`R0 core skip count = ${coreSkipped} (요구: 0)`)
  if (!r.ok) {
    for (const e of r.errors) console.error(`::error::${e}`)
    return 1
  }
  return 0
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv))
}
