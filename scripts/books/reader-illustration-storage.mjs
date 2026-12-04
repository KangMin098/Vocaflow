// scripts/books/reader-illustration-storage.mjs
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { readFile, realpath, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const schema = 'vocaflow/reader-illustration-storage@1'
const digestPattern = /^[a-f0-9]{64}$/
const imageBasePattern = /^\/reading-illustrations\/[\w-]+\/[\w-]+$/
const sizes = [480, 720]
const supabaseBucket = 'book-reader-assets'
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
  const configuredEndpoint = process.env.READER_ILLUSTRATION_R2_ENDPOINT
  const bucket = process.env.READER_ILLUSTRATION_R2_BUCKET ?? ''
  if (!configuredEndpoint) throw new Error('Configure READER_ILLUSTRATION_R2_ENDPOINT')
  const endpoint = new URL(configuredEndpoint)
  if (endpoint.protocol !== 'https:' || endpoint.href !== `${endpoint.origin}/` ||
      !endpoint.hostname.endsWith('.r2.cloudflarestorage.com') ||
      !/^[a-z\d][a-z\d-]{1,61}[a-z\d]$/.test(bucket)) throw new Error('Configure the R2 endpoint and bucket')

  const accessKey = process.env.READER_ILLUSTRATION_R2_ACCESS_KEY_ID ?? ''
  const secretKey = process.env.READER_ILLUSTRATION_R2_SECRET_ACCESS_KEY ?? ''
  if (!/^[a-z0-9]+$/i.test(accessKey) || !/^[a-z0-9+/=]+$/i.test(secretKey)) {
    throw new Error('Configure the bucket-scoped R2 access key and secret')
  }

  // curl reads credentials from stdin so they cannot appear in command arguments or error output.
  const credentials = `user = "${accessKey}:${secretKey}"\n`
  const curl = process.platform === 'win32' ? 'curl.exe' : 'curl'
  const discard = process.platform === 'win32' ? 'NUL' : '/dev/null'
  const root = await realpath(publicDir)
  for (const [key, file] of releaseFiles(release)) {
    const source = await sourceFile(root, file.imageBase, file.size)
    const bytes = await readFile(source)
    if (bytes.length !== file.bytes || sha256(bytes) !== file.sha256) throw new Error(`Local asset no longer matches the release: ${file.imageBase}`)

    const result = spawnSync(curl, ['-q', '--config', '-', '--silent', '--proto', '=https',
      '--connect-timeout', '10', '--max-time', '45', '--output', discard, '--write-out', '%{http_code}',
      '--aws-sigv4', 'aws:amz:auto:s3', '--upload-file', source,
      '--header', 'If-None-Match: *', '--header', 'Content-Type: image/webp',
      '--header', 'Cache-Control: public, max-age=31536000, immutable',
      '--header', `X-Amz-Content-Sha256: ${file.sha256}`, `${endpoint.origin}/${bucket}/${key}`],
    { input: credentials, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] })
    if (result.error?.code === 'ENOENT') throw new Error('curl with AWS SigV4 support is required for R2 uploads')
    if (result.error || result.status !== 0 || !['200', '412'].includes(result.stdout.trim())) {
      throw new Error(`R2 upload failed for ${key} (HTTP ${result.stdout?.trim() || 'unavailable'}). No verification receipt was created.`)
    }
  }
}

function httpsOrigin(configuredOrigin) {
  const origin = new URL(configuredOrigin ?? '')
  if (origin.protocol !== 'https:' || origin.href !== `${origin.origin}/`) throw new Error('Configure an HTTPS CDN origin')
  return origin
}

async function transferToSupabase(release, publicDir, projectRef) {
  const origin = httpsOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL)
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!projectRef || origin.hostname !== `${projectRef}.supabase.co` || !serviceKey) {
    throw new Error('The configured Supabase service credentials must match the specified project')
  }
  const objects = [...releaseFiles(release)]
  const root = await realpath(publicDir)
  const require = createRequire(new URL('../../apps/web/package.json', import.meta.url))
  const { createClient } = require('@supabase/supabase-js')
  const client = createClient(origin.origin, serviceKey, { auth: { persistSession: false } })
  const { data: book, error: bookError } = await client.from('library_books').select('id')
    .eq('id', release.bookId).eq('status', 'published').eq('copyright_safe_in_kr', true)
    .not('published_at', 'is', null).maybeSingle()
  if (bookError || !book) throw new Error('Public illustration delivery requires an officially published, rights-cleared book')

  const { data: buckets, error: bucketListError } = await client.storage.listBuckets()
  if (bucketListError) throw new Error('Could not check the dedicated Supabase Storage bucket')
  if (!buckets.some(bucket => bucket.id === supabaseBucket)) {
    await client.storage.createBucket(supabaseBucket, {
      public: true, fileSizeLimit: 2_000_000, allowedMimeTypes: ['image/webp'],
    })
  }
  const { data: bucket, error: bucketError } = await client.storage.getBucket(supabaseBucket)
  if (bucketError || !bucket?.public || !bucket.allowed_mime_types?.includes('image/webp')) {
    throw new Error('The dedicated public WebP bucket is unavailable or misconfigured')
  }

  const storage = client.storage.from(supabaseBucket)
  for (let index = 0; index < objects.length; index += 6) {
    await Promise.all(objects.slice(index, index + 6).map(async ([key, file]) => {
      const source = await sourceFile(root, file.imageBase, file.size)
      const bytes = await readFile(source)
      if (bytes.length !== file.bytes || sha256(bytes) !== file.sha256) {
        throw new Error(`Local asset no longer matches the release: ${file.imageBase}`)
      }
      const { error } = await storage.upload(key, bytes, { contentType: 'image/webp', upsert: false, cacheControl: '31536000' })
      if (error && !['409', 'Duplicate', 'ResourceAlreadyExists'].includes(String(error.statusCode)) &&
          !/already exists/i.test(error.message)) throw new Error(`Supabase upload failed for ${key} (status ${error.statusCode ?? 'unknown'})`)
    }))
  }

  return verifyRelease(release, origin.origin, fetch, 'supabase')
}

export async function verifyRelease(release, configuredOrigin, fetchObject = fetch, provider = 'r2') {
  const origin = httpsOrigin(configuredOrigin)
  const assetRoot = provider === 'supabase'
    ? new URL(`/storage/v1/object/public/${supabaseBucket}/`, origin)
    : origin
  const objects = [...releaseFiles(release)]
  for (let index = 0; index < objects.length; index += 4) {
    await Promise.all(objects.slice(index, index + 4).map(async ([key, file]) => {
      const response = await fetchObject(new URL(key, assetRoot), { redirect: 'error', signal: AbortSignal.timeout(25_000) })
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
    provider,
    publicOrigin: origin.origin,
    verifiedObjects: objects.length,
    metadataPatch: {
      reader_illustration_assets: Object.fromEntries(release.entries.map(entry => [entry.imageBase, entry.digest])),
      ...(provider === 'supabase' ? { reader_illustration_provider: 'supabase' } : {}),
    },
  }
}

async function run([command, input, target, output, projectRef]) {
  if (command === 'prepare' && input && target && output) {
    await writeFile(output, JSON.stringify(await prepareRelease(await readJson(input), target), null, 2) + '\n', { flag: 'wx' })
  } else if (command === 'upload' && input && target && !output) {
    await uploadRelease(await readJson(input), target)
    process.stdout.write('Upload finished. Run verify before activating Reader or removing local assets.\n')
  } else if (command === 'verify' && input && target && !output) {
    await writeFile(target, JSON.stringify(await verifyRelease(await readJson(input), process.env.READER_ILLUSTRATION_CDN_ORIGIN), null, 2) + '\n', { flag: 'wx' })
  } else if (command === 'transfer-supabase' && input && target && output && projectRef) {
    const receipt = await transferToSupabase(await readJson(input), target, projectRef)
    await writeFile(output, JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx' })
    process.stdout.write(`Supabase Storage verified ${receipt.verifiedObjects} WebP objects.\n`)
  } else {
    throw new Error('Usage: prepare <reader-manifest.json> <public-dir> <release.json> | upload <release.json> <public-dir> | verify <release.json> <receipt.json> | transfer-supabase <release.json> <public-dir> <receipt.json> <project-ref>')
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  run(process.argv.slice(2)).catch(error => {
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 1
  })
}
