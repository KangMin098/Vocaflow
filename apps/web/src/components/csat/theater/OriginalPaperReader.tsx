// apps/web/src/components/csat/theater/OriginalPaperReader.tsx
'use client'

import { Maximize2, Minus, Plus, RotateCcw } from 'lucide-react'
import { useState, type RefObject } from 'react'

import { Dialog } from '@/components/ui/Dialog'
import { track } from '@/lib/analytics/client'
import type { CropMarkView } from '@/lib/csat/reflow/crop-mark-view'
import type { CropEntry } from '@/lib/csat/reflow/read-paper'

import styles from './theater.module.css'

/** Keep the PDF's underlines/figures intact while allowing comfortable reading. */
export function OriginalPaperReader({ no, crop, view, underlineRef }: {
  no: number
  crop: CropEntry
  view: CropMarkView
  underlineRef: RefObject<HTMLSpanElement>
}) {
  const [open, setOpen] = useState(false)
  const [zoom, setZoom] = useState(100)
  const openReader = () => {
    setZoom(100)
    setOpen(true)
    track({ name: 'csat_paper_view_changed', props: { action: 'open', zoom: 100 } })
  }
  const closeReader = () => {
    setOpen(false)
    track({ name: 'csat_paper_view_changed', props: { action: 'close', zoom } })
  }
  const changeZoom = (next: number, action: 'zoom' | 'fit') => {
    setZoom(next)
    track({ name: 'csat_paper_view_changed', props: { action, zoom: next } })
  }
  const source = (expanded: boolean) => (
    <div className={styles.paperCropWrap} data-testid={expanded ? 'paper-reader-frame' : 'paper-crop-frame'} style={expanded ? { width: `${zoom}%` } : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Local PDF image, never uploaded. */}
      <img className={styles.paperCrop} src={crop.url} alt={`${no}번 문항 — 문제지 그대로`} draggable={false} />
      {view.rects.map((r, i) => (
        <span
          key={i}
          ref={!expanded && i === 0 ? underlineRef : undefined}
          className={styles.paperUnderline}
          style={{ left: `${r.left * 100}%`, top: `${r.top * 100}%`, width: `${r.width * 100}%`, height: `${r.height * 100}%` }}
          data-testid={expanded ? 'paper-reader-underline' : 'paper-underline'}
          aria-hidden="true"
        />
      ))}
    </div>
  )
  return (
    <>
      <button type="button" className={styles.paperExpand} onClick={openReader} data-testid="paper-reader-open">
        <Maximize2 size={16} aria-hidden /> 원문 크게 보기
      </button>
      <button type="button" className={styles.paperCropOpen} onClick={openReader} aria-label={`${no}번 원문 크게 보기`}>
        {source(false)}
      </button>
      {open ? (
        <Dialog title={`${no}번 기출문제 원본`} onClose={closeReader} size="xl" className={styles.paperReaderDialog}>
          <div className={styles.paperReaderTools} role="group" aria-label="원문 확대 조절">
            <button type="button" aria-label="원문 축소" disabled={zoom <= 75} onClick={() => changeZoom(Math.max(75, zoom - 25), 'zoom')}><Minus size={18} aria-hidden /></button>
            <output aria-live="polite" aria-label="원문 배율">{zoom}%</output>
            <button type="button" aria-label="원문 확대" disabled={zoom >= 200} onClick={() => changeZoom(Math.min(200, zoom + 25), 'zoom')}><Plus size={18} aria-hidden /></button>
            <button type="button" onClick={() => changeZoom(100, 'fit')}><RotateCcw size={16} aria-hidden /> 화면에 맞춤</button>
          </div>
          <div className={styles.paperReaderScroll} tabIndex={0} role="region" aria-label={`${no}번 원본 문제지 확대 영역`}>
            {source(true)}
          </div>
        </Dialog>
      ) : null}
    </>
  )
}
