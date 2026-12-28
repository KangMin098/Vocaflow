// apps/web/tests/e2e/fixtures/kids-curriculum-shims.tsx
// Bundle-only adapters. This file is never imported by a product route.
import type { AnchorHTMLAttributes, ImgHTMLAttributes } from 'react'

export default function NextElement(props: AnchorHTMLAttributes<HTMLAnchorElement> & ImgHTMLAttributes<HTMLImageElement> & { priority?: boolean; fill?: boolean }) {
  const { priority: _priority, fill: _fill, ...native } = props
  void _priority; void _fill
  if (native.href) return <a {...native} onClick={event => { native.onClick?.(event); event.preventDefault() }} />
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...native} alt={native.alt ?? ''} />
}
export function useRouter() { return { refresh: () => window.dispatchEvent(new CustomEvent('kids-fixture-refresh')), push: (href: string) => window.dispatchEvent(new CustomEvent('kids-fixture-navigate', { detail: href })) } }
export function track() { /* Analytics deliberately has no network transport in this fixture. */ }
