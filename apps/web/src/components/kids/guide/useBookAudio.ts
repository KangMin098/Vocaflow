// apps/web/src/components/kids/guide/useBookAudio.ts
'use client'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useKidsAudio } from '../useKidsAudio'
import { track } from '@/lib/analytics/client'
import { verifyAndKeep } from '@/lib/play-device/book-store'
import { guideBookClips } from './guide-clips'
import { clipKindOf, expectedClipHash, clipIdOf, verifyClip, type ClipCheck, type ClipVerifyDeps } from '@/lib/play-device/clip-verify'
import { voiceHashIndex } from '@/lib/play-content/voice'
import type { GuideBook, PlayClip } from './guide-types'

export function useBookAudio(book: GuideBook, childId: string) {
  const { play: rawPlay, stop: stopAudio, playing, activeSrc, position, paused, setSpeed, togglePause } = useKidsAudio()
  const readerControls = { childId, paused, setSpeed, togglePause }
  const request = useRef(0)
  const stop = useCallback(() => { request.current++; stopAudio() }, [stopAudio])
  useEffect(() => () => { request.current++ }, [])
  // B5 해시 대조: 책을 열 때 이끎·낱말·낭독 클립을 미리 받아 대조한다. 어긋나거나 못 받은 클립은 틀지 않는다(기기 음성 없음).
  // 해시가 있는 클립은 대조가 끝나야 튼다(덜 받았으면 기다림). 튼 주소는 원래 주소 그대로 — 읽기 불빛이 주소로 쪽을 맞춘다.
  const checks = useRef(new Map<string, ClipCheck>())
  // 두 벌 낭독 클립은 꾸러미가 준 sha256 으로 대조한다(계약 §12 — 어긋나면 그 클립은 없는 것)
  const hashIndex = useMemo(() => {
    const urls: Record<string, string> = {}
    for (const page of book.pages) for (const s of page.voice ?? []) for (const c of [s.story, s.clear]) if (c) urls[c.url] = c.sha256
    return { ...voiceHashIndex(), urls }
  }, [book.pages])
  const verifyDeps = useMemo<ClipVerifyDeps>(() => ({ fetch: src => fetch(src), toUrl: () => '', report: (src, reason) => { console.warn('[play-clip]', reason, clipIdOf(src) ?? src); track({ name: 'play_clip_check', props: { result: reason, kind: clipKindOf(src) } }) } }), [])
  useEffect(() => {
    const srcs = guideBookClips(book)
    // 대조한 그 바이트만 기기에 보관(최근 20권), 어긋난 클립은 캐시에서 지운다.
    const cacheId = book.guide ? book.id : 'today:' + book.id
    void verifyAndKeep(cacheId, srcs, hashIndex, verifyDeps).then(result => { result?.checks.forEach((value, key) => checks.current.set(key, value)) }).catch(() => undefined)
  }, [book, hashIndex, verifyDeps])
  // play 는 렌더마다 같은 함수여야 한다 — 이끎 클립 효과가 play 를 의존해 재생 위치가 바뀔 때마다 처음부터 다시 울리지 않게.
  const playImpl = useRef<PlayClip>(() => undefined)
  const play = useCallback<PlayClip>((src, options) => playImpl.current(src, options), [])
  playImpl.current = (src, options) => {
    if (!src) return
    const ticket = ++request.current
    const known = checks.current.get(src)
    if (known) { if (known.state !== 'bad') void rawPlay(src, options); else options?.onEnd?.(false); return }
    if (!expectedClipHash(clipIdOf(src), hashIndex, src)) { void rawPlay(src, options); return }
    void verifyClip(src, hashIndex, verifyDeps).then(result => {
      checks.current.set(src, result)
      if (ticket !== request.current) return
      if (result.state !== 'bad') void rawPlay(src, options)
      else options?.onEnd?.(false)
    }, () => { if (ticket === request.current) options?.onEnd?.(false) })
  }
  return { play, stop, readerControls, playing, activeSrc, position }
}
