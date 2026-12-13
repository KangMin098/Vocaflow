// apps/web/src/components/admin/PlayPipelinePanel.tsx
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth/require-admin'
import { listFactoryDrafts } from '@/lib/play-factory/server'
import { resolvePlayPlatformSources, type PlaySourceKind, type PlaySourceRef } from '@/lib/play-factory/platform-sources'
import { AdminScreenHelp } from './AdminScreenHelp'
import { PlayStoryRequests } from '@/app/admin/play/PlayStoryRequests'
import { PlayStoryAssetIntake } from '@/app/admin/play/PlayStoryAssetIntake'
import { PlayVideoSourceCuration } from '@/app/admin/play/PlayVideoSourceCuration'

export const PLAY_PIPELINES = {
  vocabulary: {title:'낱말 관문', href:'/admin/vocabulary', kind:null},
  pending: {title:'미등록 낱말', href:'/admin/pending-words', kind:null},
  vocab: {title:'주제별 단어장', href:'/admin/vocab/collections', kind:'word_set'},
  book: {title:'그림책', href:'/admin/curation', kind:'book'},
  compose: {title:'이야기 대본', href:'/admin/compose', kind:'compose'},
  comic: {title:'그림 장면', href:'/admin/comic', kind:'comic'},
  video: {title:'영상', href:'/admin/video', kind:'video', extraKinds:['open_video']},
  worksheet: {title:'워크시트', href:'/admin/csat', kind:'worksheet'},
} as const satisfies Record<string, {title:string; href:string; kind:PlaySourceKind|null; extraKinds?:readonly string[]}>

/** Shared source queues expose the same draft IDs used by assembly, without answer keys. */
export async function PlayPipelinePanel({pipeline}: {pipeline:keyof typeof PLAY_PIPELINES}) {
  const rule: {title:string; href:string; kind:PlaySourceKind|null; extraKinds?:readonly string[]} = PLAY_PIPELINES[pipeline]
  await requireAdmin(rule.href)
  try {
    const drafts = await listFactoryDrafts()
    const rows = await Promise.all(drafts.map(async draft => {
      const refs = ((draft.spec as unknown as {sourceRefs?:PlaySourceRef[]}).sourceRefs ?? []).filter(ref => ref.kind === rule.kind || (rule.extraKinds?.includes(ref.kind) ?? false))
      const sources = refs.length ? await resolvePlayPlatformSources(refs) : []
      return {draft, sources}
    }))
    return <section className="break-keep rounded-xl border border-[var(--bd)] p-4" aria-label={`everyEn Play ${rule.title}`}>
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">everyEn Play · {rule.title}</h2><AdminScreenHelp screen="play-platform" /></div>
      <p className="my-2 text-sm text-[var(--t2)]">이 공정에서 판정·발행한 원천 ID를 유닛에 연결합니다. 조립·검수·발행 시 원천 상태를 다시 확인합니다.</p>
      {pipeline === 'compose' && <><PlayStoryRequests /><PlayStoryAssetIntake /></>}
      {pipeline === 'video' && <><p className="text-sm"><Link className="inline-flex min-h-[44px] items-center underline focus-visible:outline focus-visible:outline-2" href="/admin/play/curation">Play 큐레이션 보드에서 단계별 할 일 보기</Link></p><PlayVideoSourceCuration /></>}
      {rows.length === 0 ? <p>연결을 요청한 Play 유닛이 없습니다.</p> : <ul className="divide-y divide-[var(--bd)]">{rows.map(({draft,sources}) => <li key={draft.id} className="py-3">
        <Link className="inline-flex min-h-[44px] items-center underline focus-visible:outline focus-visible:outline-2" href={`/admin/play?draft=${encodeURIComponent(draft.id)}`}>{draft.spec.title}</Link>
        <p className="text-sm">{draft.spec.id} · {draft.state} · V{draft.spec.vLevel}</p>
        {rule.kind === null ? <p className="text-sm">{draft.spec.words.join(' · ')}</p> : sources.length ? <ul>{sources.map(source => <li key={source.ref.id} className="text-sm">{source.title} · {source.ref.id} · {source.ready ? '원천 관문 통과' : source.issues.join(' / ')}</li>)}</ul> : <p className="text-sm text-[var(--t2)]">연결된 {rule.title} ID가 없습니다. 이 공정의 결과를 유닛 명세에 연결하세요.</p>}
      </li>)}</ul>}
    </section>
  } catch {
    return <section className="break-keep rounded-xl border border-[var(--bd)] p-4" role="status"><h2>everyEn Play · {rule.title}</h2><p>Play 연결 자료를 읽지 못했습니다. DB 적용 상태와 원천 공정을 확인하세요.</p></section>
  }
}
