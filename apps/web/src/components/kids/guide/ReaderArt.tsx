// apps/web/src/components/kids/guide/ReaderArt.tsx
'use client'
import { useLayoutEffect, useRef, useState } from 'react'
import { ImageOff, RotateCcw, Maximize, X, ZoomIn, ZoomOut } from 'lucide-react'

const scales = [1, 1.5, 2, 3, 4]

export function ReaderArt({ src, alt, className, label = '그림 확대', disabled, onOpen }: {
  src: string; alt: string; className?: string; label?: string; disabled?: boolean; onOpen: () => void
}) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const missing = failed === src
  const [open, setOpen] = useState(false)
  return <div className="reader-art">
    {!missing && <img src={src} alt={alt} className={className} onError={() => { setFailed(src); setOpen(false) }} />}
    <button ref={trigger} type="button" className={missing ? 'reader-art-retry' : 'reader-art-open'} aria-label={missing ? '그림 다시 불러오기' : label} aria-haspopup={missing ? undefined : 'dialog'}
      disabled={disabled} onClick={() => {
        if (missing) { setFailed(null); return }
        trigger.current?.focus({ preventScroll: true })
        onOpen()
        setOpen(true)
      }}>
      {missing ? <><ImageOff aria-hidden /><RotateCcw aria-hidden /></> : <ZoomIn size={28} aria-hidden />}
    </button>
    {open && <ArtDialog src={src} alt={alt} close={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }) }} />}
  </div>
}

function ArtDialog({ src, alt, close }: { src: string; alt: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const [level, setLevel] = useState(2)
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    viewport.current?.focus()
    return () => el.close()
  }, [])

  useLayoutEffect(() => {
    const view = viewport.current!
    const img = image.current!
    // Keep the same point of the illustration in view, excluding any letterboxing.
    function fit() {
      if (!img.naturalWidth || !view.clientWidth || !view.clientHeight) return
      const x = (view.scrollLeft + view.clientWidth / 2) / view.scrollWidth
      const y = (view.scrollTop + view.clientHeight / 2) / view.scrollHeight
      const scale = scales[level] * Math.min(view.clientWidth / img.naturalWidth, view.clientHeight / img.naturalHeight)
      img.style.width = img.naturalWidth * scale + 'px'
      img.style.height = img.naturalHeight * scale + 'px'
      view.scrollLeft = x * view.scrollWidth - view.clientWidth / 2
      view.scrollTop = y * view.scrollHeight - view.clientHeight / 2
    }
    const resize = new ResizeObserver(fit)
    resize.observe(view)
    img.addEventListener('load', fit)
    fit()
    return () => { resize.disconnect(); img.removeEventListener('load', fit) }
  }, [level])

  function dismiss() { dialog.current?.close(); close() }
  return <dialog ref={dialog} className="reader-art-dialog" aria-label="그림 살펴보기"
    onKeyDown={event => event.stopPropagation()}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); dismiss() }}>
    <div ref={viewport} className="reader-art-viewport" tabIndex={0} role="region" aria-label="그림 이동"
      onPointerDown={e => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return
        const view = e.currentTarget
        view.setPointerCapture(e.pointerId)
        drag.current = { x: view.scrollLeft + e.clientX, y: view.scrollTop + e.clientY }
      }}
      onPointerMove={e => {
        if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return
        e.currentTarget.scrollLeft = drag.current.x - e.clientX
        e.currentTarget.scrollTop = drag.current.y - e.clientY
      }}
      onLostPointerCapture={() => { drag.current = null }}>
      <img ref={image} src={src} alt={alt} draggable={false} />
    </div>
    <div className="reader-art-tools">
      <button type="button" aria-label="축소" disabled={!level} onClick={() => setLevel(level - 1)}><ZoomOut aria-hidden /></button>
      <button type="button" aria-label="한 화면에 맞추기" onClick={() => setLevel(0)}><Maximize aria-hidden /></button>
      <button type="button" aria-label="더 확대" disabled={level === scales.length - 1} onClick={() => setLevel(level + 1)}><ZoomIn aria-hidden /></button>
      <button type="button" aria-label="그림 닫기" onClick={dismiss}><X aria-hidden /></button>
    </div>
  </dialog>
}
