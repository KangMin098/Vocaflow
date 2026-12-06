// apps/web/src/lib/csat/method/__tests__/ledger-entries.test.ts
//
// 들머리 사본(ledger/entries.json)이 원장(criteria.json → getCriteria.entry)과 같다 — 원장이 바뀌면 여기서 걸린다.
//   다시 뽑기: UPDATE_LEDGER_ENTRIES=1 pnpm exec vitest run src/lib/csat/method/__tests__/ledger-entries.test.ts
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { ACTIVE_LEDGER, getCriteria } from '../ledger'
import { entryLineOf } from '../entry-lines'

const FILE = path.join(__dirname, '../ledger/entries.json')

describe('들머리 사본', () => {
  const want = Object.fromEntries(Object.keys(ACTIVE_LEDGER?.types ?? {}).flatMap((t) => {
    const e = getCriteria(t)?.entry
    return e ? [[t, e]] : []
  }))
  if (process.env.UPDATE_LEDGER_ENTRIES === '1') {
    const cur = JSON.parse(fs.readFileSync(FILE, 'utf8')) as { _note: string }
    fs.writeFileSync(FILE, `${JSON.stringify({ _note: cur._note, entries: want }, null, 2)}\n`)
  }
  it('원장 들머리와 글자까지 같다', () => {
    for (const [t, e] of Object.entries(want)) expect(entryLineOf(t)).toBe(e)
    const got = JSON.parse(fs.readFileSync(FILE, 'utf8')) as { entries: Record<string, string> }
    expect(Object.keys(got.entries).sort()).toEqual(Object.keys(want).sort())
  })
})
