// apps/web/src/lib/play-content/guardian-preview.ts
import type { PlayCatalog } from '@/app/kids/_data/bundles'
import { activityWords } from '@/components/kids/contracts'

export interface PlayGuardianPreview {
  islandId: string
  title: string
  levels: {
    id: string
    title: string
    vLevel: number
    units: {
      id: string
      title: string
      courseCount: number
      words: { word: string; ko: string }[]
      books: { courseId: string; title: string; pageCount: number; credit?: string; talkKo?: string; answerEn?: string; missionKo?: string }[]
    }[]
  }[]
}

/** Project published content only; never serialize quiz keys or activity answers. */
export function projectGuardianPreview(catalog: PlayCatalog): PlayGuardianPreview[] {
  const units = new Map(catalog.units.map(unit => [unit.id, unit]))
  const courses = new Map(catalog.courses.map(course => [course.id, course]))
  return catalog.islands.map(island => ({
    islandId: island.id, title: island.title,
    levels: island.levels.map(level => ({
      id: level.id, title: level.title, vLevel: level.vLevel,
      units: level.unitIds.flatMap(id => {
        const unit = units.get(id)
        if (!unit) return []
        const content = unit.courseIds.flatMap(courseId => courses.get(courseId) ?? [])
        const words = new Map(content.flatMap(course => course.activities.flatMap(activityWords)).map(word => [word.word, { word: word.word, ko: word.ko }]))
        return [{ id, title: unit.title, courseCount: content.length, words: [...words.values()], books: content.flatMap(course => course.activities.flatMap(activity => activity.kind === 'book' && activity.ageBand === 'kids' ? [{ courseId: course.id, title: course.title, pageCount: activity.pages.length, ...(activity.credit ? { credit: activity.credit.text } : {}), ...(activity.guardian ? { talkKo: activity.guardian.talkKo, answerEn: activity.guardian.answerEn, missionKo: activity.guardian.missionKo } : {}) }] : [])) }]
      }),
    })),
  }))
}
