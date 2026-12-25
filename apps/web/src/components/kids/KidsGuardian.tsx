// apps/web/src/components/kids/KidsGuardian.tsx
'use client'
import { GuardianGuideToday, type GuardianGuideActions } from './guide/GuardianGuideToday'
import { loadGuardianGuideLines, sendGuideReply } from '@/app/kids/_data/guide-actions'
import { loadGuardianScope, exportPlayCarryOver, saveChildGrade, type GuardianScopeReport } from '@/app/kids/_data/scope-actions'
import { PlayGuardianScope } from './PlayGuardianScope'
import { useEffect, useRef, useState } from 'react'
import { BookOpen, Check, Clock3, Ear, RefreshCw, Settings2 } from 'lucide-react'
import { PlayGuardianNotifications } from './PlayGuardianNotifications'
import { PlayGuardianMission } from './PlayMission'
import { PlayGuardianExport } from './PlayGuardianExport'
import { PlayGuardianDecodeCheck } from './PlayGuardianDecodeCheck'
import type { KidsRewardsState } from '@/app/kids/_data/rewards'
import { SKILLS, type Skill } from '@/lib/play-content/growth'
import { stageLabelKo } from '@/lib/play-content/stages'

export type KidsB5Interaction = 'room_open' | 'room_buy' | 'room_equip' | 'guardian_report' | 'guardian_limit'
export interface KidsGuardianProps {
  profileId: string
  profileName: string
  state: KidsRewardsState | null
  onSetLimit: (minutes: 15 | 30 | 45) => Promise<KidsRewardsState>
  onReload?: () => Promise<KidsRewardsState>
  onChange?: (state: KidsRewardsState) => void
  onInteraction?: (action: KidsB5Interaction) => void
  /** 지난 7일 기능별 「스스로」 증가(나무와 같은 기준). 없으면 줄을 그리지 않는다. */
  selfWeek?: Record<Skill, number> | null
}

function duration(seconds: number) {
  const value = Math.max(0, Math.floor(seconds))
  return value < 60 ? `${value}초` : `${Math.floor(value / 60)}분 ${value % 60}초`
}
const SKILL_NAME: Record<Skill, string> = { listen: '듣기', speak: '말하기', read: '읽기', write: '쓰기' }
/** 지난 7일 「스스로」 변화 — 숫자가 늘어난 기능만, 없으면 「아직」으로 정직하게. */
export function SelfWeekLine({ selfWeek }: { selfWeek?: Record<Skill, number> | null }) {
  if (!selfWeek) return null
  const grew = SKILLS.filter(skill => (selfWeek[skill] ?? 0) > 0)
  return <p className="kids-guardian-selfweek break-keep" data-testid="guardian-self-week"><b>지난 7일 스스로 해낸 수</b> {grew.length ? grew.map(skill => `${SKILL_NAME[skill]} +${selfWeek[skill]}`).join(' · ') : '아직 늘어난 기능이 없어요'}</p>
}
function date(value: string) { return value.replace(/-/g, '.') }
function WordList({ words, empty }: { words: string[]; empty: string }) {
  return words.length ? <ul className="kids-guardian-words">{words.map(word => <li key={word} lang="en">{word}</li>)}</ul> : <p className="kids-guardian-empty">{empty}</p>
}

/** Embedded after the guardian gate. Server receipts supply every report value. */
const guideActionCache = new Map<string, GuardianGuideActions>()
const scopeLoaders = new Map<string, () => Promise<GuardianScopeReport>>()
function scopeLoader(childId: string) { let found = scopeLoaders.get(childId); if (!found) { found = () => loadGuardianScope(childId); scopeLoaders.set(childId, found) } return found }
/** 보호자 이끎 한 줄의 서버 액션 묶음 — 자녀마다 한 벌(렌더마다 새로 만들면 다시 불러오기가 돈다) */
function guardianGuideActions(childId: string): GuardianGuideActions {
  let found = guideActionCache.get(childId)
  if (!found) { found = { lines: () => loadGuardianGuideLines(childId), reply: (bookId, readAt, choice) => sendGuideReply(childId, bookId, readAt, choice) }; guideActionCache.set(childId, found) }
  return found
}

/** 보호자가 고른 예산(라디오 선택값). 구간 기본으로 도는 중이면 null — 고르기 전까지 아무 칸도 고르지 않은 상태(§3.2). */
const chosenLimit = (state: KidsRewardsState | null | undefined): 15 | 30 | 45 | null => state?.available ? state.timeBudget.budgetSource === 'stage' ? null : state.timeBudget.limitMinutes : null

export function KidsGuardian(props: KidsGuardianProps) { return <GuardianPanel key={props.profileId} {...props} /> }
function GuardianPanel({ profileId, profileName, state, onSetLimit, onReload, onChange, onInteraction, selfWeek }: KidsGuardianProps) {
  const [snapshot, setSnapshot] = useState(state)
  const [period, setPeriod] = useState<'today' | 'lastWeek'>('today')
  const [limit, setLimit] = useState<15 | 30 | 45 | null>(chosenLimit(state))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [saved, setSaved] = useState(false)
  const sending = useRef(false)
  const dirtyLimit = useRef(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => { setSnapshot(state); if (!dirtyLimit.current) setLimit(chosenLimit(state)) }, [state])
  async function update(kind: 'limit' | 'reload'): Promise<KidsRewardsState | null> {
    if (sending.current || (kind === 'reload' && !onReload) || (kind === 'limit' && limit === null)) return null
    sending.current = true; setBusy(true); setError(false); setSaved(false)
    try {
      const next = kind === 'reload' ? await onReload!() : await onSetLimit(limit!)
      if (!mounted.current) return null
      if (!next.available) throw new Error('Unavailable receipt')
      if (kind === 'limit') dirtyLimit.current = false
      setSnapshot(next); if (!dirtyLimit.current) setLimit(chosenLimit(next)); onChange?.(next)
      if (kind === 'limit') { setSaved(true); onInteraction?.('guardian_limit') }
      return next
    } catch { if (mounted.current && (kind === 'limit' || !snapshot?.available)) setError(true); return null }
    finally { sending.current = false; if (mounted.current) setBusy(false) }
  }
  if (!snapshot) return <section className="kids-guardian" aria-label="아이 학습 기록" aria-busy="true"><p role="status">아이 기록을 불러오고 있어요.</p><PlayGuardianExport childId={profileId} /></section>
  if (!snapshot.available) return <section className="kids-guardian" aria-label="아이 학습 기록"><p role="status">아이 기록을 불러오지 못했어요.</p>{onReload && <button className="kids-guardian-action" disabled={busy} onClick={() => void update('reload')}><RefreshCw aria-hidden="true" />기록 다시 불러오기</button>}{error && <p role="alert">연결을 확인하고 다시 시도해 주세요.</p>}<PlayGuardianExport childId={profileId} /></section>
  const report = snapshot.report
  const selected = report[period]
  return <section className="kids-guardian" aria-label={`${profileName}의 학습 기록`} aria-busy={busy}>
    <header className="kids-guardian-heading"><span className="kids-guardian-symbol"><Ear aria-hidden="true" /></span><div><h3>{profileName}의 소리 발자국</h3><p>스스로 고른 낱말과 함께 만난 낱말</p></div></header>
    <PlayGuardianMission mission={snapshot.mission} />
    <GuardianGuideToday childId={profileId} actions={guardianGuideActions(profileId)} />
    <PlayGuardianDecodeCheck childId={profileId} />
    <PlayGuardianScope load={scopeLoader(profileId)} exportCarry={() => exportPlayCarryOver(profileId)} saveGrade={grade => saveChildGrade(profileId, grade)} />
    <SelfWeekLine selfWeek={selfWeek} />
    <PlayGuardianNotifications feed={snapshot.notifications} refreshing={busy} onReload={onReload ? async () => {
      const next = await update('reload')
      if (!next?.notifications?.available) throw new Error('Unavailable notification receipt')
    } : undefined} />
    <div className="kids-guardian-period" role="group" aria-label="리포트 기간">
      {(['today', 'lastWeek'] as const).map(value => <button key={value} type="button" aria-pressed={period === value} onClick={() => { setPeriod(value); onInteraction?.('guardian_report') }}>{value === 'today' ? '오늘' : '지난주 월–일'}</button>)}
    </div>
    <p className="kids-guardian-dates">{period === 'today' ? date(selected.from) : `${date(selected.from)} – ${date(selected.to)}`} · 한국 시간</p>
    <section className="kids-guardian-evidence" aria-labelledby="kids-independent-heading">
      <h4 id="kids-independent-heading"><Check aria-hidden="true" />첫 퀴즈에서 스스로 고른 낱말</h4>
      <WordList words={selected.independentCorrectWords} empty="아직 독립 퀴즈의 정답 기록이 없어요." />
      <p>도움 전 첫 응답 기록이에요. 숙달 판정으로 합산하지 않아요.</p>
    </section>
    <details className="kids-guardian-exposure"><summary>활동에서 만난 낱말 <span>{selected.exposedWords.length}개</span></summary><WordList words={selected.exposedWords} empty="이 기간에 기록된 낱말 노출이 없어요." /><p>듣기·따라 말하기·책에서 만난 기록은 독립 정답과 구분해요.</p></details>
    <dl className="kids-guardian-records">
      <div><dt><Clock3 aria-hidden="true" />기록된 활동 시간</dt><dd>{duration(selected.activeSeconds)}</dd></div>
      <div><dt>완료한 코스</dt><dd>{selected.completedCourses}개</dd></div>
      <div><dt><BookOpen aria-hidden="true" />끝까지 본 책</dt><dd>{selected.finishedBooks}권</dd></div>
      <div><dt>통과한 유닛 퀴즈</dt><dd>{selected.unitPasses}개</dd></div>
    </dl>
    <p className="kids-guardian-note">화면이 보이고 최근 조작한 구간을 최대 30초씩 기록한 이용 시간 추정치예요. 보호자 화면·백그라운드·오래 멈춘 구간은 제외하며, 이전 이용 시간은 채우지 않아요.</p>
    <details className="kids-guardian-upcoming"><summary>지금과 다음에 만날 낱말</summary><h4>지금 만나는 낱말</h4><WordList words={report.currentWords} empty="현재 준비된 낱말이 없어요." /><h4>다음에 만날 낱말</h4><WordList words={report.nextWords} empty="다음 낱말은 아직 없어요." /></details>
    <form className="kids-guardian-settings" onSubmit={event => { event.preventDefault(); void update('limit') }}>
      <h4><Settings2 aria-hidden="true" />하루 사용 시간</h4><p className="break-keep">{snapshot.timeBudget.dayOrder === 'book-first' ? '책을 먼저 읽고 남은 시간만큼 코스를 해요. 남은 코스는 다음 날 이어서 해요.' : '시간이 되어도 하던 활동과 오늘 코스는 마칠 수 있어요. 시간이 모자라는 날은 코스 마지막 활동을 다음 날로 넘기고 책을 읽어요.'}</p>
      {snapshot.timeBudget.budgetSource === 'stage' && snapshot.timeBudget.stage && <p className="break-keep" data-testid="guardian-stage-budget">지금은 {stageLabelKo(snapshot.timeBudget.stage)} 구간의 권장 시간 하루 {snapshot.timeBudget.planMinutes}분으로 해요. 시간을 고르면 고른 값을 써요.</p>}
      <fieldset disabled={busy}><legend className="kids-sr">하루 사용 시간 선택</legend>{([15, 30, 45] as const).map(minutes => <label key={minutes}><input type="radio" name="kids-daily-limit" checked={limit === minutes} value={minutes} onChange={() => { dirtyLimit.current = true; setLimit(minutes); setSaved(false) }} /><span>{minutes}분</span></label>)}</fieldset>
      <button className="kids-guardian-action" type="submit" disabled={busy || limit === null || limit === chosenLimit(snapshot)}>{busy ? '저장 중…' : '사용 시간 저장'}</button>
      {saved && <p role="status">하루 {snapshot.timeBudget.limitMinutes}분으로 저장했어요.</p>}
      {error && <p role="alert">저장하지 못했어요. 선택한 시간으로 다시 시도해 주세요.</p>}
    </form>
    <p className="kids-guardian-note">아이의 말하기 녹음은 서버에 저장하지 않아요.</p>
    <PlayGuardianExport childId={profileId} />
  </section>
}
