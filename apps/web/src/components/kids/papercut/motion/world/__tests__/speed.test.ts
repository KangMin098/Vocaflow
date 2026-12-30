import { describe, expect, it } from 'vitest'
import { headline, judge, summary, verdict } from '../speed/count'
import { QUICK, SCENES } from '../speed/SpeedRun'

describe('재기 화면의 셈', () => {
  it('뜨지 않은 화면은 0 이 아니라 못 잰 것이다', () => { expect(verdict(null).label).toBe('못 잼'); expect(summary([{ name: '홈', fps: null, slow: null, ready: null, shed: '' }], '기기')).toBe('기기\n홈: 뜨지 않음') })
  it('50 · 30 에서 갈린다', () => { expect([60, 50, 49.9, 30, 29].map(f => verdict(f).label)).toEqual(['부드러움', '부드러움', '괜찮음', '괜찮음', '끊김']) })
  it('맨 위의 세 숫자는 가장 느린 화면 · 가장 큰 그림을 보이고, 못 잰 것을 0 으로 적지 않는다', () => {
    const row = (fps: number | null, art: number | null) => ({ name: 'x', fps, slow: null, ready: null, shed: '', art })
    expect(headline([row(60, 40), row(24, 108), row(59, -1), row(null, null)], 640, null)).toEqual({ first: 640, fps: 24, usual: 59, art: 108, heap: null })
    expect(headline([row(null, null)], null, null)).toEqual({ first: null, fps: null, usual: null, art: null, heap: null })
  })
  it('주소를 열면 홈 · 하루 학습 · 이야기 · 선실을 먼저 잰다', () => { expect(SCENES.slice(0, QUICK.length)).toEqual(QUICK); expect(QUICK.map(s => s.name).join()).toMatch(/친구 다섯.*하루 학습.*이야기.*선실/) })
  it('한 줄 판정: 가장 나쁜 것이 정한다', () => {
    const row = (fps: number | null, art = 100) => ({ name: '선실', fps, slow: 17, ready: 300, shed: '', art })
    expect(judge([row(60), row(55)], 1200).label).toBe('넉넉함'); expect(judge([row(60), row(41)], 1200).label).toBe('빠듯함'); expect(judge([row(60)], 4000).label).toBe('빠듯함')
    expect(judge([row(60), row(22)], 1200)).toMatchObject({ label: '모자람', why: '선실 화면이 초당 22장입니다' }); expect(judge([row(null)], 1200).label).toBe('모자람'); expect(judge([], null).label).toBe('모자람')
  })
})
