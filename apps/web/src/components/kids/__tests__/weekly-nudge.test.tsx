// apps/web/src/components/kids/__tests__/weekly-nudge.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WeeklyNudgeToggle } from '../app/PlayApp'
import { configureWeeklyNudge, type WeeklyNudgeDriver } from '@/lib/play-device/weekly-nudge'

let host: HTMLDivElement, root: Root
const flush = async () => { for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve() }) }
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); configureWeeklyNudge(null) })
const button = () => host.querySelector<HTMLButtonElement>('button')

describe('weekly growth nudge toggle', () => {
  it('is hidden on the web (no device driver)', async () => {
    await act(async () => root.render(<WeeklyNudgeToggle />)); await flush()
    expect(button()).toBeNull()
  })
  it('turns on, reports denial, and turns off', async () => {
    let on = false
    const driver: WeeklyNudgeDriver = { isOn: async () => on, turnOn: vi.fn(async () => { on = true; return 'on' as const }), turnOff: vi.fn(async () => { on = false }) }
    configureWeeklyNudge(driver)
    await act(async () => root.render(<WeeklyNudgeToggle />)); await flush()
    expect(button()!.getAttribute('aria-pressed')).toBe('false')
    await act(async () => button()!.click()); await flush()
    expect(button()!.getAttribute('aria-pressed')).toBe('true')
    await act(async () => button()!.click()); await flush()
    expect(driver.turnOff).toHaveBeenCalled()
    driver.turnOn = async () => 'denied'
    await act(async () => button()!.click()); await flush()
    expect(host.textContent).toContain('기기 설정에서 알림을 허용')
  })
})
