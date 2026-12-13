// apps/web/src/lib/library/sourcing/__tests__/work-key.test.ts
// 작품 키 — 부제 절단이 시리즈 권·속편을 한 작품으로 합치던 결함(2026-12-13 카탈로그 실측)의 회귀.
import { describe, expect, it } from 'vitest'
import { computeWorks, type DedupeRow } from '../../catalog/dedupe'
import { fullWorkTitle, normalizeWorkTitle, workKey } from '../work-key'

function row(id: string, source: string, title: string, author: string | null): DedupeRow {
  return { id, source, source_id: id, title, author, imported_book_id: null }
}

function keysOf(rows: DedupeRow[]) {
  const r = computeWorks(rows, [])
  return Object.fromEntries(r.patches.map((p) => [p.id, p.work]))
}

describe('normalizeWorkTitle — 권·속편 표지는 남긴다', () => {
  it('고전 장르 부제·판 표기는 여전히 버린다', () => {
    expect(normalizeWorkTitle('Pride and Prejudice: A Novel')).toBe('pride and prejudice')
    expect(normalizeWorkTitle('Frankenstein; Or, The Modern Prometheus')).toBe('frankenstein')
    expect(normalizeWorkTitle('Anne of Green Gables (version 2)')).toBe('anne of green gables')
    expect(normalizeWorkTitle('Rilla of Ingleside [1947 ed.] (Anne of Green Gables #8)')).toBe('rilla of ingleside')
    expect(normalizeWorkTitle('Bloody Sunday (1972)')).toBe('bloody sunday')
    expect(normalizeWorkTitle('Don Quixote - Vol. 1')).toBe(normalizeWorkTitle('Don Quixote - Vol. 2'))
    expect(normalizeWorkTitle('(Creating) A Bat And Ball Story')).toBe('')
  })
  it('속편 표지(ONCE AGAIN · Again!)와 편 표지(Part 2)는 남긴다', () => {
    expect(normalizeWorkTitle('Annual Haircut Day - ONCE AGAIN!')).toBe('annual haircut day once again')
    expect(normalizeWorkTitle('Annual Haircut Day- ONCE AGAIN!')).toBe('annual haircut day once again')
    expect(normalizeWorkTitle('The Hare & the Tortoise (Again!)')).toBe('hare the tortoise again')
    expect(normalizeWorkTitle('Adventure in a Cave (Part 2)')).toBe('adventure in a cave part 2')
    expect(normalizeWorkTitle('The Chronicles of Captain Blood (a.k.a. Captain Blood Returns)')).toBe('chronicles of captain blood')
  })
  it('괄호 안 대시는 괄호를 끊지 않는다', () => {
    expect(normalizeWorkTitle('Literacy Level 1 (6 - 9 years old)')).toBe('literacy level 1')
  })
  it('fullWorkTitle 은 시리즈 부제를 살리고 판 표기·장르 부제는 버린다', () => {
    expect(fullWorkTitle('Cat & Dog: Where Is Cat')).toBe('cat dog where is cat')
    expect(fullWorkTitle('Pride and Prejudice: A Novel')).toBe('pride and prejudice')
    expect(fullWorkTitle('Jane Eyre: An Illustrated Adaptation')).toBe('jane eyre')
    expect(fullWorkTitle('Last Of The Mohicans - A Narrative of 1757')).toBe('last of the mohicans')
  })
})

describe('computeWorks — 시리즈 권을 한 작품으로 합치지 않는다', () => {
  it('GDL 「Cat & Dog: Where Is Cat」 · 「Cat & Dog: Dog Is Cold」 는 서로 다른 대표 판본', () => {
    const w = keysOf([
      row('gdl-where', 'gdl', 'Cat & Dog: Where Is Cat', null),
      row('gdl-cold', 'gdl', 'Cat & Dog: Dog Is Cold', null),
    ])
    expect(w['gdl-where']!.key).toBe('cat dog where is cat|')
    expect(w['gdl-cold']!.key).toBe('cat dog dog is cold|')
    expect(w['gdl-where']!.primary).toBe(true)
    expect(w['gdl-cold']!.primary).toBe(true)
  })
  it('StoryWeaver 「Annual Haircut Day - ONCE AGAIN!」(150744) 는 1편과 다른 작품 · 같은 속편 두 판은 한 작품', () => {
    const w = keysOf([
      row('283', 'storyweaver', 'Annual Haircut Day', 'Rohini Nilekani'),
      row('150744', 'storyweaver', 'Annual Haircut Day - ONCE AGAIN!', 'Rohini Nilekani'),
      row('162976', 'storyweaver', 'Annual Haircut Day- ONCE AGAIN!', 'Rohini Nilekani'),
    ])
    expect(w['283']!.key).toBe('annual haircut day|nilekani')
    expect(w['150744']!.key).toBe('annual haircut day once again|nilekani')
    expect(w['162976']!.key).toBe(w['150744']!.key)
    expect(w['283']!.primary).toBe(true)
  })
  it('StoryWeaver 「Nanammal and Kamalathal Travel by Road / Air / Sea」 는 세 작품', () => {
    const w = keysOf([
      row('329919', 'storyweaver', 'Nanammal and Kamalathal Travel by Road', 'Menaka Raman'),
      row('371473', 'storyweaver', 'Nanammal and Kamalathal Travel by Air', 'Menaka Raman'),
      row('353163', 'storyweaver', 'Nanammal and Kamalathal Travel by Sea', 'Menaka Raman'),
    ])
    expect(new Set(Object.values(w).map((x) => x.key)).size).toBe(3)
    expect(Object.values(w).every((x) => x.primary)).toBe(true)
  })
  it('고전 부제(「Pride and Prejudice: A Novel」 · 「Frankenstein; Or, …」)는 다른 소스 판본과 여전히 한 작품', () => {
    const w = keysOf([
      row('se-pp', 'standard_ebooks', 'Pride and Prejudice', 'Jane Austen'),
      row('pg-pp', 'gutenberg', 'Pride and Prejudice: A Novel', 'Austen, Jane'),
      row('lv-pp', 'librivox', 'Pride and Prejudice (version 2)', 'Jane Austen'),
      row('lv-pp5', 'librivox', 'Pride and Prejudice (version 5)', 'Jane Austen'),
      row('se-fr', 'standard_ebooks', 'Frankenstein', 'Mary Shelley'),
      row('pg-fr', 'gutenberg', 'Frankenstein; Or, The Modern Prometheus', 'Shelley, Mary Wollstonecraft'),
    ])
    expect(w['pg-pp']!.key).toBe('pride and prejudice|austen')
    expect(w['lv-pp']!.key).toBe(w['se-pp']!.key)
    expect(w['lv-pp5']!.key).toBe(w['se-pp']!.key)
    expect(w['se-pp']!.primary).toBe(true)
    expect(w['pg-pp']!.primary).toBe(false)
    expect(w['pg-fr']!.key).toBe(w['se-fr']!.key)
  })
  it('시리즈 권을 가른 뒤에도 다른 소스의 같은 권과는 묶이고, 보유 책은 부제 살린 키로 대조한다', () => {
    const r = computeWorks(
      [
        row('gdl-where', 'gdl', 'Cat & Dog: Where Is Cat', 'Elke Leisink, René Leisink'),
        row('gdl-cold', 'gdl', 'Cat & Dog: Dog Is Cold', 'Elke Leisink, René Leisink'),
        row('lr-cold', 'lets_read', 'Cat & Dog: Dog Is Cold', 'Elke Leisink, René Leisink'),
      ],
      [{ id: 'book-cold', title: 'Cat & Dog: Dog Is Cold', author: 'Elke Leisink, René Leisink' }],
    )
    const w = Object.fromEntries(r.patches.map((p) => [p.id, p.work]))
    expect(w['lr-cold']!.key).toBe(w['gdl-cold']!.key)
    expect(w['gdl-cold']!.owned_book_id).toBe('book-cold')
    expect(w['gdl-where']!.owned_book_id).toBeNull()
  })
  it('workKey 는 소스 맥락 없이도 속편을 가른다(카탈로그 계획의 work 없는 행 대비)', () => {
    expect(workKey('Annual Haircut Day - ONCE AGAIN!', 'Rohini Nilekani')).not.toBe(workKey('Annual Haircut Day', 'Rohini Nilekani'))
  })
})
