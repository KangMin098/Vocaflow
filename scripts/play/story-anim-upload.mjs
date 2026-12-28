// scripts/play/story-anim-upload.mjs
// 보는 이야기 mp4 를 개발 Storage 버킷 play-story-anim 에 올린다(승인 묶음 1 · 덮어쓰기 없음 · 지우기 없음).
//   node scripts/play/story-anim-upload.mjs make <stories.json>           → 올리기 목록 json 을 다시 만든다
//   node --env-file=<.env.local> scripts/play/story-anim-upload.mjs apply <src-dir>  → 목록대로 올리고 공개 주소로 다시 받아 sha 대조
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const LIST = 'docs/vocaflow-2.0/play-approval/r28/play-story-anim-upload.json'
const BUCKET = 'play-story-anim'
const PROJECT = 'jajenrevcbmrpaliomxv'
const sha = buf => createHash('sha256').update(buf).digest('hex')

function make(storiesPath) {
  const { stories } = JSON.parse(readFileSync(storiesPath, 'utf8'))
  const files = stories.map(s => ({ storyId: s.storyId, source: `art-src/game/story-anim/${s.file}`, object: `v1/${s.file}`, sha256: s.sha256, bytes: s.bytes, seconds: Math.round(s.durationMs / 100) / 10 }))
  const out = {
    schema: 'vocaflow/play-storage-upload@1', bucket: BUCKET, project: PROJECT,
    public_base: `https://${PROJECT}.supabase.co/storage/v1/object/public/${BUCKET}/v1`,
    headers: { 'Content-Type': 'video/mp4', 'Cache-Control': 'public, max-age=31536000, immutable' },
    upsert: false, total_bytes: files.reduce((n, f) => n + f.bytes, 0), files,
    after_upload: '공개 주소로 다시 받아 sha256 대조 → 개발 서버 env PLAY_STORY_VIDEO_BASE 설정 → 오늘의 책 앞 재생 확인',
  }
  writeFileSync(LIST, JSON.stringify(out, null, 2) + '\n')
  console.log(`${LIST} ${files.length}편 ${out.total_bytes}B sha256 ${sha(readFileSync(LIST))}`)
}

async function apply(srcDir) {
  const list = JSON.parse(readFileSync(LIST, 'utf8'))
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('env 없음')
  if (!url.includes(list.project)) throw new Error('개발 프로젝트가 아니다')
  for (const f of list.files) {
    const buf = readFileSync(join(srcDir, f.source.split('/').pop()))
    if (sha(buf) !== f.sha256 || buf.length !== f.bytes) throw new Error(`원본 sha 다름 ${f.source}`)
    const res = await fetch(`${url}/storage/v1/object/${list.bucket}/${f.object}`, {
      method: 'POST', body: buf,
      headers: { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': list.headers['Content-Type'], 'Cache-Control': 'max-age=31536000', 'x-upsert': 'false' },
    })
    const text = await res.text()
    const exists = res.status === 409 || /already exists|Duplicate/i.test(text)
    if (!res.ok && !exists) throw new Error(`${f.object} ${res.status} ${text.slice(0, 200)}`)
    const back = Buffer.from(await (await fetch(`${list.public_base}/${f.object.slice(3)}`)).arrayBuffer())
    const ok = sha(back) === f.sha256
    console.log(`${f.object} ${exists ? '이미 있음' : '올림'} · 공개 주소 sha ${ok ? '일치' : '다름'} (${back.length}B)`)
    if (!ok) process.exitCode = 1
  }
}

const [cmd, arg] = process.argv.slice(2)
if (cmd === 'make') make(arg)
else if (cmd === 'apply') await apply(arg)
else { console.error('make <stories.json> | apply <src-dir>'); process.exit(2) }
