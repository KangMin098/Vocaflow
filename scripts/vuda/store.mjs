// scripts/vuda/store.mjs
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

export const failure = code => Object.assign(new Error(code), { code })

/** One short, synchronous transaction across all channel processes. Never reap another writer. */
export function createStore(directory) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 })
  const file = path.join(directory, 'state.json')
  const read = () => {
    try {
      const value = JSON.parse(fs.readFileSync(file, 'utf8'))
      if (value.schema !== 1 || !Array.isArray(value.messages) || !Array.isArray(value.commands) || !Array.isArray(value.notices)) throw failure('STATE_INVALID')
      return value
    } catch (error) {
      if (error.code !== 'ENOENT') throw failure('STATE_UNREADABLE')
      return { schema: 1, messages: [], commands: [], notices: [], observed: {}, usage: [] }
    }
  }
  return {
    read,
    update(callback) {
      let fd
      const lock = path.join(directory, 'writer.lock')
      try { fd = fs.openSync(lock, 'wx', 0o600) } catch { throw failure('WRITER_BUSY') }
      const temporary = `${file}.${randomUUID()}.tmp`
      try {
        const state = read()
        const result = callback(state)
        if (result?.then) throw failure('ASYNC_TRANSACTION_FORBIDDEN')
        const output = fs.openSync(temporary, 'wx', 0o600)
        try { fs.writeFileSync(output, JSON.stringify(state)); fs.fsyncSync(output) } finally { fs.closeSync(output) }
        fs.renameSync(temporary, file)
        return result
      } finally {
        fs.closeSync(fd)
        fs.unlinkSync(lock)
        if (fs.existsSync(temporary)) fs.unlinkSync(temporary)
      }
    },
  }
}
