import { effects } from './studio-effects'
import { axes, evaluate, worksheet, type Worksheet } from './market-quality'

const validHash = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v)
const meaningful = (v: unknown): v is string =>
  typeof v === 'string' && v.trim().length > 0 && !/^(?:null|none|미확인|미측정|n\/a|tbd|unknown|placeholder|-)+$/i.test(v.trim())
const unique = (values: string[]) => new Set(values.map(v => v.trim().normalize('NFKC').toLowerCase())).size === values.length

function requireEvidence(ok: unknown, error: string): asserts ok {
  if (!ok) throw new Error(error)
}

// Read bytes only in browser memory. Never render or forward a publisher's file.
export async function studyHash(file: Blob, maxSize = 64 * 1024 * 1024) {
  requireEvidence(file.size > 0 && file.size <= maxSize, '빈 파일이거나 파일 크기 제한을 넘었습니다.')
  const bytes = await file.arrayBuffer()
  requireEvidence(bytes.byteLength === file.size, '읽은 파일의 길이가 다릅니다.')
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

export function studyTemplate(digest: string, external: string[]) {
  const artifacts = [digest, ...external]
  requireEvidence(artifacts.length === 4 && artifacts.every(validHash) && unique(artifacts), '서로 다른 비교 실물 3종을 선택하세요.')
  return {
    schema: 'vf.studio-study/1',
    origin: '', marginPP:null as number|null, minN:null as number|null, independentUnits:false, fixedStopping:false,
    condition: '',
    population: '',
    medium: '',
    helpRule: '',
    taskEquivalence: '',
    timeLimitSec: 0,
    preregisteredAt: '',
    analysis: '',
    limitations: '',
    permissionRef: '',
    books: worksheet(digest).books.map((b, i) => ({ ...b, artifact: artifacts[i]! })),
    participants: [{
      code: '',
      baseline: null as number | null,
      runs: artifacts.map(artifact => ({
        artifact, task: '', observedAt: '', seconds: 0, help: 0, independent: null as boolean | null,
        explained: null as boolean | null, corrected: null as boolean | null, reason: '',
      })),
    }],
  }
}
type Study = ReturnType<typeof studyTemplate>
type Run = Study['participants'][number]['runs'][number]
const time = (v: unknown) => typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v)
  && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().replace('.000Z','Z') === v ? Date.parse(v) : NaN

// Descriptive crossover analysis only. The records and study origin are not authenticated.
function measure(study: Study, artifacts: string[]) {
  const rows = study.participants
  requireEvidence(Array.isArray(rows) && rows.length >= 2 && rows.length <= 5000, '교차 순서를 확인할 수 있는 서로 다른 참여자 기록이 필요합니다.')
  const codes = new Set<string>()
  const positions = artifacts.map(() => new Set<number>())
  const totals = artifacts.map(() => [] as Run[])
  const byPerson: Run[][] = []
  for (const row of rows) {
    requireEvidence(typeof row.code === 'string' && /^P[0-9]{3,8}$/.test(row.code) && !codes.has(row.code), '고유한 비식별 참여 코드 P001 형식을 사용하세요.')
    codes.add(row.code)
    requireEvidence(typeof row.baseline === 'number' && row.baseline >= 0 && row.baseline <= 100, '사전 수행률을 0~100으로 기록하세요.')
    requireEvidence(Array.isArray(row.runs) && row.runs.length === 4 && unique(row.runs.map(r => r.artifact))
      && unique(row.runs.map(r => r.task)), '한 참여자에게 서로 다른 네 판본과 네 과제를 실제 순서대로 기록하세요.')
    const ordered: Run[] = []
    let after = time(study.preregisteredAt)
    row.runs.forEach((r, pos) => {
      const book = artifacts.indexOf(r.artifact)
      const at = time(r.observedAt)
      requireEvidence(book >= 0 && meaningful(r.task) && at > after && at <= Date.now(), '연구 설계 이후의 실제 시작 시각과 대응 과제를 확인하세요.')
      requireEvidence(Number.isSafeInteger(r.seconds) && r.seconds > 0 && r.seconds <= study.timeLimitSec &&
        Number.isSafeInteger(r.help) && r.help >= 0 && typeof r.independent === 'boolean' &&
        (!r.independent || r.help === 0) && typeof r.explained === 'boolean' &&
        (r.independent ? r.corrected === null : typeof r.corrected === 'boolean') && meaningful(r.reason),
      '시간·도움·독립 성공·근거 설명·교정 성공·비식별 이유를 확인하세요. 독립 성공은 도움 0회, 교정 null입니다.')
      after = at + r.seconds * 1000 - 1
      requireEvidence(after < Date.now(), '아직 끝나지 않은 회차입니다.')
      positions[book]!.add(pos)
      totals[book]!.push(r)
      ordered[book] = r
    })
    byPerson.push(ordered)
  }
  requireEvidence(positions.every(p => p.size > 1), '각 교재를 두 위치 이상에서 사용하도록 순서를 교차하세요.')
  const mean = (values: number[]) => values.reduce((sum, x) => sum + x, 0) / values.length
  requireEvidence(study.fixedStopping===true && study.independentUnits===true && typeof study.minN==='number' &&
    study.minN>=2 && study.minN<=5000 && typeof study.marginPP==='number' && study.marginPP>0 && study.marginPP<100,
    '독립 참여자·고정 중단 규칙·사전 표본 수·최소 차이를 확인하세요.')
  const intervals=effects(byPerson.map(row=>row.map(r=>{
    if(typeof r.independent!=='boolean') throw Error('independent_missing')
    return {independent:r.independent}
  })),study.marginPP!,study.minN!)
  const metrics=totals.map((runs, i) => {
    const paired = byPerson.map(row => Number(row[0]!.independent) - Number(row[i]!.independent))
    const gap = mean(paired)
    const n = paired.length
    const se = Math.sqrt(paired.reduce((sum, d) => sum + (d - gap) ** 2, 0) / (n * (n - 1)))
    return {
      role: study.books[i]!.role, n,
      independent: runs.filter(r => r.independent).length,
      explained: runs.filter(r => r.explained).length,
      errors: runs.filter(r => !r.independent).length,
      recovered: runs.filter(r => r.corrected).length,
      help: runs.reduce((sum, r) => sum + r.help, 0),
      meanSec: mean(runs.map(r => r.seconds)),
      pairedGapPP: i === 0 ? null : 100 * gap,
      pairedSEPP: i === 0 ? null : 100 * se,
    }
  })
  return {metrics,intervals}
}

async function bindStudy(digest: string, external: string[], records: Blob) {
  const template = studyTemplate(digest, external)
  const hash = await studyHash(records, 4_000_000)
  const data: Study = JSON.parse((await records.text()).replace(/^\uFEFF/, ''))
  requireEvidence(data.schema === template.schema && data.origin === 'observed-learners',
    '실제 학습자 관찰 기록만 대상으로 합니다. AI·합성 자료로 실증할 수 없습니다.')
  requireEvidence([data.condition, data.population, data.medium, data.helpRule, data.taskEquivalence, data.analysis,
    data.limitations, data.permissionRef].every(meaningful) && Number.isSafeInteger(data.timeLimitSec) && data.timeLimitSec > 0,
    '대상·매체·도움·과제 동등성·시간·분석 계획·한계·이용 근거가 모두 필요합니다.')
  requireEvidence(Array.isArray(data.books) && data.books.length === 4 && data.books.every((b, i) =>
    b.artifact === template.books[i]!.artifact && b.role === template.books[i]!.role &&
    meaningful(b.edition) && meaningful(b.pages) && b.matched === true) && unique(data.books.map(b => b.edition)),
  '기록의 판본·실물 해시·확인 쪽·조건 일치 여부가 현재 입력과 다릅니다.')
  const {metrics,intervals} = measure(data, template.books.map(b => b.artifact))
  const sheet = worksheet(digest)
  sheet.learnerStudy = hash
  sheet.condition = data.condition
  sheet.books = data.books.map(({role, artifact, edition, pages, matched}) => ({role, artifact, edition, pages, matched}))
  for (const review of sheet.reviews) review.products.forEach((product, i) => { product.artifact = sheet.books[i]!.artifact })
  return { sheet, metrics, intervals }
}

export async function studyWorksheet(digest: string, external: string[], records: Blob) {
  return (await bindStudy(digest, external, records)).sheet
}

export type Screening={digest:string;status:string;proof:string}
export async function compareStudy(digest: string, files: Blob[], records: Blob, scores: Worksheet,screening?:Screening) {
  requireEvidence(screening?.digest===digest && screening.status==='pass' && validHash(screening.proof),'같은 판본의 서버 검수 확인이 필요합니다.')
  const hashes: string[] = []
  for (const f of files) hashes.push(await studyHash(f))
  const { sheet, metrics, intervals } = await bindStudy(digest, hashes, records)
  requireEvidence(scores.learnerStudy === sheet.learnerStudy && scores.condition === sheet.condition &&
    scores.books.every((b, i) => {
      const source = sheet.books[i]!
      return b.edition === source.edition && b.pages === source.pages && b.artifact === source.artifact && b.matched === true
    }), '평가표가 이 학습 기록·판본·대응 쪽과 일치하지 않습니다.')
  const report = evaluate({
    digest, reviewedDigest: screening!.digest, worksheet: sheet, findings: [],
    brief: axes.map(a => a + ' 근거와 반례를 재점검하세요.'),
  }, scores)
  if (intervals.some(x=>!x.aboveMargin)) {
    report.missing.push('사전 최소 차이·표본 수·동시 구간·보정 검정의 충족 근거가 부족합니다.')
    if(!report.repair.length&&!report.dispute.length) report.status='근거 대기'
  }
  // Return no raw records, private evidence excerpts, or self-asserted authorization flags.
  return {
    digest, hashes, studyHash: sheet.learnerStudy, metrics, intervals, report, receipt:screening!.proof,
    authenticityVerified: false as const, claimAuthorized: false as const, publication: false as const,
  }
}
