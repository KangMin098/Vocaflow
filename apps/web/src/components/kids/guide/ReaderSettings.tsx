// apps/web/src/components/kids/guide/ReaderSettings.tsx
'use client'
import { useId, useRef, useState } from 'react'
import { Focus, Moon, Settings2, Sun, WholeWord, X } from 'lucide-react'
import { GUIDE_FLOW } from '@/lib/play-content/guide-flow'

const speeds = [GUIDE_FLOW.slowRate, 1, 1.2]
const sizes = [1, 1.2, 1.4]
interface Preferences { focus: boolean; night: boolean; spaced: boolean; size: number; speed: number }
const defaults: Preferences = { focus: false, night: false, spaced: false, size: 1, speed: 1 }

function read(key: string | null): Preferences {
  if (!key) return defaults
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}')
    return {
      focus: raw.focus === true, night: raw.night === true, spaced: raw.spaced === true,
      size: sizes.includes(raw.size) ? raw.size : 1, speed: speeds.includes(raw.speed) ? raw.speed : 1,
    }
  } catch { return defaults }
}

export function useReaderSettings(childId?: string) {
  const key = childId ? 'everyen-play-reader:v1:' + childId : null
  const [prefs, setPrefs] = useState(() => read(key))
  const speed = useRef(prefs.speed)
  function change(patch: Partial<Preferences>) {
    const next = { ...prefs, ...patch }
    speed.current = next.speed
    setPrefs(next)
    try { if (key) localStorage.setItem(key, JSON.stringify(next)) } catch { /* 저장소가 닫혀도 현재 책에 적용 */ }
  }
  return { prefs, change, speed }
}

export function ReaderSettings({ prefs, change, audio, text }: {
  prefs: Preferences; change: (patch: Partial<Preferences>) => void; audio: boolean; text: boolean
}) {
  const [open, setOpen] = useState(false)
  const panel = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  function close() { setOpen(false); trigger.current?.focus() }
  return <div className="reader-settings" onKeyDown={e => { if (e.key === 'Escape' && open) { e.stopPropagation(); close() } }}>
    <button type="button" ref={trigger} aria-label="읽기 설정" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}>
      {open ? <X aria-hidden size={32} /> : <Settings2 aria-hidden size={32} />}
    </button>
    {open && <div className="reader-options" role="group" aria-label="읽기 환경" id={panel}>
      {text && <div role="group" aria-label="글자 크기">
        {sizes.map(size => <button key={size} type="button" aria-label={`글자 크기 ${Math.round(size * 100)}%`} aria-pressed={prefs.size === size}
          onClick={() => change({ size })}><span aria-hidden style={{ fontSize: 22 * size }}>Aa</span></button>)}
      </div>}
      {text && <button type="button" aria-label="낱말 간격 넓히기" aria-pressed={prefs.spaced} onClick={() => change({ spaced: !prefs.spaced })}><WholeWord aria-hidden size={32} /></button>}
      {text && <button type="button" aria-label="한 문장에 집중" aria-pressed={prefs.focus} onClick={() => change({ focus: !prefs.focus })}><Focus aria-hidden size={32} /></button>}
      <button type="button" aria-label="어두운 바탕" aria-pressed={prefs.night} onClick={() => change({ night: !prefs.night })}>
        {prefs.night ? <Sun aria-hidden size={30} /> : <Moon aria-hidden size={30} />}
      </button>
      {audio && <div role="group" aria-label="낭독 속도">{speeds.map(speed => <button key={speed} type="button" aria-pressed={prefs.speed === speed}
        aria-label={`낭독 속도 ${speed}배`} onClick={() => change({ speed })}>{speed}×</button>)}</div>}
    </div>}
  </div>
}
