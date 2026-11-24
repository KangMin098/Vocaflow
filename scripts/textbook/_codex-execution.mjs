// scripts/textbook/_codex-execution.mjs
// 현재 역할 파일과 실제 CLI 실행 기록의 입출력 해시를 결속한다. 앞 회차·다른 문항 판은 재사용하지 않는다.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { parseNativeResult, validateStdinResult } from './_codex-stdin.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
export function codexExecutionProof(dir, run, itemId, digest) {
  const log = path.join(dir, 'codex-runs.jsonl')
  if (!fs.existsSync(log)) return null
  let records
  try { records = fs.readFileSync(log, 'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse) } catch { return null }
  for (const file of fs.readdirSync(dir).filter(f => /^chunk-\d+\.analyst\.out\.json$/.test(f))) {
    const chunk = file.match(/^chunk-(\d+)/)[1]
    const sessions = {}
    const outputs = {}
    const nativeSessions = new Set()
    let ok = true
    for (const phase of ['blind', 'setter', 'analyst', 'tutor']) {
      const persona = phase === 'blind' ? 'setter' : phase
      const step = persona === 'setter' ? (phase === 'blind' ? 'blind' : 'open') : null
      const input = phase === 'blind' ? path.join(dir, 'blind', `chunk-${chunk}.setter.blind.json`) : path.join(dir, `chunk-${chunk}.${persona}.json`)
      const output = input.replace(/\.json$/, '.out.json')
      if (!fs.existsSync(input) || !fs.existsSync(output)) { ok = false; break }
      const inputHash = sha(fs.readFileSync(input)), outputHash = sha(fs.readFileSync(output))
      let data
      try { data = JSON.parse(fs.readFileSync(output, 'utf8')) } catch { ok = false; break }
      if (data.reviewer_model !== 'codex' || !data.items?.some(it => it.id === itemId && it.reviewed_digest === digest)) { ok = false; break }
      const record = records.find(r => r.run === run && r.chunk === chunk && r.persona === persona && r.step === step && r.exit === 0 && r.broken === 0 && r.session === data.reviewer_session && r.input_sha256 === inputHash && r.output_sha256 === outputHash)
      if (!record) { ok = false; break }
      if (record.transport != null && !['file', 'stdin-readonly'].includes(record.transport)) { ok = false; break }
      if (record.transport === 'stdin-readonly') {
        try {
          const receiptPath = path.resolve(dir, record.receipt)
          const root = path.resolve(dir, 'native-stdin') + path.sep
          if (!receiptPath.startsWith(root)) throw new Error('receipt outside native-stdin')
          const bytes = fs.readFileSync(receiptPath), receipt = JSON.parse(bytes)
          if (sha(bytes) !== record.receipt_sha256 || !receipt.native_session || receipt.native_exit !== 0 || receipt.exit !== 0 || receipt.error !== null || receipt.transport !== record.transport) throw new Error('invalid native receipt')
          for (const key of ['run', 'chunk', 'persona', 'step', 'session', 'input_sha256', 'output_sha256', 'native_session']) if (receipt[key] !== record[key]) throw new Error('receipt binding mismatch')
          for (const [file, key] of [['prompt.txt', 'prompt_sha256'], ['stdout.jsonl', 'stdout_sha256'], ['stderr.log', 'stderr_sha256']]) if (sha(fs.readFileSync(path.join(path.dirname(receiptPath), file))) !== receipt[key]) throw new Error('raw evidence changed')
          const native = parseNativeResult(fs.readFileSync(path.join(path.dirname(receiptPath), 'stdout.jsonl'), 'utf8'))
          if (native.nativeSession !== receipt.native_session || nativeSessions.has(native.nativeSession) || !isDeepStrictEqual(native.result, data)) throw new Error('native result/session mismatch')
          validateStdinResult(JSON.parse(fs.readFileSync(input, 'utf8')), data, { persona, step, session: record.session })
          nativeSessions.add(native.nativeSession)
        } catch { ok = false; break }
      }
      if (phase === 'setter' && sessions.setter !== data.reviewer_session) { ok = false; break }
      if (phase !== 'blind') sessions[persona] = data.reviewer_session
      else sessions.setter = data.reviewer_session
      outputs[phase] = outputHash
    }
    if (ok && new Set(Object.values(sessions)).size === 3) return { digest, sessions, outputs }
  }
  return null
}
