// apps/web/tests/e2e/fixtures/play-accessibility-entry.tsx
// UI-only device settings and real activity components. No Auth, DB or learning storage.
import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import { Ear, Settings, X } from 'lucide-react'
import { PlayAccessibilityProvider } from '../../../src/components/kids/PlayAccessibility'
import { PlayAccessibilitySettings } from '../../../src/components/kids/PlayAccessibilitySettings'
import { KidsActivityView } from '../../../src/components/kids/Activities'
import { ActivityInvitation } from '../../../src/components/kids/ActivityInvitation'
import { Moru } from '../../../src/components/kids/Moru'
import { AudioRecovery } from '../../../src/components/kids/AudioRecovery'
import { DevicePreferences } from '../../../src/components/layout/DevicePreferences'
import type { KidsActivity, KidsAttempt, KidsWord } from '../../../src/components/kids/contracts'
import '../../../src/components/kids/PlayExpansionHub.css'

type Scene = 'trace' | 'initial' | 'invitation'
interface Observation { played: string[]; attempts: KidsAttempt[]; retries: number; mount: (scene: Scene) => void }
declare global { interface Window { playAccessibilityFixture: Observation } }
const fixture: Observation = { played: [], attempts: [], retries: 0, mount: () => {} }
window.playAccessibilityFixture = fixture
const sun: KidsWord = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio: '/kids/media/sun-moon/sun.wav' }
const trace: KidsActivity = { id: 'fixture-trace', kind: 'trace', letter: 'S', letterAudio: sun.audio, instruction: '동그란 점부터 그려요.', instructionAudio: sun.audio }
const initial: KidsActivity = { id: 'fixture-initial', kind: 'initial', target: sun, answer: 'S', choices: [{ letter: 'S', audio: sun.audio }, { letter: 'M', audio: sun.audio }, { letter: 'A', audio: sun.audio }], instruction: '첫소리를 골라요.', instructionAudio: sun.audio }
function Guardian({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close() }, [])
  return <dialog ref={dialog} className="kids-adult-dialog" aria-label="보호자 기기 설정" onCancel={onClose}><button className="kids-button kids-dialog-close" aria-label="닫기" onClick={onClose}><X /></button><h2>보호자 안내</h2><div className="play-guardian-expansion"><PlayAccessibilitySettings /></div></dialog>
}
function Fixture() {
  const [scene, setScene] = useState<Scene>('trace'), [guardian, setGuardian] = useState(false)
  fixture.mount = setScene
  const play = (src: string) => { fixture.played.push(src) }
  return <PlayAccessibilityProvider><DevicePreferences /><main className="kids-root kids-world kids-course" data-fixture-only="no-db" data-fixture-scene={scene}>
    <header className="kids-course-header"><button className="kids-button" aria-label="보호자 기기 설정 열기" onClick={() => setGuardian(true)}><Settings /></button><span /><span /></header>
    <section className="kids-activity-stage" aria-label="접근성 활동 검증">{scene === 'invitation' ? <ActivityInvitation activity={trace} onStart={() => setScene('trace')} busy={false} /> : <KidsActivityView activity={scene === 'trace' ? trace : initial} play={play} onComplete={attempt => { fixture.attempts.push(attempt) }} />}</section>
    <aside className="kids-guide" data-feedback="help"><Moru mood="wonder" /><button className="kids-button" aria-label="핍 안내 다시 듣기" onClick={() => play(sun.audio)}><Ear size={40} /></button></aside>
    <AudioRecovery onRetry={async () => { fixture.retries += 1 }} />
    {guardian && <Guardian onClose={() => setGuardian(false)} />}
  </main></PlayAccessibilityProvider>
}
createRoot(document.getElementById('root')!).render(<Fixture />)
