#!/usr/bin/env node
// scripts/textbook/level-scale-check.mjs
//
// 교재 수준 눈금 스냅샷(`packages/library-pipeline/src/textbook/level-scale.snapshot.json`)을
// DB `vocaflow_levels` 와 대조한다. **읽기만 한다.** 다르면 차이를 찍고 exit 1.
//   node scripts/textbook/level-scale-check.mjs           # 대조
//   node scripts/textbook/level-scale-check.mjs --write   # 스냅샷 다시 생성(파일만 고친다)

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { serviceDb, flag } from './_bank.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SNAP = path.join(ROOT, 'packages/library-pipeline/src/textbook/level-scale.snapshot.json')

const db = await serviceDb()
const { data, error } = await db
  .from('vocaflow_levels')
  .select('level, korean_school, kr_reality_line, kr_advanced_line')
  .gte('level', 0)
  .lte('level', 8)
  .order('level')
if (error) {
  console.error('vocaflow_levels 를 못 읽었다:', error.message)
  process.exit(2)
}
const rows = data.map((r) => ({
  level: r.level,
  koreanSchool: r.korean_school,
  reality: r.kr_reality_line,
  advanced: r.kr_advanced_line,
}))

if (flag('write')) {
  const snap = JSON.parse(fs.readFileSync(SNAP, 'utf8'))
  snap.rows = rows
  snap.measuredOn = new Date().toISOString().slice(0, 10)
  fs.writeFileSync(SNAP, JSON.stringify(snap, null, 2) + '\n')
  console.log(`스냅샷을 다시 썼다 — ${rows.length}행`)
  process.exit(0)
}

const snap = JSON.parse(fs.readFileSync(SNAP, 'utf8'))
const diffs = []
for (const r of rows) {
  const s = snap.rows.find((x) => x.level === r.level)
  for (const k of ['koreanSchool', 'reality', 'advanced']) {
    if (!s || s[k] !== r[k]) diffs.push(`V${r.level} ${k}: 스냅샷 ${s?.[k] ?? '없음'} ≠ DB ${r[k]}`)
  }
}
if (snap.rows.length !== rows.length) diffs.push(`행 수: 스냅샷 ${snap.rows.length} ≠ DB ${rows.length}`)
if (diffs.length) {
  console.error(diffs.join('\n'))
  process.exit(1)
}
console.log(`일치 — V1~V8 ${rows.length}행 (스냅샷 ${snap.measuredOn})`)
