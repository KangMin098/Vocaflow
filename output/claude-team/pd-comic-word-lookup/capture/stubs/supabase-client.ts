// output/claude-team/pd-comic-word-lookup/capture/stubs/supabase-client.ts — harness stand-in: lookup_word_meaning answers from window.__lookup (queue), counts calls
type Answer = { data: unknown; error: unknown } | 'reject'
export function createClient() {
  return {
    rpc: (_fn: string, args: { p_surface: string }) => {
      const w = window as unknown as { __lookup: Answer[]; __calls: string[] }
      w.__calls.push(args.p_surface)
      const a = w.__lookup.shift() ?? { data: null, error: null }
      return a === 'reject' ? Promise.reject(new Error('network')) : Promise.resolve(a)
    },
  }
}
