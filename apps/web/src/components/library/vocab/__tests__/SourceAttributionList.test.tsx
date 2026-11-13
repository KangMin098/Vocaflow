// apps/web/src/components/library/vocab/__tests__/SourceAttributionList.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SourceAttributionList } from '../SourceAttributionList'
import type { SetAttribution } from '@/lib/library/vocab/attributions'

const base: SetAttribution = {
  title: 'Vocaflow 공용 사전 기반 자체 선정',
  author: 'Vocaflow',
  license: 'Vocaflow 자체 편집물',
  licenseUrl: null,
  url: null,
  modified: false,
  modificationNote: null,
  rightsStatus: 'confirmed',
  attributionText: null,
}
const html = (a: SetAttribution) => renderToString(<SourceAttributionList summary={{ reviewed: [a], unreviewedCount: 0 }} />)

describe('SourceAttributionList', () => {
  it('고지문(attribution_text)을 그대로 싣는다 — WordNet 고지 의무', () => {
    expect(html({ ...base, attributionText: '일부 관계어는 WordNet 3.1 에서 왔습니다.' })).toContain('일부 관계어는 WordNet 3.1 에서 왔습니다.')
  })

  it('가공 설명이 있으면 modified=false 여도 「원자료 그대로」라고 쓰지 않는다', () => {
    const out = html({ ...base, modificationNote: '선정 규칙으로 골랐습니다.' })
    expect(out).toContain('선정 규칙으로 골랐습니다.')
    expect(out).not.toContain('원자료 그대로')
  })

  it('설명 없이 modified=false 면 원자료 그대로', () => {
    expect(html(base)).toContain('원자료 그대로')
  })

  it('요약이 없으면 아무것도 그리지 않는다', () => {
    expect(renderToString(<SourceAttributionList summary={null} />)).toBe('')
  })

  it('동일조건변경허락 출처면 CC BY-SA 고지와 내려받기 링크를 싣는다', () => {
    const sa = { ...base, title: 'NGSL', license: 'CC BY-SA 4.0', rightsStatus: 'attribution_required_share_alike' as const }
    const out = renderToString(
      <SourceAttributionList summary={{ reviewed: [sa], unreviewedCount: 0 }} setId="00000000-0000-0000-0000-000000000001" />,
    )
    expect(out).toContain('https://creativecommons.org/licenses/by-sa/4.0/')
    expect(out).toContain('뜻·예문은 별도 저작물로 보아 이 라이선스에 포함하지 않습니다')
    expect(out).toContain('href="/api/vocab/00000000-0000-0000-0000-000000000001/wordlist"')
    expect(out).toContain('단어 목록 내려받기')
  })

  it('동일조건변경허락이 아니면 고지·링크가 없다', () => {
    const out = renderToString(<SourceAttributionList summary={{ reviewed: [base], unreviewedCount: 0 }} setId="x" />)
    expect(out).not.toContain('CC BY-SA 4.0')
    expect(out).not.toContain('/wordlist')
  })
})
