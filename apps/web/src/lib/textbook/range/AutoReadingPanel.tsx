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
  awaiting: 'AI 독립 검수 완료',
  done: '사람 반영 완료',
  paused: '일시정지됨',
  blocked: '제작 중단',
  partial: '부분 완료',
}
const editions = { student: '학생용', teacher: '교사용', a: '확인 A', b: '확인 B' }
const specs = { grade: ['중1', '중2', '중3'], level: ['기초', '표준', '심화'], count: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] } as const
const labels = { grade: '학년', level: '난이도', count: '단원 수' }
const engines: Record<string, string> = { codex: 'Codex', claude: 'Claude Code', system: '자동 검사', admin: '다른 관리자' }
type Origin =
  | { kind: 'series'; previous: string; volume?: number }
  | { kind: 'activity'; activity: number }
  | { kind: 'cast'; line: string; role?: string; quantity?: number }
type Spec = { topic: string; grade: string; level: string; count: number; origin?: Origin }
type Demand = { id: string; line_no: number; role: string; quantity: number }
const modes = { new: '새 교재', series: '시리즈 후속권', activity: '플랫폼 활동 · 답과 근거', cast: '학습지도 요청' }
const roles: Record<string, string> = { guided_practice: '안내 연습', independent_check: '독립 확인' }
function originText(spec: Spec) {
  const o = spec.origin
  if (!o) return ''
  if (o.kind === 'series') return '시리즈 ' + (o.volume ?? '?') + '권 · 전권 주문 ' + o.previous.slice(0, 6) + ' · 전권 지문과 겹치면 자동 보류'
  if (o.kind === 'activity') return '플랫폼 활동 · 답과 근거 · 기호와 인용 문장을 따로 채점'
  const supplied = spec.count * 2
  const asked = o.quantity ?? 0
  return '학습지도 요청 ' + o.line.slice(0, 8) + ' · ' + (roles[o.role ?? ''] ?? '역할 미확인') + ' 요청 ' + asked + '문항 → 공급 ' + supplied + '문항'
    + (supplied > asked ? ' (여분 ' + (supplied - asked) + '문항)' : '') + ' · 학습자 공급은 별도 절차'
}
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
  canRework?: boolean
  units?: { number: number; title: string; status: string; label: string; major: number; minor: number; open: string[] }[]
  files: string[]
  checked: number
  total: number
  elapsed: number
  limit: number
  roles?: { stage: string; engine: string; task: string; why: string; guard: string }[]
  proof?: { digest: string; sessions: number | string[]; passes: number | string[]; titles: string[]; lengths: number[]; reason?: string; accepted?: boolean }
  fileMark?: string
  metrics?: Metrics
}
type Metrics = {
  derived: boolean
  firstReview: { round?: number; passed: number; total: number } | null
  repairs: number
  holds: { round?: number; unit?: number; stage?: string; grade?: string; item: string; kind: string; text: string }[]
  holdKinds: Record<string, number>
  timing: Record<string, number>
  elapsed: number
  // Phase 3 orders (unit-level confirmation) add these.
  units?: { total: number; confirmed: number; unconfirmed: number[] }
  major?: number
  minor?: number
  selfChanges?: number
  rechecks?: number
  crossRounds?: number
  holdGrades?: Record<string, number>
}
const steps: Record<string, string> = {
  plan: '단원 구성', writing: '작성', self: '자기 점검', checking: '구조 검사', reviewing: '검수', repairing: '교정',
  minor: '해설 교정', recheck: '해설 재검수', cross: '교차 검사', printing: '출력',
}
function metricLine(m: Metrics) {
  const first = m.firstReview ? '첫 검수 통과 ' + m.firstReview.passed + '/' + m.firstReview.total : '첫 검수 기록 없음'
  const kinds = Object.entries(m.holdKinds).map(([kind, n]) => kind + ' ' + n).join(', ')
  const times = Object.entries(m.timing).filter(([key]) => key in steps).map(([key, s]) => steps[key] + ' ' + clock(Math.round(s))).join(' · ')
  const unitWise = m.units !== undefined
  return [
    ...(m.units ? ['단원 확정 ' + m.units.confirmed + '/' + m.units.total] : []),
    first,
    unitWise ? '교정 ' + m.repairs + '회(major ' + (m.major ?? 0) + ' · minor ' + (m.minor ?? 0) + ')' : '교정 ' + m.repairs + '회',
    ...(unitWise ? ['자기 점검 수정 ' + (m.selfChanges ?? 0) + '건', '교차 검사 ' + (m.crossRounds ?? 0) + '회'] : []),
    m.holds.length ? '보류 ' + m.holds.length + '건(' + kinds + ')' : '보류 없음',
    times ? (unitWise ? '단계 시간(단원 누적) ' : '단계 시간 ') + times : '단계 시간 기록 없음(이전 주문 · 파일에서 역산)',
  ].join(' · ')
}
function holdLine(h: Metrics['holds'][number]) {
  const text = h.text.replace(/^hold:\s*/, '')
  return h.unit !== undefined
    ? h.unit + '단원 ' + h.item + ' · ' + h.stage + ' · ' + h.grade + ' · ' + h.kind + ' — ' + text
    : ((h.round ?? 0) + 1) + '차 검수 ' + h.item + ' · ' + h.kind + ' — ' + text
}
// Same figures as auto_pipeline.estimate (2026-12-19 measurements): two units at a time.
function estimate(count: number) {
  const waves = Math.ceil(count / 2)
  return { low: waves * 150, limit: waves * 350 + 180 }
}
type Command = { action: 'list' } | { action: 'create'; spec: Spec } | { action: 'pause' | 'resume' | 'accept' | 'rework'; id: string }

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
  const readable = waiting || stage === 'done'
  return (
    <div className="min-w-0 space-y-3 rounded-[var(--r-md)] bg-[var(--bg2)] p-3" data-stage={stage}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="min-w-0 font-semibold [overflow-wrap:anywhere]">{spec.topic} · {spec.grade} {spec.level} · {spec.count}단원</h3>
        <span role="status" className={'rounded-full px-2.5 py-1 text-xs font-bold ' + (
          stage === 'blocked' || stage === 'partial' ? 'bg-rose-100 text-rose-900' : waiting || pause ? 'bg-amber-100 text-amber-900' : 'bg-teal-100 text-teal-900'
        )}>{stages[stage]}</span>
      </div>
      {spec.origin && <p className="text-xs font-semibold text-[var(--t2)] [overflow-wrap:anywhere]" data-origin={spec.origin.kind}>{originText(spec)}</p>}
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{job.detail}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-[var(--t2)]">
        {job.attempt > 0 && <span>자동 교정 {job.attempt}회</span>}
        {job.total > 0 && <span>확인 {job.checked} / {job.total}</span>}
        {job.limit > 0 && <span>실행 {clock(job.elapsed)} / 제한 {clock(job.limit)}</span>}
        {working && <span>자동 갱신 중</span>}
      </div>
      {job.total > 0 && <progress className="block h-2 w-full accent-teal-700" aria-label="확인 진행률" max={job.total} value={job.checked} />}
      {job.units && job.units.length > 0 && (
        <ol className="grid gap-1 text-xs sm:grid-cols-2 lg:grid-cols-3" aria-label="단원별 확정 상태" data-units>
          {job.units.map(u => (
            <li key={u.number} data-status={u.status} className={'min-w-0 rounded-[var(--r-md)] border px-2 py-1 [overflow-wrap:anywhere] ' + (
              u.status === 'confirmed' ? 'border-teal-700/40' : u.status === 'unconfirmed' ? 'border-rose-700/50 font-semibold' : 'border-[var(--bd)]'
            )}>
              {u.number}단원 · {u.label}{u.title ? ' · ' + u.title : ''}{u.major + u.minor > 0 ? ' · 교정 major ' + u.major + ' · minor ' + u.minor : ''}
              {u.open.length > 0 && ' · 미해결 ' + u.open.join(', ')}
            </li>
          ))}
        </ol>
      )}
      {job.metrics && (
        <details className="text-xs text-[var(--t2)] [overflow-wrap:anywhere]" data-metrics>
          <summary className="cursor-pointer">품질 지표 · {metricLine(job.metrics)}</summary>
          <ul className="mt-1 space-y-1">
            {job.metrics.holds.map((h, i) => <li key={i}>{holdLine(h)}</li>)}
          </ul>
        </details>
      )}
      {proof && readable && (
        <div className="space-y-2 [overflow-wrap:anywhere]">
          <p>요청 {spec.count}단원 · 제작 {proof.titles.length}단원 · 지문 {proof.lengths.length}개 · 지문당 {Math.min(...proof.lengths)}~{Math.max(...proof.lengths)}단어</p>
          <p className="text-xs font-semibold">AI 독립 검수(Claude Code 세션 {amount(proof.sessions)}개)는 사람 검수가 아닙니다 · 사람 반영 {proof.accepted ? '완료' : '대기'}</p>
          <details className="text-[var(--t2)]">
          <summary className="cursor-pointer">AI 검수 기록 · 세션 {amount(proof.sessions)}개 · 통과 {amount(proof.passes)}건</summary>
          {proof.titles.map((title, i) => <p key={i}>{i + 1}단원 · {title} · 연습 2문항, 확인 A·B 각 1문항</p>)}
          {proof.reason && <p className="mt-2 whitespace-pre-wrap">Claude Code 검수 근거 · {proof.reason}</p>}
          <p className="mt-1 text-xs">판본 식별값 <code className="break-all">{proof.digest}</code></p>
          </details>
        </div>
      )}
      {job.roles && job.roles.length > 0 && (
        <details className="text-[var(--t2)]">
          <summary className="cursor-pointer">역할 분담{(() => { const now = job.roles.find(r => r.stage === stage); return now ? ' · 지금 단계 담당 ' + (engines[now.engine] ?? now.engine) : '' })()}</summary>
          <ol className="mt-1 space-y-1">
            {job.roles.map(r => (
              <li key={r.stage} className={'[overflow-wrap:anywhere] ' + (r.stage === stage ? 'font-semibold text-[var(--t1)]' : '')}>
                {engines[r.engine] ?? r.engine} · {r.task} — {r.why} ({r.guard})
              </li>
            ))}
          </ol>
        </details>
      )}
      {waiting && <p>{job.canAccept ? 'AI 검수 기록을 확인한 뒤 사람 반영을 기록해 주세요. 외부 발행·학습자 공급 심사는 사람 반영 뒤 별도 절차입니다.' : '내부 파일은 지금 받을 수 있습니다. 사람 반영은 제작자와 다른 관리자 계정에서 기록합니다.'}</p>}
      {waiting && job.canAccept && <button type="button" disabled={busy} className={primary} onClick={() => send({ action: 'accept', id })}>사람 반영 기록</button>}
      {stage === 'partial' && <p>확정 단원만으로는 요청 수량을 채운 것으로 표시하지 않습니다. 미확정 단원만 새로 만들며 확정 단원은 그대로 둡니다.</p>}
      {job.canRework && <button type="button" disabled={busy} className={primary} onClick={() => send({ action: 'rework', id })}>미확정 단원 재제작</button>}
      {job.canManage && (working || pause) && <button type="button" disabled={busy} className={button} onClick={() => send({ action: pause ? 'resume' : 'pause', id })}>{pause ? '제작 재개' : '일시정지'}</button>}
      {readable && job.fileMark && <p className="text-xs font-semibold text-[var(--t2)]">파일 표기 · {job.fileMark}</p>}
      {readable && (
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
  const [mode, setMode] = useState<keyof typeof modes>('new')
  const [previous, setPrevious] = useState('')
  const [line, setLine] = useState('')
  const [demands, setDemands] = useState<Demand[] | null>(null)
  const [demandError, setDemandError] = useState('')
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
  const finished = jobs.filter(job => job.stage === 'done')
  const earlier = finished.find(job => job.id === previous)
  const demand = demands?.find(d => d.id === line)
  const missing = mode === 'series' ? !earlier : mode === 'cast' ? !demand || demand.quantity > 6 : false
  const draft: Spec = mode === 'series' && earlier ? { ...spec, topic, grade: earlier.spec.grade, level: earlier.spec.level, origin: { kind: 'series', previous } }
    : mode === 'activity' ? { ...spec, topic, origin: { kind: 'activity', activity: 4 } }
    : mode === 'cast' && demand ? { ...spec, topic, count: Math.ceil(demand.quantity / 2), origin: { kind: 'cast', line } }
    : { ...spec, topic }

  useEffect(() => {
    if (mode !== 'cast' || demands) return
    const controller = new AbortController()
    fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'demands' }), cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const data = await response.json() as { demands?: Demand[]; error?: string }
        if (!response.ok || !Array.isArray(data.demands)) throw Error(data.error && /[가-힣]/.test(data.error) ? data.error : '학습지도 요청을 불러오지 못했습니다.')
        setDemands(data.demands)
        setLine(id => id || data.demands?.[0]?.id || '')
        setDemandError('')
      })
      .catch(e => { if (!controller.signal.aborted) setDemandError(e instanceof Error ? e.message : '학습지도 요청을 불러오지 못했습니다.') })
    return () => controller.abort()
  }, [mode, demands])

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
    if (!selected || busy || !stage || stage === 'blocked' || stage === 'partial' || stage === 'done') return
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
        <p className="mt-1 break-keep text-[var(--t2)]">개인정보 없이 주제를 정하면 Codex가 원고를 쓰고 Claude Code가 독립 검수합니다. AI 독립 검수가 끝나면 관리자 내부 파일을 받을 수 있고, 다른 관리자의 사람 반영은 외부 발행·공급 심사 전에 따로 기록합니다.</p>
      </header>
      {inbox.length > 0 && <button className={button} type="button" disabled={busy} onClick={() => setSelected(inbox[0].id)}>
        사람 반영 대기 {inbox.length}건 · 첫 주문 보기
      </button>}
      <form className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:items-end" onSubmit={e => {
        e.preventDefault()
        if (!busy && !hint && !missing) void send({ action: 'create', spec: draft })
      }}>
        <div className="grid min-w-0 gap-2 lg:col-span-3 lg:grid-cols-2">
          <label className="grid min-w-0 gap-1">제작 방식
            <select disabled={busy} aria-label="제작 방식" className={control + ' w-full'} value={mode} onChange={e => setMode(e.target.value as keyof typeof modes)}>
              {Object.entries(modes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          {mode === 'series' && <label className="grid min-w-0 gap-1">이어 만들 전권
            <select disabled={busy || !finished.length} aria-label="이어 만들 전권" className={control + ' w-full truncate'} value={previous} onChange={e => setPrevious(e.target.value)}>
              <option value="">{finished.length ? '사람 반영 완료 주문 선택' : '사람 반영까지 끝난 주문 없음'}</option>
              {finished.map(j => <option key={j.id} value={j.id}>{j.spec.origin?.kind === 'series' ? j.spec.origin.volume + '권 · ' : ''}{j.spec.topic} · {j.spec.grade} {j.spec.level} · {j.id.slice(0, 6)}</option>)}
            </select>
          </label>}
          {mode === 'cast' && <label className="grid min-w-0 gap-1">저장된 학습지도 요청 (중심 의미)
            <select disabled={busy || !demands?.length} aria-label="저장된 학습지도 요청" className={control + ' w-full truncate'} value={line} onChange={e => setLine(e.target.value)}>
              {!demands?.length && <option value="">{demandError ? '불러오지 못함' : demands ? '연결할 요청 없음' : '불러오는 중…'}</option>}
              {demands?.map(d => <option key={d.id} value={d.id}>{roles[d.role] ?? d.role} {d.quantity}문항 · 요청 줄 {d.line_no} · {d.id.slice(0, 8)}{d.quantity > 6 ? ' · 한도 초과(지원 준비 필요)' : ''}</option>)}
            </select>
          </label>}
          {mode === 'series' && earlier && <p className="text-xs text-[var(--t2)] lg:col-span-2">전권과 같은 학년·난이도({earlier.spec.grade} {earlier.spec.level})로 제작합니다. 전권 지문·제목은 다시 쓰지 않습니다.</p>}
          {mode === 'activity' && <p className="text-xs text-[var(--t2)] lg:col-span-2">답(기호)과 근거(인용 문장)를 따로 채점하는 규격으로 제작합니다. 안내 연습이며 독립 평가 자격은 별도입니다.</p>}
          {mode === 'cast' && demand && <p className="text-xs text-[var(--t2)] lg:col-span-2">{roles[demand.role] ?? demand.role} {demand.quantity}문항 요청 → {Math.ceil(demand.quantity / 2)}단원(역할별 {Math.ceil(demand.quantity / 2) * 2}문항) 제작. 단원 수는 요청 수량으로 정해집니다.</p>}
          {mode === 'cast' && demandError && <p role="alert" className="text-xs text-rose-900 lg:col-span-2">{demandError}</p>}
        </div>
        <label className="grid min-w-0 gap-1">독해 주제
          <input disabled={busy} aria-label="독해 주제" aria-describedby={topic && hint ? hintId : undefined} aria-invalid={Boolean(topic && hint)} className={control} required placeholder="예) 학교 정원에서 만나는 곤충" value={spec.topic} onChange={e => setSpec({ ...spec, topic: e.target.value })} />
        </label>
        <div className="grid min-w-0 grid-cols-3 gap-2">
          {(['grade', 'level', 'count'] as const).map(key => (
            <label className="grid min-w-0 gap-1" key={key}>{labels[key]}
              <select disabled={busy || (mode === 'series' && key !== 'count') || (mode === 'cast' && key === 'count')} aria-label={labels[key]} className={control + ' w-full'} value={draft[key]} onChange={e => setSpec({ ...spec, [key]: key === 'count' ? Number(e.target.value) : e.target.value })}>
                {specs[key].map(v => <option key={v} value={v}>{v}{key === 'count' && '단원'}</option>)}
              </select>
            </label>
          ))}
        </div>
        <button className={primary} disabled={busy || Boolean(hint) || missing} type="submit">{pending === 'create' ? '접수 중…' : '자동 제작 시작'}</button>
        <p className="text-xs tabular-nums text-[var(--t2)] lg:col-span-3" data-estimate>
          예상 {clock(estimate(draft.count).low)}~{clock(estimate(draft.count).limit)}(한도) · 단원 2개씩 동시 제작 · 통과한 단원은 확정 후 다시 검수하지 않음
        </p>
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
