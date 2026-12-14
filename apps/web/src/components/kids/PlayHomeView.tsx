// apps/web/src/components/kids/PlayHomeView.tsx
'use client'
import { KidsHome } from './KidsApp'
import { bindHome, type PlayHomeData } from '@/lib/play-port/home'
import type { PlayCommands } from '@/lib/play-port/contract'
import { PlayTodayBook } from './PlayTodayBook'
import { checkTodayBookAnswer, recordTodayBookRead } from '@/app/kids/_data/today-book-actions'

/** 홈 스냅샷 + 데이터 입구(웹: 서버 액션 · 패드 앱: HTTP) → 같은 Play 홈 화면. */
export function PlayHomeView({ data, port }: { data: PlayHomeData; port: PlayCommands }) {
  const childId = data.selectedProfileId
  // 예산 15분이라 어제 미룬 오늘의 책 — 오늘 홈의 첫 순서(§5.2).
  const todayBook = data.mode === 'curriculum' && data.todayBook ? data.todayBook : null
  const home = <KidsHome key={childId ?? 'none'} {...bindHome(data, port)} />
  if (!todayBook) return home
  return <>
    <div className="kids-today-book-first" data-slot="next-day-first" style={{ display: 'flex', justifyContent: 'center', padding: 16 }}>
      <PlayTodayBook pick={todayBook} onRecord={childId ? (bookId, mode, responses) => recordTodayBookRead(childId, bookId, mode, responses) : undefined} onCheck={childId ? (bookId, index, choice) => checkTodayBookAnswer(childId, bookId, index, choice) : undefined} />
    </div>
    {home}
  </>
}
