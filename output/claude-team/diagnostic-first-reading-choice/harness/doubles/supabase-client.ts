// output/claude-team/diagnostic-first-reading-choice/harness/doubles/supabase-client.ts
// 전송 대역 — 실제 Supabase 로 나가지 않는다. 표마다 고정 응답을 돌려주고 쓰기 호출 수만 센다.
type Row = Record<string, unknown>
declare global {
  interface Window {
    __db: { insert: number; rpc: string[]; from: string[] }
    __questions: Record<string, Row[]>
    __tests: Row[]
  }
}
function chain(table: string) {
  let single = false
  const self: Record<string, unknown> = {}
  for (const k of ['select', 'eq', 'order', 'limit']) self[k] = () => self
  self.maybeSingle = () => { single = true; return self }
  self.single = () => { single = true; return self }
  self.insert = () => { window.__db.insert++; return self }
  self.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => {
    let data: unknown = null
    if (table === 'vrl_diagnostic_tests') data = window.__tests
    else if (table === 'vrl_diagnostic_questions') data = null
    else if (table === 'user_diagnostic_results') data = { id: 'r-double' }
    else if (table === 'vocaflow_levels') data = []
    else data = single ? null : []
    return Promise.resolve({ data, error: null }).then(ok, bad)
  }
  return self
}
let client: unknown = null
// 실제 브라우저 클라이언트처럼 한 개를 돌려준다(렌더마다 새 객체면 [supabase] 효과가 끝없이 돈다)
export function createClient() {
  return (client ??= {
    from(table: string) {
      window.__db.from.push(table)
      if (table === 'vrl_diagnostic_questions') {
        let testId = ''
        const c = chain(table)
        c.eq = (_k: string, v: string) => { testId = v; return c }
        c.then = (ok: (v: unknown) => unknown) =>
          Promise.resolve({ data: (window.__questions[testId] ?? []).map((q) => ({ ...q })), error: null }).then(ok)
        return c
      }
      return chain(table)
    },
    async rpc(name: string) {
      window.__db.rpc.push(name)
      if (name.startsWith('analyze_and_apply')) return { data: { estimated_v_level: 5, estimated_track_level: 4, confidence: 0.72 }, error: null }
      return { data: [], error: null }
    },
    auth: { getUser: async () => ({ data: { user: { id: 'user-a' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  })
}
