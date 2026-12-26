// apps/web/src/lib/play-factory/__tests__/word-tokens-sites.test.ts
// 공용 낱말 가르기(play-content/word-tokens) 를 쓰는 곳마다: 굽은 따옴표(’) 글이 곧은 ' 글과 같은 결과를 내고,
// 앎 판정 자리는 줄임꼴을 풀고(don't → do·not, Pip's → pip) 겉 낱말 자리는 줄임꼴을 한 낱말로 두는지 본다.
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => { throw new Error('테스트는 가짜 client 를 넘긴다') } }))

import { CONTENT_WORDS } from '@/app/kids/_data/content-words'
import { bookWordSet, checkBookBundle } from '../book-bundle'
import { playAllowedWords } from '../book-shelf-server'
import { classifyLoop } from '../guide-draft-input'
import { placementDraft } from '../book-adapter'
import { titleWords } from '../book-shelf'
import { pointCandidates } from '../book-workbench'
import { flaggedPages, suggestKidBand } from '../kid-judge'
import { countedMetWords } from '../premeet-split'
import { namesIn } from '../review-focus'
import { guideNameTokens } from '../guide-pack'
import { heardTarget } from '../../play-device/speech'
import { dictationPage, dictationTask, judgeDictation, wordsOf } from '../../play-content/guide-dictation'
import { meetDisplayWord } from '../../play-content/today-book-shelf'
import { draftPageWords } from '../../play-content/island3-readers.draft'

const curly = (s: string) => s.replace(/'/g, '’')

describe('book-bundle — 앎 판정', () => {
  it('bookWordSet: 줄임꼴은 풀고, 굽은 따옴표도 같다', () => {
    const straight = bookWordSet(["Pip's cat. Don't go! It's red. Let's run."])
    expect(bookWordSet([curly("Pip's cat. Don't go! It's red. Let's run.")])).toEqual(straight)
    for (const w of ['pip', 'cat', 'do', 'not', 'it', 'is', 'let', 'us', 'run']) expect(straight.has(w)).toBe(true)
    expect(straight.has("don't")).toBe(false)
    expect(straight.has('t')).toBe(false)
  })

  it('대화 카드: 줄임꼴 부분이 모두 범위 안이어야 하고, 굽은 따옴표도 같은 판정', () => {
    const ctx = { pageCount: 2, bookTexts: ['A cat.', 'A dog.'], allowed: new Set(['i', 'do', 'not', 'like', 'cats']) } as never
    const issuesOf = (answer: string) => checkBookBundle({ talk_card: { question_ko: '무엇을 좋아해?', answer_en: answer } } as never, ctx).issues.filter((i) => i.startsWith('대화 카드'))
    expect(issuesOf("I don't like cats.")).toEqual([])
    expect(issuesOf(curly("I don't like cats."))).toEqual([])
    expect(issuesOf("I can't like cats.")).toEqual(['대화 카드: Play 범위 밖 낱말 can'])
    expect(issuesOf(curly("I can't like cats."))).toEqual(['대화 카드: Play 범위 밖 낱말 can'])
  })
})

describe('book-shelf-server — 허용 집합 후보', () => {
  it('playAllowedWords: 줄임꼴을 풀어 사전에 묻고, 굽은 따옴표도 같은 후보', async () => {
    const asked = async (text: string) => {
      const seen: string[] = []
      const q = { select: () => q, in: (_c: string, list: string[]) => { seen.push(...list); return q }, lte: () => q, eq: () => Promise.resolve({ data: [], error: null }) }
      await playAllowedWords([text], { from: () => q } as never)
      return seen.sort()
    }
    const straight = await asked("Don't go, Pip's dog.")
    expect(await asked(curly("Don't go, Pip's dog."))).toEqual(straight)
    expect(straight).toEqual(expect.arrayContaining(['do', 'not', 'go', 'pip', 'dog']))
    expect(straight).not.toContain("don't")
  })
})

describe('guide-draft-input — 겉 낱말', () => {
  it('되풀이 문장 틀: 줄임꼴은 한 낱말, 굽은 따옴표도 같은 틀', () => {
    const pages = ["I'm a cat.", "I'm a dog.", "I'm a hen."].map((text, page) => ({ page, text, alt: '' }))
    const straight = classifyLoop({ pages, island: 1 })
    expect(straight.signals).toContain('repeated_frame:"i\'m a"x3')
    expect(classifyLoop({ pages: pages.map((p) => ({ ...p, text: curly(p.text) })), island: 1 }).signals).toEqual(straight.signals)
  })
})

describe('그 밖의 Play 낱말 가르기', () => {
  const word = Object.keys(CONTENT_WORDS).find((w) => /^[a-z]{3,}$/.test(w) && !w.endsWith('s'))!

  it('book-adapter 가리킬 낱말: 굽은 따옴표도 같다', () => {
    const draft = (text: string) => placementDraft({ bookId: 'b', bundleId: 'x', bundleRevision: 1, title: 'T', pageTexts: [text], bundleWords: [] })
    const straight = draft(`The ${word}'s hat. Don't go.`)
    expect(straight.pages[0].spots.map((s) => s.word)).toContain(word)
    expect(draft(curly(`The ${word}'s hat. Don't go.`))).toEqual(straight)
  })

  it('book-shelf 제목 낱말: Pip’s → pip, don’t → do·not', () => {
    expect([...titleWords(curly("Pip's Hat: Don't Go"))].sort()).toEqual([...titleWords("Pip's Hat: Don't Go")].sort())
    expect(titleWords(curly("Pip's Hat"))).toEqual(new Set(['pip', 'hat']))
  })

  it('book-workbench 후보: 굽은 따옴표도 같다', () => {
    const allowed = new Set(['pip', 'kite', 'red'])
    expect(pointCandidates(curly("Pip's kite isn't red."), allowed, [])).toEqual(pointCandidates("Pip's kite isn't red.", allowed, []))
    expect(pointCandidates("Pip's kite isn't red.", allowed, [])).toEqual(['pip', 'kite', 'red'])
  })

  it('kid-judge 걸림 낱말: 굽은 따옴표 쪽도 같은 판정', () => {
    const pages = ["The ghost's hat.", "Don't cry."]
    const row = { source: 'x', title: 'T', pages }
    expect(suggestKidBand({ ...row, pages: pages.map(curly) }).flags).toEqual(suggestKidBand(row).flags)
    expect(suggestKidBand(row).flags.map((f) => f.word)).toEqual(['ghost'])
    expect(flaggedPages(pages.map(curly), [{ word: 'ghost' }])).toEqual([1])
  })

  it('premeet 이름: 굽은 따옴표 이름도 같은 조각', () => {
    expect(countedMetWords(["o'neil"], { names: ['Mr O’Neil'] }).excluded.name).toEqual(["o'neil"])
  })

  it('review-focus 이름: Pip’s · Pip\'s → Pip', () => {
    expect(namesIn(curly("Look at Pip's hat."))).toEqual(['Pip'])
    expect(namesIn("Look at Pip's hat.")).toEqual(['Pip'])
  })

  it('guide-pack 이름 낱말: Pip’s → pip', () => {
    expect(guideNameTokens({ names: ['Pip’s Mom'] })).toEqual(guideNameTokens({ names: ["Pip's Mom"] }))
    expect(guideNameTokens({ names: ['Pip’s Mom'] })).toEqual(new Set(['pip', 'mom']))
  })

  it('speech 알아듣기: 굽은 따옴표 목표와 곧은 인식 결과가 같다', () => {
    expect(heardTarget('don’t', ["I don't know"])).toBe(true)
    expect(heardTarget("don't", ['I don’t know'])).toBe(true)
  })

  it('받아쓰기 조각: 줄임꼴은 한 조각(겉 낱말), 굽은 따옴표도 같다', () => {
    expect(wordsOf("Don't run, Pip.")).toEqual(["Don't", 'run', 'Pip'])
    expect(wordsOf(curly("Don't run, Pip."))).toEqual(["Don't", 'run', 'Pip'])
    const pages = [{ text: curly("Don't run, Pip."), audio: 'a.wav' }]
    expect(dictationPage(pages)).toBe(0)
    expect(dictationTask('build-sentence', pages, 0, 's')?.tiles.sort()).toEqual(["Don't", 'Pip', 'run'])
    expect(judgeDictation('build-sentence', curly("Don't run, Pip."), ["Don't", 'run', 'Pip'])).toBe(true)
  })

  it('미리 만나기 낱말 꼴: 굽은 따옴표 쪽 글에서도 이름 꼴을 찾는다', () => {
    expect(meetDisplayWord("pip's", [curly("The cat sees Pip's hat.")])).toBe("Pip's")
    expect(meetDisplayWord("pip's", ["The cat sees Pip's hat."])).toBe("Pip's")
  })

  it('섬 3 초안 쪽 낱말: 줄임꼴은 풀고 굽은 따옴표도 같다', () => {
    expect(draftPageWords(curly("Pip's cat isn't sad."))).toEqual(draftPageWords("Pip's cat isn't sad."))
    expect(draftPageWords("Pip's cat isn't sad.")).toEqual(['pip', 'cat', 'is', 'not', 'sad'])
  })
})
