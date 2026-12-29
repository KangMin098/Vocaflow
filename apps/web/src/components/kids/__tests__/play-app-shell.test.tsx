// apps/web/src/components/kids/__tests__/play-app-shell.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const push = vi.fn(), refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }), useSearchParams: () => new URLSearchParams(), usePathname: () => '/everyen/play' }))
// eslint-disable-next-line @next/next/no-img-element
vi.mock('next/image', () => ({ default: (props: Record<string, unknown>) => { const { priority: _p, fetchPriority: _f, ...rest } = props; void _p; void _f; return <img alt="" {...(rest as object)} /> } }))
vi.mock('../KidsUsage', () => ({ KidsUsageSession: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
vi.mock('../PlayLocalRecordings', () => ({ PlayLocalRecordingsProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }))

import { PlayAppProvider, STALE_AFTER_MS, usePlayApp, usePlaySnapshot } from '../app/PlayApp'
import { PlayNavProvider, usePlayNav } from '@/lib/play-port/nav'
import { createPlayAppSession, type PlayAppSession, type SignInResult } from '@/lib/play-port/app-session'
import { PlayApiFailure } from '@/lib/play-port/http'
import { configurePlayEndpoint } from '@/lib/play-port/endpoint'

const CONFIG = { api: 'v1', minAppVersion: '0.0.0', update: 'none', flags: { curriculum: true, rewards: true, bundles: true } }
let host: HTMLDivElement, root: Root
const flush = async () => { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve() }) }
const label = () => host.querySelector('main')?.getAttribute('aria-label')

function fakeSession(token: string | null, signIn: PlayAppSession['signIn'] = async () => 'ok'): PlayAppSession {
  let current = token
  return { token: async () => current, signIn: async (email, password) => { const result = await signIn(email, password); if (result === 'ok') current = 'tok-' + 'x'.repeat(30); return result }, signOut: async () => { current = null }, onChange: () => () => {} }
}

function mockFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => handler(url, init)))
}

beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); localStorage.clear(); push.mockReset(); refresh.mockReset() })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals(); configurePlayEndpoint({ baseUrl: '' }) })

describe('pad app shell', () => {
  it('no connection → a friendly retry screen, and retry boots again', async () => {
    let up = false
    mockFetch(() => { if (!up) throw new TypeError('down'); return Response.json(CONFIG) })
    await act(async () => root.render(<PlayAppProvider session={fakeSession('t')} baseUrl="https://api.test" appVersion="1.0.0"><p>play</p></PlayAppProvider>))
    await flush()
    expect(label()).toBe('No connection')
    up = true
    await act(async () => { host.querySelector<HTMLButtonElement>('button[aria-label="Try again"]')!.click() })
    await flush()
    expect(host.textContent).toContain('play')
  })

  it('an old app version shows the update screen instead of play', async () => {
    mockFetch(() => Response.json({ ...CONFIG, minAppVersion: '2.0.0', update: 'required' }))
    await act(async () => root.render(<PlayAppProvider session={fakeSession('t')} baseUrl="https://api.test" appVersion="1.0.0" storeUrl="https://store.example/app"><p>play</p></PlayAppProvider>))
    await flush()
    expect(label()).toBe('New version')
    expect(host.querySelector('a')?.getAttribute('href')).toBe('https://store.example/app')
    expect(host.textContent).not.toContain('play')
  })

  it('sends the app version and asks a guardian to sign in; wrong password is told plainly', async () => {
    const seen: Headers[] = []
    mockFetch((_url, init) => { seen.push(new Headers(init?.headers)); return Response.json(CONFIG) })
    const signIn = vi.fn(async (_email: string, password: string): Promise<SignInResult> => (password === 'right' ? 'ok' : 'wrong'))
    await act(async () => root.render(<PlayAppProvider session={fakeSession(null, signIn)} baseUrl="https://api.test" appVersion="1.2.3"><p>play</p></PlayAppProvider>))
    await flush()
    expect(seen[0].get('X-Play-App-Version')).toBe('1.2.3')
    expect(label()).toBe('보호자 로그인')
    const form = host.querySelector('form')!
    const set = (name: string, value: string) => { (form.querySelector(`input[name=${name}]`) as HTMLInputElement).value = value }
    set('email', 'g@example.com'); set('password', 'nope')
    await act(async () => { form.requestSubmit() }); await flush()
    expect(host.querySelector('[role=alert]')?.textContent).toContain('다시 확인')
    set('password', 'right')
    await act(async () => { form.requestSubmit() }); await flush()
    expect(signIn).toHaveBeenLastCalledWith('g@example.com', 'right')
    expect(host.textContent).toContain('play')
  })

  it('an expired token on a snapshot sends the guardian back to sign in', async () => {
    mockFetch(() => Response.json(CONFIG))
    function Probe() {
      const snapshot = usePlaySnapshot(async () => { throw new PlayApiFailure('unauthorized', false) }, [])
      return <p>{snapshot.status}</p>
    }
    await act(async () => root.render(<PlayAppProvider session={fakeSession('t')} baseUrl="https://api.test" appVersion="1.0.0"><Probe /></PlayAppProvider>))
    await flush()
    expect(label()).toBe('보호자 로그인')
  })

  it('choosing a child is remembered on the device and sent with requests', async () => {
    const calls: Array<{ url: string; headers: Headers }> = []
    mockFetch((url, init) => { calls.push({ url, headers: new Headers(init?.headers) }); return url.endsWith('/config') ? Response.json(CONFIG) : Response.json({ data: null }) })
    let app: ReturnType<typeof usePlayApp> | null = null
    function Grab() { app = usePlayApp(); return <p>{app.child ?? 'none'}</p> }
    await act(async () => root.render(<PlayAppProvider session={fakeSession('t')} baseUrl="https://api.test" appVersion="1.0.0"><Grab /></PlayAppProvider>))
    await flush()
    const child = '11111111-2222-4333-8444-555555555555'
    await act(async () => { await app!.port.selectProfile({ id: child, name: '하늘', avatar: 'seed' }) })
    expect(host.textContent).toContain(child)
    expect(localStorage.getItem('everyen-play-app-child')).toBe(child)
    await act(async () => { await app!.http.home() })
    expect(calls.at(-1)!.headers.get('X-Play-Child')).toBe(child)
    expect(calls.at(-1)!.headers.get('Authorization')).toBe('Bearer t')
  })
})

describe('guardian menu', () => {
  it('sits behind the adult check; from there a guardian can switch child or sign out', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0) // 13 × 6
    mockFetch(() => Response.json(CONFIG))
    localStorage.setItem('everyen-play-app-child', 'kid-1')
    await act(async () => root.render(<PlayAppProvider session={fakeSession('t')} baseUrl="https://api.test" appVersion="1.4.0"><p>play</p></PlayAppProvider>))
    await flush()
    await act(async () => { host.querySelector<HTMLButtonElement>('button[aria-label="보호자 메뉴"]')!.click() })
    expect(host.querySelector('[role=dialog][aria-label="보호자 메뉴"]')).toBeNull()
    host.querySelector<HTMLInputElement>('input[name=answer]')!.value = '78'
    await act(async () => { host.querySelector('form')!.requestSubmit() })
    expect(host.textContent).toContain('앱 버전 1.4.0')
    const item = (text: string) => [...host.querySelectorAll('button')].find(button => button.textContent?.includes(text))!
    await act(async () => { item('다른 아이로').click() })
    expect(localStorage.getItem('everyen-play-app-child')).toBeNull()
    vi.restoreAllMocks()
  })
})

describe('pad app wake-up', () => {
  it('reopening the pad after a long break refreshes the screen; a quick peek does not', async () => {
    mockFetch(() => Response.json(CONFIG))
    let loads = 0, now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    function Probe() { usePlaySnapshot(async () => { loads++; return loads }, []); return null }
    await act(async () => root.render(<PlayAppProvider session={fakeSession('t')} baseUrl="https://api.test" appVersion="1.0.0"><Probe /></PlayAppProvider>))
    await flush()
    expect(loads).toBe(1)
    const turn = async (state: 'hidden' | 'visible', at: number) => { now = at; Object.defineProperty(document, 'visibilityState', { value: state, configurable: true }); await act(async () => { document.dispatchEvent(new Event('visibilitychange')) }); await flush() }
    await turn('hidden', 1000); await turn('visible', 60_000)
    expect(loads).toBe(1)
    await turn('hidden', 100_000); await turn('visible', 100_000 + STALE_AFTER_MS + 1)
    expect(loads).toBe(2)
    vi.restoreAllMocks()
  })
})

describe('play nav', () => {
  it('web uses the router; the app shell swaps in snapshot refresh', async () => {
    let nav: ReturnType<typeof usePlayNav> | null = null
    function Probe() { nav = usePlayNav(); return null }
    await act(async () => root.render(<Probe />))
    nav!.refresh(); nav!.push('/everyen/play')
    expect(refresh).toHaveBeenCalledTimes(1); expect(push).toHaveBeenCalledWith('/everyen/play')
    const reload = vi.fn()
    await act(async () => root.render(<PlayNavProvider value={{ refresh: reload }}><Probe /></PlayNavProvider>))
    nav!.refresh()
    expect(reload).toHaveBeenCalledTimes(1); expect(refresh).toHaveBeenCalledTimes(1)
  })
})

describe('app session', () => {
  it('an app built without server values never crashes — it says it cannot connect', async () => {
    const session = createPlayAppSession({ url: '', anonKey: '', storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } })
    expect(await session.token()).toBeNull()
    expect(await session.signIn('a@b.c', 'x')).toBe('offline')
  })
})
