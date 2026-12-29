// apps/web/src/components/kids/papercut/PaperBook.tsx
// 그림책 읽기 — 게임 그림 무대(읽기 쉼터 stage-book-island1) 위에 펼친 종이 책 한 권. 책은 네모가 허락된 유일한 물건이다.
// 판정·저장·쪽 넘김·낭독 따라 읽기는 BookActivity 가 그대로 갖는다 — 이 화면은 그 상태를 받아 모습만 그린다(PaperChoice 와 같은 나눔).
// 선 아이콘 없음: 앞 장면 = 거꾸로 선 발자국, 다시 읽어 주기 = 나팔새, 다음 = 발자국(Next). 쪽 표시는 숫자 대신 종이 잎.
// 예외 하나(20차 들으며 읽기): 누를 낱말·문장 다시 듣기 단추의 작은 귀 기호 — 누를 수 있음을 색만으로 알리지 않게.
'use client'
import { Fragment, useRef, useState, type ReactNode } from 'react'
import { Ear } from 'lucide-react'
import { useHoldScene } from './game-art/hold'
import unavailable from '@/lib/play-content/word-book-audio-only.json'
import { reviewedPhonicsWordPicture } from '@/lib/play-content/reviewed-phonics-pictures'
import { KidsFigure } from '../KidsFigure'
import type { KidsWord } from '../contracts'
import { wobble } from './PapercutRoot'
import { ArtScene, artSceneAttrs, useGameArtOn, useLayer } from './game-art/context'
import { useRegisterActiveScene } from './game-art/active-scene'
import { Footprint, HornBird, PipFigure } from './art'
import './paper-book.css'
import './paper-book-word-art.css'

// Only the known empty sheet cells get an audio control. Never use this in a quiz.
function WordBookIllustration({ word }: { word: KidsWord }) {
  const picture = reviewedPhonicsWordPicture(word).picture
  const audioOnly = picture && unavailable.some(({ word: key, meanings, original }) =>
    key === word.word && meanings.includes(word.ko) && picture.src === original.src &&
    picture.x === original.x && picture.y === original.y &&
    picture.rows === original.rows && picture.columns === original.columns)
  return audioOnly
    ? <span className="pb-audio-only" aria-hidden="true"><Ear size={54} /><strong lang="en">{word.word}</strong></span>
    : <KidsFigure word={word} size={104} />
}

export interface PaperBookSpot { x: number; y: number; word: KidsWord; active: boolean; onPress: () => void }

/** 문장 속 낱말. press 가 있으면 눌러 듣는 낱말(들으며 읽기 — 계약 판 14 §35) · pressLabel 은 그 단추의 이름. */
export interface PaperBookToken { text: string; lit: boolean; press?: () => void; pressLabel?: string }

/**
 * 문장별 낭독: 한 문장이 한 단추(눌러 그 문장만 다시 듣기). 읽는 중인 문장은 active, 그 낱말은 lit.
 * 누를 낱말이 있는 문장은 단추로 감싸지 않는다(단추 안 단추 금지) — 낱말 단추들 + 문장 끝 귀 단추(label = 문장 다시 듣기).
 */
export interface PaperBookSentence { tokens: readonly PaperBookToken[]; label: string; active: boolean; onPress: () => void }

export interface PaperBookProps {
  image: string
  imageAlt: string
  page: number
  pageCount: number
  spots: readonly PaperBookSpot[]
  showWordArt: boolean
  tokens: readonly { text: string; lit: boolean }[]
  narrating: boolean
  credit: ReactNode
  canBack: boolean
  onBack: () => void
  onReadAloud: () => void
  next: ReactNode
  status: ReactNode
  /** 있으면 글 띠를 문장 단추들로 그린다(tokens 대신). 없으면 예전처럼 tokens 한 줄. */
  sentences?: readonly PaperBookSentence[]
}

function PaperBookScene({ image, imageAlt, page, pageCount, spots, showWordArt, tokens, narrating, credit, canBack, onBack, onReadAloud, next, status, sentences }: PaperBookProps) {
  const artOn = useGameArtOn()
  const stage = useLayer('stage-book-island1')
  const self = useRef<HTMLDivElement>(null)
  useHoldScene(self)
  // 10회차 ④: 종이 공예 이야기 그림(3:2, 판정 통과 래스터 — public/kids/papercut/story/)은 책 쪽을 그 비율로 펴고 결을 덜 얹는다.
  // 책 자료(BookActivity)는 그림 비율을 넘기지 않으므로 로컬 그림 주소로 가른다 — 옛 평평한 그림(4:3)은 그대로.
  // 17차: DB 의 쪽 그림 주소(저장소 URL — 어드민이 바꾼 유닛 맞춤 그림)도 같은 틀로 — 그림을 읽은 뒤 가로세로 비율이 3:2 쪽(≥1.4)이면 이야기 그림으로 본다.
  // 한 책의 쪽 그림은 비율이 같으므로 마지막으로 읽은 비율을 다음 쪽까지 이어 쓴다(쪽마다 4:3 으로 튀었다 돌아오지 않게).
  const [wide, setWide] = useState(false)
  const storyArt = image.startsWith('/kids/papercut/story/') || wide
  // 17차: 낱말이 많은 쪽(12개 넘게 — 4줄로 넘어가 새·발자국과 겹쳤다)은 글 띠를 넓히고 글자를 줄인다.
  const wordTotal = sentences && sentences.length > 0 ? sentences.reduce((sum, sentence) => sum + sentence.tokens.length, 0) : tokens.length
  const longLine = wordTotal > 12 || undefined
  // 21차: 들으며 읽기 — 누를 낱말이 있는 쪽은 낱말마다 단추 여백이 붙어 글 띠가 세 줄로 늘었다(960×600 에서 화면 밖 · 나팔새와 겹침).
  const pressLine = sentences?.some(sentence => sentence.tokens.some(token => token.press)) || undefined
  return (
    <div ref={self} className="pb-scene kids-activity-board" {...artSceneAttrs('book', artOn)} data-game-art={stage ? 'on' : undefined} data-narrating={narrating || undefined} data-book-art={storyArt ? 'story' : undefined} data-word-art={showWordArt && spots.length === 2 && tokens.length === 0 && !sentences?.length ? 'pair' : undefined}>
      {stage && <img className="pb-stage" src={stage.src} width={stage.w} height={stage.h} alt="" aria-hidden="true" draggable={false} data-game-layer={stage.key} onPointerDown={event => wobble(event.currentTarget, 'paper-tick')} />}
      <div className="pb-book" data-papercut-book="reading">
        <span className="pb-cover" aria-hidden="true" />
        <div className="pb-page" data-page={page}>
          {/* 저자 그림은 제 비율 그대로 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="pb-picture" src={image} alt={imageAlt}
            onLoad={event => { const { naturalWidth: w, naturalHeight: h } = event.currentTarget; if (h > 0) setWide(w / h >= 1.4) }} />
          {spots.map((spot, index) => (
            <button key={index} type="button" className="pc-touch pb-spot" data-active={spot.active || undefined} data-art={showWordArt || undefined}
              style={{ left: `${spot.x}%`, top: `${spot.y}%` }} aria-label={`${spot.word.word} 듣기`}
              onClick={event => { wobble(event.currentTarget, 'paper-tick'); spot.onPress() }}>
              {showWordArt ? <WordBookIllustration word={spot.word} /> : <span className="pb-spot-dot" aria-hidden="true" />}
            </button>
          ))}
        </div>
        {sentences && sentences.length > 0 ? (
          <p className="pb-line" lang="en" data-reading={narrating || undefined} data-sentences={sentences.length} data-long={longLine} data-press-line={pressLine ? '' : undefined}>
            {sentences.map((sentence, index) => sentence.tokens.some(token => token.press) ? (
              <span key={index} className="pb-sentence" data-press="" data-active={sentence.active || undefined}>
                {sentence.tokens.map((token, at) => token.press ? <Fragment key={at}>
                  <button type="button" className="pc-touch pb-press" aria-label={token.pressLabel} data-lit={token.lit || undefined}
                    onClick={event => { wobble(event.currentTarget, 'paper-tick'); token.press?.() }}>{token.text}<Ear className="pb-press-ear" size={16} aria-hidden="true" /></button>{' '}
                </Fragment> : <span key={at} data-lit={token.lit || undefined}>{token.text} </span>)}
                <button type="button" className="pc-touch pb-sentence-ear" aria-label={sentence.label}
                  onClick={event => { wobble(event.currentTarget, 'paper-tick'); sentence.onPress() }}><Ear size={26} aria-hidden="true" /></button>{' '}
              </span>
            ) : (
              <button key={index} type="button" className="pb-sentence" aria-label={sentence.label} data-active={sentence.active || undefined}
                onClick={event => { wobble(event.currentTarget, 'paper-tick'); sentence.onPress() }}>
                {sentence.tokens.map((token, at) => <span key={at} data-lit={token.lit || undefined}>{token.text} </span>)}
              </button>
            ))}
          </p>
        ) : tokens.length > 0 && (
          <p className="pb-line" lang="en" data-reading={narrating || undefined} data-long={longLine}>
            {tokens.map((token, index) => <span key={index} data-lit={token.lit || undefined}>{token.text} </span>)}
          </p>
        )}
      </div>
      {credit}
      <span className="pb-pip" aria-hidden="true" onPointerDown={event => wobble(event.currentTarget, 'paper-flap')}>
        <PipFigure state={narrating ? 'listen' : 'idle'} pose={narrating ? 'listen' : 'read'} />
      </span>
      <nav className="pb-tools" aria-label="책 넘기기">
        <button type="button" className="pc-touch pb-back" aria-label="앞 장면" aria-disabled={!canBack || undefined} data-disabled={!canBack || undefined} onClick={event => { if (!canBack) { wobble(event.currentTarget, 'paper-tick'); return } wobble(event.currentTarget, 'paper-swish'); onBack() }}><Footprint size={60} /></button>
        <button type="button" className="pc-touch pb-read" aria-label="이 장면 읽어 주기" onClick={event => { wobble(event.currentTarget, 'paper-flap'); onReadAloud() }}><HornBird singing={narrating} /></button>
        <span className="pb-leaves" data-papercut-book="ribbon" role="img" aria-label={`${pageCount}장 중 ${page + 1}장`}>
          {Array.from({ length: pageCount }, (_, index) => <i key={index} data-active={index === page || undefined} data-read={index < page || undefined} />)}
        </span>
        {next}
      </nav>
      {status}
    </div>
  )
}

/** 화면 단위 그림 스위치 — book 화면의 그림이 다 모였을 때만 새 그림, 아니면 임시 SVG 전부 */
export function PaperBook(props: PaperBookProps) {
  useRegisterActiveScene('book')
  return <ArtScene name="book"><PaperBookScene {...props} /></ArtScene>
}
