// apps/web/src/app/kids/_data/read-along-overlay.ts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { validReadAlong, type ReadAlongLine } from '@/components/kids/activities/readAlong'
import type { KidsCourse } from '@/components/kids/contracts'

/** play_read_along_lines 한 행: 공개 WAV 해시가 같을 때만 표시 보강으로 쓴다(학습 증거 아님). */
export type ReadAlongRow = { audio: string; audio_sha256: string; line: unknown }

function isLine(value: unknown): value is ReadAlongLine {
  if (!value || typeof value !== 'object') return false
  const line = value as { text?: unknown; cues?: unknown }
  return typeof line.text === 'string' && Array.isArray(line.cues) && line.cues.every(cue => typeof cue === 'number') && validReadAlong(line as ReadAlongLine)
}

/** 순수 함수: 쪽 소리의 실제 해시(hashOf)가 행 해시와 같고 정렬이 유효할 때만 line 을 붙인다. 이미 line 이 있으면 그대로. */
export function applyReadAlong(courses: readonly KidsCourse[], rows: readonly ReadAlongRow[], hashOf: (audio: string) => string | null): KidsCourse[] {
  const byAudio = new Map(rows.map(row => [row.audio, row]))
  if (!byAudio.size) return [...courses]
  return courses.map(course => ({
    ...course,
    activities: course.activities.map(activity => {
      if (activity.kind !== 'book') return activity
      return {
        ...activity,
        pages: activity.pages.map(page => {
          if (page.line) return page
          const row = byAudio.get(page.audio)
          if (!row || !isLine(row.line) || hashOf(page.audio) !== row.audio_sha256) return page
          return { ...page, line: { text: row.line.text, cues: [...row.line.cues] } }
        }),
      }
    }),
  })) as KidsCourse[]
}

const hashes = new Map<string, string | null>()
/** 공개 파일 해시(프로세스 캐시). 읽지 못하면 null → 보강 없음. */
export function publicAudioHash(audio: string): string | null {
  if (!hashes.has(audio)) {
    try { hashes.set(audio, createHash('sha256').update(readFileSync(join(process.cwd(), 'public', audio))).digest('hex')) }
    catch { hashes.set(audio, null) }
  }
  return hashes.get(audio) ?? null
}

type ReadAlongSource = { from(table: 'play_read_along_lines'): { select(columns: string): { in(column: string, values: string[]): PromiseLike<{ data: ReadAlongRow[] | null; error: unknown }> } } }

/** 실패하면 아무것도 붙이지 않고 원래 코스를 돌려준다. */
export async function withReadAlong(courses: KidsCourse[], source: () => Promise<unknown>): Promise<KidsCourse[]> {
  const audios = [...new Set(courses.flatMap(course => course.activities.flatMap(activity => activity.kind === 'book' ? activity.pages.filter(page => !page.line).map(page => page.audio) : [])))]
  if (!audios.length) return courses
  try {
    const client = await source() as ReadAlongSource
    const { data, error } = await client.from('play_read_along_lines').select('audio, audio_sha256, line').in('audio', audios)
    if (error || !data) return courses
    return applyReadAlong(courses, data, publicAudioHash)
  } catch { return courses }
}
