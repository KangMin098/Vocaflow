// apps/web/src/components/kids/papercut/game-art/WordToys.tsx
// 낱말 놀잇감(r6 §3 — r5 그림 채점 「배우는 내용이 곧 놀잇감인가」): 홈·바다 지도의 물건에 영어 낱말 꼬리표가 달려 있고,
// 누르면 그 낱말을 녹음 목소리로 들려주며 흔들린다. 바다 지도에는 손 놀이 하나 — 낱말 카드를 끌어 맞는 물건에 붙인다.
// - 놀이(탐색)는 숙달·점수에 넣지 않는다. 틀리면 카드가 제자리로 돌아갈 뿐(벌점·기록 없음).
// - 끌기가 어려운 손·키보드: 카드를 누르면 집어 들고(aria-pressed) 그다음 물건을 누르면 붙인다.
// - 소리는 이미 있는 녹음 파일만 쓴다(새 음성 생성 없음). 숨은 <audio> 하나로 내 효과음이 말소리 동안 낮아진다(speechPlaying).
'use client'
import './word-toys.css'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { wobble, fold } from '../PapercutRoot'
import { gameAsset } from './context'
import { sfx, sfxContext } from '@/lib/play-content/sfx'

export type WordToySpec = {
  /** 영어 낱말(꼬리표 글 · 짝 맞추기 열쇠) */
  word: string
  /** 그림 주소(종이 공예 원화) */
  art: string
  /** 원화 이름(판정 원장 키 — word-<낱말> 또는 GAME_ASSETS 키) */
  layer: string
  /** 녹음 낱말 소리 */
  audio: string
  /** 놓을 자리(장면 상자 기준 %) — 그림 아래 가운데 */
  x: number
  y: number
  /** 그림 높이(CSS 길이) */
  h: string
  /** 꼬리표를 그림 왼쪽·오른쪽 어디에 다는가 */
  tag?: 'left' | 'right' | 'below'
  /** 늘 움직임: 둥실(물 위·하늘) · 폴짝(물고기) */
  motion?: 'bob' | 'hop'
}

let voice: HTMLAudioElement | null = null
/**
 * 미리 풀어 둔 낱말 녹음(r9 — r8 모션 채점: 숨은 audio 의 play() 는 꼬리표와 맞지만 실제 재생 시작 `playing` 이 48~167ms 늦었다.
 * 파일 받기·풀기가 누른 뒤에 일어났다). 바다에 들어올 때 기존 녹음 파일을 받아 효과음과 같은 소리 장치의 AudioBuffer 로 풀어 두고,
 * 누르면 그 버퍼를 바로 튼다. 새 음성 생성 없음 — 같은 녹음 파일이다.
 */
const buffers = new Map<string, AudioBuffer>()
const loading = new Set<string>()
export function warmWords(srcs: readonly string[]): void {
  const ctx = sfxContext()
  if (!ctx || typeof fetch === 'undefined') return
  for (const src of srcs) {
    if (!src || buffers.has(src) || loading.has(src)) continue
    loading.add(src)
    void fetch(src).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then(b => ctx.decodeAudioData(b))
      .then(buf => { buffers.set(src, buf) })
      .catch(() => undefined)
      .finally(() => loading.delete(src))
  }
}
let source: AudioBufferSourceNode | null = null
/** 풀어 둔 버퍼로 바로 낸다 — 장치가 깨어 있지 않거나 버퍼가 없으면 false(숨은 audio 로 낸다) */
function sayBuffer(src: string): boolean {
  const buf = buffers.get(src)
  const ctx = sfxContext()
  if (!buf || !ctx) return false
  if (ctx.state !== 'running') { void ctx.resume().catch(() => undefined); return false }
  try {
    source?.stop()
    const node = ctx.createBufferSource()
    node.buffer = buf
    node.connect(ctx.destination)
    node.start()
    source = node
    node.onended = () => { if (source === node) source = null }
    return true
  } catch { return false }
}
/** 낱말 소리 — 앞 낱말이 나는 중이면 끊고 새로 낸다 */
export function sayWord(src: string): void {
  if (typeof document === 'undefined') return
  const quick = sayBuffer(src)
  if (!voice) {
    voice = document.createElement('audio')
    voice.preload = 'auto'
    voice.hidden = true
    voice.dataset.wordToy = 'voice'
    document.body.appendChild(voice)
  }
  try {
    voice.pause()
    if (!voice.src.endsWith(src)) voice.src = src
    voice.currentTime = 0
    // 버퍼로 냈으면 숨은 audio 는 소리 없이(음량 0) 같은 길이로 돈다 — 효과음 낮추기(speechPlaying)가 「말소리 중」을 이 요소로 안다
    voice.volume = quick ? 0 : 1
    void voice.play().catch(() => undefined)
  } catch { /* 소리를 못 내도 놀이는 이어진다 */ }
}

/** 카드 놓을 자리의 물건(누름 상자 가운데 점이 아니라 그 상자 안 어디든) */
function toyAt(x: number, y: number, root: Element | null): HTMLElement | null {
  for (const el of document.elementsFromPoint(x, y)) {
    const t = (el as HTMLElement).closest<HTMLElement>('[data-word-target]')
    if (t && (!root || root.contains(t))) return t
  }
  return null
}

function shuffleOf(words: readonly string[], seed: number): string[] {
  const out = [...words]
  let s = seed || 1
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    const j = s % (i + 1)
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  // 카드 차례가 물건 차례와 같으면 한 칸 돌린다(그대로 내려놓기만 하는 놀이가 되지 않게)
  if (out.length > 1 && out.every((w, i) => w === words[i])) out.push(out.shift()!)
  return out
}

/**
 * 낱말 놀잇감 층 — toys 를 장면 상자 안 제자리에 놓는다. match 가 있으면 그 낱말들의 카드 쟁반을 아래 가운데에 둔다(끌어 붙이기 놀이).
 */
export function WordToys({ toys, match, seed = 7, className, onSay }: { toys: readonly WordToySpec[]; match?: readonly string[]; seed?: number; className?: string; /** 앱 목소리로 낼 때(홈 — 핍이 귀 기울인다). 없으면 숨은 audio */ onSay?: (audio: string) => void }) {
  const root = useRef<HTMLDivElement>(null)
  const tray = useRef<HTMLDivElement>(null)
  // 쟁반은 화면 크기 상자(.gm-host)에 그린다 — 그림 무대는 화면을 덮도록 커져 아래가 화면 밖으로 나갈 수 있다
  const [trayHost, setTrayHost] = useState<Element | null>(null)
  useEffect(() => { setTrayHost(root.current?.closest('.gm-host') ?? root.current?.parentElement ?? null) }, [])
  const [saying, setSaying] = useState<string | null>(null)
  const [pinned, setPinned] = useState<readonly string[]>([])
  const [held, setHeld] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ word: string; dx: number; dy: number } | null>(null)
  const start = useRef<{ x: number; y: number; moved: boolean; id: number } | null>(null)
  const sayTimer = useRef<number | undefined>(undefined)
  const cards = match?.length ? shuffleOf(match, seed) : []
  // 꼬리표·카드·쟁반은 판정 통과 종이 원화(빨간 끈 종이 꼬리표 · 오린 종이 띠) — 평면 색 면을 칠하지 않는다
  const tagArt = gameAsset('prop-tag')
  const stripArt = gameAsset('prop-ribbon')
  const all = toys.filter(t => match?.includes(t.word))
  const done = all.length > 0 && all.every(t => pinned.includes(t.word))
  // 앱 목소리로 내지 않는 놀잇감(바다)은 들어올 때 녹음을 미리 풀어 둔다
  const audioKey = onSay ? '' : toys.map(t => t.audio).join('|')
  useEffect(() => { if (audioKey) warmWords(audioKey.split('|')) }, [audioKey])

  function say(spec: WordToySpec, el: Element | null) {
    wobble(el, 'paper-tick')
    if (onSay) onSay(spec.audio)
    else sayWord(spec.audio)
    setSaying(spec.word)
    window.clearTimeout(sayTimer.current)
    sayTimer.current = window.setTimeout(() => setSaying(null), 1600)
  }
  /** 카드를 물건에 놓았다 — 맞으면 꼬리표가 초록 핀으로 붙고 낱말을 말한다, 아니면 카드가 돌아간다 */
  function place(word: string, target: HTMLElement | null, card: HTMLElement | null) {
    const spec = toys.find(t => t.word === target?.dataset.wordTarget)
    if (spec && spec.word === word) {
      setPinned(p => (p.includes(word) ? p : [...p, word]))
      setHeld(null)
      say(spec, target?.querySelector('.wt-art') ?? null)
      if (all.every(t => t.word === word || pinned.includes(t.word))) window.setTimeout(() => sfx('paper-flap'), 260)
      return true
    }
    fold(card)
    sfx('paper-tick')
    return false
  }

  function onToy(spec: WordToySpec, el: HTMLElement) {
    if (held) { place(held, el, tray.current?.querySelector<HTMLElement>(`[data-card="${held}"]`) ?? null); return }
    say(spec, el.querySelector('.wt-art'))
  }

  function down(word: string, e: ReactPointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return
    start.current = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  function move(word: string, e: ReactPointerEvent<HTMLButtonElement>) {
    const s = start.current
    if (!s || s.id !== e.pointerId) return
    const dx = e.clientX - s.x, dy = e.clientY - s.y
    if (!s.moved && Math.hypot(dx, dy) < 8) return
    s.moved = true
    setDrag({ word, dx, dy })
  }
  function up(word: string, e: ReactPointerEvent<HTMLButtonElement>) {
    const s = start.current
    start.current = null
    if (!s || s.id !== e.pointerId) return
    if (!s.moved) return // 누르기(click)로 처리
    const card = e.currentTarget
    // 놓는 자리의 물건을 찾는 동안 카드 자신은 가리지 않게 누름에서 뺀다
    card.style.pointerEvents = 'none'
    const target = toyAt(e.clientX, e.clientY, root.current)
    card.style.pointerEvents = ''
    setDrag(null)
    if (target) place(word, target, card)
    else { fold(card); sfx('paper-tick') }
    // 끌기 뒤 따라오는 click 이 「집어 들기」로 읽히지 않게
    card.dataset.dragged = 'true'
    window.setTimeout(() => { delete card.dataset.dragged }, 0)
  }
  function click(word: string, el: HTMLButtonElement) {
    if (el.dataset.dragged) return
    wobble(el, 'paper-flap')
    setHeld(h => (h === word ? null : word))
  }

  return (
    <div ref={root} className={`wt-layer${className ? ` ${className}` : ''}`} data-word-toys={toys.length} data-holding={held ?? undefined}>
      {toys.map(t => (
        <button key={t.word} type="button" className="wt-toy pc-touch" data-word-target={t.word} data-react="word"
          data-saying={saying === t.word || undefined} data-pinned={pinned.includes(t.word) || undefined} data-tag-hidden={(match?.includes(t.word) && !pinned.includes(t.word)) || undefined} data-motion={t.motion} data-tag={t.tag ?? 'below'}
          style={{ left: `${t.x}%`, top: `${t.y}%`, ['--wt-h' as string]: t.h } as CSSProperties}
          aria-label={held ? `${held} 카드를 ${t.word} 그림에 붙이기` : `${t.word} 낱말 듣기`}
          onClick={e => { e.stopPropagation(); onToy(t, e.currentTarget) }}>
          <img className="wt-art" src={t.art} alt="" draggable={false} data-game-layer={t.layer} />
          <span className="wt-tag pc-word" lang="en" aria-hidden="true">
            {tagArt && <img className="wt-tag-art" src={tagArt.src} alt="" draggable={false} data-game-layer={tagArt.key} />}
            <span className="wt-tag-word">{t.word}</span>
          </span>
        </button>
      ))}
      {cards.length > 0 && trayHost && createPortal(
        <div ref={tray} className="wt-tray" data-holding={held ?? undefined} role="group" aria-label="낱말 카드 — 끌거나 눌러서 맞는 그림에 붙이기" data-done={done || undefined}>
          {stripArt && <img className="wt-tray-art" src={stripArt.src} alt="" aria-hidden="true" draggable={false} data-game-layer={stripArt.key} />}
          {cards.map(word => {
            const isPinned = pinned.includes(word)
            const d = drag?.word === word ? drag : null
            return (
              <button key={word} type="button" className="wt-card pc-touch pc-word" lang="en" data-card={word} data-pinned={isPinned || undefined}
                data-dragging={d ? true : undefined} aria-pressed={held === word} disabled={isPinned}
                aria-label={isPinned ? `${word} 붙였어요` : `${word} 카드 집기`}
                style={d ? { translate: `${d.dx}px ${d.dy}px` } : undefined}
                onPointerDown={e => down(word, e)} onPointerMove={e => move(word, e)} onPointerUp={e => up(word, e)}
                onPointerCancel={() => { start.current = null; setDrag(null) }}
                onClick={e => { e.stopPropagation(); click(word, e.currentTarget) }}>
                {tagArt && <img className="wt-card-art" src={tagArt.src} alt="" draggable={false} data-game-layer={tagArt.key} />}
                <span className="wt-card-word">{word}</span>
              </button>
            )
          })}
          <span className="pc-sr" aria-live="polite">{done ? '모두 붙였어요' : ''}</span>
        </div>,
        trayHost,
      )}
    </div>
  )
}
