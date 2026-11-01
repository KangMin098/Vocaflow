// output/claude-team/text-input-label-truthful-clear/harness/doubles/next-link.tsx
// next/link 이중 — 라우터 없이 실제 <a href> 만 남긴다(클릭 이동은 하네스가 막는다).
import type { AnchorHTMLAttributes, ReactNode } from 'react'

export default function Link({ href, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children?: ReactNode }) {
  return <a href={href} {...rest}>{children}</a>
}
