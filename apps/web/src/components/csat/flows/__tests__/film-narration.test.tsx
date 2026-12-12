// apps/web/src/components/csat/flows/__tests__/film-narration.test.tsx
// 묶음 13 B — 첫 진입 8장면판의 장면 알림 · 필름 아래 자막(L0 큐 그대로) · 「소리 켜고 보기」(누르기 전 소리 없음).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { lectureL0 } from '@/lib/csat/lecture/guide-scripts'
import { FilmNarration, filmCueText } from '../FilmNarration'
import * as MAP from '../ref/map.generated'
import * as KICE from '../ref/kice.generated'

describe('필름 장면 알림', () => {
  it('학습지도 생성물은 8장면판일 때만 상자에 flow-scene 을 쏜다 · 기출분석 생성물에는 없다', () => {
    expect(typeof MAP.run).toBe('function')
    expect(typeof KICE.run).toBe('function')
    const gen = (n: string) => readFileSync(join(__dirname, '..', 'ref', `${n}.generated.ts`), 'utf8')
    expect(gen('map')).toContain("if(CUT==='first')")
    expect(gen('map')).toContain("new CustomEvent('flow-scene',{detail:{n:i+1,total:N}})")
    expect(gen('kice')).not.toContain('flow-scene')
  })
  it('RefFlow 가 상자의 flow-scene 을 onScene 으로 올린다 · FlowGate 는 학습지도 첫 진입판에만 자막을 단다', () => {
    const ref = readFileSync(join(__dirname, '..', 'RefFlow.tsx'), 'utf8')
    expect(ref).toMatch(/addEventListener\('flow-scene'/)
    const gate = readFileSync(join(__dirname, '..', 'FlowGate.tsx'), 'utf8')
    expect(gate).toContain("kind === 'map' && cut === 'first'")
  })
})

describe('필름 아래 자막', () => {
  it('장면 1~8 의 글은 L0 의 그 장면 큐 그대로', () => {
    const cues = lectureL0().cues
    for (let n = 1; n <= 8; n++) expect(filmCueText(n)).toBe(cues[n - 1].segments[0].text)
    expect(filmCueText(0)).toBeNull()
    expect(filmCueText(9)).toBeNull()
  })
  it('첫 장면: 자막 켜짐 · 「소리 켜고 보기」 단추 · 그리기만으로는 소리를 내지 않는다', () => {
    const speak = vi.fn()
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn(), getVoices: () => [] })
    const html = renderToStaticMarkup(<FilmNarration scene={1} />)
    expect(html).toContain('data-testid="film-caption"')
    expect(html).toContain(filmCueText(1)!)
    expect(html).toContain('소리 켜고 보기')
    expect(html).toContain('min-h-[44px]')
    expect(speak).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
  it('둘째 장면부터는 소리 단추를 다시 내밀지 않는다 · 장면 알림 전(0)에는 아무것도 그리지 않는다', () => {
    expect(renderToStaticMarkup(<FilmNarration scene={2} />)).not.toContain('소리 켜고 보기')
    expect(renderToStaticMarkup(<FilmNarration scene={0} />)).toBe('')
  })
})
