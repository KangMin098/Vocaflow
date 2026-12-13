// apps/web/src/lib/play-video-sources/__tests__/model.test.ts
import { describe, expect, it } from 'vitest'

import {
  approvalIsCurrent,
  decide,
  draftAttribution,
  evaluateGates,
  normalizeCandidateInput,
  onMediaHost,
  onOfficialDomain,
  statusAfterEdit,
  type CandidateInput,
  type CandidateStatus,
  type DecisionContext,
  type NormalizedInput,
} from '../model'
import { PLAY_VIDEO_SOURCES, PLAY_VIDEO_SOURCE_IDS, type PlayVideoSourceId } from '../registry'

const CREATOR = '11111111-1111-4111-8111-111111111111'
const REVIEWER = '22222222-2222-4222-8222-222222222222'
const SHA = 'a'.repeat(64)

function allChecks(sourceId: PlayVideoSourceId): Record<string, boolean> {
  return Object.fromEntries(PLAY_VIDEO_SOURCES[sourceId].rightsChecks.map(c => [c.id, true]))
}

function pexelsInput(change: Partial<CandidateInput> = {}): CandidateInput {
  return {
    sourceId: 'pexels',
    externalId: 'pexels-surfing-123',
    title: '  Surfing at sunset  ',
    series: 'Word in Action',
    url: 'https://www.pexels.com/video/surfing-123/',
    mediaKind: 'video',
    useMode: 'footage',
    durationSec: 14,
    license: 'Pexels-License',
    licenseEvidenceUrl: 'https://www.pexels.com/license/',
    attribution: 'Video from Pexels (https://www.pexels.com/video/surfing-123/).',
    rightsChecks: allChecks('pexels'),
    ageBand: 'kids',
    kidFit: 'fit',
    vLevel: 0,
    words: ['surf', 'wave'],
    note: null,
    ...change,
  }
}

function blenderInput(change: Partial<CandidateInput> = {}): CandidateInput {
  return {
    sourceId: 'blender',
    externalId: 'blender-spring',
    title: 'Spring',
    url: 'https://studio.blender.org/films/spring/',
    mediaKind: 'video',
    useMode: 'overlay',
    durationSec: 464,
    license: 'CC-BY-4.0',
    licenseEvidenceUrl: 'https://studio.blender.org/films/spring/',
    attribution: draftAttribution('blender', 'Spring', 'https://studio.blender.org/films/spring/'),
    rightsChecks: allChecks('blender'),
    ageBand: 'kids',
    kidFit: 'fit',
    vLevel: 1,
    words: ['spring', 'forest'],
    ...change,
  }
}

function ctx(status: CandidateStatus, change: Partial<NormalizedInput> = {}, actorId = REVIEWER, reason?: string | null): DecisionContext {
  return {
    actorId,
    reason,
    current: { ...normalizeCandidateInput(pexelsInput()), ...change, status, createdBy: CREATOR, approvedSha256: status === 'approved' ? SHA : null, rightsSha256: SHA },
  }
}

describe('normalizeCandidateInput', () => {
  it('trims text, lowercases IDs and words, deduplicates words and keeps only checked rights', () => {
    const n = normalizeCandidateInput(pexelsInput({ externalId: ' PEXELS-Surfing-123 ', words: ['Surf', 'surf', ' WAVE '], rightsChecks: { ...allChecks('pexels'), px_brands: false }, note: '   ', series: '' }))
    expect(n.title).toBe('Surfing at sunset')
    expect(n.externalId).toBe('pexels-surfing-123')
    expect(n.words).toEqual(['surf', 'wave'])
    expect(n.rightsChecks).not.toHaveProperty('px_brands')
    expect(Object.keys(n.rightsChecks)).toHaveLength(PLAY_VIDEO_SOURCES.pexels.rightsChecks.length - 1)
    expect(n.note).toBeNull()
    expect(n.series).toBeNull()
    expect(n.kidFit).toBe('fit')
  })

  it('defaults optional fields', () => {
    const n = normalizeCandidateInput(pexelsInput({ series: undefined, durationSec: undefined, ageBand: undefined, kidFit: undefined, vLevel: undefined, words: undefined, rightsChecks: undefined, note: undefined }))
    expect(n).toMatchObject({ series: null, durationSec: null, ageBand: null, kidFit: 'unjudged', vLevel: null, words: [], rightsChecks: {}, note: null })
  })

  it.each(['youtube', '', '__proto__', 'toString', 'constructor'])('rejects unknown source %j', sourceId => {
    expect(() => normalizeCandidateInput(pexelsInput({ sourceId }))).toThrow('지원하지 않는 원천')
  })

  it('rejects a missing input object', () => {
    expect(() => normalizeCandidateInput(null as unknown as CandidateInput)).toThrow('후보 입력이 필요합니다')
  })

  it.each(['as_is', 'overlay', 'remake'])('rejects pexels use mode %s (footage only)', useMode => {
    expect(() => normalizeCandidateInput(pexelsInput({ useMode }))).toThrow('이 방식으로 쓸 수 없습니다')
  })

  it.each([['storyweaver', 'overlay'], ['bookdash', 'as_is'], ['smithsonian', 'as_is'], ['blender', 'footage'], ['voa', 'remake']] as const)('rejects %s use mode %s', (sourceId, useMode) => {
    const media = PLAY_VIDEO_SOURCES[sourceId].mediaKinds[0]
    expect(() => normalizeCandidateInput(pexelsInput({ sourceId, useMode, mediaKind: media }))).toThrow('이 방식으로 쓸 수 없습니다')
  })

  it.each(['book', 'audio', 'film'])('rejects pexels media kind %s', mediaKind => {
    expect(() => normalizeCandidateInput(pexelsInput({ mediaKind }))).toThrow('받을 수 없는 자료 종류')
  })

  it.each([
    ['http', 'http://www.pexels.com/video/surfing-123/', 'https 주소'],
    ['credentials', 'https://user:pass@www.pexels.com/video/1/', 'https 주소'],
    ['ftp', 'ftp://www.pexels.com/video/surfing/', 'https 주소'],
    ['garbage', 'not a url at all', '올바른 주소가 아닙니다'],
    ['too short', 'https://a', '12~600자'],
  ])('rejects %s media URL', (_, url, message) => {
    expect(() => normalizeCandidateInput(pexelsInput({ url }))).toThrow(message)
  })

  it('rejects http license evidence', () => {
    expect(() => normalizeCandidateInput(pexelsInput({ licenseEvidenceUrl: 'http://www.pexels.com/license/' }))).toThrow('https 주소')
  })

  it('accepts an off-domain https URL at normalize time but the rights gate reports it', () => {
    const n = normalizeCandidateInput(pexelsInput({ url: 'https://evilpexels.com/video/1/', licenseEvidenceUrl: 'https://pexels.com.evil.io/license/' }))
    const gates = evaluateGates(n)
    expect(gates.rights.ok).toBe(false)
    expect(gates.rights.issues).toEqual(expect.arrayContaining(['자료 주소가 공식 도메인이 아님', '라이선스 근거가 공식 도메인 주소가 아님']))
  })

  it.each(['Bad ID!', '-leading', 'a'.repeat(121), 'has space', 'slash/id'])('rejects external ID %j', externalId => {
    expect(() => normalizeCandidateInput(pexelsInput({ externalId }))).toThrow()
  })

  it.each([
    ['digits', ['123']],
    ['non-string', [42 as unknown as string]],
    ['empty', ['']],
    ['korean', ['파도']],
    ['too long', ['a'.repeat(41)]],
    ['21 words', Array.from({ length: 21 }, (_, i) => `word${'a'.repeat(i)}`.replace(/\d/g, ''))],
  ])('rejects Play words: %s', (_, words) => {
    expect(() => normalizeCandidateInput(pexelsInput({ words }))).toThrow('Play 낱말')
  })

  it('accepts 20 distinct words with apostrophe, hyphen and space', () => {
    const words = Array.from({ length: 17 }, (_, i) => `w${'a'.repeat(i)}`).concat(["don't", 'ice-cream', 'ice cream'])
    expect(normalizeCandidateInput(pexelsInput({ words })).words).toHaveLength(20)
  })

  it('rejects a rights check that belongs to another source', () => {
    expect(() => normalizeCandidateInput(pexelsInput({ rightsChecks: { voa_own: true } }))).toThrow('권리 확인 항목이 아닙니다')
  })

  it('rejects a non-boolean rights check value', () => {
    expect(() => normalizeCandidateInput(pexelsInput({ rightsChecks: { license_page: 'yes' as unknown as boolean } }))).toThrow('예/아니오')
  })

  it.each([0, -1, 1.5, 21601, Number.NaN])('rejects duration %s', durationSec => {
    expect(() => normalizeCandidateInput(pexelsInput({ durationSec }))).toThrow('길이(초)')
  })

  it.each([-1, 12, 0.5])('rejects V-Level %s', vLevel => {
    expect(() => normalizeCandidateInput(pexelsInput({ vLevel }))).toThrow('V-Level')
  })

  it('rejects unknown age band and kid fit', () => {
    expect(() => normalizeCandidateInput(pexelsInput({ ageBand: 'baby' }))).toThrow('연령대')
    expect(() => normalizeCandidateInput(pexelsInput({ kidFit: 'maybe' }))).toThrow('아이 적합 판정')
  })

  it('rejects empty title and too-short license', () => {
    expect(() => normalizeCandidateInput(pexelsInput({ title: '   ' }))).toThrow('제목')
    expect(() => normalizeCandidateInput(pexelsInput({ license: 'x' }))).toThrow('라이선스')
  })

  it('rejects oversize note and attribution', () => {
    expect(() => normalizeCandidateInput(pexelsInput({ note: 'n'.repeat(2001) }))).toThrow('메모')
    expect(() => normalizeCandidateInput(pexelsInput({ attribution: 'a'.repeat(601) }))).toThrow('출처 표기')
  })
})

describe('evaluateGates', () => {
  it('passes both gates only when every condition holds', () => {
    expect(evaluateGates(normalizeCandidateInput(pexelsInput()))).toEqual({ rights: { ok: true, issues: [] }, kids: { ok: true, issues: [] } })
    expect(evaluateGates(normalizeCandidateInput(blenderInput()))).toEqual({ rights: { ok: true, issues: [] }, kids: { ok: true, issues: [] } })
  })

  it('counts each missing rights check', () => {
    const checks = allChecks('pexels'); delete checks.license_page; delete checks.px_people
    expect(evaluateGates(normalizeCandidateInput(pexelsInput({ rightsChecks: checks }))).rights.issues).toEqual(['권리 확인 2개 남음'])
  })

  it('rejects a license the source does not allow', () => {
    expect(evaluateGates(normalizeCandidateInput(blenderInput({ license: 'CC-BY-NC-4.0' }))).rights.issues).toEqual(['허용 라이선스가 아님(CC-BY-4.0·CC-BY-3.0·CC-BY-2.5)'])
  })

  it('requires official-domain media and evidence URLs', () => {
    const report = evaluateGates(normalizeCandidateInput(blenderInput({ url: 'https://www.youtube.com/watch?v=spring', licenseEvidenceUrl: 'https://example.com/license' })))
    expect(report.rights.issues).toEqual(['라이선스 근거가 공식 도메인 주소가 아님', '자료 주소가 공식 도메인이 아님'])
  })

  it('requires attribution text where the source requires it, not where it does not', () => {
    expect(evaluateGates(normalizeCandidateInput(blenderInput({ attribution: 'short' }))).rights.issues).toEqual(['출처 표기 문구 필요'])
    expect(evaluateGates(normalizeCandidateInput(blenderInput({ attribution: '' }))).rights.issues).toEqual(['출처 표기 문구 필요'])
    expect(evaluateGates(normalizeCandidateInput(pexelsInput({ attribution: '' }))).rights.ok).toBe(true)
  })

  it('flags a use mode the policy does not allow even if it bypassed normalize', () => {
    const forged = { ...normalizeCandidateInput(pexelsInput()), useMode: 'as_is' as const }
    expect(evaluateGates(forged).rights.issues).toEqual(['허용되지 않은 활용 방식'])
  })

  it.each([
    [{ ageBand: 'teen' }, '연령대 kids 판정 필요'],
    [{ ageBand: null }, '연령대 kids 판정 필요'],
    [{ kidFit: 'unjudged' }, '아이 적합성 판정 필요'],
    [{ kidFit: 'unfit' }, '아이 부적합 판정'],
    [{ vLevel: null }, 'V-Level 판정 필요'],
    [{ words: [] }, 'Play 핵심 낱말 연결 필요'],
    [{ durationSec: null }, '영상 길이 필요'],
  ] as const)('kids gate reports %j', (change, issue) => {
    const report = evaluateGates(normalizeCandidateInput(pexelsInput(change as Partial<CandidateInput>)))
    expect(report.rights.ok).toBe(true)
    expect(report.kids).toEqual({ ok: false, issues: [issue] })
  })

  it('does not require a duration for non-video media', () => {
    expect(evaluateGates(normalizeCandidateInput(pexelsInput({ mediaKind: 'image', durationSec: null }))).kids.ok).toBe(true)
  })

  it('accepts V-Level 0 as a judged level', () => {
    expect(evaluateGates(normalizeCandidateInput(pexelsInput({ vLevel: 0 }))).kids.ok).toBe(true)
  })
})

describe('decide', () => {
  it('screen: candidate → rights_ok, allowed for the creator', () => {
    expect(decide('screen', ctx('candidate', {}, CREATOR))).toEqual({ status: 'rights_ok', reviewedBy: null, approvedSha256: null, decisionReason: null })
  })

  it('screen: refuses when the rights gate fails, listing the issue', () => {
    expect(() => decide('screen', ctx('candidate', { rightsChecks: {} }))).toThrow('권리 관문 미통과: 권리 확인')
  })

  it.each(['rights_ok', 'approved', 'held', 'rejected'] as const)('screen: refuses from %s', status => {
    expect(() => decide('screen', ctx(status))).toThrow('후보 상태에서만')
  })

  it('approve: the creator can never approve their own candidate', () => {
    expect(() => decide('approve', ctx('rights_ok', {}, CREATOR))).toThrow('등록자는 승인할 수 없습니다')
  })

  it('approve: a different reviewer binds approval to the current fingerprint', () => {
    expect(decide('approve', ctx('rights_ok', {}, REVIEWER, '  좋아요  '))).toEqual({ status: 'approved', reviewedBy: REVIEWER, approvedSha256: SHA, decisionReason: '좋아요' })
    expect(decide('approve', ctx('rights_ok')).decisionReason).toBeNull()
  })

  it.each(['candidate', 'approved', 'held', 'rejected'] as const)('approve: refuses from %s', status => {
    expect(() => decide('approve', ctx(status))).toThrow('권리 통과 상태에서만')
  })

  it('approve: rechecks both gates', () => {
    expect(() => decide('approve', ctx('rights_ok', { licenseEvidenceUrl: 'https://example.com/x/' }))).toThrow('권리 관문 미통과')
    expect(() => decide('approve', ctx('rights_ok', { kidFit: 'unjudged' }))).toThrow('아이 관문 미통과: 아이 적합성 판정 필요')
  })

  it.each(['hold', 'reject'] as const)('%s: requires a 10~2000 character reason', action => {
    expect(() => decide(action, ctx('candidate', {}, REVIEWER, '짧음'))).toThrow('사유는 10~2000자')
    expect(() => decide(action, ctx('candidate', {}, REVIEWER, null))).toThrow('사유는 10~2000자')
    expect(() => decide(action, ctx('candidate', {}, REVIEWER, 'x'.repeat(2001)))).toThrow('사유는 10~2000자')
    expect(() => decide(action, ctx('candidate', {}, REVIEWER, '          '))).toThrow('사유는 10~2000자')
  })

  it.each([['hold', 'held'], ['reject', 'rejected']] as const)('%s: candidate or rights_ok → %s with reviewer and reason', (action, status) => {
    for (const from of ['candidate', 'rights_ok'] as const) {
      expect(decide(action, ctx(from, {}, CREATOR, '배경 음악 권리 확인 필요'))).toEqual({ status, reviewedBy: CREATOR, approvedSha256: null, decisionReason: '배경 음악 권리 확인 필요' })
    }
  })

  it.each(['approved', 'held', 'rejected'] as const)('hold/reject: refuses from %s', status => {
    expect(() => decide('hold', ctx(status, {}, REVIEWER, '열 글자 이상 사유입니다'))).toThrow('후보·권리 통과 상태에서만')
    expect(() => decide('reject', ctx(status, {}, REVIEWER, '열 글자 이상 사유입니다'))).toThrow('후보·권리 통과 상태에서만')
  })

  it.each(['approved', 'held', 'rejected'] as const)('reopen: %s → candidate and clears the approval record', status => {
    expect(decide('reopen', ctx(status, {}, REVIEWER, '원천 라이선스 개정으로 재판정'))).toEqual({ status: 'candidate', reviewedBy: null, approvedSha256: null, decisionReason: '원천 라이선스 개정으로 재판정' })
  })

  it('reopen: requires a reason and refuses for live reviews', () => {
    expect(() => decide('reopen', ctx('approved', {}, REVIEWER, '짧음'))).toThrow('사유는 10~2000자')
    expect(() => decide('reopen', ctx('candidate', {}, REVIEWER, '열 글자 이상 사유입니다'))).toThrow('이미 검토 중')
    expect(() => decide('reopen', ctx('rights_ok', {}, REVIEWER, '열 글자 이상 사유입니다'))).toThrow('이미 검토 중')
  })

  it('rejects an unknown action', () => {
    expect(() => decide('publish' as never, ctx('candidate'))).toThrow('알 수 없는 판정')
  })
})

describe('statusAfterEdit', () => {
  it('keeps status when the fingerprint is unchanged', () => {
    for (const status of ['candidate', 'rights_ok', 'approved'] as const) expect(statusAfterEdit({ status, rightsSha256: SHA }, SHA)).toBe(status)
  })
  it('returns to candidate when the fingerprint changes', () => {
    for (const status of ['candidate', 'rights_ok', 'approved'] as const) expect(statusAfterEdit({ status, rightsSha256: SHA }, 'b'.repeat(64))).toBe('candidate')
  })
  it.each(['held', 'rejected'] as const)('refuses to edit %s before reopening', status => {
    expect(() => statusAfterEdit({ status, rightsSha256: SHA }, SHA)).toThrow('재개한 뒤')
  })
})

describe('approvalIsCurrent', () => {
  it('is true only for an approval bound to the current fingerprint', () => {
    expect(approvalIsCurrent({ status: 'approved', approvedSha256: SHA, rightsSha256: SHA })).toBe(true)
    expect(approvalIsCurrent({ status: 'approved', approvedSha256: SHA, rightsSha256: 'b'.repeat(64) })).toBe(false)
    expect(approvalIsCurrent({ status: 'approved', approvedSha256: null, rightsSha256: SHA })).toBe(false)
    expect(approvalIsCurrent({ status: 'approved', approvedSha256: '', rightsSha256: '' })).toBe(false)
    expect(approvalIsCurrent({ status: 'rights_ok', approvedSha256: SHA, rightsSha256: SHA })).toBe(false)
  })
})

describe('onOfficialDomain', () => {
  it.each([
    ['https://www.pexels.com/video/1/', true],
    ['https://pexels.com/license/', true],
    ['https://videos.pexels.com/x.mp4', true],
    ['https://WWW.PEXELS.COM/video/1/', true],
    ['https://evilpexels.com/video/1/', false],
    ['https://pexels.com.evil.io/video/1/', false],
    ['https://pexels.co/video/1/', false],
    ['http://www.pexels.com/video/1/', false],
    ['https://user:pw@www.pexels.com/video/1/', false],
    ['not a url', false],
  ])('pexels %s → %s', (url, expected) => {
    expect(onOfficialDomain('pexels', url)).toBe(expected)
  })

  it('accepts every registered domain for its own source only', () => {
    for (const id of PLAY_VIDEO_SOURCE_IDS) {
      for (const domain of PLAY_VIDEO_SOURCES[id].domains) {
        expect(onOfficialDomain(id, `https://${domain}/item`)).toBe(true)
        expect(onOfficialDomain(id, `https://cdn.${domain}/item`)).toBe(true)
      }
    }
    expect(onOfficialDomain('nasa', 'https://studio.blender.org/films/spring/')).toBe(false)
  })
})

describe('onMediaHost', () => {
  it('accepts official domains and the exact registered media host only', () => {
    const cdn = 'https://voa-video-ns.akamaized.net/pangeavideo/2022/07/1/10/x_720p.mp4?cb=1'
    expect(onMediaHost('voa', cdn)).toBe(true)
    expect(onMediaHost('voa', 'https://learningenglish.voanews.com/a/1.html')).toBe(true)
    expect(onMediaHost('voa', 'https://other.akamaized.net/x.mp4')).toBe(false)
    expect(onMediaHost('voa', 'https://x.voa-video-ns.akamaized.net/x.mp4')).toBe(false)
    expect(onMediaHost('voa', 'http://voa-video-ns.akamaized.net/x.mp4')).toBe(false)
    expect(onMediaHost('voa', 'https://u:p@voa-video-ns.akamaized.net/x.mp4')).toBe(false)
    expect(onMediaHost('nasa', cdn)).toBe(false)
  })

  it('never lets a media host pass as rights evidence', () => {
    for (const id of PLAY_VIDEO_SOURCE_IDS) {
      for (const host of PLAY_VIDEO_SOURCES[id].mediaHosts ?? []) {
        expect(onOfficialDomain(id, `https://${host}/item`)).toBe(false)
      }
    }
  })
})

describe('draftAttribution', () => {
  it('fills every {title} and {url} placeholder with trimmed values', () => {
    expect(draftAttribution('blender', '  Spring ', ' https://studio.blender.org/films/spring/ ')).toBe('“Spring” (CC) Blender Foundation | studio.blender.org (https://studio.blender.org/films/spring/). English captions and word quiz added by everyEn Play.')
    for (const id of PLAY_VIDEO_SOURCE_IDS) {
      const text = draftAttribution(id, 'T', 'https://x.test/')
      expect(text).not.toMatch(/\{title\}|\{url\}/)
      expect(text).toContain('https://x.test/')
    }
  })
})

describe('registry order', () => {
  it('lists sources by priority', () => {
    expect(PLAY_VIDEO_SOURCE_IDS).toEqual(['voa', 'storyweaver', 'bookdash', 'nasa', 'smithsonian', 'blender', 'pexels'])
  })
})
