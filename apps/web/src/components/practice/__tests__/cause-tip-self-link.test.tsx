// apps/web/src/components/practice/__tests__/cause-tip-self-link.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const nav = vi.hoisted(() => ({ pathname: '/practice/dcp' as string | null }))
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }))

import { CauseTip, isSelfCauseLink } from '../DcpPlayer'

describe('CauseTip 자기 순환 링크', () => {
  it('isSelfCauseLink: 같은 경로·하위 경로는 true, 다른 경로·pathname 없음은 false', () => {
    expect(isSelfCauseLink('/practice/dcp', '/practice/dcp')).toBe(true)
    expect(isSelfCauseLink('/practice/dcp?from=x', '/practice/dcp/')).toBe(true)
    expect(isSelfCauseLink('/practice/dcp', '/practice/dcp/session')).toBe(true)
    expect(isSelfCauseLink('/practice/dcp', '/practice/dcpx')).toBe(false)
    expect(isSelfCauseLink('/practice/dcp', '/library/articles/a/practice')).toBe(false)
    expect(isSelfCauseLink('/practice/dcp', null)).toBe(false)
  })

  it('/practice/dcp 에서 structure 는 tip 만 남고 링크 없음', () => {
    nav.pathname = '/practice/dcp'
    const html = renderToString(<CauseTip cause="structure" />)
    expect(html).toContain('연결어')
    expect(html).not.toContain('<a')
  })

  it('기사 연습 경로에서는 structure 링크 유지', () => {
    nav.pathname = '/library/articles/abc/practice'
    expect(renderToString(<CauseTip cause="structure" />)).toContain('href="/practice/dcp"')
  })

  it('/practice/dcp 에서도 vocab 링크는 유지', () => {
    nav.pathname = '/practice/dcp/session'
    expect(renderToString(<CauseTip cause="vocab" />)).toContain('href="/flashcard/play"')
  })
})
