import { describe, expect, it } from 'vitest'

import { chart, makeLesson, renderLesson } from './studio-lessons'

describe('private activity studio', () => {
  it.each(Array.from({ length: 12 }, (_, n) => n + 1))('renders both editions without exposing solutions, kind %i', (kind) => {
    const v = makeLesson(kind)
    const student = renderLesson(v, 'student')
    const teacher = renderLesson(v, 'teacher')
    expect(student).toContain('@media print')
    expect(student.match(/<fieldset/g)).toHaveLength(v.items.length)
    expect(teacher.match(/<aside>/g)).toHaveLength(v.items.length)
    if (kind === 10) {
      expect(student).not.toContain(v.items[0]!.explanation)
      expect(teacher).toContain(v.items[0]!.explanation)
      return
    }
    v.items[0]!.explanation = 'reviewer-only-123'
    expect(renderLesson(v, 'student')).toBe(student)
    expect(renderLesson(v, 'teacher')).toContain('reviewer-only-123')
    expect(makeLesson(kind).items[0]!.explanation).not.toBe('reviewer-only-123')
  })
  it('escapes replacement manuscript text and rejects invalid answer indexes, fields and duplicate ids', () => {
    const v = makeLesson(2)
    v.title = '</title><script>alert(1)</script>'
    expect(renderLesson(v, 'student')).not.toContain(v.title)
    expect(() => makeLesson(2, { ...v, script: 'untrusted' })).toThrow()
    v.items[1]!.answer = '0'
    expect(() => makeLesson(2, v)).toThrow('studio_key')
    v.items[1]!.answer = '1'
    v.items[1]!.id = v.items[0]!.id
    expect(() => makeLesson(2, v)).toThrow()
  })
  it('requires a new family for a delayed activity, a rubric for writing and a distinct timing control', () => {
    const later = makeLesson(6)
    later.items[1]!.family = later.items[0]!.family!
    expect(() => makeLesson(6, later)).toThrow('studio_source_family')
    const essay = makeLesson(11)
    delete essay.items[1]!.rubric
    expect(() => makeLesson(11, essay)).toThrow('studio_rubric')
    const timer = makeLesson(12)
    timer.items[1]!.seconds = 20
    expect(() => makeLesson(12, timer)).toThrow('studio_clock')
  })
  it('rejects stale charts and derives the new answer for a tied revision', () => {
    const v = makeLesson(10)
    v.items[1]!.values![1] = 12345
    expect(() => makeLesson(10, v)).toThrow('studio_stale_chart')
    v.items = [chart('first', 'one', 6, 9), chart('next', 'two', 6, 6)]
    expect(makeLesson(10, v).items[1]!.answer).toBe('3')
    expect(renderLesson(v, 'teacher')).toContain('<table>')
  })
  it('requires a pictured answer that matches the speech and a reader with the taught letters', () => {
    const v = makeLesson(7)
    expect(renderLesson(v, 'student')).toContain('<svg')
    expect(renderLesson(v, 'student')).toContain('speechSynthesis')
    v.items[0]!.passage = 'Touch the door.'
    expect(() => makeLesson(7, v)).toThrow('studio_picture_audio')
    const story = makeLesson(8)
    story.items[0]!.passage = 'The bird flies.'
    expect(() => makeLesson(8, story)).toThrow('studio_decoding')
  })
})
