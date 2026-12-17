// apps/web/src/lib/play-content/stem-view.ts
export type StemPick = number | string
export interface StemQuestion {
  en: string
  choices: StemPick[]
  count: number
  pictures: boolean
}
export interface StemView {
  revision: number
  island: number
  wonder: StemQuestion
  story: string
  find: StemQuestion
  really: StemQuestion
  write: string
  lines: number
}
export interface StemResponse {
  revision: number
  wonder: StemPick
  find: StemPick[]
  really: StemPick[]
  writing: string[]
}
export interface StemMoment {
  revision: number
  wonder: StemPick
  find: StemPick[]
  changed: boolean | null
  findCorrect: boolean
  reallyCorrect: boolean
  writingMatched: boolean
}
export type StemResult = Pick<StemMoment, 'findCorrect' | 'reallyCorrect' | 'writingMatched'> & {
  evidence: { find: number[]; really: number[] }
}
export type StemSubmit = (bookId: string, response: StemResponse) => Promise<StemResult>
