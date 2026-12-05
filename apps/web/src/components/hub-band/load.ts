// apps/web/src/components/hub-band/load.ts
// 오늘(/hub) 구간별 구성의 서버 조회 — 구간·칸(셸과 같은 `fetchShellBand`) + 구간별로 필요한 실측만 더 읽는다.
//   · 미취학: 이 구간 서가(V0~V1)에서 읽히는 책 한 권 — 없으면 「한 줄 책」은 준비 중
//   · 초등: 이 구간 서가(흔한 칸)에서 읽히는 책 한 권
//   · 중등·고등: 지나온 칸(`loadMyPosition`) + 다음 칸에서 새로 읽히는 발행 도서 수
// 못 읽은 값은 null 로 두고 화면에서 그 줄을 뺀다(0 으로 접지 않는다).

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { bandById, shelfRange } from '@/lib/curriculum/bands'
import { loadBandOpenCounts, loadBandShelf } from '@/lib/curriculum/load'
import { loadMyPosition } from '@/lib/curriculum/my-position'
import {
  bandTransition,
  composeHub,
  ladderStrip,
  type BandTransition,
  type HubComposition,
  type LadderStrip,
} from '@/lib/learner/hub-composition'
import { fetchShellBand } from '@/lib/learner/shell-band-query'
import { createClient } from '@/lib/supabase/server'

import { loadLineText } from './line-text'

export interface HubBook {
  id: string
  title: string
  author: string | null
  level: number
}

export interface HubBandData {
  userId: string | null
  composition: HubComposition
  book: HubBook | null
  ladder: (LadderStrip & { nextBooks: number | null }) | null
  transition: BandTransition | null
}

const EMPTY: HubBandData = {
  userId: null,
  composition: composeHub({ band: null, diagnosed: false, vLevel: null }),
  book: null,
  ladder: null,
  transition: null,
}

async function bookFor(db: SupabaseClient, band: 'preschool' | 'elementary'): Promise<HubBook | null> {
  const def = bandById(band)
  if (!def) return null
  const range = shelfRange(def)
  const shelf = await loadBandShelf(db, band, range.min, range.max, 1)
  const first = shelf?.[0]
  if (!first) return null
  const { data, error } = await db
    .from('library_books')
    .select('id')
    .eq('status', 'published')
    .eq('title', first.title)
    .eq('readable_from_v', first.level)
    .limit(1)
    .maybeSingle()
  const id = (data as { id?: unknown } | null)?.id
  if (error || typeof id !== 'string') return null
  return { id, title: first.title, author: first.author, level: first.level }
}

export async function loadHubBand(): Promise<HubBandData> {
  try {
    const shell = await fetchShellBand()
    if (!shell) return EMPTY
    const client = await createClient()
    const db = client as unknown as SupabaseClient
    const {
      data: { user },
    } = await client.auth.getUser()

    const { band, diagnosed, vLevel } = shell
    const transition = bandTransition(band, vLevel, diagnosed)

    let book: HubBook | null = null
    if (band === 'preschool' || band === 'elementary') book = await bookFor(db, band)

    const composition = composeHub({
      band,
      diagnosed,
      vLevel,
      kidsBookHref:
        band !== 'preschool'
          ? null
          : book
            ? `/library/books/${book.id}`
            : ((await loadLineText(db, 'preschool'))?.href ?? null),
    })

    let ladder: HubBandData['ladder'] = null
    if (composition.showLadder && band) {
      const pos = await loadMyPosition()
      const strip = ladderStrip(vLevel, diagnosed, pos?.passed ?? [])
      if (strip) {
        const nextBooks = strip.next === null ? null : (await loadBandOpenCounts(db, band, strip.next, strip.next)).book
        ladder = { ...strip, nextBooks }
      }
    }

    return { userId: user?.id ?? null, composition, book, ladder, transition }
  } catch (err) {
    console.error('[hub-band] 구성 조회 실패', err instanceof Error ? err.message : '')
    return EMPTY
  }
}
