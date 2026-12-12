// apps/web/src/app/admin/users/layout.tsx
// 학습자·보호자 영역 공통 — 하위 화면 이동 줄. 권한 검사는 각 page 가 requireAdmin 으로 한다.

import { UsersSubNav } from '@/components/admin/UsersSubNav'

export default function AdminUsersLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-6 pt-10 md:px-8">
      <UsersSubNav />
      {children}
    </div>
  )
}
