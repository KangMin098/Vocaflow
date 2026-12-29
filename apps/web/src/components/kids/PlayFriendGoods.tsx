// apps/web/src/components/kids/PlayFriendGoods.tsx
// 63차 친구 책 · 빛조각 · 굿즈(PLAY_FRIEND_BOOKS_AND_GOODS_DESIGN) 뼈대 — PLAY_FRIENDS === '1' 일 때 FriendsShelf 안에만 놓인다.
//  - FriendBookView: 만난(레벨 유닛 여섯 마침) 친구의 책. 문항 쪽은 맞혀야 넘어간다(틀리면 답을 비추는 도움). 다 지나면 친구가 함께한다.
//  - HarbourShop(여섯씩) · Cabin(선반 · 벽에 놓기) · CollectionBook(친구마다 한 쪽, 빈칸 없음) · 가방 달기(셋까지)
// 아이 화면: 한국어 없음 · 남은 수 · 채운 비율 없음(가진 것만). 그림 · 글은 임시 자리(data-slot) — 콘텐츠 · Codex · D2 · D3 가 바꾼다.
'use client'
import { useMemo, useState } from 'react'
import { Gem, X } from 'lucide-react'
import { deviceMemory } from '@/lib/play-device/hero-picks'
import { canTurn, makeBook, passPage, pickOnPage, readBooks, type FriendBook } from '@/lib/play-world/friends/books'
import { BAG_SLOTS, buy, cabinSlots, canBag, canDisplay, canWall, goodsCatalog, heldShards, place, readGoods, shopShelf, toggleBag, SHARDS, type Good } from '@/lib/play-world/friends/goods'
import { ROSTER } from '@/lib/play-world/friends/roster'
import type { FriendView, WordFriendsView } from '@/lib/play-world/friends/friends'

const button = { minWidth: 56, minHeight: 56, fontSize: 22 } as const
const sheet = { position: 'fixed', inset: 0, zIndex: 72, overflow: 'auto', background: '#f6efe2', padding: 16, display: 'grid', alignContent: 'start', gap: 16 } as const
const say = (word: string) => { try { const u = new SpeechSynthesisUtterance(word); u.lang = 'en-US'; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u) } catch { /* 소리 없음 */ } }

function Close({ onClose }: { onClose: () => void }) {
  return <button type="button" className="kids-button" style={{ ...button, justifySelf: 'end' }} aria-label="Close" onClick={onClose}><X size={32} aria-hidden="true" /></button>
}

/** 친구 책 한 권. 넘기기 단추는 지난 쪽에서만 열린다 → 쪽만 넘겨서는 마쳐지지 않는다 */
export function FriendBookView({ book, childId, onFinish, onClose }: { book: FriendBook; childId: string; onFinish: () => void; onClose: () => void }) {
  const [at, setAt] = useState(0), [passed, setPassed] = useState(() => readBooks(deviceMemory(), childId).passed[String(book.level)] ?? []), [help, setHelp] = useState<string | null>(null)
  const page = book.pages[at], last = at === book.pages.length - 1
  const pick = (choice: string) => {
    const r = pickOnPage(page, choice)
    if (!r.passed) { setHelp(r.help); if (r.help) say(r.help); return }
    setHelp(null)
    const { memory, finishedNow } = passPage(deviceMemory(), childId, book, page.index)
    setPassed(memory.passed[String(book.level)] ?? [])
    if (finishedNow) onFinish()
  }
  return <div role="dialog" aria-modal="true" aria-label={`${book.name} book`} data-friend-book-open={book.level} style={sheet}>
    <Close onClose={onClose} />
    <article data-slot="book-page" data-page={at} data-kind={page.kind} style={{ display: 'grid', gap: 16, justifyItems: 'center' }}>
      {page.kind === 'meet'
        ? <p lang="en" style={{ fontSize: 28, margin: 0 }}>{book.name}</p>
        : <>
          <p lang="en" style={{ fontSize: 26, margin: 0 }}>{page.text}</p>
          <button type="button" className="kids-button" style={button} aria-label="Listen" onClick={() => say(page.answer)}>Listen</button>
          <div role="group" aria-label="Pick" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
            {page.choices.map(c => <button key={c} type="button" className="kids-button" lang="en" data-choice={c} data-help={help === c || undefined} aria-pressed={passed.includes(page.index) && c === page.answer}
              style={{ ...button, minWidth: 120, outline: help === c ? '4px solid #e9b949' : undefined }} onClick={() => pick(c)}>{c}</button>)}
          </div>
        </>}
    </article>
    <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
      {at > 0 && <button type="button" className="kids-button" style={button} aria-label="Back" onClick={() => { setHelp(null); setAt(at - 1) }}>Back</button>}
      {!last && <button type="button" className="kids-button" style={button} aria-label="Next page" disabled={!canTurn(page, passed)} onClick={() => { setHelp(null); setAt(at + 1) }}>Next</button>}
    </div>
  </div>
}

/** 가진 빛조각 — 가진 것만 보인다(남은 수 · 비율 없음) */
const Shards = ({ held }: { held: number }) => <p aria-label={`${held} light shards`} data-shards={held} style={{ margin: 0, fontSize: 22, display: 'flex', alignItems: 'center', gap: 6 }}><Gem size={28} aria-hidden="true" color="#c99a2e" />{held}</p>
const GoodArt = ({ good, size = 72 }: { good: Good; size?: number }) => <img src={good.art} alt={good.kind} width={size} height={size} data-slot="goods-art" data-good={good.id} style={{ borderRadius: 12, objectFit: 'contain', background: '#fff' }} />

type Panel = { kind: 'book'; friend: FriendView } | { kind: 'shop' } | { kind: 'cabin' } | { kind: 'collection' } | null

/** 홈 말벗 칸의 덧층: 책 표지(아직 함께하지 않은 만난 친구) · 가게 · 선실 · 모음 책 단추 */
export function FriendGoodsCorner({ view, childId, onJoined }: { view: WordFriendsView; childId: string; onJoined?: () => void }) {
  const [epoch, setEpoch] = useState(0), [panel, setPanel] = useState<Panel>(null), [selected, setSelected] = useState<string | null>(null)
  const catalog = useMemo(() => goodsCatalog(ROSTER), [])
  const books = useMemo(() => readBooks(deviceMemory(), childId), [childId, epoch]) // eslint-disable-line react-hooks/exhaustive-deps
  const goods = useMemo(() => readGoods(deviceMemory(), childId), [childId, epoch]) // eslint-disable-line react-hooks/exhaustive-deps
  const levelsDone = view.levelsDone ?? 0, joined = view.friends.filter(f => books.done.includes(f.level)).map(f => f.level)
  const earned = (view.earned ?? 0) + joined.length * SHARDS.book, held = heldShards(earned, catalog, goods.owned)
  const shelf = shopShelf(catalog, joined, levelsDone, goods.owned), mine = catalog.filter(g => goods.owned.includes(g.id))
  const refresh = () => setEpoch(e => e + 1), close = () => { setPanel(null); setSelected(null) }
  const waiting = view.friends.filter(f => !books.done.includes(f.level))
  return <div data-slot="friend-goods" style={{ display: 'grid', gap: 12 }}>
    {waiting.length > 0 && <ul aria-label="Friend books" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
      {waiting.map(f => <li key={f.id}><button type="button" className="kids-button" data-friend-book={f.level} aria-label={`${f.name} book`} style={{ ...button, padding: 4 }} onClick={() => setPanel({ kind: 'book', friend: f })}>
        <img src={f.image} alt="" width={64} height={64} data-slot="book-cover" style={{ borderRadius: 12, filter: 'grayscale(0.6)' }} />
      </button></li>)}
    </ul>}
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
      <Shards held={held} />
      <button type="button" className="kids-button" style={button} onClick={() => setPanel({ kind: 'shop' })}>Shop</button>
      <button type="button" className="kids-button" style={button} onClick={() => setPanel({ kind: 'cabin' })}>Cabin</button>
      <button type="button" className="kids-button" style={button} onClick={() => setPanel({ kind: 'collection' })}>Friends book</button>
    </div>

    {panel?.kind === 'book' && <FriendBookView book={makeBook({ level: panel.friend.level, island: Math.ceil(panel.friend.level / 5), id: panel.friend.id, name: panel.friend.name }, panel.friend.words ?? [])} childId={childId}
      onFinish={() => { refresh(); onJoined?.() }} onClose={() => { close(); refresh() }} />}

    {panel?.kind === 'shop' && <div role="dialog" aria-modal="true" aria-label="Harbour shop" data-slot="harbour-shop" style={sheet}>
      <Close onClose={close} /><Shards held={held} />
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 12 }}>
        {shelf.map(g => <li key={g.id} data-shop-item={g.id} style={{ display: 'grid', gap: 6, justifyItems: 'center' }}>
          <GoodArt good={g} />
          <button type="button" className="kids-button" style={button} disabled={held < g.price} aria-label={`Get ${g.kind} for ${g.price} light shards`}
            onClick={() => { if (buy(deviceMemory(), childId, g, shelf, earned, catalog)) refresh() }}><Gem size={20} aria-hidden="true" color="#c99a2e" />{g.price}</button>
        </li>)}
      </ul>
    </div>}

    {panel?.kind === 'cabin' && <div role="dialog" aria-modal="true" aria-label="Cabin" data-slot="cabin" style={sheet}>
      <Close onClose={close} />
      <section aria-label="Bag" data-slot="hero-bag" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {Array.from({ length: BAG_SLOTS }, (_, i) => { const g = catalog.find(x => x.id === goods.bag[i]); return <span key={i} data-bag-slot={i}>{g ? <GoodArt good={g} size={56} /> : <span style={{ display: 'inline-block', width: 56, height: 56 }} />}</span> })}
      </section>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(44px, 1fr))', gap: 8 }}>
        {cabinSlots(levelsDone).map(slot => { const g = catalog.find(x => x.id === goods.cabin[slot]); return <button key={slot} type="button" className="kids-button" data-cabin-slot={slot} aria-label={g ? `${slot} ${g.kind}` : slot}
          style={{ minHeight: 64, minWidth: 44, background: slot.startsWith('wall') ? '#e8dcc6' : '#d9c3a0' }}
          onClick={() => { const pickG = catalog.find(x => x.id === selected) ?? null; place(deviceMemory(), childId, slot, pickG, levelsDone); setSelected(null); refresh() }}>{g && <GoodArt good={g} size={48} />}</button> })}
      </div>
      <ul aria-label="My goods" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {mine.map(g => <li key={g.id} style={{ display: 'grid', gap: 4, justifyItems: 'center' }}>
          {(canDisplay(g) || canWall(g)) && <button type="button" className="kids-button" aria-pressed={selected === g.id} aria-label={`Place ${g.kind}`} style={{ ...button, padding: 4 }} onClick={() => setSelected(selected === g.id ? null : g.id)}><GoodArt good={g} size={56} /></button>}
          {canBag(g) && <button type="button" className="kids-button" aria-pressed={goods.bag.includes(g.id)} aria-label={`Bag ${g.kind}`} style={{ ...button, padding: 4 }} onClick={() => { toggleBag(deviceMemory(), childId, g); refresh() }}><GoodArt good={g} size={56} /></button>}
        </li>)}
      </ul>
    </div>}

    {panel?.kind === 'collection' && <div role="dialog" aria-modal="true" aria-label="Friends book" data-slot="collection-book" style={sheet}>
      <Close onClose={close} />
      {view.friends.filter(f => joined.includes(f.level)).map(f => <section key={f.id} data-collection-friend={f.level} aria-label={f.name} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <img src={f.image} alt={f.name} width={80} height={80} style={{ borderRadius: 16 }} />
        <button type="button" className="kids-button" style={button} aria-label={`Read ${f.name} book`} onClick={() => setPanel({ kind: 'book', friend: f })}>Read</button>
        {mine.filter(g => g.friendLevel === f.level).map(g => <GoodArt key={g.id} good={g} size={48} />)}
      </section>)}
    </div>}
  </div>
}
