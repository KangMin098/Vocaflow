// scripts/kids/story-production.mts
// Run: pnpm --filter web exec tsx --conditions=react-server --tsconfig tsconfig.json ../../scripts/kids/story-production.mts <command>
import { readFile, writeFile, mkdir, lstat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { buildStoryProductionRequest, validateStoryProductionRequest } from '../../apps/web/src/lib/play-factory/story-request'
import { intakePlayStoryAssets } from '../../apps/web/src/lib/play-factory/story-assets'

const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const args = process.argv.slice(2), command = args[0]
function option(name: string) { const index = args.indexOf(name); if (index < 0 || !args[index + 1]) throw new Error(`Required ${name}`); return path.resolve(args[index + 1]) }
async function json(file: string) { return JSON.parse(await readFile(file, 'utf8')) }
async function immutable(file: string, bytes: string) {
  try { await writeFile(file, bytes, { flag: 'wx' }) }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || await readFile(file, 'utf8') !== bytes) throw error }
}
async function main() {
  if (command === 'request') {
    const request = buildStoryProductionRequest(await json(option('--brief')))
    await immutable(option('--output'), JSON.stringify(request, null, 2) + '\n')
    console.log(`Prepared ${request.brief.id} r${request.brief.revision}; no live dictionary gate or asset generation.`)
    return
  }
  const request = validateStoryProductionRequest(await json(option('--request')))
  const directory = option('--work')
  await mkdir(directory, { recursive: true })
  if ((await lstat(directory)).isSymbolicLink()) throw new Error('Work directory must not be a symbolic link.')
  if (command === 'audio') {
    await immutable(path.join(directory, 'request.json'), JSON.stringify(request, null, 2) + '\n')
    const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', path.join(repository, 'scripts/kids/story-audio.ps1'), '-RequestFile', path.join(directory, 'request.json'), '-OutputDirectory', directory], { stdio: 'inherit', windowsHide: true })
    if (result.status !== 0) throw new Error('Installed-voice generation failed.')
    return
  }
  if (command === 'intake') {
    const voices = await json(path.join(directory, 'audio-production.json'))
    if (voices.pipeline !== 'installed_voice' || voices.request_sha256 !== request.brief_sha256 || !Array.isArray(voices.transcripts) || !Array.isArray(voices.clips) || voices.clips.length !== 4 || voices.transcripts.length !== 4 || typeof voices.voice !== 'string' || !voices.voice.trim()) throw new Error('Voice production record does not match this request.')
    const audio = await Promise.all(request.scenes.map(async (scene, index) => {
      const filename = `scene-${index + 1}.wav`, bytes = await readFile(path.join(directory, filename)), clip = voices.clips[index]
      if (voices.transcripts[index] !== scene.audioTranscript || clip?.file !== filename || clip.sceneId !== scene.id || clip.transcript !== scene.audioTranscript || clip.sha256 !== createHash('sha256').update(bytes).digest('hex')) throw new Error('Voice bytes or transcript differ from the production record.')
      return { sceneId: scene.id, transcript: scene.audioTranscript, voice: voices.voice, bytes }
    }))
    const source = args.includes('--reuse-owned') ? 'reused_owned_asset' as const : 'codex_image_generation' as const
    const result = await intakePlayStoryAssets({ request, image: { bytes: await readFile(option('--image')), provenance: source, source: args.includes('--source') ? args[args.indexOf('--source') + 1] : 'Codex built-in imagegen; prompt bound to request' }, audio }, { storageRoot: path.join(repository, 'apps/web/content/play-story-assets') })
    console.log(JSON.stringify({ state: result.receipt.state, brief_sha256: request.brief_sha256, replayed: result.replayed }))
    return
  }
  throw new Error('Use request --brief --output; audio --request --work; intake --request --work --image [--reuse-owned] [--source]. Intake stays private and awaiting_review; live admin intake rechecks dictionary.')
}
main().catch(error => { console.error(error instanceof Error ? error.message : 'Story production failed'); process.exitCode = 1 })
