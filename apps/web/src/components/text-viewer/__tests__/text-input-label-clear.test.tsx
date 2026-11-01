// apps/web/src/components/text-viewer/__tests__/text-input-label-clear.test.tsx
// T-0343 — 본문 입력란: 보이는 이름표 · 최소 글자 설명 연결, 거짓 「자동 감지: 영어」 제거, 지우기 단추 44px · 보이는 초점.
// node 환경(renderToString) — 이름표 누름 초점 · 지우기 뒤 초점 복귀 · 콜백 1회는 격리 하네스(output/claude-team/text-input-label-truthful-clear)가 실제 브라우저로 본다.
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { CONTENT_MAX, TextInput } from '../TextInput'

const render = (value: string, extra: Record<string, unknown> = {}) =>
  renderToString(<TextInput value={value} onChange={vi.fn()} onClear={vi.fn()} {...extra} />)

describe('TextInput 이름표 · 안내 · 지우기', () => {
  it('id · describedBy 를 주면 textarea 에 그대로 연결된다(이름 aria-label 은 유지)', () => {
    const html = render('', { id: 'text-content', describedBy: 'text-content-min' })
    expect(html).toMatch(/<textarea[^>]*id="text-content"/)
    expect(html).toMatch(/<textarea[^>]*aria-describedby="text-content-min"/)
    expect(html).toContain('aria-label="학습할 본문"')
  })
  it('주지 않으면 id · aria-describedby 없음(다른 호출자 그대로)', () => {
    const html = render('')
    expect(html).not.toMatch(/<textarea[^>]* id=/)
    expect(html).not.toContain('aria-describedby')
  })
  it('언어를 판정하지 않는다 — 한국어만 넣어도 「자동 감지: 영어」 는 없고 사실인 안내만', () => {
    for (const v of ['', '안녕하세요 반갑습니다', 'The quick brown fox']) {
      const html = render(v)
      expect(html).not.toContain('자동 감지')
      expect(html).toContain('영어로 된 글을 넣어 주세요')
    }
  })
  it('지우기 단추: 값이 있을 때만 · 44px · 보이는 초점 · 아이콘 숨김', () => {
    expect(render('')).not.toContain('지우기')
    const html = render('hello')
    const btn = html.match(/<button[^>]*>.*?지우기<\/button>/)?.[0] ?? ''
    expect(btn).toContain('min-h-11')
    expect(btn).toContain('min-w-11')
    expect(btn).toContain('focus-visible:outline-2')
    expect(btn).toContain('aria-hidden="true"')
  })
  it('50,000자 상한 · 절단 없음 · 개수 그대로', () => {
    const long = 'a '.repeat(CONTENT_MAX)
    const html = render(long)
    expect(html).not.toMatch(/<textarea[^>]*maxlength/i)
    expect(html).toContain('role="alert"')
    expect(html).toContain(`${CONTENT_MAX.toLocaleString()}`)
    expect(render('one two three')).toMatch(/>3<\/span> 단어/)
  })
})
