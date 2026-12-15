// apps/web/src/components/workspace/__tests__/word-rail.test.tsx
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { MemoryStatus, Word } from '@/types/library'
import { WordRail, groupRailWords } from '../WordRail'

function w(id: string, status: MemoryStatus, meaning = `${id} 뜻`): Word {
  return { id, text: id, meaning, pronunciation: '', pos: 'n.', status, exampleSentence: '' }
}

const paragraphs = [
  {
    sentences: [
      { parts: [{ text: 'a ' }, { text: 'alpha', word: w('alpha', 'risk') }, { text: 'beta', word: w('beta', 'stable') }] },
      { parts: [{ text: 'alpha', word: w('alpha', 'risk') }, { text: 'gamma', word: w('gamma', 'risk') }] },
    ],
  },
  { sentences: [{ parts: [{ text: 'delta', word: w('delta', 'new') }] }] },
]

describe('WordRail', () => {
  it('groups unique learning words by memory state with counts in a fixed order', () => {
    const groups = groupRailWords(paragraphs)
    expect(groups.map((g) => [g.status, g.words.map((x) => x.id)])).toEqual([
      ['risk', ['alpha', 'gamma']],
      ['new', ['delta']],
      ['stable', ['beta']],
    ])
  })

  it('renders as a non-modal complementary region shown only at xl', () => {
    const html = renderToString(<WordRail selectedWord={null} groups={groupRailWords(paragraphs)} onJumpToWord={() => {}} />)
    expect(html).toContain('role="complementary"')
    expect(html).toContain('aria-label="낱말 레일"')
    expect(html).not.toContain('role="dialog"')
    expect(html).not.toContain('aria-modal')
    expect(html).toMatch(/class="hidden [^"]*xl:block/)
    expect(html).toContain('이 글의 내 단어 · 4')
    expect(html).toContain('data-rail-group="risk"')
    for (const label of ['위험', '신규', '안정']) expect(html).toContain(label)
    expect(html).not.toContain('data-rail-group="shaky"')
  })

  it('selection updates the selected word panel with meaning and state label', () => {
    const groups = groupRailWords(paragraphs)
    const before = renderToString(<WordRail selectedWord={null} groups={groups} onJumpToWord={() => {}} />)
    expect(before).toContain('본문의 밑줄 낱말을 고르면')
    const after = renderToString(<WordRail selectedWord={w('gamma', 'shaky', '감마 뜻')} groups={groups} onJumpToWord={() => {}} />)
    expect(after).toContain('data-rail-selected="gamma"')
    expect(after).toContain('감마 뜻')
    expect(after).toContain('흔들림')
  })

  it('empty text shows an honest line without numbers', () => {
    const html = renderToString(<WordRail selectedWord={null} groups={groupRailWords([])} onJumpToWord={() => {}} />)
    expect(html).toContain('이 글에는 학습 중인 단어가 없어요')
    expect(html).not.toMatch(/이 글의 내 단어 · \d/)
    expect(html).not.toContain('data-rail-group')
  })
})
