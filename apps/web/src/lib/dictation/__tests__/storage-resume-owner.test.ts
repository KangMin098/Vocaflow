// apps/web/src/lib/dictation/__tests__/storage-resume-owner.test.ts
// 허브 「이어하기」 로컬 캐시 — 이 학습자(owner)의 미완주 세션만 고른다. 공용 PC 의 다른 계정 세션 · 주인 없는 옛 캐시는 올리지 않는다.
//   localStorage 는 가짜 window 로 준다(node 환경). 허브 결선(viewerId 로 부르고 없으면 서버 값 유지)은 소스로 본다.
// @vitest-environment node
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { getResumableSession, saveSession } from '../storage'
import type { DictationSession } from '../types'

const g = globalThis as unknown as { window?: unknown }
let store: Record<string, string>

beforeEach(() => {
  store = {}
  g.window = {
    localStorage: {
      getItem: (k: string) => (k in store ? store[k]! : null),
      setItem: (k: string, v: string) => { store[k] = v },
      removeItem: (k: string) => { delete store[k] },
    },
  }
})
afterEach(() => { delete g.window })

const ITEM = { index: 0, expected: 'The river runs.', targetWords: [], targetForms: {} } as unknown as DictationSession['items'][number]
const session = (id: string, owner: string | null | undefined, over: Partial<DictationSession> = {}): DictationSession =>
  ({ id, items: [ITEM, ITEM], currentIndex: 0, completedAt: null, ...(owner === undefined ? {} : { owner }), ...over }) as unknown as DictationSession

describe('getResumableSession(ownerId)', () => {
  it('내 미완주 세션만 — 다른 계정 세션은 더 최근이어도 건너뛴다', () => {
    saveSession(session('mine', 'u-me'))
    saveSession(session('theirs', 'u-other')) // 더 최근(앞에 들어간다)
    expect(getResumableSession('u-me')?.id).toBe('mine')
    expect(getResumableSession('u-other')?.id).toBe('theirs')
    expect(getResumableSession('u-nobody')).toBeUndefined()
  })

  it('주인이 기록되지 않은 옛 캐시는 누구에게도 올리지 않는다', () => {
    saveSession(session('legacy', undefined))
    saveSession(session('legacy-null', null))
    expect(getResumableSession('u-me')).toBeUndefined()
  })

  it('완주한 세션 · 그릴 수 없는 세션은 주인이 같아도 제외', () => {
    saveSession(session('done', 'u-me', { completedAt: Date.UTC(2026, 10, 1) }))
    saveSession(session('broken', 'u-me', { currentIndex: 9 }))
    expect(getResumableSession('u-me')).toBeUndefined()
  })
})

describe('허브 결선 — 로컬 캐시는 viewerId 로만 묻고, 없으면 서버 값을 유지한다', () => {
  const SRC = readFileSync(path.resolve(__dirname, '../../../components/dictation/DictationHubClient.tsx'), 'utf8').replace(/\r\n/g, '\n')
  it('getResumableSession(viewerId) · viewerId 없으면 묻지 않음 · 캐시 없으면 setResumeId 호출 없음', () => {
    const effect = SRC.slice(SRC.indexOf('useEffect(() => {\n    if (!viewerId) return'), SRC.indexOf('}, [viewerId])'))
    expect(effect.length).toBeGreaterThan(0)
    expect(effect).toContain('getResumableSession(viewerId)')
    expect(effect).toContain('if (local) setResumeId(local)')
    // 주인 없이 묻는 호출(옛 결선)은 코드에 없다 — 머리 주석의 설명 문구는 제외
    expect(SRC).not.toContain('getResumableSession()?.id')
  })
})
