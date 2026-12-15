// apps/web/src/components/wordvault/ExportCsvButton.tsx
//
// 지금 보이는(검색·난이도로 걸러진) 단어를 CSV 로 내려받는다 — Quizlet·Anki 로 옮기거나 인쇄용.
'use client'

import { Download } from 'lucide-react'

import { wordsToCsv, type CsvWord } from '@/lib/wordvault/export-csv'

export function ExportCsvButton({ words }: { words: readonly CsvWord[] }) {
  const disabled = words.length === 0
  const onClick = () => {
    const blob = new Blob([wordsToCsv(words)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'everyen-words.csv'
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`보이는 단어 ${words.length}개를 CSV로 내려받기`}
      title="CSV 내려받기"
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-md border border-bd bg-bg px-3 font-display text-xs font-semibold text-t2 hover:bg-bg2 hover:text-t1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:opacity-40"
    >
      <Download size={13} aria-hidden />
      <span className="hidden lg:inline">CSV</span>
    </button>
  )
}
