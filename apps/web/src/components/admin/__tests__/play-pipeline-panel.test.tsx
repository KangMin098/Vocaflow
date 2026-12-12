// apps/web/src/components/admin/__tests__/play-pipeline-panel.test.tsx
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks=vi.hoisted(()=>({auth:vi.fn(),list:vi.fn(),resolve:vi.fn()}))
vi.mock('@/lib/auth/require-admin',()=>({requireAdmin:mocks.auth}))
vi.mock('@/lib/play-factory/server',()=>({listFactoryDrafts:mocks.list}))
vi.mock('@/lib/play-factory/platform-sources',()=>({resolvePlayPlatformSources:mocks.resolve}))
vi.mock('../AdminScreenHelp',()=>({AdminScreenHelp:()=>null}))
vi.mock('@/app/admin/play/PlayVideoSourceCuration',()=>({PlayVideoSourceCuration:()=><p>VIDEO_SOURCE_CURATION</p>}))
vi.mock('next/link',()=>({default:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}))
import { PlayPipelinePanel } from '../PlayPipelinePanel'
const draft={id:'draft-id',state:'draft',spec:{id:'my-room',title:'My Room',vLevel:0,words:['bag','bed'],sourceRefs:[{kind:'book',id:'source-id'}]},manifest:{answer:'DO_NOT_RENDER'}}
beforeEach(()=>{vi.clearAllMocks();mocks.auth.mockResolvedValue({id:'admin'});mocks.list.mockResolvedValue([draft]);mocks.resolve.mockResolvedValue([{ref:{kind:'book',id:'source-id'},title:'Owned Book',ready:true,issues:[]}])})
describe('shared admin Play source visibility',()=>{
  it('renders actual draft and original source ID without answer bodies',async()=>{const html=renderToStaticMarkup(await PlayPipelinePanel({pipeline:'book'}));expect(html).toContain('My Room');expect(html).toContain('source-id');expect(html).toContain('원천 관문 통과');expect(html).not.toContain('DO_NOT_RENDER');expect(mocks.resolve).toHaveBeenCalledWith([{kind:'book',id:'source-id'}])})
  it('checks admin before reading service data',async()=>{mocks.auth.mockRejectedValue(new Error('denied'));await expect(PlayPipelinePanel({pipeline:'book'})).rejects.toThrow('denied');expect(mocks.list).not.toHaveBeenCalled()})
  it('does not show a failed source query as zero supply',async()=>{mocks.list.mockRejectedValue(new Error('offline'));expect(renderToStaticMarkup(await PlayPipelinePanel({pipeline:'book'}))).toContain('읽지 못했습니다')})
  it('lists curated open_video refs under the video pipeline with the curation screen',async()=>{mocks.list.mockResolvedValue([{...draft,spec:{...draft.spec,sourceRefs:[{kind:'book',id:'source-id'},{kind:'open_video',id:'ov-1'},{kind:'video',id:'v-1'}]}}]);mocks.resolve.mockResolvedValue([]);const html=renderToStaticMarkup(await PlayPipelinePanel({pipeline:'video'}));expect(html).toContain('VIDEO_SOURCE_CURATION');expect(mocks.resolve).toHaveBeenCalledWith([{kind:'open_video',id:'ov-1'},{kind:'video',id:'v-1'}])})
  it('puts the exact requested vocabulary in the existing dictionary queue',async()=>{expect(renderToStaticMarkup(await PlayPipelinePanel({pipeline:'vocabulary'}))).toContain('bag · bed');expect(mocks.resolve).not.toHaveBeenCalled()})
})
