// apps/web/src/components/kids/PlayHome.tsx
'use client'
// 동료의 집 만들기: 금화로 가구를 사서 방에 놓는다(놓을 때 떨어져 통통 튀는 모션, 동료가 방 바닥을 돌아다닌다).
// 방은 벽 줄(창문·등·모빌 4칸)과 원근이 있는 바닥 두 줄(뒤쪽은 작게·위쪽)로 나뉜다. 가구마다 놓이는 면이 정해져 있다(lib/play-content/home.ts).
// 빈칸은 은은한 점선 자리로 보이고, 가구를 들거나 끌 때는 놓을 수 있는 칸만 밝게, 못 놓는 칸은 흐리게 한다.
// 가방 가구는 끌어다 칸에 놓는다(포인터 이벤트 — 손가락·마우스, 칸에 미리보기). 누르기로 들고 칸 누르기도 그대로(키보드 대체 — 못 놓는 칸은 건너뛴다).
// 놓인 가구를 누르면 영어 이름을 en-US 음성으로 들려주고 철자를 잠깐 보여 준다(음성이 없으면 글자만). 고른 가구는 돌리기(좌우)·들기.
// 세트를 완성한 방은 벽지·불빛 테마가 바뀌고, 동료는 침대·의자·피아노로 가서 자기·앉기·듣기를 한다. 날마다 한 번 놀러 와 한마디 한다(점수 판정 없음).
import { eun } from '@/lib/play-content/josa'
import { FlipHorizontal2, Hand, Lock, Package, Volume2, X } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { bag, buyFurniture, cellDepth, cellPose, cellSurface, companionSpots, cozinessTotal, cozyRank, fitsCell, flipItem, FLOOR_CELLS, FURNITURE, GRID, homeItemArt, homeItemEnglish, homeItemHue, homeItemName, homeItemSurface, markVisit, pickUp, place, poseTransform, ROOMS, roomCells, roomTheme, setProgress, shouldVisit, SURFACE_LABEL, visitComment, WALL_CELLS, type FurnitureId, type HomeItemId, type RoomId, type Surface } from '@/lib/play-content/home'
import { decorationsFor } from '@/lib/play-content/decorations'
import type { CompanionState } from '@/lib/play-content/companions'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { sfx } from '@/lib/play-content/sfx'
import { speakEnglish } from '@/lib/play-content/speak'
import { CoinMark, useGranted, useHome, useWallet } from './PlayCompanions'
import { PlayBurst } from './PlayBurst'
import './play-home.css'

const BY_ID = Object.fromEntries(FURNITURE.map(item => [item.id, item])) as Record<FurnitureId, (typeof FURNITURE)[number]>
/** 상점은 싼 것부터(같은 값이면 목록 순서) */
const SHOP_ORDER = [...FURNITURE].sort((a, b) => a.price - b.price)

function FurnitureArt({ id, transform }: { id: HomeItemId; transform?: string }) {
  const hue = homeItemHue(id)
  const style: Record<string, string> = {}
  if (transform && transform !== 'none') style.transform = transform
  if (hue) style['--hue'] = `${hue}deg`
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="play-home-art" src={homeItemArt(id)} alt="" aria-hidden="true" draggable={false} style={style as CSSProperties} />
}

/** 놓이는 면 꼬리표(글자 — 색만으로 전하지 않는다) */
function SurfaceTag({ surface }: { surface: Surface }) {
  return <em className="play-home-surface break-keep" data-surface={surface}>{surface === 'wall' ? '벽에 걸기' : '바닥에 놓기'}</em>
}

/** 칸 이름 — 벽 1~4, 바닥 뒤 1~4, 바닥 앞 1~4 */
function cellName(cell: number): string {
  const depth = cellDepth(cell)
  const n = (cell % GRID.cols) + 1
  return depth === null ? `벽 ${n}번` : depth === 'back' ? `바닥 뒤 ${n}번` : `바닥 앞 ${n}번`
}

/** day: 오늘 날 번호(주입) — 없으면 논 날 수로 대신한다. 날 번호마다 한 번 동료가 놀러 온다. */
export function PlayHome({ growth, childId, companion, day }: { growth: PlayGrowth; childId?: string; companion: CompanionState | null; day?: number }) {
  const [home, save] = useHome(childId)
  const balance = useWallet(growth, childId)
  const [room, setRoom] = useState<RoomId>('room')
  const [gifts] = useGranted(childId)
  const [events] = useGranted(childId, 'events')
  const [boughtDecor] = useGranted(childId, 'bought')
  const decor = decorationsFor('home', growth, [...gifts, ...events, ...boughtDecor])
  const [holding, setHolding] = useState<HomeItemId | null>(null)
  const [dropped, setDropped] = useState<{ cell: number; n: number } | null>(null)
  const [bought, setBought] = useState<FurnitureId | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [visit, setVisit] = useState<string | null>(null)
  const [word, setWord] = useState<{ cell: number; en: string; n: number } | null>(null)
  const [drag, setDrag] = useState<{ id: HomeItemId; x: number; y: number; over: number | null } | null>(null)
  const press = useRef<{ id: HomeItemId; x: number; y: number; pointer: number; moved: boolean } | null>(null)
  const justDragged = useRef(false)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    // 동료가 가구로 갔다가 다시 거니는 주기(시계를 읽지 않고 간격만 센다)
    const timer = setInterval(() => setTick(value => value + 1), 7000)
    return () => clearInterval(timer)
  }, [])
  const today = day ?? growth.playDays ?? 0
  const visitor = !!companion && companion.stage > 0
  useEffect(() => {
    if (!childId || !visitor || !shouldVisit(home, today)) return
    setVisit(visitComment(home, 'room'))
    save(markVisit(home, today))
    // 날 번호·동료가 바뀔 때만 방문을 정한다(방을 고칠 때마다 다시 오지 않는다)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [childId, visitor, today])
  if (!childId) return null
  const current = ROOMS.find(item => item.id === room)!
  const open = current.open(growth)
  const cells = roomCells(home, room)
  const inBag = bag(home, decor)
  const forSale = SHOP_ORDER.filter(item => !home.owned.includes(item.id))
  const total = cozinessTotal(home)
  const { rank, ratio } = cozyRank(total)
  const sets = setProgress(home)
  const doneHere = sets.filter(item => item.done && item.room === room)
  const chosen = selected !== null && cells[selected] ? selected : null
  const chosenId = chosen !== null ? cells[chosen] : null
  const chosenEn = chosenId ? homeItemEnglish(chosenId) : ''
  const theme = open ? roomTheme(home, room) : null
  const spots = open ? companionSpots(home, room) : []
  const spot = spots.length > 0 && tick % 2 === 1 ? spots[Math.floor(tick / 2) % spots.length] : null
  const held = drag?.id ?? holding
  const heldSurface = held ? homeItemSurface(held) : null

  /** 영어 이름 들려주기 + 철자 잠깐 보이기(음성이 없는 기기는 글자만) */
  const say = (id: HomeItemId, cell: number) => {
    const en = homeItemEnglish(id)
    if (!en) return
    speakEnglish(en)
    setWord(prev => ({ cell, en, n: (prev?.n ?? 0) + 1 }))
  }
  /** 칸에 놓기 — 맞지 않는 면이면 놓지 않고 false */
  const putAt = (cell: number, id: HomeItemId): boolean => {
    const next = place(home, room, cell, id, decor)
    if (next === home) return false
    save(next); setSelected(cell)
    setDropped(prev => ({ cell, n: (prev?.n ?? 0) + 1 })); sfx('stamp')
    say(id, cell)
    return true
  }
  const cellAt = (x: number, y: number): number | null => {
    const target = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cell]')
    return target ? Number(target.dataset.cell) : null
  }
  const dragStart = (event: ReactPointerEvent<HTMLButtonElement>, id: HomeItemId) => {
    if (!open || (event.pointerType === 'mouse' && event.button !== 0)) return
    press.current = { id, x: event.clientX, y: event.clientY, pointer: event.pointerId, moved: false }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
  const dragMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = press.current
    if (!start || start.pointer !== event.pointerId) return
    if (!start.moved && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8) return
    if (!start.moved) { start.moved = true; setHolding(null); setSelected(null); sfx('tap') }
    setDrag({ id: start.id, x: event.clientX, y: event.clientY, over: cellAt(event.clientX, event.clientY) })
  }
  const dragEnd = (event: ReactPointerEvent<HTMLButtonElement>, drop: boolean) => {
    const start = press.current
    if (!start || start.pointer !== event.pointerId) return
    press.current = null
    if (!start.moved) return
    justDragged.current = true
    const cell = drop ? cellAt(event.clientX, event.clientY) : null
    setDrag(null)
    // 맞지 않는 면에 떨어뜨리면 손에 든 채로 남겨 놓을 수 있는 칸을 밝혀 준다
    if (cell !== null && !putAt(cell, start.id)) { setHolding(start.id); sfx('tap') }
  }
  const tapCell = (cell: number) => {
    if (!open) return
    const id = cells[cell]
    if (holding) {
      if (putAt(cell, holding)) setHolding(null)
    } else if (id) {
      const again = chosen === cell
      setSelected(again ? null : cell); sfx('tap')
      if (!again) say(id, cell)
    }
  }
  const lift = () => {
    if (chosen === null || !chosenId) return
    setHolding(chosenId); save(pickUp(home, room, chosen)); setSelected(null); setWord(null); sfx('tap')
  }
  const pickRoom = (id: RoomId) => { setRoom(id); setSelected(null); setWord(null) }

  const renderCell = (cell: number) => {
    const id = cells[cell]
    const fits = held ? fitsCell(held, cell) : null
    const name = cellName(cell)
    const label = holding
      ? fits
        ? id ? `${name} 칸의 ${homeItemName(id)}와 ${homeItemName(holding)} 바꿔 놓기` : `${name} 칸에 ${homeItemName(holding)} 놓기`
        : `${name} 칸 — ${eun(homeItemName(holding))} ${SURFACE_LABEL[cellSurface(cell)]}에 못 놓아요`
      : id ? `${name} 칸 ${homeItemName(id)}${homeItemEnglish(id) ? `, 영어로 ${homeItemEnglish(id)}` : ''} — 눌러서 고르고 듣기` : `${name} 빈칸`
    return <li key={cell}>
      <button type="button" className="play-home-cell" onClick={() => tapCell(cell)} data-cell={cell} disabled={!!holding && !fits}
        data-fit={fits === true || undefined} data-nofit={fits === false || undefined} data-filled={id ? true : undefined}
        data-over={(drag?.over === cell && fits) || undefined} data-dropped={(dropped?.cell === cell) || undefined}
        data-selected={chosen === cell || undefined} aria-label={label}>
        {!id && <span className="play-home-slot" aria-hidden="true" />}
        {id && <FurnitureArt key={dropped?.cell === cell ? dropped.n : 0} id={id} transform={poseTransform(cellPose(home, room, cell))} />}
        {drag?.over === cell && fits && <span className="play-home-ghost" aria-hidden="true"><FurnitureArt id={drag.id} /></span>}
        {word?.cell === cell && id && <b className="play-home-word" lang="en" aria-hidden="true" key={`w${word.n}`}>{word.en}</b>}
      </button>
    </li>
  }
  const pet = companion && companion.stage > 0
    ? <span className="play-home-pet" aria-hidden="true" data-cheer={doneHere.length > 0 || undefined} key={`pet-${doneHere.length}`}
        data-act={spot?.action} data-depth={spot?.depth} style={spot ? { ['--col' as string]: spot.col, ['--cols' as string]: GRID.cols } : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/kids/${companion.companion.art}-${companion.stage}.webp`} alt="" draggable={false} />
        {spot && <b className="play-home-pet-say break-keep" key={`${spot.cell}-${tick}`}>{spot.caption}</b>}
      </span>
    : null

  return <section className="play-home" aria-labelledby="play-home-title">
    <h3 id="play-home-title" className="break-keep">{companion ? `${companion.companion.name}의 집` : '동료의 집'}</h3>
    <div className="play-home-cozy">
      <span className="play-home-cozy-label break-keep">아늑함 <b>{rank}</b><small>/5</small></span>
      <span className="play-home-cozy-bar" role="meter" aria-label={`아늑함 ${rank}단계 (5단계 중)`} aria-valuemin={1} aria-valuemax={5} aria-valuenow={rank}>
        {[1, 2, 3, 4, 5].map(step => <i key={step} data-on={step < rank || undefined} data-now={step === rank || undefined}
          style={step === rank ? { ['--fill' as string]: `${Math.round((rank === 5 ? 1 : ratio) * 100)}%` } : undefined} />)}
      </span>
      <small className="play-home-cozy-why break-keep">가구를 놓을수록, 귀한 가구일수록, 세트를 모을수록 올라가요</small>
    </div>
    <ul className="play-home-sets" aria-label="가구 세트 모으기">
      {sets.map(item => <li key={item.set.id} data-done={item.done || undefined} className="break-keep">
        {item.set.name} {item.have}/{item.set.items.length}
      </li>)}
    </ul>
    <div className="play-home-tabs" role="tablist" aria-label="방 고르기">
      {ROOMS.map(item => {
        const unlocked = item.open(growth)
        return <button key={item.id} type="button" role="tab" aria-selected={room === item.id} onClick={() => pickRoom(item.id)}>
          {!unlocked && <Lock size={14} aria-hidden="true" />}<span className="break-keep">{item.name}</span>
        </button>
      })}
    </div>
    <div className="play-home-room" data-room={room} data-locked={!open || undefined} data-holding={held ? heldSurface ?? undefined : undefined}
      data-glow={(open && doneHere.length > 0) || undefined} data-theme={theme || undefined} data-dragging={drag ? true : undefined}>
      <span className="play-home-scene" aria-hidden="true"><i className="play-home-light" /></span>
      {!open
        ? <p className="play-home-locked break-keep"><Lock size={18} aria-hidden="true" /> {current.need}이면 열려요</p>
        : <>
            <ol className="play-home-wall" aria-label={`${current.name} 벽 — 창문·등·모빌을 거는 칸`}>
              {WALL_CELLS.map(renderCell)}
            </ol>
            <div className="play-home-floor" role="group" aria-label={`${current.name} 바닥`}>
              <ol className="play-home-row" data-depth="back" aria-label="바닥 뒤쪽 칸">
                {FLOOR_CELLS.filter(cell => cellDepth(cell) === 'back').map(renderCell)}
              </ol>
              <ol className="play-home-row" data-depth="front" aria-label="바닥 앞쪽 칸">
                {FLOOR_CELLS.filter(cell => cellDepth(cell) === 'front').map(renderCell)}
              </ol>
              {pet}
            </div>
            {visit && companion && room === 'room' && <div className="play-home-visit" role="status">
              <p className="break-keep"><b>{companion.companion.name}</b> {visit}</p>
              <button type="button" onClick={() => setVisit(null)} aria-label="말풍선 닫기"><X size={16} aria-hidden="true" /></button>
            </div>}
            {doneHere.length > 0 && <p className="play-home-set-banner break-keep" key={doneHere.map(item => item.set.id).join()}>
              {doneHere.map(item => item.set.name).join(' · ')} 완성! 아늑함 +{doneHere.reduce((sum, item) => sum + item.set.bonus, 0)}
            </p>}
          </>}
    </div>
    {chosen !== null && chosenId && !holding && open && <div className="play-home-tools" role="group" aria-label={`${homeItemName(chosenId)} 바꾸기`}>
      {chosenEn && <button type="button" className="play-home-say" lang="en" onClick={() => { say(chosenId, chosen); sfx('tap') }} aria-label={`${homeItemName(chosenId)} 영어로 ${chosenEn} 듣기`}>
        <Volume2 size={18} aria-hidden="true" />{chosenEn}
      </button>}
      <button type="button" onClick={() => { save(flipItem(home, room, chosen)); sfx('tap') }} aria-label={`${homeItemName(chosenId)} 좌우로 돌리기`}><FlipHorizontal2 size={18} aria-hidden="true" /><span className="break-keep">돌리기</span></button>
      <button type="button" onClick={lift}><Hand size={18} aria-hidden="true" /><span className="break-keep">들기</span></button>
      <button type="button" onClick={() => setSelected(null)} aria-label="고르기 그만"><X size={18} aria-hidden="true" /></button>
    </div>}
    <p className="play-home-hint break-keep" role="status">
      {holding
        ? <>{eun(homeItemName(holding))} {SURFACE_LABEL[homeItemSurface(holding)]} 칸에 놓아요. 밝은 칸을 눌러요 <button type="button" className="play-home-cancel" onClick={() => setHolding(null)}><X size={14} aria-hidden="true" /> 그만 들기</button></>
        : inBag.length > 0 ? '가방 가구를 끌어 칸에 놓거나, 눌러 든 뒤 칸을 눌러요. 벽걸이는 벽에, 가구는 바닥에 놓아요' : '가구를 누르면 영어 이름을 듣고 돌리기·들기를 할 수 있어요'}
    </p>
    {inBag.length > 0 && <div className="play-home-bag">
      <b className="break-keep"><Package size={16} aria-hidden="true" /> 가방</b>
      <ul>{inBag.map(id => <li key={id}><button type="button" aria-pressed={holding === id} data-lifted={drag?.id === id || undefined}
        onPointerDown={event => dragStart(event, id)} onPointerMove={dragMove} onPointerUp={event => dragEnd(event, true)} onPointerCancel={event => dragEnd(event, false)}
        onClick={() => { if (justDragged.current) { justDragged.current = false; return } setHolding(holding === id ? null : id); setSelected(null) }}
        aria-label={`${homeItemName(id)} 들기 — ${SURFACE_LABEL[homeItemSurface(id)]}에 놓아요`}>
        <span className="play-home-bag-art"><FurnitureArt id={id} /></span><small className="break-keep">{homeItemName(id)}</small><SurfaceTag surface={homeItemSurface(id)} />
      </button></li>)}</ul>
    </div>}
    {forSale.length > 0 && <div className="play-home-shop">
      <b className="break-keep">가구 상점 <span className="play-shop-price"><CoinMark size={16} />{balance}</span></b>
      <ul>{forSale.map(item => <li key={item.id} data-tier={item.tier}>
        <button type="button" disabled={balance < item.price} onClick={() => buy(item.id)} aria-label={`${item.name}(${item.en}, ${SURFACE_LABEL[item.surface]}) ${balance >= item.price ? `금화 ${item.price}개로 사기` : `— 금화 ${item.price - balance}개 더 모으면 살 수 있어요`}`}>
          <span className="play-home-shop-art"><FurnitureArt id={item.id} /></span>
          <small className="break-keep">{item.name}</small>
          <SurfaceTag surface={item.surface} />
          <span className="play-shop-price"><CoinMark size={14} />{item.price}</span>
        </button>
      </li>)}</ul>
    </div>}
    {drag && <span className="play-home-drag" aria-hidden="true" style={{ left: drag.x, top: drag.y }} data-over={drag.over !== null || undefined}><FurnitureArt id={drag.id} /></span>}
    {bought && <div className="play-home-got" key={bought} aria-hidden="true"><PlayBurst pieces={10} /></div>}
  </section>

  function buy(id: FurnitureId) {
    if (balance < BY_ID[id].price) return
    save(buyFurniture(home, id)); setBought(id); setHolding(id); setSelected(null); sfx('coin')
  }
}
