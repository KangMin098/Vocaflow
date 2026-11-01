// output/claude-team/diagnostic-first-reading-choice/harness/doubles/next-link.tsx
// next/link 대역 — 받은 href · prefetch 를 data 속성으로 드러내는 네이티브 <a>(실제 카탈로그로 가지 않는다)
import type { AnchorHTMLAttributes, ReactNode } from 'react'
export default function Link({ href, prefetch, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean; children?: ReactNode }) {
  return <a href={href} data-prefetch={String(prefetch)} {...rest}>{children}</a>
}
