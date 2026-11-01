// output/claude-team/text-input-label-truthful-clear/harness/entry.tsx
// T-0343 하네스 — 실제 /text/new 페이지(TextViewerNewPage + TextInput)를 마운트한다. 대역: Supabase(비로그인 · 쓰기 기록) · 라우터 · next/link.
import { createRoot } from 'react-dom/client'

import TextViewerNewPage from '@/app/(main)/text/new/page'
import { ToastProvider } from '@/components/ui/Toast'

createRoot(document.getElementById('root')!).render(
  <ToastProvider>
    <TextViewerNewPage />
  </ToastProvider>,
)
