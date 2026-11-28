// apps/web/src/app/(main)/text/layout.tsx
'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'

export default function TextLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const readerRoute = Boolean(pathname && /^\/text\/(?!new(?:\/|$))[^/]+\/?$/.test(pathname))
  const fullscreenRoot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = fullscreenRoot.current
    if (!root) return
    let wasNative = document.fullscreenElement === root

    function syncNativeExit() {
      const isNative = document.fullscreenElement === root
      if (wasNative && !isNative) {
        const url = new URL(window.location.href)
        if (url.searchParams.has('readerFullscreen')) {
          url.searchParams.delete('readerFullscreen')
          router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false })
        }
      }
      wasNative = isNative
    }

    document.addEventListener('fullscreenchange', syncNativeExit)
    return () => document.removeEventListener('fullscreenchange', syncNativeExit)
  }, [readerRoute, router])

  if (!readerRoute) return children

  // This element stays mounted when a different chapter replaces the reader page.
  return <div ref={fullscreenRoot} data-reader-native-root className="contents [&:fullscreen]:block">{children}</div>
}
