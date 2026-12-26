// apps/web/src/components/kids/__tests__/weekly-before-shuffle.test.tsx
// 주간 리포트 추이 표: 「섞기 전」 기록이 있는 주가 있을 때만 「섞기 전」 칸과 설명 한 줄이 선다(27차).
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { GrowthTrend } from '../PlayWeeklyReport'
import type { GrowthWeek } from '@/lib/play-content/growth'

const skills = { listen: 3, speak: 0, read: 0, write: 0 }
const week = (start: number, extra: Partial<GrowthWeek> = {}): GrowthWeek => ({ start, skills, listening: 60, ...extra })

describe('GrowthTrend 「섞기 전」', () => {
  it('없으면 칸도 설명도 없다', () => {
    const html = renderToStaticMarkup(<GrowthTrend weeks={[week(1), week(8)]} />)
    expect(html).not.toContain('섞기 전')
  })
  it('있으면 따로 한 칸 · 그 주가 아니면 대시 · 설명 한 줄', () => {
    const html = renderToStaticMarkup(<GrowthTrend weeks={[week(1, { listeningBefore: 100 }), week(8)]} />)
    expect(html).toContain('<th scope="col">섞기 전</th>')
    expect(html.match(/data-before-shuffle=""[^>]*>([^<]*)</g)?.map(m => m.replace(/.*>/, '').replace(/<$/, ''))).toEqual(['100%', '—'])
    expect(html).toContain('성장 계단에는 넣지 않았어요')
    expect(html).toContain('60%')
  })
})
