// output/claude-team/dcp-practice-read/capture/markup.test.tsx — T-0475 renders the real /practice/dcp page (unavailable) for the PC capture
import { writeFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { it, vi } from 'vitest'
vi.mock('@/lib/learner/dcp-actions', () => ({ fetchDcpPracticeItems: async () => ({ active: false, items: [], steered: false, doneToday: false, unavailable: true }) }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
import DcpPracticePage from '../../../../apps/web/src/app/(main)/practice/dcp/page'
it('markup', async () => {
  writeFileSync('D:/workspace/vocaflow-dcp-practice-read/output/claude-team/dcp-practice-read/capture/markup.html', renderToStaticMarkup(await DcpPracticePage({ searchParams: { from: '/practice' } })))
})
