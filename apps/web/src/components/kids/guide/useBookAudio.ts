// apps/web/src/components/kids/guide/useBookAudio.ts
'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useKidsAudio } from '../useKidsAudio'
import { track } from '@/lib/analytics/client'
import { bookAudioPool } from './book-audio-pool'
import { bookVoiceHashes, guideBookClips } from './guide-clips'
import { bookClipKey } from '@/lib/play-device/book-store'
import { clipKindOf } from '@/lib/play-device/clip-verify'
import { voiceHashIndex } from '@/lib/play-content/voice'
import type { GuideBook, PlayClip } from './guide-types'

export type NarrationStorage = {
  phase: 'checking' | 'saving' | 'ready' | 'incomplete' | 'unavailable'
  count: number
  total: number
  retry: () => void
}

export function useBookAudio(book: GuideBook, childId: string) {
  const { play: rawPlay, stop: stopAudio, playing, activeSrc, position, clipProgress, paused, pausedClip, setSpeed, togglePause } = useKidsAudio(30_000)
  const [storage, setStorage] = useState<NarrationStorage>()
  const request = useRef(0)
  const stop = useCallback(() => { request.current++; stopAudio() }, [stopAudio])
  // 두 벌 낭독 클립은 꾸러미가 준 sha256 으로 대조한다(계약 §12 — 어긋나면 그 클립은 없는 것)
  const hashIndex = useMemo(() => ({ ...voiceHashIndex(), urls: bookVoiceHashes(book.pages) }), [book.pages])
  const pool = useMemo(() => bookAudioPool(hashIndex, (src, reason) => {
    track({ name: 'play_clip_check', props: { result: reason, kind: clipKindOf(src) } })
  }), [hashIndex])
  useEffect(() => {
    const session = request
    const srcs = guideBookClips(book)
    // 대조한 그 바이트만 기기에 보관(최근 20권), 어긋난 클립은 캐시에서 지운다.
    const cacheId = book.guide ? book.id : 'today:' + book.id
    const voices = Object.keys(hashIndex.urls)
    const keys = voices.map(src => bookClipKey(src, hashIndex))
    const total = voices.length
    const show = total > 0 && keys.every((key, i) => key && key !== voices[i])
      && book.pages.every(p => p.voice?.length && p.voice.every(v => v.story || v.clear))
    let active = true
    let running = false
    function update(phase: NarrationStorage['phase'], count: number) {
      if (active && show) setStorage({ phase, count, total, retry: prepare })
    }
    function prepare() {
      if (!active || running) return
      running = true
      let verified = 0
      pool.retryMissing()
      update('checking', 0)
      void pool.warm(cacheId, srcs, src => {
        if (!Object.hasOwn(hashIndex.urls, src)) return
        verified++
        update(verified === total ? 'saving' : 'checking', verified)
      }).then(entry => {
        const saved = keys.filter(key => key && entry?.srcs.includes(key)).length
        if (typeof caches === 'undefined') update('unavailable', 0)
        else update(saved === total ? 'ready' : 'incomplete', saved)
      }).catch(() => update('unavailable', 0)).finally(() => { running = false })
    }
    if (!show) setStorage(undefined)
    prepare()
    return () => { active = false; session.current++; pool.clear() }
  }, [book, pool, hashIndex])
  const readerControls = { childId, clipProgress, paused, pausedClip, setSpeed, togglePause, storage }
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
