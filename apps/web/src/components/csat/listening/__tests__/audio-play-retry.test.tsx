// apps/web/src/components/csat/listening/__tests__/audio-play-retry.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { ListeningAudioSource } from '@/lib/csat/listening/types'
import { ListeningAudioBar } from '../ListeningAudioBar'
import type { ListeningAudio } from '../useListeningAudio'

const source: ListeningAudioSource = { kind: 'synthetic-test-fixture', url: '/test/synthetic.mp3', rights: 'unverified' }
const audio = (over: Partial<ListeningAudio> = {}): ListeningAudio => ({ status: 'error', rate: 1, segmentEndMs: null, toggle: vi.fn(), pause: vi.fn(), setRate: vi.fn(), playSegment: vi.fn(), ...over })
const buttons = (value: ListeningAudio, input = source) => renderToStaticMarkup(<ListeningAudioBar source={input} audio={value} segment={{ startMs: 0, endMs: 1000, label: 'one' }} />).match(/<button[\s\S]*?<\/button>/g)!

describe('ListeningAudioBar deliberate play retry', () => {
  it('소유 요소의 재시도만 열고 실패 중 속도·구간 제약은 보존한다', () => {
    const controls = buttons(audio({ canRetry: true }))
    expect(controls[0]).toContain('다시 재생')
    expect(controls[0]).not.toContain('disabled=')
    expect(controls.slice(1).every(button => button.includes('disabled='))).toBe(true)
  })
  it('누락된 옛 재시도 필드와 생성 실패의 false는 닫힌 상태를 유지한다', () => {
    for (const value of [audio(), audio({ canRetry: false })]) {
      const controls = buttons(value)
      expect(controls[0]).toContain('disabled=')
      expect(controls[0]).not.toContain('다시 재생')
    }
  })
  it('낡은 true가 있어도 원음 없음과 권리 미검증 입력은 모두 닫는다', () => {
    for (const input of [{ kind: 'none', rights: 'unverified' }, { kind: 'official', url: '/a.mp3', rights: 'unverified' }] as const) {
      const controls = buttons(audio({ canRetry: true }), input)
      expect(controls.every(button => button.includes('disabled='))).toBe(true)
      expect(controls[0]).not.toContain('다시 재생')
    }
  })
})
