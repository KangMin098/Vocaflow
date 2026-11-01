// output/claude-team/text-input-label-truthful-clear/harness/doubles/next-navigation.ts
// next/navigation 이중 — 읽기 모드 고정 · 이동은 기록만(실제 라우팅 없음).
const w = globalThis as unknown as { __nav: string[] }
w.__nav = w.__nav ?? []
const router = { push: (h: string) => w.__nav.push(h), replace: (h: string) => w.__nav.push(h), refresh: () => {}, back: () => {}, prefetch: () => {} }
export const useRouter = () => router
export const useSearchParams = () => new URLSearchParams('mode=read')
export const usePathname = () => '/text/new'
export const useParams = () => ({ id: 'T1' })
export const notFound = () => { throw new Error('notFound') }
export const redirect = (h: string) => { w.__nav.push(h) }
