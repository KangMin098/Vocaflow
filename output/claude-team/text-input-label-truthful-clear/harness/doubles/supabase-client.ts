// output/claude-team/text-input-label-truthful-clear/harness/doubles/supabase-client.ts
// Supabase 브라우저 클라이언트 이중 — 인증 없음(비로그인) · 모든 질의는 빈 결과 · 쓰기는 기록(실제 네트워크 · DB 없음).
// 사전 RPC(lookup_word_meaning)만 하네스가 정한 응답(성공 · 지연 · 실패)을 돌려준다.
type Res = { data: unknown; error: { message: string } | null; count?: number }
const w = globalThis as unknown as {
  __db: { rpc: Array<{ fn: string; args: unknown }>; writes: string[]; selects: string[] }
  __lookupMode: 'ok' | 'fail' | 'slow'
}
w.__db = w.__db ?? { rpc: [], writes: [], selects: [] }
w.__lookupMode = w.__lookupMode ?? 'ok'
const empty: Res = { data: null, error: null, count: 0 }
function chain(table: string): unknown {
  const p: unknown = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === 'then') return (res: (v: Res) => void) => res(empty)
      if (prop === 'insert' || prop === 'update' || prop === 'upsert' || prop === 'delete') {
        return () => { w.__db.writes.push(`${table}.${String(prop)}`); return p }
      }
      return () => p
    },
  })
  return p
}
const client = {
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  from: (t: string) => { w.__db.selects.push(t); return chain(t) },
  rpc: (fn: string, args: { p_surface?: string }) => {
    w.__db.rpc.push({ fn, args })
    if (fn !== 'lookup_word_meaning') return chain(`rpc:${fn}`)
    const row = { found: true, surface: args.p_surface, resolved_word: args.p_surface?.toLowerCase(), meaning_ko: `${args.p_surface} 뜻(이중)`, pos: 'noun', cefr_level: 'B1', v_level: 3, example_en: null, match_via: 'exact', word_register: null, lang: 'en' }
    if (w.__lookupMode === 'fail') return Promise.resolve({ data: null, error: { message: 'double failure' } })
    if (w.__lookupMode === 'slow') return new Promise((r) => setTimeout(() => r({ data: [row], error: null }), 60000))
    return Promise.resolve({ data: [row], error: null })
  },
  channel: () => ({ on() { return this }, subscribe() { return this }, unsubscribe() {} }),
  removeChannel: () => {},
  storage: { from: () => chain('storage') },
}
export function createClient() { return client }
