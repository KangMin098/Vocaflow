// apps/web/e2e/play-guide-walk-entry.tsx
// UI FIXTURE ONLY: 실제 GuideBookFlow 를 고정 책 한 권(섬 1 · 세기)으로 그린다. 계정·DB·서버·소리 파일 없음 — 액션은 기기 안에서 답한다.
// 장면: 기본(/) = 처음 읽기(핍이 이끎) · /?fixture=reread = 내 책장에서 다시 열기.
// 액션이 받은 값은 window.__walk 에 남겨 spec 이 확인한다(정답이 아이 쪽 데이터에 없는지 포함).
import { createRoot } from 'react-dom/client'
import { GuideBookFlow, type GuideFlowActions } from '../src/components/kids/guide/GuideBookFlow'
import type { GuideBook } from '../src/components/kids/guide/guide-types'
import type { GuideView } from '../src/lib/play-content/guide-view'

const reread = new URLSearchParams(window.location.search).get('fixture') === 'reread'
const childId = 'e2e-walk-child'
// 첫 책이면 누구랑 읽을지 묻는다 — 핍을 기본으로 둬 묻지 않고 핍이 이끈다(테스트 자녀의 기본 설정과 같게)
try { localStorage.setItem(`everyen-play-guide-lead:${childId}`, 'pip') } catch { /* 없으면 묻는 화면에서 핍을 고른다 */ }

const guide: GuideView = {
  bookId: 'walk-book', revision: 1, island: 1, kind: 'find_count', learnKo: '', questionEn: 'How many birds?', options: [2, 3, 4], openPage: 0, evidencePage: 1,
  method: 'tap_count', items: [], cue: { x: 40, y: 45 }, groups: [], countChoices: [2, 3, 4],
  moments: { open: { parentKo: '새가 몇 마리일까요?', parentTipKo: '', en: 'How many birds?', pipKo: '', clip: null }, point: { parentKo: '세어 봐요', parentTipKo: '', en: 'Count the birds.', pipKo: '', clip: null }, link: { parentKo: '집에서 새를 찾아봐요', parentTipKo: '', en: 'Find a bird at home.', pipKo: '', clip: null } },
  linkKind: 'find', materialsKo: null, silent: true,
} as GuideView

const book: GuideBook = {
  id: 'walk-book', title: 'Birds', revision: 1, level: 1, devOnly: true, narrationMissing: false, meet: [], names: [], guide,
  pages: [
    { image: '/kids/ara-1.webp', imageAlt: 'A tree', text: 'Look at the tree.', audio: '/fixture-audio/p1.wav' },
    { image: '/kids/ara-2.webp', imageAlt: 'Birds in the tree', text: 'I see three birds.', audio: '/fixture-audio/p2.wav' },
    { image: '/kids/ara-3.webp', imageAlt: 'Birds fly', text: 'The birds fly away.', audio: '/fixture-audio/p3.wav' },
  ],
} as GuideBook

type Walk = { checks: { response: string[]; assisted: boolean }[]; saves: unknown[]; dictations: { kind: string; response: string[] }[]; closed: boolean }
const walk: Walk = { checks: [], saves: [], dictations: [], closed: false }
;(window as unknown as { __walk: Walk; __book: GuideBook }).__walk = walk
;(window as unknown as { __book: GuideBook }).__book = book

const actions: GuideFlowActions = {
  check: async (_b, _r, response, assisted) => { walk.checks.push({ response, assisted }); return { correct: response.join() === '3', checked: '3' } },
  save: async (_b, _r, patch) => { walk.saves.push(patch); return null },
  resume: async () => null,
  dictation: async (_b, _r, kind, response) => { walk.dictations.push({ kind, response }); return { correct: true } },
}

const host = document.getElementById('root')!
host.setAttribute('data-fixture-only', 'no-db')
createRoot(host).render(<GuideBookFlow book={book} childId={childId} actions={actions} reread={reread} onClose={() => { walk.closed = true; host.setAttribute('data-closed', 'true') }} />)
