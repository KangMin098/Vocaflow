// output/claude-team/my-books-read-failure/harness/entry.tsx
// 실제 /my/books 페이지 구성(MyBooksPage → Suspense → BookList 서버 비동기 컴포넌트)을 풀어 브라우저에 그린다. ?mode=fail|empty
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import MyBooksPage from '@/app/(main)/my/books/page'
window.__refresh = 0; window.__reads = 0
const mode = new URLSearchParams(location.search).get('mode')
window.__result = mode === 'empty' ? { data: [], error: null } : { data: null, error: { message: 'synthetic timeout' } }
void (async () => {
  const main = MyBooksPage() as ReactElement<{ className: string; children: ReactElement<{ children: ReactElement }> }>
  const list = main.props.children.props.children
  const out = await (list.type as () => Promise<ReactElement>)()
  createRoot(document.getElementById('root')!).render(<main className={main.props.className}>{out}</main>)
})()
