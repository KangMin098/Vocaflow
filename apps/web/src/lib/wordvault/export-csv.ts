// apps/web/src/lib/wordvault/export-csv.ts
//
// 단어장 내보내기(CSV) — 지금 걸러 보이는 단어만 Anki·Quizlet·엑셀에서 바로 열리는 형태로.
// 엑셀이 한글을 깨뜨리지 않게 BOM 을 붙이고, 쉼표·따옴표·줄바꿈은 RFC 4180 으로 감싼다.

export interface CsvWord {
  word: string
  pos: string
  meaning: string
  exampleEn: string
  level: string
}

function cell(v: string): string {
  const s = v ?? ''
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function wordsToCsv(words: readonly CsvWord[]): string {
  const head = ['word', 'pos', 'meaning', 'example', 'level']
  const rows = words.map((w) => [w.word, w.pos, w.meaning, w.exampleEn, w.level].map(cell).join(','))
  return '﻿' + [head.join(','), ...rows].join('\r\n') + '\r\n'
}
