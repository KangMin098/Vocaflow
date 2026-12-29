import { describe, expect, it } from 'vitest'
import { summary, verdict } from '../speed/count'

describe('재기 화면의 셈', () => {
  it('뜨지 않은 화면은 0 이 아니라 못 잰 것이다', () => { expect(verdict(null).label).toBe('못 잼'); expect(summary([{ name: '홈', fps: null, slow: null, ready: null, shed: '' }], '기기')).toBe('기기\n홈: 뜨지 않음') })
  it('50 · 30 에서 갈린다', () => { expect([60, 50, 49.9, 30, 29].map(f => verdict(f).label)).toEqual(['부드러움', '부드러움', '괜찮음', '괜찮음', '끊김']) })
})
