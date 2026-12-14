// apps/web/src/lib/library/__tests__/storyweaver-teacher.test.ts
import { describe, expect, it } from 'vitest'
import { mergeTeacherGuides, parseTeacherList, teacherActivityKinds, teacherMeta, teacherMetaChanged } from '../storyweaver-teacher'

const list = (id: number, books: unknown[]) => ({
  ok: true,
  data: { id, title: `List ${id}`, categories: ['STEM'], publisher: { name: 'StoryWeaver' }, books },
})

describe('teacherActivityKinds', () => {
  it('안내문 낱말로 활동 유형을 고른다', () => {
    expect(teacherActivityKinds('Tell children to observe birds and draw them. Take a nature walk.')).toEqual(['draw', 'observe'])
    expect(teacherActivityKinds('At pg 12, pause to ask the children who they think the thief might be.')).toEqual(['discuss', 'predict'])
    expect(teacherActivityKinds('Encourage children to imitate these creatures.')).toEqual(['move'])
  })
  it('맞는 규칙이 없으면 이야기 나누기', () => {
    expect(teacherActivityKinds('A lovely book.')).toEqual(['discuss'])
  })
})

describe('parseTeacherList · mergeTeacherGuides', () => {
  it('영어 책만 · 빈 안내는 유형 없이 목록 소속만', () => {
    const parsed = parseTeacherList(
      list(1, [
        { slug: '1-a', title: 'A', level: '2', language: 'English', usageInstructions: { txt: ' Ask  children to share. ' } },
        { slug: '2-b', title: 'B', level: '1', language: 'Hindi', usageInstructions: { txt: 'x' } },
        { slug: '3-c', title: 'C', level: '3', language: 'English', usageInstructions: null },
      ]),
    )
    expect(parsed?.books.map((b) => b.slug)).toEqual(['1-a', '3-c'])
    expect(parsed?.books[0]?.usage_en).toEqual(['Ask children to share.'])
    expect(parsed?.books[1]?.kinds).toEqual([])
  })
  it('형식이 틀리면 null', () => {
    expect(parseTeacherList({ ok: false })).toBeNull()
  })
  it('여러 목록의 같은 책을 합친다', () => {
    const a = parseTeacherList(list(1, [{ slug: '1-a', title: 'A', language: 'English', usageInstructions: { txt: 'Draw a tool.' } }]))!
    const b = parseTeacherList(list(2, [{ slug: '1-a', title: 'A', language: 'English', usageInstructions: { txt: 'Discuss fears.' } }]))!
    const merged = mergeTeacherGuides([...a.books, ...b.books]).get('1-a')!
    expect(merged.lists.map((l) => l.id)).toEqual([1, 2])
    expect(merged.usage_en).toHaveLength(2)
    expect(merged.kinds).toEqual(['discuss', 'draw'])
  })
})

describe('teacherMetaChanged', () => {
  it('synced_at 만 다르면 변경 없음', () => {
    const g = parseTeacherList(list(1, [{ slug: '1-a', title: 'A', language: 'English', usageInstructions: { txt: 'Draw.' } }]))!.books[0]!
    const first = teacherMeta(g, new Date('2026-12-14T00:00:00Z'))
    const second = teacherMeta(g, new Date('2026-12-21T00:00:00Z'))
    expect(teacherMetaChanged(first, second)).toBe(false)
    expect(teacherMetaChanged(null, second)).toBe(true)
    expect(first.rights).toBe('reference_only')
  })
})
