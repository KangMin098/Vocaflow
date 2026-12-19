// scripts/kids/voice/index-stem-questions.mjs
// 최신 시도에서 통과한 영어 질문만 로컬 색인에 추가한다. 기본은 읽기만.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { VOICE_DIR, ROOT } from './queue/config.mjs'
import { LEDGER_FILE, QUEUE_FILE, readJsonFile } from './queue/queue.mjs'
const indexFile = path.join(VOICE_DIR, 'book-question-index.json')
const index = readJsonFile(indexFile)
const ledger = readJsonFile(LEDGER_FILE)
const queue = readJsonFile(QUEUE_FILE)
const corrections = readJsonFile(path.join(VOICE_DIR,'book-question-corrections.json')).clips
const lines = [...readJsonFile(path.join(VOICE_DIR,'book-question-stem.json')).clips, ...corrections.filter(c => c.id.endsWith('-v2'))]
const pending = []
let added = 0
for (const line of lines) {
  const id = 'book-questions/' + line.id
  const request = queue.items.findLast(item => item.segments.some(s => s.id === id) &&
    !['blocked','split'].includes(item.state) && (item.state !== 'queued' || item.history.some(h => h.event === 'sent')))
  const segment = request?.segments.find(s => s.id === id)
  const clip = ledger.clips[segment?.key]
  if (!clip || clip.id !== id || clip.request !== request.id || !request.verdicts?.some(v => v.id === id && v.pass)) {
    pending.push(id)
    continue
  }
  const base = '/kids/media/voice-g1/' + id
  if (segment.text !== line.text || segment.lang !== 'en' || ![base + '.wav', base + '-clean.wav'].includes(clip.out)) throw Error(id)
  const file = fs.readFileSync(path.join(ROOT, 'apps/web/public', clip.out))
  if (file.toString('ascii',0,4) !== 'RIFF' || crypto.createHash('sha256').update(file).digest('hex') !== clip.sha256) throw Error(id)
  if (index.clips[id]?.sha256 === clip.sha256 && index.guide[id] === clip.out && index.clips[id]?.text === line.text) continue
  const {voice, seconds, model, style, made, sha256} = clip
  index.clips[id] = { text: line.text, role: line.role, voice, seconds, model, style, made, sha256 }
  index.guide[id] = clip.out
  added++
}
if (added && process.argv.includes('--commit')) fs.writeFileSync(indexFile, JSON.stringify(index,null,1)+'\n')
console.log({ added, pending:pending.length })
