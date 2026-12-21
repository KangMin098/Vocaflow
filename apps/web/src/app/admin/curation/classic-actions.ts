// apps/web/src/app/admin/curation/classic-actions.ts
'use server'

import { buildClassicRewrite } from '@vocaflow/library-pipeline/story'
import { requireStoryStaff, type StoryRpcClient } from '@/lib/library/story/admin'
import { loadClassicSource } from '@/lib/library/story/classic-source'
import { resolveClassicArt } from '@/lib/library/story/classic-art'
import { STORY_UPLOAD_MAX_BYTES } from '@/lib/library/story/types'
import { createClient } from '@/lib/supabase/server'
import { CAROL_ID, pendingScenes, placementError, type ClassicDraft } from './classic-editor'

async function readBook(id: string) {
  const client = await createClient()
  const auth = await requireStoryStaff(client as unknown as StoryRpcClient, 'curator')
  if (!auth.ok) return null
  return { source: await loadClassicSource(client, id), staffId: auth.viewer.uid }
}

const denied = '활성 큐레이터 또는 관리자 계정으로 로그인하세요.'
const failed = '공개 영어 도서 ID와 원문·삽화 상태를 확인한 뒤 다시 시도하세요.'

export async function openClassicAction(id: string) {
  try {
    const data = await readBook(id)
    if (!data) return { error: denied } as const
    const pilot = data.source.bookId === CAROL_ID ? (await import('./carol-draft.json')).default : null
    return { source: data.source, pilot } as const
  } catch {
    return { error: failed } as const
  }
}

export async function prepareClassicAction(id: string, json: string, review?: { evidenceRef: string; aligned: boolean }) {
  return buildFiles(id, json, true, review)
}

export async function previewClassicAction(id: string, json: string) {
  const result = await buildFiles(id, json, false)
  return result.files ? { edition: result.files.edition } as const : { error: result.error } as const
}

async function buildFiles(id: string, json: string, candidate: boolean, review?: { evidenceRef: string; aligned: boolean }) {
  try {
    if (typeof json !== 'string' || Buffer.byteLength(json) > STORY_UPLOAD_MAX_BYTES)
      return { error: '초안 파일 용량을 확인하세요.' } as const
    const data = await readBook(id)
    if (!data) return { error: denied } as const
    const { source, staffId } = data
    const draft: ClassicDraft = JSON.parse(json)
    const error = placementError(source, draft)
    if (error) return { error } as const
    if (review && (typeof review.evidenceRef !== 'string' || review.evidenceRef.length > 500 || typeof review.aligned !== 'boolean'))
      return { error: '삽화 검토 입력을 확인하세요.' } as const
    if (candidate) {
      const [pending] = await pendingScenes(source, draft)
      if (pending) return { error: (pending.index + 1) + '회 · ' + pending.issue } as const
    }
    const illustrations = resolveClassicArt(source, draft.placements).map(pic => ({
      ...pic, evidenceRef: review?.evidenceRef.trim() || undefined, alignmentVerified: review?.aligned === true,
    }))
    const result = buildClassicRewrite({
      book: {
        bookId: source.bookId, source: source.source, sourceId: source.sourceId ?? '',
        sourceUrl: source.sourceUrl, title: source.title, author: source.author,
        revision: source.sourceHash, paragraphs: source.chapters.flatMap(ch => ch.paragraphs),
        originalLanguage: draft.originalLanguage, translator: draft.translator,
      },
      title: draft.title, hook: draft.hook, entryEnd: draft.entryEnd, units: draft.units, illustrations, staffId, now: new Date(),
    })
    if (!result.ok) return { error: result.issues.slice(0, 3).map(i => i.path + ' · ' + i.message).join('\n') } as const
    const files = {
      source: JSON.stringify(result.source), policy: JSON.stringify(result.policy), edition: JSON.stringify(result.edition),
    }
    if (Object.values(files).reduce((n, text) => n + Buffer.byteLength(text), 0) > STORY_UPLOAD_MAX_BYTES)
      return { error: '원문과 편집 근거를 합친 후보가 등록 한도를 넘었습니다. 초안을 저장하고 기존 분권 제작 절차를 이용하세요.' } as const
    return { files } as const
  } catch {
    return { error: failed } as const
  }
}
