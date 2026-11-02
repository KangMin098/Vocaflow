// output/claude-team/r0-trial-link-pilot-r3-prep/packet/verify.pilot.mjs
// R0-TRIAL-LINK-LOOPBACK-PILOT-R3-EB74A88F — DB delta verdict from before.json / after.json (db-snapshot.pilot.sql). PREPARED ONLY.
//   node verify.pilot.mjs   → reads before.json, after.json, result.pilot.json; writes verify.pilot.json (wx). No network, no DB.
// R3: full-flow PASS and partial-stop bound checks are reported separately (verify-core.mjs). A partial stop never becomes PASS.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { verifyCore } from './verify-core.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, f), 'utf8'))
const result = verifyCore({ scope: read('scope.pilot.json'), before: read('before.json'), after: read('after.json'), run: read('result.pilot.json') })
fs.writeFileSync(path.join(HERE, 'verify.pilot.json'), JSON.stringify(result, null, 2), { flag: 'wx' })
const failed = result.checks.filter((c) => !c.pass)
console.log(JSON.stringify({ verdict: result.verdict, full_flow: result.full_flow, failed: failed.map((c) => c.name) }))
process.exit(result.verdict === 'PASS_BOUNDED_LOOPBACK_PILOT' ? 0 : 1)
