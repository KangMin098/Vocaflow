// apps/web/src/lib/library/__tests__/picture-book-assets.test.ts
import { describe, expect, it, vi } from 'vitest'
import { pictureBookAssetColumns } from '../picture-book-assets'

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7])
const raw = {
  source_id: 's-1',
  illustrations: [{ idx: 0, url: 'https://storyweaver.example/p1.png' }],
  cover_image_url: 'https://storyweaver.example/cover.png',
  audio_url: 'https://storyweaver.example/readalong.mp3',
}

describe('pictureBookAssetColumns', () => {
  it('StoryWeaver: archived image addresses only, readalong cleared', async () => {
    const upload = vi.fn(async (key: string) => `https://cdn.example/${key}`)
    const cols = await pictureBookAssetColumns({ ...raw, source: 'storyweaver' }, upload, async () => png)
    expect(cols.audio_url).toBeNull()
    // 화면이 부르는 url 은 자체 저장소뿐 — 원천 주소는 출처 확인용 source_url 에만 남는다.
    expect((cols.illustrations as { url: string }[]).every(item => item.url.startsWith('https://cdn.example/'))).toBe(true)
    expect(JSON.stringify(cols)).not.toContain('readalong')
    expect(cols.cover_image_url).toMatch(/^https:\/\/cdn\.example\/storyweaver\/s-1\/[0-9a-f]{64}\.png$/)
    expect((cols.illustrations as { source_url: string }[])[0]!.source_url).toBe('https://storyweaver.example/p1.png')
  })
  it('StoryWeaver: a failed page stops the write', async () => {
    await expect(pictureBookAssetColumns({ ...raw, source: 'storyweaver' }, async k => k, async () => { throw new Error('403') })).rejects.toThrow(/삽화 보관 실패/)
  })
  it('other picture-book sources keep their existing link behaviour', async () => {
    const upload = vi.fn(async (key: string) => key)
    const cols = await pictureBookAssetColumns({ ...raw, source: 'bookdash' as never }, upload)
    expect(upload).not.toHaveBeenCalled()
    expect(cols).toEqual({ illustrations: raw.illustrations, cover_image_url: raw.cover_image_url, audio_url: raw.audio_url })
  })
})
