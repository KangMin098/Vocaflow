// apps/web/src/components/kids/papercut/motion/blend-b/session.ts
export type Word = 'ring' | 'sing'
type AudioFile = { src: string; sha256: string }
export type Lesson = { course: string; revision: string; activity: string; audio: Record<Word, AudioFile> }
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
const days = new Map([
  ['i3-l11-u4-day-3', 1],
  ['i3-l11-u6-day-4', 2],
])
const pair: Word[] = ['ring', 'sing']
const other = (w: Word) => (w === 'ring' ? 'sing' : 'ring')
const source = {
  ring: '/kids/media/letter-island/words/ring.wav',
  sing: '/kids/media/phonics-island/words/sing.wav',
}
export type Source = Pick<Completion, 'course' | 'revision' | 'activity'>
export function releasedLesson({ course, revision, activity }: Source, approved: readonly Lesson[]) {
  const slot = days.get(course)
  if (!slot || revision !== '1' || activity !== course + '-activity-' + slot) return null
  const rows = approved.filter((c) => c.course === course && c.revision === revision && c.activity === activity)
  const lesson = rows[0]
  if (
    rows.length !== 1 ||
    !pair.every(
      (w) =>
        /^\/kids\/media\/(?:[\w-]+\/)+[\w-]+\.wav$/.test(lesson.audio?.[w]?.src) &&
        /^[0-9a-f]{64}$/.test(lesson.audio[w].sha256)
    ) ||
    lesson.audio.ring.sha256 === lesson.audio.sing.sha256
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
  const a = event.attempt,
    ask = a?.ask,
    word = ask?.say
  if (
    (word !== 'ring' && word !== 'sing') ||
    ask.clip !== source[word] ||
    ask.goal !== word[0] ||
    ask.contrast !== other(word)[0] ||
    !Array.isArray(ask.tests) ||
    ask.tests.length !== 1 ||
    ask.tests[0] !== ask.goal ||
    a.heardFull !== true ||
    typeof a.firstTry !== 'boolean' ||
    typeof a.hinted !== 'boolean'
  )
    return null
  const made = pair.find((w) => w[0] === a.picked)
  if (
    !made ||
    event.selectedWord !== made ||
    event.selectedClip !== source[made] ||
    event.completed !== (made === word)
  )
    return null
  return { lesson, made, retry: made !== word, priorHelp: !a.firstTry || a.hinted || event.replays > 0 }
}
export type Entry = NonNullable<ReturnType<typeof receive>>
type Phase = 'loading' | 'result' | 'prompt' | 'listening' | 'choose' | 'react' | 'retry' | 'done' | 'closed'
export class MeaningSession {
  phase: Phase = 'loading'
  choices: Word[] = [...pair]
  active: Word | null = null
  private goal: Word | null = null
  private count = 0
  private replays = 0
  private helped = false
  private ticket = 0
  constructor(
    readonly entry: Entry,
    private random: () => number = Math.random
  ) {}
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
    this.choices = this.random() < 0.5 ? [...pair] : [...pair].reverse()
  }
  settle() {
    if (this.phase === 'result') {
      if (this.entry.retry) {
        this.phase = 'closed'
        return 'retry-mill'
      }
      this.active = null
      this.goal = this.random() < 0.5 ? 'ring' : 'sing'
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
