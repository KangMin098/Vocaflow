// apps/web/tests/e2e/fixtures/play-guardian-planning-entry.tsx
// UI-only local callbacks. No Auth, database, schedule RPC or server grading claim.
import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import { PlayGuardianExpansion } from '../../../src/components/kids/PlayGuardianExpansion'
import type { PlayExpansionBindings } from '../../../src/components/kids/PlayExpansionHub'
import '../../../src/components/kids/PlayExpansionHub.css'
import type { PlayGuardianPreview } from '../../../src/lib/play-content/guardian-preview'
import type { PlayLearningSchedule, PlayLearningScheduleState } from '../../../src/app/kids/_data/learning-schedule'

interface GuardianFixture {
  preview: PlayGuardianPreview[]
  calls: PlayLearningSchedule[]
  mount: (mode: 'ready' | 'unavailable') => void
  settle: (result: 'success' | 'failure') => void
}
declare global { interface Window { playGuardianFixture: GuardianFixture } }
const fixture = window.playGuardianFixture
const initialSchedule: PlayLearningSchedule = { days: [1, 3, 5], startMinute: 1020, endMinute: 1080 }
let complete: ((state: PlayLearningScheduleState) => void) | null = null
let fail: ((reason: Error) => void) | null = null

const state = { available: true, favorites: [], praise: [], assessments: [], adjustments: [] }
const bindings: PlayExpansionBindings = {
  childId: 'fixture-child', state, islands: [{ id: 'sound-island', title: '소리 섬', vLevel: 0, levels: [{ id: 'sound-level-1', title: '첫 소리', order: 1, vLevel: 0, unitIds: ['sky-things'] }] }],
  words: [{ word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio: '/kids/media/sun-moon/sun.wav' }, { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio: '/kids/media/sun-moon/moon.wav' }], completedUnitIds: [], currentUnitId: 'sky-things',
  onFavorite: async () => state, onPraise: async () => state, onOpenPraise: async () => state, onLoadAssessment: async () => null, onSubmitAssessment: async () => state, onLevel: async () => state,
}
function Fixture() {
  const [mode, setMode] = useState<'ready' | 'unavailable'>('ready'), [version, setVersion] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => node?.close() }, [])
  fixture.mount = next => { fixture.calls = []; complete = null; fail = null; setMode(next); setVersion(value => value + 1) }
  fixture.settle = result => {
    if (result === 'failure') fail?.(new Error('Local UI callback failure; not a database response'))
    else complete?.({ available: true, reason: 'ready', schedule: structuredClone(fixture.calls.at(-1)!) })
    complete = null; fail = null
  }
  const currentUnitId = fixture.preview[0]?.levels[0]?.units[0]?.id ?? null
  const currentBindings: PlayExpansionBindings = { ...bindings, currentUnitId, curriculumPreview: fixture.preview,
    learningSchedule: mode === 'ready' ? { available: true, reason: 'ready', schedule: initialSchedule } : { available: false, reason: 'source_unavailable', schedule: null },
    onSaveSchedule: async input => { fixture.calls.push(structuredClone(input)); return new Promise((resolve, reject) => { complete = resolve; fail = reject }) },
  }
  return <main className="kids-root" data-fixture-only="no-db" data-fixture-mode={mode}><dialog ref={dialog} className="kids-adult-dialog" aria-label="보호자 계획 검증"><h2>보호자 안내</h2><PlayGuardianExpansion key={version} bindings={currentBindings}/></dialog></main>
}
createRoot(document.getElementById('root')!).render(<Fixture />)
