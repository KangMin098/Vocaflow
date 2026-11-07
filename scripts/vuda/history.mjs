// scripts/vuda/history.mjs
import path from 'node:path'
import { createHash } from 'node:crypto'
import { failure } from './store.mjs'

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const digest = text => createHash('sha256').update(text).digest('hex')
export const messageDigest = digest
const textOf = item => item.type === 'agentMessage' ? item.text : (item.content || []).filter(p => p.type === 'text').map(p => p.text).join('\n')

/** Correlates roles, target, request ID, turn and ordering. Queue removal alone proves nothing. */
export function correlateHistory(command, rows, source) {
  const requestId = command.requestId || command.id
  const received = []
  const replies = []
  for (const row of rows) {
    const item = row.item
    if (!item || typeof item.type !== 'string') throw failure('HISTORY_SHAPE_CHANGED')
    if (!['userMessage', 'agentMessage'].includes(item.type)) continue
    const text = textOf(item)
    if (typeof text !== 'string' || text.length > 262144) throw failure('HISTORY_SHAPE_CHANGED')
    if (!text.includes(requestId)) continue
    const proof = { source, turnId: row.turnId, itemId: item.id || row.itemId, ordinal: row.ordinal ?? null }
    if (!proof.turnId || !proof.itemId) throw failure('HISTORY_SHAPE_CHANGED')
    if (item.type === 'userMessage') {
      if (command.messageHash && digest(text) !== command.messageHash) continue
      received.push(proof)
    } else {
      // A complete JSON object may span lines. Parse it without repairing/reformatting its raw text.
      // JSONL remains supported for existing agents; partial JSON is never completed by the reader.
      let candidates
      try { candidates = [{ value: JSON.parse(text), rawText: text }] }
      catch { candidates = text.split('\n').flatMap(line => { try { return [{ value: JSON.parse(line.trim()), rawText: line }] } catch { return [] } }) }
      for (const { value, rawText } of candidates) {
        if (!value || typeof value !== 'object') continue
        if (value.request_id !== requestId || value.lead_uuid !== command.target) continue
        const unmarked = value.status === undefined && typeof value.summary === 'string' && Array.isArray(value.facts) && Array.isArray(value.unknown)
        const handoff = command.intent === 'task_handoff' && value.task_id === command.task
        if (!['ACK', 'RESULT'].includes(value.status) && !unmarked && !handoff) continue
        replies.push({ ...proof, value, rawText })
      }
    }
  }
  let ack = null
  let result = null
  let unverifiedReply = null
  let handoffReply = null
  let delivery = null
  for (const reply of replies) {
    const user = received.find(r => r.turnId === reply.turnId && (r.ordinal === null || reply.ordinal === null || r.ordinal < reply.ordinal))
    if (!user) continue
    delivery = user
    if (reply.value.status === 'ACK') ack = reply
    if (reply.value.status === 'RESULT') result = reply
    if (reply.value.status === undefined) unverifiedReply = reply
    if (command.intent === 'task_handoff' && reply.value.task_id === command.task) handoffReply = reply
  }
  if (!delivery && received.length) delivery = received[0]
  // A result is not an ACK. Both must come from the same actual request turn.
  if (ack && result && ack.turnId !== result.turnId) result = null
  if (!ack || unverifiedReply?.turnId !== ack.turnId) unverifiedReply = null
  return { source, received: delivery, ack, result, unverifiedReply, handoffReply,
    state: ack && result ? 'ANSWERED' : unverifiedReply ? 'ANSWERED_UNVERIFIED' : ack ? 'ACKED' : delivery ? 'DELIVERED' : 'QUEUED_REMOTE' }
}

export async function readOfficialHistory(rpc, command) {
  const rows = []
  let cursor
  const cursors = new Set()
  for (let page = 0; page < 8; page++) {
    const response = await rpc.request('thread/items/list', { threadId: command.target, sortDirection: 'desc', limit: 100, ...(cursor ? { cursor } : {}) })
    if (!Array.isArray(response?.data)) throw failure('HISTORY_SHAPE_CHANGED')
    rows.push(...response.data.map(row => ({ turnId: row.turnId, item: row.item })))
    if (!response.nextCursor) return correlateHistory(command, rows, 'OFFICIAL_APP_SERVER_API')
    const found = correlateHistory(command, rows, 'OFFICIAL_APP_SERVER_API')
    if (found.received && found.ack) return found
    if (cursors.has(response.nextCursor)) throw failure('HISTORY_CURSOR_REPEATED')
    cursor = response.nextCursor
    cursors.add(cursor)
  }
  throw failure('HISTORY_WINDOW_EXCEEDED')
}

/** Limited compatibility fallback for the directly verified 0.166.0 paginated store. No writes/migrations. */
export async function createLocalHistory({ codeHome, compatibilityProfile = null }) {
  const { DatabaseSync } = await import('node:sqlite')
  function open(name, required) {
    let db
    try {
      db = new DatabaseSync(path.join(codeHome, name), { readOnly: true, timeout: 2000 })
      const schema = []
      for (const [table, columns] of Object.entries(required)) {
        const actual = db.prepare(`PRAGMA table_info(${table})`).all()
        if (columns.some(column => !actual.some(a => a.name === column))) throw failure('HISTORY_SCHEMA_UNSUPPORTED')
        schema.push([table, actual.map(a => [a.name, a.type])])
      }
      return { db, schema: digest(JSON.stringify(schema)) }
    } catch (error) {
      db?.close()
      throw failure(error.code === 'HISTORY_SCHEMA_UNSUPPORTED' ? error.code : 'HISTORY_UNAVAILABLE')
    }
  }
  return {
    async read(command) {
      if (!uuid.test(command.target || '') || typeof (command.requestId || command.id) !== 'string' || !Number.isFinite(Date.parse(command.sentAt))) throw failure('HISTORY_REQUEST_INVALID')
      const state = open('state_5.sqlite', { threads: ['id', 'cli_version', 'history_mode', 'archived'] })
      let thread
      try { thread = state.db.prepare('SELECT id,cli_version,history_mode,archived FROM threads WHERE id=?').get(command.target) } finally { state.db.close() }
      const alpha = compatibilityProfile && command.target === compatibilityProfile.thread && thread?.cli_version === '0.162.0-alpha.17.2' && compatibilityProfile.version === thread.cli_version
      if (!thread || thread.archived || (!alpha && thread.cli_version !== '0.166.0') || thread.history_mode !== 'paginated') throw failure('HISTORY_VERSION_UNSUPPORTED')
      if (alpha && state.schema !== compatibilityProfile.stateSchema) throw failure('HISTORY_SCHEMA_UNSUPPORTED')
      const history = open('thread_history_1.sqlite', { thread_items: ['thread_id', 'turn_id', 'item_id', 'item_type', 'item_json', 'rollout_ordinal', 'created_at_ms'] })
      if (alpha && history.schema !== compatibilityProfile.historySchema) { history.db.close(); throw failure('HISTORY_SCHEMA_UNSUPPORTED') }
      let records
      try {
        records = history.db.prepare("SELECT turn_id,item_id,item_type,item_json,rollout_ordinal FROM thread_items WHERE thread_id=? AND created_at_ms>=? AND instr(item_json,?)>0 AND item_type IN ('userMessage','agentMessage') ORDER BY rollout_ordinal ASC LIMIT 129")
          .all(command.target, Date.parse(command.sentAt) - 1000, command.requestId || command.id)
      } catch { throw failure('HISTORY_UNAVAILABLE') } finally { history.db.close() }
      if (records.length > 128) throw failure('HISTORY_WINDOW_EXCEEDED')
      const rows = records.map(row => {
        if (row.item_json.length > 262144) throw failure('HISTORY_SHAPE_CHANGED')
        let item
        try { item = JSON.parse(row.item_json) } catch { throw failure('HISTORY_SHAPE_CHANGED') }
        if (item.type !== row.item_type || item.id !== row.item_id) throw failure('HISTORY_SHAPE_CHANGED')
        return { item, turnId: row.turn_id, itemId: row.item_id, ordinal: row.rollout_ordinal }
      })
      return { ...correlateHistory(command, rows, 'LOCAL_CODEX_STORE_READ_ONLY'), compatibility: { cliVersion: thread.cli_version, stateSchema: state.schema, historySchema: history.schema } }
    },
  }
}
