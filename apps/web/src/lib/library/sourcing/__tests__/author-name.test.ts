// apps/web/src/lib/library/sourcing/__tests__/author-name.test.ts
import { describe, expect, it } from 'vitest'

import { authorNameVariants, isHousePseudonym } from '../author-name'

describe('authorNameVariants', () => {
  it('expands parenthesised real names that spell out initials', () => {
    const v = authorNameVariants('L. M. (Lucy Maud) Montgomery')
    expect(v[0]).toBe('L. M. (Lucy Maud) Montgomery')
    expect(v).toContain('Lucy Maud Montgomery')
    expect(v).toContain('L. M. Montgomery')
    expect(v).toContain('Lucy Montgomery')
  })
  it('handles a leading parenthesis and partial initials', () => {
    expect(authorNameVariants('(Richard Horatio) Edgar Wallace')).toEqual(
      expect.arrayContaining(['Richard Horatio Edgar Wallace', 'Edgar Wallace']),
    )
    expect(authorNameVariants('F. Scott (Francis Scott Key) Fitzgerald')).toEqual(
      expect.arrayContaining(['F. Scott Fitzgerald', 'Francis Scott Key Fitzgerald']),
    )
  })
  it('strips honorifics, trailing ", Sir" and reorders surname-first', () => {
    expect(authorNameVariants('Arthur G. (Arthur George) Doughty, Sir')).toEqual(
      expect.arrayContaining(['Arthur George Doughty', 'Arthur G. Doughty']),
    )
    expect(authorNameVariants('Baroness Emmuska Orczy')).toContain('Emmuska Orczy')
    expect(authorNameVariants('Sir Arthur Conan Doyle')).toEqual(expect.arrayContaining(['Arthur Conan Doyle', 'Arthur Doyle']))
    expect(authorNameVariants('Montgomery, L. M. (Lucy Maud)')).toContain('Lucy Maud Montgomery')
  })
  it('normalises joined initials and drops middle names', () => {
    expect(authorNameVariants('L.M. Montgomery')).toContain('L. M. Montgomery')
    expect(authorNameVariants('Aldous Leonard Huxley')).toContain('Aldous Huxley')
    expect(authorNameVariants('H. G. Wells')).not.toContain('H. Wells')
    expect(authorNameVariants('Robert A. Beezer')).not.toContain('Robert Beezer')
    expect(authorNameVariants('The Gawain Poet')).not.toContain('The Poet')
    expect(authorNameVariants('Saint of Hippo Augustine')).not.toContain('Saint Augustine')
  })
  it('adds the source legal name (pen name → real person)', () => {
    expect(authorNameVariants('Max Brand', 'Faust, Frederick Schiller')).toEqual(
      expect.arrayContaining(['Max Brand', 'Frederick Schiller Faust', 'Frederick Faust']),
    )
  })
  it('keeps the original first, no duplicates, no parentheses in derived forms', () => {
    const v = authorNameVariants('John Buchan', 'Buchan, John')
    expect(v).toEqual(['John Buchan', 'Buchan, John'])
    expect(authorNameVariants('')).toEqual([])
    expect(authorNameVariants(null)).toEqual([])
  })
})

describe('isHousePseudonym', () => {
  it('flags joint/house pseudonyms and anonymous', () => {
    for (const n of ['Carolyn Keene', 'Laura Lee Hope', 'Franklin W. Dixon', 'Anonymous', 'various', 'Stratemeyer Syndicate']) {
      expect(isHousePseudonym(n)).toBe(true)
    }
    expect(isHousePseudonym('Carolyn Wells')).toBe(false)
    expect(isHousePseudonym('A. A. Milne')).toBe(false)
  })
})
