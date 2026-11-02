// output/claude-team/input-mode-tabs-state/capture/entry.tsx — T-0492 browser harness: real InputModeTabs with real state (as text/new page wires it)
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { InputModeTabs, type InputMode } from '@/components/text-viewer/InputModeTabs'
function Harness() {
  const [mode, setMode] = useState<InputMode>('text')
  return <div className="mx-auto max-w-[720px] p-6"><InputModeTabs value={mode} onChange={setMode} /></div>
}
createRoot(document.getElementById('root')!).render(<Harness />)
