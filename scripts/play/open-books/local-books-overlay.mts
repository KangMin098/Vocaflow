// scripts/play/open-books/local-books-overlay.mts
// 열리는 책 13차 — 아직 DB 에 넣지 않은 책 행(build-unit-fit.mts --rows-out)을 읽기 전용으로 덧씌운 Supabase 클라이언트.
//   library_books 를 id 로 읽는 질의(eq('id', x) · in('id', […]))만 가로채 계획 행을 돌려준다 — 나머지는 실제 DB 로 그대로.
//   계획(dry-run) 전용: 쓰기 메서드(insert·update·upsert·delete·rpc)는 막는다. 넣기 뒤에는 이 덧씌우기 없이 다시 계획한다.
import fs from 'node:fs'
import type { SupabaseClient } from '@supabase/supabase-js'

type Row = Record<string, unknown> & { id: string }
const WRITES = new Set(['insert', 'update', 'upsert', 'delete'])

export function loadLocalRows(files: string[]): Map<string, Row> {
  const m = new Map<string, Row>()
  for (const f of files) for (const r of (JSON.parse(fs.readFileSync(f, 'utf8')).rows as Row[])) m.set(r.id, r)
  return m
}

export function withLocalBooks(db: SupabaseClient, rows: Map<string, Row>): SupabaseClient {
  const fromBooks = () => {
    const calls: [string, unknown[]][] = []
    const run = async (mode: 'many' | 'single' | 'maybe') => {
      const eq = calls.find(([n, a]) => n === 'eq' && a[0] === 'id')?.[1][1] as string | undefined
      const inn = calls.find(([n, a]) => n === 'in' && a[0] === 'id')?.[1][1] as string[] | undefined
      const local = eq != null ? (rows.has(eq) ? [rows.get(eq)!] : []) : inn ? inn.filter((x) => rows.has(x)).map((x) => rows.get(x)!) : []
      const others = inn ? inn.filter((x) => !rows.has(x)) : null
      let real: Row[] = []
      if (!(eq != null && local.length) && !(inn && !others!.length)) {
        let q: any = db.from('library_books') // eslint-disable-line @typescript-eslint/no-explicit-any
        for (const [n, a] of calls) q = n === 'in' && a[0] === 'id' ? q.in('id', others) : q[n](...a)
        const { data, error } = await q
        if (error) return { data: null, error }
        real = (data ?? []) as Row[]
      }
      const all = [...local, ...real]
      if (mode === 'many') return { data: all, error: null }
      if (all.length === 1) return { data: all[0], error: null }
      if (!all.length && mode === 'maybe') return { data: null, error: null }
      return { data: null, error: { message: `행 ${all.length}개` } }
    }
    const b: Record<string, unknown> = {}
    const proxy: any = new Proxy(b, { // eslint-disable-line @typescript-eslint/no-explicit-any
      get(_t, k: string) {
        if (k === 'then') return (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => run('many').then(res, rej)
        if (k === 'single') return () => run('single')
        if (k === 'maybeSingle') return () => run('maybe')
        if (WRITES.has(k)) throw new Error(`계획 전용 덧씌우기: library_books ${k} 금지`)
        return (...a: unknown[]) => { calls.push([k, a]); return proxy }
      },
    })
    return proxy
  }
  return new Proxy(db, {
    get(t, k: string) {
      if (k === 'from') return (table: string) => {
        if (table === 'library_books') return fromBooks()
        const real: any = t.from(table) // eslint-disable-line @typescript-eslint/no-explicit-any
        return new Proxy(real, { get(rt, rk: string) { if (WRITES.has(rk)) throw new Error(`계획 전용 덧씌우기: ${table} ${rk} 금지`); const v = rt[rk]; return typeof v === 'function' ? v.bind(rt) : v } })
      }
      if (k === 'rpc' || k === 'storage') throw new Error(`계획 전용 덧씌우기: ${k} 금지`)
      const v = (t as any)[k] // eslint-disable-line @typescript-eslint/no-explicit-any
      return typeof v === 'function' ? v.bind(t) : v
    },
  }) as SupabaseClient
}
