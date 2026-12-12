// apps/web/tests/e2e/fixtures/play-guardian-account-entry.tsx
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { PlayGuardianAccount } from '../../../src/components/kids/PlayGuardianAccount'
const fixture = { calls: [] as (string | undefined)[], ok: false, drafts: [] as string[] }
Object.assign(window, { guardianAccountFixture: fixture })
document.addEventListener('click', event => { const link = (event.target as Element).closest('a'); if (link?.href.startsWith('mailto:')) { event.preventDefault(); fixture.drafts.push(link.href) } })
function App() {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <div className="kids-root"><dialog ref={dialog} className="kids-adult-dialog"><h2>보호자 안내</h2><PlayGuardianAccount signedIn={new URLSearchParams(location.search).get('signedIn') !== '0'}/></dialog></div>
}
createRoot(document.getElementById('root')!).render(<App />)
