// apps/web/src/lib/csat/method/__tests__/ledger-client-graph.ts
//
// 정적 import 그래프 — 'use client' 조각에서 원장 원본(criteria.json · lure-names.json)에 닿는 경로를 센다(#16).
//   type-only import 는 번들에 실리지 않으므로 뺀다. node_modules · 테스트 파일은 보지 않는다.
import fs from 'node:fs'
import path from 'node:path'

export const SRC = path.resolve(__dirname, '../../../..')
const TARGET = /method[\\/]ledger[\\/](criteria|lure-names)\.json$/
const RE = /(?:^|\n)\s*(import|export)\s+(type\s+)?(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/g

const cache = new Map<string, string[]>()
function resolve(from: string, spec: string): string | null {
  let b: string
  if (spec.startsWith('@/')) b = path.join(SRC, spec.slice(2))
  else if (spec.startsWith('.')) b = path.resolve(path.dirname(from), spec)
  else return null
  for (const c of [b, `${b}.ts`, `${b}.tsx`, path.join(b, 'index.ts'), path.join(b, 'index.tsx')]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c
  return null
}
export function depsOf(f: string): string[] {
  const hit = cache.get(f)
  if (hit) return hit
  const out: string[] = []
  if (!f.endsWith('.json')) {
    const s = fs.readFileSync(f, 'utf8')
    for (const m of s.matchAll(RE)) {
      if (m[2]) continue
      const r = resolve(f, m[3])
      if (r) out.push(r)
    }
  }
  cache.set(f, out)
  return out
}
export const isClient = (f: string) => /\.tsx?$/.test(f) && /^(?:\s*\/\/[^\n]*\n|\s*\n)*\s*['"]use client['"]/.test(fs.readFileSync(f, 'utf8'))

const reachMemo = new Map<string, boolean>()
export function reaches(f: string, stack = new Set<string>()): boolean {
  const m = reachMemo.get(f)
  if (m !== undefined) return m
  if (TARGET.test(f)) return true
  if (stack.has(f)) return false
  stack.add(f)
  const v = depsOf(f).some((d) => reaches(d, stack))
  stack.delete(f)
  reachMemo.set(f, v)
  return v
}

/** 진입 서버 파일에서 닿는 'use client' 경계 → 그 아래(클라이언트 조각) 파일 중 원장에 닿는 클라이언트 파일 */
export function clientOffendersFrom(entryRel: string): string[] {
  const entry = path.join(SRC, entryRel)
  const seen = new Set<string>()
  const clients = new Set<string>()
  const st = [entry]
  while (st.length) {
    const f = st.pop() as string
    if (seen.has(f)) continue
    seen.add(f)
    if (f !== entry && isClient(f)) { clients.add(f); continue }
    for (const d of depsOf(f)) st.push(d)
  }
  // 클라이언트 경계 아래 전부(클라이언트 조각)
  const inChunk = new Set<string>()
  const q = [...clients]
  while (q.length) {
    const f = q.pop() as string
    if (inChunk.has(f)) continue
    inChunk.add(f)
    for (const d of depsOf(f)) q.push(d)
  }
  return [...inChunk].filter((f) => /\.tsx?$/.test(f) && reaches(f)).map((f) => path.relative(SRC, f).split(path.sep).join('/')).sort()
}

/** 저장소 전체 'use client' 중 원장에 닿는 파일 */
export function allClientOffenders(): string[] {
  const files: string[] = []
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) { if (e.name !== '__tests__' && e.name !== 'node_modules') walk(p) }
      else if (/\.tsx?$/.test(e.name) && !/\.test\./.test(e.name)) files.push(p)
    }
  }
  walk(SRC)
  return files.filter((f) => isClient(f) && reaches(f)).map((f) => path.relative(SRC, f).split(path.sep).join('/')).sort()
}
