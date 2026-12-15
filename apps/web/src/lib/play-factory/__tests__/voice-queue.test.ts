// apps/web/src/lib/play-factory/__tests__/voice-queue.test.ts
import { describe, expect, it } from 'vitest'

import { HELP_REGISTRY } from '@/lib/admin/help'
import { addInboxRequest, emptyVoiceQueue, quotaDay, voiceBoard, type VoiceQueueFile } from '../voice-queue'

const NOW = new Date('2026-12-16T09:00:00Z') // 한국 18시 → 한도 날 12-16

function queue(): VoiceQueueFile {
  const q = emptyVoiceQueue()
  q.days['2026-12-16'] = { tts_calls: { production: 12, fix: 2, test: 10 }, listen_calls: 30, stopped: null, made_seconds: 900, passed: 200, failed: 4 }
  q.items = [
    { id: 'a', lane: 'production', priority: 1, group: 'narration', set: 'clear', book_id: 'B1', state: 'queued', seconds: 120, segments: [{ id: 's1', n: 1 }, { id: 's2', n: 2 }] },
    { id: 'b', lane: 'production', priority: 2, group: 'narration', set: 'story', book_id: 'B1', state: 'fix', seconds: 60, segments: [{ id: 's3', n: 1 }], verdicts: [{ id: 's3', pass: false, reasons: ['transcript_mismatch'] }] },
    { id: 'c', lane: 'test', priority: 3, group: 'check', state: 'queued', seconds: 6, segments: [{ id: 'x', n: 1 }] },
  ]
  return q
}

describe('voice-queue board', () => {
  it('한도 날은 한국 17시에 바뀐다', () => {
    expect(quotaDay(new Date('2026-12-16T07:59:00Z'))).toBe('2026-12-15')
    expect(quotaDay(new Date('2026-12-16T08:00:00Z'))).toBe('2026-12-16')
  })

  it('오늘 쓴 요청·남은 몫·대기열·책별 상태·실패를 묶는다', () => {
    const ledger = { clips: { k1: { id: 'narr/B1/p01s1-clear', aliases: ['narr/B1/p02s1-clear'], out: '/x', seconds: 1 }, k2: { id: 'narr/B1/p01s1-story', out: '/y', seconds: 1 } } }
    const b = voiceBoard(queue(), ledger, { requests: [{ book_id: 'B2', sets: ['clear'], at: 't', state: 'new' }] }, [{ book_id: 'B1', title: 'One', sentences: 5 }, { book_id: 'B2', title: 'Two', sentences: 3 }], NOW)
    expect(b.used).toEqual({ production: 12, fix: 2, test: 10 })
    expect(b.left).toEqual({ production: 58, fix: 18, test: 0 })
    expect(b.queue.map((g) => [g.group, g.requests])).toEqual([['narration/clear', 1], ['check', 1]])
    expect(b.books[0]).toMatchObject({ clear: 2, story: 1, queued: 1, inbox: false })
    expect(b.books[1].inbox).toBe(true)
    expect(b.failures).toEqual([{ id: 'b', state: 'fix', why: 'transcript_mismatch', failedSegments: 1 }])
    // 시험 몫은 다 썼고 생산 몫은 남았다 → 오늘이 첫날, 하루면 끝
    expect(b.finish).toBe('2026-12-16')
  })

  it('「대기열에 넣기」는 같은 책의 열린 요청에 벌만 합치고 모르는 벌은 거부한다', () => {
    let inbox = addInboxRequest({ requests: [] }, 'B1', ['clear'], 't1')
    inbox = addInboxRequest(inbox, 'B1', ['story', 'clear'], 't2')
    expect(inbox.requests).toEqual([{ book_id: 'B1', sets: ['clear', 'story'], at: 't1', state: 'new' }])
    expect(() => addInboxRequest(inbox, 'B1', ['chant'], 't3')).toThrow()
  })

  it('도움말이 등록돼 있다', () => {
    expect(HELP_REGISTRY['play-voice-queue']?.title).toBe('음성 대기열')
  })
})
