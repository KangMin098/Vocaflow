// output/claude-team/listen-shuffle-toggle/harness/stubs.tsx — 대역(next/link). 네트워크 · DB · 음성 0.
import type { ReactNode } from 'react'
export default function Link({ href, children, ...rest }: { href: string; children: ReactNode }) { return <a href={href} {...rest}>{children}</a> }
