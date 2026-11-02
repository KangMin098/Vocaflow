// apps/web/src/components/marketing/site/__tests__/search-dialog-retry.test.tsx
// @vitest-environment node
// T-0499 — 사이트 검색 실패에 명시적 「다시 검색」: 같은 검색어를 한 번 다시, 진행 중 누름 무시, 안내 · 단추 유지(초점), 성공 때만 지움.
// 실제 대화상자 조립 · 초점 · 늦은 응답은 file:// 브라우저 하네스(output/claude-team/site-search-retry/harness)가 잰다.
import fs from 'node:fs'
import path from 'node:path'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { SearchErrorRetry } from '../SearchDialog'

const src = fs.readFileSync(path.resolve(__dirname, '../SearchDialog.tsx'), 'utf8')

describe('SearchDialog retry', () => {
  it('(a) the error state has a type=button 다시 검색 (44px, focus ring) next to the honest message', () => {
    const html = renderToString(<SearchErrorRetry retrying={false} onRetry={() => {}} />)
    expect(html).toContain('지금 검색을 불러오지 못했어요.')
    const btn = html.match(/<button[^>]*data-testid="search-retry"[^>]*>/)?.[0] ?? ''
    expect(btn).toContain('type="button"')
    expect(btn).toContain('min-h-[44px]')
    expect(btn).toContain('focus-visible:outline')
    expect(btn).not.toContain('aria-busy="')
    expect(html).toContain('다시 검색')
  })

  it('(b) one retry per press; presses while retrying are ignored; the button stays mounted (busy)', () => {
    const onRetry = vi.fn()
    const btn = (el: ReactElement) => (el.props as { children: ReactElement[] }).children[1] as ReactElement<{ onClick: () => void }>
    btn(SearchErrorRetry({ retrying: false, onRetry }) as ReactElement).props.onClick()
    expect(onRetry).toHaveBeenCalledTimes(1)
    const busy = SearchErrorRetry({ retrying: true, onRetry }) as ReactElement
    btn(busy).props.onClick(); btn(busy).props.onClick()
    expect(onRetry).toHaveBeenCalledTimes(1)
    const html = renderToString(busy)
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('aria-disabled="true"')
  })

  it('(c/d) composition: retry re-runs the same q via an attempt counter, keeps the error mounted while retrying, success replaces it', () => {
    expect(src).toMatch(/\}, \[q, attempt\]\)/)
    expect(src).toMatch(/if \(retryRun\.current\) \{\s*retryRun\.current = false\s*\} else \{\s*setState\(\{ kind: 'loading' \}\)/)
    expect(src).toMatch(/setState\(\{ kind: 'done', q: j\.q/)
    expect(src).toMatch(/setState\(\{ kind: 'error', retrying: false \}\)/)
    expect(src).toMatch(/<SearchErrorRetry retrying=\{state\.retrying\} onRetry=\{retry\} \/>/)
  })

  it('(c) Enter in the input while in the error state retries; no auto retry exists', () => {
    expect(src).toMatch(/if \(e\.key === 'Enter' && state\.kind === 'error'\) \{ e\.preventDefault\(\); retry\(\) \}/)
    expect(src).not.toMatch(/setInterval/)
  })

  it('(e) a new q aborts the in-flight request (existing AbortController in cleanup stays)', () => {
    expect(src).toMatch(/return \(\) => \{ clearTimeout\(t\); ctl\.abort\(\) \}/)
    expect(src).toMatch(/if \(\(e as Error\)\.name !== 'AbortError'\)/)
  })
})
