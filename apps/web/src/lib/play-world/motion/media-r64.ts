// apps/web/src/lib/play-world/motion/media-r64.ts
// 64차 4A — 개발 Storage 에 올린 섬 여는 영상 6 · 효과 판 12 · 주인공 둘째 자세 판 12 · 큰 피규어 돌려 보기 2 의 주소.
// 목록(media-r64.json)은 scripts/play/r64-media.mjs plan 이 쓴다 — 손으로 고치지 않는다. PLAY_FRIENDS === '1' 아래에서만 쓰인다.
import raw from './media-r64.json'

type Fx = { sheet: string; frameCount: number; fps: number; loop: boolean; anchor: [number, number]; frameWidth: number; frameHeight: number; columns: number; mode: string }
type Atlas2 = { sheet: string; /** 자세 → [판 x, y, w, h, 544×632 캔버스 안의 x, y] */ frames: Record<string, number[]> }
const M = raw as unknown as {
  image: { bucket: string; prefix: string }; video: { bucket: string; prefix: string }; objects: Record<string, number>
  videos: Record<string, { video: string; poster: string }>; fx: Record<string, Fx>; atlas2: Record<string, Atlas2>; spins: string[]
}
const BASE = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public'
const img = (key: string) => `${BASE}/${M.image.bucket}/${M.image.prefix}/${key}`
const vid = (key: string) => `${BASE}/${M.video.bucket}/${M.video.prefix}/${key}`

/** 섬 n 을 처음 들어설 때 트는 8초 영상과 그 첫 정지 그림. 없으면 null */
export function islandOpening(island: number): { video: string; poster: string } | null {
  const v = M.videos[String(island)]; return v ? { video: vid(v.video), poster: img(v.poster) } : null
}
export const FX_NAMES: readonly string[] = Object.keys(M.fx)
/** 효과 하나의 판 주소와 재생 값(256 칸 · 가로 columns 칸 · fps). drawFx 규칙은 play-codex-out/fx/README */
export function fxOf(name: string): (Fx & { url: string }) | null { const f = M.fx[name]; return f ? { ...f, url: img(f.sheet) } : null }
export const fxUrls = (): string[] => FX_NAMES.map(n => img(M.fx[n].sheet))
/** 벌(kit-1 …)의 둘째 자세 판. 첫 판과 같은 544×632 캔버스 · 발 (272,614) */
export function atlas2Of(kit: string): (Atlas2 & { url: string }) | null { const a = M.atlas2[kit]; return a ? { ...a, url: img(a.sheet) } : null }
/** 큰 피규어(pip-scene · tug-scene)의 여덟 장 이은 돌려 보기 판 */
export const bigSpinUrl = (id: string): string | null => (M.spins.includes(id) ? img(`goods/${id}-spin.webp`) : null)
/** 올린 주소의 바이트(모르면 0) */
export const r64UrlBytes = (url: string): number => (url.startsWith(BASE + '/') ? M.objects[url.slice(BASE.length + 1).replace(`${M.image.prefix}/`, '').replace(`${M.video.prefix}/`, '')] ?? 0 : 0)
export const r64Bytes = (): number => Object.values(M.objects).reduce((a, b) => a + b, 0)
