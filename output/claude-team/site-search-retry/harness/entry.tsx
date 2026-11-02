// output/claude-team/site-search-retry/harness/entry.tsx
// 실제 SearchButton → SearchDialog. /api/search 는 window.fetch 대역이 window.__script 순서대로 답한다(지연 · 실패 · 성공).
import { createRoot } from 'react-dom/client'
import { SearchButton } from '@/components/marketing/site/SearchDialog'
type Step = { status: number; delay: number; body?: unknown }
declare global { interface Window { __script: Step[]; __requests: string[]; __aborted: number } }
window.__requests = []; window.__aborted = 0; window.__script = []
const empty = { pages: [], books: [], words: [], videos: [] }
;(window as unknown as { __groups: unknown }).__groups = empty
window.fetch = ((url: string, init?: { signal?: AbortSignal }) => {
  window.__requests.push(String(url))
  const step = window.__script.shift() ?? { status: 200, delay: 30, body: { q: 'x', groups: empty, partial: [] } }
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(new Response(JSON.stringify(step.body ?? {}), { status: step.status, headers: { 'content-type': 'application/json' } })), step.delay)
    init?.signal?.addEventListener('abort', () => { clearTimeout(t); window.__aborted++; reject(Object.assign(new Error('aborted'), { name: 'AbortError' })) })
  })
}) as typeof fetch
createRoot(document.getElementById('root')!).render(<main className="p-6"><SearchButton /></main>)
