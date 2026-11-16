// scripts/textbook/_bank.mjs
//
// 교재 은행 스크립트(bank-*.mjs) 공용 — DB 접속 · 판단 함수 · 인자. 판단은 packages/.../textbook/bank-gate.ts 에 있다.
// 설계: vocaflow-csat-redesign-20261114/F1_DESIGN_bank-skeleton.md · 운영 절차: _f/BANK_RUNBOOK.md

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { loadEnv } from './volume-pool.mjs'

loadEnv()

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const gate = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/bank-gate.ts')).href)
export const { reviewDigest, checkDrainItem } = await import('@vocaflow/library-pipeline')

export const arg = (n) => {
  const i = process.argv.indexOf(`--${n}`)
  return i >= 0 ? process.argv[i + 1] : null
}
export const flag = (n) => process.argv.includes(`--${n}`)

export async function serviceDb() {
  const { createClient } = await import('@supabase/supabase-js')
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    console.error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 없다 (apps/web/.env.local)')
    process.exit(1)
  }
  return createClient(url, key, { auth: { persistSession: false } })
}

/** `.in()` 을 200개씩 끊어 끝까지 읽는다. */
export async function selectIn(db, table, columns, column, values) {
  const out = []
  for (let i = 0; i < values.length; i += 200) {
    const { data, error } = await db.from(table).select(columns).in(column, values.slice(i, i + 200))
    if (error) throw new Error(`${table}: ${error.message}`)
    out.push(...(data ?? []))
  }
  return out
}

export const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
export const writeJson = (p, v) => {
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n')
}

/** 실행 id 는 글자 · 숫자 · 하이픈만 — 파일 이름과 DB 값에 그대로 쓴다. */
export function requireRunId() {
  const run = arg('run')
  if (!run || !/^[A-Za-z0-9-]{3,64}$/.test(run)) {
    console.error('--run <실행 id>(글자 · 숫자 · 하이픈 3~64자)가 필요하다')
    process.exit(2)
  }
  return run
}
