// output/claude-team/pd-comic-word-lookup/capture/stubs/next-link.tsx — harness stand-in for next/link (plain anchor)
export default function Link({ href, children, prefetch: _p, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean } & Record<string, unknown>) { void _p; return <a href={href} {...rest}>{children}</a> }
