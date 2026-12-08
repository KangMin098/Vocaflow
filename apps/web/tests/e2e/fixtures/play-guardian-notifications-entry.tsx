// apps/web/tests/e2e/fixtures/play-guardian-notifications-entry.tsx
// UI fixture only: fixed raw records, production projection and local reload callbacks.
import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import { KidsGuardian } from '../../../src/components/kids/KidsGuardian'
import { KIDS_COURSES, KIDS_UNITS } from '../../../src/app/kids/_data/catalog'
import { projectCurriculum } from '../../../src/app/kids/_data/curriculum'
import { projectKidsRewards, type KidsRewardsState } from '../../../src/app/kids/_data/rewards'
import { unavailableGuardianNotifications } from '../../../src/app/kids/_data/guardian-notifications'

type Mode = 'ready' | 'empty' | 'unavailable' | 'loading'
interface Observation { reloadCalls: number; switchProfile: (profile: 'first' | 'second') => void; mount: (mode: Mode) => void; settle: (result: 'success' | 'failure') => void }
declare global { interface Window { playGuardianNotificationsFixture: Observation } }
const now = new Date('2026-12-08T03:00:00Z')
const progress = KIDS_COURSES.slice(0, 2).map((course, ordinal) => ({ course_id: course.id, revision: course.revision, ordinal, activity_index: course.activities.length, completed_at: ordinal === 0 ? '2026-12-02T02:00:00Z' : '2026-12-08T02:00:00Z' }))
function projected(empty = false, changed = false) {
  const rows = empty ? [] : progress
  const starts = empty ? [] : KIDS_COURSES.slice(0, changed ? 3 : 2).map((course, index) => ({ course_id: course.id, revision: course.revision, started_at: index === 0 ? '2026-12-02T01:00:00Z' : '2026-12-08T01:00:00Z' }))
  return projectKidsRewards({ courses: KIDS_COURSES, progress: rows, quizzes: [], starts, books: [], purchases: [], usage: [], settings: { daily_limit: 30, equipped: {} }, curriculum: projectCurriculum(KIDS_UNITS, rows, [], now), quizKeys: [] }, now)
}
const snapshot = projected(), emptySnapshot = projected(true), updatedSnapshot = projected(false, true)
let resolve: ((state: KidsRewardsState) => void) | null = null, reject: ((error: Error) => void) | null = null
const fixture: Observation = { reloadCalls: 0, switchProfile: () => {}, mount: () => {}, settle: () => {} }
window.playGuardianNotificationsFixture = fixture
function Fixture() {
  const [profile, setProfile] = useState<'first' | 'second'>('first'), [state, setState] = useState<KidsRewardsState | null>(snapshot), [version, setVersion] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => node?.close() }, [])
  fixture.switchProfile = next => { setProfile(next); setState(structuredClone(next === 'first' ? snapshot : emptySnapshot)) }
  fixture.mount = mode => { setVersion(value => value + 1); setProfile('first'); setState(mode === 'loading' ? null : mode === 'empty' ? structuredClone(emptySnapshot) : mode === 'unavailable' ? { ...structuredClone(snapshot), notifications: unavailableGuardianNotifications(now) } : structuredClone(snapshot)) }
  fixture.settle = result => { if (result === 'success') resolve?.(structuredClone(updatedSnapshot)); else reject?.(new Error('Local callback failed; not a database response')); resolve = null; reject = null }
  return <main className="kids-root" data-fixture-only="no-db"><dialog ref={dialog} className="kids-adult-dialog" aria-label="보호자 알림함 검증"><h2>보호자 안내</h2><KidsGuardian key={version} profileId={`fixture-${profile}`} profileName={profile === 'first' ? '첫 아이' : '둘째 아이'} state={state} onChange={setState} onSetLimit={async () => state ?? snapshot} onReload={async () => { fixture.reloadCalls += 1; return new Promise((done, fail) => { resolve = done; reject = fail }) }} /></dialog></main>
}
createRoot(document.getElementById('root')!).render(<Fixture />)
