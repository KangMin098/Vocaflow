// apps/web/src/components/kids/PlayHome.tsx
'use client'
// 동료의 집 만들기: 금화로 가구를 사서 방 격자에 놓는다(놓을 때 떨어져 통통 튀는 모션, 동료가 방 안을 돌아다닌다).
// 방은 학습 이정표로 열린다(lib/play-content/home.ts). 집 꾸미기 아이템(place 'home')도 가구 옆에 놓는다. 성장에 산입하지 않는다.
import { Lock, Package, X } from 'lucide-react'
import { useState } from 'react'
import { bag, buyFurniture, coziness, FURNITURE, homeItemArt, homeItemName, pickUp, place, ROOMS, roomCells, type FurnitureId, type HomeItemId, type RoomId } from '@/lib/play-content/home'
import { decorationsFor } from '@/lib/play-content/decorations'
import type { CompanionState } from '@/lib/play-content/companions'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { sfx } from '@/lib/play-content/sfx'
import { CoinMark, useGranted, useHome, useWallet } from './PlayCompanions'
import { PlayBurst } from './PlayBurst'

const BY_ID = Object.fromEntries(FURNITURE.map(item => [item.id, item])) as Record<FurnitureId, (typeof FURNITURE)[number]>

function FurnitureArt({ id }: { id: HomeItemId }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="play-home-art" src={homeItemArt(id)} alt="" aria-hidden="true" draggable={false} />
}

export function PlayHome({ growth, childId, companion }: { growth: PlayGrowth; childId?: string; companion: CompanionState | null }) {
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
  if (!childId) return null
  const current = ROOMS.find(item => item.id === room)!
  const open = current.open(growth)
  const cells = roomCells(home, room)
  const inBag = bag(home, decor)
  const forSale = FURNITURE.filter(item => !home.owned.includes(item.id))
  const tapCell = (cell: number) => {
    if (!open) return
    if (holding) {
      save(place(home, room, cell, holding, decor)); setHolding(null)
      setDropped(prev => ({ cell, n: (prev?.n ?? 0) + 1 })); sfx('stamp')
    } else if (cells[cell]) {
      setHolding(cells[cell]); save(pickUp(home, room, cell)); sfx('tap')
    }
  }
  const buy = (id: FurnitureId) => {
    if (balance < BY_ID[id].price) return
    save(buyFurniture(home, id)); setBought(id); setHolding(id); sfx('coin')
  }
  return <section className="play-home" aria-labelledby="play-home-title">
    <h3 id="play-home-title" className="break-keep">{companion ? `${companion.companion.name}의 집` : '동료의 집'} <em>아늑함 {coziness(home)}</em></h3>
    <div className="play-home-tabs" role="tablist" aria-label="방 고르기">
      {ROOMS.map(item => {
        const unlocked = item.open(growth)
        return <button key={item.id} type="button" role="tab" aria-selected={room === item.id} onClick={() => setRoom(item.id)}>
          {!unlocked && <Lock size={14} aria-hidden="true" />}{item.name}
        </button>
      })}
    </div>
    <div className="play-home-room" data-room={room} data-locked={!open || undefined} data-holding={holding || undefined}>
      {!open
        ? <p className="play-home-locked break-keep"><Lock size={18} aria-hidden="true" /> {current.need}이면 열려요</p>
        : <>
            <ol className="play-home-grid" aria-label={`${current.name} 칸`}>
              {cells.map((id, cell) => <li key={cell}>
                <button type="button" onClick={() => tapCell(cell)} data-dropped={(dropped?.cell === cell) || undefined} key={dropped?.cell === cell ? dropped.n : 0}
                  aria-label={id ? `${homeItemName(id)} — 눌러서 들기` : holding ? `${cell + 1}번 칸에 ${homeItemName(holding)} 놓기` : `${cell + 1}번 빈칸`}>
                  {id && <FurnitureArt id={id} />}
                </button>
              </li>)}
            </ol>
            {companion && companion.stage > 0 && <span className="play-home-pet" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/kids/${companion.companion.art}-${companion.stage}.webp`} alt="" draggable={false} />
            </span>}
          </>}
    </div>
    <p className="play-home-hint break-keep" role="status">
      {holding ? <>{homeItemName(holding)}을(를) 놓을 칸을 눌러요 <button type="button" className="play-home-cancel" onClick={() => setHolding(null)}><X size={14} aria-hidden="true" /> 그만 들기</button></> : '가방이나 상점에서 가구·집 꾸미기를 골라 방에 놓아요'}
    </p>
    {inBag.length > 0 && <div className="play-home-bag">
      <b className="break-keep"><Package size={16} aria-hidden="true" /> 가방</b>
      <ul>{inBag.map(id => <li key={id}><button type="button" aria-pressed={holding === id} onClick={() => setHolding(holding === id ? null : id)} aria-label={`${homeItemName(id)} 들기`}><FurnitureArt id={id} /></button></li>)}</ul>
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
}
