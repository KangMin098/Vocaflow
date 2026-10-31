// apps/web/src/lib/csat/map/management/model.ts
// Versioned education catalog. This does not invent a new grading or diagnosis engine.
export const MAP_SCHEMA = 'vf.learning-map/1' as const
export type MaterialRole = 'explanation' | 'practice' | 'check' | 'transfer' | 'delayed'
export interface MapDomain { id: string; name: string; description: string; active: boolean }
export interface LearnerDescription { meaning: string; action: string; example: string; practice: string; criterion: string }
export interface CatalogTask {
  id: string; domain: string; name: string; goal: string; kind: 'atomic' | 'integrated'; active: boolean
  interpretation: 'preserve' | 'recheck'; learner: LearnerDescription; source: string; limitations: string
}
export interface CatalogRelation { id: string; from: string; to: string; kind: string; basis: string; source: string; approved: boolean; use: 'explanation' | 'existing_policy' }
export interface CatalogMaterial { id: string; task: string; role: MaterialRole; title: string; href: string; note: string }
export interface CatalogWorkspace { id: string; name: string; goal: string; core: string[]; support: string[]; materialIds: string[] }
export interface Crosswalk { from: string; to: string[]; kind: 'equivalent' | 'split' | 'merge' | 'replaced' | 'none'; note: string }
export interface MapDocument {
  schema: typeof MAP_SCHEMA; engineVersion: string; domains: MapDomain[]; tasks: CatalogTask[]; relations: CatalogRelation[]
  materials: CatalogMaterial[]; workspaces: CatalogWorkspace[]; crosswalk: Crosswalk[]
}
export interface MapDraft {
  id: string; base_release: string | null; title: string; note: string; document: MapDocument; revision: number
  state: 'draft' | 'reviewed' | 'applied'; created_by: string; updated_by: string; reviewed_by: string | null
  reviewed_at: string | null; release_id: string | null; created_at: string; updated_at: string
}
export interface MapRelease { id: string; title: string; note: string; document: MapDocument; created_by: string; created_at: string }
export interface MapControl { active_release: string | null; revision: number }
export interface MapEvent { id: number; action: string; actor_id: string; draft_id: string | null; release_id: string | null; note: string; created_at: string }
export interface ManagementSnapshot {
  installed: boolean; baseline: MapDocument; active: MapRelease | null; control: MapControl
  drafts: MapDraft[]; releases: Omit<MapRelease, 'document'>[]; events: MapEvent[]
  impact?: {planVersions:number|null;attempts:number|null}
}

const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const idOk = (x: unknown) => typeof x === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(x)
const str = (x: unknown, max = 8000) => typeof x === 'string' && x.length <= max
export function safeLearningHref(href: string): boolean {
  if (!href.startsWith('/') || href.startsWith('//') || /[\\\s\u0000-\u001f]/.test(href)) return false
  try {
    const u = new URL(href, 'https://vocaflow.invalid')
    return u.origin === 'https://vocaflow.invalid' && ['/csat', '/wordvault', '/flashcard', '/practice'].some(p => u.pathname === p || u.pathname.startsWith(`${p}/`))
      && !/%(?:2f|5c|2e)/i.test(u.pathname)
  } catch { return false }
}

/** Parse untrusted admin JSON before storing or projecting it. Unknown fields never reach learners. */
export function parseMapDocument(value: unknown): MapDocument {
  if (!obj(value) || value.schema !== MAP_SCHEMA || !str(value.engineVersion, 300)) throw new Error('지도 형식 또는 실행 기준이 올바르지 않습니다.')
  for (const key of ['domains', 'tasks', 'relations', 'materials', 'workspaces', 'crosswalk']) {
    if (!Array.isArray(value[key]) || (value[key] as unknown[]).length > 1000) throw new Error(`${key}: 목록 형식을 확인해 주세요.`)
  }
  const rows = (key: string) => (value[key] as unknown[]).map(x => { if (!obj(x)) throw new Error(`${key}: 항목 형식 오류`); return x })
  const text = (r: Record<string, unknown>, k: string, max = 8000) => { if (!str(r[k], max)) throw new Error(`${k}: 글자 수 또는 형식 오류`); return r[k] as string }
  const identifier = (r: Record<string, unknown>, k: string) => { if (!idOk(r[k])) throw new Error(`${k}: 식별자 형식 오류`); return r[k] as string }
  const bool = (r: Record<string, unknown>, k: string) => { if (typeof r[k] !== 'boolean') throw new Error(`${k}: 상태 형식 오류`); return r[k] as boolean }
  const ids = (r: Record<string, unknown>, k: string) => { if (!Array.isArray(r[k]) || (r[k] as unknown[]).length > 1000 || !(r[k] as unknown[]).every(idOk)) throw new Error(`${k}: 연결 형식 오류`); return [...r[k] as string[]] }
  const domains = rows('domains').map(r => ({ id: identifier(r, 'id'), name: text(r, 'name', 160), description: text(r, 'description'), active: bool(r, 'active') }))
  const tasks = rows('tasks').map((r): CatalogTask => {
    if (!obj(r.learner) || !['atomic','integrated'].includes(String(r.kind)) || !['preserve','recheck'].includes(String(r.interpretation))) throw new Error('TASK 종류·판정 또는 설명 형식 오류')
    return { id: identifier(r, 'id'), domain: identifier(r, 'domain'), name: text(r, 'name', 160), goal: text(r, 'goal'), kind: r.kind as CatalogTask['kind'], active: bool(r, 'active'), interpretation: r.interpretation as CatalogTask['interpretation'], learner: { meaning: text(r.learner, 'meaning'), action: text(r.learner, 'action'), example: text(r.learner, 'example'), practice: text(r.learner, 'practice'), criterion: text(r.learner, 'criterion') }, source: text(r, 'source'), limitations: text(r, 'limitations') }
  })
  const relations = rows('relations').map((r): CatalogRelation => {
    if (!['explanation','existing_policy'].includes(String(r.use)) || !['PREREQUISITE','SUPPORTS','PART_OF','INTEGRATES_WITH','TRANSFERS_TO','ALTERNATIVE_PATH','DIAGNOSE_WITH','REMEDIATES'].includes(String(r.kind))) throw new Error('관계 종류·사용 범위 오류')
    return { id: identifier(r,'id'), from: identifier(r,'from'), to: identifier(r,'to'), kind: text(r,'kind',100), basis: text(r,'basis'), source: text(r,'source'), approved: bool(r,'approved'), use: r.use as CatalogRelation['use'] }
  })
  const materials = rows('materials').map((r): CatalogMaterial => {
    if (!['explanation','practice','check','transfer','delayed'].includes(String(r.role))) throw new Error('활동 종류 오류')
    const href = text(r,'href',1500); if (href && !safeLearningHref(href)) throw new Error('학습 자료는 허용된 앱 내부 주소만 연결할 수 있습니다.')
    return { id: identifier(r,'id'), task: identifier(r,'task'), role: r.role as MaterialRole, title: text(r,'title',160), href, note: text(r,'note') }
  })
  const workspaces = rows('workspaces').map(r => ({ id: identifier(r,'id'), name: text(r,'name',160), goal: text(r,'goal'), core: ids(r,'core'), support: ids(r,'support'), materialIds: ids(r,'materialIds') }))
  const crosswalk = rows('crosswalk').map((r): Crosswalk => {
    if (!['equivalent','split','merge','replaced','none'].includes(String(r.kind))) throw new Error('대응 종류 오류')
    return { from: identifier(r,'from'), to: ids(r,'to'), kind: r.kind as Crosswalk['kind'], note: text(r,'note') }
  })
  const doc: MapDocument = { schema: MAP_SCHEMA, engineVersion: value.engineVersion as string, domains, tasks, relations, materials, workspaces, crosswalk }
  if (JSON.stringify(doc).length > 500000) throw new Error('지도 크기가 허용 범위를 넘었습니다.')
  return doc
}

export interface CatalogIssue { level: 'error' | 'warning'; target: string; message: string }
export function validateCatalog(doc: MapDocument, baseline: MapDocument, previous: MapDocument): CatalogIssue[] {
  const issues: CatalogIssue[] = []
  const add = (target: string, message: string, level: CatalogIssue['level'] = 'error') => issues.push({ level, target, message })
  const distinct = (rows: {id: string}[], label: string) => { const seen = new Set<string>(); for (const r of rows) { if (seen.has(r.id)) add(r.id, `${label} 식별자가 중복됩니다.`); seen.add(r.id) } }
  distinct(doc.domains,'영역'); distinct(doc.tasks,'TASK'); distinct(doc.relations,'관계'); distinct(doc.materials,'자료'); distinct(doc.workspaces,'학습 묶음')
  if (!doc.domains.some(d => d.active)) add('domains','활성 영역이 필요합니다.')
  const domains = new Map(doc.domains.map(d => [d.id,d])); const tasks = new Map(doc.tasks.map(t => [t.id,t])); const materials = new Map(doc.materials.map(m => [m.id,m]))
  if (doc.engineVersion !== baseline.engineVersion) add('engineVersion','이 화면에서 채점·추천 엔진을 변경할 수 없습니다.')
  for (const d of doc.domains) if (!d.name.trim()) add(d.id,'영역 이름이 필요합니다.')
  for (const t of doc.tasks) {
    if (!t.name.trim() || !t.goal.trim()) add(t.id,'TASK 이름과 수행 목표가 필요합니다.')
    if (!domains.has(t.domain) || (t.active && !domains.get(t.domain)?.active)) add(t.id,'활성 TASK는 활성 영역에 소속되어야 합니다.')
    if (t.active && (!t.learner.meaning.trim() || !t.learner.action.trim())) add(t.id,'학습자 설명과 독해 행동을 작성해 주세요.')
    const old = baseline.tasks.find(x => x.id === t.id)
    if (t.interpretation === 'preserve' && (!old || old.goal !== t.goal || old.kind !== t.kind)) add(t.id,'새 수행·의미 변경은 「새 기준 확인 필요」로 설정해야 합니다.')
    if (t.active && !doc.materials.some(m => m.task === t.id)) add(t.id,'연결된 학습자료가 없습니다. 설명만 제공됩니다.','warning')
  }
  for (const old of previous.tasks) {
    const next = tasks.get(old.id)
    if (!next) add(old.id,'기존 TASK는 삭제 대신 사용 종료하세요.')
    else if (old.active && (!next.active || next.interpretation !== old.interpretation || next.goal !== old.goal || next.kind !== old.kind) && !doc.crosswalk.some(c => c.from === old.id)) add(old.id,'의미 변경·종료에는 구체계 대응과 기록 처리 이유가 필요합니다.')
  }
  for (const r of doc.relations) {
    if (!tasks.has(r.from) || !tasks.has(r.to) || r.from === r.to) add(r.id,'관계의 출발·도착 TASK를 확인해 주세요.')
    if (r.approved && !r.basis.trim()) add(r.id,'검토한 관계에는 근거가 필요합니다.')
    if (r.use === 'existing_policy') {
      const old = baseline.relations.find(x => x.id === r.id)
      if (!old || JSON.stringify(old) !== JSON.stringify(r)) add(r.id,'새 관계는 설명용으로 연결하세요. 추천·평가 변경은 엔진 검증이 필요합니다.')
    }
  }
  const adjacency = new Map<string,string[]>()
  for (const r of doc.relations.filter(r => r.approved && ['PREREQUISITE','PART_OF'].includes(r.kind))) { const k = `${r.kind}:${r.from}`; adjacency.set(k,[...(adjacency.get(k) ?? []),r.to]) }
  for (const kind of ['PREREQUISITE','PART_OF']) {
    const visiting = new Set<string>(); const done = new Set<string>()
    const visit = (id: string): boolean => { if (visiting.has(id)) return true; if (done.has(id)) return false; visiting.add(id); for (const to of adjacency.get(`${kind}:${id}`) ?? []) if (visit(to)) return true; visiting.delete(id); done.add(id); return false }
    if (doc.tasks.some(t => visit(t.id))) add('relations',`${kind} 관계가 순환합니다.`)
  }
  for (const m of doc.materials) {
    if (!m.title.trim() || !safeLearningHref(m.href)) add(m.id,'자료 이름과 유효한 학습 주소를 입력하세요.')
    if (!tasks.has(m.task)) add(m.id,'자료에 연결한 TASK가 없습니다.')
    if (['check','delayed','transfer'].includes(m.role) && !baseline.materials.some(b => b.id === m.id && b.task === m.task && b.href === m.href && b.role === m.role)) add(m.id,'평가·전이 과제는 기존 검수·노출 경로를 통해 연결해야 합니다. 새 링크는 설명 또는 연습으로 등록하세요.')
  }
  for (const w of doc.workspaces) {
    if (!/^ws\.[a-z0-9-]{1,40}$/.test(w.id)) add(w.id,'학습 묶음 식별자는 ws.로 시작하는 영문·숫자·하이픈이어야 합니다.')
    if (!w.name.trim() || !w.core.length || [...w.core,...w.support].some(id => !tasks.has(id))) add(w.id,'학습 묶음 이름과 중심·보조 TASK를 확인해 주세요.')
    if (new Set([...w.core,...w.support]).size !== w.core.length + w.support.length) add(w.id,'학습 묶음의 중심·보조 TASK가 중복됩니다.')
    if (w.materialIds.some(id => !materials.has(id) || ![...w.core,...w.support].includes(materials.get(id)!.task))) add(w.id,'묶음 자료는 소속 TASK의 자료여야 합니다.')
  }
  const walked = new Set<string>()
  for (const c of doc.crosswalk) {
    if (walked.has(c.from)) add(c.from,'구체계 대응이 중복됩니다.'); walked.add(c.from)
    if (!previous.tasks.some(t => t.id === c.from) || c.to.some(id => !tasks.has(id)) || !c.note.trim()) add(c.from,'대응 대상과 판단 이유를 확인해 주세요.')
    if ((c.kind === 'none' && c.to.length !== 0) || (c.kind === 'split' && c.to.length < 2) || (!['none','split'].includes(c.kind) && c.to.length < 1)) add(c.from,'대응 종류에 맞는 신규 TASK를 선택하세요.')
  }
  return issues
}

export function catalogDiff(before: MapDocument, after: MapDocument) {
  return (['domains','tasks','relations','materials','workspaces'] as const).flatMap(kind => {
    const old = new Map(before[kind].map(x => [x.id,x])); const next = new Map(after[kind].map(x => [x.id,x]))
    return [...new Set([...old.keys(),...next.keys()])].flatMap(id => {
      const a = old.get(id); const b = next.get(id)
      if (JSON.stringify(a) === JSON.stringify(b)) return []
      return [{ kind, id, change: !a ? '추가' : !b ? '제거' : '변경', before: a ?? null, after: b ?? null }]
    })
  })
}

/** No private provenance, policies, candidate relations, hashes, review notes or crosswalk. */
export function learnerCatalog(doc: MapDocument, releaseId: string | null) {
  const domains = doc.domains.filter(d => d.active).map(d => ({ id: d.id, name: d.name, description: d.description }))
  const tasks = doc.tasks.filter(t => t.active && domains.some(d => d.id === t.domain)).map(t => ({ id: t.id, domain: t.domain, name: t.name, kind: t.kind, learner: { ...t.learner }, interpretation: t.interpretation }))
  const visible = new Set(tasks.map(t => t.id))
  return { releaseId, domains, tasks, relations: doc.relations.filter(r => r.approved && visible.has(r.from) && visible.has(r.to)).map(r => ({ id: r.id, from: r.from, to: r.to, kind: r.kind })), materials: doc.materials.filter(m => visible.has(m.task)).map(m => ({ id:m.id,task:m.task,role:m.role,title:m.title,href:m.href })), workspaces: doc.workspaces.filter(w => w.core.some(id => visible.has(id))).map(w => ({ id:w.id,name:w.name,goal:w.goal,core:w.core.filter(id => visible.has(id)),support:w.support.filter(id => visible.has(id)),materialIds:w.materialIds.filter(id => doc.materials.some(m => m.id === id && visible.has(m.task))) })) }
}
export type LearnerCatalog = ReturnType<typeof learnerCatalog>
