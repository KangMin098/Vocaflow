// output/claude-team/browse-dictate-auth-read/harness/entry.tsx
// 실제 /dictate · /wordvault/browse 서버 페이지 함수를 신원 조회 실패 대역으로 불러 결과를 그린다. ?page=dictate|browse&auth=error|reject
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import DictationHubPage from '@/app/(main)/dictate/page'
import WordVaultBrowsePage from '@/app/(main)/wordvault/browse/page'
window.__redirects = []; window.__reads = 0
const page = new URLSearchParams(location.search).get('page')
void (async () => {
  const el = (page === 'browse' ? await WordVaultBrowsePage({ searchParams: {} }) : await DictationHubPage()) as ReactElement
  createRoot(document.getElementById('root')!).render(<main>{el}</main>)
})()
