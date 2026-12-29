// apps/web/src/components/kids/papercut/motion/life/move-art.ts
// 몸짓 틀이 받는 그림. 앱이 장면 코드를 받기 전에 미리 데울 수 있게 장면과 떼어 둔다.
import type { MoveWord } from './parts'

export type MoveAssets = { pip: string; life: string; home: string; sky: string; field: string; machine: string; weather: string; meal: string; ball: string }
/** 그 낱말이 핍 · 들판 말고 더 쓰는 그림 */
export const MOVE_PROPS: Readonly<Record<MoveWord, readonly (keyof MoveAssets)[]>> = { walk: [], jump: [], swim: [], sing: [], climb: [], fall: [], cry: ['weather'], push: ['machine'], kick: ['ball'], catch: ['ball'], drink: ['meal'] }
export const moveArt = (A: MoveAssets, w: MoveWord): string[] => [A.life, A.pip, A.home, A.sky, A.field, ...MOVE_PROPS[w].map(k => A[k])]
