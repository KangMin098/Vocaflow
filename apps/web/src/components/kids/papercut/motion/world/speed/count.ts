// apps/web/src/components/kids/papercut/motion/world/speed/count.ts
// 재기 화면의 셈: 판정과 옮겨 적을 글. fps 가 null 이면 그 화면이 뜨지 않은 것이다(0 으로 적지 않는다).
export type Row = { name: string; fps: number | null; slow: number | null; ready: number | null; shed: string; /** 화면을 덮는 그림의 겹 수 */ wide?: number | null }
export const verdict = (fps: number | null) => fps == null ? { label: '못 잼', color: '#8a2f1d' } : fps >= 50 ? { label: '부드러움', color: '#1c6b3a' } : fps >= 30 ? { label: '괜찮음', color: '#7a5a00' } : { label: '끊김', color: '#8a2f1d' }
export const summary = (rows: readonly Row[], about: string): string => [about, ...rows.map(r => r.fps == null ? `${r.name}: 뜨지 않음` : `${r.name}: ${r.fps.toFixed(0)}장, 배경 ${r.wide ?? '?'}겹, 느린 장 ${r.slow?.toFixed(0) ?? '?'}ms, 뜨는 데 ${((r.ready ?? 0) / 1000).toFixed(1)}초${r.shed ? `, 덜어 낸 것 ${r.shed}` : ''}`)].join('\n')
/** 재기 화면의 글. 어른(개발하는 쪽)만 보는 화면이라 한국어다 — 아이 화면의 글이 아니다 */
export const SAY = {
  title: 'Play 화면 속도 재기', done: '다 쟀습니다. 아래 표가 이 기기의 숫자입니다.', before: (n: number) => `화면 ${n}개를 차례로 띄웁니다. 약 ${Math.ceil((n * 7.5) / 60)}분 걸리고, 그동안 만지지 않고 두면 됩니다.`,
  start: '재기 시작', again: '다시 재기', heads: ['화면', '초당 장 수', '느린 장', '뜨는 시간', '배경', ''], none: '뜨지 않음', layers: (n: number) => `${n}겹`, seconds: (ms: number) => `${(ms / 1000).toFixed(1)}초`,
  note: '50장 이상이면 부드럽고, 30장 아래면 끊겨 보입니다. 느린 장은 가장 늦은 5%가 걸린 시간입니다. 배경은 화면을 거의 다 덮는 그림의 겹 수입니다. 움직이지 않는 겹을 합쳤으면 한둘입니다.', copy: '결과 복사', copied: '복사했습니다',
} as const
