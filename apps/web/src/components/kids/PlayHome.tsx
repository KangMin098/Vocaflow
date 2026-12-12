// apps/web/src/components/kids/PlayHome.tsx
'use client'
// 동료의 집 만들기: 금화로 가구를 사서 방 격자에 놓는다(놓을 때 떨어져 통통 튀는 모션, 동료가 방 안을 돌아다닌다).
// 방은 학습 이정표로 열린다(lib/play-content/home.ts). 집 꾸미기 아이템(place 'home')도 가구 옆에 놓는다. 성장에 산입하지 않는다.
// 놓인 가구는 골라서 뒤집기·돌리기, 세트를 한 방에 모으면 세트 완성, 날마다 한 번 동료가 놀러 와 한마디 한다(점수 판정 없음).
import { FlipHorizontal2, Hand, Lock, Package, RotateCw, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { bag, buyFurniture, cellPose, cozinessTotal, cozyRank, flipItem, FURNITURE, homeItemArt, homeItemName, markVisit, pickUp, place, poseTransform, ROOMS, roomCells, setProgress, shouldVisit, turnItem, visitComment, type FurnitureId, type HomeItemId, type RoomId } from '@/lib/play-content/home'
import { decorationsFor } from '@/lib/play-content/decorations'
import type { CompanionState } from '@/lib/play-content/companions'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { sfx } from '@/lib/play-content/sfx'
import { CoinMark, useGranted, useHome, useWallet } from './PlayCompanions'
import { PlayBurst } from './PlayBurst'
import './play-home.css'

const BY_ID = Object.fromEntries(FURNITURE.map(item => [item.id, item])) as Record<FurnitureId, (typeof FURNITURE)[number]>

function FurnitureArt({ id, transform }: { id: HomeItemId; transform?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="play-home-art" src={homeItemArt(id)} alt="" aria-hidden="true" draggable={false} style={transform ? { transform } : undefined} />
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
  const forSale = FURNITURE.filter(item => !home.owned.includes(item.id))
  const total = cozinessTotal(home)
  const { rank, ratio } = cozyRank(total)
  const sets = setProgress(home)
  const doneHere = sets.filter(item => item.done && item.room === room)
  const chosen = selected !== null && cells[selected] ? selected : null
  const chosenId = chosen !== null ? cells[chosen] : null
  const tapCell = (cell: number) => {
    if (!open) return
    if (holding) {
      save(place(home, room, cell, holding, decor)); setHolding(null); setSelected(cell)
      setDropped(prev => ({ cell, n: (prev?.n ?? 0) + 1 })); sfx('stamp')
    } else if (cells[cell]) {
      setSelected(chosen === cell ? null : cell); sfx('tap')
    }
  }
  const lift = () => {
    if (chosen === null || !chosenId) return
    setHolding(chosenId); save(pickUp(home, room, chosen)); setSelected(null); sfx('tap')
  }
  const pickRoom = (id: RoomId) => { setRoom(id); setSelected(null) }
  return <section className="play-home" aria-labelledby="play-home-title">
    <h3 id="play-home-title" className="break-keep">{companion ? `${companion.companion.name}의 집` : '동료의 집'}</h3>
    <div className="play-home-cozy">
      <span className="break-keep">아늑함 {rank}</span>
      <span className="play-home-cozy-bar" role="meter" aria-label={`아늑함 ${rank}단계 (5단계 중)`} aria-valuemin={1} aria-valuemax={5} aria-valuenow={rank}>
        {[1, 2, 3, 4, 5].map(step => <i key={step} data-on={step < rank || undefined} data-now={step === rank || undefined}
          style={step === rank ? { ['--fill' as string]: `${Math.round((rank === 5 ? 1 : ratio) * 100)}%` } : undefined} />)}
      </span>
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
          {!unlocked && <Lock size={14} aria-hidden="true" />}{item.name}
        </button>
      })}
    </div>
    <div className="play-home-room" data-room={room} data-locked={!open || undefined} data-holding={holding || undefined} data-glow={(open && doneHere.length > 0) || undefined}>
      <span className="play-home-scene" aria-hidden="true"><i className="play-home-window" /><i className="play-home-light" /></span>
      {!open
        ? <p className="play-home-locked break-keep"><Lock size={18} aria-hidden="true" /> {current.need}이면 열려요</p>
        : <>
            <ol className="play-home-grid" aria-label={`${current.name} 칸`}>
              {cells.map((id, cell) => <li key={cell}>
                <button type="button" onClick={() => tapCell(cell)} data-dropped={(dropped?.cell === cell) || undefined} key={dropped?.cell === cell ? dropped.n : 0}
                  data-selected={chosen === cell || undefined}
                  aria-label={id ? holding ? `${cell + 1}번 칸의 ${homeItemName(id)}와 바꿔 놓기` : `${homeItemName(id)} — 눌러서 고르기` : holding ? `${cell + 1}번 칸에 ${homeItemName(holding)} 놓기` : `${cell + 1}번 빈칸`}>
                  {id && <FurnitureArt id={id} transform={poseTransform(cellPose(home, room, cell))} />}
                </button>
              </li>)}
            </ol>
            {companion && companion.stage > 0 && <span className="play-home-pet" aria-hidden="true" data-cheer={doneHere.length > 0 || undefined} key={`pet-${doneHere.length}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/kids/${companion.companion.art}-${companion.stage}.webp`} alt="" draggable={false} />
            </span>}
            {visit && companion && room === 'room' && <div className="play-home-visit" role="status">
              <p className="break-keep"><b>{companion.companion.name}</b> {visit}</p>
              <button type="button" onClick={() => setVisit(null)} aria-label="말풍선 닫기"><X size={16} aria-hidden="true" /></button>
            </div>}
            {doneHere.length > 0 && <p className="play-home-set-banner break-keep" key={doneHere.map(item => item.set.id).join()}>
              {doneHere.map(item => item.set.name).join(' · ')} 완성! 아늑함 +{doneHere.reduce((sum, item) => sum + item.set.bonus, 0)}
            </p>}
          </>}
    </div>
    {chosen !== null && chosenId && !holding && open && <div className="play-home-tools" role="group" aria-label={`${homeItemName(chosenId)} 모양 바꾸기`}>
      <button type="button" onClick={() => { save(flipItem(home, room, chosen)); sfx('tap') }}><FlipHorizontal2 size={18} aria-hidden="true" /><span className="break-keep">뒤집기</span></button>
      <button type="button" onClick={() => { save(turnItem(home, room, chosen)); sfx('tap') }}><RotateCw size={18} aria-hidden="true" /><span className="break-keep">돌리기</span></button>
      <button type="button" onClick={lift}><Hand size={18} aria-hidden="true" /><span className="break-keep">들기</span></button>
      <button type="button" onClick={() => setSelected(null)} aria-label="고르기 그만"><X size={18} aria-hidden="true" /></button>
    </div>}
    <p className="play-home-hint break-keep" role="status">
      {holding ? <>{homeItemName(holding)}을(를) 놓을 칸을 눌러요 <button type="button" className="play-home-cancel" onClick={() => setHolding(null)}><X size={14} aria-hidden="true" /> 그만 들기</button></> : '가구를 누르면 뒤집기·돌리기·들기를 할 수 있어요'}
    </p>
    {inBag.length > 0 && <div className="play-home-bag">
      <b className="break-keep"><Package size={16} aria-hidden="true" /> 가방</b>
      <ul>{inBag.map(id => <li key={id}><button type="button" aria-pressed={holding === id} onClick={() => { setHolding(holding === id ? null : id); setSelected(null) }} aria-label={`${homeItemName(id)} 들기`}><span className="play-home-bag-art"><FurnitureArt id={id} /></span><small className="break-keep">{homeItemName(id)}</small></button></li>)}</ul>
    </div>}
    {forSale.length > 0 && <div className="play-home-shop">
      <b className="break-keep">가구 상점 <span className="play-shop-price"><CoinMark size={16} />{balance}</span></b>
      <ul>{forSale.map(item => <li key={item.id} data-tier={item.tier}>
        <button type="button" disabled={balance < item.price} onClick={() => buy(item.id)} aria-label={balance >= item.price ? `${item.name} 금화 ${item.price}개로 사기` : `${item.name} — 금화 ${item.price - balance}개 더 모으면 살 수 있어요`}>
          <span className="play-home-shop-art"><FurnitureArt id={item.id} /></span>
          <small className="break-keep">{item.name}</small>
          <span className="play-shop-price"><CoinMark size={14} />{item.price}</span>
        </button>
      </li>)}</ul>
    </div>}
    {bought && <div className="play-home-got" key={bought} aria-hidden="true"><PlayBurst pieces={10} /></div>}
  </section>

  function buy(id: FurnitureId) {
    if (balance < BY_ID[id].price) return
    save(buyFurniture(home, id)); setBought(id); setHolding(id); setSelected(null); sfx('coin')
  }
}
