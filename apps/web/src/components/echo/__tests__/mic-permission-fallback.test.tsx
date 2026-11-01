// apps/web/src/components/echo/__tests__/mic-permission-fallback.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { dictationRetryHref } from '@/lib/dictation/return'
import type { EchoError } from '@/lib/echo/echo-error'

import { MicPermissionGate } from '../MicPermissionGate'

const error: EchoError = { kind: 'mic', title: '마이크를 찾지 못했어요', message: '연결된 마이크를 확인해 주세요.' }
const source = dictationRetryHref({ textId: 'text-a' }, '/text/text-a?mode=read')
const render = (href?: string, failure: EchoError | null = error) => renderToStaticMarkup(<MicPermissionGate onGrant={() => undefined} error={failure} dictationHref={href} />)

describe('actual microphone gate source continuation', () => {
  it('links to the supplied current-text setup with its encoded Reader return', () => {
    const html = render(source)
    expect(html).toContain(`href="${source.replaceAll('&', '&amp;')}"`)
    expect(html).toContain('이 글로 받아쓰기 준비')
    expect(html).not.toContain('같은 문장')
    expect(html).toContain('min-h-[44px]')
    expect(html).toContain('focus-visible:ring-2')
  })

  it('does not show an alternative without an actual microphone error', () => {
    const html = render(source, null)
    expect(html).not.toContain('href=')
    expect(html).not.toContain('받아쓰기 준비')
    expect(html).toContain('마이크 사용 허용')
    expect(html).not.toContain('새로고침')
  })

  it.each([
    undefined, '', '/dictate', '/dictate/setup', '/dictate/setup?text=',
    '/dictate/setup?set=set-a', '/dictate/setup?text=a&text=b',
    '/dictate/setup?text=a&unknown=b', '/dictate/setup?text=a#from',
    '/dictate/setup?text=a&from=%2Fdictate',
    '/dictate/setup?text=a&from=https%3A%2F%2Fevil.example',
    '/dictate/setup?text=a&from=%2Ftext%2Fa&from=%2Ftext%2Fb',
    'https://evil.example/dictate/setup?text=a', '//evil.example/dictate/setup?text=a',
    '/\\evil.example/dictate/setup?text=a', '/dictate/setup?text=a\n',
  ])('uses honest generic preparation for missing or invalid source %s', (href) => {
    const html = render(href)
    expect(html).toContain('href="/dictate"')
    expect(html).toContain('받아쓰기 준비')
    expect(html).not.toContain('이 글로 받아쓰기 준비')
    expect(html).not.toContain('같은 문장')
    expect(html).not.toContain('href="https:')
    expect(html).not.toContain('href="//')
  })

  it('preserves permission retry, explicit reload and the existing privacy explanation without invoking grant', () => {
    const onGrant = vi.fn()
    const html = renderToStaticMarkup(<MicPermissionGate onGrant={onGrant} error={error} dictationHref={source} />)
    expect(html).toContain('다시 시도')
    expect(html).toContain('새로고침')
    expect(html).toContain('data-echo-privacy')
    expect(html).toContain('서버로 올리지 않아요')
    expect(onGrant).not.toHaveBeenCalled()
  })
})
