// apps/web/src/components/hub/__tests__/game-pool-owned-unknown.test.tsx
// T-0417 — 보유 단어 총수(vocabularies head count)를 읽지 못하면 「내 단어 0개 중 N개」라고 말하지 않는다.
//   실제 GamePoolPanel + 실제 PairFlip/WordBlitz 허브 page.tsx 합성. 대역: Supabase 클라이언트(count 통제) · 풀/기록 조회 · 라우터.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const ctl = vi.hoisted(() => ({ count: { count: 250 as number | null, error: null as unknown } }))
const WORDS = Array.from({ length: 10 }, (_, i) => ({ en: `w${i}`, ko: `뜻${i}` }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) },
    from() {
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq']) chain[m] = () => chain
      chain.then = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve({ data: null, ...ctl.count }).then(res, rej)
      return chain
    },
  }),
}))
vi.mock('@/lib/pairflip/due-pairs', () => ({ PAIRFLIP_MAX_PAIRS: 10, fetchDuePairs: async () => WORDS.map((w) => ({ word: w.en, meaning: w.ko })) }))
vi.mock('@/lib/pairflip/stats', async (orig) => ({ ...(await orig<object>()), fetchPairFlipStats: async () => ({ bestScore: 0, maxCombo: 0, gamesPlayed: 0 }) }))
vi.mock('@/lib/game/due-words', () => ({ fetchDueGameWords: async () => ({ words: WORDS, total: 10 }) }))
vi.mock('@/lib/scores/recent', () => ({ fetchRecentScores: async () => [], fetchBestScore: async () => null }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }))

import { GamePoolPanel } from '../GamePoolPanel'
import PairFlipHubPage from '@/app/(main)/pairflip/page'
import WordBlitzHubPage from '@/app/(main)/wordblitz/page'

const FALSE_ZERO = '내 단어 0개 중'
const pages = { pairflip: PairFlipHubPage, wordblitz: WordBlitzHubPage }

beforeEach(() => { ctl.count = { count: 250, error: null } })

describe('GamePoolPanel — 읽지 못한 총수 (T-0417)', () => {
  it('null → 「내 단어 중 10개」, 0 이라 말하지 않음', () => {
    const h = renderToStaticMarkup(<GamePoolPanel words={WORDS} ownedTotal={null} minWords={4} />)
    expect(h).toContain('내 단어 중 10개')
    expect(h).not.toContain(FALSE_ZERO)
  })
  it('숫자 → 기존 문구 그대로', () => {
    expect(renderToStaticMarkup(<GamePoolPanel words={WORDS} ownedTotal={250} minWords={4} />)).toContain('내 단어 250개 중 10개')
  })
})

for (const [name, Page] of Object.entries(pages)) {
  describe(`${name} 허브 page — 총수 조회 실패를 0 으로 접지 않는다 (T-0417)`, () => {
    it('count 오류 → 「내 단어 0개 중」 없음, 「내 단어 중 10개」', async () => {
      ctl.count = { count: null, error: { message: 'boom' } }
      const h = renderToStaticMarkup(await Page())
      expect(h).not.toContain(FALSE_ZERO)
      expect(h).toContain('내 단어 중 10개')
    })
    it('count=null (오류 없음) → 같은 처리', async () => {
      ctl.count = { count: null, error: null }
      const h = renderToStaticMarkup(await Page())
      expect(h).not.toContain(FALSE_ZERO)
      expect(h).toContain('내 단어 중 10개')
    })
    it('count 250 → 「내 단어 250개 중 10개」 그대로', async () => {
      const h = renderToStaticMarkup(await Page())
      expect(h).toContain('내 단어 250개 중 10개')
    })
  })
}
