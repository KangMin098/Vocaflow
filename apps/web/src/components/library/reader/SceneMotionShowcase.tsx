// apps/web/src/components/library/reader/SceneMotionShowcase.tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import { IllustrationMotion } from './IllustrationMotion'
import { MOTION_ARTWORK_SAMPLES } from '@/lib/reader/scene-motion'
import type { MotionPlaybackMetrics } from '@/lib/reader/scene-motion-renderer'
import { loadMotionTechnology, motionTechnology, MOTION_TECHNOLOGIES } from '@/lib/reader/scene-motion-technologies'

export function SceneMotionShowcase({ initialScene = 'treasure-sea', initialOff = false, initialTechnology }: { initialScene?: string; initialOff?: boolean; initialTechnology?: string }) {
  const [sceneId, setSceneId] = useState(initialScene)
  const [technology, setTechnology] = useState(motionTechnology(initialTechnology))
  const [off, setOff] = useState(initialOff)
  const [metrics, setMetrics] = useState<MotionPlaybackMetrics | null>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const sample = MOTION_ARTWORK_SAMPLES.find(item => item.spec.id === sceneId) ?? MOTION_ARTWORK_SAMPLES[0]
  const technique = MOTION_TECHNOLOGIES.find(item => item.id === technology)!
  useEffect(() => {
    const url = new URL(window.location.href)
    url.searchParams.set('scene', sample.spec.id)
    url.searchParams.set('tech', technology)
    if (off) url.searchParams.set('sceneMotion', 'off')
    else url.searchParams.delete('sceneMotion')
    window.history.replaceState(null, '', url)
  }, [sample.spec.id, off, technology])
  return <main data-scene-motion-showcase className="mx-auto min-h-dvh max-w-[1200px] bg-[var(--reading-bg)] px-5 py-5 text-[var(--t1)]">
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--bd)] pb-3">
      <div><p className="text-xs text-[var(--t2)]">개발용 비교 · 학습 기록 저장 없음</p><h1 className="mt-1 font-ko-display text-xl font-semibold">움직이는 삽화</h1></div>
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[var(--bd)] px-4 text-sm"><input type="checkbox" checked={off} onChange={event => { setOff(event.target.checked); setMetrics(null) }} className="size-4 accent-[var(--p)]" />정지 비교</label>
    </header>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)]">
      <figure key={`${sample.source}:${technology}`} data-motion-technology={technology} className="relative mx-auto w-full max-w-[560px] overflow-hidden rounded-[var(--r-lg)] border border-[var(--bd)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={imageRef} src={sample.source} alt={sample.alt} width={720} height={1080} className="block h-auto w-full" />
        <IllustrationMotion imageRef={imageRef} spec={sample.spec} fit="contain" motionOff={off} onMetrics={setMetrics} loadPlayback={technology === 'canvas' ? undefined : () => loadMotionTechnology(technology)} />
      </figure>
      <section className="min-w-0 py-1">
        <nav aria-label="비교할 그림" className="flex flex-wrap gap-2">
          {MOTION_ARTWORK_SAMPLES.map(item => <button key={item.spec.id} type="button" aria-pressed={sample.spec.id === item.spec.id} onClick={() => { setSceneId(item.spec.id); setMetrics(null) }} className="min-h-11 rounded-full border border-[var(--bd)] px-4 text-sm font-semibold hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] aria-pressed:bg-[var(--t1)] aria-pressed:text-[var(--bg)]">{item.title}</button>)}
        </nav>
        <nav aria-label="움직임 기술" className="mt-6 grid grid-cols-2 gap-2">
          {MOTION_TECHNOLOGIES.map(item => <button key={item.id} type="button" aria-pressed={technology === item.id} onClick={() => { setTechnology(item.id); setMetrics(null) }} className="min-h-11 rounded-lg border border-[var(--bd)] px-3 py-2 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] aria-pressed:bg-[var(--t1)] aria-pressed:text-[var(--bg)]">{item.title}</button>)}
        </nav>
        <h2 className="mt-7 font-ko-display text-2xl font-semibold">{sample.title}</h2>
        <p className="mt-3 break-keep text-sm leading-relaxed text-[var(--t2)]">{technique.detail}</p>
        <p className="mt-3 break-keep text-sm leading-relaxed text-[var(--t2)]">그림 안의 보기 버튼으로 한 번 재생합니다. 정지 비교에서는 같은 그림과 같은 조작을 유지합니다.</p>
        <p className="mt-6 break-keep text-xs leading-relaxed text-[var(--t2)]">보물섬·정글북은 기존 표지 그림으로 기술을 비교합니다. 주홍색 연구는 독서 화면에 연결된 실제 장면입니다.</p>
        {metrics && <dl data-motion-metrics={JSON.stringify(metrics)} className="mt-7 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[var(--bd)] pt-4 text-xs text-[var(--t2)]">
          <dt>처리한 프레임</dt><dd>{metrics.frames}</dd><dt>{technology === 'gpu' ? 'CPU 제출 p95' : technology === 'rive' || technology === 'lottie' ? '합성 복사 p95' : '프레임 처리 p95'}</dt><dd>{metrics.p95RenderMs.toFixed(2)}ms</dd><dt>알려진 픽셀 버퍼 추정</dt><dd>{(metrics.canvasBytes / 1024 / 1024).toFixed(2)}MiB</dd>
        </dl>}
        {metrics && <p className="mt-3 break-keep text-xs leading-relaxed text-[var(--t2)]">이 수치는 전체 FPS·총 메모리가 아닙니다. Rive·Lottie 내부 렌더링, GPU 실행, 영상 디코더 비용은 포함하지 않습니다.</p>}
      </section>
    </div>
  </main>
}
