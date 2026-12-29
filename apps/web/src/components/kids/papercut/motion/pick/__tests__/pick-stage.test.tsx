import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { PaperScreenContext } from '../../../screen-context'
import { setGrowth } from '../../grow/growth'
import { PickStage, pickStageUrl } from '../PickStage'

afterEach(() => setGrowth({ islandsDone: 0, levelsDone: 0 }))
const draw = (screen: 'activity' | null, props = {}) => renderToStaticMarkup(createElement(PaperScreenContext.Provider, { value: screen }, createElement(PickStage, props)))
describe('고르기 무대', () => {
  it('종이 화면의 활동에서만 선다', () => { expect(draw(null)).toBe(''); expect(draw('activity')).toContain('aria-hidden="true"') })
  it('섬마다 제 무대, 벗어난 수는 끝 섬', () => { expect(pickStageUrl(4)).toContain('island4'); expect(pickStageUrl(9)).toContain('island6'); expect(pickStageUrl(NaN)).toContain('island1') })
  it('단추도 글도 두지 않는다 — 활동의 것만 누른다', () => { const html = draw('activity', { island: 6, tier: 3 }); expect(html).not.toMatch(/<button|tabindex/); expect(html.replace(/<[^>]*>/g, '')).toBe('') })
})
