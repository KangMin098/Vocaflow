// scripts/vuda/integrity.mjs
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

function fingerprint(file) {
  if (!fs.existsSync(file)) return { exists: false }
  const hash = createHash('sha256')
  const buffer = Buffer.alloc(65536)
  const fd = fs.openSync(file, 'r')
  try {
    let count
    while ((count = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) hash.update(buffer.subarray(0, count))
    return { exists: true, size: fs.fstatSync(fd).size, sha256: hash.digest('hex') }
  } finally { fs.closeSync(fd) }
}

/** Fingerprints only; no writes or output of private state contents. */
export function receiptIntegrity({ file, codeHome, stateDirectory }) {
  const files = { input: file, vudaState: path.join(stateDirectory, 'state.json'), vudaWriterLock: path.join(stateDirectory, 'writer.lock') }
  for (const database of ['state_5.sqlite', 'thread_history_1.sqlite']) {
    for (const suffix of ['', '-wal', '-shm']) files[database + suffix] = path.join(codeHome, database + suffix)
  }
  return Object.fromEntries(Object.entries(files).map(([key, value]) => [key, fingerprint(value)]))
}
