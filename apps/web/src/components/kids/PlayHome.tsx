// apps/web/src/components/kids/PlayHome.tsx
'use client'
// 동료의 집 만들기: 금화로 가구를 사서 방에 놓는다(놓을 때 떨어져 통통 튀는 모션, 동료가 방 바닥을 돌아다닌다).
// 방은 벽 줄(창문·등·모빌 4칸)과 원근이 있는 바닥 두 줄(6칸씩, 뒤쪽은 작게·위쪽)로 나뉜다. 가구마다 놓이는 면이 정해져 있다(lib/play-content/home.ts).
// 러그·매트는 바닥 칸 아래층에 깔려 같은 칸의 가구 밑에 겹친다. 칸을 다시 누르면 위 가구 → 아래 러그 순서로 고른다.
// 빈칸은 평소 아주 은은하고, 가구를 들거나 끌 때만 놓을 수 있는 칸이 밝게, 못 놓는 칸은 흐리게 보인다.
// 가방 가구는 끌어다 칸에 놓는다(포인터 이벤트 — 손가락·마우스, 칸에 미리보기). 누르기로 들고 칸 누르기도 그대로(키보드 대체 — 못 놓는 칸은 건너뛴다).
// 놓인 가구를 누르면 영어 이름을 en-US 음성으로 들려주고 철자를 잠깐 보여 준다(음성이 없으면 글자만). 고른 가구는 색칠하기·돌리기(좌우)·들기.
// 색칠하기: 영어 색 이름(red·blue…)을 눌러 듣고 고르면 그 가구 색이 바뀐다(무료). 벽지·바닥재는 금화로 사서 방마다 고른다(고르면 영어 이름을 들려준다).
// 방 미션: 주제 낱말 가구 셋을 그 방에 놓으면 동료가 새 동작·영어 대사를 한다(성장에 산입하지 않는다).
// 세트를 완성한 방은 벽지·불빛 테마가 바뀌고, 동료는 가구 옆 빈 바닥 칸으로 가서 자기·앉기·듣기·읽기·놀기를 한다. 날마다 한 번 놀러 와 한마디 한다(점수 판정 없음).
// 동료는 늘 빈 바닥 칸에만 선다(가구를 가리지 않는다). 놓인 가구를 누르면 동료가 그 옆으로 가서 쓰고 영어 한마디(I love my bed!)를 들려준다(금화 없음).
// 빈칸 자리 표시는 가구를 들었을 때·키보드 초점일 때만 보인다(평소엔 벽지·마루만 보이는 방). 빈 방에 가방 가구가 있으면 방 안에서 골라 놓기를 권한다(사거나 놓기를 대신하지 않는다).
// 색 도감: 가구마다 칠해 본 색을 모은다(처음 색 포함, 무료). 뒤집기(좌우)도 무료.
// 영어 손님 주문: 사흘마다 방마다 손님 동료가 영어로 가구를 주문한다. 처음엔 듣기만(글자 숨김, 다시 듣기·두 번 들은 뒤 글자 보기),
// 들은 뒤 맞는 가구를 그 방에 놓거나 칠하거나 눌러 보여 주면 손님 스티커 + 아늑함. 스티커·좋아하는 색이 다음 손님 주문으로 이어진다.
// 기록은 everyen-play-home-visitors:<아이>(hub-sync 로 기기 사이를 맞춘다 — 같은 줄이 겹쳐 와도 한 장으로 센다).
// 자리 주문("Put the lamp next to the bed.")은 들은 뒤 가구를 그 자리에 놓아야(끌기·들고 칸 누르기 — 키보드 가능) 들어준다. 이미 그 자리에 있으면 들어서 다시 놓는다.
// 화면: 방·도구·가방(stage)이 먼저, 손님·미션·아늑함·상점·벽지(side)는 그다음 — 패드 가로에서는 방이 왼쪽 큰 칸, 나머지는 오른쪽 열(play-home.css).
import { eul, eun, iga, euro, josa } from '@/lib/play-content/josa'
import { Camera, Check, ChevronDown, Eye, Fish, FlipHorizontal2, Globe, Hand, Heart, Lightbulb, Lock, Moon, Music, Package, Paintbrush, Sun, Volume2, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import {
  addVisitorSticker, bag, baseItem, buyFurniture, buyPaper, cellCol, cellDepth, cellPose, cellSurface, cleanVisitorLog, colorDex, companionSpots, companionUse, cozinessTotal, cozyRank,
  fitsCell, flipItem, FLOOR_CELLS, FLOOR_COLS, FURNITURE, furnitureOn, furnitureUse, guestSpot, hasVisitorSticker, HOME_ALBUM_MAX, homeAlbum, homeItemArt, homeItemEnglish, homeItemHue,
  homeItemName, homeItemPaint, homeItemSurface, isFlat, isFurniture, isSwitchUse, markVisit, missionProgress, paintColor, paintItem, paletteFor, PAPERS, petCenter, petRest, PIANO_KEYS,
  pickUp, place, poseTransform, recordMissions, roomLight, ROOMS, roomCells, roomItems, roomStyle, roomTheme, roomUnder, setProgress, setRoomPaper, shouldVisit, snapshotHome, spotMatch,
  SURFACE_LABEL, takeSnapshot, toggleFurniture, furnitureLine, visitComment, visitorAlbum, visitorRequest, visitorStatus, visitorStickers, VISITOR_LEVEL_LABEL, WALL_CELLS,
  type FurnitureId, type FurnitureUse, type HomeItemId, type HomeSnapshot, type HomeState, type Layer, type PaintChoice, type Paper, type PaperKind, type PetPlace, type RoomId, type Surface,
} from '@/lib/play-content/home'
import { decorationsFor } from '@/lib/play-content/decorations'
import { availableCompanions, type CompanionState } from '@/lib/play-content/companions'
import { learnedCount, type PlayGrowth } from '@/lib/play-content/growth'
import { sfx, sfxTone } from '@/lib/play-content/sfx'
import { PlayAmbience } from './PlayAmbience'
import { speakEnglish } from '@/lib/play-content/speak'
import { CoinMark, useGranted, useHome, useWallet } from './PlayCompanions'
import { useHubWallet } from './HubWalletContext'
import { PlayBurst } from './PlayBurst'
import './play-home.css'

const BY_ID = Object.fromEntries(FURNITURE.map(item => [item.id, item])) as Record<string, (typeof FURNITURE)[number]>
/** 상점은 싼 것부터(같은 값이면 목록 순서) */
const SHOP_ORDER = [...FURNITURE].sort((a, b) => a.price - b.price)
const wa = (word: string) => word + josa(word, '과', '와')

function FurnitureArt({ id, transform, home }: { id: HomeItemId; transform?: string; home?: HomeState }) {
  const hue = homeItemHue(id, home)
  const style: Record<string, string> = {}
  if (transform && transform !== 'none') style.transform = transform
  if (hue) style['--hue'] = `${hue}deg`
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="play-home-art" src={homeItemArt(id)} alt="" aria-hidden="true" draggable={false} style={style as CSSProperties} />
}

/** 놓이는 면 꼬리표(글자 — 색만으로 전하지 않는다) */
function SurfaceTag({ surface, flat }: { surface: Surface; flat?: boolean }) {
  return <em className="play-home-surface break-keep" data-surface={surface}>{surface === 'wall' ? '벽에 걸기' : flat ? '바닥에 깔기' : '바닥에 놓기'}</em>
}

/** 손님 스티커 기록 — 기기 저장(everyen-play-home-visitors:<아이>). 같은 날 값이 그대로면 같은 배열을 돌려준다 */
const visitorKey = (childId: string) => `everyen-play-home-visitors:${childId}`
const visitorListeners = new Set<() => void>()
const visitorCache = new Map<string, { raw: string | null; log: string[] }>()
const NO_VISITORS: string[] = []
function readVisitors(childId: string | undefined): string[] {
  if (!childId) return NO_VISITORS
  const key = visitorKey(childId)
  let raw: string | null = null
  try { raw = localStorage.getItem(key) } catch { /* 저장소 없음 */ }
  const hit = visitorCache.get(key)
  if (hit && hit.raw === raw) return hit.log
  let log = NO_VISITORS
  try { log = cleanVisitorLog(JSON.parse(raw ?? '[]')) } catch { /* 깨진 값 */ }
  visitorCache.set(key, { raw, log })
  return log
}
function useVisitorLog(childId: string | undefined): [string[], (next: string[]) => void] {
  const log = useSyncExternalStore(listener => { visitorListeners.add(listener); return () => { visitorListeners.delete(listener) } }, () => readVisitors(childId), () => NO_VISITORS)
  const save = (next: string[]) => {
    if (!childId) return
    try { localStorage.setItem(visitorKey(childId), JSON.stringify(next)) } catch { /* 저장소 없음 */ }
    for (const listener of visitorListeners) listener()
  }
  return [log, save]
}


/** 쓰기 단추 — 등·창문·수족관은 지금 상태의 반대로, 지구본은 돌리기 */
const USE_BUTTON: Record<Exclude<FurnitureUse, 'keys'>, (on: boolean) => { text: string; Icon: typeof Lightbulb }> = {
  light: on => ({ text: on ? '불 끄기' : '불 켜기', Icon: Lightbulb }),
  sky: on => ({ text: on ? '낮 하늘로' : '밤하늘로', Icon: on ? Sun : Moon }),
  fish: on => ({ text: on ? '물고기 재우기' : '물고기 깨우기', Icon: Fish }),
  spin: () => ({ text: '지구본 돌리기', Icon: Globe }),
}

/** 칸 이름표에 붙이는 쓰기 안내(색만으로 전하지 않는다) */
function operateHint(use: FurnitureUse, on: boolean): string {
  if (use === 'keys') return '피아노 치기'
  if (use === 'spin') return '지구본 돌리기'
  const now = use === 'sky' ? (on ? '밤하늘이에요' : '낮 하늘이에요') : use === 'fish' ? (on ? '물고기가 헤엄쳐요' : '물고기가 자요') : on ? '켜져 있어요' : '꺼져 있어요'
  return `${now}, 고른 뒤 ${USE_BUTTON[use](on).text} 단추로 바꿔요`
}

/** 수족관 물고기(원작 SVG) — 켜면 어항 안을 헤엄친다 */
function SwimFish() {
  return <span className="play-home-fish" aria-hidden="true">
    {['#ff8a3d', '#4fb3ff'].map((color, index) => <svg key={color} className="play-home-fish-one" data-n={index} viewBox="0 0 40 24" width="40" height="24">
      <path d="M30 12 L40 3 L40 21 Z" fill={color} />
      <ellipse cx="17" cy="12" rx="15" ry="9" fill={color} />
      <circle cx="9" cy="10" r="2.2" fill="#fff" /><circle cx="8.6" cy="10" r="1.1" fill="#1d2a44" />
      <path d="M17 5 Q21 12 17 19" stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" fill="none" />
    </svg>)}
    <i className="play-home-bubble" /><i className="play-home-bubble" data-n="1" />
  </span>
}

/** 집 사진 한 장 — 저장한 배치 데이터로 작은 방을 다시 그린다(이미지 파일 아님) */
export function PlayHomeSnapshot({ shot }: { shot: HomeSnapshot }) {
  const state = snapshotHome(shot)
  const top = roomCells(state, shot.room)
  const low = roomUnder(state, shot.room)
  const light = roomLight(state, shot.room)
  const roomName = ROOMS.find(item => item.id === shot.room)?.name ?? ''
  const names = [...new Set(shot.items.map(([, id]) => homeItemName(id)).filter(Boolean))]
  const art = (cell: number) => <li key={cell}>
    {low[cell] && <span className="play-home-snap-under"><FurnitureArt id={low[cell]!} home={state} /></span>}
    {top[cell] && <FurnitureArt id={top[cell]!} home={state} transform={poseTransform(cellPose(state, shot.room, cell))} />}
  </li>
  return <figure className="play-home-snap" aria-label={`${roomName} 사진 — ${names.join(', ')}`}>
    <span className="play-home-snap-room" data-room={shot.room} data-theme={shot.theme} data-lamp={light.lamps > 0 || undefined} data-sky={light.night ? 'night' : undefined} aria-hidden="true">
      <span className="play-home-snap-wall play-home-paper" data-kind="wall" data-paper={shot.wall ?? 'plain'} />
      <span className="play-home-snap-floor play-home-paper" data-kind="floor" data-paper={shot.floor ?? 'plain'} />
      <i className="play-home-snap-light" />
      <ol className="play-home-snap-row" data-depth="wall">{WALL_CELLS.map(art)}</ol>
      <ol className="play-home-snap-row" data-depth="back">{FLOOR_CELLS.filter(cell => cellDepth(cell) === 'back').map(art)}</ol>
      <ol className="play-home-snap-row" data-depth="front">{FLOOR_CELLS.filter(cell => cellDepth(cell) === 'front').map(art)}</ol>
    </span>
    <figcaption className="break-keep">{roomName}{shot.played > 0 ? ` · 논 날 ${shot.played}일째` : ''}</figcaption>
  </figure>
}

/** 보호자 화면 — 아이가 찍은 집 사진(이 기기에 있는 집 기록에서 읽기만 한다. 바깥으로 보내거나 다른 아이와 견주지 않는다) */
export function PlayHomeGuardianAlbum({ childId }: { childId: string }) {
  const [home] = useHome(childId)
  const photos = homeAlbum(home)
  return <section className="play-home-guardian-album" aria-label="아이가 꾸민 집 사진">
    <h3>아이가 꾸민 집 사진</h3>
    {photos.length > 0
      ? <ul>{photos.map(shot => <li key={shot.id}><PlayHomeSnapshot shot={shot} /></li>)}</ul>
      : <p className="break-keep">아직 찍은 집 사진이 없어요. 아이가 동료의 집에서 「사진 찍기」를 누르면 최근 {HOME_ALBUM_MAX}장이 여기에 보여요.</p>}
    <p className="break-keep">사진은 가구 배치 기록으로 다시 그린 그림이에요. 얼굴·목소리 같은 개인 정보는 담지 않고, 다른 아이와 견주거나 바깥으로 공유하지 않아요.</p>
  </section>
}

/** 칸 이름 — 벽 1~4, 바닥 뒤 1~6, 바닥 앞 1~6 */
function cellName(cell: number): string {
  const depth = cellDepth(cell)
  const n = cellCol(cell) + 1
  return depth === null ? `벽 ${n}번` : depth === 'back' ? `바닥 뒤 ${n}번` : `바닥 앞 ${n}번`
}

/** day: 오늘 날 번호(주입) — 없으면 논 날 수로 대신한다. 날 번호마다 한 번 동료가 놀러 온다. */
export function PlayHome({ growth, childId, companion, day }: { growth: PlayGrowth; childId?: string; companion: CompanionState | null; day?: number }) {
  const [home, save] = useHome(childId)
  const balance = useWallet(growth, childId)
  // 성장 허브 안이면 머리 지갑이 잔액을 보인다 — 상점 이름 옆 잔액 칩은 그리지 않는다(가격표·부족 안내는 그대로)
  const hubWallet = useHubWallet()
  const [room, setRoom] = useState<RoomId>('room')
  const [gifts] = useGranted(childId)
  const [events] = useGranted(childId, 'events')
  const [boughtDecor] = useGranted(childId, 'bought')
  const decor = decorationsFor('home', growth, [...gifts, ...events, ...boughtDecor])
  const [holding, setHolding] = useState<HomeItemId | null>(null)
  const [dropped, setDropped] = useState<{ cell: number; n: number } | null>(null)
  const [bought, setBought] = useState<string | null>(null)
  const [selected, setSelected] = useState<{ cell: number; layer: Layer } | null>(null)
  const [painting, setPainting] = useState(false)
  const [visit, setVisit] = useState<string | null>(null)
  const [reward, setReward] = useState<{ room: RoomId; n: number } | null>(null)
  const [word, setWord] = useState<{ cell: number; en: string; n: number } | null>(null)
  const [drag, setDrag] = useState<{ id: HomeItemId; x: number; y: number; over: number | null } | null>(null)
  const press = useRef<{ id: HomeItemId; x: number; y: number; pointer: number; moved: boolean } | null>(null)
  const justDragged = useRef(false)
  const [tick, setTick] = useState(0)
  /** 동료가 쓰러 간 가구(누른 칸) — 다음 주기까지 그 옆에서 논다 */
  const [using, setUsing] = useState<{ room: RoomId; cell: number; layer: Layer; id: HomeItemId; tick: number; n: number } | null>(null)
  const [dexOpen, setDexOpen] = useState(false)
  const [dexFresh, setDexFresh] = useState<{ n: number } | null>(null)
  const dexListId = useId()
  const [visitorLog, saveVisitors] = useVisitorLog(childId)
  /** 손님 주문을 들은 횟수(묶음·방마다) — 한 번이라도 들어야 들어줄 수 있다 */
  const [heard, setHeard] = useState<{ key: string; n: number } | null>(null)
  const [reveal, setReveal] = useState<string | null>(null)
  const [guestJoy, setGuestJoy] = useState<{ key: string; n: number } | null>(null)
  /** 손님이 기뻐하는 칸(들어준 가구·자리) — 칸 위에 손님이 폴짝 나타나고 색종이가 퍼진다 */
  const [cheer, setCheer] = useState<{ room: RoomId; cells: number[]; n: number; walk: boolean } | null>(null)
  /** 주문을 들어준 손님 — 방 바닥 빈 칸으로 걸어 들어와 고마움 한마디 + 하트, 잠시 뒤 걸어 나간다 */
  const [walker, setWalker] = useState<{ room: RoomId; place: PetPlace; art: string; line: string; n: number; leaving: boolean } | null>(null)
  /** 방금 쓴 가구(켜기·끄기·건반·돌리기) — 그 칸의 짧은 움직임을 다시 틀려고 센다 */
  const [playing, setPlaying] = useState<{ room: RoomId; cell: number; use: FurnitureUse; key: number | null; n: number } | null>(null)
  const [photo, setPhoto] = useState<{ n: number; text: string } | null>(null)
  useEffect(() => {
    // 손님이 머무는 시간 → 걸어 나가는 시간(시계를 읽지 않고 간격만 잰다)
    if (!walker) return
    const n = walker.n
    const timer = setTimeout(() => setWalker(prev => (prev?.n !== n ? prev : prev.leaving ? null : { ...prev, leaving: true })), walker.leaving ? 1000 : 4200)
    return () => clearTimeout(timer)
  }, [walker])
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
  const under = roomUnder(home, room)
  const itemAt = (cell: number, layer: Layer) => (layer === 'top' ? cells[cell] : under[cell])
  const inBag = bag(home, decor)
  const forSale = SHOP_ORDER.filter(item => !home.owned.includes(item.id))
  // 손님 주문 — 열린 방에서만. 집 주인 동료와 아직 못 만난 동료는 손님으로 오지 않는다
  const request = open ? visitorRequest(today, room, home, learnedCount(growth), visitorLog, companion?.companion.id ?? null, availableCompanions(growth, null).map(state => state.companion.id)) : null
  const requestKey = request ? `${request.round}:${request.room}` : ''
  const guestHeard = request && heard && heard.key === requestKey ? heard.n : 0
  const guestDone = !!request && hasVisitorSticker(visitorLog, request)
  const guestStatus = request ? visitorStatus(home, request) : null
  const guestText = !!request && (guestDone || reveal === requestKey)
  const stickers = visitorStickers(visitorLog).length
  const album = visitorAlbum(visitorLog)
  const total = cozinessTotal(home, stickers)
  const { rank, ratio } = cozyRank(total)
  const sets = setProgress(home)
  const doneHere = sets.filter(item => item.done && item.room === room)
  const chosen = selected && itemAt(selected.cell, selected.layer) ? selected : null
  const chosenId = chosen ? itemAt(chosen.cell, chosen.layer) : null
  const chosenEn = chosenId ? homeItemEnglish(chosenId, home) : ''
  const colors = chosenId && isFurniture(chosenId) ? paletteFor(chosenId) : []
  const chosenPaint = chosenId ? homeItemPaint(chosenId, home) : null
  const dex = colorDex(home)
  const chosenDex = chosenId && isFurniture(chosenId) ? dex.items.find(item => item.id === baseItem(chosenId)) ?? null : null
  const theme = open ? roomTheme(home, room) : null
  const style = roomStyle(home, room)
  const light = roomLight(home, room)
  const chosenUse = chosen?.layer === 'top' && chosenId ? furnitureUse(chosenId) : null
  const photos = homeAlbum(home)
  const mission = missionProgress(home, room)
  const spots = open ? companionSpots(home, room) : []
  // 누른 가구 옆에서 노는 중(다음 주기까지, 그 가구가 그 칸에 그대로 있을 때만)
  const useSpot = open && visitor && using && using.room === room && tick - using.tick <= 1 && itemAt(using.cell, using.layer) === using.id
    ? companionUse(home, room, using.cell, using.layer) : null
  // 미션을 완성한 방에서는 세 번에 한 번 새 동작·대사를 보여 준다
  const rewardNow = !useSpot && open && mission.earned && tick % 3 === 2
  const spot = !useSpot && !rewardNow && spots.length > 0 && tick % 2 === 1 ? spots[Math.floor(tick / 2) % spots.length] : null
  // 동료가 설 자리 — 늘 빈 바닥 칸(가구를 가리지 않는다). 빈 칸이 없으면 방에 나오지 않는다
  const stand: PetPlace | null = !open ? null : useSpot ?? (rewardNow ? petCenter(home, room) : spot ?? petRest(home, room, tick))
  const roomEmpty = open && roomItems(home, room).length === 0
  const held = drag?.id ?? holding
  const heldSurface = held ? homeItemSurface(held) : null
  const petName = companion?.companion.name ?? '동료'

  /** 영어 이름 들려주기 + 철자 잠깐 보이기(음성이 없는 기기는 글자만) */
  const say = (id: HomeItemId, cell: number, state: HomeState = home, extra = '') => {
    const en = homeItemEnglish(id, state)
    if (!en) return
    speakEnglish(extra ? `${en}. ${extra}` : en)
    setWord(prev => ({ cell, en, n: (prev?.n ?? 0) + 1 }))
  }
  /** 손님 주문 듣기 — 들을 때마다 센다(두 번 들으면 글자 보기를 고를 수 있다) */
  const hearGuest = () => {
    if (!request) return
    speakEnglish(request.line, 0.8); sfx('tap')
    setHeard(prev => ({ key: requestKey, n: (prev?.key === requestKey ? prev.n : 0) + 1 }))
  }
  /** 들은 뒤 아이가 한 일(놓기·칠하기·주문한 가구 눌러 보여 주기)로 주문이 다 채워졌으면 손님 스티커를 붙인다. 손님의 영어 고마움 한마디를 돌려준다.
   *  자리 주문은 놓기(placed — 놓을 가구나 기준 가구를 방금 놓은 것)로만 들어준다(누르기·칠하기로는 안 된다) */
  const serveGuest = (next: HomeState, at?: { cell: number; id: HomeItemId; placed?: boolean }): string => {
    if (!request || guestHeard === 0 || guestDone || !visitorStatus(next, request).done) return ''
    const spotCells = request.spot ? spotMatch(next, request.room, request.spot) : null
    const moved = at?.placed ? baseItem(at.id) : null
    if (request.spot && (!moved || (moved !== request.spot.item && moved !== request.spot.anchor))) return ''
    // 다른 기기에서 맞춰 온 기록이 있을 수 있어 저장소의 최신 값 위에 붙인다
    saveVisitors(addVisitorSticker(readVisitors(childId), request))
    setGuestJoy(prev => ({ key: requestKey, n: (prev?.n ?? 0) + 1 })); sfx('correct')
    const cellsHere = spotCells ?? (at ? [at.cell] : [])
    // 손님이 주문한 가구 옆 빈 바닥 칸으로 걸어 들어온다(동료가 선 칸은 비켜 선다). 설 칸이 없으면 가구 칸 위에 폴짝 나타난다
    const place = guestSpot(next, room, cellsHere, visitor ? stand?.cell ?? null : null)
    if (place) setWalker(prev => ({ room, place, art: request.guest.art, line: request.thanks, n: (prev?.n ?? 0) + 1, leaving: false }))
    if (cellsHere.length > 0) setCheer(prev => ({ room, cells: cellsHere, n: (prev?.n ?? 0) + 1, walk: !!place }))
    return request.thanks
  }
  /** 가구 쓰기 — 등·창문·수족관은 켜기/끄기(방마다 저장), 피아노는 건반 넷, 지구본은 돌기. 들려줄 영어 한마디를 돌려준다(금화·성장 없음) */
  const operateItem = (cell: number, key: number | null = null): string => {
    const id = cells[cell]
    const kind = id ? furnitureUse(id) : null
    if (!id || !kind) return ''
    let on = true
    if (isSwitchUse(kind)) {
      const next = toggleFurniture(home, room, cell)
      save(next)
      on = furnitureOn(next, room, id)
      sfx(kind === 'light' ? 'tap' : kind === 'sky' ? 'chime' : 'water')
    } else if (kind === 'keys') {
      if (key === null) PIANO_KEYS.forEach((note, index) => sfxTone(note.f, index * 0.18))
      else sfxTone(PIANO_KEYS[key].f)
    } else sfx('swish')
    setPlaying(prev => ({ room, cell, use: kind, key, n: (prev?.n ?? 0) + 1 }))
    return key === null ? furnitureLine(kind, on) : ''
  }
  /** 사진 찍기 — 지금 방 배치를 앨범에 데이터로 남긴다(같은 날 같은 모습은 한 장) */
  const snap = () => {
    if (!open) return
    const next = takeSnapshot(home, room, today, growth.playDays ?? 0)
    const fresh = next !== home
    if (fresh) save(next)
    sfx(fresh ? 'page' : 'tap')
    setPhoto(prev => ({ n: (prev?.n ?? 0) + 1, text: fresh ? `찰칵! 집 사진 앨범에 붙였어요 (${homeAlbum(next).length}/${HOME_ALBUM_MAX})` : '이 모습은 오늘 벌써 찍었어요. 가구를 바꾸고 다시 찍어 봐요' }))
  }
  const lines = (...parts: string[]) => parts.filter(Boolean).join(' ')
  /** 칸에 놓기 — 맞지 않는 면이면 놓지 않고 false. 방 미션을 새로 완성하면 동료의 새 대사를 함께 들려준다 */
  const putAt = (cell: number, id: HomeItemId): boolean => {
    const placed = place(home, room, cell, id, decor)
    if (placed === home) return false
    const next = recordMissions(placed)
    const fresh = (next.missions ?? []).includes(room) && !(home.missions ?? []).includes(room)
    save(next); setSelected({ cell, layer: isFlat(id) ? 'under' : 'top' }); setPainting(false)
    setDropped(prev => ({ cell, n: (prev?.n ?? 0) + 1 })); sfx('stamp')
    if (fresh) { setReward(prev => ({ room, n: (prev?.n ?? 0) + 1 })); sfx('coin') }
    const thanks = serveGuest(next, { cell, id, placed: true })
    say(id, cell, next, lines(fresh ? missionProgress(next, room).mission.line : '', thanks))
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
    if (!start.moved) { start.moved = true; setHolding(null); setSelected(null); sfx('lift') }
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
    if (cell !== null && !putAt(cell, start.id)) { setHolding(start.id); sfx('back') }
  }
  /** 칸 누르기: 들고 있으면 놓기. 아니면 위 가구 → 아래 러그 → 고르기 그만 순서로 고른다 */
  const tapCell = (cell: number) => {
    if (!open) return
    if (holding) {
      if (putAt(cell, holding)) setHolding(null)
      return
    }
    const top = cells[cell]
    const low = under[cell]
    if (!top && !low) return
    const next: { cell: number; layer: Layer } | null = chosen?.cell !== cell
      ? { cell, layer: top ? 'top' : 'under' }
      : chosen.layer === 'top' && low ? { cell, layer: 'under' } : null
    setSelected(next); setPainting(false); setDexFresh(null); sfx('tap')
    // 주문한 가구를 누르면 손님에게 보여 준 것으로 친다(이미 방에 있던 가구로도, 고르기를 그만두는 누름으로도 들어줄 수 있다)
    const shownId = request?.kind === 'items' ? [top, low].find(item => item && request.wants.some(want => want.id === baseItem(item))) : null
    const thanks = shownId ? serveGuest(home, { cell, id: shownId }) : ''
    // 위층 가구를 고르는 첫 누름에 그 가구를 쓴다(피아노 화음·지구본 돌기). 켜기/끄기 가구(등·창문·수족관)는 고르기만 한다 —
    // 옮기거나 치우려고 고를 때 불이 켜졌다 꺼지지 않게, 켜기/끄기는 도구 줄의 쓰기 단추(aria-pressed)로만 한다
    const topUse = top ? furnitureUse(top) : null
    const usedLine = top && next?.layer === 'top' && topUse && !isSwitchUse(topUse) ? operateItem(cell) : ''
    if (!next) { const text = lines(usedLine, thanks); if (text) speakEnglish(text); return }
    const id = itemAt(cell, next.layer)!
    // 동료가 있으면 그 가구 옆으로 가서 쓰고 영어 한마디를 한다(이름 다음에 이어서 들려준다 — 가구를 쓴 한마디가 있으면 그것이 먼저)
    const use = visitor ? companionUse(home, room, cell, next.layer) : null
    say(id, cell, home, lines(usedLine, usedLine ? '' : use?.line ?? '', thanks))
    const layer = next.layer
    if (use) setUsing(prev => ({ room, cell, layer, id, tick, n: (prev?.n ?? 0) + 1 }))
  }
  const lift = () => {
    if (!chosen || !chosenId) return
    setHolding(chosenId); save(pickUp(home, room, chosen.cell, chosen.layer)); setSelected(null); setPainting(false); setWord(null); sfx('tap')
  }
  /** 색칠하기 — 색을 입히고 칠한 영어 이름("blue chair")을 들려준다 */
  const paintAs = (choice: PaintChoice) => {
    if (!chosen || !chosenId) return
    const next = paintItem(home, chosenId, choice)
    if (next !== home) save(next)
    say(chosenId, chosen.cell, next, serveGuest(next, { cell: chosen.cell, id: chosenId })); sfx('tap')
    // 색 도감에 새 색이 들어오면 알려 준다
    if (colorDex(next).have > dex.have) setDexFresh(prev => ({ n: (prev?.n ?? 0) + 1 }))
  }
  /** 벽지·바닥재 고르기 — 없는 것은 금화로 사서 바로 바른다. 고르면 영어 이름을 들려준다 */
  const choosePaper = (kind: PaperKind, paper: Paper | null) => {
    if (!open) return
    let next = home
    if (paper && !home.papers?.includes(paper.id)) {
      if (balance < paper.price) return
      next = buyPaper(next, paper.id); setBought(paper.id); sfx('coin')
    } else sfx('tap')
    next = setRoomPaper(next, room, kind, paper?.id ?? null)
    if (next !== home) save(next)
    if (paper) speakEnglish(paper.en)
  }
  const pickRoom = (id: RoomId) => { setRoom(id); setSelected(null); setPainting(false); setWord(null); setDexFresh(null) }
  /** 가방 가구 들기(누르기) — 다시 누르면 내려놓는다 */
  const holdFromBag = (id: HomeItemId) => { setHolding(holding === id ? null : id); setSelected(null); setPainting(false) }

  const itemLine = (id: HomeItemId) => {
    const en = homeItemEnglish(id, home)
    return `${homeItemName(id)}${en ? `, 영어로 ${en}` : ''}`
  }
  const holdLabel = (name: string, id: HomeItemId | null, low: HomeItemId | null, hold: HomeItemId) => {
    const hn = homeItemName(hold)
    if (isFlat(hold)) {
      return low ? `${name} 칸의 ${wa(homeItemName(low))} ${hn} 바꿔 깔기` : id ? `${name} 칸 ${homeItemName(id)} 아래에 ${hn} 깔기` : `${name} 칸에 ${hn} 깔기`
    }
    return id ? `${name} 칸의 ${wa(homeItemName(id))} ${hn} 바꿔 놓기` : low ? `${name} 칸 ${homeItemName(low)} 위에 ${hn} 놓기` : `${name} 칸에 ${hn} 놓기`
  }

  const renderCell = (cell: number) => {
    const id = cells[cell]
    const low = under[cell]
    const fits = held ? fitsCell(held, cell) : null
    const name = cellName(cell)
    const useKind = id ? furnitureUse(id) : null
    const on = !!id && isSwitchUse(useKind) && furnitureOn(home, room, id)
    const label = holding
      ? fits
        ? holdLabel(name, id, low, holding)
        : `${name} 칸 — ${eun(homeItemName(holding))} ${SURFACE_LABEL[cellSurface(cell)]}에 못 놓아요`
      : id || low
        ? `${name} 칸 ${itemLine((id ?? low)!)}${id && low ? `, 아래에 ${itemLine(low)}` : ''} — 눌러서 고르고 듣기${useKind ? `, ${operateHint(useKind, on)}` : ''}`
        : `${name} 빈칸`
    const pick = chosen?.cell === cell ? chosen.layer : undefined
    const cheerHere = cheer?.room === room && cheer.cells.includes(cell)
    const moving = playing?.room === room && playing.cell === cell && playing.use === useKind ? playing : null
    return <li key={cell}>
      <button type="button" className="play-home-cell" onClick={() => tapCell(cell)} data-cell={cell} disabled={!!holding && !fits}
        data-fit={fits === true || undefined} data-nofit={fits === false || undefined} data-filled={id ? true : undefined} data-rug={low ? true : undefined}
        data-over={(drag?.over === cell && fits) || undefined} data-dropped={(dropped?.cell === cell) || undefined}
        data-selected={pick} data-cheer={cheerHere || undefined} data-use={useKind ?? undefined} data-on={on || undefined}
        data-playing={moving ? moving.n : undefined} aria-label={label}>
        {!id && <span className="play-home-slot" aria-hidden="true" />}
        {low && <span className="play-home-under" aria-hidden="true"><FurnitureArt key={dropped?.cell === cell ? dropped.n : 0} id={low} home={home} /></span>}
        {useKind === 'sky' && <span className="play-home-sky" data-sky={on ? 'night' : 'day'} aria-hidden="true" key={`s${on}`}><i /></span>}
        {useKind === 'light' && on && <span className="play-home-glow" aria-hidden="true" />}
        {id && <FurnitureArt key={`${dropped?.cell === cell ? dropped.n : 0}-${moving?.use === 'spin' ? moving.n : 0}`} id={id} home={home} transform={poseTransform(cellPose(home, room, cell))} />}
        {useKind === 'fish' && on && <SwimFish />}
        {moving?.use === 'keys' && <span className="play-home-notes" aria-hidden="true" key={`k${moving.n}`}>
          {[0, 1, 2].map(index => <Music key={index} size={18} data-n={index} />)}
        </span>}
        {drag?.over === cell && fits && <span className="play-home-ghost" data-flat={isFlat(drag.id) || undefined} aria-hidden="true"><FurnitureArt id={drag.id} home={home} /></span>}
        {word?.cell === cell && (id || low) && <b className="play-home-word" lang="en" aria-hidden="true" key={`w${word.n}`}>{word.en}</b>}
        {dropped?.cell === cell && (id || low) && <span className="play-home-puff" aria-hidden="true" key={`p${dropped.n}`} />}
        {cheerHere && request && <span className="play-home-cheer" data-walk={cheer!.walk || undefined} aria-hidden="true" key={`c${cheer!.n}`}>
          {/* 손님이 바닥으로 걸어 들어오면 칸에는 색종이만 — 설 칸이 없을 때만 칸 위에 손님이 폴짝 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {!cheer!.walk && <img src={`/kids/${request.guest.art}-3.webp`} alt="" draggable={false} />}<PlayBurst pieces={8} />
        </span>}
      </button>
    </li>
  }
  const petAct = useSpot ? useSpot.action : rewardNow ? mission.mission.action : spot?.action
  // 동료는 빈 바닥 칸(stand)에만 — 그 칸 가운데에 발을 두고, 쓰는 가구 쪽을 바라본다. 양 끝 칸이면 말풍선을 안쪽으로 붙인다
  const pet = companion && companion.stage > 0 && stand
    ? <span className="play-home-pet" aria-hidden="true" data-cheer={(doneHere.length > 0 || reward?.room === room) || undefined} key={`pet-${doneHere.length}-${reward?.n ?? 0}`}
        data-act={petAct} data-depth={stand.depth} data-face={stand.face} data-stand={stand.cell}
        data-edge={stand.col === 0 ? 'start' : stand.col === FLOOR_COLS - 1 ? 'end' : undefined}
        style={{ ['--col' as string]: stand.col, ['--cols' as string]: FLOOR_COLS }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <span className="play-home-pet-body"><img src={`/kids/${companion.companion.art}-${companion.stage}.webp`} alt="" draggable={false} /></span>
        {useSpot && using && <b className="play-home-pet-say" lang="en" key={`u-${using.n}`}>{useSpot.line}</b>}
        {rewardNow && <b className="play-home-pet-say" lang="en" key={`r-${tick}`}>{mission.mission.line}</b>}
        {spot && spot.caption && <b className="play-home-pet-say break-keep" key={`${spot.cell}-${tick}`}>{spot.caption}</b>}
      </span>
    : null

  return <section className="play-home" aria-labelledby="play-home-title">
    <PlayAmbience kind={open ? (light.night ? 'hearth' : 'meadow') : null} />
    <h3 id="play-home-title" className="break-keep">{companion ? `${companion.companion.name}의 집` : '동료의 집'}</h3>
    <div className="play-home-stage">
      <div className="play-home-tabs" role="tablist" aria-label="방 고르기">
        {ROOMS.map(item => {
          const unlocked = item.open(growth)
          return <button key={item.id} type="button" role="tab" aria-selected={room === item.id} onClick={() => pickRoom(item.id)}>
            {!unlocked && <Lock size={14} aria-hidden="true" />}<span className="break-keep">{item.name}</span>
          </button>
        })}
      </div>
      {/* 동료 방문 말풍선 — 방 바로 위(방 밖)에 둔다. 방 안에 띄우면 벽 칸을 가린다 */}
      {visit && companion && room === 'room' && open && <div className="play-home-visit" role="status">
        <p className="break-keep"><b>{companion.companion.name}</b> {visit}</p>
        <button type="button" onClick={() => setVisit(null)} aria-label="말풍선 닫기"><X size={16} aria-hidden="true" /></button>
      </div>}
      <div className="play-home-room" data-room={room} data-locked={!open || undefined} data-holding={held ? heldSurface ?? undefined : undefined}
        data-glow={(open && doneHere.length > 0) || undefined} data-theme={theme || undefined} data-dragging={drag ? true : undefined}
        data-wallpaper={(open && style.wall) || undefined} data-floor={(open && style.floor) || undefined}
        data-lamp={(open && light.lamps > 0) || undefined} data-sky={(open && light.night && 'night') || undefined} data-flash={photo ? photo.n : undefined}>
        <span className="play-home-scene" aria-hidden="true"><i className="play-home-light" /><i className="play-home-lamplight" /><i className="play-home-night" /></span>
        {open && !roomEmpty && <button type="button" className="play-home-snap-take" onClick={snap} aria-label={`${current.name} 사진 찍기 — 지금 배치를 집 사진 앨범에 남겨요`}>
          <Camera size={24} aria-hidden="true" />
        </button>}
        {photo && <span className="play-home-flash" aria-hidden="true" key={`f${photo.n}`} />}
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
                {walker && walker.room === room && <span className="play-home-walker" aria-hidden="true" key={`walker-${walker.n}`}
                  data-depth={walker.place.depth} data-face={walker.place.face} data-stand={walker.place.cell} data-leaving={walker.leaving || undefined}
                  data-from={walker.place.col < FLOOR_COLS / 2 ? 'start' : 'end'} data-edge={walker.place.col === 0 ? 'start' : walker.place.col === FLOOR_COLS - 1 ? 'end' : undefined}
                  style={{ ['--col' as string]: walker.place.col, ['--cols' as string]: FLOOR_COLS }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <span className="play-home-walker-body"><img src={`/kids/${walker.art}-3.webp`} alt="" draggable={false} /></span>
                  {!walker.leaving && <b className="play-home-walker-say" lang="en">{walker.line}<Heart size={16} className="play-home-walker-heart" aria-hidden="true" /></b>}
                </span>}
                {roomEmpty && !held && inBag.length > 0 && <div className="play-home-invite" role="group" aria-label={`가방에 ${inBag.length}개 — 골라서 ${current.name}에 놓아 봐요`}>
                  <p className="break-keep">가방에 {inBag.length}개가 기다려요. 하나 골라 놓아 볼까요?</p>
                  <ul>{inBag.slice(0, 3).map(id => <li key={id}>
                    <button type="button" onClick={() => { holdFromBag(id); sfx('tap') }} aria-label={`방에 놓을 ${homeItemName(id)} 들기 — ${SURFACE_LABEL[homeItemSurface(id)]}에 ${isFlat(id) ? '깔아요' : '놓아요'}`}>
                      <span className="play-home-invite-art"><FurnitureArt id={id} home={home} /></span><small className="break-keep">{homeItemName(id)}</small>
                    </button>
                  </li>)}</ul>
                </div>}
              </div>
              {reward?.room === room && <p className="play-home-reward break-keep" role="status" key={`reward-${reward.n}`}>
                미션 완성! {iga(petName)} {eul(mission.mission.reward)} 배웠어요 <span lang="en">{mission.mission.line}</span>
              </p>}
              {doneHere.length > 0 && <p className="play-home-set-banner break-keep" key={doneHere.map(item => item.set.id).join()}>
                {doneHere.map(item => item.set.name).join(' · ')} 완성! 아늑함 +{doneHere.reduce((sum, item) => sum + item.set.bonus, 0)}
              </p>}
            </>}
      </div>
      {chosen && chosenId && !holding && open && <div className="play-home-tools" role="group" aria-label={`${homeItemName(chosenId)} 바꾸기`}>
        {chosenEn && <button type="button" className="play-home-say" lang="en" onClick={() => { say(chosenId, chosen.cell); sfx('tap') }} aria-label={`${homeItemName(chosenId)} 영어로 ${chosenEn} 듣기`}>
          <Volume2 size={18} aria-hidden="true" />{chosenEn}
        </button>}
        {colors.length > 0 && <button type="button" aria-expanded={painting} onClick={() => { setPainting(value => !value); sfx('tap') }} aria-label={`${homeItemName(chosenId)} 색칠하기`}>
          <Paintbrush size={18} aria-hidden="true" /><span className="break-keep">색칠하기</span>
        </button>}
        {chosenUse && chosenUse !== 'keys' && (() => {
          const on = isSwitchUse(chosenUse) && furnitureOn(home, room, chosenId)
          const { text, Icon } = USE_BUTTON[chosenUse](on)
          return <button type="button" className="play-home-use" data-use={chosenUse} aria-pressed={isSwitchUse(chosenUse) ? on : undefined}
            onClick={() => { const line = operateItem(chosen.cell); if (line) speakEnglish(line) }} aria-label={`${homeItemName(chosenId)} ${text}`}>
            <Icon size={18} aria-hidden="true" /><span className="break-keep">{text}</span>
          </button>
        })()}
        {chosenUse === 'keys' && <span className="play-home-keys" role="group" aria-label={`${homeItemName(chosenId)} 건반 넷`}>
          {PIANO_KEYS.map((note, index) => <button key={note.en} type="button" data-n={index}
            data-hit={(playing?.use === 'keys' && playing.cell === chosen.cell && playing.key === index && playing.n) || undefined}
            onClick={() => operateItem(chosen.cell, index)} aria-label={`건반 ${note.en}(${note.ko}) 치기`}>
            <span lang="en">{note.en}</span><small className="break-keep">{note.ko}</small>
          </button>)}
        </span>}
        {chosen.layer === 'top' && <button type="button" aria-pressed={cellPose(home, room, chosen.cell).flip} onClick={() => { save(flipItem(home, room, chosen.cell)); sfx('tap') }}
          aria-label={`${homeItemName(chosenId)} 좌우로 뒤집기(무료)`}><FlipHorizontal2 size={18} aria-hidden="true" /><span className="break-keep">뒤집기</span></button>}
        <button type="button" onClick={lift}><Hand size={18} aria-hidden="true" /><span className="break-keep">들기</span></button>
        <button type="button" onClick={() => { setSelected(null); setPainting(false) }} aria-label="고르기 그만"><X size={18} aria-hidden="true" /></button>
      </div>}
      {chosen && chosenId && !holding && open && painting && colors.length > 0 && <div className="play-home-paint" role="group" aria-label={`${homeItemName(chosenId)} 색칠하기 — 영어 색 이름을 눌러 듣고 골라요`}>
        <button type="button" aria-pressed={chosenPaint === null} onClick={() => paintAs('plain')} aria-label={`처음 색으로 되돌리기`}>
          <i className="play-home-paint-dot" data-plain aria-hidden="true" /><span className="break-keep">처음 색</span>
        </button>
        {[...new Set([...colors, ...(chosenPaint && !colors.includes(chosenPaint) ? [chosenPaint] : [])])].map(color => {
          const info = paintColor(color)
          const fresh = chosenDex ? chosenDex.colors.includes(color) && !chosenDex.got.includes(color) : false
          return <button key={color} type="button" aria-pressed={chosenPaint === color} onClick={() => paintAs(color)} aria-label={`${color} — ${euro(info.ko)} 칠하기${fresh ? ', 색 도감에 없는 새 색' : ''}`}>
            <i className="play-home-paint-dot" style={{ background: info.swatch }} aria-hidden="true" /><span lang="en">{color}</span>
            {fresh && <small className="play-home-paint-new" aria-hidden="true">새</small>}
          </button>
        })}
        <small className="play-home-paint-dex break-keep" role="status" key={dexFresh?.n ?? 0} data-fresh={dexFresh ? true : undefined}>
          {dexFresh ? '새 색을 모았어요! ' : ''}색 도감 {dex.have}/{dex.total}
        </small>
      </div>}
      {/* 방 바로 아래 — 안내·가방·손님 주문. 가로(패드)에서는 가방 옆에 손님 주문이 붙어 놓기 전에 함께 보인다 */}
      <div className="play-home-dock" data-guest={(request && guestStatus) ? true : undefined}>
        <p className="play-home-hint break-keep" role="status">
          {holding
            ? <>{isFlat(holding)
                ? `${eun(homeItemName(holding))} 바닥에 깔아요. 가구가 있는 칸에도 그 아래에 깔 수 있어요`
                : `${eun(homeItemName(holding))} ${SURFACE_LABEL[homeItemSurface(holding)]} 칸에 놓아요. 밝은 칸을 눌러요`} <button type="button" className="play-home-cancel" onClick={() => setHolding(null)}><X size={14} aria-hidden="true" /> 그만 들기</button></>
            : inBag.length > 0
              ? `가방에 ${inBag.length}개가 기다려요. 끌어 칸에 놓거나, 눌러 든 뒤 칸을 눌러요. 벽걸이는 벽에, 가구는 바닥에, 러그는 가구 아래에도 깔아요`
              : `가구를 누르면 영어 이름을 듣고${visitor ? ` ${iga(petName)} 그 가구로 놀러 가요.` : '.'} 등·창문·수족관은 누를 때마다 켜고 꺼요. 러그가 깔린 칸은 한 번 더 누르면 러그를 골라요`}
        </p>
        {photo && <p className="play-home-photo-say break-keep" role="status" key={`ps${photo.n}`}>{photo.text}</p>}
        {inBag.length > 0 && <div className="play-home-bag" data-wait={(open && !held) || undefined}>
          <b className="break-keep"><Package size={16} aria-hidden="true" /> 가방</b>
          <ul>{inBag.map(id => <li key={id}><button type="button" aria-pressed={holding === id} data-lifted={drag?.id === id || undefined}
            onPointerDown={event => dragStart(event, id)} onPointerMove={dragMove} onPointerUp={event => dragEnd(event, true)} onPointerCancel={event => dragEnd(event, false)}
            onClick={() => { if (justDragged.current) { justDragged.current = false; return } holdFromBag(id) }}
            aria-label={`${homeItemName(id)} 들기 — ${SURFACE_LABEL[homeItemSurface(id)]}에 ${isFlat(id) ? '깔아요' : '놓아요'}`}>
            <span className="play-home-bag-art"><FurnitureArt id={id} home={home} /></span><small className="break-keep">{homeItemName(id)}</small><SurfaceTag surface={homeItemSurface(id)} flat={isFlat(id)} />
          </button></li>)}</ul>
        </div>}
        {request && guestStatus && <div className="play-home-guest" role="group" aria-labelledby="play-home-guest-title" data-done={guestDone || undefined} data-heard={guestHeard > 0 || undefined}>
          <span className="play-home-guest-art" aria-hidden="true" key={`g-${requestKey}-${guestJoy?.key === requestKey ? guestJoy.n : 0}`}
            data-joy={(guestJoy?.key === requestKey) || undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/kids/${request.guest.art}-3.webp`} alt="" draggable={false} />
          </span>
          <div className="play-home-guest-body">
            <b id="play-home-guest-title" className="break-keep">
              손님 {request.guest.name}의 주문{request.returning > 0 ? ` — 또 왔어요(스티커 ${request.returning}장)` : ''}
            </b>
            <small className="play-home-guest-level break-keep">{request.spot ? '어디에 놓을지 듣는 자리 주문' : `${VISITOR_LEVEL_LABEL[request.level]} 주문`} · 기억한 낱말이 늘면 주문이 길어져요</small>
            {guestText && <p className="play-home-guest-line" lang="en">{request.line}</p>}
            <p className="play-home-guest-say break-keep" role="status">
              {guestDone
                ? <>{request.ko} — 들어줬어요! 손님 스티커를 받았어요</>
                : guestHeard === 0
                  ? request.spot
                    ? <>손님이 영어로 가구 자리를 말해요. 듣고 {current.name}의 그 자리에 놓아 주세요</>
                    : <>손님이 영어로 주문해요. 듣고 맞는 가구를 {current.name}에 놓아 주세요</>
                  : request.spot
                    ? guestStatus.done
                      ? <>벌써 그 자리에 있어요! 들어서 그 자리에 다시 놓아 손님에게 보여 주세요</>
                      : <>들은 자리에 가구를 놓아 주세요 — 끌거나, 눌러 든 뒤 칸을 눌러요</>
                    : guestStatus.done
                      ? <>주문한 가구가 다 있어요! 그 가구를 눌러 손님에게 보여 주세요</>
                      : <>들은 가구를 {current.name}에 놓아 주세요{request.wants.some(want => want.color) ? '. 들은 색으로 칠해야 하는 것도 있어요' : ''}</>}
            </p>
            {(guestHeard > 0 || guestDone) && <ul className="play-home-guest-wants" data-spot={request.spot ? true : undefined}
              aria-label={request.spot ? `자리 주문 — ${guestDone || guestStatus.done ? '말한 자리에 있어요' : '아직 그 자리가 아니에요'}` : `주문 ${request.wants.length}가지 중 ${guestStatus.have.filter(Boolean).length}가지가 방에 있어요`}>
              {request.wants.map((want, index) => {
                const have = guestDone || guestStatus.have[index]
                return <li key={want.id} data-have={have || undefined}>
                  {have ? <Check size={16} aria-hidden="true" /> : <b aria-hidden="true">{index + 1}</b>}
                  {want.color && <Paintbrush size={14} aria-hidden="true" />}
                  {guestText && <span lang="en">{request.spot ? `${want.en} ${request.spot.en}` : want.en}</span>}
                  <span className="sr-only">{request.spot ? `자리 주문 — ${have ? '말한 자리에 있어요' : '아직 그 자리가 아니에요'}` : `주문 ${index + 1}${want.color ? '(색 포함)' : ''} — ${have ? '방에 있어요' : '아직 없어요'}`}</span>
                </li>
              })}
            </ul>}
            <div className="play-home-guest-actions">
              <button type="button" onClick={hearGuest} aria-label={`손님 ${request.guest.name}의 영어 주문 ${guestHeard > 0 ? '다시 듣기' : '듣기'}`}>
                <Volume2 size={18} aria-hidden="true" /><span className="break-keep">{guestHeard > 0 ? '다시 듣기' : '주문 듣기'}</span>
              </button>
              {guestHeard >= 2 && !guestText && <button type="button" onClick={() => { setReveal(requestKey); sfx('tap') }} aria-label="손님 주문을 영어 글자로 보기">
                <Eye size={18} aria-hidden="true" /><span className="break-keep">글자 보기</span>
              </button>}
            </div>
          </div>
          {guestJoy?.key === requestKey && <p className="play-home-guest-joy break-keep" key={`j-${guestJoy.n}`}>
            손님 스티커 +1 · 아늑함 +1 <span lang="en">{request.thanks}</span>
            <span className="play-home-guest-burst" aria-hidden="true"><PlayBurst pieces={10} /></span>
          </p>}
        </div>}
      </div>
    </div>
    <div className="play-home-side">
      {open && <div className="play-home-mission" data-earned={mission.earned || undefined}>
        <b className="break-keep">{current.name} 미션</b>
        <ul aria-label={`${current.name} 미션 — 영어 낱말 가구 셋을 이 방에 놓아요`}>
          {mission.items.map(item => <li key={item.id}>
            <button type="button" data-have={item.have || undefined} onClick={() => { speakEnglish(item.en); sfx('tap') }}
              aria-label={`${item.en} — ${item.name}, ${item.have ? '놓았어요' : '아직 없어요'}. 눌러서 듣기`}>
              {item.have ? <Check size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}<span lang="en">{item.en}</span>
            </button>
          </li>)}
        </ul>
        <small className="break-keep">
          {mission.earned
            ? <>완성! {iga(petName)} {eul(mission.mission.reward)} 보여 줘요 — <span lang="en">{mission.mission.line}</span></>
            : <>셋을 모두 놓으면 {iga(petName)} 새 동작으로 {eul(mission.mission.reward)} 배워요</>}
        </small>
      </div>}
      <div className="play-home-cozy">
        <span className="play-home-cozy-label break-keep">아늑함 <b>{rank}</b><small>/5</small></span>
        <span className="play-home-cozy-bar" role="meter" aria-label={`아늑함 ${rank}단계 (5단계 중)`} aria-valuemin={1} aria-valuemax={5} aria-valuenow={rank}>
          {[1, 2, 3, 4, 5].map(step => <i key={step} data-on={step < rank || undefined} data-now={step === rank || undefined}
            style={step === rank ? { ['--fill' as string]: `${Math.round((rank === 5 ? 1 : ratio) * 100)}%` } : undefined} />)}
        </span>
        <small className="play-home-cozy-why break-keep">가구를 놓을수록, 귀한 가구일수록, 세트를 모을수록, 손님 주문을 들어줄수록 올라가요</small>
      </div>
      <ul className="play-home-sets" aria-label="가구 세트 모으기">
        {sets.map(item => <li key={item.set.id} data-done={item.done || undefined} className="break-keep">
          {item.set.name} {item.have}/{item.set.items.length}
        </li>)}
      </ul>
      <div className="play-home-dex">
        <button type="button" className="play-home-dex-toggle" aria-expanded={dexOpen} aria-controls={dexListId} onClick={() => { setDexOpen(value => !value); sfx('tap') }}
          aria-label={`색 도감 ${dex.total}가지 중 ${dex.have}가지 모았어요 — ${dexOpen ? '접기' : '펼쳐 보기'}`}>
          <Paintbrush size={16} aria-hidden="true" /><span className="break-keep">색 도감</span><b>{dex.have}</b><small>/{dex.total}</small>
          <ChevronDown size={16} aria-hidden="true" className="play-home-dex-chevron" />
        </button>
        {dexOpen && <ul id={dexListId} className="play-home-dex-list" aria-label="가구마다 모은 색 — 가구를 눌러 색칠하면 늘어나요">
          {dex.items.map(item => {
            const info = BY_ID[item.id]
            const names = item.got.map(color => (color === 'plain' ? '처음 색' : color))
            return <li key={item.id} data-owned={item.owned || undefined}>
              <span className="play-home-dex-art"><FurnitureArt id={item.id} /></span>
              <span className="play-home-dex-name">
                <span className="break-keep">{info.name}</span>
                <small className="break-keep">{item.owned ? `${item.got.length}/${item.colors.length}` : '상점에서 사면 열려요'}</small>
              </span>
              <span className="play-home-dex-dots" aria-hidden="true">
                {item.colors.map(color => <i key={color} data-got={item.got.includes(color) || undefined} data-plain={color === 'plain' || undefined}
                  style={color === 'plain' ? undefined : { ['--swatch' as string]: paintColor(color).swatch }} />)}
              </span>
              <span className="sr-only">{item.owned ? `모은 색 ${names.join(', ')}` : '아직 없는 가구'}</span>
            </li>
          })}
        </ul>}
      </div>
      {photos.length > 0 && <div className="play-home-photos">
        <b className="break-keep"><Camera size={16} aria-hidden="true" /> 집 사진 {photos.length}/{HOME_ALBUM_MAX}</b>
        <ul aria-label={`찍은 집 사진 — 최근 ${HOME_ALBUM_MAX}장까지, 보호자 화면에서도 볼 수 있어요`}>
          {photos.map(shot => <li key={shot.id}><PlayHomeSnapshot shot={shot} /></li>)}
        </ul>
      </div>}
      {album.length > 0 && <div className="play-home-album">
        <b className="break-keep">손님 스티커 {stickers}장</b>
        <ul aria-label="손님마다 받은 스티커와 좋아하는 색 — 다음 주문에 이어져요">
          {album.map(item => <li key={item.guest.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/kids/${item.guest.art}-3.webp`} alt="" aria-hidden="true" draggable={false} />
            <span className="break-keep">{item.guest.name} <b>{item.count}</b></span>
            <span className="play-home-album-color"><i style={{ background: paintColor(item.favorite).swatch }} aria-hidden="true" /><span lang="en">{item.favorite}</span></span>
            <span className="sr-only">{`스티커 ${item.count}장, 좋아하는 색 ${paintColor(item.favorite).ko}`}</span>
          </li>)}
        </ul>
      </div>}
      {forSale.length > 0 && <div className="play-home-shop">
        <b className="break-keep">가구 상점{!hubWallet && <> <span className="play-shop-price" data-wallet-chip=""><CoinMark size={16} />{balance}</span></>}</b>
        <ul>{forSale.map(item => <li key={item.id} data-tier={item.tier}>
          <button type="button" disabled={balance < item.price} onClick={() => buy(item.id)} aria-label={`${item.name}(${item.en}, ${SURFACE_LABEL[item.surface]}) ${balance >= item.price ? `금화 ${item.price}개로 사기` : `— 금화 ${item.price - balance}개 더 모으면 살 수 있어요`}`}>
            <span className="play-home-shop-art"><FurnitureArt id={item.id} /></span>
            <small className="break-keep">{item.name}</small>
            <SurfaceTag surface={item.surface} flat={item.flat} />
            <span className="play-shop-price"><CoinMark size={14} />{item.price}</span>
          </button>
        </li>)}</ul>
        <small className="play-home-shop-note break-keep">가구를 사서 놓은 뒤 누르면 영어 색 이름으로 색칠할 수 있어요</small>
      </div>}
      <div className="play-home-papers" role="group" aria-label={`${current.name} 벽지·바닥 고르기`}>
        {(['wall', 'floor'] as const).map(kind => {
          const using = style[kind] ?? null
          const verb = kind === 'wall' ? '바르기' : '깔기'
          return <div key={kind} className="play-home-paper-row">
            <b className="break-keep">{kind === 'wall' ? '벽지' : '바닥재'}</b>
            <ul>
              <li><button type="button" disabled={!open} aria-pressed={using === null} onClick={() => choosePaper(kind, null)} aria-label={`${current.name} ${kind === 'wall' ? '벽지를' : '바닥을'} 기본으로 되돌리기`}>
                <span className="play-home-paper" data-kind={kind} data-paper="plain" aria-hidden="true" /><small className="break-keep">기본</small>
              </button></li>
              {PAPERS.filter(paper => paper.kind === kind).map(paper => {
                const have = !!home.papers?.includes(paper.id)
                const short = !have && balance < paper.price
                return <li key={paper.id}><button type="button" disabled={!open || short} aria-pressed={using === paper.id} onClick={() => choosePaper(kind, paper)}
                  aria-label={`${paper.name}(${paper.en}) ${have ? `${current.name}에 ${verb}` : short ? `— 금화 ${paper.price - balance}개 더 모으면 살 수 있어요` : `금화 ${paper.price}개로 사서 ${verb}`}`}>
                  <span className="play-home-paper" data-kind={kind} data-paper={paper.id} aria-hidden="true" />
                  <small className="break-keep">{paper.name}</small>
                  <span className="play-home-paper-en" lang="en">{paper.en}</span>
                  {!have && <span className="play-shop-price"><CoinMark size={14} />{paper.price}</span>}
                </button></li>
              })}
            </ul>
          </div>
        })}
      </div>
    </div>
    {drag && <span className="play-home-drag" aria-hidden="true" style={{ left: drag.x, top: drag.y }} data-over={drag.over !== null || undefined}><FurnitureArt id={drag.id} home={home} /></span>}
    {bought && <div className="play-home-got" key={bought} aria-hidden="true"><PlayBurst pieces={10} /></div>}
  </section>

  function buy(id: FurnitureId) {
    if (balance < (BY_ID[id]?.price ?? Infinity)) return
    save(buyFurniture(home, id)); setBought(id); setHolding(id); setSelected(null); setPainting(false); sfx('coin')
  }
}
