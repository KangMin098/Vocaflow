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

/**
 * `.in()` 을 100개씩 끊어 **끝까지** 읽는다.
 * PostgREST 는 한 응답을 1,000행에서 자른다 — 값 하나에 행이 여럿인 표(글 → 문항 · 문항 → 검수)는 묶음 하나가 1,000행을 넘는다
 * (시범에서 글 200편의 문항을 물어 조용히 잘렸다). 그래서 묶음마다 쪽을 넘겨 읽는다.
 *   key: 쪽 넘김의 차례를 정하는 유일 열(기본 'id'). 유일 열이 없는 표는 key = null — 그때는 묶음이 1,000행에 닿으면 멈춘다(조용히 자르지 않는다).
 */
export const SELECT_PAGE = 1000
export async function selectIn(db, table, columns, column, values, key = 'id') {
  const out = []
  for (let i = 0; i < values.length; i += 100) {
    const part = values.slice(i, i + 100)
    // 쪽 넘김은 OFFSET 이 아니라 열쇠(key > 마지막 값)로 — 뒤 쪽이 앞을 다시 훑지 않는다(offset-paging-budget).
    const cols = !key || columns === '*' || columns.split(',').some((c) => c.trim() === key) ? columns : `${columns}, ${key}`
    let last = null
    for (;;) {
      let q = db.from(table).select(cols).in(column, part).limit(SELECT_PAGE)
      if (key) q = last == null ? q.order(key) : q.order(key).gt(key, last)
      const { data, error } = await q
      if (error) throw new Error(`${table}: ${error.message}`)
      out.push(...(data ?? []))
      if ((data?.length ?? 0) < SELECT_PAGE) break
      if (!key) throw new Error(`${table}: 한 묶음이 ${SELECT_PAGE}행에 닿았다 — 유일 열(key)을 줘 쪽을 넘겨 읽는다`)
      last = data[data.length - 1][key]
    }
  }
  return out
}

/** 검수 파일의 문항 가운데 지적문 · 확인 기록이 깨진(한글 0자) 것의 id. */
export const brokenReviewItems = (file) => (file?.items ?? []).filter((it) => gate.reviewTextBroken({ checked: it.checked, findings: it.findings })).map((it) => it.id)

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
