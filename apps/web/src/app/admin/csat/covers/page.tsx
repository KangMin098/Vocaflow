// apps/web/src/app/admin/csat/covers/page.tsx
// 표지 — 「책으로 내기」 앞 단계. 그림 판(Codex)을 주문하고 고른다(COVER-IMAGE-WORKORDER 7절).
//
// ⚠️ 표지 대장이 없는 DB(마이그레이션 미적용)에서도 깨지지 않는다 — 격자는 코드 정본에서 그리고
//   「표지 공정 준비 중(DB 미적용)」을 말한다(`loadTextbookCoverBoard`).

import { requireAdmin } from '@/lib/auth/require-admin'
import { loadTextbookCoverBoard } from '@/lib/csat/cover-art-view'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { CoverArtBoard } from '@/components/admin/cover-art/CoverArtBoard'

import { orderCoversAction, pickCandidateAction } from './actions'

export const dynamic = 'force-dynamic'

export default async function AdminCsatCoversPage() {
  await requireAdmin('/admin/csat/covers')
  const view = await loadTextbookCoverBoard(Date.now())
  // 액션은 여기서 내린다 — 화면이 직접 import 하면 렌더 테스트가 인증 경로까지 끌고 온다.
  return (
    <CoverArtBoard
      view={view}
      onOrder={orderCoversAction}
      onPick={pickCandidateAction}
      help={<AdminScreenHelp screen="csat-covers" />}
    />
  )
}
