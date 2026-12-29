// apps/web/src/components/kids/KidsApp.tsx
'use client'
import { flatArt } from '@/lib/play-content/flat-art'
import Link from 'next/link'
import Image from 'next/image'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Check, Ear, Home, Leaf, Moon, Play, RotateCcw, Sprout, Star, X } from 'lucide-react'
import { track } from '@/lib/analytics/client'
import { BRAND_NAME, PLAY_APP_NAME, PLAY_APP_PATH } from '@/lib/brand'
import type { MetScene } from './PlayReview'
import { PlayReview } from './PlayReview'
import { PlayOnceMore, onceMoreWords } from './PlayOnceMore'
import { activityWords, type KidsAvailability, type KidsAttempt, type KidsCourse, type KidsProfile, type KidsWord } from './contracts'
import type { KidsCurriculumState } from '@/app/kids/_data/curriculum'
import { saveHeroPicks } from '@/app/kids/_data/hero-actions'
import { KidsActivityView } from './Activities'
import { PlayCombo } from './PlayCombo'
import { PlayBurst } from './PlayBurst'
import { runMoment } from '@/lib/play-content/run-moment'
import { comboOf } from '@/lib/play-content/ghost-run'
import { ActivityInvitation } from './ActivityInvitation'
import { KidsActivityTrail } from './KidsActivityTrail'
import { KidsHomeDock } from './KidsHomeDock'
import { Moru } from './Moru'
import { ListenSlowToggle } from './ListenSlowToggle'
import { useKidsAudio } from './useKidsAudio'
import { PlayDeviceSetup } from './PlayDeviceSetup'
import { AudioRecovery } from './AudioRecovery'
import { PlayGrowthTree, TodayGrowthStrip, nextPlaySkill } from './PlayGrowthTree'
import { PlayHubSync, PlayHubSyncNote, type HubSyncStatus } from './PlayHubSync'
import { friendBookOf } from '@/lib/play-content/friend-books'
import { levelProgress } from '@/lib/play-content/tree-species'
import { PlayPraiseButton } from './PlayPraiseVoice'
import { usePlayLocalRecordings, PlayClipCourseProvider } from './PlayLocalRecordings'
import { type PlayGrowth } from '@/lib/play-content/growth'
import { journeyState, KidsAvatar, KidsBookReplay, KidsHoldExit, KidsJourney, KidsCourseCards, KidsParentGate, KidsRewardStars, KidsRoomPreview } from './KidsJourney'
import { KidsGuardian } from './KidsGuardian'
import { PlayMission } from './PlayMission'
import { KidsRoom } from './KidsRoom'
import { PlayLibrary, type PlayLibraryBook } from './PlayLibrary'
import { PlayOpenSea } from './PlayOpenSea'
import type { PlayOriginalBook } from '@/lib/play-content/original-books'
import { PlayExpansionHub, type PlayExpansionBindings } from './PlayExpansionHub'
import { PlayGuardianExpansion } from './PlayGuardianExpansion'
import { PlayGuardianAccount } from './PlayGuardianAccount'
import { PlayGuardianReauth } from './PlayGuardianReauth'
import { useKidsUsage } from './KidsUsage'
import type { DailyLimit, KidsRewardsState, RoomSlot } from '@/app/kids/_data/rewards'
import { autoCueSrc, replayCueSrc, startCueSrc } from '@/lib/play-content/guide-cue'
import { PipDemoLayer } from './PipDemoLayer'
import { useMotionCover } from './papercut/motion/day/useMotionCover'
import { useWordScenes } from './papercut/motion/day/useWordScenes'
import type { PlayMotionView } from '@/lib/play-content/motion-places'
import { usePlayArt } from '@/lib/play-device/art-mode'
import { PipFigure } from './papercut/art'
import { useHeroName } from './papercut/motion/cast/hero-name'
import { PaperHome } from './papercut/PaperHome'
import { HeroMeet, PipCorner, useHomeHeroes } from './PlayHeroes'
import { FriendMeet, FriendsShelf, useFriendMeet } from './PlayWordFriends'
import { FriendsSceneView, friendsOverlay, useFriendsScenes } from './PlayFriendsScenes'
import { doneWords } from '@/lib/play-device/hero-picks'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { homeIslandId } from './papercut/game-art/home-layers'
import { CURRICULUM_ISLANDS } from '@/lib/play-content/curriculum-plan'
import { PaperMap } from './papercut/PaperMap'
import { PaperTrail } from './papercut/PaperTrail'
import { bookPageCovers, bookSceneCovers, homeBookCover, PaperComplete } from './papercut/PaperComplete'
import { PaperCourseGuide } from './papercut/PaperCourseGuide'
import { PaperCombo, PaperRunMoment } from './papercut/PaperCombo'
import { PapercutRoot } from './papercut/PapercutRoot'
import { PaperCompleteFallback } from './papercut/PaperFrame'
import { PaperDecodeCheck } from './papercut/PaperDecodeCheck'
import { appendDecodeAttempt, decodeAgainWords, decodeCheckOffer, deviceStorage, EMPTY_DECODE_RECORD, islandUnitIds, kstDay, markDecodePass, readDecodeRecord, writeDecodeRecord, type DecodeItem, type DecodeRecord, type DecodeScore } from '@/lib/play-content/decode-check'

export interface KidsRewardBindings {
  state: KidsRewardsState
  onReload: () => Promise<KidsRewardsState>
  onPurchase: (itemId: string) => Promise<KidsRewardsState>
  onEquip: (itemId: string | null, slot: RoomSlot) => Promise<KidsRewardsState>
  onSetLimit: (limit: DailyLimit) => Promise<KidsRewardsState>
  onBookBegin?: (readId: string) => Promise<void | import('./contracts').KidsBookPosition>
  onBookPage?: (readId: string, page: number) => Promise<KidsRewardsState>
}
interface BookBindings { onBookBegin?: (readId: string) => Promise<void | import('./contracts').KidsBookPosition>; onBookPage?: (readId: string, page: number) => Promise<unknown> }
type FamilyAction = 'room_open' | 'room_buy' | 'room_equip' | 'guardian_report' | 'guardian_limit'
const familyAction = (action: FamilyAction) => track({ name: 'kids_action', props: { action, activity: 'none' } })
const roomAudio = { intro: '/kids/media/curriculum/room-intro.wav', buy: '/kids/media/curriculum/room-buy.wav', equipped: '/kids/media/curriculum/room-equipped.wav', error: '/kids/media/curriculum/room-error.wav', shortStars: '/kids/media/curriculum/room-short-stars.wav' }

const RESUME_KEY = 'vocaflow-kids-session-v1'
interface Session { courseId: string; revision: string; index: number; attempts: KidsAttempt[] }

function readSession(course: Pick<KidsCourse, 'id' | 'revision'>, activityCount: number): Session | null {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(RESUME_KEY) ?? 'null') as Session | null
    return parsed?.courseId === course.id && parsed.revision === course.revision && Number.isInteger(parsed.index) && parsed.index >= 0 && parsed.index <= activityCount && Array.isArray(parsed.attempts) && parsed.attempts.length === parsed.index ? parsed : null
  } catch { return null }
}

function saveSession(session: Session) { try { sessionStorage.setItem(RESUME_KEY, JSON.stringify(session)) } catch { /* Private browsing can deny session storage; the live course continues in memory. */ } }

function ExitDialog({ onClose, onExit, paper }: { onClose: () => void; onExit: () => void; /** 종이 화면이면 지금의 「나」가 배웅한다 */ paper?: boolean }) {
  const heroName = useHeroName()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close() }, [])
  return <dialog ref={dialog} onCancel={onClose} aria-label="코스를 잠시 멈출까요?" className="kids-exit-dialog">{paper ? <span className="kids-character" role="img" aria-label={heroName} style={{ display: 'grid', placeItems: 'center', width: '100%' }}><PipFigure state="cheer" pose="wave" base={false} size={190} /></span> : <Moru mood="wonder" />}<div className="kids-tools"><button className="kids-button" aria-label="계속 놀기" onClick={onClose}><Play size={40} /></button><a className="kids-button" href={PLAY_APP_PATH} aria-label="홈으로 나가기" onClick={onExit}><Home size={40} /></a></div></dialog>
}

function AdultDialog({ profiles, onClose, onSelect, onCreate, reason, guardian }: { profiles: KidsProfile[]; onClose: () => void; onSelect?: (profile: KidsProfile) => void; onCreate?: (profile: Omit<KidsProfile, 'id'> & { guardianConsent: boolean }) => Promise<unknown>; reason: KidsAvailability['reason']; guardian?: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState<KidsProfile['avatar']>('seed')
  const [preview, setPreview] = useState<KidsProfile | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)
  const sending = useRef(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; const element = dialog.current; element?.showModal(); return () => { mounted.current = false; element?.close() } }, [])
  async function create() {
    if (sending.current || !name.trim() || name.trim().length > 20 || (onCreate && !consent)) return
    if (!onCreate) { setPreview({ id: 'preview', name: name.trim(), avatar }); return }
    sending.current = true; setSaving(true); setError('')
    try { await onCreate({ name: name.trim(), avatar, guardianConsent: consent }); if (mounted.current) onClose() }
    catch { if (mounted.current) setError('저장하지 못했어요. 다시 시도해 주세요.') }
    finally { sending.current = false; if (mounted.current) setSaving(false) }
  }
  async function select(profile: KidsProfile) {
    if (sending.current) return
    if (!onSelect) { setPreview(profile); return }
    sending.current = true; setSaving(true); setError('')
    try { await onSelect(profile); if (mounted.current) onClose() }
    catch { if (mounted.current) setError('프로필을 선택하지 못했어요. 다시 시도해 주세요.') }
    finally { sending.current = false; if (mounted.current) setSaving(false) }
  }
  return <dialog ref={dialog} className="kids-adult-dialog" aria-busy={saving} onCancel={onClose}>
    <button className="kids-button kids-dialog-close" aria-label="닫기" onClick={onClose}><X /></button>
    <h2>보호자 안내</h2>
    <PlayDeviceSetup sampleAudio="/kids/media/curriculum/welcome.wav" />
    <PlayGuardianAccount signedIn={Boolean(onCreate)} />
    {guardian}
    <p>{reason === 'source_unavailable' ? '학습 자료를 확인하지 못했습니다. 잠시 뒤 다시 열어 주세요.' : reason === 'content_pending' ? '어린이 적합 판정·그림·녹음 안내가 준비된 코스부터 열립니다.' : '오늘 코스가 준비되어 있습니다.'}</p>
    <p>{onCreate ? '아이 프로필과 코스 위치는 로그인한 보호자 계정에 저장됩니다.' : '지금 코스의 이어하기는 이 탭에만 남습니다. 기기를 바꾸면 이어지지 않습니다.'} 녹음은 서버에 저장하지 않습니다.</p>
    <h3>아이 프로필</h3>
    {profiles.length > 0 && <div className="kids-profile-list">{profiles.map(profile => <button key={profile.id} className="kids-button" disabled={saving} onClick={() => void select(profile)}><KidsAvatar profile={profile} /><span>{profile.name}</span></button>)}</div>}
    {!onCreate && <p>프로필 연결 전 미리보기입니다. 이름과 얼굴은 저장되지 않습니다.</p>}
    {!onCreate && <div className="kids-tools"><Link href={`/login?next=${encodeURIComponent(PLAY_APP_PATH)}`} className="kids-button">보호자 로그인</Link><Link href={`/signup?next=${encodeURIComponent(PLAY_APP_PATH)}`} className="kids-button">보호자 가입</Link></div>}
    <form onSubmit={event => { event.preventDefault(); void create() }}>
      <label>부를 이름<input value={name} disabled={saving} maxLength={20} autoComplete="off" onChange={event => setName(event.target.value)} required /></label>
      <fieldset disabled={saving}><legend>얼굴 고르기</legend><div className="kids-tools">{(['seed', 'shell', 'leaf'] as const).map(value => <button key={value} type="button" disabled={saving} className="kids-button" aria-label={value === 'seed' ? '씨앗' : value === 'shell' ? '조개' : '나뭇잎'} aria-pressed={avatar === value} onClick={() => setAvatar(value)}>{value === 'seed' ? <Sprout /> : value === 'shell' ? <Star /> : <Leaf />}</button>)}</div></fieldset>
      {onCreate && <label className="kids-consent"><input type="checkbox" disabled={saving} checked={consent} onChange={event => setConsent(event.target.checked)} required />저는 아이의 보호자이며, 이름·선택한 얼굴·코스 위치를 이 계정에 저장하는 데 동의합니다.</label>}
      <button className="kids-adult-submit" disabled={saving || (!!onCreate && !consent)}>{onCreate ? '프로필 만들기' : '미리보기'}</button>
    </form>
    {preview && <p role="status">{preview.name}의 얼굴을 골랐어요. 이 미리보기는 저장되지 않습니다.</p>}
    {error && <p role="alert">{error}</p>}
    <button type="button" className="kids-button" aria-label="보호자 안내 닫기" onClick={onClose}><X size={32} /></button>
  </dialog>
}

export function KidsHome({ availability, curriculum, profiles = [], selectedProfileId, onSelectProfile, onCreateProfile, initialProgress, rewards, library, originals, expansion, review, onReview, growth, recallCorrect = null }: { growth?: PlayGrowth | null; recallCorrect?: number | null; review?: { due: KidsWord[]; pool: KidsWord[]; choices?: Record<string, 2 | 3 | 4>; scenes?: MetScene[] }; onReview?: (childId: string, word: string, choice: string, scene?: number) => Promise<{ correct: boolean }>; availability: KidsAvailability; curriculum?: KidsCurriculumState; profiles?: KidsProfile[]; selectedProfileId?: string | null; onSelectProfile?: (profile: KidsProfile) => void; onCreateProfile?: (profile: Omit<KidsProfile, 'id'> & { guardianConsent: boolean }) => Promise<unknown>; initialProgress?: number; rewards?: KidsRewardBindings; library?: PlayLibraryBook[]; originals?: PlayOriginalBook[]; expansion?: PlayExpansionBindings }) {
  const [adult, setAdult] = useState(false)
  const [gate, setGate] = useState(false)
  const [bookOpen, setBookOpen] = useState(false)
  const [libraryOpen, setLibraryOpen] = useState(false)
  // 56차: 열린 바다 들머리 책장(개발에서만 책이 있다 — 책 수가 0 이면 옛 책장)
  const [seaOpen, setSeaOpen] = useState(false)
  const [room, setRoom] = useState(false)
  const [rewardState, setRewardState] = useState(rewards?.state)
  const usage = useKidsUsage()
  const { play, stop, retry, failed, playing, activeSrc, position } = useKidsAudio()
  const course = availability.course
  const { known, cursor, complete, stars } = journeyState(course, initialProgress)
  const quizReady = curriculum?.status === 'quiz' || curriculum?.status === 'support'
  const budget = usage.enabled ? usage.budget : rewardState?.timeBudget
  const canFree = !rewards || (!!rewardState?.available && (!usage.enabled || !usage.failed) && !!budget?.mayStartFreeActivity)
  const timeBlocked = !!rewards && (!rewardState?.available || !!budget?.limitReached) && !budget?.mayContinueCourse
  const canPlay = !timeBlocked && (!!curriculum?.promotionLevelId || quizReady || (!!course && !complete && known && (!curriculum || curriculum.status === 'course')))
  const profile = profiles.find(item => item.id === selectedProfileId)
  // 서버에서 다른 기기의 놀이 상태를 받아 이 기기 저장소에 쓰면, 허브를 다시 그려 새 값을 읽게 한다
  const [showGrowth, setShowGrowth] = useState(false)
  // Delay growth celebrations until the child actually opens the panel.
  const hasGrowthTabs = !!growth && !!expansion
  const [inlineGrowth, setInlineGrowth] = useState(false)
  useEffect(() => {
    if (!hasGrowthTabs) return
    const tablet = window.matchMedia?.('(orientation:landscape) and (min-width:960px)')
    const sync = () => setInlineGrowth(!tablet?.matches)
    sync()
    tablet?.addEventListener('change', sync)
    return () => tablet?.removeEventListener('change', sync)
  }, [hasGrowthTabs])
  const [hubEpoch, setHubEpoch] = useState(0)
  // D2 §95 라: 맞추기 안내(한국어)는 아이 화면이 아니라 보호자 화면에 — 아이 화면의 PlayHubSync 는 조용히 맞추고 상태만 올린다.
  const [hubSync, setHubSync] = useState<{ status: HubSyncStatus; largest: string }>({ status: 'idle', largest: '' })
  const onHubStatus = useCallback((status: HubSyncStatus, largest: string) => setHubSync(prev => prev.status === status && prev.largest === largest ? prev : { status, largest }), [])
  // D2 §95 가: 만남 뒤 「새 친구의 책」 — 고른 친구의 캐릭터 책이 열려 있으면(friendBookOf) 그 책을 열린 바다에서 바로 연다.
  const metWho = useRef<string | null>(null)
  const [friendBook, setFriendBook] = useState<string | null>(null)
  const [seaBook, setSeaBook] = useState<string | null>(null)
  const art = usePlayArt()
  const [paperMap, setPaperMap] = useState(false)
  const [paperHub, setPaperHub] = useState(false)
  // 보완 10.4 「New words!」 — 기록은 이 기기에만(아이별 localStorage · 서버 표 없음). 권하기만 하고 무엇도 잠그지 않는다.
  const decodeChild = expansion?.childId ?? null
  const [decodeRecord, setDecodeRecord] = useState<DecodeRecord>(EMPTY_DECODE_RECORD)
  const [decodeSession, setDecodeSession] = useState<{ attempt: number; again: string[] } | null>(null)
  useEffect(() => { setDecodeRecord(decodeChild ? readDecodeRecord(deviceStorage(), decodeChild) : EMPTY_DECODE_RECORD) }, [decodeChild])
  const decodeOffer = expansion ? decodeCheckOffer({ island3UnitIds: islandUnitIds(expansion.islands), completedUnitIds: expansion.completedUnitIds ?? [], record: decodeRecord }) : null
  function finishDecode({ items, score }: { items: DecodeItem[]; score: DecodeScore }) {
    if (!decodeChild || !expansion) return
    const next = appendDecodeAttempt(decodeRecord, items, score, { day: kstDay(new Date()), unitsDone: new Set(expansion.completedUnitIds ?? []).size })
    writeDecodeRecord(deviceStorage(), decodeChild, next)
    setDecodeRecord(next)
    if (score.passed) markDecodePass(decodeChild)
  }
  // 레벨마다 다른 주인공(§13 · 게시판 §78): 마친 유닛에서 단계를 셈해 장면에 넘기고, 고른 아이 · 「나」 · 지은 말은 이 기기에만 둔다
  const heroes = useHomeHeroes(expansion?.childId ?? null, expansion?.completedUnitIds, expansion?.schoolGrade, expansion?.currentUnitId, expansion?.heroServer, saveHeroPicks, !!expansion?.friends)
  const friendMeet = useFriendMeet(expansion?.childId ?? null, expansion?.friends)
  // 63차: 장면과 만남이 같이 오면 장면 먼저, 그다음 만남(겹치지 않게 한 자리에서 고른다)
  const friendScene = useFriendsScenes(expansion?.friends ? expansion.childId ?? null : null, expansion?.friends)
  const heroDone = expansion?.completedUnitIds.join(',')
  const heroWords = useMemo(() => doneWords(new Set(heroDone ? heroDone.split(',') : []), CURRICULUM_UNITS), [heroDone])
  const heroAudio = useMemo(() => { const clips = new Map<string, string>(); for (const w of [...(expansion?.words ?? []), ...(course?.activities.flatMap(activity => activityWords(activity)) ?? [])]) if (w.audio && !clips.has(w.word.toLowerCase())) clips.set(w.word.toLowerCase(), w.audio); return (word: string) => clips.get(word.toLowerCase()) }, [course, expansion?.words])
  const book = course?.activities.find(activity => activity.kind === 'book')
  const hasLibrary = !!library?.length && (library.length > 1 || !book)
  const libraryBooks = library?.map(entry => ({ ...entry, onPage: entry.onPage ? async (readId: string, page: number) => { const next = await entry.onPage!(readId, page); if (next) changed(next); return next } : undefined }))
  useEffect(() => { track({ name: 'kids_viewed', props: { surface: 'home' } }) }, [])
  useEffect(() => { setRewardState(rewards?.state) }, [rewards?.state])
  const pauseUsage = usage.pause
  useEffect(() => { pauseUsage(adult || gate); return () => pauseUsage(false) }, [adult, gate, pauseUsage])
  function changed(state: KidsRewardsState) { setRewardState(state); usage.update(state.timeBudget) }
  function refreshRewards() { if (rewards) void rewards.onReload().then(changed).catch(() => { /* The explicit report/room reload remains available. */ }) }
  async function bookPage(readId: string, page: number) { if (rewards?.onBookPage) changed(await rewards.onBookPage(readId, page)) }
  function openAdult() { stop(); setGate(true) }
  // 시간 끝 인사(아이가 누른 단추에서만) — 영어 한마디 녹음이 먼저(§3.7). 없으면 옛 한국어 녹음을 도움으로 남기되,
  // 그 녹음의 「하던 코스는 끝까지」는 다·라(책 먼저 — 예산이 다 되면 코스가 멈춤)에서 틀린 말이라 그때는 틀지 않는다.
  function sayGoodbye() { const cue = autoCueSrc('see-you') ?? (rewardState?.timeBudget.dayOrder === 'book-first' ? null : '/kids/media/curriculum/time-goodbye.wav'); if (cue) void play(cue) }
  function openBook() { if (canFree && hasLibrary) { stop(); setLibraryOpen(true); track({ name: 'kids_action', props: { action: 'start', activity: 'book' } }) } else if (book && canFree) { setBookOpen(true); const cue = startCueSrc(book); if (cue) void play(cue); track({ name: 'kids_action', props: { action: 'listen', activity: 'book' } }) } else if (rewards) sayGoodbye() }
  const recovery = failed ? <AudioRecovery onRetry={retry} /> : null
  // 학습 보드(확장 허브가 켜진 환경): 레벨·DAY 머리띠와 활동 카드. 섬 길은 기본 화면으로 남긴다.
  const boardSpot = expansion && curriculum?.unitId ? expansion.islands.flatMap(island => island.levels.map(level => ({ island, level }))).find(entry => entry.level.unitIds.includes(curriculum.unitId!)) : undefined
  const boardUnit = expansion?.units?.find(unit => unit.id === curriculum?.unitId)
  const boardDay = quizReady ? 'Quiz' : curriculum && curriculum.dayInUnit > 0 ? `DAY ${curriculum.dayInUnit}` : null
  const startHref = canPlay ? (expansion && !expansion.state.assessments.some(item => item.kind === 'placement') && !expansion.state.adjustments.length ? `${PLAY_APP_PATH}/assessment?kind=placement` : curriculum?.promotionLevelId ? `${PLAY_APP_PATH}/assessment?kind=promotion&level=${encodeURIComponent(curriculum.promotionLevelId)}` : `${PLAY_APP_PATH}/course`) : null
  const overlays = <>
    {!bookOpen && !room && !libraryOpen && recovery}
    {seaOpen && expansion?.childId && <PlayOpenSea childId={expansion.childId} initialBook={seaBook} onClose={() => { setSeaOpen(false); setSeaBook(null) }} />}
    {libraryOpen && libraryBooks && <PlayLibrary playingAudio={playing ? activeSrc : null} audioPosition={position} originals={originals} expansion={expansion} bookReadCounts={rewardState?.report.bookReadCounts} books={libraryBooks} canRead={canFree} play={src => { void play(src); track({ name: 'kids_action', props: { action: 'listen', activity: 'book' } }) }} stop={stop} onClose={() => { stop(); setLibraryOpen(false) }} audioRecovery={recovery} />}
    {gate && <KidsParentGate onClose={() => setGate(false)} onPass={() => { setGate(false); setAdult(true); refreshRewards(); track({ name: 'kids_action', props: { action: 'adult_open', activity: 'none' } }) }} />}
    {adult && <AdultDialog profiles={profiles} onClose={() => setAdult(false)} onSelect={onSelectProfile} onCreate={onCreateProfile} reason={availability.reason} guardian={(growth || (rewards && profile) || expansion) ? <PlayGuardianReauth>{growth && <PlayHubSyncNote guardian status={hubSync.status} largest={hubSync.largest} />}{rewards && profile && <KidsGuardian key={`guardian-${profile.id}`} profileId={profile.id} profileName={profile.name} state={rewardState ?? null} onSetLimit={rewards.onSetLimit} onReload={rewards.onReload} onChange={changed} onInteraction={familyAction} selfWeek={growth?.selfWeek ?? null} />}{expansion && <PlayGuardianExpansion key={`expansion-${expansion.childId}`} bindings={expansion} rewards={rewardState} childName={profile?.name} growth={growth} />}</PlayGuardianReauth> : null} />}
    {bookOpen && book && <KidsBookReplay playingAudio={playing ? activeSrc : null} audioPosition={position} stopAudio={stop} audioRecovery={failed ? <AudioRecovery onRetry={retry} /> : null} activity={book} play={src => void play(src)} onClose={() => { stop(); setBookOpen(false) }} onBookBegin={rewards?.onBookBegin} onBookPage={rewards?.onBookPage ? bookPage : undefined} />}
    {room && (rewards && profile ? <KidsRoom audioRecovery={recovery} key={profile.id} profileId={profile.id} timeReached={!!budget?.limitReached} state={rewardState ?? null} onPurchase={rewards.onPurchase} onEquip={rewards.onEquip} onReload={rewards.onReload} onChange={changed} onClose={() => { stop(); setRoom(false) }} play={src => void play(src)} audio={roomAudio} onInteraction={familyAction} /> : <KidsRoomPreview complete={complete} onClose={() => setRoom(false)} />)}
  </>
  if (art === 'papercut') {
    // 「펼치는 책 세상」 홈 — 장면 한 장. 놀이·성장·지도는 그 위에 겹쳐 연다(기록·이동 경로는 위 기존 화면과 같다).
    const blocked = () => { if (timeBlocked) sayGoodbye(); else if (complete) openBook(); else openAdult() }
    return <>
      <PapercutRoot screen="home" inert={paperMap || paperHub || !!decodeSession || (!!growth && showGrowth) || !!heroes.meet || undefined}>
        <PaperHome islandId={homeIslandId(expansion?.islands ?? [], expansion?.currentUnitId)} heroGrowth={heroes.growth} homeWords={heroWords} wordAudio={heroAudio} covered={paperMap || paperHub || !!decodeSession || (!!growth && showGrowth) || !!heroes.meet} course={course} cursor={cursor} complete={complete} stars={stars} startHref={startHref} onBlocked={blocked}
          todayBookCover={book ? homeBookCover([...bookSceneCovers(book.pages, flatArt), ...bookPageCovers(book.pages, flatArt)]) : null}
          onTodayBook={() => { const today = document.querySelector<HTMLButtonElement>('[data-destination="today-book"]'); if (today) today.click(); else openBook() }}
          onBooks={openBook}
          onPlay={expansion ? () => { stop(); setPaperHub(true) } : null}
          onMe={() => { stop(); if (growth) setShowGrowth(true); else if (canFree) setRoom(true); else sayGoodbye() }}
          onMap={expansion?.islands.length ? () => { stop(); setPaperMap(true) } : null}
          onAdult={openAdult}
          shopOpen={complete && !!growth} onShop={growth ? () => { stop(); setShowGrowth(true) } : null}
          play={src => { void play(src); track({ name: 'kids_action', props: { action: 'listen', activity: 'none' } }) }} playingAudio={playing ? activeSrc : null}
          onNewWords={decodeOffer?.due ? () => { stop(); setDecodeSession({ attempt: decodeOffer.attempt, again: decodeAgainWords(decodeRecord) }) } : null} />
      </PapercutRoot>
      {decodeSession && decodeChild && <PapercutRoot screen="activity" className="pc-overlay"><div role="dialog" aria-modal="true" aria-label="New words!" className="pdc-dialog" onKeyDown={event => { if (event.key === 'Escape') setDecodeSession(null) }}><PaperDecodeCheck childId={decodeChild} attempt={decodeSession.attempt} again={decodeSession.again} onDone={finishDecode} onClose={() => setDecodeSession(null)} /></div></PapercutRoot>}
      {paperMap && expansion && <PapercutRoot screen="map" className="pc-overlay"><PaperMap islands={expansion.islands} units={expansion.units} currentUnitId={expansion.currentUnitId ?? null} completedUnitIds={expansion.completedUnitIds ?? []} openSeaBooks={expansion.openSeaBooks ?? 0} openSeaOpen={!!expansion.openSeaOpen} {...(canFree && (expansion.openSeaBooks ?? 0) > 0 ? { onOpenSea: () => { stop(); setPaperMap(false); setSeaOpen(true) } } : canFree && libraryBooks ? { onOpenSea: () => { stop(); setPaperMap(false); setLibraryOpen(true) } } : {})} courses={expansion.practiceCourses} play={src => void play(src)} startHref={startHref} onClose={() => setPaperMap(false)} /></PapercutRoot>}
      {paperHub && expansion && <div className="pc-sheet" role="dialog" aria-modal="true" aria-label="Play"><PlayExpansionHub key={expansion.childId} focusSkill={growth ? nextPlaySkill(growth) : null} bindings={expansion} books={libraryBooks ?? []} play={src => void play(src)} stop={stop} onBook={openBook} onRoom={() => { stop(); if (canFree) setRoom(true) }} onAdult={openAdult} canFree={canFree} audioRecovery={recovery} playingAudio={playing ? activeSrc : null} audioPosition={position} /><button type="button" className="kids-button pc-sheet-close" aria-label="섬으로 돌아가기" onClick={() => { stop(); setPaperHub(false) }}><X size={40} /></button></div>}
      {growth && showGrowth && <div className="pc-sheet" role="dialog" aria-modal="true" aria-label="Pip's home"><PlayHubSync silent onStatus={onHubStatus} childId={expansion?.childId ?? selectedProfileId ?? undefined} onApplied={() => setHubEpoch(epoch => epoch + 1)} />{expansion?.friends && <FriendsShelf view={expansion.friends} onChangeHero={heroes.onChangeHero ? () => { setShowGrowth(false); heroes.onChangeHero?.() } : undefined} />}{expansion && <PipCorner growth={heroes.growth} store={heroes.store} words={heroWords} audioOf={heroAudio} typing={heroes.typing} quiet={playing} onMe={heroes.onMe} onSay={heroes.onSay} />}<PlayGrowthTree key={hubEpoch} growth={growth} recallCorrect={recallCorrect} childId={expansion?.childId ?? selectedProfileId ?? undefined} levelOrder={boardSpot?.level.order ?? null} levelProgress={boardSpot && expansion?.units ? levelProgress(boardSpot.level.unitIds, expansion.units, curriculum?.completedCourseIds ?? []) : null} onNextPlay={() => setShowGrowth(false)} /><button type="button" className="kids-button pc-sheet-close" aria-label="섬으로 돌아가기" onClick={() => setShowGrowth(false)}><X size={40} /></button></div>}
      {expansion && review && onReview && <PlayReview due={review.due} pool={review.pool} choices={review.choices} scenes={review.scenes} play={src => void play(src)} stop={stop} onSubmit={(word, choice, scene) => onReview(expansion.childId, word, choice, scene)} />}
      {(() => {
        const overlay = friendsOverlay({ scene: !!(expansion?.friends && friendScene.scene), meet: !!friendMeet.meet, blocked: !!heroes.meet || !!paperMap || !!paperHub || !!decodeSession || showGrowth })
        return overlay === 'scene' && friendScene.scene ? <FriendsSceneView key={friendScene.scene.id} scene={friendScene.scene} onEnd={friendScene.onEnd} />
          : overlay === 'meet' && friendMeet.meet ? <FriendMeet friend={friendMeet.meet} onEnd={friendMeet.onEnd} /> : null
      })()}
      {heroes.meet && !paperMap && !paperHub && !decodeSession && !showGrowth && <HeroMeet group={heroes.meet} store={heroes.store} band={heroes.band} onPick={who => { metWho.current = who; heroes.onPick(who) }} onEnd={() => { const id = metWho.current ? friendBookOf(metWho.current) : null; metWho.current = null; heroes.onMeetEnd(); if (id && canFree && expansion?.childId) setFriendBook(id) }} />}
      {friendBook && !heroes.meet && !seaOpen && <div className="pc-friend-book" style={{ position: 'fixed', right: 24, bottom: 24, zIndex: 65, display: 'flex', gap: 12 }}><button type="button" className="kids-button pc-touch" aria-label="New friend book" data-friend-book={friendBook} onClick={() => { stop(); setSeaBook(friendBook); setFriendBook(null); setSeaOpen(true) }}><BookOpen size={40} aria-hidden="true" /></button><button type="button" className="kids-button pc-touch" aria-label="새 친구의 책 닫기" onClick={() => setFriendBook(null)}><X size={32} aria-hidden="true" /></button></div>}
      {overlays}
    </>
  }
  return <main className={`kids-world kids-home${expansion ? ' play-board' : ''}`} aria-label="Pip's island">
    <header className="kids-home-header"><button className="kids-button kids-profile" aria-label="Grown-ups and profile" onClick={openAdult}><KidsAvatar profile={profile} /></button><div className="play-home-heading"><span className="kids-brand" aria-label={PLAY_APP_NAME}>{BRAND_NAME} <b>Play</b></span>{rewardState?.available && <PlayMission mission={rewardState.mission} />}</div><div className="kids-home-reward">{rewards ? <span className="kids-wallet" aria-label={rewardState?.available ? `남은 별 ${rewardState.balance}개` : '별 기록 확인 중'}><Star fill="currentColor" size={40} /><b>{rewardState?.available ? rewardState.balance : '—'}</b></span> : <KidsRewardStars earned={stars} />}</div></header>
    <section className="kids-island" aria-label="Island map" data-growth-open={growth && showGrowth || undefined}>
      {growth && expansion && <button type="button" className="course-switch" aria-expanded={showGrowth}
        onClick={event => {
          event.currentTarget.parentElement?.scrollTo(0, 0)
          setShowGrowth(value => !value)
        }}><Sprout aria-hidden />{showGrowth ? 'Course' : 'Growth'}</button>}
      <Image className="kids-island-art" src="/kids/media/island/map-v2.webp" alt="" width={1536} height={1024} priority aria-hidden="true" />
      {expansion && (boardSpot || boardDay) && <div className="play-board-band"><span className="play-board-en" lang="en">{boardSpot ? `Island ${expansion.islands.indexOf(boardSpot.island) + 1} · Level ${boardSpot.level.order}` : 'Daily course'}</span><span className="play-board-level kids-sr">{boardSpot ? `${boardSpot.island.title} · 레벨 ${boardSpot.level.order}` : ''}{boardUnit && <small>{boardUnit.title}</small>}</span>{boardDay && <b className="play-board-day" data-quiz={quizReady || undefined}>{boardDay}</b>}</div>}
      {expansion && review && onReview && <PlayReview due={review.due} pool={review.pool} choices={review.choices} scenes={review.scenes} play={src => void play(src)} stop={stop} onSubmit={(word, choice, scene) => onReview(expansion.childId, word, choice, scene)} />}
      {growth && <PlayHubSync silent onStatus={onHubStatus} childId={expansion?.childId ?? selectedProfileId ?? undefined} onApplied={() => setHubEpoch(epoch => epoch + 1)} />}
      {growth && (!expansion || inlineGrowth || showGrowth) && <PlayGrowthTree key={hubEpoch} growth={growth} recallCorrect={recallCorrect} childId={expansion?.childId ?? selectedProfileId ?? undefined} levelOrder={boardSpot?.level.order ?? null} levelProgress={boardSpot && expansion?.units ? levelProgress(boardSpot.level.unitIds, expansion.units, curriculum?.completedCourseIds ?? []) : null} onNextPlay={() => {
        setShowGrowth(false)
        requestAnimationFrame(() => document.querySelector('.kids-home-footer')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
      }} />}
      {course && (expansion ? <KidsCourseCards course={course} cursor={cursor} known={known} playingAudio={playing ? activeSrc : null} play={src => { void play(src); track({ name: 'kids_action', props: { action: 'listen', activity: 'none' } }) }} /> : <KidsJourney course={course} cursor={cursor} known={known} playingAudio={playing ? activeSrc : null} play={src => { void play(src); track({ name: 'kids_action', props: { action: 'listen', activity: 'none' } }) }} />)}
      <div className="kids-moru-home"><Moru mood={complete ? 'happy' : playing ? 'wonder' : 'welcome'} />{course && <button className="kids-button kids-home-ear" aria-label="핍의 인사 듣기" onClick={() => void play(course.welcomeAudio)}><Ear size={34} /></button>}</div>
      <div className="kids-start-wrap">
        {canPlay ? <Link className="kids-button kids-start" href={expansion && !expansion.state.assessments.some(item => item.kind === 'placement') && !expansion.state.adjustments.length ? `${PLAY_APP_PATH}/assessment?kind=placement` : curriculum?.promotionLevelId ? `${PLAY_APP_PATH}/assessment?kind=promotion&level=${encodeURIComponent(curriculum.promotionLevelId)}` : `${PLAY_APP_PATH}/course`} aria-label={quizReady ? curriculum.status === 'support' ? '소리 함께 다시 만나기' : '유닛 소리 찾기' : cursor ? '오늘 코스 이어하기' : '오늘 코스 시작'} onClick={() => { track({ name: 'kids_action', props: { action: cursor ? 'resume' : 'start', activity: 'none' } }) }}><Play fill="currentColor" size={65} /></Link> : timeBlocked ? <button className="kids-button kids-start" aria-label="오늘은 여기까지. 핍 인사 듣기" onClick={() => sayGoodbye()}><Moon size={70} /></button> : complete ? <button className="kids-button kids-start" aria-label="오늘 코스를 마쳤어요. 그림책 다시 읽기" onClick={openBook}><Check size={70} /></button> : <button className="kids-button kids-start" aria-label={course ? '보호자와 코스 준비' : '코스를 준비하고 있어요. 보호자 안내'} onClick={openAdult}>{course ? <Play fill="currentColor" size={65} /> : <Sprout size={70} />}</button>}
        <h1 className="kids-sr">{complete ? '오늘도 반가웠어!' : course ? '소리 섬으로 출발!' : '핍이 준비하고 있어요'}</h1>
      </div>
    </section>
    <footer className="kids-home-footer">{expansion ? <PlayExpansionHub key={expansion.childId} focusSkill={growth ? nextPlaySkill(growth) : null} bindings={expansion} books={libraryBooks ?? []} play={src => void play(src)} stop={stop} onBook={openBook} onRoom={() => { stop(); if (canFree) setRoom(true) }} onAdult={openAdult} canFree={canFree} audioRecovery={recovery} playingAudio={playing ? activeSrc : null} audioPosition={position} /> : <KidsHomeDock course={course} libraryCover={hasLibrary ? library?.[0].activity.pages[0].image : undefined} bookDisabled={!canFree} rewardsEnabled={!!rewards} onBook={openBook} onRoom={() => { stop(); if (canFree) setRoom(true); else sayGoodbye() }} onAdult={openAdult} />}<p className="kids-sr">{course ? known ? '아이 프로필에 이어할 위치가 저장돼요' : '보호자와 프로필을 골라 주세요' : '보호자와 함께 기다려 주세요'}</p></footer>
    {overlays}
  </main>
}

export function KidsCoursePlayer({ course, initialProgress, onProgress, onBookBegin, onBookPage, onCourseBegin, renderComplete, onLastActivity, motion, quietScenes = false }: { course: KidsCourse; /** 이야기가 나오는 날 — 낱말 뜻 장면을 띄우지 않는다(M5) */ quietScenes?: boolean; /** PLAY_MOTION_ENABLED 일 때만 온다 — 없으면 전환 층을 그리지 않고 지금처럼 바로 바꾼다 */ motion?: PlayMotionView; initialProgress?: number; onProgress?: (index: number, attempt?: KidsAttempt) => Promise<void>; onCourseBegin?: () => Promise<void>; /** 코스를 마친 뒤 완료 화면(없으면 기본 KidsComplete) — 오늘의 책 자리를 붙일 때 */ renderComplete?: () => React.ReactNode; /** 마지막 활동에 들어갈 때 한 번 — 완료 화면 재료를 미리 받을 때(9차) */ onLastActivity?: () => void } & BookBindings) {
  const [session, setSession] = useState<Session>({ courseId: course.id, revision: course.revision, index: 0, attempts: [] })
  const [loaded, setLoaded] = useState(false)
  const [exit, setExit] = useState(false)
  const [begun, setBegun] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [saving, setSaving] = useState(false)
  const starting = useRef(false)
  const advancing = useRef(false)
  const retryAttempt = useRef<KidsAttempt | null>(null)
  const generation = useRef(0)
  const [opening, setOpening] = useState(false)
  const [feedback, setFeedback] = useState<'correct' | 'retry' | 'help' | 'idle'>('idle')
  const [capturing, setCapturing] = useState(false)
  const [onceMoreDone, setOnceMoreDone] = useState(false)
  const initialized = useRef<string | null>(null)
  const { play, stop, retry, failed, playing, activeSrc, position } = useKidsAudio()
  const art = usePlayArt()
  const courseId = course.id, revision = course.revision, activityCount = course.activities.length
  // 활동 사이 = 무리마다의 이음(motion/day/turn-scene). 꺼져 있으면 layer 는 null 이고 아래 advance 는 지금 그대로다.
  const stageRef = useRef<HTMLElement>(null)
  const activityCover = useMotionCover('activity', !!motion, stageRef)
  // 방금 다룬 낱말의 뜻 장면(하루 둘까지) — 톱니문 앞에. 꺼져 있거나 계획에 없으면 곧바로 풀린다.
  const wordScenes = useWordScenes(course, !!motion, session.index, quietScenes)
  useEffect(() => () => { generation.current += 1 }, [])
  useEffect(() => {
    const identity = `${courseId}:${revision}`
    if (initialized.current === identity) return
    initialized.current = identity
    generation.current += 1
    starting.current = false; advancing.current = false; retryAttempt.current = null
    setOpening(false); setSaving(false); setSaveError(false); setFeedback('idle'); setOnceMoreDone(false); stop()
    const saved = initialProgress === undefined ? readSession({ id: courseId, revision }, activityCount) : { courseId, revision, index: initialProgress, attempts: [] }
    setSession(saved ?? { courseId, revision, index: 0, attempts: [] }); setBegun(false); setLoaded(true)
    track({ name: 'kids_viewed', props: { surface: 'course' } })
  }, [courseId, revision, initialProgress, activityCount, stop])
  const lastActivity = loaded && session.courseId === courseId && session.index === activityCount - 1
  const lastActivityRef = useRef(onLastActivity)
  useEffect(() => { lastActivityRef.current = onLastActivity }, [onLastActivity])
  useEffect(() => { if (lastActivity) lastActivityRef.current?.() }, [lastActivity, courseId])
  const activity = course.activities[session.index]
  // 저장 실패: 한국어 room-error 녹음을 자동으로 틀지 않는다(방법 정렬 2차 §1.3) — 영어 한마디 try-again(녹음이 없으면 조용히) + 동그란 화살표 그림.
  function sayTryAgain() { const cue = autoCueSrc('try-again'); if (cue) void play(cue) }
  async function startActivity() {
    if (starting.current) return
    const token = generation.current
    starting.current = true; setOpening(true); setSaveError(false); setFeedback('idle')
    // Audio starts within the tap's activation window on WebKit; the activity waits for authorization.
    // §3.7: 한국어 안내를 자동으로 틀지 않는다 — 영어 한마디(없으면 목표 영어 소리), 없으면 조용히.
    const cue = startCueSrc(activity)
    if (cue) void play(cue)
    try { if (onCourseBegin) await onCourseBegin(); if (token === generation.current) setBegun(true) }
    catch { if (token === generation.current) { stop(); setSaveError(true); sayTryAgain() } }
    finally { if (token === generation.current) { starting.current = false; setOpening(false) } }
  }
  async function advance(attempt: KidsAttempt) {
    if (advancing.current) return
    const token = generation.current
    advancing.current = true; retryAttempt.current = attempt
    stop()
    const next = { ...session, index: session.index + 1, attempts: [...session.attempts, attempt] }
    setSaving(true); setSaveError(false)
    try {
      if (onProgress) await onProgress(next.index, attempt); else saveSession(next)
      if (token !== generation.current) return
      if (motion && next.index < activityCount) {
        // 낱말 뜻 장면은 틀린 뒤에만 건너뛴다(28차 조율 00:10 · 게시판 14) — 맞혔거나 맞고 틀림이 없는 활동(firstCorrect null) 뒤에는 띄운다
        if (attempt.firstCorrect !== false) await wordScenes.show(session.index); else wordScenes.skip(session.index)
        if (token !== generation.current) return
        await activityCover.cover(() => { wordScenes.clear(); if (token === generation.current) { retryAttempt.current = null; setSession(next); setBegun(false) } })
      }
      else { retryAttempt.current = null; setSession(next); setBegun(false) }
      track({ name: 'kids_action', props: { action: 'advance', activity: attempt.kind } })
    } catch { if (token === generation.current) { setSaveError(true); sayTryAgain() } }
    finally { if (token === generation.current) { advancing.current = false; setSaving(false) } }
  }
  if (!loaded) return <main className="kids-world kids-loading" aria-busy="true"><Moru /></main>
  if (!activity && !onceMoreDone) {
    const again = onceMoreWords(course, session.attempts)
    // 종이 모습이면 「한 번 더」도 코스와 같은 종이 무대에 그린다(게시판 8 — 앞뒤 화면과 그림체가 갈리지 않게).
    if (again.words.length) { const once = <PlayOnceMore paper={art === 'papercut'} words={again.words} pool={again.pool} play={src => void play(src)} stop={stop} onDone={() => setOnceMoreDone(true)} />; return art === 'papercut' ? <PapercutRoot screen="activity" islandId={homeIslandId(CURRICULUM_ISLANDS, course.unitId)}>{once}</PapercutRoot> : once }
  }
  if (!activity) return renderComplete ? <>{renderComplete()}</> : <KidsComplete course={course} onBookBegin={onBookBegin} onBookPage={onBookPage} />
  const paper = art === 'papercut'
  const combo = comboOf(session.attempts)
  const moment = begun ? runMoment(session.index, course.activities.length) : null
  const courseMain = <main className={`kids-world kids-course${paper ? ' pc-course' : ''}`} aria-label="오늘의 소리 놀이" data-saving={saving} data-scene={activity.kind} data-combo={combo >= 5 ? 'hot' : combo >= 3 ? 'warm' : undefined}>
    <header className="kids-course-header"><KidsHoldExit onOpen={() => { stop(); setExit(true) }} />{paper ? <PaperTrail activities={course.activities} index={session.index} /> : <KidsActivityTrail activities={course.activities} index={session.index} />}{paper ? <PaperCombo count={combo} /> : <span className="kids-course-combo"><PlayCombo count={combo} /></span>}{paper ? <PaperRunMoment key={session.index} moment={moment} /> : moment ? <span key={session.index} className="play-run-moment play-course-moment break-keep" data-moment={moment.id} aria-hidden="true">{moment.text}</span> : null}</header>
    <section ref={stageRef} className="kids-activity-stage" aria-label={activity.instruction}>
      {!begun ? <ActivityInvitation activity={activity} busy={opening} onStart={() => void startActivity()} /> : <PlayClipCourseProvider courseId={course.id} revision={course.revision}><KidsActivityView onCaptureChange={setCapturing} stopAudio={stop} key={activity.id} activity={activity} play={src => { void play(src); track({ name: 'kids_action', props: { action: 'listen', activity: activity.kind } }) }} playingAudio={playing ? activeSrc : null} audioPosition={position} onFeedback={setFeedback} onComplete={advance} onBookBegin={onBookBegin} onBookPage={onBookPage ? async (id, page) => { await onBookPage(id, page) } : undefined} /></PlayClipCourseProvider>}
      {begun && <PipDemoLayer key={activity.id} kind={activity.kind} />}
    </section>
    {paper ? <PaperCourseGuide pip={!(begun && activity.kind === 'listen')} feedback={feedback} speaking={playing && activeSrc === replayCueSrc(activity)} disabled={capturing} onReplay={() => { const cue = replayCueSrc(activity); if (cue) void play(cue) }} slow={<ListenSlowToggle />} /> : <aside className="kids-guide" data-speaking={playing && activeSrc === replayCueSrc(activity)} data-feedback={feedback}><Moru mood={feedback === 'correct' ? 'happy' : failed || feedback === 'retry' || feedback === 'help' ? 'wonder' : 'welcome'} /><button className="kids-button" disabled={capturing} aria-label="핍 안내 다시 듣기" aria-pressed={playing && activeSrc === replayCueSrc(activity)} onClick={() => { const cue = replayCueSrc(activity); if (cue) void play(cue) }}><Ear size={40} /></button><ListenSlowToggle /></aside>}
    {failed && !saveError && <AudioRecovery onRetry={retry} />}
    {saveError && <div className="kids-audio-error" role="alert"><button className="kids-button kids-save-retry" aria-label="이어할 위치 다시 저장" disabled={saving || opening} onClick={() => { if (retryAttempt.current) void advance(retryAttempt.current); else void startActivity() }}><RotateCcw size={40} /></button><span className="kids-sr">아직 저장하지 못했어요. 동그란 화살표로 다시 시도해 주세요.</span></div>}
    {exit && <ExitDialog paper={paper} onClose={() => setExit(false)} onExit={() => track({ name: 'kids_action', props: { action: 'exit', activity: activity.kind } })} />}
    {wordScenes.layer}
    {activityCover.layer}
  </main>
  return paper ? <PapercutRoot screen="activity" islandId={homeIslandId(CURRICULUM_ISLANDS, course.unitId)}>{courseMain}</PapercutRoot> : courseMain
}



/** 오늘 만난 낱말 수 · 처음 만난 수(TodayMetWords 와 같은 셈) — 종이 마침 화면용. */
function metWordCounts(course: KidsCourse, metBefore?: readonly string[]): { today: number; fresh: number | null } {
  const words = [...new Set(course.activities.flatMap(activityWords).map(word => word.word.toLowerCase()))]
  if (!metBefore) return { today: words.length, fresh: null }
  const before = new Set(metBefore)
  return { today: words.length, fresh: words.filter(word => !before.has(word)).length }
}

/** §4.1: 코스 끝에서는 스스로 한 수(첫 주에는 0)가 아니라 오늘 만난 낱말을 크게 보여 준다. */
function TodayMetWords({ course, metBefore }: { course: KidsCourse; metBefore?: readonly string[] }) {
  const words = [...new Map(course.activities.flatMap(activityWords).map(word => [word.word.toLowerCase(), word])).values()]
  if (!words.length) return null
  const before = metBefore ? new Set(metBefore) : null
  const isNew = (word: string) => !!before && !before.has(word.toLowerCase())
  const fresh = before ? words.filter(word => isNew(word.word)).length : null
  // 처음 만난 낱말을 앞에 — 다시 만난 낱말은 뒤에(복습도 성장이다)
  const shown = before ? [...words].sort((a, b) => Number(isNew(b.word)) - Number(isNew(a.word))) : words
  return <section className="play-complete-met break-keep" aria-label={`오늘 만난 낱말 ${words.length}개${fresh !== null ? `, 처음 만난 낱말 ${fresh}개` : ''}`}>
    <span className="play-complete-met-line" aria-hidden="true"><span lang="en">Words today <b>{words.length}</b>{fresh !== null && fresh > 0 && <> · New <b>{fresh}</b></>}</span></span>
    <ul aria-hidden="true">{shown.slice(0, 8).map(word => <li key={word.word} lang="en" data-new={isNew(word.word) || undefined}>{word.word}</li>)}</ul>
  </section>
}

export function KidsComplete({ course, onBookBegin, onBookPage, todayBook, metBefore, coverFallbacks }: { course: KidsCourse; /** 오늘의 책 입구(코스 밖, 시간 문 면제) */ todayBook?: React.ReactNode; /** 앞서 끝낸 코스의 낱말(소문자) — 있으면 「처음」을 센다 */ metBefore?: readonly string[]; /** 종이 마침 가운데 책: 코스 책 표지가 없거나 못 읽을 때 쓸 다른 실제 표지(오늘의 책·그림 산책) */ coverFallbacks?: readonly string[] } & BookBindings) {
  const { play, stop, retry, failed, playing, activeSrc, position } = useKidsAudio()
  const usage = useKidsUsage()
  const canFree = !usage.enabled || (!usage.failed && !!usage.budget?.mayStartFreeActivity)
  const [bookOpen, setBookOpen] = useState(false)
  const book = course.activities.find(activity => activity.kind === 'book')
  const { stars } = journeyState(course, course.activities.length)
  const praiseChild = usePlayLocalRecordings()?.childId
  const art = usePlayArt()
  useEffect(() => { track({ name: 'kids_viewed', props: { surface: 'complete' } }) }, [])
  const bookReplay = bookOpen && book && <KidsBookReplay playingAudio={playing ? activeSrc : null} audioPosition={position} stopAudio={stop} audioRecovery={failed ? <AudioRecovery onRetry={retry} /> : null} activity={book} play={src => void play(src)} onClose={() => { stop(); setBookOpen(false) }} onBookBegin={onBookBegin} onBookPage={onBookPage ? async (id, page) => { await onBookPage(id, page) } : undefined} />
  if (art === 'papercut') {
    const met = metWordCounts(course, metBefore)
    return <>
      <PapercutRoot screen="complete">
        <PaperComplete course={course} wordsToday={met.today} wordsNew={met.fresh} metBefore={metBefore} bookCover={book ? bookPageCovers(book.pages, flatArt)[0] ?? null : null}
          coverFallbacks={[...(coverFallbacks ?? []), ...(book ? bookPageCovers(book.pages, flatArt).slice(1) : [])]}
          onHello={() => void play(course.completeAudio)}
          onBook={book && canFree ? () => { setBookOpen(true); const cue = startCueSrc(book); if (cue) void play(cue); track({ name: 'kids_action', props: { action: 'listen', activity: 'book' } }) } : null}
          todayBook={todayBook} praise={praiseChild ? <PlayPraiseButton childId={praiseChild} play={src => void play(src)} /> : undefined} homeHref={PLAY_APP_PATH} />
      </PapercutRoot>
      {!bookOpen && failed && <AudioRecovery onRetry={retry} />}
      {bookReplay}
    </>
  }
  return <main className="kids-world kids-complete">
    <PlayBurst big pieces={18} />
    <span className="play-complete-ribbon break-keep" aria-hidden="true"><span lang="en">Well done!</span></span>
    <KidsRewardStars earned={stars} /><Moru mood="happy" />
    <TodayGrowthStrip kinds={course.activities.map(activity => activity.kind)} />
    <TodayMetWords course={course} metBefore={metBefore} />
    {!bookOpen && failed && <AudioRecovery onRetry={retry} />}
    <h1 className="kids-sr">핍과 한 바퀴!</h1>
    <p className="kids-sr">오늘 놀이를 마쳤어요. 맞힌 개수와 관계없이 코스 완료 별 세 개예요.</p>
    <div className="kids-complete-tools">
      <button className="kids-button kids-complete-choice" data-destination="hello" aria-label="핍 인사 듣기" onClick={() => void play(course.completeAudio)}><Ear size={40} /></button>
      {book && <button className="kids-button kids-complete-choice" data-destination="book" disabled={!canFree} aria-label="그림책 다시 읽기" onClick={() => { setBookOpen(true); const cue = startCueSrc(book); if (cue) void play(cue); track({ name: 'kids_action', props: { action: 'listen', activity: 'book' } }) }}><span className="kids-complete-book-cover" aria-hidden="true"><Image src={flatArt(book.pages[0].image)} alt="" width={160} height={100} /><BookOpen size={40} /></span></button>}
      {todayBook}
      {praiseChild && <PlayPraiseButton childId={praiseChild} play={src => void play(src)} />}
      <a className="kids-button kids-complete-choice" data-destination="home" href={PLAY_APP_PATH} aria-label="섬으로 돌아가기"><Home size={40} /></a>
    </div>
    {bookOpen && book && <KidsBookReplay playingAudio={playing ? activeSrc : null} audioPosition={position} stopAudio={stop} audioRecovery={failed ? <AudioRecovery onRetry={retry} /> : null} activity={book} play={src => void play(src)} onClose={() => { stop(); setBookOpen(false) }} onBookBegin={onBookBegin} onBookPage={onBookPage ? async (id, page) => { await onBookPage(id, page) } : undefined} />}
  </main>
}

export function KidsCompletionRoute({ course }: { course: KidsCourse | null }) {
  const [valid, setValid] = useState(false)
  const art = usePlayArt()
  useEffect(() => { if (course) setValid(readSession(course, course.activities.length)?.index === course.activities.length) }, [course])
  if (!(valid && course) && art === 'papercut') return <PaperCompleteFallback homeHref={PLAY_APP_PATH} />
  return valid && course ? <KidsComplete course={course} /> : <main className="kids-world kids-complete"><Moru /><a className="kids-button" href={PLAY_APP_PATH} aria-label="섬으로 돌아가기"><Home size={40} /></a></main>
}
