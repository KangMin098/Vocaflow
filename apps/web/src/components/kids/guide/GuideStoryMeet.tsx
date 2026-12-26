// apps/web/src/components/kids/guide/GuideStoryMeet.tsx
'use client'
// STEM L6 미리 만나기(PLAY_STORYWEAVER_STEM §3.4) — 책 앞에서 이야기 낱말을 그림과 소리로 먼저 만난다.
// 그림으로 보일 수 있는 낱말은 그림 + 소리, 추상 낱말은 쪽 그림 둘 중 낱말이 나오는 장면을 고른다.
// 만나기는 채점하지 않는다(숙달 산입 없음). 고른 뒤 맞는 장면을 보여 줄 뿐이다. 소리 클립이 없으면 소리 단추를 끈다(기기 음성 없음).
import { useEffect, useState } from 'react'
import { ArrowRight, Check, Images, Pointer, Users, Volume2 } from 'lucide-react'
import { sceneChoices, type StoryMeetWord } from '@/lib/play-content/story-meet'
import type { PlayClip } from './guide-types'
import './guide-story-meet.css'

export interface GuideStoryMeetProps {
  words: readonly StoryMeetWord[]
  /** 이 책의 사람·장소 이름 — 낱말 앞에 한 번 소개, 수에 넣지 않는다 */
  names?: readonly string[]
  pages: readonly { image: string; imageAlt: string }[]
  play: PlayClip
  onDone: () => void
}

export function GuideStoryMeet({ words, names = [], pages, play, onDone }: GuideStoryMeetProps) {
  const [namesShown, setNamesShown] = useState(names.length === 0)
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const word = words[at]
  const scene = word?.abstract && word.scenePage != null ? sceneChoices(word.scenePage, pages.length) : null

  useEffect(() => { if (!namesShown) return; setPicked(null); if (word?.sound) play(word.sound) }, [at, namesShown]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (namesShown && !words.length) onDone() }, [namesShown, words.length]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!namesShown) {
    return <section className="guide-meet" aria-label="책에 나오는 이름">
      <p className="guide-meet-ask"><Users size={36} aria-hidden /><span className="kids-sr">이 책에서 만날 이름이야</span></p>
      <ul className="guide-meet-names" lang="en">{names.map(name => <li key={name}>{name}</li>)}</ul>
      <button type="button" className="guide-next" onClick={() => setNamesShown(true)}><span className="kids-sr">{words.length ? '낱말 만나러 가기' : '책 읽으러 가기'}</span><ArrowRight size={32} aria-hidden /></button>
    </section>
  }
  if (!word) return null

  const next = () => (at + 1 < words.length ? setAt(at + 1) : onDone())
  const ready = !scene || picked !== null

  return <section className="guide-meet" aria-label="책 낱말 미리 만나기">
    <p className="guide-meet-count" aria-live="polite">{at + 1} / {words.length}</p>
    <h2 className="guide-meet-word" lang="en">{word.word}</h2>
    <button type="button" className="guide-meet-sound" aria-label="낱말 듣기" disabled={!word.sound} onClick={() => { if (word.sound) play(word.sound) }}><Volume2 size={32} aria-hidden /></button>
    {scene
      ? <>
          <p className="guide-meet-ask"><Images size={36} aria-hidden /><span className="kids-sr">이 낱말은 어느 장면에 나올까?</span></p>
          <div className="guide-meet-scenes">
            {scene.map(page => <button key={page} type="button" className="guide-meet-scene" aria-pressed={picked === page} data-scene={picked !== null && page === word.scenePage ? '' : undefined} disabled={picked !== null} onClick={() => setPicked(page)}>
              <img src={pages[page].image} alt={pages[page].imageAlt} />
            </button>)}
          </div>
          {picked !== null && <p className="guide-meet-after" role="status">{picked === word.scenePage ? <Check size={32} aria-hidden /> : <Pointer size={32} aria-hidden />}<span className="kids-sr">{picked === word.scenePage ? '바로 그 장면이야!' : '이 낱말은 표시한 장면에 나와. 책에서 찾아보자.'}</span></p>}
        </>
      : word.picture && <img className="guide-meet-picture" src={word.picture} alt={word.word} />}
    <button type="button" className="guide-next" disabled={!ready} onClick={next}><span className="kids-sr">{at + 1 < words.length ? '다음 낱말' : '책 읽으러 가기'}</span><ArrowRight size={32} aria-hidden /></button>
  </section>
}
