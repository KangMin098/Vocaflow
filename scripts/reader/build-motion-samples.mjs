// scripts/reader/build-motion-samples.mjs
// Local deterministic art-motion samples. No generation service, account, or DB.
// node scripts/reader/build-motion-samples.mjs --rive=<official-rive.exe>
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const web = path.join(repo, 'apps/web'), publicRoot = path.join(web, 'public')
const requireWeb = createRequire(path.join(web, 'package.json'))
const { chromium } = requireWeb('@playwright/test')
const requireVite = createRequire(requireWeb.resolve('vitest/package.json'))
const { build } = createRequire(requireVite.resolve('vite'))('esbuild')
const work = path.join(repo, 'output/codex/reader-motion-platform/authored')
const rive = process.argv.find(arg => arg.startsWith('--rive='))?.slice(7)
if (!rive) throw new Error('Pass the official Rive CLI path with --rive=')
fs.mkdirSync(work, { recursive: true })
const built = await build({ stdin: { contents: `import { MOTION_ARTWORK_SAMPLES, layerDisplacement } from './src/lib/reader/scene-motion'; import { createGpuMotionRenderer } from './src/lib/reader/scene-motion-gpu'; window.samples=MOTION_ARTWORK_SAMPLES; window.displace=layerDisplacement; window.makeGpu=createGpuMotionRenderer`, resolveDir: web }, bundle: true, write: false, format: 'iife', nodePaths: [path.join(web, 'node_modules')], logLevel: 'silent' })
const server = http.createServer((request, response) => {
  const pathname = new URL(request.url ?? '/', 'http://test').pathname
  if (pathname === '/bundle.js') { response.setHeader('content-type', 'text/javascript'); response.end(built.outputFiles[0].text); return }
  const file = path.resolve(publicRoot, '.' + pathname)
  if (file.startsWith(publicRoot + path.sep) && fs.existsSync(file)) { response.end(fs.readFileSync(file)); return }
  response.setHeader('content-type', 'text/html'); response.end('<script src="/bundle.js"></script>')
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.goto(`http://127.0.0.1:${server.address().port}`)
  const samples = await page.evaluate(() => window.samples)
  for (let index = 0; index < samples.length; index++) {
    const { spec } = samples[index]
    const target = path.join(publicRoot, 'dev-motion', spec.id), project = path.join(work, spec.id)
    fs.mkdirSync(target, { recursive: true }); fs.mkdirSync(project, { recursive: true })
    const data = await page.evaluate(async index => {
      const sample = window.samples[index], image = new Image(); image.src = sample.source; await image.decode()
      const w = 720, h = Math.round(w * image.naturalHeight / image.naturalWidth)
      const layers = sample.spec.layers.map(layer => {
        const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h
        const ctx = canvas.getContext('2d'); ctx.filter = `blur(${layer.feather * w}px)`; ctx.fillStyle = '#fff'; ctx.beginPath()
        layer.polygon.forEach(([x, y], i) => i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)); ctx.closePath(); ctx.fill()
        ctx.filter = 'none'; ctx.globalCompositeOperation = 'destination-out'
        sample.spec.protectedAreas.forEach(([a,b,c,d]) => ctx.fillRect(Math.floor(a*w), Math.floor(b*h), Math.ceil(c*w)-Math.floor(a*w), Math.ceil(d*h)-Math.floor(b*h)))
        ctx.globalCompositeOperation = 'source-in'; ctx.drawImage(image, 0, 0, w, h)
        // Keep the source coordinate system; only alpha-masked original pixels are exported.
        return canvas.toDataURL('image/png').split(',')[1]
      })
      return { w, h, layers, sourceWidth: image.naturalWidth, sourceHeight: image.naturalHeight }
    }, index)
    const { w, h } = data
    data.layers.forEach((base64, i) => fs.writeFileSync(path.join(target, `layer-${i}.png`), Buffer.from(base64, 'base64')))
    const frames = Math.round(spec.durationMs * 30 / 1000)
    let id = 10
    const images = [], assets = [], keys = [], lottieLayers = []
    for (let i = 0; i < spec.layers.length; i++) {
      const layer = spec.layers[i], imageId = id++, assetId = id++, meshId = id++
      // All-vertex animation uses real Rive image meshes, with transparent source outside the region.
      const nx = 6, ny = 10, vertices = [], triangles = []
      for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) {
        const vertexId = id++, px = x / nx * w - w / 2, py = y / ny * h - h / 2
        vertices.push(`<MeshVertex x="${px}" y="${py}" u="${x/nx}" v="${y/ny}" id="0:${vertexId}"/>`)
        const key = (axis, initial, amplitude) => `<KeyedProperty property="${axis}">${Array.from({ length: frames / 3 + 1 }, (_, k) => {
          const p = k * 3 / frames, e = Math.sin(Math.PI * p) ** 2, row = y / ny
          const delta = amplitude * e * (axis === 'x' ? Math.sin(row * (layer.kind === 'water' ? 52 : 9) + p * Math.PI * 2 * layer.cycles) : Math.cos(row * 15 + p * Math.PI * 2 * layer.cycles))
          return `<KeyFrameDouble frame="${k*3}" value="${(initial-delta).toFixed(5)}" interpolationType="linear"/>`
        }).join('')}</KeyedProperty>`
        keys.push(`<KeyedObject objectId="0:${vertexId}">${key('x', px, layer.amplitude[0]*w)}${key('y', py, layer.amplitude[1]*h)}</KeyedObject>`)
        if (x < nx && y < ny) { const a = y*(nx+1)+x; triangles.push(a,a+1,a+nx+2,a,a+nx+2,a+nx+1) }
      }
      const encodeVaruint = value => { const bytes = []; do { let b = value & 127; value >>>= 7; if (value) b |= 128; bytes.push(b) } while (value); return bytes }
      images.push(`<Image x="${w/2}" y="${h/2}" assetId="0:${assetId}" id="0:${imageId}" name="Layer ${i}"><Mesh id="0:${meshId}" triangleIndexBytes="${Buffer.from(triangles.flatMap(encodeVaruint)).toString('base64')}">${vertices.join('')}</Mesh></Image>`)
      assets.push(`<ImageAsset file="${path.join(target, `layer-${i}.png`).replaceAll('\\', '/')}" name="Layer ${i}" id="0:${assetId}"/>`)
      // Smooth reveal/restoration prevents a cut at either end in every delivery format.
      const envelopeKeys = Array.from({ length: frames/3+1 }, (_, k) => `<KeyFrameDouble frame="${k*3}" value="${Math.min(1,Math.sin(Math.PI*k*3/frames)**2*5).toFixed(5)}" interpolationType="linear"/>`).join('')
      keys.push(`<KeyedObject objectId="0:${imageId}"><KeyedProperty property="opacity">${envelopeKeys}</KeyedProperty></KeyedObject>`)
      const animated = fn => ({ a: 1, k: Array.from({ length: frames/3+1 }, (_, k) => ({ t:k*3, s:fn(k*3/frames), o:{x:.333,y:.333}, i:{x:.667,y:.667} })) })
      const lottiePosition = p => { const e=Math.sin(Math.PI*p)**2, phase=p*Math.PI*2*layer.cycles; return [w/2+Math.sin(phase)*layer.amplitude[0]*w*e,h/2+Math.cos(phase)*layer.amplitude[1]*h*e,0] }
      lottieLayers.push({ ddd:0, ind:i+1, ty:2, nm:`Original art layer ${i}`, refId:`art-${i}`, sr:1, ks:{ o:animated(p=>[Math.min(1,Math.sin(Math.PI*p)**2*5)*100]), r:animated(p=>[layer.kind==='wind'?Math.sin(p*Math.PI*2*layer.cycles)*Math.sin(Math.PI*p)**2*1.5:0]), p:animated(lottiePosition), a:{a:0,k:[w/2,h/2,0]}, s:{a:0,k:[100,100,100]} }, ip:0,op:frames,st:0,bm:0 })
    }
    fs.writeFileSync(path.join(project, 'rive.yaml'), `name: scene\n`)
    fs.writeFileSync(path.join(project, 'scene.rml'), `<Rive version="1" kind="fragment"><Artboard width="${w}" height="${h}" name="Painting" id="0:1" defaultStateMachineId="0:5"><Image x="${w/2}" y="${h/2}" scaleX="${w/data.sourceWidth}" scaleY="${h/data.sourceHeight}" assetId="0:4" id="0:3" name="Original"/>${images.join('')}<LinearAnimation name="Observe" id="0:2" fps="30" duration="${frames}" loopValue="0">${keys.join('')}</LinearAnimation><StateMachine name="Observe once" id="0:5"><StateMachineLayer name="Painting" id="0:6"><EntryState><StateTransition stateToId="0:8"/></EntryState><AnimationState animationId="0:2" id="0:8"/></StateMachineLayer></StateMachine></Artboard><ImageAsset file="${path.join(publicRoot,samples[index].source).replaceAll('\\','/')}" name="Original" id="0:4"/>${assets.join('')}</Rive>`)
    execFileSync(rive, [project, '--verify'], { cwd: repo, stdio:'pipe' })
    execFileSync(rive, ['inspect', project, '--summary'], { cwd: repo, stdio:'pipe' })
    const riveFrames = path.join(project,'rive-frames'); fs.mkdirSync(riveFrames,{recursive:true})
    const commands = path.join(project,'captures.txt')
    fs.writeFileSync(commands,Array.from({length:frames},(_,i)=>`${i?'advance 33.333333ms\n':''}screenshot ${path.join(riveFrames,`${String(i).padStart(4,'0')}.png`).replaceAll('\\','/')}`).join('\n')+'\nquit\n')
    execFileSync(rive,[project,`--commands=${commands}`],{cwd:repo,stdio:'pipe'})
    execFileSync('ffmpeg',['-y','-hide_banner','-loglevel','error','-framerate','30','-i',path.join(riveFrames,'%04d.png'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','22','-movflags','+faststart','-an',path.join(target,'scene.rive.mp4')],{stdio:'pipe'})
    fs.writeFileSync(path.join(target, 'scene.json'), JSON.stringify({ v:'5.12.2', fr:30, ip:0, op:frames, w,h,nm:spec.id,ddd:0,assets:data.layers.map((_,i)=>({id:`art-${i}`,w,h,u:'',p:`layer-${i}.png`,e:0})),layers:lottieLayers }))
    const videoFrames = path.join(project, 'frames'); fs.mkdirSync(videoFrames, {recursive:true})
    await page.evaluate(async index => {
      const sample=window.samples[index], image=new Image(); image.src=sample.source; await image.decode()
      const canvas=document.createElement('canvas'); canvas.style.width='720px'; document.body.append(canvas)
      window.gpu=window.makeGpu(image,canvas,sample.spec); window.gpuCanvas=canvas; window.art=image
    }, index)
    for (let frame=0;frame<frames;frame++) {
      const encoded=await page.evaluate(p=>{
        window.gpu.draw(p)
        const canvas=document.createElement('canvas');canvas.width=window.gpuCanvas.width;canvas.height=window.gpuCanvas.height
        const ctx=canvas.getContext('2d');ctx.drawImage(window.art,0,0,canvas.width,canvas.height);ctx.drawImage(window.gpuCanvas,0,0)
        return canvas.toDataURL('image/png').split(',')[1]
      },frame/(frames-1))
      fs.writeFileSync(path.join(videoFrames,`${String(frame).padStart(4,'0')}.png`),Buffer.from(encoded,'base64'))
    }
    await page.evaluate(()=>{window.gpu.dispose();window.gpuCanvas.remove()})
    execFileSync('ffmpeg',['-y','-hide_banner','-loglevel','error','-framerate','30','-i',path.join(videoFrames,'%04d.png'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','22','-movflags','+faststart','-an',path.join(target,'scene.mp4')],{stdio:'pipe'})
    console.log(`${spec.id}: authored Rive mesh, Lottie timeline, 4-second GPU prerender`)
  }
} finally { await browser.close(); server.close() }
