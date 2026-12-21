// apps/web/src/lib/library/story/image-preloads.ts
import 'server-only'
import { classicArtUrl } from './classic-art'
import type { StoryReaderPageState } from './learner-types'

/** 현재 판본의 인증·권리 검사가 끝난 뒤에만 공개 Reader 파일을 먼저 읽는다.
 * 다음 회차, 미리보기, 개인 정보나 임의 외부 주소를 프리로드하지 않는다. */
export function storyImagePreloads(state: StoryReaderPageState, releaseKey: string): string[] {
  if (state.status !== 'ready' || !state.unit || state.unit.releaseKey !== releaseKey ||
      state.context.releaseKey !== releaseKey || state.unit.unitIndex !== state.context.unit.unitIndex) return []
  const { media, unitIndex } = state.unit
  if (!media || media.releaseKey !== releaseKey || media.unitIndex !== unitIndex) return []
  const urls = new Set<string>()
  for (const image of media.illustrations) {
    if (image.inherited && classicArtUrl(image.sha256) === image.url) urls.add(image.url)
  }
  return [...urls]
}
