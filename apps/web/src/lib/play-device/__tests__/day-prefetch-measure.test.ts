// apps/web/src/lib/play-device/__tests__/day-prefetch-measure.test.ts
// @vitest-environment node
// 하루 미리 받기 재기(60차 5) — PLAY_PREFETCH_MEASURE=1 일 때만 돈다(개발 Storage 에 실제로 받는다).
// 섬마다 대표 하루 = 그 섬 가운데 유닛의 첫 코스 + 그 섬 수준의 첫 책(개발 책장 고정 자료 · 37차 cedar 낭독 입힘).
// 앱 경로(/kids/media)는 웹 서버가 같은 곳에서 주므로 디스크 크기로 세고, Storage 주소만 실제로 받아 시간을 잰다.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { dayManifest, prefetchDay, resetDayPrefetch } from '../day-prefetch'
import { withOpenaiNarration } from '@/lib/play-content/voice-openai'

const RUN = process.env.PLAY_PREFETCH_MEASURE === '1'
const root = resolve(process.cwd(), '../..')

describe.skipIf(!RUN)('하루 미리 받기 재기', () => {
  it('섬 1~6 대표 하루', async () => {
    const manifest = JSON.parse(readFileSync(resolve(root, 'scripts/play/bundle/dev-channel/story-island-release.manifest.json'), 'utf8')) as { islands: { levels: { unitIds: string[] }[] }[]; units: { id: string; courseIds: string[] }[]; courses: { id: string }[] }
    const shelf = JSON.parse(readFileSync(resolve(process.cwd(), 'src/app/kids/_data/__tests__/fixtures/shelf-snapshot.json'), 'utf8')) as { bundles: { book_id: string; elements: Record<string, unknown> }[]; devBundles: { book_id: string; elements: Record<string, unknown> }[]; books: { id: string; illustrations: unknown[] }[] }
    const rows = [...shelf.bundles, ...shelf.devBundles]
    const lines: string[] = []
    for (let island = 1; island <= 6; island++) {
      const units = manifest.islands[island - 1].levels.flatMap(l => l.unitIds)
      const unit = manifest.units.find(u => u.id === units[Math.floor(units.length / 2)])!
      const course = manifest.courses.find(c => c.id === unit.courseIds[0])!
      const row = rows.find(r => Number(r.elements.level) === island)
      const book = row ? { elements: withOpenaiNarration(row.elements, row.book_id), illustrations: shelf.books.find(b => b.id === row.book_id)?.illustrations ?? [] } : null
      const m = dayManifest(book ? [course, book] : [course])
      const local = [...m.audio, ...m.pictures].filter(u => u.startsWith('/kids/media/'))
      const localBytes = local.reduce((s, u) => { const p = join(process.cwd(), 'public', u); return s + (existsSync(p) ? statSync(p).size : 0) }, 0)
      const remote = { audio: m.audio.filter(u => u.startsWith('https://')), pictures: m.pictures.filter(u => u.startsWith('https://')) }
      resetDayPrefetch()
      const t0 = performance.now()
      const r = await prefetchDay(remote, { caches: null, makeUrl: () => 'blob:measure' })
      const ms = Math.round(performance.now() - t0)
      lines.push(`| ${island} | ${course.id} | ${row?.book_id.slice(0, 8) ?? '-'} | ${m.audio.length} | ${m.pictures.length} | ${local.length} / ${(localBytes / 1048576).toFixed(1)} MB | ${r.files} / ${(r.bytes / 1048576).toFixed(1)} MB | ${r.failed} | ${(ms / 1000).toFixed(1)} s |`)
      expect(r.files + r.failed).toBe(remote.audio.length + remote.pictures.length)
    }
    console.log(lines.join('\n'))
  }, 600_000)
})
