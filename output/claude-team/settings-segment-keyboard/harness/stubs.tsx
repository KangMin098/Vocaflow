// output/claude-team/settings-segment-keyboard/harness/stubs.tsx
// 대역 — 로그아웃(Auth) · next/link · next/image. 네트워크·DB·Auth 0. 기기 취향 저장은 실제 코드(localStorage).
import type { ReactNode } from 'react'
export async function signOut() {}
export default function Stub(p: { href?: string; src?: string; alt?: string; className?: string; children?: ReactNode }) {
  if (p.src !== undefined) return <img src={(window as unknown as { __pub: string }).__pub + p.src} alt={p.alt} className={p.className} />
  const { href, children, ...rest } = p as { href: string; children: ReactNode }
  return <a href={href} {...rest}>{children}</a>
}
