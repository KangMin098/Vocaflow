// apps/web/src/components/csat/theater/lazy.tsx
'use client'
// 문항 화면(page.tsx)의 극장 갈래 전용 클라이언트 조각을 따로 떼어 싣는다.
//   정적 import 면 극장을 그리지 않는 묶음 흐름(ItemFlow)에서도 같은 page 청크에 실려
//   제출 전에 원장 오답 자료(갈래 이름 · 오답 물음 · 통념 · 한 줄)가 브라우저로 내려갔다(KNOWN_GAPS 「남은 경로」).
//   dynamic 으로 감싸 극장 갈래가 실제로 그려질 때만 그 청크를 받는다 — SSR 은 그대로(ssr 기본값).
import dynamic from 'next/dynamic'

export const AnalysisTheater = dynamic(() => import('./AnalysisTheater').then((m) => m.AnalysisTheater))
export const CohesionPanel = dynamic(() => import('./CohesionPanel').then((m) => m.CohesionPanel))
