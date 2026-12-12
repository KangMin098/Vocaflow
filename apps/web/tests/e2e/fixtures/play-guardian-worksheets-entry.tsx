// apps/web/tests/e2e/fixtures/play-guardian-worksheets-entry.tsx
// UI fixture only. Worksheet responses and reload outcomes are local test callbacks.
import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import { PlayGuardianWorksheets } from '../../../src/components/kids/PlayGuardianWorksheets'
import type { PlayWorksheetState, PlayWorksheetSummary } from '../../../src/app/kids/_data/worksheets-server'
import '../../../src/components/kids/PlayExpansionHub.css'

type Mode = 'ready' | 'empty' | 'unavailable' | 'loading'
interface Observation { units: PlayWorksheetSummary[]; reloadCalls: number; mount: (mode: Mode) => void; switchProfile: () => void; settle: (result: 'success' | 'failure') => void }
declare global { interface Window { playWorksheetsFixture: Observation } }
const fixture = window.playWorksheetsFixture
let resolve: ((state: PlayWorksheetState) => void) | null = null, reject: ((error: Error) => void) | null = null
function Fixture() {
  const [profile, setProfile] = useState('fixture-child-a'), [state, setState] = useState<PlayWorksheetState | undefined>({ available: true, units: fixture.units.slice(0, 1) }), [version, setVersion] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => node?.close() }, [])
  fixture.mount = mode => { setVersion(value => value + 1); setProfile('fixture-child-a'); setState(mode === 'loading' ? undefined : { available: mode !== 'unavailable', units: mode === 'ready' ? fixture.units.slice(0, 1) : [] }) }
  fixture.switchProfile = () => { setProfile('fixture-child-b'); setState({ available: true, units: [] }) }
  fixture.settle = result => { if (result === 'success') resolve?.({ available: true, units: structuredClone(fixture.units) }); else reject?.(new Error('Local UI reload failure; no database request')); resolve = null; reject = null }
  return <main className="kids-root" data-fixture-only="no-db"><dialog ref={dialog} className="kids-adult-dialog" aria-label="보호자 워크시트 검증"><h2>보호자 안내</h2><div className="play-guardian-expansion"><PlayGuardianWorksheets key={version} childId={profile} state={state} onReload={async () => { fixture.reloadCalls += 1; return new Promise((done, fail) => { resolve = done; reject = fail }) }} /></div></dialog></main>
}
createRoot(document.getElementById('root')!).render(<Fixture />)
