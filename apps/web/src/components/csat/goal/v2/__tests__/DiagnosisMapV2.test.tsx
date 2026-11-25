// apps/web/src/components/csat/goal/v2/__tests__/DiagnosisMapV2.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { cellWhy, DiagnosisMapV2, nextOpen, toneOf } from '../DiagnosisMapV2'
import { viewOf } from './fixture'

const bank = { offers: { 'R3-D2': [{ id: 'p1', title: '빈칸 연습 1' }] }, week: null, lessons: {} } as never

describe('DiagnosisMapV2', () => {
  it('상태 넷으로 가른다', () => {
    expect(toneOf({ n: 0, state: 'insufficient' })).toBe('none')
    expect(toneOf({ n: 6, state: 'empty' })).toBe('weak')
    expect(toneOf({ n: 4, state: 'shaky' })).toBe('weak')
    expect(toneOf({ n: 2, state: 'insufficient' })).toBe('collecting')
    expect(toneOf({ n: 4, state: 'stable_few' })).toBe('collecting')
    expect(toneOf({ n: 8, state: 'stable' })).toBe('stable')
  })
  it('칸은 버튼 · 기호와 글자 라벨 · 필요 칸 표시', () => {
    const html = renderToString(<DiagnosisMapV2 view={viewOf()} bank={bank} targetGrade={null} />)
    expect((html.match(/data-testid="map-v2-cell"/g) ?? []).length).toBe(12 * 4)
    expect(html).toMatch(/<button[^>]*data-cell="R3-D2" data-tone="weak" data-need="true"/)
    expect(html).toMatch(/data-cell="R5-D1" data-tone="stable" data-need="false"/)
    expect(html).toContain('min-h-[44px]')
    expect(html).toContain('map-v2-legend')
    expect(html).not.toContain('data-testid="map-v2-detail"')
  })
  it('펼친 칸 — 까닭 · 교재 첫 권 · 오답 기출 링크', () => {
    const html = renderToString(<DiagnosisMapV2 view={viewOf()} bank={bank} targetGrade={null} defaultCell="R3-D2" />)
    expect(html).toContain(cellWhy({ n: 6, correct: 2, state: 'empty' }))
    expect(html).toContain('6문항 중 2개 맞힘')
    expect(html).toContain('교재: 빈칸 연습 1')
    expect(html).toMatch(/href="\/csat\/item\/[^"]+\?dx=dx-1&amp;from=map&amp;map_origin=goal&amp;goal_cell=R3-D2"/)
  })
  it('누르기 — 펴고 접고 옮긴다', () => {
    expect(nextOpen(null, 'R3-D2')).toBe('R3-D2')
    expect(nextOpen('R3-D2', 'R3-D2')).toBeNull()
    expect(nextOpen('R3-D2', 'R2-D3')).toBe('R2-D3')
  })
  it('시험 결과 0 — 한 줄 안내와 넣기 링크', () => {
    const v = viewOf(); (v.map as { window: { records: number } }).window.records = 0
    const html = renderToString(<DiagnosisMapV2 view={v} bank={null} targetGrade={null} />)
    expect(html).toContain('data-testid="map-v2-empty"')
    expect(html).toMatch(/href="#rec-h"[^>]*data-testid="map-v2-empty-cta"/)
    expect(renderToString(<DiagnosisMapV2 view={viewOf()} bank={null} targetGrade={null} />)).not.toContain('map-v2-empty')
  })
  it('교재 없는 칸은 앱 밖 안내', () => {
    const html = renderToString(<DiagnosisMapV2 view={viewOf()} bank={null} targetGrade={null} defaultCell="R2-D3" />)
    expect(html.replace(/<!-- -->/g, '')).toMatch(/교재 준비 중 · 지금은 기출 \d+문항으로/)
    expect(html).not.toContain('map-v2-wrong')
  })
})
