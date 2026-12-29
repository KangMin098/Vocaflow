// 종이 결의 약속을 보는 시험이 쓴다: 새 주인공의 그림을 모두 벗긴다(그 파일 안에서만)
import { beforeAll } from 'vitest'
import { WHOS } from '../../grow/cast'
import { wearLayered } from '../layered-art'
export const paperOnly = (): void => { beforeAll(() => { for (const w of WHOS) wearLayered(w, null) }) }
