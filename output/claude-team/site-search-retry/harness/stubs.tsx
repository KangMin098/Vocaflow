// output/claude-team/site-search-retry/harness/stubs.tsx — 대역(next/link · next/image). 네트워크는 entry 의 fetch 대역이 맡는다.
import type { ReactNode } from 'react'
export default function Stub(p: { href?: string; src?: string; alt?: string; className?: string; children?: ReactNode; onClick?: () => void }) {
  if (p.src !== undefined) return <img src={(window as unknown as { __pub: string }).__pub + p.src} alt={p.alt} className={p.className} />
  const { href, children, ...rest } = p as { href: string; children: ReactNode }
  return <a href={href} {...rest}>{children}</a>
}
