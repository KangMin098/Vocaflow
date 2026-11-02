// output/claude-team/settings-segment-keyboard/harness/entry.tsx
// 실제 SettingsPage(실제 Segment · 실제 device-prefs 저장 · 실제 저장 배지)를 마운트한다.
import { createRoot } from 'react-dom/client'
import SettingsPage from '@/app/(main)/settings/page'
createRoot(document.getElementById('root')!).render(<SettingsPage />)
