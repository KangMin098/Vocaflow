// apps/web/src/components/wordvault/__tests__/normalize-sort.test.ts
// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({}), useSearchParams: () => null }))

describe('normalizeSort', () => {
  it('accepts known sorts and falls back to recent', async () => {
    const { normalizeSort } = await import('@/components/wordvault/WordVaultBrowseClient')
    expect(normalizeSort('alpha')).toBe('alpha')
    expect(normalizeSort('mastery')).toBe('mastery')
    expect(normalizeSort('drop table')).toBe('recent')
    expect(normalizeSort(null)).toBe('recent')
  })
})
