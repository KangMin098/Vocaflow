// apps/web/src/lib/csat/map/management/__tests__/learner-boundary.test.tsx
import { describe,it,expect,vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
vi.mock('@/lib/analytics/client',()=>({track:vi.fn()}))
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()})}))
import { baselineCatalog } from '../baseline'
import { learnerCatalog } from '../model'
import { ManagedLearningMap } from '@/components/csat/diagnosis/map/ManagedLearningMap'
import fs from 'node:fs'
import path from 'node:path'
describe('learner map separation',()=>{
  it('renders learning actions while excluding private model administration',()=>{
    const d=baselineCatalog();d.tasks[0].source='private-review-source';d.tasks[0].limitations='private-research-state'
    const html=renderToStaticMarkup(<ManagedLearningMap catalog={learnerCatalog(d,'release')} states={{}} initialTask="v.core_meaning"/>)
    expect(html).toContain('실제 문제를 풀 때');expect(html).toContain('뜻을 가리고');expect(html).toContain('내 단어 복습')
    for(const value of ['private-review-source','private-research-state','교수·콘텐츠 준비','연구 근거 v1.4','csat_map_command'])expect(html).not.toContain(value)
  })
  it('preserves no-data and failed-read distinctions without inventing achievement',()=>{
    const d=baselineCatalog();d.tasks[0].interpretation='recheck'
    const html=renderToStaticMarkup(<ManagedLearningMap catalog={learnerCatalog(d,'r')} states={{}} readError initialTask="v.core_meaning"/>)
    expect(html).toContain('수행 기록을 불러오지 못했어요');expect(html).toContain('새 기준으로 확인이 필요해요');expect(html).not.toContain('숙달률')
    expect(html).toContain('기록을 확인할 수 없어요')
    expect(html).not.toContain('아직 확인하지 않았어요')
    expect(html).toContain('수행 기록 다시 불러오기')
  })
  it('keeps successful empty records distinct from an unavailable read',()=>{
    const html=renderToStaticMarkup(<ManagedLearningMap catalog={learnerCatalog(baselineCatalog(),'r')} states={{}} initialTask="v.core_meaning"/>)
    expect(html).toContain('아직 확인하지 않았어요')
    expect(html).not.toContain('기록을 확인할 수 없어요')
    expect(html).not.toContain('수행 기록 다시 불러오기')
  })
  it('removes research-review ledgers and platform coverage from the original learner detail',()=>{
    const src=fs.readFileSync(path.resolve(process.cwd(),'src/components/csat/diagnosis/map/TaskInspector.tsx'),'utf8')
    expect(src).not.toContain('data-testid="inspector-research"');expect(src).not.toContain('data-testid="inspector-coverage"')
    expect(src).toContain('LearnerEvidenceSummary');expect(src).toContain('inspector-study-why')
    expect(src).not.toContain('FQ_READER_LABEL');expect(src).not.toContain('BEHAVIOR_STATUS_LABEL')
  })
  it('does not query or serialize administrative supply and qualification diagnostics',()=>{
    const src=fs.readFileSync(path.resolve(process.cwd(),'src/lib/csat/map/load.ts'),'utf8')
    expect(src).not.toContain('loadSupplyLedger(');expect(src).not.toContain('loadFqReader(')
    expect(src).not.toMatch(/^\s+supplyLedger,$/m);expect(src).not.toMatch(/^\s+fqReader,$/m)
    expect(src).toContain('executableTransferTargets(targets, assessmentExposure)')
    expect(src).toContain('compactLedger(studyLedger, studyCandidates)')
  })
})
