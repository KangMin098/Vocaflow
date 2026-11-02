// output/claude-team/pd-comic-word-lookup/capture/entry.tsx — T-0500 harness: the real PdModernReader (public presentation) with one local page and one balloon
import { createRoot } from 'react-dom/client'
import PdModernReader from '@/components/comic/PdModernReader'
const w = window as unknown as { __lookup: unknown[]; __calls: string[] }
w.__calls = []
w.__lookup = w.__lookup ?? []
const pages = [{ index: 0, page: 'p1', imageUrl: './page.png', balloons: [{ type: 'balloon' as const, x: 0.1, y: 0.1, w: 0.5, h: 0.12, text: 'The harbor is quiet.' }] }]
createRoot(document.getElementById('root')!).render(<PdModernReader pages={pages} title="하네스 만화" publicPresentation />)
