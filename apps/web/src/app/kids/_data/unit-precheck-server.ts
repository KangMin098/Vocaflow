// apps/web/src/app/kids/_data/unit-precheck-server.ts
// 들머리 확인 묶음 읽기(서버 전용) — 정답이 든 묶음 파일(lib/play-factory/precheck/island23-precheck.json)은 이 모듈만 읽는다.
// 기능 플래그 기본 꺼짐(unitPrecheckEnabled). 꺼져 있으면 묶음을 보지 않고 null — 지금처럼 catalog.unitChecks 경로만.
import 'server-only'
import bundle from '@/lib/play-factory/precheck/island23-precheck.json'
import type { PrecheckMedia, PrecheckScreenItem, UnitPrecheck } from '@/lib/play-factory/unit-precheck'
import { releaseEnvFromProcess, type ReleaseEnv } from '@/lib/play-factory/dev-release'
import { NO_PRECHECK_MEDIA, precheckScreen, precheckUnitFor, unitPrecheckEnabled } from './unit-precheck'

export interface UnitPrecheckDue { unitId: string; unit: UnitPrecheck; screen: { unit_id: string; items: PrecheckScreenItem[] } }

/**
 * 이 유닛의 들머리 확인(정답 포함 unit 은 서버 판정용, screen 만 화면으로). 꺼져 있거나 문항·주소가 없으면 null.
 * media 는 낱말이 드러나지 않는 소리·그림 주소를 주는 쪽 — 아직 없다(NO_PRECHECK_MEDIA).
 */
export function loadUnitPrecheck(unitId: string, options: { env?: Record<string, string | undefined>; release?: ReleaseEnv; media?: PrecheckMedia } = {}): UnitPrecheckDue | null {
  if (!unitPrecheckEnabled(options.env ?? process.env)) return null
  const unit = precheckUnitFor(bundle, unitId, options.release ?? releaseEnvFromProcess())
  if (!unit) return null
  const screen = precheckScreen(unit, options.media ?? NO_PRECHECK_MEDIA)
  return screen ? { unitId, unit, screen } : null
}
