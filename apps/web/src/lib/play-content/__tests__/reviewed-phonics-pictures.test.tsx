// apps/web/src/lib/play-content/__tests__/reviewed-phonics-pictures.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { reviewedPhonicsWordPicture, type DisplayPicture } from '../reviewed-phonics-pictures'
import { flatArt } from '../flat-art'
import approved from '../reviewed-phonics-pictures.generated.json'
import additions from '../reviewed-phonics-pictures-r34.generated.json'
import contextReuse from '../reviewed-phonics-pictures-r35.generated.json'
import diagrams from '../reviewed-phonics-pictures-r36.generated.json'
import scenes from '../reviewed-phonics-pictures-r37.generated.json'
import unitScenes from '../reviewed-phonics-pictures-r38.generated.json'
import contextScenes from '../reviewed-phonics-pictures-r39.generated.json'
import repairedScenes from '../reviewed-phonics-pictures-r40.generated.json'
import priority from '../reviewed-phonics-pictures-r43.generated.json'
import lessonScenes from '../reviewed-phonics-pictures-r44.generated.json'
import activityScenes from '../reviewed-phonics-pictures-r45.generated.json'
import motionScenes from '../reviewed-phonics-pictures-r46.generated.json'
import contextRepairs from '../reviewed-phonics-pictures-r48.generated.json'
import restrictionReuse from '../reviewed-phonics-restriction-reuse.generated.json'
import { KidsFigure } from '@/components/kids/KidsFigure'
import { bookPageCovers } from '@/components/kids/papercut/PaperComplete'
import type { KidsWord } from '@/components/kids/contracts'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const all = [...approved, ...additions, ...contextReuse, ...diagrams, ...scenes, ...unitScenes, ...contextScenes, ...repairedScenes, ...restrictionReuse, ...priority, ...lessonScenes, ...activityScenes, ...motionScenes, ...contextRepairs]
const authored = (entry: (typeof all)[number]): KidsWord => ({ word: entry.word, ko: entry.meanings[0], picture: { ...entry.original, columns: 4, rows: 4 }, kind: 'shape', value: 'box', audio: `/authored/${entry.word}.wav` })
describe('reviewed phonics picture reuse', () => {
  it('replaces every approved blank in real learning and assessment figures without editing data', async () => {
    expect(all.length).toBeGreaterThan(approved.length)
    expect(new Set(all.map(r => r.word)).size).toBe(all.length)
    const words = all.map(entry => Object.freeze(authored(entry)))
    const snapshot = JSON.stringify(words)
    const host = document.createElement('div'), root = createRoot(host)
    document.body.append(host)
    try {
      await act(async () => root.render(<>{words.flatMap(word => [false, true].map(quiz => <KidsFigure key={`${word.word}-${quiz}`} word={word} quiz={quiz} />))}</>))
      const pictures = [...host.querySelectorAll<HTMLElement>('.kids-word-picture')]
      expect(pictures).toHaveLength(words.length * 2)
      for (const [i, entry] of all.entries()) for (const index of [i * 2, i * 2 + 1]) {
        expect(pictures[index].style.backgroundImage).toContain(flatArt(entry.picture.src))
        expect(pictures[index].style.backgroundSize).toBe(`${entry.picture.columns * 100}% ${entry.picture.rows * 100}%`)
        expect(pictures[index].querySelector('[data-kids-context-cue]')?.getAttribute('data-kids-context-cue')).toBe('pictureCue' in entry ? entry.pictureCue : undefined)
        if ('comparisonPicture' in entry) {
          const comparison = entry.comparisonPicture as DisplayPicture
          expect(pictures[index].querySelector<HTMLElement>('.kids-context-comparison')?.style.backgroundImage).toContain(comparison.src)
        }
      }
      expect(JSON.stringify(words)).toBe(snapshot)
      for (const word of words) {
        const entry = all.find(row => row.word === word.word)!
        const result = reviewedPhonicsWordPicture(word)
        expect(result.picture).toEqual(entry.picture)
        expect(result.pictureCue).toEqual('pictureCue' in entry ? entry.pictureCue : undefined)
        expect(result.comparisonPicture).toEqual('comparisonPicture' in entry ? entry.comparisonPicture : undefined)
      }
    } finally { await act(async () => root.unmount()); host.remove() }
  })
  it('refuses an alternate sense, another cell, another atlas, a case change and a pictureless word', () => {
    const word = authored(approved[0])
    const cases: (Omit<KidsWord, 'picture'> & { picture?: DisplayPicture })[] = [
      { ...word, ko: '다른 뜻' }, { ...word, word: word.word.toUpperCase() },
      { ...word, picture: { ...word.picture!, x: word.picture!.x + 1 } },
      { ...word, picture: { ...word.picture!, columns: 8 } },
      { ...word, picture: { ...word.picture!, src: '/kids/media/unrelated.webp' } },
      { ...word, picture: undefined },
    ]
    for (const item of cases) expect(reviewedPhonicsWordPicture(item)).toBe(item)
  })
  it('uses the same accepted picture for a word-art book cover, preserving the authored page', () => {
    const word = Object.freeze(authored(approved[0]))
    const pages = [{ image: '/kids/media/expansion/book-stage.webp', wordArt: true, words: [word] }]
    const snapshot = JSON.stringify(pages)
    expect(bookPageCovers(pages, src => src, {})).toEqual([approved[0].picture.src])
    expect(JSON.stringify(pages)).toBe(snapshot)
  })
  it('retains all existing image behavior when the binding is not accepted', () => {
    const word: KidsWord = { word: 'not-approved', ko: '미판정', kind: 'shape', value: 'box', audio: '', picture: { src: '/kids/original.webp', x: 2, y: 3, columns: 4, rows: 4 } }
    expect(reviewedPhonicsWordPicture(word)).toBe(word)
    expect(bookPageCovers([{ image: '', wordArt: true, words: [word] }], src => src, {})).toEqual(['/kids/original.webp#cell=2,3,4,4'])
  })
})
