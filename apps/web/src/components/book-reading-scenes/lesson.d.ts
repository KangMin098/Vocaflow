// apps/web/src/components/book-reading-scenes/lesson.d.ts
export function createLessonVariant(scene: unknown, lesson: unknown): {
  staticOnly: boolean
  phase(frame: number): string
  drawScene(scene: unknown, frame: number, cue: string | null): string
}
