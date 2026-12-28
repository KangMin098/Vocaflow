// apps/web/src/lib/play-content/__tests__/reviewed-phonics-pictures.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { chantPicture, sentenceChoiceDisplay, reviewedPhonicsWordPicture, type DisplayPicture } from '../reviewed-phonics-pictures'
import { flatArt } from '../flat-art'
import materials from '../reviewed-phonics-material-r57.generated.json'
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
import finalScenes from '../reviewed-phonics-pictures-r50.generated.json'
import companionArt from '../reviewed-phonics-pictures-r56.generated.json'
import bookScenes from '../reviewed-phonics-pictures-r54.generated.json'
import feltBlanks from '../reviewed-phonics-pictures-r58.generated.json'
import restrictionReuse from '../reviewed-phonics-restriction-reuse.generated.json'
import { PaperBook } from '@/components/kids/papercut/PaperBook'
import unavailable from '../word-book-audio-only.json'
import { KidsFigure } from '@/components/kids/KidsFigure'
import { bookPageCovers } from '@/components/kids/papercut/PaperComplete'
import type { KidsWord } from '@/components/kids/contracts'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const previous = [...approved, ...additions, ...contextReuse, ...diagrams, ...scenes, ...unitScenes, ...contextScenes, ...repairedScenes, ...restrictionReuse, ...priority, ...lessonScenes, ...activityScenes, ...motionScenes, ...contextRepairs, ...finalScenes, ...bookScenes, ...companionArt, ...feltBlanks]
// 같은 낱말은 뒤에 온 묶음이 이긴다(런타임 byWord 와 같다 — r58 이 앞 묶음 낱말을 펠트 그림으로 바꾼다)
const latest = [...new Map(previous.map(entry => [entry.word, entry] as const)).values()]
const all = latest.map(entry => {
  const row = materials.find(m => m.word === entry.word)
  return row ? { ...entry, picture: { ...entry.picture, src: row.display } } : entry
})
const authored = (entry: Pick<(typeof all)[number], 'original' | 'word' | 'meanings'>): KidsWord => ({ word: entry.word, ko: entry.meanings[0], picture: { ...entry.original, columns: 4, rows: 4 }, kind: 'shape', value: 'box', audio: `/authored/${entry.word}.wav` })
describe('reviewed phonics picture reuse', () => {
  it.each(materials)('uses the new $word material only on the approved sense and cell', row => {
    const entry = previous.find(item => item.word === row.word)!
    expect(entry.picture).toMatchObject({ src: row.source, columns: 1, rows: 1 })
    const original = authored(entry)
    expect(reviewedPhonicsWordPicture(original).picture?.src).toBe(row.display)
    const other = { ...original, ko: '다른 뜻' }
    const moved = { ...original, picture: { ...entry.original, x: entry.original.x + 1 } }
    expect(reviewedPhonicsWordPicture(other)).toBe(other)
    expect(reviewedPhonicsWordPicture(moved)).toBe(moved)
  })
  it('shares the phone only in a matching listening pair and keeps each audio', () => {
    const phone = authored(bookScenes.find(row => row.word === 'phone')!)
    const telephone = authored(approved.find(row => row.word === 'telephone')!)
    const pair = [telephone, phone]
    const displayed = chantPicture(telephone, pair)
    expect(displayed).toEqual({ ...telephone, picture: reviewedPhonicsWordPicture(phone).picture })
    expect(chantPicture(telephone, [telephone])).toBe(telephone)
    expect(chantPicture(telephone, [telephone, { ...phone, ko: '전화하다' }])).toBe(telephone)
    expect(reviewedPhonicsWordPicture(telephone).picture).not.toEqual(displayed.picture)
  })

  it('keeps tomato answer URLs separate from the displayed scene', () => {
    const id = 'i3-l14-u3-day-4-activity-3', src = '/kids/media/phonics-island/pics/tomato.webp'
    expect(sentenceChoiceDisplay(id, src, '토마토 그림')).toBe(bookScenes.find(row => row.word === 'tomato')!.picture.src)
    for (const [word, alt, file] of [['low', '낮은 그림', 'low-r2'], ['goal', '골대 그림', 'goal']]) {
      const original = src.replace('tomato', word)
      expect(sentenceChoiceDisplay(id, original, alt)).toBe('/kids/media/phonics-island/reviewed-r56/' + file + '.webp')
      expect(sentenceChoiceDisplay('other', original, alt)).toBe(original)
      expect(sentenceChoiceDisplay(id, original, '다른 그림')).toBe(original)
    }
    expect(sentenceChoiceDisplay(id, src, '다른 그림')).toBe(src)
    expect(sentenceChoiceDisplay('other', src, '토마토 그림')).toBe(src)
  })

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
  it('keeps empty book cells playable without masking a later accepted picture', async () => {
    const host = document.createElement('div'), root = createRoot(host)
    document.body.append(host)
    const heard: string[] = []
    const spots = ['believe', 'late'].map((key, index) => {
      const entry = unavailable.find(row => row.word === key)!
      const word = authored(entry)
      return { x: 25 + index * 50, y: 50, active: false, word, onPress: () => heard.push(word.audio) }
    })
    try {
      await act(async () => root.render(<PaperBook image="" imageAlt="" page={0} pageCount={1}
        spots={spots} showWordArt tokens={[]} narrating={false} credit={null} canBack={false}
        onBack={() => {}} onReadAloud={() => {}} next={null} status={null} />))
      const buttons = host.querySelectorAll<HTMLButtonElement>('.pb-spot')
      expect(buttons).toHaveLength(2)
      expect(buttons[0].querySelector('.pb-audio-only')?.textContent).toBe('believe')
      expect(buttons[1].querySelector<HTMLElement>('.kids-word-picture')?.style.backgroundImage).toContain('late.webp')
      await act(async () => buttons.forEach(button => button.click()))
      expect(heard).toEqual(['/authored/believe.wav', '/authored/late.wav'])
    } finally { await act(async () => root.unmount()); host.remove() }
  })
  it('retains all existing image behavior when the binding is not accepted', () => {
    const word: KidsWord = { word: 'not-approved', ko: '미판정', kind: 'shape', value: 'box', audio: '', picture: { src: '/kids/original.webp', x: 2, y: 3, columns: 4, rows: 4 } }
    expect(reviewedPhonicsWordPicture(word)).toBe(word)
    expect(bookPageCovers([{ image: '', wordArt: true, words: [word] }], src => src, {})).toEqual(['/kids/original.webp#cell=2,3,4,4'])
  })
})
