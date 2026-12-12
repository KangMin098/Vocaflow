// apps/web/src/components/kids/PlayGuardianNotifications.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { Bell, RefreshCw } from 'lucide-react'
import type { GuardianNotification, GuardianNotificationFeed } from '@/app/kids/_data/guardian-notifications'
import { track } from '@/lib/analytics/client'
import './play-guardian-notifications.css'

export interface PlayGuardianNotificationsProps {
  feed?: GuardianNotificationFeed
  onReload?: () => Promise<void>
  refreshing?: boolean
}
function stamp(value: string) {
  const ms = Date.parse(value)
  if (!Number.isFinite(ms)) return '시각 확인 불가'
  return new Date(ms + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ').replaceAll('-', '.')
}
function Entry({ entry }: { entry: GuardianNotification }) {
  return <li><strong>{entry.kind === 'course_started' ? '코스를 시작했어요' : entry.kind === 'course_completed' ? '코스를 마쳤어요' : '지난주 리포트가 준비됐어요'}</strong>
    {entry.kind === 'weekly_report' ? <><p>{entry.from} ~ {entry.to}</p><p>완료한 코스 {entry.completedCourses}개 · 끝까지 본 책 {entry.finishedBooks}권 · 첫 응답에서 스스로 고른 정답 낱말 {entry.independentCorrectWordCount}개</p></> : <p>{entry.courseTitle}</p>}
    <time dateTime={entry.at}>{stamp(entry.at)} · 한국 시간</time></li>
}
/** Readonly receipt inbox, shown only behind the existing guardian gate. */
export function PlayGuardianNotifications({ feed, onReload, refreshing = false }: PlayGuardianNotificationsProps) {
  const [previous, setPrevious] = useState(feed?.available ? feed : null)
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false)
  const sending = useRef(false), mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => { if (feed?.available) { setPrevious(feed); setFailed(false) } }, [feed])
  const current = feed?.available ? feed : previous
  const stale = failed || !feed?.available
  async function reload() {
    if (!onReload || sending.current || refreshing) return
    sending.current = true; setBusy(true); setFailed(false)
    track({ name: 'kids_action', props: { action: 'guardian_notifications', activity: 'none' } })
    try { await onReload() } catch { if (mounted.current) setFailed(true) }
    finally { sending.current = false; if (mounted.current) setBusy(false) }
  }
  return <details className="play-guardian-notifications" onToggle={event => { if (event.currentTarget.open) track({ name: 'kids_action', props: { action: 'guardian_notifications', activity: 'none' } }) }}>
    <summary><Bell aria-hidden /><span>학습 알림함{current && <small>{current.entries.length}개</small>}</span><span className="play-notifications-disclosure" aria-hidden><span className="play-notifications-expand">펼치기</span><span className="play-notifications-collapse">접기</span></span></summary>
    <div className="play-notifications-body" aria-busy={busy || refreshing}>
      <p>보호자 화면에서 기록을 불러오면 갱신되는 앱 안 알림이에요.</p>
      {stale && <p role="status">{current ? '최신 알림을 확인하지 못했어요. 아래는 이전에 불러온 기록이에요.' : '알림 기록을 불러오지 못했어요. 다시 불러와 주세요.'}</p>}
      {current && <><p className="play-notifications-asof">{current.generatedAt ? `${stamp(current.generatedAt)} 기준 · 한국 시간` : '기준 시각 확인 불가'}</p>
        {current.entries.length ? <ol>{current.entries.map(entry => <Entry key={entry.id} entry={entry} />)}</ol> : <p>아직 표시할 학습 알림이 없어요.</p>}
        {current.truncated && <p>최근 {current.entries.length}개 알림을 표시해요.</p>}</>}
      {onReload && <button type="button" disabled={busy || refreshing} onClick={() => void reload()}><RefreshCw aria-hidden />{busy ? '알림 불러오는 중' : '알림 다시 불러오기'}</button>}
      <p className="play-notifications-note">시작·완료는 활동 기록이에요. 첫 응답 정답도 숙달 판정으로 합산하지 않아요.</p>
    </div>
  </details>
}
