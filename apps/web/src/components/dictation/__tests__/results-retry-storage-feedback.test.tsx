// apps/web/src/components/dictation/__tests__/results-retry-storage-feedback.test.tsx
// @vitest-environment node
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), useSearchParams: () => new URLSearchParams() }))
vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }))

import { DictationResultActions } from '../DictationResultsClient'

const retry = { textId: 'controlled-text' }
const from = '/text/controlled?mode=read&unit=2#s3'
const render = (failed: boolean, count = 2, callback: (() => void) | undefined = () => {}) => renderToString(
  <DictationResultActions retry={retry} from={from} missedCount={count} onRetryMissed={callback} retryFailed={failed} />,
)

describe('Missed retry preparation failure status', () => {
  it('associates one concise polite live-status with the existing explicit retry button', () => {
    const html = render(true)
    const button = html.match(/<button[^>]*data-testid="dictation-retry-missed"[^>]*>/)?.[0]
    expect(button).toContain('aria-describedby="dictation-retry-missed-status"')
    expect(button).not.toContain('disabled')
    expect(button).toContain('min-h-[44px]')
    expect(button).toContain('focus-visible:ring-2')
    const status = html.match(/<p[^>]*id="dictation-retry-missed-status"[^>]*>(.*?)<\/p>/)?.[0]
    expect(status).toContain('role="status"')
    expect(status).toContain('aria-live="polite"')
    expect(status).toContain('다시 받아쓰기를 준비하지 못했어요.')
    expect(status).toContain('지금 결과는 그대로 볼 수 있어요.')
    expect(status).toContain('다시 시도해 주세요.')
    expect(status).not.toContain('저장했')
    expect(status).toContain('break-keep')
  })

  it('has no stale message or association before failure or after a successful explicit retry', () => {
    const html = render(false)
    expect(html).not.toContain('dictation-retry-missed-status')
    expect(html).toContain('dictation-retry-missed')
    expect(html).toContain('한 번 더')
    expect(html).toContain('하던 학습으로 돌아가기')
    expect(html).toContain('href="/dictate/setup?text=controlled-text&amp;from=')
  })

  it('does not leak status when the current result has no retryable items', () => {
    expect(render(true, 0)).not.toContain('dictation-retry-missed')
  })

  it('does not leak status when no authorized retry action is provided', () => {
    const html = renderToString(<DictationResultActions retry={retry} from={null} missedCount={2} retryFailed />)
    expect(html).not.toContain('dictation-retry-missed')
  })
})
