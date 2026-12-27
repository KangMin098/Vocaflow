// apps/web/src/components/kids/papercut/motion/world/speed/count.ts
// 재기 화면의 셈: 판정과 옮겨 적을 글. fps 가 null 이면 그 화면이 뜨지 않은 것이다(0 으로 적지 않는다).
export type Row = { name: string; fps: number | null; slow: number | null; ready: number | null; shed: string }
export const verdict = (fps: number | null) => fps == null ? { label: '못 잼', color: '#8a2f1d' } : fps >= 50 ? { label: '부드러움', color: '#1c6b3a' } : fps >= 30 ? { label: '괜찮음', color: '#7a5a00' } : { label: '끊김', color: '#8a2f1d' }
export const summary = (rows: readonly Row[], about: string): string => [about, ...rows.map(r => r.fps == null ? `${r.name}: 뜨지 않음` : `${r.name}: ${r.fps.toFixed(0)}장, 느린 장 ${r.slow?.toFixed(0) ?? '?'}ms, 뜨는 데 ${((r.ready ?? 0) / 1000).toFixed(1)}초${r.shed ? `, 덜어 낸 것 ${r.shed}` : ''}`)].join('\n')
