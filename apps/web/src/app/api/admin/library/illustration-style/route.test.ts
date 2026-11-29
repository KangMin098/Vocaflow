// apps/web/src/app/api/admin/library/illustration-style/route.test.ts
import { NextResponse } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from './route'

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  from: vi.fn(),
  fetchBook: vi.fn(),
  writeBook: vi.fn(),
  compare: vi.fn(),
  saveResult: vi.fn(),
}))

vi.mock('@/lib/auth/require-admin-api', () => ({ requireAdminApi: mocks.auth }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ from: mocks.from }) }))

const bookId = '3ad17074-9702-47dc-9271-2c07508a429c'
const request = (body: unknown) => new Request('http://localhost/api/admin/library/illustration-style', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})

describe('admin book illustration style', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.auth.mockResolvedValue({ id: 'admin', role: 'admin' })
    mocks.from.mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle: mocks.fetchBook }) }),
      update: mocks.writeBook,
    })
    mocks.fetchBook.mockResolvedValue({ data: { curation_metadata: { genre_norm: 'adventure' } }, error: null })
    mocks.writeBook.mockReturnValue({ eq: () => ({ eq: mocks.compare, is: mocks.compare }) })
    mocks.compare.mockReturnValue({ select: () => ({ maybeSingle: mocks.saveResult }) })
    mocks.saveResult.mockResolvedValue({ data: { id: bookId }, error: null })
  })

  it('rejects unauthorized requests before reading or updating a book', async () => {
    mocks.auth.mockResolvedValue(NextResponse.json({}, { status: 403 }))
    expect((await POST(request({ bookId, style: 'film' }))).status).toBe(403)
    expect(mocks.from).not.toHaveBeenCalled()
  })

  it('only accepts a book with two registered styles and recognized style values', async () => {
    expect((await POST(request({ bookId: 'not-an-illustrated-book', style: 'film' }))).status).toBe(400)
    expect((await POST(request({ bookId, style: 'fake' }))).status).toBe(400)
    expect(mocks.from).not.toHaveBeenCalled()
  })

  it('preserves other metadata and compares the whole prior value before writing', async () => {
    const response = await POST(request({ bookId, style: 'film' }))
    expect(await response.json()).toEqual({ style: 'film' })
    expect(mocks.writeBook).toHaveBeenCalledWith({ curation_metadata: { genre_norm: 'adventure', reader_illustration_style: 'film' } })
    expect(mocks.compare).toHaveBeenCalledWith('curation_metadata', '{"genre_norm":"adventure"}')
  })

  it('returns a conflict instead of overwriting a concurrent edit', async () => {
    mocks.saveResult.mockResolvedValue({ data: null, error: null })
    expect((await POST(request({ bookId, style: 'base' }))).status).toBe(409)
  })
})
