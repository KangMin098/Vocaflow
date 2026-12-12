// apps/web/src/app/kids/_data/published-stories.ts
import 'server-only'
import { isUsableAccount } from '@/lib/auth/account'
import { PLAY_STORIES, type PlayStory } from '@/lib/play-content/stories'
import { listPublishedStories, type PublishedStory } from '@/lib/play-factory/story-publication'
import { guardianClient, ownedChild } from './profiles'

/** A selected child and a usable authenticated guardian are required on every media request. */
export async function authorizePlayStories(childId: string): Promise<void> {
  const { db, guardianId } = await guardianClient()
  const profile = await db.from('user_profiles').select('status').eq('user_id', guardianId).maybeSingle()
  if (profile.error || !isUsableAccount(profile.data?.status)) throw new Error('Story account unavailable')
  await ownedChild(db, guardianId, childId)
}

export function projectPublishedStory(story: PublishedStory, childId: string): PlayStory {
  const media = (file: string) => `/api/kids/story-media?${new URLSearchParams({ childId, id: story.id, revision: String(story.revision), publicationHash: story.publicationHash, file })}`
  return {
    id: story.id, title: story.title, revision: story.revision, publicationHash: story.publicationHash,
    columns: 2, rows: 2, image: media('image'), captionWordPlayback: false,
    sourceWords: [...new Set(story.scenes.flatMap(scene => scene.words))],
    scenes: story.scenes.map((scene, index) => ({ id: scene.id, x: scene.x, y: scene.y, motion: 'none', description: scene.description, caption: scene.caption, words: [], audio: media(`scene-${index + 1}`) })),
  }
}

/** Managed IDs shadow built-ins even after withdrawal or invalidation; failure cannot resurrect them. */
export async function loadPublishedPlayStories(childId: string): Promise<readonly PlayStory[]> {
  try {
    await authorizePlayStories(childId)
    const catalog = await listPublishedStories()
    const managed = new Set(catalog.managedIds)
    return [...PLAY_STORIES.filter(story => !managed.has(story.id)), ...catalog.stories.map(story => projectPublishedStory(story, childId))]
  } catch { return [] }
}
