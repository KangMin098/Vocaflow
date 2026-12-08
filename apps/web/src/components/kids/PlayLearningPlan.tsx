// apps/web/src/components/kids/PlayLearningPlan.tsx
'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { parsePlayLearningSchedule, type PlayLearningSchedule, type PlayLearningScheduleState } from '@/app/kids/_data/learning-schedule'
import { track } from '@/lib/analytics/client'

const weekdays = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일']
const timeText = (minute: number | null) => minute === null ? '' : `${Math.floor(minute / 60).toString().padStart(2, '0')}:${(minute % 60).toString().padStart(2, '0')}`
const timeMinute = (text: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(text) ? Number(text.slice(0, 2)) * 60 + Number(text.slice(3)) : null

export function PlayLearningPlan({ state, onSave }: { state?: PlayLearningScheduleState; onSave?: (input: PlayLearningSchedule) => Promise<PlayLearningScheduleState> }) {
  const [days, setDays] = useState<number[]>(state?.schedule?.days ?? [])
  const [start, setStart] = useState(timeText(state?.schedule?.startMinute ?? null))
  const [end, setEnd] = useState(timeText(state?.schedule?.endMinute ?? null))
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('')
  const sending = useRef(false), mounted = useRef(true)
  const initialized = useRef(Boolean(state?.available && state.schedule))
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    if (initialized.current || !state?.available || !state.schedule) return
    initialized.current = true
    setDays(state.schedule.days); setStart(timeText(state.schedule.startMinute)); setEnd(timeText(state.schedule.endMinute))
  }, [state])
  const available = state?.available === true && !!state.schedule && !!onSave
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!available || !onSave || sending.current) return
    setError(''); setMessage('')
    if (!days.length) { setError('학습할 요일을 하나 이상 골라 주세요.'); return }
    const startMinute = timeMinute(start), endMinute = timeMinute(end)
    if ((start || end) && (startMinute === null || endMinute === null || startMinute >= endMinute)) { setError('시작 시간과 마치는 시간을 모두 입력하고, 마치는 시간을 더 늦게 골라 주세요.'); return }
    sending.current = true; setBusy(true)
    try {
      const saved = await onSave(parsePlayLearningSchedule({ days, startMinute, endMinute }))
      if (!mounted.current) return
      if (!saved.available || !saved.schedule) throw new Error('Schedule unavailable')
      setDays(saved.schedule.days); setStart(timeText(saved.schedule.startMinute)); setEnd(timeText(saved.schedule.endMinute))
      setMessage('학습 계획을 저장했어요.')
      track({ name: 'kids_action', props: { action: 'guardian_schedule', activity: 'none' } })
    } catch { if (mounted.current) setError('학습 계획을 저장하지 못했어요. 입력은 그대로 두었으니 다시 시도해 주세요.') }
    finally { sending.current = false; if (mounted.current) setBusy(false) }
  }
  return <section className="play-learning-plan" aria-label="학습 요일과 시간대">
    <h3>함께 정하는 학습 시간</h3><p>요일과 시간대는 가족의 계획입니다. 다른 날에도 하루 한 코스를 할 수 있고, 쉰 날의 분량은 쌓이지 않습니다. 알림 발송은 포함하지 않습니다.</p>
    {!available && <p role="status">학습 계획 저장을 아직 사용할 수 없습니다. 현재 코스와 이어하기는 그대로 이용할 수 있습니다.</p>}
    <form onSubmit={event => void save(event)} noValidate>
      <fieldset disabled={!available || busy}><legend>학습할 요일 · 한국 시간</legend><div className="play-plan-days">{weekdays.map((label, index) => <label key={label}><input type="checkbox" checked={days.includes(index + 1)} onChange={event => { const checked = event.target.checked; setMessage(''); setDays(previous => checked ? [...previous, index + 1] : previous.filter(day => day !== index + 1)) }} />{label}</label>)}</div></fieldset>
      <fieldset disabled={!available || busy}><legend>선호하는 시간대 · 선택 사항</legend><div className="play-plan-time"><label>시작 시간<input type="time" value={start} onChange={event => { setMessage(''); setStart(event.target.value) }} /></label><span aria-hidden="true">–</span><label>마치는 시간<input type="time" value={end} onChange={event => { setMessage(''); setEnd(event.target.value) }} /></label><button type="button" onClick={() => { setStart(''); setEnd(''); setMessage('') }}>시간대 정하지 않기</button></div></fieldset>
      <button type="submit" disabled={!available || busy}>{busy ? '학습 계획 저장 중…' : '학습 계획 저장'}</button>
      {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    </form>
  </section>
}
