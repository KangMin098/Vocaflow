// scripts/books/reader-illustration-storage.mjs
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFile, realpath, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const schema = 'vocaflow/reader-illustration-storage@1'
const digestPattern = /^[a-f0-9]{64}$/
const imageBasePattern = /^\/reading-illustrations\/[\w-]+\/[\w-]+$/
const sizes = [480, 720]
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const pairDigest = files => sha256(files.map(file => file.sha256).join('\n'))
const objectKey = (digest, size) => `reader-illustrations/${digest}-${size}.webp`
const readJson = async file => JSON.parse(await readFile(file, 'utf8'))

async function sourceFile(root, imageBase, size) {
  const source = await realpath(path.join(root, `${imageBase.slice(1)}-${size}.webp`))
  const relative = path.relative(root, source)
  if (!relative || relative.split(path.sep)[0] === '..' || path.isAbsolute(relative)) {
    throw new Error(`Image is outside the supplied asset directory: ${imageBase}`)
  }
  return source
}

export async function prepareRelease(book, publicDir) {
  if (!book || typeof book.bookId !== 'string' || !book.bookId) throw new Error('A book ID is required')
  const imageBases = book.imageBases ?? book.chapters?.flatMap(chapter => chapter.pages.map(page => page.imageBase))
  if (!Array.isArray(imageBases)) throw new Error('Provide imageBases or a Reader chapter manifest')

  const root = await realpath(publicDir)
  const entries = []
  for (const imageBase of [...new Set(imageBases.filter(value => value !== null))].sort()) {
    if (typeof imageBase !== 'string' || !imageBasePattern.test(imageBase)) throw new Error(`Invalid Reader image path: ${imageBase}`)
    const files = []
    for (const size of sizes) {
      const bytes = await readFile(await sourceFile(root, imageBase, size))
      if (bytes.length < 12 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') {
        throw new Error(`Invalid WebP: ${imageBase}-${size}.webp`)
      }
      files.push({ size, bytes: bytes.length, sha256: sha256(bytes) })
    }
    entries.push({ imageBase, digest: pairDigest(files), files })
  }
  if (!entries.length) throw new Error('No paired Reader images found')
  return { schema, bookId: book.bookId, entries }
}

function releaseFiles(release) {
  if (release?.schema !== schema || typeof release.bookId !== 'string' || !release.bookId ||
      !Array.isArray(release.entries) || !release.entries.length) throw new Error('Invalid Reader asset release')
  const imageBases = new Set()
  const objects = new Map()
  for (const entry of release.entries) {
    if (!imageBasePattern.test(entry?.imageBase) || imageBases.has(entry.imageBase) ||
        !Array.isArray(entry.files) || entry.files.length !== sizes.length ||
        !entry.files.every((file, index) => file?.size === sizes[index] &&
          Number.isSafeInteger(file.bytes) && file.bytes >= 12 && digestPattern.test(file.sha256)) ||
        entry.digest !== pairDigest(entry.files)) throw new Error('Invalid asset pair in the release')
    imageBases.add(entry.imageBase)
    for (const file of entry.files) {
      objects.set(objectKey(entry.digest, file.size), { ...file, imageBase: entry.imageBase })
    }
  }
  return objects
}

async function uploadRelease(release, publicDir) {
  const endpoint = new URL(process.env.READER_ILLUSTRATION_R2_ENDPOINT ?? '')
  const bucket = process.env.READER_ILLUSTRATION_R2_BUCKET ?? ''
  if (endpoint.protocol !== 'https:' || endpoint.href !== `${endpoint.origin}/` ||
      !endpoint.hostname.endsWith('.r2.cloudflarestorage.com') ||
      !/^[a-z\d][a-z\d-]{1,61}[a-z\d]$/.test(bucket)) throw new Error('Configure the R2 endpoint and bucket')

  const root = await realpath(publicDir)
  const failures = []
  for (const [key, file] of releaseFiles(release)) {
    const source = await sourceFile(root, file.imageBase, file.size)
    const bytes = await readFile(source)
    if (bytes.length !== file.bytes || sha256(bytes) !== file.sha256) throw new Error(`Local asset no longer matches the release: ${file.imageBase}`)
    try {
      execFileSync('aws', ['s3api', 'put-object', '--endpoint-url', endpoint.origin, '--region', 'auto',
        '--bucket', bucket, '--key', key, '--body', source, '--if-none-match', '*',
        '--content-type', 'image/webp', '--cache-control', 'public, max-age=31536000, immutable'],
      { stdio: ['ignore', 'ignore', 'pipe'] })
    } catch (error) {
      if (!String(error.stderr).includes('PreconditionFailed')) failures.push(key)
      if (error.code === 'ENOENT') throw new Error('Install or connect the AWS CLI with scoped R2 credentials')
    }
  }
  if (failures.length) throw new Error(`Upload failed for ${failures.length} objects. The release has no verification receipt.`)
}

export async function verifyRelease(release, configuredOrigin, fetchObject = fetch) {
  const origin = new URL(configuredOrigin ?? '')
  if (origin.protocol !== 'https:' || origin.href !== `${origin.origin}/`) throw new Error('Configure an HTTPS CDN origin')
  const objects = [...releaseFiles(release)]
  for (let index = 0; index < objects.length; index += 4) {
    await Promise.all(objects.slice(index, index + 4).map(async ([key, file]) => {
      const response = await fetchObject(new URL(key, origin), { redirect: 'error', signal: AbortSignal.timeout(25_000) })
      if (!response.ok || response.status !== 200 || response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'image/webp') {
        throw new Error(`Public WebP verification failed: ${key} (HTTP ${response.status})`)
      }
      const bytes = Buffer.from(await response.arrayBuffer())
      if (bytes.length !== file.bytes || sha256(bytes) !== file.sha256) throw new Error(`Public WebP hash mismatch: ${key}`)
    }))
  }
  return {
    schema,
    bookId: release.bookId,
    manifestSha256: sha256(JSON.stringify(release)),
    publicOrigin: origin.origin,
    verifiedObjects: objects.length,
    metadataPatch: { reader_illustration_assets: Object.fromEntries(release.entries.map(entry => [entry.imageBase, entry.digest])) },
  }
}

async function run([command, input, target, output]) {
  if (command === 'prepare' && input && target && output) {
    await writeFile(output, JSON.stringify(await prepareRelease(await readJson(input), target), null, 2) + '\n', { flag: 'wx' })
  } else if (command === 'upload' && input && target && !output) {
    await uploadRelease(await readJson(input), target)
    process.stdout.write('Upload finished. Run verify before activating Reader or removing local assets.\n')
  } else if (command === 'verify' && input && target && !output) {
    await writeFile(target, JSON.stringify(await verifyRelease(await readJson(input), process.env.READER_ILLUSTRATION_CDN_ORIGIN), null, 2) + '\n', { flag: 'wx' })
  } else {
    throw new Error('Usage: prepare <reader-manifest.json> <public-dir> <release.json> | upload <release.json> <public-dir> | verify <release.json> <receipt.json>')
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  run(process.argv.slice(2)).catch(error => {
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 1
  })
}
