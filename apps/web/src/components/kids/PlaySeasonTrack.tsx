// apps/web/src/components/kids/PlaySeasonTrack.tsx
'use client'
// 계절·명절 이벤트(성장 허브 「이벤트」 탭): 시즌 안에서 주마다 새 보상 길(5단 + 보너스 단)이 열리고,
// 지난 주에 닿았지만 못 받은 단은 시즌 안에서 언제든 받는다(소멸·벌칙 없음 · 뽑기·구매·유료 가속 없음).
// 단은 그 주 실제 놀이 횟수로만 열린다(lib/play-content/seasons.ts). 시즌 영어 미션(듣고 그림 고르기)은 연습이라 성장·금화에 넣지 않는다.
// 시각은 now 로 주입한다(없으면 처음 그릴 때 한 번 읽는다).
import { Check, Headphones, Lock, RotateCcw, Stamp, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { DECORATIONS, type DecorationId } from '@/lib/play-content/decorations'
import type { PlayGrowth } from '@/lib/play-content/growth'
import {
  activeEvents, cleanWeekLog, eventDaysLeft, nextWeekLog, practiceChoices, rewardLabel, SEASON_WORDS, seasonView, STAMP_NAME, tierPhases,
  type SeasonEvent, type SeasonWeekView, type TrackReward, type WeekLog,
} from '@/lib/play-content/seasons'
import { sfx } from '@/lib/play-content/sfx'
import { PLAY_WORDS } from '@/lib/play-content/words'
import type { KidsWord } from './contracts'
import { KidsFigure } from './KidsFigure'
import { CoinMark, DecorArt, useGranted, useTrackClaims } from './PlayCompanions'
import { useKidsAudio } from './useKidsAudio'
import './play-season-track.css'

const DECOR_NAME = Object.fromEntries(DECORATIONS.map(item => [item.id, item.name])) as Record<DecorationId, string>
const decorName = (id: DecorationId) => DECOR_NAME[id] ?? id

/** 이 기기에 남기는 주별 실제 기록(지난 주 미수령 단을 시즌 안에서 지키는 데만 쓴다) */
function useWeekLog(childId: string | undefined, growth: PlayGrowth, now: Date): WeekLog {
  const [raw, setRaw] = useState('{}')
  useEffect(() => {
    if (!childId) return
    const key = `everyen-play-event-weeks:${childId}`
    let saved: WeekLog = {}
    try { saved = cleanWeekLog(JSON.parse(localStorage.getItem(key) ?? '{}')) } catch { /* 깨진 값 */ }
    const next = nextWeekLog(saved, growth, now)
    const text = JSON.stringify(next)
    if (next !== saved) { try { localStorage.setItem(key, text) } catch { /* 저장소 없음 */ } }
    setRaw(text)
  }, [childId, growth, now])
  return useMemo(() => { try { return cleanWeekLog(JSON.parse(raw)) } catch { return {} } }, [raw])
}

function RewardArt({ event, reward }: { event: SeasonEvent; reward: TrackReward }) {
  if (reward.kind === 'coins') return <CoinMark size={30} />
  if (reward.kind === 'decor') return <DecorArt id={reward.id} />
  return <span className="play-st-stamp" data-event={event.id} data-big={reward.big || undefined}><Stamp size={reward.big ? 26 : 20} aria-hidden="true" /></span>
}

/** 계절·명절 이벤트: 주간 보상 길 + 시즌 영어 미션 */
export function SeasonQuest({ growth, childId, now }: { growth: PlayGrowth; childId?: string; now?: Date }) {
  const [owned] = useGranted(childId, 'events')
  const [track, claimTier] = useTrackClaims(childId)
  const [today] = useState(() => now ?? new Date())
  const log = useWeekLog(childId, growth, today)
  const [picked, setPicked] = useState<Partial<Record<string, number>>>({})
  const [justGot, setJustGot] = useState<string | null>(null)
  const events = activeEvents(growth, owned, today)
  if (!childId || events.length === 0) return null
  const take = (key: string, reward: TrackReward) => {
    claimTier(key, reward.kind === 'decor' ? reward.id : null)
    setJustGot(key)
    sfx(reward.kind === 'stamp' ? 'stamp' : 'gift')
  }
  return <section className="play-season play-st" aria-labelledby="play-season-title">
    <h3 id="play-season-title" className="break-keep">이벤트 모험</h3>
    <ul className="play-st-events">
      {events.map(({ event }) => {
        const view = seasonView(event, growth, track, owned, log, today)
        if (!view) return null
        const { calendar, weeks, stamps } = view
        const selected = weeks.find(week => week.week === (picked[event.id] ?? calendar.week)) ?? weeks[calendar.week - 1]
        const pastWaiting = weeks.filter(week => !week.current && week.open && week.waiting > 0)
        const left = eventDaysLeft(event, today)
        const pick = (week: number) => setPicked(current => ({ ...current, [event.id]: week }))
        return <li key={event.id} className="play-st-event" data-event={event.id}>
          <div className="play-st-head">
            <span className="play-st-head-art" aria-hidden="true"><DecorArt id={event.item} /></span>
            <div className="play-st-head-text">
              <b className="break-keep">{event.name}</b>
              <small className="break-keep">{calendar.week}주째 · 모두 {calendar.weeks}주 · 주마다 새 보상이 열려요</small>
              <span className="play-st-badges">
                {left > 0 && <span className="play-st-badge break-keep" data-tone="time">{left === 1 ? '오늘이 마지막 날이에요' : `${left}일 남았어요`}</span>}
                <span className="play-st-badge break-keep" data-tone="stamp"><Stamp size={14} aria-hidden="true" /> 모은 {STAMP_NAME[event.id]} 도장 {stamps}개</span>
              </span>
            </div>
          </div>
          {pastWaiting.length > 0 && selected.week !== pastWaiting[0].week && <button type="button" className="play-st-waiting break-keep" onClick={() => pick(pastWaiting[0].week)}>
            지난 주에 받을 보상이 {pastWaiting.reduce((sum, week) => sum + week.waiting, 0)}개 기다려요 · {pastWaiting[0].week}주 보기
          </button>}
          <div className="play-st-weeks" role="group" aria-label={`${event.name} 주 고르기`}>
            {weeks.map(week => <button key={week.week} type="button" aria-pressed={week.week === selected.week} data-current={week.current || undefined} data-waiting={week.waiting > 0 || undefined} onClick={() => pick(week.week)}
              aria-label={`${week.current ? '이번 주' : `${week.week}주`}${!week.open ? ', 다음 주에 열려요' : week.waiting > 0 ? `, 받을 보상 ${week.waiting}개` : ''}`}>
              <b>{week.current ? '이번 주' : `${week.week}주`}</b>
              <small aria-hidden="true">{!week.open ? '다음 주' : week.waiting > 0 ? `받기 ${week.waiting}` : weekDone(week) ? '다 받음' : `${week.week}주`}</small>
            </button>)}
          </div>
          <WeekPanel event={event} week={selected} justGot={justGot} onTake={take} />
          <SeasonWords event={event} />
        </li>
      })}
    </ul>
    {justGot && <p className="play-st-note break-keep" role="status">보상을 받았어요! 받은 것은 사라지지 않아요</p>}
  </section>
}

function weekDone(week: SeasonWeekView): boolean {
  return week.tiers.every(tier => tier.claimed) && week.bonus.claimed
}

function WeekPanel({ event, week, justGot, onTake }: { event: SeasonEvent; week: SeasonWeekView; justGot: string | null; onTake: (key: string, reward: TrackReward) => void }) {
  const last = week.tiers[week.tiers.length - 1]
  const plays = week.plays ?? 0
  const phases = tierPhases(week.tiers)
  const past = week.open && !week.current
  const title = week.current ? '이번 주 보상 길' : week.open ? `${week.week}주 보상 길` : `${week.week}주 보상 길 미리 보기`
  const status = !week.open ? '다음 주 월요일에 열려요. 그 주에 논 만큼 단이 열려요'
    : week.plays === null ? '이 주의 놀이 기록이 이 기기에 없어요'
      : week.current ? `이번 주 ${plays}번 놀았어요 · ${Math.max(0, last.at - plays)}번 더 놀면 끝 단까지` : `그 주에 ${plays}번 놀았어요 · 닿은 단은 지금 받을 수 있어요`
  const missionsLeft = week.missions.filter(mission => !mission.complete).length
  return <div className="play-st-week" data-open={week.open || undefined}>
    <p className="play-st-week-title break-keep"><b>{title}</b><span>{status}</span></p>
    {week.open && <div className="play-st-bar" role="progressbar" aria-valuemin={0} aria-valuemax={last.at} aria-valuenow={Math.min(plays, last.at)} aria-label={`${title} ${Math.min(plays, last.at)}/${last.at}번`}>
      <i style={{ width: `${Math.min(1, plays / last.at) * 100}%` }} />
    </div>}
    <ol className="play-st-tiers">
      {week.tiers.map((tier, index) => {
        const phase = week.open ? phases[index] : 'locked'
        const label = rewardLabel(event, tier.reward, decorName)
        const ready = week.open && tier.reached && !tier.claimed
        return <li key={tier.tier} data-phase={phase} data-kind={tier.reward.kind}>
          <span className="play-st-node" aria-hidden="true"><RewardArt event={event} reward={tier.reward} /></span>
          <b className="play-st-name break-keep">{label}</b>
          <small className="play-st-at break-keep">{tier.at}번 놀기</small>
          {tier.claimed
            ? <span className="play-st-got" data-pop={justGot === tier.key || undefined}><Check size={16} aria-hidden="true" /> 받음</span>
            : ready
              ? <button type="button" className="play-st-take" onClick={() => onTake(tier.key, tier.reward)} aria-label={`${week.current ? '이번 주' : `${week.week}주`} ${tier.tier}단 ${label} 받기`}>받기</button>
              : <span className="play-st-wait break-keep" data-next={phase === 'next' && week.current ? true : undefined}>
                {phase === 'next' && week.current ? `${tier.at - plays}번 더` : past ? '지나간 단' : <><Lock size={14} aria-hidden="true" /><span className="play-st-sr">잠김</span></>}
              </span>}
        </li>
      })}
    </ol>
    <div className="play-st-bonus" data-ready={(week.open && week.bonus.reached && !week.bonus.claimed) || undefined} data-claimed={week.bonus.claimed || undefined}>
      <span className="play-st-node" aria-hidden="true"><RewardArt event={event} reward={week.bonus.reward} /></span>
      <span className="play-st-bonus-text break-keep">
        <b>보너스 단 · {rewardLabel(event, week.bonus.reward, decorName)}</b>
        <small>{!week.open ? '그 주 미션 셋을 다 하면 열려요' : week.bonus.reached ? '미션 셋을 다 했어요' : week.current ? `미션 셋을 다 하면 열려요 · ${missionsLeft}개 남음` : '그 주 미션 셋을 다 하지 못했어요'}</small>
      </span>
      {week.bonus.claimed
        ? <span className="play-st-got" data-pop={justGot === week.bonus.key || undefined}><Check size={16} aria-hidden="true" /> 받음</span>
        : week.open && week.bonus.reached
          ? <button type="button" className="play-st-take" onClick={() => onTake(week.bonus.key, week.bonus.reward)} aria-label={`${week.current ? '이번 주' : `${week.week}주`} 보너스 단 ${rewardLabel(event, week.bonus.reward, decorName)} 받기`}>받기</button>
          : <span className="play-st-wait"><Lock size={14} aria-hidden="true" /><span className="play-st-sr">잠김</span></span>}
    </div>
    {week.current && <ul className="play-st-missions" aria-label={`${event.name} 이번 주 미션`}>
      {week.missions.map(mission => <li key={mission.id} data-done={mission.complete || undefined}>
        <span className="play-st-check" aria-hidden="true">{mission.complete && <Check size={16} />}</span>
        <span className="break-keep">{mission.label}</span>
        <small className="break-keep">{mission.complete ? '완료' : `${mission.done}/${mission.goal}`}</small>
      </li>)}
    </ul>}
  </div>
}

/** 시즌 영어 미션: 시즌 낱말 3개를 하나씩 듣고 그림을 고른다(연습 — 기록·금화에 넣지 않는다) */
function SeasonWords({ event }: { event: SeasonEvent }) {
  const words = useMemo(() => SEASON_WORDS[event.id].map(word => PLAY_WORDS[word]).filter((word): word is KidsWord => Boolean(word?.picture)), [event.id])
  const audio = useKidsAudio()
  const [step, setStep] = useState<number | null>(null)
  const [miss, setMiss] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  if (words.length < 3) return null
  const target = step !== null && step < words.length ? words[step] : null
  const titleId = `play-st-words-${event.id}`
  const start = () => { setStep(0); setMiss(null); void audio.play(words[0].audio) }
  const pick = (word: KidsWord) => {
    if (!target || step === null) return
    if (word.word !== target.word) { setMiss(word.word); sfx('retry'); return }
    sfx('correct')
    setMiss(null)
    const next = step + 1
    setStep(next)
    if (next < words.length) {
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => { void audio.play(words[next].audio) }, 650)
    }
  }
  return <section className="play-st-words" aria-labelledby={titleId}>
    <p className="play-st-words-head break-keep" id={titleId}><Headphones size={20} aria-hidden="true" /><b>시즌 영어 미션</b><small>낱말 3개를 듣고 그림을 골라요 · 연습이라 기록에 넣지 않아요</small></p>
    {step === null && <button type="button" className="play-st-primary break-keep" onClick={start}><Volume2 size={20} aria-hidden="true" /> 듣고 시작하기</button>}
    {target && step !== null && <>
      <p className="play-st-words-step break-keep" role="status">{step + 1} / {words.length} · {miss ? '다시 들어 볼까요? 다른 그림이에요' : '소리를 듣고 맞는 그림을 골라요'}</p>
      <div className="play-st-words-tools">
        <button type="button" className="play-st-replay break-keep" onClick={() => { void audio.play(target.audio) }}><Volume2 size={20} aria-hidden="true" /> 다시 듣기</button>
        {audio.failed && <span className="play-st-words-fail break-keep">소리가 나지 않았어요. 다시 듣기를 눌러 주세요</span>}
      </div>
      <div className="play-st-choices" role="group" aria-label="그림 고르기">
        {practiceChoices(words, step).map(word => <button key={word.word} type="button" data-miss={miss === word.word || undefined} onClick={() => pick(word)} aria-label={word.ko}>
          <KidsFigure word={word} size={92} />
        </button>)}
      </div>
    </>}
    {step !== null && step >= words.length && <div className="play-st-words-done" role="status">
      <p className="break-keep"><Check size={18} aria-hidden="true" /> 다 들었어요! 오늘 만난 시즌 낱말</p>
      <ul>{words.map(word => <li key={word.word}><KidsFigure word={word} size={56} /><b lang="en">{word.word}</b><small className="break-keep">{word.ko}</small></li>)}</ul>
      <button type="button" className="play-st-replay break-keep" onClick={start}><RotateCcw size={18} aria-hidden="true" /> 한 번 더</button>
    </div>}
  </section>
}
