// apps/web/src/components/practice/r0-single-mc-shell/R0SingleMcDevClient.tsx
//
// 개발 페이지의 클라이언트 경계 — 실제 라우터와 실제 UUID 생성기를 셸에 잇는다.
// 서버 action(readR0McStatus · submitR0Mc)은 서버 페이지가 prop 으로 넘긴다. 새 시도 ID 는 셸의 명시적 시작에서만 만든다.

'use client'

import { useRouter } from 'next/navigation'

import type { R0McLoadResult, R0ShellActions } from './load-types'
import { R0SingleMcShell } from './R0SingleMcShell'

interface Props {
  load: R0McLoadResult
  material: string
  attempt: string | null
  submit: R0ShellActions['submit']
  readStatus: R0ShellActions['readStatus']
}

export function R0SingleMcDevClient({ load, material, attempt, submit, readStatus }: Props) {
  const router = useRouter()
  return (
    <R0SingleMcShell
      load={load}
      material={material}
      attempt={attempt}
      actions={{ submit, readStatus }}
      navigate={{ replace: (href) => router.replace(href), refresh: () => router.refresh() }}
      newAttemptId={() => crypto.randomUUID().toLowerCase()}
    />
  )
}
