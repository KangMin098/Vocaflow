// apps/web/src/components/kids/papercut/motion/blend-b/session.ts
export type Word = keyof typeof spelling
type AudioFile = { src: string; sha256: string }
export type Lesson = {
  course: string
  revision: string
  activity: string
  audio: Record<string, AudioFile>
}
export type Completion = {
  course: string
  revision: string
  activity: string
  replays: number
  selectedWord: string
  selectedClip: string
  selectedClipEnded: boolean
  completed: boolean
  demonstration: boolean
  interrupted: boolean
  pendingAssessment: boolean
  attempt: {
    ask: { say: string; clip: string; goal: string; contrast: string; tests: readonly string[] }
    picked: string
    firstTry: boolean
    hinted: boolean
    heardFull: boolean
  }
}
export type Response = {
  practice: true
  firstTry: boolean
  priorHelp: boolean
  hinted: boolean
  heardFull: true
  replays: number
  goal: Word
  picked: Word
  right: boolean
}
export const lessonPairs = {
  'i3-l11-u4-day-3': ['ring', 'sing'],
  'i3-l11-u6-day-4': ['ring', 'sing'],
  'i3-l11-u1-day-3': ['ship', 'shop'],
  'i3-l12-u1-day-3': ['pick', 'sick'],
  'i3-l12-u3-day-3': ['try', 'dry'],
  'i3-l14-u1-day-3': ['tail', 'fail'],
  'i3-l14-u4-day-3': ['book', 'cook'],
  'i3-l15-u1-day-3': ['park', 'dark'],
} as const
export const spelling = {
  ring: ['r', 'i', 'ng'],
  sing: ['s', 'i', 'ng'],
  book: ['b', 'oo', 'k'],
  cook: ['c', 'oo', 'k'],
  ship: ['sh', 'i', 'p'],
  shop: ['sh', 'o', 'p'],
  pick: ['p', 'i', 'ck'],
  sick: ['s', 'i', 'ck'],
  try: ['t', 'r', 'y'],
  dry: ['d', 'r', 'y'],
  tail: ['t', 'ai', 'l'],
  fail: ['f', 'ai', 'l'],
  park: ['p', 'ar', 'k'],
  dark: ['d', 'ar', 'k'],
} as const
export const descriptions: Record<Word, string> = {
  ring: 'Jewellery',
  sing: 'Animal at a microphone',
  book: 'Turning pages',
  cook: 'Stirring soup',
  ship: 'Boat at sea',
  shop: 'Fruit store',
  pick: 'Choosing fruit',
  sick: 'Feeling ill',
  try: 'Attempting a jump',
  dry: 'Clothes without water',
  tail: 'Back of the animal',
  fail: 'Missing the basket',
  park: 'Trees and a swing',
  dark: 'Lights out',
}
function words(course: string): readonly [Word, Word] {
  return lessonPairs[course as keyof typeof lessonPairs]
}
export function courseClip(word: Word) {
  if (word === 'book') return '/kids/media/curriculum/book.wav'
  const island = ['ring', 'tail', 'park'].includes(word) ? 'letter' : 'phonics'
  return '/kids/media/' + island + '-island/words/' + word + '.wav'
}
export type Source = Pick<Completion, 'course' | 'revision' | 'activity'>
// Only completed direct activities before this day, from the selected release.
// The app filters completion evidence. No learner or account identifiers cross this boundary.
export type PriorActivity = { activity: string; revision: string }
export function priorContrast(course: string, completed?: readonly PriorActivity[]) {
  if (course !== 'i3-l11-u4-day-3' && course !== 'i3-l11-u6-day-4') return true
  if (!Array.isArray(completed)) return false
  const has = (id: string) => completed.some((x) => x?.activity === id && x.revision === '1')
  const ring = ['i2-l07-u4-day-3-activity-4', 'i2-l07-u6-day-2-activity-3', 'i2-l07-u6-day-3-activity-5']
  return ring.some(has) && has('i3-l11-u4-day-1-activity-1')
}
export function releasedLesson({ course, revision, activity }: Source, approved: readonly Lesson[]) {
  if (!Object.hasOwn(lessonPairs, course)) return null
  const slot = course === 'i3-l11-u6-day-4' ? 2 : 1
  if (!slot || revision !== '1' || activity !== course + '-activity-' + slot) return null
  const rows = approved.filter(
    (c) => c.course === course && c.revision === revision && c.activity === activity
  )
  const pair = words(course)
  const lesson = rows[0]
  if (
    rows.length !== 1 ||
    !pair.every(
      (w) =>
        /^\/kids\/media\/(?:[\w-]+\/)+[\w-]+\.wav$/.test(lesson.audio?.[w]?.src) &&
        /^[0-9a-f]{64}$/.test(lesson.audio[w].sha256)
    ) ||
    lesson.audio[pair[0]].sha256 === lesson.audio[pair[1]].sha256 ||
    lesson.audio[pair[0]].src === lesson.audio[pair[1]].src
  )
    return null
  return lesson
}
export function receive(course: string, event: Completion, approved: readonly Lesson[]) {
  if (
    event?.course !== course ||
    event.selectedClipEnded !== true ||
    event.interrupted !== false ||
    event.pendingAssessment !== false ||
    event.demonstration !== false ||
    !Number.isSafeInteger(event.replays) ||
    event.replays < 0
  )
    return null
  const lesson = releasedLesson(event, approved)
  if (!lesson) return null
  const pair = words(course)
  const at = pair[0] === 'ship' ? 1 : 0
  const letter = (word: Word) => spelling[word][at]
  const a = event.attempt,
    ask = a?.ask,
    word = pair.find((w) => w === ask?.say)
  if (
    !word ||
    ask.clip !== courseClip(word) ||
    ask.goal !== letter(word) ||
    ask.contrast !== letter(pair[0] === word ? pair[1] : pair[0]) ||
    !Array.isArray(ask.tests) ||
    ask.tests.length !== 1 ||
    ask.tests[0] !== ask.goal ||
    a.heardFull !== true ||
    typeof a.firstTry !== 'boolean' ||
    typeof a.hinted !== 'boolean'
  )
    return null
  const made = pair.find((w) => letter(w) === a.picked)
  if (
    !made ||
    event.selectedWord !== made ||
    event.selectedClip !== courseClip(made) ||
    event.completed !== (made === word)
  )
    return null
  return {
    pair,
    lesson,
    made,
    retry: made !== word,
    priorHelp: !a.firstTry || a.hinted || event.replays > 0,
  }
}
export type Entry = NonNullable<ReturnType<typeof receive>>
type Phase = 'loading' | 'result' | 'prompt' | 'listening' | 'choose' | 'react' | 'retry' | 'done' | 'closed'
export class MeaningSession {
  phase: Phase = 'loading'
  choices: Word[]
  active: Word | null = null
  private goal: Word | null = null
  private count = 0
  private replays = 0
  private helped = false
  private ticket = 0
  constructor(
    readonly entry: Entry,
    private random: () => number = Math.random
  ) {
    this.choices = [...entry.pair]
  }
  get hint() {
    return this.phase === 'choose' && this.helped ? this.goal : null
  }
  get canHelp() {
    return this.phase === 'choose' && this.count >= 2 && !this.helped
  }
  help() {
    if (this.canHelp) this.helped = true
  }
  ready() {
    if (this.phase === 'loading') {
      this.phase = 'result'
      this.active = this.entry.made
    }
  }
  private shuffle() {
    const { pair } = this.entry
    this.choices = this.random() < 0.5 ? [...pair] : [...pair].reverse()
  }
  settle() {
    if (this.phase === 'result') {
      if (this.entry.retry) {
        this.phase = 'closed'
        return 'retry-mill'
      }
      this.active = null
      this.goal = this.entry.pair[this.random() < 0.5 ? 0 : 1]
      this.shuffle()
      this.phase = 'prompt'
    } else if (this.phase === 'react') {
      this.phase = this.active === this.goal ? 'done' : 'retry'
    }
  }
  begin() {
    if (!this.goal || !['prompt', 'choose', 'retry'].includes(this.phase)) return null
    if (this.phase === 'choose') this.replays++
    if (this.phase === 'retry') this.shuffle()
    this.active = null
    this.phase = 'listening'
    return {
      ticket: ++this.ticket,
      file: this.entry.lesson.audio[this.goal],
      replays: this.replays,
      attempt: this.count + 1,
    }
  }
  end(ticket: number, heard: boolean) {
    if (ticket !== this.ticket || this.phase !== 'listening') return false
    this.phase = heard === true ? 'choose' : 'closed'
    return true
  }
  pick(index: number): Response | null {
    if (this.phase !== 'choose' || !this.goal || (index !== 0 && index !== 1)) return null
    this.active = this.choices[index]
    this.phase = 'react'
    return Object.freeze({
      practice: true,
      firstTry: this.count++ === 0,
      priorHelp: this.entry.priorHelp,
      hinted: this.helped,
      heardFull: true,
      replays: this.replays,
      goal: this.goal,
      picked: this.active,
      right: this.active === this.goal,
    })
  }
  close() {
    this.phase = 'closed'
    this.ticket++
  }
}
