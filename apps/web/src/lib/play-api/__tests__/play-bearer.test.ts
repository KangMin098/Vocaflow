// apps/web/src/lib/play-api/__tests__/play-bearer.test.ts
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { withPlayBearer } from '../bearer'
import { playRequest } from '../context'

const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.payload-part.signature'
const req = (headers: Record<string, string>) => new Request('http://play.test/api/kids/usage', { method: 'POST', headers })

describe('existing Play routes accept the pad app bearer', () => {
  it('no Authorization header → unchanged cookie path (and origin checks stay on)', async () => {
    const handler = vi.fn(async (bearer: boolean) => Response.json({ bearer, context: playRequest() }))
    const response = await withPlayBearer(req({}), handler)
    expect(await response.json()).toEqual({ bearer: false, context: null })
  })
  it('a malformed bearer is refused before any handler runs', async () => {
    const handler = vi.fn(async () => Response.json({}))
    const response = await withPlayBearer(req({ Authorization: 'Bearer short' }), handler)
    expect(response.status).toBe(401)
    expect(handler).not.toHaveBeenCalled()
  })
  it('a bearer runs the same handler inside the pad request context with app CORS', async () => {
    const response = await withPlayBearer(req({ Authorization: `Bearer ${TOKEN}`, Origin: 'capacitor://localhost' }), async bearer => Response.json({ bearer, token: playRequest()?.token }))
    expect(await response.json()).toEqual({ bearer: true, token: TOKEN })
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('capacitor://localhost')
  })
})
