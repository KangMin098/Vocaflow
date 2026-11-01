// output/claude-team/diagnostic-first-reading-choice/harness/entry.tsx
// 실제 DiagnosticClient 를 시작 → 문항 → 제출 → 결과까지 그대로 돌린다. 인증 · 저장소 · 전송은 대역이다.
import { createRoot } from 'react-dom/client'

import { DiagnosticClient } from '@/components/diagnostic/DiagnosticClient'
import type { StoryAuthChange, StoryAuthSource } from '@/components/library/story/use-story-auth-guard'

declare global { interface Window { __auth: (userId: string | null) => void } }

const LONG = 'antidisestablishmentarianismcharacteristically'
window.__db = { insert: 0, rpc: [], from: [] }
window.__pushes = []
const t = (id: string, test_type: string, target_track_id: string | null) =>
  ({ id, name_ko: id, test_type, target_axis: 'v', target_track_id, question_count: 5, estimated_minutes: 2, description_ko: null })
window.__tests = [t('t-base', 'base_v_level', null), t('t-csat', 'track', 'csat_korean'), t('t-biz', 'track', 'business_english')]
const q = (id: string, word: string, i: number) => ({ id, word, target_v_level: 3, target_track_level: 3, display_order: i })
window.__questions = {
  't-csat': [q('a1', 'resilient', 1), q('a2', 'void', 2), q('a3', '   ', 3), q('a4', LONG, 4), q('a5', 'resilient', 5)],
  't-biz': [q('b1', 'ephemeral', 1), q('b2', 'context', 2)],
  't-base': [q('c1', 'alpha', 1), q('c2', 'bravo', 2)],
}

let listener: ((c: StoryAuthChange) => void) | null = null
let current: string | null = 'user-a'
const auth: StoryAuthSource = {
  subscribe(l) { listener = l; return () => { listener = null } },
  currentUserId: async () => current,
  testOnlyKnownUserId: () => current,
}
window.__auth = (u) => { current = u; listener?.({ event: 'SIGNED_IN', userId: u }) }
const mem = new Map<string, string>()
const kv = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v) }, removeItem: (k: string) => { mem.delete(k) } }

createRoot(document.getElementById('root')!).render(
  <DiagnosticClient viewerId="user-a" authSource={auth} storage={kv} now={() => Date.parse('2026-11-01T00:00:00Z')} />,
)
