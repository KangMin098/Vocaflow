// apps/web/src/components/kids/papercut/motion/day/PlayWatchStory.tsx
// 「보는 이야기」 — 책 앞에서 그 책의 애니메이션(mp4)을 한 번 튼다. 규칙은 lib/play-content/watch-story.ts.
// N8: 트는 동안 아이가 누를 것이 없다 — 영상은 누름을 받지 않고, 화면을 눌러도 아무 일이 없다.
//     보호자·키보드만 길게 누르기(0.8초) 또는 Enter · Esc 로 건너뛴다(코스 나가기와 같은 길게 누르기).
// R15: 돌려주는 것은 { watchedFull, listenedSeconds } 뿐이다. 들은 시간은 기기에만 남긴다(책 읽기 기록으로 보내지 않는다).
// 영상 주소가 없으면(base 미설정 · 그 책의 이야기 없음) 아무것도 그리지 않고 바로 0초로 돌려준다 — 책이 막히지 않는다.
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { deviceStorage, kstDay } from '@/lib/play-content/decode-check'
import { recordWatchListen, sentenceAt, watchResult, watchStoryFor, watchStoryUrl, WATCH_STORIES, type WatchResult, type WatchStory } from '@/lib/play-content/watch-story'
import { KidsHoldExit } from '../../../KidsJourney'
import { BookHost, groupOfIsland, islandOf } from '../cast/BookHost'
import { WaitStage } from '../wait/WaitStage'
import './day-motion.css'

/** 이만큼 영상이 한 번도 나아가지 않으면(끊김·불러오기 실패) 책으로 넘어간다 — 아이가 갇히지 않게 */
export const WATCH_STALL_MS = 8000

type Range = [number, number]
function playedRanges(video: HTMLVideoElement | null): Range[] {
  const out: Range[] = []
  const played = video?.played
  if (!played) return out
  for (let i = 0; i < played.length; i++) out.push([played.start(i) * 1000, played.end(i) * 1000])
  return out
}

export type PlayWatchStoryProps = {
  bookId: string
  /** mp4 를 둔 곳(서버 playStoryVideoBase 의 값). 없으면 그리지 않는다 */
  base: string | null | undefined
  /** 기기 들은 시간 장부의 주인. 없으면(미리보기) 남기지 않는다 */
  childId?: string | null
  onEnd: (result: WatchResult) => void
  now?: () => Date
  stories?: readonly WatchStory[]
}

export function PlayWatchStory({ bookId, base, childId, onEnd, now = () => new Date(), stories = WATCH_STORIES }: PlayWatchStoryProps) {
  const story = watchStoryFor(bookId, stories)
  const src = watchStoryUrl(story, base)
  const video = useRef<HTMLVideoElement>(null)
  const finished = useRef(false)
  const stall = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [ms, setMs] = useState(0)
  const [late, setLate] = useState(true) // 그림이 아직 안 나온다: 주인공이 빈 책 뒤에서 내다본다(잠깐이면 보이지 않는다)
  const end = useRef(onEnd); end.current = onEnd
  const clock = useRef(now); clock.current = now

  const finish = useCallback((reachedEnd: boolean) => {
    if (finished.current) return
    finished.current = true
    if (stall.current) clearTimeout(stall.current)
    const v = video.current
    v?.pause()
    const result: WatchResult = story ? watchResult(story, playedRanges(v), reachedEnd) : { watchedFull: false, listenedSeconds: 0 }
    if (story && childId) recordWatchListen(deviceStorage(), childId, kstDay(clock.current()), story, result.listenedSeconds)
    end.current(result)
  }, [story, childId])

  const armStall = useCallback(() => {
    if (stall.current) clearTimeout(stall.current)
    stall.current = setTimeout(() => finish(false), WATCH_STALL_MS)
  }, [finish])

  useEffect(() => {
    finished.current = false
    if (!src) { finish(false); return }
    const v = video.current
    armStall()
    // 책을 연 누름에 이어 소리와 함께 튼다. 막히면(자동 재생 거부) 소리 없는 영상은 들은 시간이 아니므로 책으로 넘어간다.
    v?.play()?.catch(() => finish(false))
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); finish(false) } }
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('keydown', key); if (stall.current) clearTimeout(stall.current) }
  }, [src, finish, armStall])

  if (!story || !src) return null
  const line = sentenceAt(story, ms)
  return <section className="pw-story" aria-label="보는 이야기" data-watch-story={story.storyId}>
    <video ref={video} className="pw-video" src={src} playsInline preload="auto" disablePictureInPicture tabIndex={-1} aria-hidden="true"
      onTimeUpdate={event => { setMs(event.currentTarget.currentTime * 1000); if (event.currentTarget.currentTime > 0) setLate(false); armStall() }} onWaiting={() => setLate(true)} onPlaying={() => setLate(false)}
      onEnded={() => finish(true)} onError={() => finish(false)} />
    {late && <WaitStage state="late" after={700} />}
    {!late && <BookHost className="pw-host" group={groupOfIsland(islandOf(story.storyId))} telling={!!line && ms < line.speechEndMs} page={line?.n ?? 0} style={{ position: 'absolute' }} />}
    <p className="pw-caption" lang="en" aria-hidden="true" data-on={line ? '' : undefined}>{line?.text ?? ''}</p>
    <div className="pw-skip"><KidsHoldExit onOpen={() => finish(false)} label="Skip the story" hint="Grown-ups: hold it, or press Enter or Escape, to skip the story." /></div>
  </section>
}
