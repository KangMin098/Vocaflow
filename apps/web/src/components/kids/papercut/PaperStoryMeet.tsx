// apps/web/src/components/kids/papercut/PaperStoryMeet.tsx
'use client'
// 미리 만나기 오린 종이 판(STEM L6 · PLAY_STORYWEAVER_STEM §3.4) — GuideStoryMeet 과 같은 규칙·같은 소리·같은 onDone 을 오린 종이 장면으로 그린다.
// 낱말은 종이 위에 선 오린 글자 카드(그림과 함께), 핍이 낱말을 가리키고, 나팔새를 누르면 낱말 소리를 다시 듣는다.
// 채점·녹음 없음(숙달 산입 없음). 소리 클립이 없으면 나팔새를 끄고 그림만 보여 준다(기기 음성 없음).
// 지나온 걸음은 종이 잎으로 — 지금 잎은 크게 서고, 지난 잎에는 체크 표시가 붙는다(색만으로 구분하지 않는다).
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Pointer, VolumeX } from 'lucide-react'
import { sceneChoices } from '@/lib/play-content/story-meet'
import type { GuideStoryMeetProps } from '../guide/GuideStoryMeet'
import { CutButton, CutPaper } from './CutPaper'
import { seedOf } from './cut-shapes'
import { PaperCutWord, WORD_SPEAK_MS } from './PaperCutWord'
import { wobble } from './PapercutRoot'
import { Footprint, HornBird, OpenBook, PipFigure } from './art'
import './paper-meet.css'

export type PaperStoryMeetProps = GuideStoryMeetProps

/** 진행 잎 — 지난 잎(체크) · 지금 잎(크게) · 남은 잎(흐림). 화면 읽기에는 숫자 문장만 읽힌다. */
function MeetLeaves({ at, total }: { at: number; total: number }) {
  return <div className="pm-leaves">
    <p className="pm-count kids-sr" aria-live="polite">{at + 1} / {total}</p>
    <ol className="pm-leaf-row" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => {
        const state = i < at ? 'done' : i === at ? 'now' : 'later'
        return <li key={i} className="pm-leaf" data-leaf={state}>
          <svg viewBox="0 0 40 28" focusable="false">
            <path d="M2 14 C10 1 30 1 38 14 C30 27 10 27 2 14 Z" />
            <path d="M5 14 L35 14" className="pm-leaf-vein" />
          </svg>
          {state === 'done' && <Check className="pm-leaf-check" size={16} strokeWidth={3} />}
        </li>
      })}
    </ol>
  </div>
}

export function PaperStoryMeet({ words, names = [], pages, play, onDone }: PaperStoryMeetProps) {
  const [namesShown, setNamesShown] = useState(names.length === 0)
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const word = words[at]
  const scene = word?.abstract && word.scenePage != null ? sceneChoices(word.scenePage, pages.length) : null

  const say = (sound: string) => { play(sound); setSpeaking(true) }
  useEffect(() => { if (!namesShown) return; setPicked(null); if (word?.sound) say(word.sound) }, [at, namesShown]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (namesShown && !words.length) onDone() }, [namesShown, words.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!speaking) return
    const t = window.setTimeout(() => setSpeaking(false), WORD_SPEAK_MS)
    return () => window.clearTimeout(t)
  }, [speaking])

  if (!namesShown) {
    return <section className="pm-meet" aria-label="책에 나오는 이름">
      <div className="pm-stage">
        <PipFigure state="show" size={180} className="pm-pip" />
        <div className="pm-names-wrap">
          <p className="pm-ask"><OpenBook size={56} /><span className="kids-sr">이 책에서 만날 이름이야</span></p>
          <ul className="pm-names" lang="en">
            {names.map((name, i) => <li key={name} className="pm-stand-in" style={{ ['--pm-i' as string]: i }}>
              <CutPaper kind="tag" seed={seedOf(name)} fill="var(--pc-a-yellow, #FFC93C)" aspect={2.4} lift={2} className="pm-name-tag">
                <span className="pm-name">{name}</span>
              </CutPaper>
            </li>)}
          </ul>
        </div>
      </div>
      <CutButton kind="pebble" seed={41} fill="var(--pc-a-green, #22B573)" aspect={1.6} className="guide-next pm-next" onClick={() => setNamesShown(true)}>
        <span className="kids-sr">{words.length ? '낱말 만나러 가기' : '책 읽으러 가기'}</span>
        <Footprint size={34} /><ArrowRight size={36} strokeWidth={3} aria-hidden />
      </CutButton>
    </section>
  }
  if (!word) return null

  const next = () => (at + 1 < words.length ? setAt(at + 1) : onDone())
  const ready = !scene || picked !== null
  const seed = seedOf(word.word)
  const hear = () => { if (!word.sound) return; say(word.sound); wobble(cardRef.current) }

  return <section className="pm-meet" aria-label="책 낱말 미리 만나기">
    <MeetLeaves at={at} total={words.length} />
    <h2 className="kids-sr" lang="en">{word.word}</h2>
    <div className="pm-stage" key={at}>
      <PipFigure state={speaking ? 'show' : 'point'} size={190} className="pm-pip" />
      <div className="pm-card-col">
        <CutPaper ref={cardRef} kind="pebble" seed={seed} fill="var(--pc-paper, #FFF8EC)" aspect={1.25} lift={2} className="pm-card pm-stand-in">
          <PaperCutWord word={word.word} speaking={speaking} base standDelay={120} standStep={70} className="pm-word" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {!scene && word.picture && <img className="pm-picture" src={word.picture} alt={word.word} />}
        </CutPaper>
        {scene && <>
          <p className="pm-ask"><Pointer size={40} aria-hidden /><span className="kids-sr">이 낱말은 어느 장면에 나올까?</span></p>
          <div className="pm-scenes">
            {scene.map((page, i) => <button key={page} type="button" className="pm-scene pc-touch" style={{ ['--pm-i' as string]: i }} aria-pressed={picked === page} data-scene={picked !== null && page === word.scenePage ? '' : undefined} disabled={picked !== null} onClick={() => setPicked(page)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pages[page].image} alt={pages[page].imageAlt} />
              {picked !== null && page === word.scenePage && <span className="pm-scene-mark" aria-hidden="true"><Check size={28} strokeWidth={3} /></span>}
            </button>)}
          </div>
          {picked !== null && <p className="pm-after" role="status">{picked === word.scenePage ? <Check size={32} aria-hidden /> : <Pointer size={32} aria-hidden />}<span className="kids-sr">{picked === word.scenePage ? '바로 그 장면이야!' : '이 낱말은 표시한 장면에 나와. 책에서 찾아보자.'}</span></p>}
        </>}
      </div>
      <CutButton kind="cloud" seed={seed + 3} fill="var(--pc-a-blue, #2F80ED)" aspect={1.2} className="pm-hear" aria-label="낱말 듣기" disabled={!word.sound} data-silent={word.sound ? undefined : ''} onClick={hear}>
        <HornBird singing={speaking} size={84} />
        {!word.sound && <VolumeX className="pm-hear-off" size={28} strokeWidth={3} aria-hidden />}
      </CutButton>
    </div>
    <CutButton kind="pebble" seed={seed + 9} fill="var(--pc-a-green, #22B573)" aspect={1.6} className="guide-next pm-next" disabled={!ready} onClick={next}>
      <span className="kids-sr">{at + 1 < words.length ? '다음 낱말' : '책 읽으러 가기'}</span>
      <Footprint size={34} /><ArrowRight size={36} strokeWidth={3} aria-hidden />
    </CutButton>
  </section>
}
