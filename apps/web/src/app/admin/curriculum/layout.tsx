// apps/web/src/app/admin/curriculum/layout.tsx
// 커리큘럼 영역 공통 — 하위 화면 이동 줄. 권한 검사는 각 page 가 requireAdmin 으로 한다.

import { CurriculumSubNav } from '@/components/admin/CurriculumSubNav'

export default function AdminCurriculumLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-6 pt-10 md:px-8">
      <CurriculumSubNav />
      {children}
    </div>
  )
}
