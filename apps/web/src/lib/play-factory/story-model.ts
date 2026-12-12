// apps/web/src/lib/play-factory/story-model.ts
import { PLAY_ART_STYLE } from './model'
import type { PlayStory } from '@/lib/play-content/stories'

export interface PlayStoryBrief {
  id: string; revision: number; title: string; vLevel: 0
  scenes: { description: string; words: string[] }[]
}
/** A production brief, never a generated asset or an approved learning source. */
export function parsePlayStoryBrief(value: unknown): PlayStoryBrief {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('이야기 제작 명세 객체가 필요합니다.')
  const brief = value as PlayStoryBrief
  if (typeof brief.id !== 'string' || !/^[a-z][a-z0-9-]{1,79}$/.test(brief.id) || !Number.isInteger(brief.revision) || brief.revision < 1 || brief.revision > 9999 || typeof brief.title !== 'string' || !brief.title.trim() || brief.title.length > 100 || brief.vLevel !== 0) throw new Error('이야기 ID·양의 개정 번호·제목·V0를 확인하세요.')
  if (!Array.isArray(brief.scenes) || brief.scenes.length !== 4) throw new Error('처음·전개·나눔·마무리의 네 장면이 필요합니다.')
  const scenes = Array.from(brief.scenes).map(scene => {
    if (!scene || typeof scene.description !== 'string' || scene.description.trim().length < 10 || scene.description.length > 800 || !Array.isArray(scene.words) || scene.words.length < 1 || scene.words.length > 4 || Array.from(scene.words).some(word => typeof word !== 'string' || !/^[a-z]+$/.test(word)) || new Set(scene.words).size !== scene.words.length) throw new Error('장면마다 10~800자 그림 설명과 중복 없는 영어 낱말 1~4개가 필요합니다.')
    return { description: scene.description.trim(), words: [...scene.words] }
  })
  return { id: brief.id, revision: brief.revision, title: brief.title.trim(), vLevel: 0, scenes }
}
/** Existing files remain untouched: this prefills a production brief only. */
export function storyBriefFromExisting(story: PlayStory): PlayStoryBrief {
  return { id: story.id, revision: 1, title: story.title, vLevel: 0, scenes: story.scenes.map(scene => ({ description: scene.description, words: scene.words.map(word => word.word) })) }
}
export function storyProductionPlan(brief: PlayStoryBrief) {
  const scenes = brief.scenes.map((scene, index) => ({
    id: `${brief.id}-scene-${index + 1}`, x: index % 2, y: Math.floor(index / 2),
    description: scene.description, words: [...scene.words],
    caption: scene.words.map(word => `${word[0].toUpperCase()}${word.slice(1)}.`).join(' '),
  }))
  const prompt = [PLAY_ART_STYLE,
    'Create one original four-scene picture-story atlas in a strict 2 by 2 grid. Overall atlas and each panel have a 2:1 aspect ratio. Equal panels, no gutters, no text or lettering.',
    'Use the owned Pip character reference consistently in all four panels. Keep important objects inside each panel. Do not imitate commercial characters or artwork.',
    ...scenes.map((scene, index) => `Panel ${index + 1} (column ${scene.x + 1}, row ${scene.y + 1}): ${scene.description} Visible target concepts: ${scene.words.join(', ')}.`),
  ].join('\n')
  return { scenes, prompt }
}
