// apps/web/src/lib/play-factory/__tests__/story-generation-cli.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
vi.mock('server-only', () => ({}))
import { buildStoryProductionRequest } from '../story-request'
import { storyBriefFromExisting } from '../story-model'
import { PLAY_SNACK_STORY } from '@/lib/play-content/stories'

const folders: string[] = []
afterEach(async () => { for (const folder of folders.splice(0)) { if (!folder.startsWith(path.join(tmpdir(), 'play-story-cli-'))) throw new Error('Unexpected test folder'); await rm(folder, { recursive: true, force: true }) } })
describe('actual story production CLI voice-record binding', () => {
  it.each(['request', 'transcript', 'bytes', 'scene'])('rejects mismatched %s before reading the image or storing assets', async mismatch => {
    const folder = await mkdtemp(path.join(tmpdir(), 'play-story-cli-')); folders.push(folder)
    const request = buildStoryProductionRequest(storyBriefFromExisting(PLAY_SNACK_STORY))
    const bytes = Buffer.from('voice bytes checked before decoder'), clips = request.scenes.map((scene, index) => ({ file: `scene-${index + 1}.wav`, sceneId: scene.id, transcript: scene.audioTranscript, sha256: createHash('sha256').update(bytes).digest('hex') }))
    const record = { pipeline: 'installed_voice', voice: 'Installed English test voice', request_sha256: request.brief_sha256, transcripts: request.scenes.map(scene => scene.audioTranscript), clips }
    if (mismatch === 'request') record.request_sha256 = '0'.repeat(64)
    if (mismatch === 'transcript') record.transcripts[0] = 'Different.'
    if (mismatch === 'bytes') clips[0].sha256 = '0'.repeat(64)
    if (mismatch === 'scene') clips[0].sceneId = 'other-scene'
    await writeFile(path.join(folder, 'request.json'), JSON.stringify(request))
    await writeFile(path.join(folder, 'audio-production.json'), JSON.stringify(record))
    for (const clip of clips) await writeFile(path.join(folder, clip.file), bytes)
    const web = process.cwd(), requireTool = createRequire(path.join(web, 'package.json'))
    const result = spawnSync(process.execPath, [requireTool.resolve('tsx/cli'), '--conditions=react-server', '--tsconfig', path.join(web, 'tsconfig.json'), path.resolve(web, '../../scripts/kids/story-production.mts'), 'intake', '--request', path.join(folder, 'request.json'), '--work', folder, '--image', path.join(folder, 'never-read.png')], { encoding: 'utf8', cwd: web, windowsHide: true, timeout: 15_000 })
    expect(result.error).toBeUndefined(); expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/production record|does not match/)
    expect(result.stderr).not.toContain('ENOENT')
  }, 20_000)
})
