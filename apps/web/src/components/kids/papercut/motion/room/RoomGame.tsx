// apps/web/src/components/kids/papercut/motion/room/RoomGame.tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import { RoomRound, type Place } from './room-round'
import styles from './room.module.css'

/** 같은 다리 달린 장난감 상자. 뒤의 공만 상자에 가리고, 안의 공은 앞턱에 가린다. */
function ToyBox({ place }: { place: Place }) {
  const [x, y] = { in: [112, 118], on: [112, 47], under: [112, 193], behind: [187, 110] }[place]
  const ball = <g transform={`translate(${x} ${y})`}>
    <circle r="29" cy="3" fill="#ac4838" />
    <circle r="29" fill="#ee6552" />
    <path d="M-28 -7Q-8 11 27 -10L29 1Q-5 24 -28 5Z" fill="#ffe795" />
    <path d="M-18 -14Q-13 -21 -5 -22" stroke="#ffab84" strokeWidth="5" fill="none" strokeLinecap="round" />
  </g>
  return <svg aria-hidden="true" viewBox="0 0 230 238">
    <ellipse cx="115" cy="220" rx="90" ry="10" fill="#674725" opacity=".14" />
    {place === 'behind' && ball}
    <path d="M48 145H66L60 214Q53 222 45 215ZM158 145H176L179 214Q173 222 164 216Z" fill="#985329"/>
    <path d="M39 80H185V151Q185 162 173 162H51Q39 162 39 151Z" fill="#ae632d" />
    <path d="M39 81H185V145Q185 156 173 156H51Q39 156 39 145Z" fill="#efac50" />
    <rect x="54" y="85" width="116" height="62" rx="10" fill="#7c4631" />
    <path d="M54 139L73 126H151L170 139V148H54Z" fill="#c78045"/>
    <rect x="32" y="74" width="160" height="16" rx="8" fill="#267675"/>
    <rect x="32" y="69" width="160" height="15" rx="7" fill="#58b9aa"/>
    {place !== 'behind' && ball}
    <path d="M47 139H177V149Q177 153 168 153H55Q47 153 47 147Z" fill="#ffcb72" />
  </svg>
}

export function RoomGame({ seed, reduced, onReady }: { seed: number; reduced: boolean; onReady: () => void }) {
  const [round, setRound] = useState(() => new RoomRound(seed))
  const [view, setView] = useState(() => round.view())
  const [placed, setPlaced] = useState<Place | null>(null)
  const [retry, setRetry] = useState(false)
  const first = useRef<HTMLButtonElement>(null)
  const locked = useRef(false)
  const nextSeed = useRef(seed)
  useEffect(() => { onReady() }, [onReady])
  useEffect(() => {
    if (!placed) return
    const timer = setTimeout(() => {
      setView(round.view())
      setPlaced(null)
      locked.current = false
    }, 900)
    return () => clearTimeout(timer)
  }, [round, placed])
  useEffect(() => { if (!placed) first.current?.focus() }, [view, placed])

  function choose(slot: number) {
    if (!view || locked.current) return
    // 문장 녹음 전까지 개발자용 글로만 제시. 듣기 근거와 영수증을 만들지 않는다.
    const answer = round.pick(slot, false)
    setRetry(!answer.right)
    if (answer.right) {
      locked.current = true
      setPlaced(view.options[slot])
    } else setView(round.view())
  }

  function restart() {
    const next = new RoomRound(++nextSeed.current)
    setRound(next)
    setView(next.view())
  }

  return <section lang="en" className={styles.room} aria-label="Decorate the room" data-reduced={reduced}>
    {view ? <>
      <h2 aria-live="polite">{placed ? 'Yes!' : round.prompt()}</h2>
      <div className={styles.choices}>
        {view.options.map((place, i) => (
          <button key={i} type="button" ref={i === 0 ? first : undefined}
            aria-label={`Ball ${place} the box`} disabled={!!placed}
            data-placed={placed === place} data-hint={view.hint === i}
            onClick={() => choose(i)}>
            <ToyBox place={place} />
            {view.hint === i && !placed && <span>Here</span>}
          </button>
        ))}
      </div>
      <div role="status">{retry && 'Try again.'}</div>
    </> : <button ref={first} type="button" className={styles.again} onClick={restart}>Play again</button>}
  </section>
}
