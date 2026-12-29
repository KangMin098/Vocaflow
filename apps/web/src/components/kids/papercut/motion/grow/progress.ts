// apps/web/src/components/kids/papercut/motion/grow/progress.ts
// 마친 유닛에서 자란 만큼을 다시 셈한다(새 저장 없음). 교과 표(CURRICULUM_UNITS)와 마친 유닛의 id 만 받는다.
import { meaningEntry } from '../registry'
import type { Growth } from './growth'
import { trickOf, type TrickWord } from './tricks'

export type UnitRow = { id: string; levelOrder: number; island: number; unitInLevel: number; newWords: readonly string[] }
/** 앞에서부터 빈틈없이 마친 데까지만 센다 — 건너뛴 레벨의 재주나 물건을 먼저 주지 않는다 */
export function growthOf(done: ReadonlySet<string>, table: readonly UnitRow[]): Growth {
  const full = (rows: readonly UnitRow[]) => rows.length > 0 && rows.every(u => done.has(u.id))
  let levelsDone = 0, islandsDone = 0
  while (levelsDone < 30 && full(table.filter(u => u.levelOrder === levelsDone + 1))) levelsDone++
  while (islandsDone < 6 && full(table.filter(u => u.island === islandsDone + 1))) islandsDone++
  return { islandsDone, levelsDone }
}
/** 그림 한 장의 주소, 또는 수업이 쓰는 그림판의 한 칸(KidsWord.picture) */
export type PlacePicture = string | { src: string; x: number; y: number; columns: number; rows: number }
export type PlaceWord = { word: string; picture: PlacePicture; /** 검증된 녹음만 */ audio?: string }
/** 마친 유닛 하나. floor 0~4 = 그 섬의 몇째 레벨(아래층부터). words = 놓을 만한 낱말을 좋은 차례로 — 화면이 앞에서부터 그림이 비지 않은 첫 낱말을 놓는다 */
export type PlaceItem = { unitId: string; floor: number; words: readonly PlaceWord[] }
/** 핍의 자리에 놓일 것: 그 섬에서 마친 유닛마다 배운 낱말 하나. 펠트 그림(주소 하나)이 있는 낱말이 그림판의 칸보다 먼저다 */
export function placeItems(island: number, done: ReadonlySet<string>, table: readonly UnitRow[], pictureOf: (word: string) => PlacePicture | null | undefined, audioOf?: (word: string, unitId: string) => string | undefined): PlaceItem[] {
  const rows = table.filter(u => u.island === island).sort((a, b) => a.levelOrder - b.levelOrder || a.unitInLevel - b.unitInLevel), low = rows[0]?.levelOrder ?? 1
  // 뜻 장면에 이미 있는 펠트 그림도 쓴다. 복습 유닛처럼 새 낱말이 없으면 그 레벨, 그 섬에서 먼저 배운 낱말에서 고른다
  const felt = (w: string) => { const p = meaningEntry(w)?.picture; return p && p !== 'word' ? p : null }, of = (us: readonly UnitRow[]): PlaceWord[] => us.flatMap(u => u.newWords.flatMap(word => { const given = pictureOf(word), picture = typeof given === 'string' ? given : felt(word) ?? given; return picture ? [{ word, picture, audio: audioOf?.(word, u.id) }] : [] })).sort((a, b) => Number(typeof a.picture !== 'string') - Number(typeof b.picture !== 'string'))
  return rows.filter(u => done.has(u.id)).map(u => ({ unitId: u.id, floor: u.levelOrder - low, words: [...of([u]), ...(u.unitInLevel === 6 || !u.newWords.length ? [...of(rows.filter(r => r.levelOrder === u.levelOrder && r.unitInLevel < u.unitInLevel)), ...of(rows.filter(r => r.levelOrder < u.levelOrder))] : [])] }))
}
/** 이 유닛이 레벨의 마지막이고 그 레벨에서 재주가 새로 생기면 그 낱말 */
export function trickAtEnd(levelOrder: number, unitInLevel: number): TrickWord | null { const t = unitInLevel === 6 ? trickOf(levelOrder) : null; return t?.fresh ? t.word : null }
