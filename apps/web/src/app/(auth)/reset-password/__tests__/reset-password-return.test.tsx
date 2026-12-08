// apps/web/src/app/(auth)/reset-password/__tests__/reset-password-return.test.tsx
// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ params: new URLSearchParams(), replace: vi.fn(), refresh: vi.fn(), update: vi.fn(), success: vi.fn(), error: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }), useSearchParams: () => mocks.params }))
vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { updateUser: mocks.update, getSession: vi.fn(async () => ({ data: { session: {} } })) } }) }))
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ success: mocks.success, error: mocks.error }) }))
import ResetPasswordPage from '../page'
let host: HTMLDivElement, root: Root
beforeEach(() => { vi.clearAllMocks(); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); host = document.createElement('div'); document.body.append(host); root = createRoot(host); mocks.params = new URLSearchParams('mode=update'); mocks.update.mockResolvedValue({ error: null }) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
async function submit() {
  await act(async () => root.render(<ResetPasswordPage />))
  await act(async () => { for (const input of host.querySelectorAll<HTMLInputElement>('input[type=password]')) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'test-password-123'); input.dispatchEvent(new Event('input', { bubbles: true })) } })
  await act(async () => host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
}
describe('password change return context (mock Auth)', () => {
  it.each(['/everyen/play', '/settings', '/hub'])('returns to safe target %s only after successful password update', async target => {
    mocks.params.set('next', target); await submit(); expect(mocks.update).toHaveBeenCalledOnce(); expect(mocks.replace).toHaveBeenCalledWith(target); expect(mocks.refresh).toHaveBeenCalledOnce()
  })
  it.each(['https://outside.test', '//outside.test', '/login', '/api/private'])('rejects unsafe target %s', async target => {
    mocks.params.set('next', target); await submit(); expect(mocks.replace).toHaveBeenCalledWith('/hub')
  })
  it('keeps the previous default when no return target exists', async () => { await submit(); expect(mocks.replace).toHaveBeenCalledWith('/hub') })
  it('does not navigate when Auth refuses the update', async () => { mocks.params.set('next', '/everyen/play'); mocks.update.mockResolvedValue({ error: { message: 'refused' } }); await submit(); expect(mocks.replace).not.toHaveBeenCalled(); expect(mocks.error).toHaveBeenCalled() })
})
