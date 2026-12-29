// apps/web/src/app/kids/_data/start-finder-actions.ts
'use server'
// 처음 여는 아이의 시작 정하기(M7 17 · 개발에 넣음, 운영 여부 결정).
// ① 보호자가 「처음부터」 또는 「조금 아는 아이」를 고른다 ② 「조금 아는 아이」면 시작 섬 찾기(start-finder.ts) ③ 결과 섬(1~4, 꾸러미 안으로 맞춤)의 첫 레벨에 시작 위치를 놓는다.
// 쓰기: 기존 시작 위치 표(play_level_assignments) 한 행 · source='placement' · start_ordinal 은 play_expansion_write 와 같은 계산(그 레벨 첫 유닛의 첫 코스 차례).
// 표·함수를 바꾸지 않는다(스키마 변경 없음). 찾기 응답·놓친 수·점수는 저장하지 않는다 — 결과 섬(레벨) 하나만 남는다.
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { guardianClient, ownedChild, UUID } from './profiles'
import { loadPlayCatalog, playBundlesEnabled } from './bundle-server'
import type { PlayCatalog } from './bundles'
import { loadPlayExpansion, setPlayLevel } from './expansion-actions'
import type { PlayExpansionState } from './expansion'
import { islandOfLevel } from './unit-check'
import { buildStartFinder, clampStartIsland, gradeStartFinder, publicStartFinderItem, startFinderProgress, validLowerStart, playStartFinderEnabled, type PublicStartFinderItem } from './start-finder'

const errorMessage = '시작 위치를 저장하지 못했어요. 다시 시도해 주세요.'
export type PlayStartFinderView = { needed: boolean; bundleIslands: number; items: PublicStartFinderItem[] }

/** 문항 씨앗 — 같은 아이 · 같은 꾸러미 개정이면 같은 문항(서버가 채점 때 다시 만든다). */
const finderSeed = (childId: string, catalog: PlayCatalog) => `${childId}:${catalog.bundle?.id ?? 'static'}:${catalog.bundle?.revision ?? '0'}`
/** 시작 정하기가 아직인가 — 시작 위치 기록도, 옛 배치 기록도 없다(처음 여는 아이). */
const startNeeded = (state: PlayExpansionState) => state.available && !state.adjustments.length && !state.assessments.some(row => row.kind === 'placement')

export async function loadPlayStartFinder(childId: string): Promise<PlayStartFinderView> {
  if (!playBundlesEnabled() || !playStartFinderEnabled()) return { needed: false, bundleIslands: 0, items: [] }
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const [state, catalog] = await Promise.all([loadPlayExpansion(childId), loadPlayCatalog(childId)])
  return { needed: startNeeded(state), bundleIslands: catalog.islands.length, items: buildStartFinder(catalog, finderSeed(childId, catalog)).map(publicStartFinderItem) }
}

/** 응답마다 멈출 때인지만 알려 준다(맞음·틀림은 돌려주지 않는다). 아무것도 쓰지 않는다. */
export async function stepPlayStartFinder(childId: string, responses: unknown): Promise<{ stop: boolean }> {
  if (!playBundlesEnabled() || !playStartFinderEnabled()) throw new Error(errorMessage)
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const catalog = await loadPlayCatalog(childId)
  return startFinderProgress(buildStartFinder(catalog, finderSeed(childId, catalog)), responses)
}

/** 섬 번호(1부터) → 그 섬 첫 레벨과 시작 코스 차례(play_expansion_write 와 같은 계산). */
function islandStart(catalog: PlayCatalog, island: number): { levelId: string; ordinal: number } {
  const level = catalog.islands[island - 1]?.levels[0]
  const first = level ? catalog.units.find(unit => unit.id === level.unitIds[0])?.courseIds[0] : undefined
  const byUnit = level ? catalog.courses.findIndex(course => course.unitId === level.unitIds[0]) : -1
  const ordinal = byUnit >= 0 ? byUnit : first ? catalog.courses.findIndex(course => course.id === first) : -1
  if (!level || ordinal < 0) throw new Error(errorMessage)
  return { levelId: level.id, ordinal }
}

/**
 * 시작 정하기 저장. mode='fresh' 는 섬 1, mode='finder' 는 응답을 서버가 다시 채점해 섬을 정한다(클라이언트 결과를 믿지 않는다).
 * 한 번만 받는다(시작 위치 기록이 있으면 거절 — 같은 requestId 재전송은 저장된 것으로 본다). 아이에게 돌려주는 것은 다음 화면을 그릴 상태뿐이다.
 */
export async function submitPlayStart(childId: string, mode: 'fresh' | 'finder', responses: unknown, requestId: string): Promise<{ saved: true }> {
  if (!playBundlesEnabled() || !playStartFinderEnabled() || !UUID.test(requestId) || (mode !== 'fresh' && mode !== 'finder')) throw new Error(errorMessage)
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const [state, catalog] = await Promise.all([loadPlayExpansion(childId), loadPlayCatalog(childId)])
  if (state.adjustments.some(row => row.id === requestId && row.source === 'placement')) return { saved: true }
  if (!startNeeded(state)) throw new Error(errorMessage)
  const found = mode === 'fresh' ? 1 : gradeStartFinder(buildStartFinder(catalog, finderSeed(childId, catalog)), responses).island
  const { levelId, ordinal } = islandStart(catalog, clampStartIsland(found, catalog.islands.length))
  const service = createAdminClient() as unknown as SupabaseClient
  const { error } = await service.from('play_level_assignments').insert({ id: requestId, child_id: childId, guardian_id: guardianId, level_id: levelId, source: 'placement', start_ordinal: ordinal })
  if (error) throw new Error(errorMessage)
  const actual = await loadPlayExpansion(childId)
  if (!actual.adjustments.some(row => row.id === requestId && row.levelId === levelId && row.source === 'placement')) throw new Error(errorMessage)
  return { saved: true }
}

/**
 * 보호자 「시작 섬 낮추기」 — 지금 시작 섬보다 낮은 섬의 첫 레벨로만 옮긴다(올리기는 이 길로 못 한다).
 * 기존 보호자 레벨 옮기기(play_expansion_write 'level' · source='guardian')를 그대로 쓴다. 응답·완료 기록은 지우지 않는다.
 */
export async function lowerPlayStart(childId: string, island: number, requestId: string): Promise<PlayExpansionState> {
  if (!UUID.test(requestId)) throw new Error(errorMessage)
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const [state, catalog] = await Promise.all([loadPlayExpansion(childId), loadPlayCatalog(childId)])
  if (!state.available) throw new Error(errorMessage)
  if (state.adjustments.some(row => row.id === requestId)) return state
  const latest = state.adjustments.at(-1)
  const current = latest ? islandOfLevel(latest.levelId, catalog.islands) ?? 1 : 1
  if (!validLowerStart(current, island)) throw new Error(errorMessage)
  return setPlayLevel(childId, islandStart(catalog, island).levelId, requestId)
}
