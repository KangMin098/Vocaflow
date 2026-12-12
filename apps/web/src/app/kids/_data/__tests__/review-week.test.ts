// apps/web/src/app/kids/_data/__tests__/review-week.test.ts
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({}))
vi.mock('../load-course', () => ({}))
import { reviewWeek } from '../word-memory-server'
import type { KidsWord } from '@/components/kids/contracts'

const now = new Date('2026-12-09T12:00:00Z')
const words = new Map([['sun', { word: 'sun', ko: '해' }], ['moon', { word: 'moon', ko: '달' }]]) as unknown as Map<string, KidsWord>

describe('reviewWeek', () => {
  it('keeps the last 7 days of met words, newest first, with the stored result', () => {
    const rows = [
      { word: 'sun', correct: true, created_at: '2026-12-08T01:00:00Z' },
      { word: 'moon', correct: false, created_at: '2026-12-09T01:00:00Z' },
      { word: 'sun', correct: false, created_at: '2026-11-30T01:00:00Z' },
      { word: 'dragon', correct: true, created_at: '2026-12-09T02:00:00Z' },
    ]
    expect(reviewWeek(rows, words, now)).toEqual([
      { word: 'moon', ko: '달', correct: false, at: '2026-12-09T01:00:00Z' },
      { word: 'sun', ko: '해', correct: true, at: '2026-12-08T01:00:00Z' },
    ])
  })
})
