// apps/web/src/components/admin/cover-art/__tests__/CoverArtBoard.test.tsx
// 표지 화면 — DB 미적용이면 정직하게 말하고 「?」로 그린다(0 으로 그리지 않는다). 격자는 코드 정본에서 선다.
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { countStates } from '@/lib/csat/cover-art-model'
import type { CoverBoardView } from '@/lib/csat/cover-art-view'

import { CoverArtBoard } from '../CoverArtBoard'

const view = (p: Partial<CoverBoardView>): CoverBoardView => ({
  targetKind: 'textbook_volume',
  ready: true,
  notReady: null,
  groups: [
    {
      level: '초등',
      brands: [
        {
          brand: { id: 'kite', name: 'Kite', nameKo: '카이트', promise: '', schoolLevel: '초등' } as never,
          items: [
            {
              id: 's1',
              name: 'Kite Grammar',
              brandId: 'kite',
              accent: '#3A6EA5',
              cells: [
                {
                  targetKey: 's1:1',
                  label: '1권',
                  title: 'Kite Grammar 1',
                  state: 'awaiting_pick',
                  coverSpec: null,
                  appliedUrl: null,
                  appliedNeedsScrim: false,
                  provisional: null,
                  holdReason: null,
                  lastError: null,
                  candidates: [],
                  briefStale: false,
                  brief: 'b',
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  brandMeta: { kite: { grammar: 'g', affected: 3, inFlight: 1, stale: 0 } },
  counts: countStates(['awaiting_pick']),
  total: 1,
  workers: [],
  drawnToday: 0,
  failures: [],
  loadError: null,
  ...p,
})

const noop = vi.fn(async () => ({ ok: true, says: '' }))

describe('CoverArtBoard', () => {
  it('DB 미적용 — 준비 중 문구 · 수치는 ? · 격자는 선다', () => {
    const html = renderToString(
      <CoverArtBoard view={view({ ready: false, notReady: '표지 공정 준비 중(DB 미적용)' })} onOrder={noop} onPick={noop} />
    )
    expect(html).toContain('표지 공정 준비 중(DB 미적용)')
    expect(html).toContain('못 잼')
    expect(html).toContain('Kite Grammar')
  })
  it('세 질문과 주문 버튼', () => {
    const html = renderToString(<CoverArtBoard view={view({})} onOrder={noop} onPick={noop} />)
    expect(html).toContain('표지 없음')
    expect(html).toContain('그리는 중')
    expect(html).toContain('내가 고를 것')
    expect(html).toContain('표지 없는 것 전부 그리기')
    expect(html).toContain('이 브랜드 전 권 그리기')
    expect(html).toContain('고르기 대기')
  })
  it('도서 쪽은 묶음 이름만 바꿔 쓴다', () => {
    const html = renderToString(<CoverArtBoard view={view({ targetKind: 'library_book' })} groupNoun="서가" onOrder={noop} onPick={noop} />)
    expect(html).toContain('이 서가 전 권 그리기')
  })
})
