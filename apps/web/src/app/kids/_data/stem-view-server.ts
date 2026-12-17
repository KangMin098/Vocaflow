// apps/web/src/app/kids/_data/stem-view-server.ts
import 'server-only'
import { readStemUnit, homeTryHazards, type ExplorationStep, type ExplorationUnit } from '@/lib/play-factory/stem'
import type { StemQuestion, StemView, StemMoment, StemResponse, StemPick } from '@/lib/play-content/stem-view'
import type { ExploreGuardianView } from '@/components/kids/guide/GuardianExploreCard'

const options = (s: ExplorationStep) => s.options ?? []
const expected = (s: ExplorationStep) => Array.isArray(s.answer) ? s.answer : [s.answer]
const same = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((v, i) => v === b[i])
const validPick = (v: unknown, n: number) => typeof v === 'number' ? Number.isInteger(v) && v >= 1 && v <= n : typeof v === 'string' && !!v.trim() && v.length <= 120
const text = (s: string) => s.trim().toLowerCase().replace(/[.!?]+$/, '').replace(/\s+/g, ' ')

// 운영 권리 확인 자료가 없는 시범 유닛은 개발 허용 자녀와 이미 읽을 수 있는 책의 교집합에서만 사용한다.
export function reviewedTrial(meta: unknown, bookId: string, n: number, allowed: boolean): ExplorationUnit | null {
  if (!allowed) return null
  try {
    const u = readStemUnit(meta)
    if (!u || u.status !== 'draft' || u.centerBook.id !== bookId || ![4, 5, 6].includes(u.island) ||
      u.loop.estimate_scored !== false || !Number.isInteger(u.contentRevision) || u.contentRevision < 1 ||
      u.similarityCheck?.revision !== u.contentRevision || u.similarityCheck.ok !== true || !(u.similarityCheck.score < 0.3) ||
      homeTryHazards(u.parent).length) return null
    for (const role of ['english', 'fact', 'tone_safety']) {
      const review = u.reviews?.filter(r => r.revision === u.contentRevision && r.role === role).at(-1)
      if (review?.decision !== 'approved' || (role === 'tone_safety' && review.safetyChecklist !== true)) return null
    }
    const { wonder, story, find_out, really, say_write } = u.steps
    if (!wonder || !story || !find_out || !really || !say_write) return null
    for (const s of [wonder, story, find_out, really, say_write]) {
      if (!s.en.trim() || (s.pages ?? []).some(p => typeof p !== 'number' || !validPick(p, n))) return null
      if (s === story) continue
      const o = options(s)
      if (o.length < (s === say_write ? 1 : 2) || o.length > 8 || o.some(v => !validPick(v, n)) || new Set(o).size !== o.length) return null
      if (s === find_out || s === really) {
        const a = expected(s)
        if (!a.length || a.some(v => v === undefined || !o.includes(v)) || new Set(a).size !== a.length || !s.pages?.length) return null
      }
    }
    if (options(say_write).some(v => typeof v !== 'string')) return null
    return u
  } catch { return null }
}

export function stemView(u: ExplorationUnit): StemView {
  const { wonder, story, find_out, really, say_write } = u.steps
  const question = (s: ExplorationStep, pictures: boolean): StemQuestion => ({
    en: s.en, choices: [...options(s)], count: s === wonder ? 1 : expected(s).length, pictures,
  })
  return {
    revision: u.contentRevision, island: u.island, wonder: question(wonder!, true),
    story: story!.en, find: question(find_out!, u.island !== 5), really: question(really!, true),
    write: say_write!.en, lines: u.island === 4 ? 1 : options(say_write!).length,
  }
}

export function judgeStem(u: ExplorationUnit, r: StemResponse): StemMoment | null {
  const v = stemView(u)
  const valid = (a: StemPick[], q: StemQuestion) => Array.isArray(a) && a.length === q.count &&
    new Set(a).size === a.length && a.every(x => q.choices.includes(x))
  if (!r || r.revision !== v.revision || !v.wonder.choices.includes(r.wonder) || !valid(r.find, v.find) ||
      !valid(r.really, v.really) || !Array.isArray(r.writing) || r.writing.length !== v.lines ||
      r.writing.some(s => typeof s !== 'string' || !s.trim() || s.length > 180)) return null
  const lines = (options(u.steps.say_write!) as string[]).map(text)
  const comparable = v.find.count === 1 && v.find.choices.length === v.wonder.choices.length &&
    v.wonder.choices.every(x => v.find.choices.includes(x))
  return {
    revision: v.revision, wonder: r.wonder, find: r.find, changed: comparable ? r.wonder !== r.find[0] : null,
    findCorrect: same(r.find, expected(u.steps.find_out!)), reallyCorrect: same(r.really, expected(u.steps.really!)),
    writingMatched: v.lines === 1 ? lines.includes(text(r.writing[0])) : same(r.writing.map(text), lines),
  }
}

export function stemGuardian(u: ExplorationUnit, m: StemMoment): ExploreGuardianView {
  const p = u.parent
  const label = (v: StemPick) => typeof v === 'number' && u.island !== 5 ? `${v}쪽` : String(v)
  return {
    title: u.centerBook.title, meets: p.learnKo ?? '', questions: p.questionsKo ?? [],
    homeTry: p.homeTryKo ? { text: p.homeTryKo, materials: p.materialsKo?.split(',').map(x => x.trim()) ?? [] } : null,
    findAtHome: p.findAtHomeKo ?? null, misconception: p.misconceptionKo ?? null,
    thoughts: [{ question: u.steps.wonder!.en, picked: label(m.wonder) }, { question: u.steps.find_out!.en, picked: m.find.map(label).join(' → ') }],
    skills: (p.abilities ?? []).map(x => x === 'infer' ? 'reason' : x),
  }
}
