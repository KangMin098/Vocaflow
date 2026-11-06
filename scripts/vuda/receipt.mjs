// scripts/vuda/receipt.mjs
import fs from 'node:fs'
import path from 'node:path'
import { approvalDir } from '../../agents/scripts/db-approval.mjs'
import { failure } from './store.mjs'
import { messageDigest } from './history.mjs'

const within = (file, directory) => {
  const relative = path.relative(directory, file)
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
}
const resolved = location => {
  const absolute = path.resolve(location)
  if (fs.existsSync(absolute)) return fs.realpathSync(absolute)
  const parent = path.dirname(absolute)
  return parent === absolute ? absolute : path.join(resolved(parent), path.basename(absolute))
}

/** Evidence and VUDA state never share the DB approval ticket tree, including junction aliases. */
export function assertNotTicketLocation(location, ticketDirectory = approvalDir()) {
  const lexical = path.resolve(location)
  const actual = resolved(location)
  const ticket = resolved(ticketDirectory)
  if ([lexical, actual].some(candidate => within(candidate, path.resolve(ticketDirectory)) || within(candidate, ticket) ||
      /(?:^|[\\/])\.vocaflow[\\/]db-approvals(?:[\\/]|$)/i.test(candidate))) throw failure('RECEIPT_APPROVAL_PATH_FORBIDDEN')
}

export function receiptCommand(receipt) {
  if (!receipt?.requestId || receipt.expectedAck?.request_id !== receipt.requestId || receipt.expectedAck?.lead_uuid !== receipt.target ||
      !Number.isFinite(Date.parse(receipt.sentAt)) || receipt.attempts !== 1 || typeof receipt.message !== 'string') throw failure('RECEIPT_INVALID')
  return { id: receipt.requestId, requestId: receipt.requestId, target: receipt.target,
    sentAt: receipt.sentAt, messageHash: messageDigest(receipt.message) }
}

/** Reads the evidence input only; never trusts its embedded ACK as an observed response. */
export function readReceipt(file, options = {}) {
  try {
    assertNotTicketLocation(file, options.ticketDirectory)
    const stat = fs.lstatSync(file)
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 262144) throw failure('RECEIPT_INVALID')
    const receipt = JSON.parse(fs.readFileSync(file, 'utf8'))
    receiptCommand(receipt)
    return receipt
  } catch (error) {
    if (error.code?.startsWith('RECEIPT_')) throw error
    throw failure('RECEIPT_UNREADABLE')
  }
}
