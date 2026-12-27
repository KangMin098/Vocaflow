// apps/web/src/app/kids/_data/motion-server.ts
// 움직임 공장 부품(전환 · 한 번 더 · 보는 이야기)을 하루 흐름에 놓을지 — KIDS_CURRICULUM_ENABLED · PLAY_BUNDLES_ENABLED 와 같은 꼴.
// 꺼져 있으면(값이 정확히 '1' 이 아니면) 코스 스냅샷에 motion 키 자체를 넣지 않는다 — 화면이 지금과 같다.
import 'server-only'
import { gateOffered, type PlayMotionView } from '@/lib/play-content/motion-places'
import { loadPlayCatalog } from './bundle-server'

export function playMotionEnabled(env: Record<string, string | undefined> = process.env): boolean { return env.PLAY_MOTION_ENABLED === '1' }

/**
 * 보는 이야기 mp4 를 둔 곳(끝의 / 없이). 움직임이 꺼져 있거나 값이 없으면 null — 그때 보는 이야기는 아무것도 그리지 않는다.
 * 값의 꼴 검사는 watchStoryUrl 이 한다.
 */
export function playStoryVideoBase(env: Record<string, string | undefined> = process.env): string | null {
  if (!playMotionEnabled(env)) return null
  return env.PLAY_STORY_VIDEO_BASE?.trim() || null
}

/** 코스 화면 움직임 설정. 꾸러미를 못 읽으면 한 번 더를 권하지 않는다(코스는 그대로 열린다) */
export async function loadPlayMotionView(childId: string, completedCourseIds: readonly string[], courseId: string): Promise<PlayMotionView> {
  const catalog = await loadPlayCatalog(childId).catch(() => null)
  return { gate: !!catalog && gateOffered(catalog.units, completedCourseIds, courseId) }
}
