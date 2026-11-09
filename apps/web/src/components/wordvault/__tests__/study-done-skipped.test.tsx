// apps/web/src/components/wordvault/__tests__/study-done-skipped.test.tsx
// 적용 없이 ACK된(skipped) 평가는 완료 화면에서 저장으로도, 다시 보낼 평가로도 세지 않는다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }) }))

import { StudyDoneScreen, type StudyAckView } from '@/components/wordvault/WordVaultStudyClient'

const render = (ack: StudyAckView) =>
  renderToStaticMarkup(
    <StudyDoneScreen count={2} screenName="복습" backHref="/wordvault" mapBack={null} source={null} ack={ack} onRetry={() => {}} />,
  )

describe('StudyDoneScreen — skipped 평가', () => {
  it('모두 skipped/ACK면 다시 보내기 단추 없이 연습으로만 남는다고 말한다', () => {
    const html = render({ phase: 'unconfirmed', total: 2, acked: 1, remaining: 1, skipped: 1, retrying: false, canRetry: false })
    expect(html).toContain('1개는 단어장에 없는 단어라 복습 일정에 저장되지 않았어요')
    expect(html).not.toContain('다시 보내기')
    expect(html).not.toContain('원래 평가 그대로 보낼 수 있어요')
    expect(html).not.toContain('모두 저장됐어요')
  })
  it('captureIncomplete + skipped만 남아도 「보낸 평가는 저장됐어요」라 하지 않는다', () => {
    const html = render({ phase: 'unconfirmed', total: 2, acked: 1, remaining: 1, skipped: 1, retrying: false, canRetry: false, captureIncomplete: true })
    expect(html).not.toContain('저장됐어요.')
    expect(html).toContain('저장을 아직 확인하지 못했어요')
  })
  it('skipped와 미확인이 섞이면 단추 개수는 다시 보낼 평가만 센다', () => {
    const html = render({ phase: 'unconfirmed', total: 3, acked: 1, remaining: 2, skipped: 1, retrying: false, canRetry: true })
    expect(html).toContain('남은 평가 1개 다시 보내기')
  })
})
