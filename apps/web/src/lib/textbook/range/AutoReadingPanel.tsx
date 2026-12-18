'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'

const endpoint = '/api/admin/csat/auto-reading'
const stages = {
  queued: '제작 대기',
  writing: '원고 작성 중',
  checking: '구성 점검 중',
  reviewing: '독립 검수 중',
  repairing: '원고 수정 중',
  printing: '파일 제작 중',
  awaiting: '검수 결과 반영 대기',
  done: '제작 완료',
  paused: '일시정지됨',
  blocked: '제작 중단',
}
const editions = { student: '학생용', teacher: '교사용', a: '확인 A', b: '확인 B' }
const specs = { grade: ['중1', '중2', '중3'], level: ['기초', '표준', '심화'], count: [1, 2, 3] } as const
const labels = { grade: '학년', level: '난이도', count: '단원 수' }
type Spec = { topic: string; grade: string; level: string; count: number }
type Job = {
  id: string
  spec: Spec
  stage: keyof typeof stages
  attempt: number
  detail: string
  created: string
  updated: string
  canAccept: boolean
  canManage: boolean
  files: string[]
  checked: number
  total: number
  elapsed: number
  limit: number
  proof?: { digest: string; sessions: number | string[]; passes: number | string[]; titles: string[]; lengths: number[]; reason?: string }
}
type Command = { action: 'list' } | { action: 'create'; spec: Spec } | { action: 'pause' | 'resume' | 'accept'; id: string }

const control = 'min-h-11 min-w-0 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 text-sm text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-50'
const button = control + ' font-semibold hover:bg-[var(--bg2)]'
const primary = 'min-h-11 rounded-[var(--r-md)] bg-teal-800 px-4 text-sm font-bold text-white hover:bg-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:opacity-50'
const clock = (seconds: number) => (seconds < 60 ? seconds + '초' : Math.floor(seconds / 60) + '분 ' + (seconds % 60) + '초')
function topicHint(topic: string) {
  if (topic.length < 2 || topic.length > 60 || !/[가-힣A-Za-z]/.test(topic)) return '한글이나 영문을 포함해 2~60자로 입력해 주세요.'
  if (/\d{6,}/.test(topic)) return '숫자는 연속 다섯 자리까지만 입력할 수 있습니다.'
  if (!/^[가-힣A-Za-z0-9][가-힣A-Za-z0-9 ·,()&'’-]*$/.test(topic)) return "글자나 숫자로 시작해 주세요. 기호는 · , ( ) & ' ’ - 만 가능합니다."
  return ''
}
const amount = (v: number | string[]) => Array.isArray(v) ? v.length : v
const date = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

function validJob(value: Job) {
  return Boolean(value?.id && value.spec?.topic && Object.hasOwn(stages, value.stage) && Array.isArray(value.files) && Number.isFinite(Date.parse(value.created)))
}

async function post(command: Command | { action: 'status'; id: string }, signal: AbortSignal) {
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(command), cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  })
  if (response.status === 401) throw Error('관리자 로그인이 필요합니다.')
  const data = await response.json() as Job | { jobs: Job[] } | { error: string }
  if (data && 'error' in data && /[가-힣]/.test(data.error)) throw Error(data.error)
  if (response.status === 403) throw Error('이 작업을 처리할 권한이 없습니다. 목록을 새로고침해 주세요.')
  if (data && 'error' in data) throw Error('요청 조건을 확인한 뒤 다시 시도해 주세요.')
  if (!response.ok || !data) throw Error('작업 상태를 확인하지 못했습니다.')
  if ('jobs' in data) {
    if (command.action !== 'list' || !Array.isArray(data.jobs) || !data.jobs.every(validJob)) throw Error('작업 목록을 확인하지 못했습니다.')
    return data.jobs.sort((a, b) => Number(b.canAccept) - Number(a.canAccept) || Date.parse(b.created) - Date.parse(a.created))
  }
  if (!validJob(data) || command.action === 'list' || ('id' in command && command.id !== data.id)) throw Error('선택한 작업의 응답을 확인하지 못했습니다.')
  return data
}

function JobInfo({ job, busy, send }: { job: Job; busy: boolean; send: (command: Command) => void }) {
  const { stage, proof, id, spec } = job
  const working = ['queued', 'writing', 'checking', 'reviewing', 'repairing', 'printing'].includes(stage)
  const pause = stage === 'paused'
  const waiting = stage === 'awaiting'
  return (
    <div className="min-w-0 space-y-3 rounded-[var(--r-md)] bg-[var(--bg2)] p-3" data-stage={stage}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="min-w-0 font-semibold [overflow-wrap:anywhere]">{spec.topic} · {spec.grade} {spec.level} · {spec.count}단원</h3>
        <span role="status" className={'rounded-full px-2.5 py-1 text-xs font-bold ' + (
          stage === 'blocked' ? 'bg-rose-100 text-rose-900' : waiting || pause ? 'bg-amber-100 text-amber-900' : 'bg-teal-100 text-teal-900'
        )}>{stages[stage]}</span>
      </div>
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{job.detail}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-[var(--t2)]">
        {job.attempt > 0 && <span>자동 교정 {job.attempt}회</span>}
        {job.total > 0 && <span>확인 {job.checked} / {job.total}</span>}
        {job.limit > 0 && <span>실행 {clock(job.elapsed)} / 제한 {clock(job.limit)}</span>}
        {working && <span>자동 갱신 중</span>}
      </div>
      {job.total > 0 && <progress className="block h-2 w-full accent-teal-700" aria-label="확인 진행률" max={job.total} value={job.checked} />}
      {proof && (waiting || stage === 'done') && (
        <div className="space-y-2 [overflow-wrap:anywhere]">
          <p>요청 {spec.count}단원 · 제작 {proof.titles.length}단원 · 지문 {proof.lengths.length}개 · 지문당 {Math.min(...proof.lengths)}~{Math.max(...proof.lengths)}단어</p>
          <details className="text-[var(--t2)]">
          <summary className="cursor-pointer">검수 기록 · 세션 {amount(proof.sessions)}개 · 통과 {amount(proof.passes)}건</summary>
          {proof.titles.map((title, i) => <p key={i}>{i + 1}단원 · {title} · 연습 2문항, 확인 A·B 각 1문항</p>)}
          {proof.reason && <p className="mt-2 whitespace-pre-wrap">Claude Code 검수 근거 · {proof.reason}</p>}
          <p className="mt-1 text-xs">판본 식별값 <code className="break-all">{proof.digest}</code></p>
          </details>
        </div>
      )}
      {waiting && <p>{job.canAccept ? '검수 기록을 확인한 뒤 결과를 반영해 주세요. 교재 발행은 별도 절차입니다.' : '제작자와 다른 관리자 계정에서 검수 결과를 반영해야 파일을 받을 수 있습니다.'}</p>}
      {waiting && job.canAccept && <button type="button" disabled={busy} className={primary} onClick={() => send({ action: 'accept', id })}>검수 결과 반영</button>}
      {job.canManage && (working || pause) && <button type="button" disabled={busy} className={button} onClick={() => send({ action: pause ? 'resume' : 'pause', id })}>{pause ? '제작 재개' : '일시정지'}</button>}
      {stage === 'done' && (
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {Object.entries(editions).map(([key, label]) => (
            <div className="flex flex-wrap items-center gap-x-2" key={key}>
              {['pdf', 'html'].map(ext => {
                const file = key + '.' + ext
                return job.files.includes(file) && (
                  <a className={button + ' inline-flex grow items-center justify-center text-center'} key={file} download={file}
                    href={endpoint + '?' + new URLSearchParams({ id, file })}>{label} {ext.toUpperCase()}</a>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function AutoReadingPanel() {
  const [spec, setSpec] = useState<Spec>({ topic: '', grade: '중1', level: '표준', count: 1 })
  const topic = spec.topic.trim().replace(/\s+/g, ' ')
  const hint = topicHint(topic)
  const hintId = useId()
  const [jobs, setJobs] = useState<Job[]>([])
  const [selected, setSelected] = useState('')
  const [pending, setPending] = useState<Command['action'] | null>('list')
  const [error, setError] = useState('')
  const [pollError, setPollError] = useState(false)
  const active = useRef<AbortController | null>(null)
  const current = jobs.find(item => item.id === selected)
  const inbox = jobs.filter(job => job.canAccept)
  const stage = current?.stage
  const busy = pending !== null

  const send = useCallback(async (command: Command) => {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setPending(command.action)
    setError('')
    setPollError(false)
    try {
      const result = await post(command, controller.signal)
      if (controller.signal.aborted) return
      if (Array.isArray(result)) {
        setJobs(result)
        setSelected(id => result.some(item => item.id === id) ? id : result[0]?.id ?? '')
      } else {
        setJobs(prev => command.action === 'create' ? [result, ...prev.filter(j => j.id !== result.id)] : prev.map(j => j.id === result.id ? result : j))
        setSelected(result.id)
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error && /[가-힣]/.test(e.message) ? e.message : '연결을 확인한 뒤 목록을 새로고침해 주세요.')
    } finally {
      if (active.current === controller) {
        active.current = null
        setPending(null)
      }
    }
  }, [])

  useEffect(() => {
    void send({ action: 'list' })
    return () => {
      active.current?.abort()
      active.current = null
    }
  }, [send])

  useEffect(() => {
    if (!selected || busy || !stage || stage === 'blocked' || stage === 'done') return
    const controller = new AbortController()
    let timer: number
    async function poll() {
      try {
        const result = await post({ action: 'status', id: selected }, controller.signal)
        if (controller.signal.aborted || active.current || Array.isArray(result)) return
        setJobs(prev => prev.map(j => j.id === result.id ? result : j))
        setPollError(false)
      } catch {
        if (!controller.signal.aborted) setPollError(true)
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(poll, stage === 'paused' || stage === 'awaiting' ? 10000 : 3000)
      }
    }
    timer = window.setTimeout(poll, 1500)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [selected, stage, busy])

  return (
    <section aria-label="중등 독해 자동 제작" className="min-w-0 space-y-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-4 font-body text-sm text-[var(--t1)]">
      <header>
        <h2 className="font-display text-base font-extrabold">중등 독해 자동 제작</h2>
        <p className="mt-1 break-keep text-[var(--t2)]">개인정보 없이 주제를 정하면 Codex가 원고를 쓰고 Claude Code가 검수합니다. 다른 관리자가 검수 결과를 반영하면 파일을 받을 수 있습니다.</p>
      </header>
      {inbox.length > 0 && <button className={button} type="button" disabled={busy} onClick={() => setSelected(inbox[0].id)}>
        검수 반영 대기 {inbox.length}건 · 첫 주문 보기
      </button>}
      <form className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:items-end" onSubmit={e => {
        e.preventDefault()
        if (!busy && !hint) void send({ action: 'create', spec: { ...spec, topic } })
      }}>
        <label className="grid min-w-0 gap-1">독해 주제
          <input disabled={busy} aria-label="독해 주제" aria-describedby={topic && hint ? hintId : undefined} aria-invalid={Boolean(topic && hint)} className={control} required placeholder="예) 학교 정원에서 만나는 곤충" value={spec.topic} onChange={e => setSpec({ ...spec, topic: e.target.value })} />
        </label>
        <div className="grid min-w-0 grid-cols-3 gap-2">
          {(['grade', 'level', 'count'] as const).map(key => (
            <label className="grid min-w-0 gap-1" key={key}>{labels[key]}
              <select disabled={busy} aria-label={labels[key]} className={control + ' w-full'} value={spec[key]} onChange={e => setSpec({ ...spec, [key]: key === 'count' ? Number(e.target.value) : e.target.value })}>
                {specs[key].map(v => <option key={v} value={v}>{v}{key === 'count' && '단원'}</option>)}
              </select>
            </label>
          ))}
        </div>
        <button className={primary} disabled={busy || Boolean(hint)} type="submit">{pending === 'create' ? '접수 중…' : '자동 제작 시작'}</button>
        {topic && hint && <p id={hintId} className="text-xs text-[var(--t2)] lg:col-span-3">{hint}</p>}
      </form>
      <div className="flex items-end gap-2 border-t border-[var(--bd)] pt-3">
        <label className="grid min-w-0 flex-1 gap-1">제작 작업
          <select aria-label="제작 작업" className={control + ' w-full truncate'} disabled={busy || !jobs.length} value={selected} onChange={e => {
            setSelected(e.target.value)
            setError('')
            setPollError(false)
          }}>
            {!jobs.length && <option value="">{busy ? '조회 중…' : '표시할 작업 없음'}</option>}
            {jobs.map(j => <option value={j.id} key={j.id}>{stages[j.stage]} · {j.spec.topic} · {j.spec.grade} {j.spec.level} {j.spec.count}단원 · {date.format(new Date(j.created))} · {j.id.slice(0, 6)}</option>)}
          </select>
        </label>
        <button type="button" className={button + ' shrink-0'} disabled={busy} onClick={() => void send({ action: 'list' })}>목록 새로고침</button>
      </div>
      {error && <p role="alert" className="break-words rounded-md bg-rose-50 p-2 text-rose-900">{error}</p>}
      {pollError && <p role="status">상태 확인이 지연되고 있습니다. 마지막 결과를 표시하며 자동으로 다시 확인합니다.</p>}
      {current && <JobInfo key={current.id} job={current} busy={busy} send={send} />}
    </section>
  )
}
