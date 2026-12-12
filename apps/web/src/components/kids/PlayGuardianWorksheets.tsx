// apps/web/src/components/kids/PlayGuardianWorksheets.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { Download, FileText, Printer, RefreshCw, X } from 'lucide-react'
import type { PlayWorksheetState, PlayWorksheetSummary } from '@/app/kids/_data/worksheets-server'
import { track } from '@/lib/analytics/client'
import './play-guardian-worksheets.css'

export interface PlayGuardianWorksheetsProps { childId: string; state?: PlayWorksheetState; onReload?: () => Promise<PlayWorksheetState> }
const report = () => track({ name: 'kids_action', props: { action: 'guardian_worksheets', activity: 'none' } })
const address = (id: string, childId: string) => `/everyen/play/worksheets/${encodeURIComponent(id)}?${new URLSearchParams({ childId })}`

function WorksheetPreview({ childId, unit, opener, onClose }: { childId: string; unit: PlayWorksheetSummary; opener: HTMLButtonElement | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), frame = useRef<HTMLIFrameElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const [attempt, setAttempt] = useState(0), [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading'), [printError, setPrintError] = useState(false)
  const [scale, setScale] = useState(1), [documentHeight, setDocumentHeight] = useState(2300)
  const url = address(unit.id, childId)
  useEffect(() => {
    const node = viewport.current
    if (!node) return
    const resize = () => { const width = node.clientWidth; if (width > 0) setScale(Math.min(1, width / 794)) }
    resize()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
    observer?.observe(node)
    return () => observer?.disconnect()
  }, [])
  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => { node?.close(); opener?.focus({ preventScroll: true }) }
  }, [opener])
  useEffect(() => {
    if (status !== 'loading') return
    const timer = window.setTimeout(() => setStatus(previous => previous === 'loading' ? 'error' : previous), 20_000)
    return () => window.clearTimeout(timer)
  }, [attempt, status])
  function loaded() {
    try {
      const document = frame.current?.contentDocument
      if (document?.URL === 'about:blank') return
      const pages = document ? [...document.querySelectorAll('[data-play-worksheet-page]')].map(page => page.getAttribute('data-play-worksheet-page')).sort() : []
      if (!document || document.documentElement.dataset.playWorksheetId !== unit.id || document.documentElement.dataset.playWorksheetRevision !== unit.artifactRevision || pages.length !== unit.pages || pages.join(',') !== '1,2') throw new Error('Worksheet document unavailable')
      const height = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0)
      if (Number.isFinite(height) && height > 0) setDocumentHeight(height)
      setStatus('ready')
    } catch { setStatus('error') }
  }
  function print() {
    if (status !== 'ready' || !frame.current?.contentWindow) return
    setPrintError(false); report()
    try { frame.current.contentWindow.focus(); frame.current.contentWindow.print() }
    catch { setPrintError(true) }
  }
  return <dialog ref={dialog} className="play-worksheet-preview" aria-label={`${unit.title} 워크시트`} onCancel={event => { event.preventDefault(); onClose() }}>
    <header><div><FileText aria-hidden /><h3>{unit.title}<small>{unit.pages}쪽 워크시트</small></h3></div><button type="button" aria-label="워크시트 닫기" onClick={onClose}><X aria-hidden /></button></header>
    <div className="play-worksheet-preview-body">
      {unit.parentGuide.length > 0 && <details className="play-worksheet-parent-guide"><summary>함께 보는 보호자 안내</summary><ol>{unit.parentGuide.map((line, index) => <li key={index}>{line}</li>)}</ol></details>}
      {status === 'loading' && <p role="status">워크시트를 불러오고 있어요.</p>}
      {status === 'error' && <div role="alert"><p>워크시트를 열지 못했어요. 연결과 자료 상태를 확인한 뒤 다시 눌러 주세요.</p><button type="button" onClick={() => { setStatus('loading'); setPrintError(false); setAttempt(value => value + 1); report() }}><RefreshCw aria-hidden />워크시트 다시 열기</button></div>}
      <div ref={viewport} className="play-worksheet-viewport" hidden={status === 'error'} style={{ height: status === 'ready' ? documentHeight * scale : 320 }}><iframe key={attempt} ref={frame} title={`${unit.title} 워크시트 ${unit.pages}쪽`} src={url} sandbox="allow-same-origin allow-modals" referrerPolicy="same-origin" style={{ height: documentHeight, transform: `scale(${scale})`, visibility: status === 'ready' ? 'visible' : 'hidden' }} onLoad={loaded} onError={() => setStatus('error')} /></div>
      {printError && <p role="alert">이 브라우저에서 인쇄창을 열지 못했어요. HTML 파일을 내려받아 인쇄해 주세요.</p>}
    </div>
    <footer><button type="button" disabled={status !== 'ready'} onClick={print}><Printer aria-hidden />인쇄하기</button>{status === 'ready' ? <a href={`${url}&download=1`} download={`${unit.id}.html`} onClick={report}><Download aria-hidden />HTML 파일 내려받기</a> : <button type="button" disabled><Download aria-hidden />HTML 파일 내려받기</button>}<p>브라우저의 인쇄 기능을 사용해요. 내려받는 파일은 HTML이며 PDF가 아니에요.</p></footer>
  </dialog>
}

/** The profile key clears previews and prevents old child callbacks from changing a new panel. */
export function PlayGuardianWorksheets(props: PlayGuardianWorksheetsProps) { return <WorksheetPanel key={props.childId} {...props} /> }
function WorksheetPanel({ childId, state, onReload }: PlayGuardianWorksheetsProps) {
  const [snapshot, setSnapshot] = useState(state), [previous, setPrevious] = useState(state?.available ? state : null)
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [selected, setSelected] = useState<PlayWorksheetSummary | null>(null)
  const mounted = useRef(true), sending = useRef(false), opener = useRef<HTMLButtonElement | null>(null)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => { setSnapshot(state); if (state?.available) { setPrevious(state); setFailed(false) } }, [state])
  const current = snapshot?.available ? snapshot : previous
  useEffect(() => { if (selected && !current?.units.some(unit => unit.id === selected.id && unit.artifactRevision === selected.artifactRevision)) setSelected(null) }, [current, selected])
  async function reload() {
    if (!onReload || sending.current) return
    sending.current = true; setBusy(true); setFailed(false); report()
    try {
      const next = await onReload()
      if (!mounted.current) return
      if (!next.available) throw new Error('Worksheet list unavailable')
      setSnapshot(next); setPrevious(next)
    } catch { if (mounted.current) setFailed(true) }
    finally { sending.current = false; if (mounted.current) setBusy(false) }
  }
  return <details className="play-guardian-worksheets" onToggle={event => { if (event.currentTarget.open) report() }}>
    <summary><FileText aria-hidden /><span>함께 하는 워크시트{current && <small>{current.units.length}개</small>}</span><span className="play-worksheet-disclosure" aria-hidden><span className="play-worksheet-expand">펼치기</span><span className="play-worksheet-collapse">접기</span></span></summary>
    <div className="play-worksheet-list" aria-busy={busy}>
      <p>준비된 두 쪽 자료를 종이에 인쇄해 함께 놀아 보세요. 열거나 인쇄해도 학습 완료로 기록하지 않아요.</p>
      {(!snapshot?.available || failed) && <p role="status">{current ? '목록을 갱신하지 못했어요. 아래는 이전에 불러온 자료예요.' : '워크시트 목록을 불러오지 못했어요. 다시 불러와 주세요.'}</p>}
      {current && (current.units.length ? <ul>{current.units.map(unit => <li key={unit.id}><button type="button" disabled={busy} onClick={event => { opener.current = event.currentTarget; setSelected(unit); report() }}><FileText aria-hidden /><span>{unit.title}<small>{unit.pages}쪽 · 열어서 인쇄</small></span></button></li>)}</ul> : <p>아직 준비된 워크시트가 없어요.</p>)}
      {onReload && <button type="button" className="play-worksheet-reload" disabled={busy} onClick={() => void reload()}><RefreshCw aria-hidden />{busy ? '워크시트 목록 불러오는 중' : '워크시트 목록 다시 불러오기'}</button>}
    </div>
    {selected && <WorksheetPreview childId={childId} unit={selected} opener={opener.current} onClose={() => setSelected(null)} />}
  </details>
}
