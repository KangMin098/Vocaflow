// output/claude-team/listen-shuffle-toggle/harness/entry.tsx
// 실제 ListenPanel(재생 중 상태) — 설정은 실제 상태로 들고, 셔플 토글을 키보드 · 클릭으로 바꾼다.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ListenPanel } from '@/components/wordvault/ListenPanel'
import type { ListenSettings, WordItem } from '@/components/wordvault/types'
declare global { interface Window { __changes: number } }
window.__changes = 0
const word = { id: 1, word: 'harbor', pos: 'n.', meaning: '항구', exampleEn: 'The harbor was calm.', level: 'A2', levelClass: 'a2', mastery: 1 } as unknown as WordItem
function App() {
  const [settings, setSettings] = useState<ListenSettings>({ content: 'word-meaning', speed: 1, gap: 2, repeat: 1, shuffle: false } as unknown as ListenSettings)
  const noop = () => {}
  return (
    <main className="mx-auto max-w-[760px] p-6">
      <ListenPanel allWords={[word]} selectedIds={new Set([1])} settings={settings}
        onSettingsChange={(s) => { window.__changes++; setSettings(s) }} onStartPlay={noop} onStop={noop} onTogglePause={noop} onNext={noop} onPrev={noop}
        isPlaying isPaused={false} currentIndex={0} queueLength={1} currentWord={word} englishVoice />
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
