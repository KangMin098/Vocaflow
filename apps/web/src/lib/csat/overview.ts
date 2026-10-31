// apps/web/src/lib/csat/overview.ts
// Display projection only: receives already-authorized item data, never imports originals.
import type { InquiryRecord, V3PairView } from './inquiry/labels'
import type { MeaningSupportView } from './meaning-support/labels'
import type { TheaterBlock } from './theater'
import type { SceneId } from './inquiry/scenes'
import type { SkeletonSentence } from './passage-skeleton'
import { splitSentences } from './passage-skeleton'
import { alignSentences } from './reflow/align'
import { findQuote } from './quote-match'

export type OverviewKind = 'task' | 'meaning' | 'option' | 'design' | 'principle' | 'comparison' | 'analysis'
export interface OverviewNode {
  id: string
  kind: OverviewKind
  label: string
  category: string
  body: string[]
  sentences: number[]
  quote?: string | null
  choice?: number
  scene: SceneId
  target: string | null
  x: number
  y: number
  href?: string
  provenance?: string
}
export interface OverviewEdge { id: string; from: string; to: string; label: string; kind: 'meaning' | 'evidence' | 'interpretation' }
export interface OverviewGraph { nodes: OverviewNode[]; edges: OverviewEdge[]; disclosed: boolean }
const BASIS = { official: '공식 자료', source_observation: '원문에서 확인', design_hypothesis: '설계 가설' }
const TRUTH = { true: '내용은 원문과 맞음', false: '내용이 원문과 다름', n_a: '위치·지칭 선택지', unknown: '내용 일치 여부 미확정' }
const FIT = { satisfies: '발문 요구를 충족', fails: '발문 요구를 충족하지 못함', unknown: '요구 충족 여부 미확정' }

/** An undisclosed graph is constant, including topology and counts. */
export function buildOverview({ disclosed, inquiry, support, blocks, pairs, currentSlug = '', carry = '' }: {
  disclosed: boolean; inquiry: InquiryRecord | null; support: MeaningSupportView | null; blocks: TheaterBlock[]; pairs: V3PairView[]
  /** Current item and return query already validated by the item page. */
  currentSlug?: string; carry?: string
}): OverviewGraph {
  if (!disclosed) return { disclosed: false, nodes: [], edges: [] }
  const nodes: OverviewNode[] = []
  const edges: OverviewEdge[] = []
  const v3 = inquiry?.v3
  const add = (n: OverviewNode) => nodes.push(n)
  const edge = (from: string, to: string, label: string, kind: OverviewEdge['kind']) => {
    const id = `${from}/${to}/${kind}`
    if (!edges.some(e => e.id === id) && nodes.some(n => n.id === from) && nodes.some(n => n.id === to)) edges.push({ id, from, to, label, kind })
  }
  if (v3?.requirement.requested) add({ id: 'task', kind: 'task', label: '무엇을 판단할까', category: '발문 요구', body: [v3.requirement.requested, ...v3.requirement.conditions, ...(v3.requirement.reading_scope ? [v3.requirement.reading_scope] : [])], sentences: [], scene: 'task', target: 'analysis:ability', x: 790, y: 40 })
  for (const [i, m] of (v3?.meanings ?? []).entries()) add({ id: `meaning:${m.id}`, kind: 'meaning', label: m.meaning_ko, category: '원문 의미', body: [m.meaning_ko, ...(m.scope.note ? [m.scope.note] : [])], sentences: m.sentences, quote: m.expression, scene: 'meaning', target: 'analysis:map', x: 560, y: 170 + i * 82 })
  for (const [i, c] of (v3?.choices ?? []).entries()) add({ id: `option:${c.n}`, kind: 'option', label: `선지 ${'①②③④⑤'[c.n - 1] ?? c.n}`, category: '선지 판단', body: [TRUTH[c.content_truth], FIT[c.requirement_fit], c.decisive], sentences: c.sentences, choice: c.n, scene: 'judgment', target: c.selected_as_answer ? 'analysis:answer' : `analysis:reject:${c.n}`, x: 1020, y: 170 + i * 82 })
  for (const c of v3?.choices ?? []) for (const id of c.meaning_ids ?? []) edge(`meaning:${id}`, `option:${c.n}`, '판단 근거', 'evidence')
  for (const c of v3?.choices ?? []) if (c.requirement_fit !== 'unknown') edge('task', `option:${c.n}`, '발문 요구와 대조', 'evidence')
  // Support IDs and inquiry IDs belong to separate namespaces. Only explicit bridges join them.
  if (support?.splitOk) for (const r of support.relations) {
    const meaningIds = (ids: string[]) => [...new Set(support.bridges.filter(b => ids.includes(b.unitId)).flatMap(b => b.meaningIds))]
    for (const from of meaningIds(r.from)) for (const to of meaningIds(r.to)) if (from !== to) edge(`meaning:${from}`, `meaning:${to}`, r.changeKo || '의미 관계', 'meaning')
  }
  const bottom = Math.max(650, 180 + (v3?.meanings.length ?? 0) * 82)
  if (v3?.design.claims.length) {
    add({ id: 'design', kind: 'design', label: '어떻게 출제했을까', category: '설계 재구성', body: v3.design.claims.map(c => `${BASIS[c.basis]} · ${c.text}`).concat(v3.design.limitation ? [`해석의 한계 · ${v3.design.limitation}`] : []), sentences: [...new Set(v3.design.claims.flatMap(c => c.sentences ?? []))], scene: 'design', target: 'analysis:intent', x: 640, y: bottom, provenance: '관찰과 설계 가설 구분' })
    for (const b of support?.splitOk ? support.bridges : []) if (b.designClaimIndices.length) for (const id of b.meaningIds) edge(`meaning:${id}`, 'design', '설계 해석의 참조', 'interpretation')
  }
  if (inquiry?.principle) add({ id: 'principle', kind: 'principle', label: '다음 글에 가져갈 원리', category: '조건부 원리', body: [inquiry.principle.statement, ...inquiry.principle.when_applies.map(t => `적용 조건 · ${t}`), ...inquiry.principle.when_not.map(t => `적용하지 않는 경우 · ${t}`)], sentences: [], scene: 'principle', target: 'analysis:procedure', x: 1000, y: bottom })
  for (const [i, p] of pairs.entries()) add({ id: `comparison:${p.pairId}`, kind: 'comparison', label: p.otherLabel, category: '기출 비교', body: [p.focus, ...p.shared, ...p.differences.map(d => d.text), p.limitation].filter(Boolean), sentences: [...new Set(p.mappings.flatMap(m => m.self.sentences))], scene: 'compare', target: null, x: 1020, y: bottom + 100 + i * 82, href: `/csat/item/${p.otherSlug}?view=overview&scene=compare&pair=${encodeURIComponent(p.pairId)}${currentSlug ? `&back=${encodeURIComponent(currentSlug)}` : ''}${carry}` })
  // Keep actual supplemental analysis (including vocabulary) and its lecture targets.
  const structured = nodes.length > 0
  const extra = blocks.filter(b => b.kind !== 'head' && b.body.length && !nodes.some(n => n.target === b.key))
  const extraTop = structured ? Math.max(bottom + 200, ...nodes.map(n => n.y + 100)) : 160
  for (const [i, b] of extra.entries()) add({ id: b.key, kind: 'analysis', label: b.title, category: '분석 자료', body: b.body, quote: b.quote, sentences: [], scene: b.kind === 'answer' || b.kind === 'reject' ? 'judgment' : b.kind === 'procedure' ? 'principle' : b.kind === 'intent' ? 'design' : b.kind === 'vocab' ? 'meaning' : 'task', target: b.key, x: 610 + (i % 2) * 370, y: extraTop + Math.floor(i / 2) * 100 })
  return { disclosed: true, nodes, edges }
}

export function connectedNodes(graph: OverviewGraph, ids: readonly string[]): Set<string> {
  const out = new Set(ids)
  for (const e of graph.edges) if (ids.includes(e.from) || ids.includes(e.to)) { out.add(e.from); out.add(e.to) }
  return out
}

/** 1-based analysis sentences to verified matching ranges in the device's actual text. */
export function overviewRanges(node: Pick<OverviewNode, 'sentences' | 'quote'>, passage: string | null, skeleton: SkeletonSentence[] | null): { start: number; end: number }[] {
  if (!passage) return []
  if (node.quote) {
    const hit = findQuote(passage, node.quote)
    if (hit && !findQuote(passage, node.quote, hit.end)) return [{ start: hit.start, end: hit.end }]
  }
  if (!skeleton) return []
  const spans = splitSentences(passage)
  const aligned = alignSentences(skeleton.map(s => s.chars), spans.map(s => s.end - s.start))
  const indices = new Set<number>()
  for (const sentence of node.sentences) {
    const block = aligned.find(b => b.ok && b.a.includes(sentence - 1))
    for (const i of block?.b ?? []) indices.add(i)
  }
  return [...indices].sort((a, b) => a - b).map(i => spans[i])
}

export function overviewLectureNode(graph: OverviewGraph, key: string | null, focus: readonly number[] = []): OverviewNode | null {
  const exact = key && graph.nodes.find(n => n.target === key && n.kind !== 'meaning')
  const anchor = /^anchor:sentence:(\d+)$/.exec(key ?? '')
  const sentences = anchor ? [Number(anchor[1]), ...focus] : focus
  return exact || (key === 'analysis:head' ? graph.nodes.find(n => n.id === 'task') : null) || graph.nodes.find(n => n.kind === 'meaning' && n.sentences.some(s => sentences.includes(s - 1))) || (key === 'analysis:map' ? graph.nodes.find(n => n.kind === 'meaning') : null) || null
}
