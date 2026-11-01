// output/claude-team/spellforge-visible-input/harness/entry.tsx
// 실제 SpellForge(플레이 화면)를 대역(점수 · 라우터 · Supabase)으로 마운트한다 — ?mode=realtime|delayed|blind
import { createRoot } from 'react-dom/client'
import { SpellForge } from '@/components/spellforge/SpellForge'
import type { StoryAuthSource } from '@/components/library/story/use-story-auth-guard'

window.__scores = []
// 인증 대역 — 로그인 없음 고정(viewerId 미지정이라 기존 동작)
const auth: StoryAuthSource = { subscribe: () => () => {}, currentUserId: () => Promise.resolve(null), testOnlyKnownUserId: () => null }
const words = [
  { id: 'w1', text: 'cat', meaning: '고양이', partOfSpeech: 'noun' },
  { id: 'w2', text: 'brave', meaning: '용감한', partOfSpeech: 'adjective' },
] as unknown as Parameters<typeof SpellForge>[0]['words']
createRoot(document.getElementById('root')!).render(<SpellForge textId="harness" textTitle="하네스" words={words} backHref="/text/t1" authSource={auth} />)
