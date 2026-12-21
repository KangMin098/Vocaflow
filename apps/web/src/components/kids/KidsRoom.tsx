// apps/web/src/components/kids/KidsRoom.tsx
'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Ear, LoaderCircle, RefreshCw, ShoppingBag, Star, Undo2, X } from 'lucide-react'
import type { KidsRewardsState, RoomSlot } from '@/app/kids/_data/rewards'
import type { KidsB5Interaction } from './KidsGuardian'
import { Moru } from './Moru'
import { autoCueSrc } from '@/lib/play-content/guide-cue'

export interface KidsRoomAudio { intro: string; buy: string; equipped: string; error: string; shortStars: string }
export interface KidsRoomProps {
  profileId: string
  state: KidsRewardsState | null
  onPurchase: (itemId: string) => Promise<KidsRewardsState>
  onEquip: (itemId: string | null, slot: RoomSlot) => Promise<KidsRewardsState>
  onReload?: () => Promise<KidsRewardsState>
  onChange?: (state: KidsRewardsState) => void
  onClose: () => void
  timeReached?: boolean
  play: (src: string) => void
  audioRecovery?: ReactNode
  audio: KidsRoomAudio
  onInteraction?: (action: KidsB5Interaction) => void
}

/** Original pictorial furniture; only the server's equipped items appear in the room. */
function Decoration({ slot }: { slot: RoomSlot }) {
  return <svg className="kids-room-decoration" viewBox="0 0 160 160" aria-hidden="true">
    {slot === 'seat' ? <g stroke="var(--kids-ink)" strokeWidth="4" strokeLinejoin="round"><path d="M41 112L34 147M119 112L127 147" fill="none" /><path d="M32 97Q6 57 35 42Q43 16 64 30Q79 8 95 30Q120 16 127 44Q153 58 129 99Z" fill="#ffbeac" /><path d="M43 92L35 49M62 90L63 35M81 89V29M101 90L120 48" fill="none" stroke="#cd826d" strokeWidth="3" /><path d="M30 91Q78 73 130 91L126 121Q78 137 34 121Z" fill="#ffe5bd" /></g> : slot === 'lamp' ? <g stroke="var(--kids-ink)" strokeWidth="4" strokeLinejoin="round"><path d="M79 71V134" fill="none" /><ellipse cx="80" cy="143" rx="38" ry="10" fill="#e3b77b" /><path d="M22 77Q28 18 80 14Q134 19 139 77Q79 101 22 77Z" fill="#b7db8a" /><path d="M80 22Q59 53 53 82M80 22Q104 52 111 82" fill="none" stroke="#72a674" strokeWidth="3" /><path d="M88 91V111" fill="none" /><circle cx="88" cy="113" r="5" fill="#ffd45f" /></g> : <g stroke="var(--kids-ink)" strokeWidth="4"><ellipse cx="80" cy="91" rx="72" ry="46" fill="#a9deda" /><ellipse cx="80" cy="91" rx="60" ry="35" fill="none" stroke="#4d999f" strokeWidth="3" /><path d="M80 62L89 81L111 84L95 99L99 120L80 109L61 120L65 99L49 84L71 81Z" fill="#ffd45f" strokeLinejoin="round" /></g>}
  </svg>
}

export function KidsRoom(props: KidsRoomProps) { return <RoomDialog key={props.profileId} {...props} /> }
function RoomDialog({ state, onPurchase, onEquip, onReload, onChange, onClose, play, audio, audioRecovery, onInteraction, timeReached = false }: KidsRoomProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [snapshot, setSnapshot] = useState(state)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const sending = useRef(false)
  const mounted = useRef(true)
  const ended = useRef(false)
  const opened = useRef(onInteraction)
  useEffect(() => { mounted.current = true; const element = dialog.current; element?.showModal(); opened.current?.('room_open'); return () => { mounted.current = false; element?.close() } }, [])
  useEffect(() => { setSnapshot(state) }, [state])
  useEffect(() => {
    if (!timeReached || busy || sending.current || ended.current) return
    ended.current = true
    onClose(); const cue = autoCueSrc('see-you'); if (cue) play(cue)
  }, [timeReached, busy, onClose, play])
  const selected = snapshot?.available ? snapshot.items.find(item => item.id === selectedId) : undefined
  const owned = !!selected && !!snapshot?.purchasedItemIds.includes(selected.id)
  const equipped = !!selected && snapshot?.equipped[selected.slot] === selected.id
  const affordable = !!selected && !!snapshot && selected.price <= snapshot.balance
  async function change(reload = false) {
    if (sending.current || (reload ? !onReload : !snapshot?.available || !selected || (!owned && !affordable))) return
    sending.current = true; setBusy(true); setError(false)
    const action = reload ? 'reload' : owned ? 'equip' : 'buy'
    try {
      const next = reload ? await onReload!() : owned ? await onEquip(equipped ? null : selected!.id, selected!.slot) : await onPurchase(selected!.id)
      if (!mounted.current) return
      if (!next.available) throw new Error('Unavailable receipt')
      setSnapshot(next); onChange?.(next)
      if (action !== 'reload') { const cue = autoCueSrc('well-done'); if (cue) play(cue); onInteraction?.(action === 'buy' ? 'room_buy' : 'room_equip') }
    } catch { if (mounted.current) { setError(true); const cue = autoCueSrc('try-again'); if (cue) play(cue) } }
    finally { sending.current = false; if (mounted.current) setBusy(false) }
  }
  return <dialog ref={dialog} className="kids-room-dialog kids-room-shop" aria-label="핍의 방" onCancel={onClose} aria-busy={busy}>
    <header className="kids-room-topbar">
      <button type="button" className="kids-button" aria-label="방 꾸미기 안내 듣기" onClick={() => play(snapshot && !snapshot.available ? audio.error : selected && !owned && !affordable ? audio.shortStars : audio.intro)}><Ear size={36} /></button>
      {snapshot?.available ? <div className="kids-room-balance" role="img" aria-label={`쓸 수 있는 별 ${snapshot.balance}개`} data-testid="kids-room-balance"><Star aria-hidden="true" fill="currentColor" /><span aria-hidden="true">{snapshot.balance}</span></div> : <span />}
      <button type="button" className="kids-button" aria-label="방 닫기" onClick={onClose}><X size={34} /></button>
    </header>
    <div className="kids-room-interior" aria-label="저장된 방 꾸미기">
      <div className="kids-room-window" aria-hidden="true"><span /></div><div className="kids-room-floor" aria-hidden="true" />
      {snapshot?.available && snapshot.items.filter(item => snapshot.purchasedItemIds.includes(item.id) && snapshot.equipped[item.slot] === item.id).map(item => <div key={item.id} className={`kids-room-installed kids-room-installed-${item.slot}`} role="img" aria-label={`${item.title} 놓여 있음`}><Decoration slot={item.slot} /></div>)}
      <Moru className="kids-room-pip" mood="happy" />
    </div>
    {!snapshot ? <div className="kids-room-notice" role="status"><LoaderCircle aria-hidden="true" /><span className="kids-sr">저장된 별과 방을 불러오고 있어요.</span></div> : !snapshot.available ? <div className="kids-room-notice" role="alert"><Ear aria-hidden="true" /><span className="kids-sr">저장된 별과 방을 확인하지 못했어요.</span>{onReload && <button type="button" className="kids-button" disabled={busy} aria-label="별과 방 다시 불러오기" onClick={() => void change(true)}><RefreshCw /></button>}</div> : <>
      <div className="kids-room-catalog" role="group" aria-label="방 꾸미기 물건">
        {snapshot.items.map(item => {
          const hasItem = snapshot.purchasedItemIds.includes(item.id)
          return <button key={item.id} type="button" className="kids-room-item" data-testid={`kids-room-item-${item.id}`} disabled={busy} aria-label={`${item.title}${hasItem ? ', 갖고 있음' : `, 별 ${item.price}개`}`} aria-pressed={selectedId === item.id} onClick={() => { if (sending.current) return; setSelectedId(item.id); setError(false); if (!hasItem && item.price > snapshot.balance) play(audio.shortStars) }}><Decoration slot={item.slot} />{hasItem ? <Check className="kids-room-owned" aria-hidden="true" /> : <span className="kids-room-price" aria-hidden="true"><Star fill="currentColor" />{item.price}</span>}</button>
        })}
      </div>
      <div className="kids-room-action-area">
        {selected && <>
          <div className="kids-room-cost" aria-hidden="true">{!owned && Array.from({ length: selected.price }, (_, index) => <Star key={index} fill="currentColor" />)}</div>
          <button type="button" className="kids-button kids-room-confirm" data-testid="kids-room-confirm" disabled={busy || (!owned && !affordable)} aria-label={owned ? `${selected.title} ${equipped ? '치우기' : '놓기'}` : `별 ${selected.price}개로 ${selected.title} 구입`} onClick={() => void change()}>{busy ? <LoaderCircle size={38} /> : owned ? equipped ? <Undo2 size={38} /> : <Check size={38} /> : <ShoppingBag size={38} />}</button>
          {!owned && !affordable && <span className="kids-sr" role="status">별이 더 모이면 이 물건을 고를 수 있어요.</span>}
        </>}
      </div>
    </>}
    {error && <div className="kids-room-notice" role="alert"><RefreshCw aria-hidden="true" /><span className="kids-sr">저장 결과를 확인하지 못했어요. 같은 그림 단추로 다시 시도해 주세요.</span></div>}
    {audioRecovery}
  </dialog>
}
