// apps/web/src/components/kids/__tests__/kids-home-dock.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { KidsHomeDock, type KidsHomeDockProps } from '../KidsHomeDock'
import type { KidsCourse } from '../contracts'

const page = { image: '/kids/media/curriculum/colors.webp', imageAlt: '그림책 장면', audio: '/kids/media/curriculum/colors.wav', words: [], hotspots: [] }
const course: KidsCourse = { id: 'fixture', revision: '1', title: 'Fixture', welcomeAudio: '/welcome.wav', completeAudio: '/complete.wav', activities: [{ id: 'book', kind: 'book', instruction: '읽어요', instructionAudio: '/book.wav', pages: [page] }] }
let root: Root | null = null, host: HTMLDivElement
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
function props(overrides: Partial<KidsHomeDockProps> = {}): KidsHomeDockProps { return { course, onBook: vi.fn(), onRoom: vi.fn(), onAdult: vi.fn(), rewardsEnabled: true, ...overrides } }
async function render(value: KidsHomeDockProps) {
  if (!root) { host = document.createElement('div'); document.body.append(host); root = createRoot(host) }
  await act(async () => root!.render(<KidsHomeDock {...value} />))
}
function button(label: string) { const value = host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`); if (!value) throw new Error(`Missing ${label}`); return value }
afterEach(async () => { if (root) await act(async () => root!.unmount()); root = null; host?.remove(); vi.restoreAllMocks() })

describe('Kids home picture navigation', () => {
  it('uses the supplied first book picture with three native, named controls and no visible copy', async () => {
    await render(props())
    expect(host.querySelectorAll('.kids-home-nav .kids-button')).toHaveLength(3)
    expect([...host.querySelectorAll('button')].every(item => item.type === 'button')).toBe(true)
    expect(button('그림책 다시 읽기').querySelector('img')?.getAttribute('src')).toBe(page.image)
    expect(button('그림책 다시 읽기').querySelector('img')?.getAttribute('alt')).toBe('')
    expect(button('핍의 방 꾸미기').querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(button('보호자 안내')).toBeTruthy()
    expect(host.textContent).toBe('')
  })
  it('dispatches only the chosen destination without automatic audio or progress callbacks', async () => {
    const value = props(); await render(value)
    await act(async () => button('그림책 다시 읽기').click())
    expect(value.onBook).toHaveBeenCalledOnce(); expect(value.onRoom).not.toHaveBeenCalled(); expect(value.onAdult).not.toHaveBeenCalled()
    await act(async () => button('핍의 방 꾸미기').click())
    expect(value.onRoom).toHaveBeenCalledOnce(); expect(value.onBook).toHaveBeenCalledOnce()
    await act(async () => button('보호자 안내').click())
    expect(value.onAdult).toHaveBeenCalledOnce()
  })
  it('keeps the preview name when the room wallet is disabled', async () => {
    await render(props({ rewardsEnabled: false }))
    expect(button('핍의 방 미리보기').disabled).toBe(false)
    expect(host.querySelector('[aria-label="핍의 방 꾸미기"]')).toBeNull()
  })
  it.each([null, { ...course, activities: [] }, { ...course, activities: [{ ...course.activities[0], kind: 'book' as const, pages: [] }] }])('disables unavailable books while leaving room and guardian available', async unavailable => {
    const value = props({ course: unavailable }); await render(value)
    expect(button('그림책 다시 읽기').disabled).toBe(true)
    await act(async () => button('그림책 다시 읽기').click())
    expect(value.onBook).not.toHaveBeenCalled()
    expect(button('핍의 방 꾸미기').disabled).toBe(false); expect(button('보호자 안내').disabled).toBe(false)
  })
  it('preserves the parent time-limit guard and updates when it clears', async () => {
    const value = props({ bookDisabled: true }); await render(value)
    await act(async () => button('그림책 다시 읽기').click())
    expect(value.onBook).not.toHaveBeenCalled()
    await render({ ...value, bookDisabled: false })
    await act(async () => button('그림책 다시 읽기').click())
    expect(value.onBook).toHaveBeenCalledOnce()
  })
  it('keeps the book action usable after image failure and renders a new actual cover on course change', async () => {
    const value = props(); await render(value)
    await act(async () => host.querySelector('img')!.dispatchEvent(new Event('error')))
    expect(host.querySelector('img')).toBeNull()
    expect(button('그림책 다시 읽기').querySelector('svg')).not.toBeNull()
    expect(button('그림책 다시 읽기').disabled).toBe(false)
    const nextPage = { ...page, image: '/kids/media/curriculum/animals.webp' }
    await render({ ...value, course: { ...course, activities: [{ id: 'next-book', kind: 'book', instruction: '읽어요', instructionAudio: '/book.wav', pages: [nextPage] }] } })
    expect(host.querySelector('img')?.getAttribute('src')).toBe(nextPage.image)
  })
})
