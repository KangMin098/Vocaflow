// apps/web/src/lib/reader/scene-motion.ts
export type MotionPoint = readonly [number, number]
export type MotionRect = readonly [number, number, number, number]
export interface IllustrationMotionLayer {
  kind: 'wind' | 'water' | 'warmth'
  polygon: readonly MotionPoint[]
  /** Displacement as a fraction of the source image, independent of screen size. */
  amplitude: readonly [number, number]
  cycles: number
  feather: number
}
export interface IllustrationMotionSpec {
  id: string
  label: string
  replayLabel: string
  description: string
  durationMs: number
  layers: readonly IllustrationMotionLayer[]
  /** Faces, lettering and other details which must remain pixel-stable. */
  protectedAreas: readonly MotionRect[]
}

export interface ReaderIllustration {
  idx: number
  url: string
  alt?: string
  motion?: IllustrationMotionSpec
}

export function imagePlacement(width: number, height: number, sourceWidth: number, sourceHeight: number, fit: 'cover' | 'contain', position = 'center') {
  if ([width, height, sourceWidth, sourceHeight].some(value => !Number.isFinite(value) || value <= 0)) return null
  const scale = (fit === 'contain' ? Math.min : Math.max)(width / sourceWidth, height / sourceHeight)
  const parts = position.split(/\s+/)
  const fraction = (value: string | undefined) => value === 'left' || value === 'top' ? 0 : value === 'right' || value === 'bottom' ? 1 : value?.endsWith('%') ? Math.max(0, Math.min(1, parseFloat(value) / 100)) : .5
  return { left: (width - sourceWidth * scale) * fraction(parts[0]), top: (height - sourceHeight * scale) * fraction(parts[1]), width: sourceWidth * scale, height: sourceHeight * scale }
}

export function motionEnvelope(progress: number) {
  if (!Number.isFinite(progress) || progress <= 0 || progress >= 1) return 0
  return Math.sin(Math.PI * progress) ** 2
}

export function layerDisplacement(layer: IllustrationMotionLayer, progress: number, row: number): MotionPoint {
  const envelope = motionEnvelope(progress)
  if (!envelope) return [0, 0]
  const phase = progress * Math.PI * 2 * layer.cycles
  const wave = Math.sin(row * (layer.kind === 'water' ? 52 : 9) - phase)
  return [layer.amplitude[0] * envelope * wave, layer.amplitude[1] * envelope * Math.cos(row * 15 + phase)]
}

export function validMotionSpec(value: unknown): value is IllustrationMotionSpec {
  if (!value || typeof value !== 'object') return false
  const spec = value as IllustrationMotionSpec
  return typeof spec.id === 'string' && spec.id.length > 0 && spec.id.length <= 100 &&
    [spec.label, spec.replayLabel, spec.description].every(text => typeof text === 'string' && text.length > 0 && text.length <= 500) &&
    Array.isArray(spec.layers) && spec.layers.length > 0 && spec.layers.length <= 4 && Number.isFinite(spec.durationMs) && spec.durationMs >= 300 && spec.durationMs <= 5000 &&
    spec.layers.every(layer => layer && ['wind', 'water', 'warmth'].includes(layer.kind) && Array.isArray(layer.polygon) && layer.polygon.length >= 3 && layer.polygon.length <= 32 &&
      layer.polygon.every((point: MotionPoint) => Array.isArray(point) && point.length === 2 && point.every((value: number) => Number.isFinite(value) && value >= 0 && value <= 1)) &&
      Array.isArray(layer.amplitude) && layer.amplitude.length === 2 && layer.amplitude.every((value: number) => Number.isFinite(value) && Math.abs(value) <= .04) &&
      Number.isFinite(layer.cycles) && layer.cycles > 0 && layer.cycles <= 5 && Number.isFinite(layer.feather) && layer.feather >= 0 && layer.feather <= .04) &&
    Array.isArray(spec.protectedAreas) && spec.protectedAreas.length <= 20 && spec.protectedAreas.every(rect => Array.isArray(rect) && rect.length === 4 && rect.every(value => Number.isFinite(value) && value >= 0 && value <= 1) && rect[0] < rect[2] && rect[1] < rect[3])
}

export const SCARLET_LAB_MOTION: IllustrationMotionSpec = {
  id: 'scarlet-laboratory', label: '실험실 보기', replayLabel: '실험실 다시 보기',
  description: '시험관의 유리와 실험실 등불이 짧게 움직인 뒤 원래 그림으로 돌아옵니다.', durationMs: 4000,
  layers: [
    { kind: 'water', polygon: [[.402, .315], [.421, .315], [.429, .378], [.408, .38]], amplitude: [.002, .003], cycles: 2, feather: .003 },
    { kind: 'warmth', polygon: [[.548, .072], [.659, .072], [.669, .132], [.61, .153], [.557, .126]], amplitude: [.002, .003], cycles: 2, feather: .014 },
  ],
  protectedAreas: [[.0, .18, .27, .39], [.26, .16, .55, .30], [.65, .15, 1, .37]],
}

export const TREASURE_SEA_MOTION: IllustrationMotionSpec = {
  id: 'treasure-sea', label: '물결 보기', replayLabel: '물결 다시 보기',
  description: '배와 섬은 그대로 두고 바다의 물결만 흐릅니다.', durationMs: 4000,
  layers: [
    { kind: 'water', polygon: [[0, .635], [.12, .635], [.18, .68], [.31, .70], [.40, .615], [.78, .61], [.90, .65], [.72, .72], [.55, .77], [.31, .79], [.12, .77], [0, .735]], amplitude: [.016, .002], cycles: 2, feather: .012 },
  ],
  protectedAreas: [[0, 0, 1, .40], [0, .91, 1, 1], [.12, .43, .405, .68], [.73, .69, 1, .90]],
}

export const JUNGLE_LEAVES_MOTION: IllustrationMotionSpec = {
  id: 'jungle-leaves', label: '나뭇잎 보기', replayLabel: '나뭇잎 다시 보기',
  description: '동물과 글자는 그대로 두고 앞쪽 나뭇잎과 덩굴이 바람에 흔들립니다.', durationMs: 4000,
  layers: [
    { kind: 'wind', polygon: [[.65, .72], [.75, .685], [.97, .68], [1, .77], [1, .91], [.76, .91], [.60, .88], [.59, .81]], amplitude: [.014, .003], cycles: 1.5, feather: .012 },
    { kind: 'wind', polygon: [[.51, .45], [.65, .46], [.68, .53], [.63, .63], [.56, .62], [.54, .55]], amplitude: [.009, .002], cycles: 1.2, feather: .008 },
  ],
  protectedAreas: [[0, 0, 1, .28], [0, .915, 1, 1], [.16, .23, .97, .45], [.67, .635, .91, .735], [.08, .70, .57, .87]],
}

/** Profiles are tied to reviewed artwork, never guessed from a book's genre or title. */
export const MOTION_ARTWORK_SAMPLES = [
  { title: '보물섬', source: '/images/catalog-artwork/treasure-island-20261111.webp', alt: '섬을 향해 항해하는 범선과 청록색 바다', spec: TREASURE_SEA_MOTION },
  { title: '정글북', source: '/images/catalog-artwork/the-jungle-book-20261115.webp', alt: '정글의 돌다리에 누운 흑표범과 앞쪽 식물', spec: JUNGLE_LEAVES_MOTION },
  { title: '주홍색 연구', source: '/reading-illustrations/scarlet/p16-v2-720.webp', alt: '실험실에서 시험관을 든 홈스', spec: SCARLET_LAB_MOTION },
] as const

export function motionForArtwork(source: string): IllustrationMotionSpec | undefined {
  return MOTION_ARTWORK_SAMPLES.find(sample => sample.source === source)?.spec
}
