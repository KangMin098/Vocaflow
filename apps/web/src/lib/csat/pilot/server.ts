// apps/web/src/lib/csat/pilot/server.ts
//
// 시범 화면에 내려 보낼 문항 — 구워 둔 골격(skeleton-data)에서 **문장 길이만** 뽑는다.
//   · 지문 글자 · 근거 인용(reveals) · 앵커(정답 근거 자리) · 정답 · 오답 방식은 싣지 않는다.
//     기존 문항 화면의 첫 응답(splitMapSentences — 문장 길이만)과 같은 경계다.
//   · 기능 스위치: 기본 꺼짐 · CSAT_PILOT='1' 일 때만 켜짐. 프로덕션 빌드(NODE_ENV=production)는 스위치와 무관하게 꺼짐(개발 전용).
import { loadItemSkeleton, skeletonExamMeta } from '@/lib/csat/skeleton'

import { PILOT_FORMS, type PilotBranch, type PilotForm } from './forms'

export const pilotSwitch = (v: string | undefined, nodeEnv: string | undefined) => nodeEnv !== 'production' && v === '1'
export const pilotEnabled = () => pilotSwitch(process.env.CSAT_PILOT, process.env.NODE_ENV)

/** 화면이 받는 문항 — 이름 · 갈래 · 문장 길이뿐. */
export interface PilotScreenItem {
  id: string
  branch: PilotBranch
  label: string
  /** 문장마다 글자 수(막대 폭) */
  sentences: number[]
}

export function pilotScreenItems(): Record<PilotForm, PilotScreenItem[]> {
  const labels = new Map(skeletonExamMeta().map((e) => [e.exam_id, e.label]))
  const build = (form: PilotForm) =>
    PILOT_FORMS[form].map((ref) => {
      const sk = loadItemSkeleton(ref.id)
      if (!sk) throw new Error(`pilot item skeleton missing: ${ref.id}`)
      const exam = ref.id.split('#')[0]
      return { id: ref.id, branch: ref.branch, label: `${labels.get(exam) ?? exam} ${sk.no}번`, sentences: sk.sentences.map((s) => s.chars) }
    })
  return { pre: build('pre'), post: build('post') }
}
