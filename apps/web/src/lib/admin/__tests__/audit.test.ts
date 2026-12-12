// apps/web/src/lib/admin/__tests__/audit.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AUDIT_ACTION_RE, logAudit } from '../audit'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('logAudit', () => {
  it('log_audit RPC 를 규약된 인자로 부른다', async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null })
    const ok = await logAudit({ rpc }, 'view.user_record', { page: 1 }, { userId: 'u-1' })
    expect(ok).toBe(true)
    expect(rpc).toHaveBeenCalledWith('log_audit', {
      p_action: 'view.user_record',
      p_target_user: 'u-1',
      p_target_table: null,
      p_detail: { page: 1 },
    })
  })

  it('대상이 없으면 null 을 넘긴다', async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null })
    await logAudit({ rpc }, 'view.consents', {})
    expect(rpc.mock.calls[0]![1]).toMatchObject({ p_target_user: null, p_target_table: null })
  })

  it('RPC 오류는 false 로 돌려주고 던지지 않는다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const rpc = vi.fn().mockResolvedValue({ error: { message: 'denied' } })
    await expect(logAudit({ rpc }, 'view.guardians')).resolves.toBe(false)
    expect(warn).toHaveBeenCalled()
  })

  it('RPC 가 던져도 삼킨다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const rpc = vi.fn().mockRejectedValue(new Error('network'))
    await expect(logAudit({ rpc }, 'view.guardians')).resolves.toBe(false)
    expect(warn).toHaveBeenCalled()
  })

  it('형식이 틀린 action 은 호출하지 않는다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const rpc = vi.fn()
    await expect(logAudit({ rpc }, 'View User')).resolves.toBe(false)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('쓰는 action 들이 규칙에 맞는다', () => {
    for (const a of ['view.user_list', 'view.consents', 'view.guardians', 'view.user_record']) {
      expect(AUDIT_ACTION_RE.test(a)).toBe(true)
    }
  })
})
