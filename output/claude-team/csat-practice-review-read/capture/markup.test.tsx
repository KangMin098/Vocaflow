// output/claude-team/csat-practice-review-read/capture/markup.test.tsx — T-0485 renders the real practice page (review read rejected) for the PC capture.
// CsatShell and ClaimPractice are stand-ins (layout frame / placeholder block); the notice under test is the real page output.
import { writeFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { it, vi } from 'vitest'
vi.mock('next/navigation', () => ({ notFound: vi.fn(), redirect: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'learner' } } }) } }) }))
vi.mock('@/lib/auth/require-admin', () => ({ getAdminUser: async () => null }))
vi.mock('@/lib/csat/rail-data', () => ({ railExams: async () => [] }))
vi.mock('@/components/csat/home/CsatShell', () => ({ CsatShell: ({ children }: { children: unknown }) => <main className="min-h-dvh bg-[var(--bg2)] py-6">{children as never}</main> }))
vi.mock('@/components/knowledge/ClaimPractice', () => ({ ClaimPractice: () => <section className="mx-auto max-w-[960px] rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-6"><h2 className="font-display text-[16px] font-[700]">주장과 근거 연습</h2><button type="button" id="practice-first" className="mt-3 inline-flex min-h-[44px] items-center rounded-[var(--r-sm)] border border-[var(--bd)] px-4">문장 번호 고르기</button></section> }))
vi.mock('@/lib/knowledge/practice-server', () => ({
  loadPracticePool: async () => [{ itemId: '2022#20', phase: 'practice', kind: 'annotated', examLabel: '2022', no: 20 }],
  practiceReservation: async () => ({ status: 'ok', reserved: new Set() }),
  loadMyAttempts: async () => [], loadMyReviewSessions: async () => { throw new Error('controlled') }, loadReviewResolvers: async () => [],
}))
import PracticePage from '../../../../apps/web/src/app/(app)/csat/practice/[slug]/page'
it('markup', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  writeFileSync('D:/workspace/vocaflow-csat-review-read/output/claude-team/csat-practice-review-read/capture/markup.html', renderToStaticMarkup(await PracticePage({ params: { slug: 'claim-support' }, searchParams: { focus: 'claim' } })))
})
