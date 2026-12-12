// apps/web/src/components/hub-band/HubBandLayer.tsx
// 오늘(/hub) 구간별 구성 층 — 기존 오늘 화면은 그대로 두고, 구간에 따라 위에 얹거나(중등·고등·일반)
// 대신 선다(미취학·초등). 구성 규칙은 `lib/learner/hub-composition.ts` 하나다.

import { COURSE_READY } from '@/lib/learner/hub-composition'
import { BAND_NAME_KO } from '@/lib/learner/ladder-ribbon'

import { BandTransitionCard } from './BandTransitionCard'
import { BigCards, HubBandViewed, NextRungStrip, OneBook, TrackEntry } from './HubBandParts'
import type { HubBandData } from './load'

/** 기존 오늘 위에 얹는 띠 — 중등·고등(사다리) · 일반(트랙) · 구간 전환 카드. 얹을 것이 없으면 null. */
export function HubBandTop({ data }: { data: HubBandData }) {
  const { composition: c, ladder, transition, userId } = data
  const card = transition && userId ? <BandTransitionCard transition={transition} userId={userId} /> : null
  if (!card && !c.showTrack && !(c.showLadder && ladder)) return null
  return (
    <div className="flex flex-col gap-4">
      <HubBandViewed mode={c.mode} transition={Boolean(card)} />
      {card}
      {c.showTrack && <TrackEntry ready={COURSE_READY['/track']} />}
      {c.showLadder && ladder && <NextRungStrip ladder={ladder} />}
    </div>
  )
}

/** 미취학·초등 — 기존 오늘 대신 서는 화면(큰 카드 셋 · 초등은 책 한 권). */
export function HubBandScreen({ data }: { data: HubBandData }) {
  const { composition: c, book, transition, userId } = data
  const preschool = c.mode === 'preschool'
  const band = preschool ? 'preschool' : 'elementary'
  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-8 px-4 pb-24 pt-8 md:pt-12 lg:px-10">
      <HubBandViewed mode={c.mode} transition={Boolean(transition && userId)} />
      <h1 className="break-keep font-display text-[32px] font-[400] leading-tight text-[var(--t1)] md:text-[44px]">
        {preschool ? '오늘은 무엇을 해 볼까요?' : '오늘 할 것 셋'}
        <span className="ml-3 align-middle font-mono text-[13px] text-[var(--t3)]">{BAND_NAME_KO[band]}</span>
      </h1>
      {transition && userId && <BandTransitionCard transition={transition} userId={userId} />}
      <BigCards cards={c.cards} size={preschool ? 'xl' : 'lg'} />
      {c.showBook && <OneBook book={book} />}
    </div>
  )
}
