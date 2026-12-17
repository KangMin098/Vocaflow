// apps/web/src/components/kids/guide/useBookAudio.ts
'use client'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useKidsAudio } from '../useKidsAudio'
import { track } from '@/lib/analytics/client'
import { bookAudioPool } from './book-audio-pool'
import { guideBookClips } from './guide-clips'
import { clipKindOf } from '@/lib/play-device/clip-verify'
import { voiceHashIndex } from '@/lib/play-content/voice'
import type { GuideBook, PlayClip } from './guide-types'

export function useBookAudio(book: GuideBook, childId: string) {
  const { play: rawPlay, stop: stopAudio, playing, activeSrc, position, clipProgress, paused, pausedClip, setSpeed, togglePause } = useKidsAudio()
  const readerControls = { childId, clipProgress, paused, pausedClip, setSpeed, togglePause }
  const request = useRef(0)
  const stop = useCallback(() => { request.current++; stopAudio() }, [stopAudio])
  // 두 벌 낭독 클립은 꾸러미가 준 sha256 으로 대조한다(계약 §12 — 어긋나면 그 클립은 없는 것)
  const hashIndex = useMemo(() => {
    const urls: Record<string, string> = {}
    for (const page of book.pages) for (const s of page.voice ?? []) for (const c of [s.story, s.clear]) if (c) urls[c.url] = c.sha256
    return { ...voiceHashIndex(), urls }
  }, [book.pages])
  const pool = useMemo(() => bookAudioPool(hashIndex, (src, reason) => {
    track({ name: 'play_clip_check', props: { result: reason, kind: clipKindOf(src) } })
  }), [hashIndex])
  useEffect(() => {
    const session = request
    const srcs = guideBookClips(book)
    // 대조한 그 바이트만 기기에 보관(최근 20권), 어긋난 클립은 캐시에서 지운다.
    const cacheId = book.guide ? book.id : 'today:' + book.id
    void pool.warm(cacheId, srcs).catch(() => undefined)
    return () => { session.current++; pool.clear() }
  }, [book, pool])
  // play 는 렌더마다 같은 함수여야 한다 — 이끎 클립 효과가 play 를 의존해 재생 위치가 바뀔 때마다 처음부터 다시 울리지 않게.
  const playImpl = useRef<PlayClip>(() => undefined)
  const play = useCallback<PlayClip>((src, options) => playImpl.current(src, options), [])
  playImpl.current = (src, options) => {
    if (!src) return
    const ticket = ++request.current
    if (!pool.hashed(src)) { void rawPlay(src, options); return }
    void pool.load(src).then(url => {
      if (ticket !== request.current) return
      if (url) void rawPlay(url, options)
      else options?.onEnd?.(false)
    })
  }
  return { play, stop, readerControls, playing, activeSrc: activeSrc && pool.source(activeSrc), position }
}
