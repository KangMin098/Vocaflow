import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'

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
  return admin instanceof NextResponse ? admin : hash(admin.id)
}

// Only the server chooses the executable, script, actor and storage root.
// No client field is interpreted as a shell argument or command.
function invoke(owner: string, data: unknown): Promise<Record<string, unknown>> {
  return new Promise((accept, reject) => {
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => safeEnv.test(name)))
    const child = execFile(process.platform === 'win32' ? 'python.exe' : 'python3',
      ['-B','-X','utf8',tool,'api'], {cwd:repo, env, timeout:20000, windowsHide:true, maxBuffer:2_000_000},
      (err, stdout) => {
        if (err) return reject(err)
        try { accept(JSON.parse(stdout)) } catch { reject(Error('invalid response')) }
      })
    child.stdin?.on('error',reject)
    child.stdin?.end(JSON.stringify({actor:owner,data}))
  })
}

export async function POST(request: NextRequest) {
  const owner = await actor(request)
  if (typeof owner !== 'string') return owner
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
  if (!['create','list','status','pause','resume','accept'].includes(input?.action))
    return reply({error:'invalid_action'},400)
  try {
    const result=await invoke(owner,input)
    return reply(result,result.error ? 422 : 200)
  } catch {
    return reply({error:'로컬 실행기에 연결할 수 없습니다. Python 실행 환경을 확인하세요.'},503)
  }
}

export async function GET(request: NextRequest) {
  const owner = await actor(request)
  if (typeof owner !== 'string') return owner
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
