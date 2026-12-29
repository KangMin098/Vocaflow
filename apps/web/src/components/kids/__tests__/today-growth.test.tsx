// apps/web/src/components/kids/__tests__/today-growth.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TodayGrowthStrip } from '../PlayGrowthTree'

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

describe('오늘 자란 것', () => {
  it('shows only the branches this course grew', async () => {
    await act(async () => root.render(<TodayGrowthStrip kinds={['listen', 'listen', 'trace']} />))
    expect([...host.querySelectorAll('li')].map(li => li.getAttribute('aria-label'))).toEqual(['Listen 2', 'Write 1'])
  })
  it('renders nothing for a course without mapped activities', async () => {
    await act(async () => root.render(<TodayGrowthStrip kinds={['mystery']} />))
    expect(host.innerHTML).toBe('')
  })
})
