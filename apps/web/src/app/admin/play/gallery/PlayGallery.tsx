// apps/web/src/app/admin/play/gallery/PlayGallery.tsx
'use client'
// Play 화면 갤러리 — 실제 Play 컴포넌트를 성장 예시(고정 값)로 그려 캐릭터·성장·공간·아이템·이벤트·모션을 한 화면에서 검토한다.
// 서버·DB 에 아무것도 쓰지 않는다. 기기 저장은 예시마다 gallery-preview-<예시> 이름으로 따로 쓰고, 「기기 저장 비우기」로 지운다.
import '@fontsource/jua/400.css'
import '@/components/kids/kids.css'
import '@/components/kids/kids-tablet.css'
import '@/components/kids/kids-delight.css'
import '@/components/kids/kids-world.css'
import '@/components/kids/play-board.css'
import '@/components/kids/kids-home-dock.css'
import '@/components/kids/play-library.css'
import '@/components/kids/play-screens.css'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CompanionPet, CoinShop, DayStampBook, DecorArt, EvolveScene, PetCare, WeeklyBox } from '@/components/kids/PlayCompanions'
import { PlayAccessibilityProvider } from '@/components/kids/PlayAccessibility'
import { PlayBuddy, type PipPose } from '@/components/kids/PlayBuddy'
import { PlayExpedition } from '@/components/kids/PlayExpedition'
import { PlayGarden } from '@/components/kids/PlayGarden'
import { PlayGrowthTree } from '@/components/kids/PlayGrowthTree'
import { PlayHome } from '@/components/kids/PlayHome'
import { PlayLocalRecordingsProvider } from '@/components/kids/PlayLocalRecordings'
import { PlayMarket } from '@/components/kids/PlayMarket'
import { PlayMuseum } from '@/components/kids/PlayMuseum'
import { SeasonQuest } from '@/components/kids/PlaySeasonTrack'
import { DECORATIONS, TIER_NAMES } from '@/lib/play-content/decorations'
import { GALLERY_PRESETS, galleryChildId, galleryCompanions, galleryGrowth, galleryPreset, type GalleryPresetId } from '@/lib/play-content/gallery-presets'
import type { CompanionState } from '@/lib/play-content/companions'

const TABS = [
  { id: 'characters', label: '캐릭터' },
  { id: 'growth', label: '성장 나무' },
  { id: 'home', label: '집' },
  { id: 'garden', label: '정원' },
  { id: 'market', label: '시장' },
  { id: 'museum', label: '박물관' },
  { id: 'expedition', label: '탐험' },
  { id: 'season', label: '계절 이벤트' },
  { id: 'rewards', label: '상점·보상·돌봄' },
  { id: 'items', label: '아이템 전체' },
  { id: 'motion', label: '모션 목록' },
  { id: 'words', label: '낱말 그림' },
] as const
type TabId = typeof TABS[number]['id']

const FRAMES = [
  { id: 'portrait', label: '패드 세로 820×1180', width: 820, height: 1180 },
  { id: 'landscape', label: '패드 가로 1180×820', width: 1180, height: 820 },
  { id: 'free', label: '자유 너비', width: null, height: null },
] as const
type FrameId = typeof FRAMES[number]['id']

const BACKS = [
  { id: 'play', label: 'Play 배경', style: {} },
  { id: 'card', label: '밝은 카드', style: { background: '#FFF8EC' } },
  { id: 'dark', label: '어두운 바탕', style: { background: '#22252B' } },
] as const
type BackId = typeof BACKS[number]['id']

const PIP_POSES: readonly PipPose[] = ['point', 'cheer', 'think', 'listen', 'talk', 'sleep']
const WORD_SHEETS = Array.from({ length: 11 }, (_, i) => `/kids/media/letter-island/words-${String(i + 1).padStart(2, '0')}.webp`)
const MOTION_TARGETS = ['/kids/pip-pose-cheer.webp', '/kids/lumi-3.webp', '/kids/dragon-4.webp', '/kids/decor-crown.webp', '/kids/home-aquarium.webp', '/kids/tree-cherry-5.webp']
const STORE_PREFIX = 'gallery-preview-'

/** 지금 문서에 실린 CSS 의 @keyframes 이름(Play 접두사만) */
function readKeyframes(): string[] {
  const names = new Set<string>()
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList
    try { rules = sheet.cssRules } catch { continue }
    const walk = (list: CSSRuleList) => {
      for (const rule of Array.from(list)) {
        if (rule instanceof CSSKeyframesRule) { if (/^(play|kids|poc)-/.test(rule.name)) names.add(rule.name) }
        else if ('cssRules' in rule && (rule as CSSGroupingRule).cssRules) walk((rule as CSSGroupingRule).cssRules)
      }
    }
    walk(rules)
  }
  return [...names].sort()
}

function clearGalleryStorage(): number {
  let removed = 0
  try {
    for (const key of Object.keys(localStorage)) if (key.includes(STORE_PREFIX)) { localStorage.removeItem(key); removed++ }
  } catch { /* 저장소 없음 */ }
  return removed
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <section className="space-y-2"><h3 className="text-base font-semibold text-[#2b2b2b]">{title}</h3>{note && <p className="text-sm text-[#5b5b5b] break-keep">{note}</p>}{children}</section>
}

function CharactersTab({ states, childId }: { states: CompanionState[]; childId: string }) {
  const [evolving, setEvolving] = useState<CompanionState | null>(null)
  return <div className="space-y-6 p-4">
    <Section title="핍 (안내 친구)" note="실제 PlayBuddy 컴포넌트 — 포즈마다 그 자리의 대기 모션이 함께 돈다.">
      <div className="flex flex-wrap gap-4">{PIP_POSES.map(pose => <figure key={pose} className="flex flex-col items-center gap-1"><PlayBuddy size={120} pose={pose} /><figcaption className="text-xs">{pose}</figcaption></figure>)}</div>
    </Section>
    <Section title="동료 11명 — 성장 1~5단계 원화" note="위 줄은 원화 5장, 아래는 지금 예시 단계의 실제 CompanionPet(쓰다듬기·대기 모션 포함). 「진화 연출」은 실제 EvolveScene 이다.">
      <ul className="space-y-4">{states.map(state => <li key={state.companion.id} className="rounded-xl border border-black/10 bg-white/70 p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2"><strong>{state.companion.name}</strong><span className="text-xs text-[#5b5b5b]">지금 단계 {state.stage} · {state.companion.stageNames[Math.max(0, state.stage - 1)] ?? '아직 없음'}</span>
          <button type="button" className="ml-auto min-h-11 rounded-lg border border-black/20 px-3 text-sm focus-visible:outline focus-visible:outline-2" disabled={state.stage === 0} onClick={() => setEvolving(state)}>진화 연출</button></div>
        <div className="flex flex-wrap items-end gap-3">
          {[1, 2, 3, 4, 5].map(stage => <figure key={stage} className="flex flex-col items-center"><img src={`/kids/${state.companion.art}-${stage}.webp`} alt={`${state.companion.name} ${stage}단계`} width={96} height={96} className="h-24 w-24 object-contain" data-current={stage === state.stage || undefined} style={stage === state.stage ? { outline: `3px solid ${state.companion.color}`, borderRadius: 12 } : undefined} /><figcaption className="text-xs">{stage}</figcaption></figure>)}
          {state.stage > 0 && <div className="ml-4 w-48"><CompanionPet state={state} childId={childId} equipped={[]} /></div>}
        </div>
      </li>)}</ul>
    </Section>
    {evolving && <EvolveScene state={evolving} onDone={() => setEvolving(null)} />}
  </div>
}

function ItemsTab() {
  return <div className="space-y-4 p-4">
    <Section title={`꾸미기·집·정원 아이템 ${DECORATIONS.length}종`} note="실제 DecorArt 원화. 등급이 높을수록 화려하다. 장착·놓기 모션은 「상점·보상·돌봄」·「집」·「정원」 탭에서 실제로 확인한다.">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3">{DECORATIONS.map(item => <li key={item.id} className="flex flex-col items-center gap-1 rounded-xl border border-black/10 bg-white/70 p-2 text-center">
        <span className="flex h-24 w-24 items-center justify-center [&_img]:max-h-24 [&_img]:max-w-24"><DecorArt id={item.id} /></span>
        <strong className="text-sm break-keep">{item.name}</strong><span className="text-xs text-[#5b5b5b]">{TIER_NAMES[item.tier]} · {item.place}</span>
      </li>)}</ul>
    </Section>
  </div>
}

function MotionTab() {
  const [names, setNames] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [target, setTarget] = useState(MOTION_TARGETS[0])
  const [duration, setDuration] = useState(1.6)
  const [all, setAll] = useState(false)
  useEffect(() => { setNames(readKeyframes()) }, [])
  const shown = useMemo(() => names.filter(name => name.includes(query.trim())), [names, query])
  return <div className="space-y-3 p-4">
    <p className="text-sm text-[#5b5b5b] break-keep">지금 화면에 실린 Play CSS 의 모션(@keyframes) {names.length}개. 다른 탭을 한 번 열면 그 공간의 CSS 가 실려 목록이 늘어난다. 모션은 원래 요소가 아닌 아래 대상 그림에 걸어 보여 준다 — 실제 자리의 모습은 해당 탭에서 본다.</p>
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-sm">찾기<input className="min-h-11 rounded-lg border border-black/20 px-2" value={query} onChange={e => setQuery(e.target.value)} placeholder="예: hop, home, reward" /></label>
      <label className="flex items-center gap-2 text-sm">대상<select className="min-h-11 rounded-lg border border-black/20 px-2" value={target} onChange={e => setTarget(e.target.value)}>{MOTION_TARGETS.map(src => <option key={src} value={src}>{src.replace('/kids/', '')}</option>)}</select></label>
      <label className="flex items-center gap-2 text-sm">길이 {duration.toFixed(1)}초<input type="range" min={0.4} max={4} step={0.2} value={duration} onChange={e => setDuration(Number(e.target.value))} /></label>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} />모두 계속 재생</label>
      <button type="button" className="min-h-11 rounded-lg border border-black/20 px-3 text-sm focus-visible:outline focus-visible:outline-2" onClick={() => setNames(readKeyframes())}>목록 다시 읽기</button>
    </div>
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">{shown.map(name => <MotionCell key={name} name={name} target={target} duration={duration} running={all} />)}</ul>
  </div>
}

function MotionCell({ name, target, duration, running }: { name: string; target: string; duration: number; running: boolean }) {
  const [play, setPlay] = useState(0)
  const live = running || play > 0
  const style: CSSProperties = live ? { animation: `${name} ${duration}s ease-in-out ${running ? 'infinite' : '1'}` } : {}
  return <li className="flex flex-col items-center gap-1 rounded-xl border border-black/10 bg-white/70 p-2">
    <button type="button" className="flex h-28 w-28 items-center justify-center rounded-lg focus-visible:outline focus-visible:outline-2" aria-label={`${name} 재생`} onClick={() => setPlay(n => n + 1)}>
      <img key={play} src={target} alt="" width={88} height={88} className="h-[88px] w-[88px] object-contain" style={style} onAnimationEnd={() => { if (!running) setPlay(0) }} />
    </button>
    <code className="break-all text-center text-[11px]">{name}</code>
  </li>
}

function WordsTab() {
  return <div className="space-y-4 p-4">
    <Section title="글자 섬 낱말 그림 시트 11장" note="실제 Play 에서는 칸(200px)을 잘라 쓴다. 투명 부분은 바탕을 바꿔 확인한다.">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(360px,1fr))] gap-4">{WORD_SHEETS.map(src => <figure key={src} className="rounded-xl border border-black/10 p-2"><img src={src} alt={src.split('/').pop()} width={800} height={800} className="h-auto w-full" /><figcaption className="text-xs">{src.split('/').pop()}</figcaption></figure>)}</div>
    </Section>
  </div>
}

export function PlayGallery() {
  const [tab, setTab] = useState<TabId>('characters')
  const [presetId, setPresetId] = useState<GalleryPresetId>('month')
  const [frameId, setFrameId] = useState<FrameId>('portrait')
  const [backId, setBackId] = useState<BackId>('play')
  const [paused, setPaused] = useState(false)
  const [reset, setReset] = useState(0)
  const [notice, setNotice] = useState<string | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const preset = galleryPreset(presetId)
  const growth = useMemo(() => galleryGrowth(preset), [preset])
  const states = useMemo(() => galleryCompanions(preset), [preset])
  const companion = states.find(state => state.stage > 0) ?? null
  const childId = galleryChildId(presetId)
  const frame = FRAMES.find(f => f.id === frameId)!
  const back = BACKS.find(b => b.id === backId)!
  const now = useMemo(() => new Date(), [])

  const body = (() => {
    switch (tab) {
      case 'characters': return <CharactersTab states={states} childId={childId} />
      case 'growth': return <PlayGrowthTree growth={growth} childId={childId} levelOrder={preset.levelOrder} now={now} />
      case 'home': return <PlayHome growth={growth} childId={childId} companion={companion} />
      case 'garden': return <PlayGarden growth={growth} childId={childId} />
      case 'market': return <PlayMarket growth={growth} childId={childId} companionName={companion?.companion.name} />
      case 'museum': return <PlayMuseum growth={growth} childId={childId} knownWords={growth.knownWords ?? null} companion={companion} />
      case 'expedition': return <PlayExpedition growth={growth} childId={childId} companion={companion} />
      case 'season': return <SeasonQuest growth={growth} childId={childId} now={now} />
      case 'rewards': return <div className="space-y-6 p-4"><CoinShop growth={growth} childId={childId} /><WeeklyBox growth={growth} childId={childId} /><DayStampBook growth={growth} childId={childId} /><PetCare growth={growth} childId={childId} companionName={companion?.companion.name} /></div>
      case 'items': return <ItemsTab />
      case 'motion': return <MotionTab />
      case 'words': return <WordsTab />
    }
  })()

  return <div className="space-y-3">
    <div className="sticky top-0 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-black/10 bg-white p-3">
      <label className="flex items-center gap-2 text-sm">성장 예시<select className="min-h-11 rounded-lg border border-black/20 px-2" value={presetId} onChange={e => setPresetId(e.target.value as GalleryPresetId)}>{GALLERY_PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
      <label className="flex items-center gap-2 text-sm">화면<select className="min-h-11 rounded-lg border border-black/20 px-2" value={frameId} onChange={e => setFrameId(e.target.value as FrameId)}>{FRAMES.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
      <label className="flex items-center gap-2 text-sm">바탕<select className="min-h-11 rounded-lg border border-black/20 px-2" value={backId} onChange={e => setBackId(e.target.value as BackId)}>{BACKS.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}</select></label>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={paused} onChange={e => setPaused(e.target.checked)} />모션 멈춤</label>
      <button type="button" className="min-h-11 rounded-lg border border-black/20 px-3 text-sm focus-visible:outline focus-visible:outline-2" onClick={() => { const n = clearGalleryStorage(); setReset(r => r + 1); setNotice(`갤러리 기기 저장 ${n}개를 비웠어요`) }}>기기 저장 비우기</button>
      {notice && <span role="status" className="text-sm text-[#5b5b5b]">{notice}</span>}
      <p className="w-full text-xs text-[#5b5b5b] break-keep">예시 값: 기능별 놀이 {preset.plays}번 · 기억 낱말 {preset.words}개 · 논 날 {preset.days}일 · 레벨 {preset.levelOrder}. 실제 학습 기록이 아니며 서버에 쓰지 않는다. 운영체제의 「동작 줄이기」를 켜면 실제 줄인 모션이 보인다.</p>
    </div>
    <div role="tablist" aria-label="갤러리 구역" className="flex flex-wrap gap-2">{TABS.map(t => <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} className={`min-h-11 rounded-full border px-4 text-sm focus-visible:outline focus-visible:outline-2 ${tab === t.id ? 'border-[#2b2b2b] bg-[#2b2b2b] text-white' : 'border-black/20 bg-white'}`} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
    <div className="overflow-auto rounded-2xl border border-black/20" style={frame.width ? { width: frame.width, height: frame.height ?? undefined, maxWidth: '100%' } : undefined}>
      <div ref={stage} className="kids-root play-gallery-stage min-h-full" data-paused={paused || undefined} style={back.style}>
        {paused && <style>{'.play-gallery-stage[data-paused] *, .play-gallery-stage[data-paused] *::before, .play-gallery-stage[data-paused] *::after { animation-play-state: paused !important; }'}</style>}
        <PlayAccessibilityProvider>
          <PlayLocalRecordingsProvider childId={childId}>
            <div key={`${tab}:${presetId}:${reset}`}>{body}</div>
          </PlayLocalRecordingsProvider>
        </PlayAccessibilityProvider>
      </div>
    </div>
  </div>
}
