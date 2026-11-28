// apps/web/src/components/csat/nav/CsatNavFrame.tsx
'use client'
// 레일이 없던 학습지도 화면(/csat/goal · 꼭지 풀기)을 메뉴 v3 에서는 같은 레일 · 탭 안에 둔다. 스위치가 꺼지면 그대로.
import type { ReactNode } from 'react'
import { Map as MapIcon } from 'lucide-react'

import type { RailExam } from '@/lib/csat/rail-data'
import { CsatShell } from '../home/CsatShell'
import { useNavV3 } from './CsatNav'

export function CsatNavFrame({ exams, children }: { exams: RailExam[]; children: ReactNode }) {
  if (!useNavV3()) return <>{children}</>
  return <CsatShell place="goal" pill={<><MapIcon size={13} aria-hidden="true" />학습지도</>} exams={exams} bare>{children}</CsatShell>
}
