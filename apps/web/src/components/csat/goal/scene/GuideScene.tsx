// apps/web/src/components/csat/goal/scene/GuideScene.tsx
// 「길」 첫 순간 장면 — 길 · 응답 · 교재 세 부품을 한 SVG 에 놓는다.
// 진행도(p: 0 길 · 1 응답 · 2 교재)와 자료만 받는다. 시간을 재지 않으므로 화면(Motion)과 영상(Remotion)이 같이 쓴다.
import type { GuideSceneData } from './types'
import { sceneLayout } from './layout'
import { RoadPath } from './RoadPath'
import { ResponseMarks } from './ResponseMarks'
import { BookPiece } from './BookPiece'

export function GuideScene({ data, width, selected, p, title, near = null }: { data: GuideSceneData; width: number; selected: string | null; p: number; title?: string; near?: readonly string[] | null }) {
  const l = sceneLayout(data, width, selected, selected ? p : 0)
  const sel = data.missing.find((c) => c.id === selected) ?? null
  return (
    <svg width={width} height={l.height} viewBox={`0 0 ${width} ${l.height}`} role="img" aria-label={title} style={{ display: 'block', fontFamily: 'inherit' }}>
      <RoadPath data={data} layout={l} selected={sel?.id ?? null} p={sel ? p : 0} hasBook={!!sel?.book} near={near} />
      <ResponseMarks data={data} layout={l} selected={sel?.id ?? null} p={sel ? p : 0} />
      {sel && <BookPiece cell={sel} layout={l} p={p} />}
    </svg>
  )
}
