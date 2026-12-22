import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { NextRequest, NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { createAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const repo = resolve(process.cwd(), '../..')
const tool = resolve(repo, 'scripts/textbook/auto_reading.py')
const noStore = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
const reply = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: noStore })
const hash = (input: string | Buffer) => createHash('sha256').update(input).digest('hex')
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/
const safeEnv = /^(?:PATH|PATHEXT|SYSTEMROOT|WINDIR|SYSTEMDRIVE|COMSPEC|USERPROFILE|HOME|HOMEDRIVE|HOMEPATH|APPDATA|LOCALAPPDATA|TEMP|TMP|LANG|LC_ALL|PROGRAMFILES(?:\(X86\))?|PROGRAMDATA|PROCESSOR_ARCHITECTURE|NUMBER_OF_PROCESSORS|CODEX_HOME|CLAUDE_CONFIG_DIR|PLAYWRIGHT_BROWSERS_PATH)$/i

async function actor(request: NextRequest) {
  if (process.env.NODE_ENV === 'production' || process.env.DEV_ADMIN_BYPASS === '1' ||
      !['localhost', '127.0.0.1', '[::1]'].includes(request.nextUrl.hostname))
    return reply({error:'실제 관리자 인증을 사용하는 로컬 환경에서만 실행할 수 있습니다.'}, 403)
  const admin = await requireAdminApi()
  return admin instanceof NextResponse ? admin : { owner: hash(admin.id), role: admin.role }
}

// Saved learning-map demand lines this factory can supply. Only fields that do not
// identify a learner leave the database. The browser never supplies role or quantity.
const CAST_TASK = 'r.central_meaning'
type DemandLine = { id: string; demand_id: string; line_no: number; role: string; task_id: string; quantity: number }
async function demandLines(id?: string): Promise<DemandLine[]> {
  const db = createAdminClient() as unknown as SupabaseClient
  const base = db.from('workspace_content_demand_line').select('id, demand_id, line_no, role, task_id, quantity')
    .eq('task_id', CAST_TASK).in('role', ['guided_practice', 'independent_check'])
  const { data, error } = await (id ? base.eq('id', id).limit(2) : base.order('demand_id', { ascending: false }).limit(30))
  if (error || !Array.isArray(data)) throw Error('demand_unavailable')
  const rows = data as DemandLine[]
  if (!rows.every(r => uuid.test(r.id) && uuid.test(r.demand_id) && Number.isInteger(r.quantity) && r.quantity > 0)) throw Error('demand_shape')
  return rows
}

// Only the server chooses the executable, script, actor and storage root.
// No client field is interpreted as a shell argument or command.
function invoke(owner: string, data: unknown): Promise<Record<string, unknown>> {
  return new Promise((accept, reject) => {
    // 허용 목록만 넘긴다(NODE_ENV 도 넘기지 않음) — ProcessEnv 의 필수 NODE_ENV 칸은 타입에서만 맞춘다.
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => safeEnv.test(name))) as NodeJS.ProcessEnv
    const child = execFile(process.platform === 'win32' ? 'python.exe' : 'python3',
      ['-B','-X','utf8',tool,'api'], {cwd:repo, env, timeout:20000, windowsHide:true, maxBuffer:2_000_000, encoding:'utf8'},
      (err: Error | null, stdout: string) => {
        if (err) return reject(err)
        try { accept(JSON.parse(stdout)) } catch { reject(Error('invalid response')) }
      })
    child.stdin?.on('error',reject)
    child.stdin?.end(JSON.stringify({actor:owner,data}))
  })
}

export async function POST(request: NextRequest) {
  const who = await actor(request)
  if (who instanceof NextResponse) return who
  const owner = who.owner
  if (request.headers.get('origin') !== request.nextUrl.origin) return reply({error:'origin_required'},403)
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply({error:'json_required'},415)
  const body = request.body?.getReader()
  if (!body) return reply({error:'empty_request'},400)
  let input
  try {
    const chunks:Uint8Array[]=[]
    let size=0
    for (;;) {
      const next=await body.read()
      if (next.done) break
      size+=next.value.length
      if (size>3000) {
        await body.cancel()
        return reply({error:'body_too_large'},413)
      }
      chunks.push(next.value)
    }
    input=JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch { return reply({error:'invalid_json'},400) }
  if (!['create','list','status','pause','resume','accept','rework','demands'].includes(input?.action))
    return reply({error:'invalid_action'},400)
  if (input.action === 'demands' || input.spec?.origin?.kind === 'cast') {
    if (who.role !== 'admin') return reply({error:'학습지도 요청은 관리자(admin) 계정에서만 연결할 수 있습니다.'},403)
    try {
      if (input.action === 'demands') return reply({demands: await demandLines()})
      const id = input.spec.origin.line
      if (input.action !== 'create' || typeof id !== 'string' || !uuid.test(id)) return reply({error:'invalid_request'},400)
      const [line] = await demandLines(id)
      if (!line) return reply({error:'저장된 학습지도 요청 줄을 찾지 못했습니다. 목록을 새로고침해 주세요.'},422)
      if (line.quantity > 6) return reply({error:'요청 '+line.quantity+'문항은 한 주문 한도(6문항)를 넘습니다. 나누어 제작하는 기능은 지원 준비가 필요합니다.'},422)
      input.spec = {...input.spec, count: Math.ceil(line.quantity / 2),
        origin: {kind:'cast', line: line.id, demand: line.demand_id, role: line.role, task: line.task_id, quantity: line.quantity}}
    } catch { return reply({error:'학습지도 요청을 조회하지 못했습니다. 연결을 확인한 뒤 다시 시도하세요.'},503) }
  }
  try {
    const result=await invoke(owner,input)
    return reply(result,result.error ? 422 : 200)
  } catch {
    return reply({error:'로컬 실행기에 연결할 수 없습니다. Python 실행 환경을 확인하세요.'},503)
  }
}

export async function GET(request: NextRequest) {
  const who = await actor(request)
  if (who instanceof NextResponse) return who
  const owner = who.owner
  const id=request.nextUrl.searchParams.get('id') || ''
  const file=request.nextUrl.searchParams.get('file') || ''
  if (!uuid.test(id) || !/^(student|teacher|a|b)\.(html|pdf)$/.test(file))
    return reply({error:'invalid_file'},400)
  try {
    const r=await invoke(owner,{action:'download',id,file})
    if (typeof r.run!=='string'||!uuid.test(r.run)) return reply({error:'not_accepted'},403)
    const raw=await readFile(resolve(repo,'work/everyen-studio/reading-jobs',id,r.run,'files',file))
    if (hash(raw)!==r.sha256) return reply({error:'stale'},409)
    return new NextResponse(new Uint8Array(raw),{headers:{...noStore,
      'Content-Type':file.endsWith('.pdf')?'application/pdf':'text/html; charset=utf-8',
      'Content-Disposition':'attachment; filename="everyEN-'+id.slice(0,8)+'-'+file+'"',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; sandbox",
    }})
  } catch { return reply({error:'unavailable'},503) }
}
