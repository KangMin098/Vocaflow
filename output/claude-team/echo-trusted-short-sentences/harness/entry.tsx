// output/claude-team/echo-trusted-short-sentences/harness/entry.tsx
// 실제 assembleEchoSentences → 실제 EchoMatchPlayer(문장 이동). 믿을 수 있는 장 본문 픽스처 + 대역 인증 원천.
import { createRoot } from 'react-dom/client'
import { EchoMatchPlayer } from '@/components/echo/EchoMatchPlayer'
import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import { assembleEchoSentences } from '@/lib/echo/assemble-echo-sentences'
import { splitIntoSentences } from '@/lib/echo/sentence-splitter'

window.__calls = {}
const parts = ['CHAPTER 1. The Door\u001Ehttps://example.org/c1\nShe ran to the door. ', 'Go! ', 'He stopped and looked back at the long and winding road behind them. ', 'I! ', 'Then the night was quiet.']
let content = ''
const offsets: number[] = []
for (const p of parts) { offsets.push(content.length); content += p }
const sentences = assembleEchoSentences({ textId: 'T', chapterIdx: 1, content, offsets, trustedChunk: true, split: splitIntoSentences })
;(window as unknown as { __sentences: unknown }).__sentences = sentences
const auth: StoryAuthSource = { subscribe: () => () => {}, currentUserId: () => Promise.resolve(null), testOnlyKnownUserId: () => null }
createRoot(document.getElementById('root')!).render(
  <StoryAuthSourceContext.Provider value={auth}>
    <EchoMatchPlayer textId="T" libraryBookId="B" bookTitle="Harness Book" chapterTitle="Chapter 1" sentences={sentences} />
  </StoryAuthSourceContext.Provider>,
)
