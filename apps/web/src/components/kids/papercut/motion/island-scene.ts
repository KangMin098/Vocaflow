// apps/web/src/components/kids/papercut/motion/island-scene.ts
// 섬 안 지도 장면(정본 §3.2·§8.4) — PixiStage 가 부른다. 좌표는 모두 그림 기준 %(누름 층 DOM 단추와 같은 좌표).
// 깊이: 깊이·노멀 추정 도구가 설치 승인 전이라 손으로 정한 세 단(먼 위 · 가운데 · 앞 아래)을 그물 꼭짓점의 깊이로 쓴다.
//       어긋남은 화면 폭의 1.5% 이내, 그림을 3% 키워 가장자리가 비지 않는다.
// 물: 조각 셰이더 — 물빛 화소(파랑이 빨강보다 큰 곳)만 잡음으로 밝기와 물결 어긋남.
// 바람: 그물 꼭짓점 — 위(나무·풀 단)일수록 크게, 길(가운데·아래)은 거의 안 움직인다.
import type { Container, MeshPlane, Particle, ParticleContainer, Sprite, Texture } from 'pixi.js'
import { ambientScale, PathFollower, seeded, Spring, SPRINGS, type Feature, type Pt } from './core'
import { deformPip, PIP_MESH_COLS, PIP_MESH_ROWS, poseOf, vertexParts, type PipPart } from './pip-mesh'
import { heroMapPip } from './cast/hero-pose'
import { PIP_WEIGHTS } from './pip-weights'
import type { SceneContext, SceneHandle } from './PixiStage'

export type IslandSceneNode = { id: string; x: number; y: number; state: 'done' | 'now' | 'next' | 'locked'; flag?: string }
export type IslandSceneInput = {
  bg: string
  nodeArt: Record<IslandSceneNode['state'], string>
  nodes: IslandSceneNode[]
  /** 그림 높이 대비 자리 크기(%) — 길 너비의 1.2배쯤 */
  nodeSize: number
  pip: { idle: string; walkA: string; walkB: string; /** 눈 감은 기본 자세(통과했을 때만) — 서 있을 때 2.5~5초마다 120ms 깜박임 */ blink?: string; /** 다음 자리 가리키기 — 도착 뒤 1.8초, 그 뒤 6초마다 1.5초 */ point?: string
    /** 걷기 시트(모션 지시 (가) 단계 · 판정 통과했을 때만) — 있으면 걷기는 두 장 바꾸기 대신 시트 칸을 돈다. fig = 칸 높이 중 몸이 차지하는 비율(자세 그림과 같은 키로 맞춘다) */
    sheet?: { url: string; cols: number; rows: number; walk: readonly number[]; anchor: readonly [number, number]; fig: number } }
  /** 핍이 걸을 길(마지막 점 = 지금 자리) */
  walk: Pt[]
  listening: () => boolean
  /** 구역 끝 문(그림 %) — 문 열림 연출 자리 */
  gates?: Pt[]
  /** 이번에 새로 마친 자리(꽃 피움)와 새로 열린 문 번호 — 장면이 선 뒤 한 번 */
  celebrate?: { bloom: string[]; gates: number[] }
  /** 지난 날 마친 자리 — 작은 종이 꽃 무리가 남아 흔들린다(이어하기의 기억) */
  memory?: string[]
  /**
   * 카메라가 움직일 때마다(바뀐 때만) — 배율과 옮김(화면 너비·높이에 대한 비). DOM 깃발 줄·종이배·자리 단추가 같은 변환을 받는다.
   * 4회차까지는 장면 층만 확대돼 꽃 피기·문 열림 동안 깃발이 섬에서 떨어져 떠 있었다(r4 모션 채점 기준 12).
   */
  onCamera?: (scale: number, x: number, y: number) => void
}

/** 카메라 옮김을 그림 안에 가둔다 — 확대한 그림 가장자리 밖(빈 바탕)이 화면에 나오지 않게. 배율 1 아래면 가운데. */
export function clampCamera(pos: number, scale: number, span: number): number {
  if (scale <= 1) return (span - span * scale) / 2
  return Math.min(0, Math.max(span - span * scale, pos))
}

export type IslandSceneHandle = SceneHandle & {
  press: (id: string) => void
  /** 카메라를 그림 좌표(%)로 당긴다(scale 1 = 원래) */
  focus: (x: number, y: number, scale: number) => void
  /** 자리에 꽃이 피고 깃발이 꽂히는 순간(마친 자리) */
  bloom: (id: string) => void
  /** 구역 끝 문이 열린다(리본이 갈라지고 아치를 따라 반짝임) */
  openGate: (index: number) => void
  ambient: string[]
}

export const WATER_FRAG = `in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform float uTime;
uniform float uAmount;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y); }
void main(){
  vec4 c = texture(uTexture, vTextureCoord);
  float water = smoothstep(0.04, 0.16, c.b - c.r) * step(0.2, c.a);
  vec2 q = vTextureCoord * vec2(90.0, 60.0);
  float n = noise(q + vec2(uTime * 0.6, uTime * 0.25)) - 0.5;
  vec4 w = texture(uTexture, vTextureCoord + vec2(n * 0.0025, 0.0) * water * uAmount);
  float foam = smoothstep(0.78, 0.95, noise(q * 1.7 - vec2(uTime * 0.9, 0.0))) * 0.22;
  vec4 o = mix(c, w + vec4(vec3(foam + n * 0.08), 0.0) * w.a, water * uAmount);
  // 바탕은 누를 자리·섬보다 덜 진하게(정본 §2 「만질 수 있는 것은 더 진하게」) — 이 필터는 바탕 그림에만 붙는다
  float luma = dot(o.rgb, vec3(0.299, 0.587, 0.114));
  finalColor = vec4(mix(vec3(luma), o.rgb, 0.68), o.a);
}`

/** 종이 조각 그림 여덟 — 입자에 쓴다(작은 생성 텍스처, 파일 받지 않음) */
function pieces(ctx: SceneContext): Record<string, Texture> {
  const { PIXI, app } = ctx
  const make = (draw: (g: InstanceType<typeof PIXI.Graphics>) => void) => { const g = new PIXI.Graphics(); draw(g); const t = app.renderer.generateTexture({ target: g, resolution: 2 }); g.destroy(); return t }
  return {
    leaf: make(g => g.ellipse(0, 0, 7, 3.5).fill(0x6fbf5a)),
    leaf2: make(g => g.ellipse(0, 0, 6, 3).fill(0x9ad06a)),
    petal: make(g => g.ellipse(0, 0, 5, 3).fill(0xf6a6c1)),
    sparkle: make(g => g.star(0, 0, 4, 6, 2).fill(0xfff6d0)),
    dust: make(g => g.circle(0, 0, 4).fill({ color: 0xe9d6b4, alpha: 0.9 })),
    drop: make(g => g.circle(0, 0, 3).fill(0xbfe8ff)),
    bitA: make(g => g.rect(-4, -3, 8, 6).fill(0xffd34e)),
    bitB: make(g => g.poly([-4, 4, 0, -5, 5, 3]).fill(0x7ad3c8)),
  }
}

type Live = { p: Particle; vx: number; vy: number; life: number; max: number; spin: number; kind: string }

export async function buildIslandScene(ctx: SceneContext, given: IslandSceneInput): Promise<IslandSceneHandle> {
  const input = { ...given, pip: heroMapPip(given.pip) } // 지도의 핍도 지금의 「나」
  const { PIXI, root, size, reduced } = ctx
  const urls = [input.bg, ...Object.values(input.nodeArt), input.pip.idle, input.pip.walkA, input.pip.walkB, ...(input.pip.blink ? [input.pip.blink] : []), ...(input.pip.point ? [input.pip.point] : []), ...(input.pip.sheet ? [input.pip.sheet.url] : []), ...input.nodes.flatMap(n => (n.flag ? [n.flag] : []))]
  const unique = [...new Set(urls)]
  await PIXI.Assets.load(unique)
  const tex = (u: string) => PIXI.Assets.get<Texture>(u)
  // r8 — 그림을 프레임마다 하나씩 미리 GPU 에 올린다. 걷기 시트 등은 처음 쓰는 프레임에 한꺼번에 올라가 섬 들어간 뒤 0.2~0.3초
  //   한 번 크게 멈췄다(차가운 길 측정 ×1). 세울 때 한꺼번에 올리면 그 멈춤이 데우는 프레임으로 옮겨 갈 뿐이라 한 프레임에 하나씩.
  void (async () => {
    for (const u of unique) {
      await new Promise(r => requestAnimationFrame(r))
      const texSys = (ctx.app.renderer as unknown as { texture?: { initSource?: (s: unknown) => void } } | null)?.texture
      const src = PIXI.Assets.cache.has(u) ? tex(u)?.source : null
      if (!texSys?.initSource || !src || (src as { destroyed?: boolean }).destroyed) return
      texSys.initSource(src)
    }
  })()
  const rnd = seeded(7)
  const off = new Set<Feature>()
  const ambient: string[] = []

  // 카메라 = 장면 전체를 담는 그릇
  const camera = new PIXI.Container()
  root.addChild(camera)
  const cam = { x: new Spring(50, SPRINGS.camera), y: new Spring(50, SPRINGS.camera), s: new Spring(1, SPRINGS.camera) }

  // 배경: 그물(바람·깊이) + 물 셰이더
  const COLS = 24, ROWS = 16
  const bg: MeshPlane = new PIXI.MeshPlane({ texture: tex(input.bg), verticesX: COLS, verticesY: ROWS })
  camera.addChild(bg)
  const water = PIXI.Filter.from({
    gl: { vertex: PIXI.defaultFilterVert, fragment: WATER_FRAG, name: 'pc-water' },
    resources: { waterUniforms: { uTime: { value: 0, type: 'f32' }, uAmount: { value: reduced ? 0 : 1, type: 'f32' } } },
  })
  // 물 셰이더는 그림 해상도의 0.6배로 그려 늘인다(물결은 부드러워 티가 안 나고 화소 수가 1/3로 준다)
  water.resolution = 0.6
  bg.filters = [water]
  if (!reduced) ambient.push('water-shader')
  const posBuffer = bg.geometry.getBuffer('aPosition')
  /** 꼭짓점 줄(0 = 위)마다 깊이: 먼 단 0.25 · 가운데 0.6 · 앞 단 1 (손으로 정한 세 단, 사이는 부드럽게) */
  const depthOfRow = (r: number) => { const v = r / (ROWS - 1); return v < 0.33 ? 0.25 + (v / 0.33) * 0.35 : v < 0.66 ? 0.6 + ((v - 0.33) / 0.33) * 0.4 : 1 }
  const windOfRow = (r: number) => Math.max(0, 1 - r / (ROWS * 0.45))
  if (!reduced) ambient.push('wind-mesh')

  // 시차 입력: 누른 채 밀기·기울임 → -1..1 (PapercutRoot 와 같은 CSS 변수에서 읽는다)
  const parallax = { x: new Spring(0, SPRINGS.follow), y: new Spring(0, SPRINGS.follow) }
  // usePaperParallax 가 화면 뿌리(.pc-root)의 인라인 변수로 쓴다 — 인라인 값만 읽어 스타일 계산을 부르지 않는다
  const rootEl = ctx.app.canvas.closest<HTMLElement>('.pc-root')
  const readParallax = () => {
    parallax.x.set(parseFloat(rootEl?.style.getPropertyValue('--pc-px') ?? '') || 0)
    parallax.y.set(parseFloat(rootEl?.style.getPropertyValue('--pc-py') ?? '') || 0)
  }

  // 자리
  // r7 — 길 안내 순서대로 진하게(r6 그림 채점 상위 2: 잠긴 돌이 지금·다음 자리보다 진했다).
  //   지금 자리: 원화 그대로 + 진하게 필터 · 다음 자리: 크림 원화에 금색을 곱하되 진하게 필터 밖 층 · 잠긴 자리: 채도를 낮춘 모래색, 진하게 필터 밖
  //   (진하게 필터 안에 두면 주황 원반이 되어 지금 자리보다 진했다 — r7 측정 지금 0.71 · 다음 0.81, 필터를 빼고 채도를 내리면 길과 같은 크림이 되어 안 보였다)
  const NOW_TINT = 0xffa630
  // r8 — 밝기로도 띄운다(r7 그림 채점: 다음 자리 돌이 크림 길과 밝기가 같아 묻히고, 어두운 잠긴 돌이 더 눈에 띄었다).
  //   다음 자리: 더 진한 금색 + 뒤에 짙은 밤색 테(같은 돌 그림을 조금 크게) → 크림 길 위에서 밝기 차가 생긴다.
  //   잠긴 자리: 반쯤 비치게 해 길 색으로 물러나게 한다(자물쇠 결은 그대로 보인다).
  const NEXT_TINT = 0xffc24a
  const NEXT_RIM_TINT = 0x6e3a12
  const NEXT_RIM_GROW = 1.16
  const LOCKED_TINT = 0xf0c890
  const LOCKED_ALPHA = 0.42
  // 잠긴 자리는 진하게 필터를 받지 않는 따로 층 — 같은 층에 두면 필터가 모래색까지 다시 진하게 만든다
  const lockedLayer = new PIXI.Container()
  camera.addChild(lockedLayer)
  const nextLayer = new PIXI.Container()
  camera.addChild(nextLayer)
  const layer = new PIXI.Container()
  camera.addChild(layer)
  // 누를 자리는 바탕보다 진하게(정본 §2) — 바탕은 물 셰이더에서 0.68 로 낮추고 자리는 채도를 올린다
  const vivid = new PIXI.ColorMatrixFilter()
  vivid.saturate(0.6)
  layer.filters = [vivid]
  type NodeView = { node: IslandSceneNode; sprite: Sprite; squash: Spring; glow?: Sprite; rim?: Sprite; flag?: Sprite; phase: number; tint: number }
  const views = new Map<string, NodeView>()
  for (const node of input.nodes) {
    const sprite = new PIXI.Sprite(tex(input.nodeArt[node.state]))
    sprite.anchor.set(0.5, 0.62)
    // 곱하기 색이라 돌 그림의 결·그늘·자물쇠는 그대로다. 잠긴 자리는 모래색으로 눌러 지금 > 다음 > 잠김 순으로 눈이 간다
    // (r6 의 복숭아·개나리·산호 셋은 잠긴 돌을 가장 진하게 만들었다).
    if (node.state === 'locked') { sprite.tint = LOCKED_TINT; sprite.alpha = LOCKED_ALPHA }
    else if (node.state === 'next') sprite.tint = NEXT_TINT
    // 지금 자리는 핍이 올라서서 돌이 발밑에 가려진다 — 진한 주황 금색을 곱해 발밑 테두리라도 가장 진하게 보이게 한다
    else if (node.state === 'now') sprite.tint = NOW_TINT
    ;(node.state === 'locked' ? lockedLayer : node.state === 'next' ? nextLayer : layer).addChild(sprite)
    const view: NodeView = { node, sprite, squash: new Spring(1, SPRINGS.pop), phase: rnd() * Math.PI * 2, tint: sprite.tint as number }
    if (node.state === 'next') {
      const rim = new PIXI.Sprite(tex(input.nodeArt.next))
      rim.anchor.set(0.5, 0.62); rim.tint = NEXT_RIM_TINT
      nextLayer.addChildAt(rim, nextLayer.getChildIndex(sprite))
      view.rim = rim
    }
    if (node.state === 'now') {
      const glow = new PIXI.Sprite(tex(input.nodeArt.now))
      glow.anchor.set(0.5, 0.62); glow.tint = 0xfff0a0; glow.alpha = 0.0; glow.blendMode = 'add'
      layer.addChildAt(glow, layer.getChildIndex(sprite))
      view.glow = glow
    }
    if (node.state === 'done' && node.flag) {
      const flag = new PIXI.Sprite(tex(node.flag))
      flag.anchor.set(0.2, 1)
      layer.addChild(flag)
      view.flag = flag
    }
    views.set(node.id, view)
  }
  // 어제 핀 꽃: 자리 왼쪽 아래에 꽃 셋(꽃잎 다섯 + 노란 가운데) — 생성 텍스처 한 장을 함께 쓴다
  const memoryFlowers: { s: Sprite; v: NodeView; k: number; phase: number }[] = []
  if (input.memory?.length) {
    const g = new PIXI.Graphics()
    for (const [fx, fy, r] of [[0, 0, 7], [13, 4, 5.5], [-11, 5, 5]] as const) {
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.circle(fx + Math.cos(a) * r * 0.8, fy + Math.sin(a) * r * 0.8, r * 0.62).fill(i % 2 ? 0xf6a6c1 : 0xf38bad) }
      g.circle(fx, fy, r * 0.42).fill(0xffd34e)
    }
    const flowerTex = ctx.app.renderer.generateTexture({ target: g, resolution: 2 })
    g.destroy()
    input.memory.forEach((id, i) => {
      const v = views.get(id)
      if (!v) return
      const s = new PIXI.Sprite(flowerTex)
      s.anchor.set(0.5, 0.8)
      layer.addChild(s)
      memoryFlowers.push({ s, v, k: i % 2 ? -1 : 1, phase: rnd() * 6 })
    })
    if (memoryFlowers.length) ambient.push('yesterday-flowers')
  }
  if (!reduced && input.nodes.some(n => n.state === 'now')) ambient.push('now-glow')
  if (input.nodes.some(n => n.state === 'done' && n.flag)) ambient.push('flag-sway')

  // 핍(걷기 두 장 번갈아 + 위아래 + 발 먼지, 서면 숨) — 그물(무게 지도: 머리·깃·꼬리)로 그린다. 기준점 = 자세마다 잰 발 가운데.
  const pip: MeshPlane = new PIXI.MeshPlane({ texture: tex(input.pip.idle), verticesX: PIP_MESH_COLS, verticesY: PIP_MESH_ROWS })
  camera.addChild(pip)
  // 첫 배치(크기·자리) 전에는 숨긴다 — 배치 전 한 프레임이라도 원래 텍스처 크기로 그려지면 핍이 몇 배로 보인다(3차 §5)
  pip.visible = false
  const pipPos = pip.geometry.getBuffer('aPosition')
  const pipRest = Float32Array.from(pipPos.data as Float32Array)
  const pipOut = new Float32Array(pipRest.length)
  // 그물 꼭짓점은 첫 자세 그림(픽셀) 크기로 만들어졌다 — 시트 칸(313×341)처럼 크기가 다른 그림으로 바꾸면 꼭짓점도 그 크기로 맞춘다(안 맞추면 핍이 약 2배로 그려진다 · 독립 채점 r1)
  const restW = pip.texture.width, restH = pip.texture.height
  const pipFit = new Float32Array(pipRest.length)
  const restFor = (w: number, h: number): Float32Array => {
    if (w === restW && h === restH) return pipRest
    const kx = w / restW, ky = h / restH
    for (let i = 0; i < pipRest.length; i += 2) { pipFit[i] = pipRest[i] * kx; pipFit[i + 1] = pipRest[i + 1] * ky }
    return pipFit
  }
  let pipUrl = ''
  let pipParts: PipPart[] | null = null
  const pipSquash = new Spring(1, SPRINGS.pop)
  // 자세 그림은 몸이 높이의 약 96%(가장자리 2% 여백) — 시트 칸은 fig 만큼. 키를 맞추는 배율
  const POSE_FIG = 0.96
  let pipFig = POSE_FIG
  const setPip = (url: string) => {
    if (url === pipUrl) return
    pipUrl = url
    pip.texture = tex(url)
    pipFig = POSE_FIG
    const pose = poseOf(url)
    const w = pose ? PIP_WEIGHTS[pose] : null
    pipParts = w ? vertexParts(w) : null
    const t = pip.texture
    const feet = w?.anchors.feet ?? (input.pip === given.pip ? [50, 96] : [50, 99.4])
    pip.pivot.set((feet[0] / 100) * t.width, (feet[1] / 100) * t.height)
  }
  // 시트 칸 텍스처(한 번 잘라 둔다) — 칸은 무게 지도가 없어 그물 휨 없이 그대로 그린다
  const sheet = input.pip.sheet
  const sheetFrames: Texture[] = []
  if (sheet) {
    const base = tex(sheet.url)
    const cw = base.width / sheet.cols, ch = base.height / sheet.rows
    for (let i = 0; i < sheet.cols * sheet.rows; i++) {
      sheetFrames.push(new PIXI.Texture({ source: base.source, frame: new PIXI.Rectangle((i % sheet.cols) * cw, Math.floor(i / sheet.cols) * ch, cw, ch) }))
    }
  }
  const setPipFrame = (i: number) => {
    const key = `sheet#${i}`
    if (!sheet || key === pipUrl) return
    pipUrl = key
    pip.texture = sheetFrames[i]
    pipParts = null
    pipFig = sheet.fig
    pip.pivot.set(sheet.anchor[0] * pip.texture.width, sheet.anchor[1] * pip.texture.height)
  }
  setPip(input.pip.idle)
  if (!reduced && pipParts) ambient.push('pip-mesh')
  let nextBlink = 2.5 + rnd() * 2.5
  let arriveAt = -1
  let standPose = ''
  if (input.pip.blink && !reduced) ambient.push('pip-blink')
  const walkPath = input.walk.length >= 2 ? new PathFollower(input.walk) : null
  const WALK_S = reduced ? 0 : 1.6
  let walkT = walkPath ? (reduced ? 1 : 0) : 1
  let stepPhase = 0
  if (!reduced) ambient.push('pip-breath')

  // 입자 — 한 묶음, 최대 150
  const pieceTex = pieces(ctx)
  const particles: ParticleContainer = new PIXI.ParticleContainer({ dynamicProperties: { position: true, rotation: true, vertex: true, color: true } })
  camera.addChild(particles)
  const live: Live[] = []
  const MAX = 150
  const spawn = (kind: keyof typeof pieceTex, x: number, y: number, vx: number, vy: number, life: number) => {
    if (off.has('particles') || reduced || live.length >= MAX) return
    const p = new PIXI.Particle({ texture: pieceTex[kind], x, y, anchorX: 0.5, anchorY: 0.5, rotation: rnd() * 6 })
    particles.addParticle(p)
    live.push({ p, vx, vy, life: 0, max: life, spin: (rnd() - 0.5) * 3, kind })
  }
  if (!reduced) ambient.push('leaves', 'sparkles', 'butterfly')

  // 나비(섬 친구 그림이 오기 전 자리 — 작은 종이 나비가 고리 길을 돈다)
  const fly = new PIXI.Graphics().ellipse(-5, 0, 6, 4).fill(0xffc24a).ellipse(5, 0, 6, 4).fill(0xffa23a)
  camera.addChild(fly)
  const flyPath = new PathFollower([{ x: 18, y: 40 }, { x: 30, y: 30 }, { x: 45, y: 36 }, { x: 40, y: 50 }, { x: 25, y: 52 }, { x: 18, y: 40 }])

  // 물가 반짝임 자리 — 배경의 물빛 칸을 한 번 재서 고른다
  const shore: Pt[] = []
  try {
    const img = (tex(input.bg).source.resource as unknown) as CanvasImageSource & { width: number; height: number }
    const c = document.createElement('canvas'); c.width = 96; c.height = 64
    const g = c.getContext('2d', { willReadFrequently: true })
    if (g) {
      g.drawImage(img, 0, 0, 96, 64)
      const d = g.getImageData(0, 0, 96, 64).data
      for (let y = 0; y < 64; y++) for (let x = 0; x < 96; x++) { const i = (y * 96 + x) * 4; if (d[i + 2] - d[i] > 30) shore.push({ x: (x / 96) * 100, y: (y / 64) * 100 }) }
    }
  } catch { /* 읽기 막힘 — 반짝임 없이 */ }

  // 마침 연출 상태
  let celebrated = false
  const flagGrow = new Map<InstanceType<typeof PIXI.Sprite>, number>()
  const ribbons: { g: InstanceType<typeof PIXI.Graphics>; vx: number; vy: number; life: number }[] = []
  const gateSparks: { at: number; x: number; y: number }[] = []
  let gateRelease = 0

  let W = 1, H = 1
  // 지금 자리 돌은 핍이 올라서 가린다 — 다른 돌보다 크게 깔아 금빛 테두리가 핍 발밑 밖으로 보이게 한다(r7 강조 순서)
  const nodeGrow = (n: IslandSceneNode) => (n.state === 'now' ? 1.45 : 1)
  let lastCam: [number, number, number] = [1, 0, 0]
  const layout = (w: number, h: number) => {
    W = w; H = h
    bg.width = w * 1.03; bg.height = h * 1.03
    bg.position.set(-w * 0.015, -h * 0.015)
    const nodePx = (input.nodeSize / 100) * h
    for (const v of views.values()) {
      const k = nodePx * nodeGrow(v.node) / v.sprite.texture.height
      v.sprite.scale.set(k); v.sprite.position.set((v.node.x / 100) * w, (v.node.y / 100) * h)
      if (v.glow) { v.glow.scale.set(k * 1.15); v.glow.position.copyFrom(v.sprite.position) }
      if (v.rim) { v.rim.scale.set(k * NEXT_RIM_GROW); v.rim.position.copyFrom(v.sprite.position) }
      if (v.flag) { const fk = (nodePx * 1.5) / v.flag.texture.height; v.flag.scale.set(fk); v.flag.position.set(v.sprite.x + nodePx * 0.05, v.sprite.y - nodePx * 0.12) }
    }
    for (const m of memoryFlowers) {
      m.s.scale.set((nodePx * 0.55) / 40)
      m.s.position.set(m.v.sprite.x - m.k * nodePx * 0.55, m.v.sprite.y + nodePx * 0.18)
    }
    const pk = (h * 0.16) / pip.texture.height
    pip.scale.set(pk)
  }
  /** 핍 그물: 부위별 변형(메시를 끄거나 움직임 줄이기면 쉬는 자리) */
  const drawPip = (now: number, amb: number) => {
    const pose = poseOf(pipUrl)
    const w = pose ? PIP_WEIGHTS[pose] : null
    const data = pipPos.data as Float32Array
    if (!w || !pipParts || reduced || off.has('mesh')) { data.set(restFor(pip.texture.width, pip.texture.height)); pipPos.update(); return }
    deformPip(restFor(pip.texture.width, pip.texture.height), pipParts, w, pip.texture.width, pip.texture.height, { now, lookX: parallax.x.value, amount: amb }, pipOut)
    data.set(pipOut)
    pipPos.update()
  }
  // 그물 꼭짓점은 그림 자체 좌표(크기는 scale 로) — 원래 자리를 한 번 저장
  const rest = Float32Array.from(posBuffer.data as Float32Array)
  const sz = size(); layout(sz.w, sz.h)

  const handle: IslandSceneHandle = {
    urls: unique,
    ambient,
    resize: (w, h) => layout(w, h),
    shed: f => { off.add(f); if (f === 'particles') { for (const l of live) particles.removeParticle(l.p); live.length = 0 } },
    probe: () => ({ ambientScale: ambientScale(input.listening(), reduced), particles: live.length }),
    press: id => {
      const v = views.get(id)
      if (!v) return
      ;(window.__pcMotion?.island1?.pressAt ?? []).push(performance.now())
      if (reduced) { v.sprite.tint = 0xfff3c0; window.setTimeout(() => { v.sprite.tint = v.tint }, 160); return }
      v.squash.value = 0.82; v.squash.kick(4)
      for (let i = 0; i < 6; i++) spawn(i % 2 ? 'bitA' : 'bitB', v.sprite.x, v.sprite.y - 10, (rnd() - 0.5) * 160, -80 - rnd() * 120, 0.6)
    },
    focus: (x, y, s) => { cam.x.set(x); cam.y.set(y); cam.s.set(s); if (reduced) { cam.x.snap(); cam.y.snap(); cam.s.snap() } },
    bloom: id => {
      const v = views.get(id)
      if (!v) return
      if (reduced) { v.sprite.tint = 0xfff3c0; window.setTimeout(() => { v.sprite.tint = v.tint }, 400); return }
      v.squash.value = 0.7; v.squash.kick(6)
      if (v.flag) { v.flag.scale.y = 0.01; flagGrow.set(v.flag, 0) }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; spawn(i % 3 ? 'petal' : 'leaf2', v.sprite.x, v.sprite.y - 6, Math.cos(a) * 90, Math.sin(a) * 60 - 40, 0.9) }
      for (let i = 0; i < 5; i++) spawn('sparkle', v.sprite.x + (rnd() - 0.5) * 40, v.sprite.y - 20 - rnd() * 30, 0, -20, 0.8)
    },
    openGate: index => {
      const g = input.gates?.[index]
      if (!g) return
      const gx = (g.x / 100) * W, gy = (g.y / 100) * H
      if (reduced) return
      // 리본 두 조각이 갈라져 떨어지고, 아치 모양으로 반짝임이 차례로 오른다
      const halfW = H * 0.035
      for (const side of [-1, 1]) {
        const r = new PIXI.Graphics().roundRect(-halfW / 2, -3, halfW, 6, 3).fill(0xe0483a)
        r.position.set(gx + side * halfW * 0.5, gy - H * 0.03)
        camera.addChild(r)
        ribbons.push({ g: r, vx: side * 60, vy: -40, life: 0 })
      }
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI + (i / 10) * Math.PI
        gateSparks.push({ at: i * 0.06, x: gx + Math.cos(a) * halfW * 1.3, y: gy - H * 0.03 + Math.sin(a) * halfW * 1.6 })
      }
      cam.x.set(g.x); cam.y.set(g.y); cam.s.set(1.12)
      gateRelease = 1.4
    },
    tick: (dt, now) => {
      // 마침 연출: 장면이 서고 0.5초 뒤 한 번(핍이 걷기 시작한 다음)
      if (!celebrated && now > 0.5 && input.celebrate) {
        celebrated = true
        input.celebrate.bloom.forEach((id, i) => window.setTimeout(() => handle.bloom(id), i * 260))
        input.celebrate.gates.forEach((k, i) => window.setTimeout(() => handle.openGate(k), 600 + i * 900))
      }
      for (const [f, t] of flagGrow) {
        const nt = Math.min(1, t + dt / 0.45)
        flagGrow.set(f, nt)
        const base = f.scale.x
        f.scale.y = base * (nt < 1 ? 1 - Math.pow(1 - nt, 3) * 1.0 + Math.sin(nt * Math.PI) * 0.12 : 1)
        if (nt >= 1) { f.scale.y = base; flagGrow.delete(f) }
      }
      for (let i = ribbons.length - 1; i >= 0; i--) {
        const r = ribbons[i]
        r.life += dt; r.vy += 300 * dt
        r.g.x += r.vx * dt; r.g.y += r.vy * dt; r.g.rotation += r.vx * 0.02 * dt; r.g.alpha = Math.max(0, 1 - r.life / 0.9)
        if (r.life > 0.9) { r.g.destroy(); ribbons.splice(i, 1) }
      }
      for (let i = gateSparks.length - 1; i >= 0; i--) {
        gateSparks[i].at -= dt
        if (gateSparks[i].at <= 0) { spawn('sparkle', gateSparks[i].x, gateSparks[i].y, 0, -10, 0.7); gateSparks.splice(i, 1) }
      }
      if (gateRelease > 0) { gateRelease -= dt; if (gateRelease <= 0) { cam.x.set(50); cam.y.set(50); cam.s.set(1) } }
      const amb = ambientScale(input.listening(), reduced)
      ;(water.resources.waterUniforms as { uniforms: { uTime: number; uAmount: number } }).uniforms.uTime = now
      ;(water.resources.waterUniforms as { uniforms: { uTime: number; uAmount: number } }).uniforms.uAmount = reduced ? 0 : 0.5 + 0.5 * amb

      // 그물: 바람 + 깊이 시차
      readParallax(); parallax.x.step(dt); parallax.y.step(dt)
      const pos = posBuffer.data as Float32Array
      const useMesh = !off.has('mesh') && !reduced
      const usePar = !off.has('parallax') && !reduced
      const maxShift = W * 0.015
      for (let r = 0; r < ROWS; r++) {
        const depth = depthOfRow(r), wind = windOfRow(r)
        for (let c = 0; c < COLS; c++) {
          const i = (r * COLS + c) * 2
          let dx = 0, dy = 0
          if (useMesh) dx += Math.sin(now * 1.3 + c * 0.55 + r * 0.3) * wind * 0.0025 * W * amb / bg.scale.x
          if (usePar) { dx += parallax.x.value * maxShift * depth / bg.scale.x; dy += parallax.y.value * maxShift * 0.5 * depth / bg.scale.y }
          pos[i] = rest[i] + dx
          pos[i + 1] = rest[i + 1] + dy
        }
      }
      posBuffer.update()

      // 자리: 지금 자리 빛 숨쉬기 · 누름 스프링 · 깃발 흔들림
      for (const v of views.values()) {
        const k = v.squash.step(dt)
        const baseScale = (input.nodeSize / 100) * H * nodeGrow(v.node) / v.sprite.texture.height
        v.sprite.scale.set(baseScale * Math.sqrt(Math.max(0.5, 2 - k)), baseScale * k)
        if (v.rim) v.rim.scale.set(v.sprite.scale.x * NEXT_RIM_GROW, v.sprite.scale.y * NEXT_RIM_GROW)
        if (v.glow) v.glow.alpha = reduced ? 0.35 : 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(now * 2.8)) * amb + 0.1
        if (v.flag) v.flag.rotation = reduced ? 0 : Math.sin(now * 1.75 + v.phase) * 0.05 * amb
      }
      for (const m of memoryFlowers) m.s.rotation = reduced ? 0 : Math.sin(now * 1.2 + m.phase) * 0.08 * amb

      // 핍: 걷기 → 서서 숨
      // 키 배율은 이번 프레임의 그림을 고른 「뒤」에 잰다 — 고르기 전 텍스처(서기 그림 ↔ 시트 칸, 높이가 다르다)로 재면 그 프레임만 핍이 몇 배가 된다
      const pkOf = () => (H * 0.16 * (POSE_FIG / pipFig)) / pip.texture.height
      const sq = pipSquash.step(dt)
      if (walkPath && walkT < 1) {
        walkT = Math.min(1, walkT + dt / WALK_S)
        const p = walkPath.at(walkT)
        stepPhase += dt
        const step = Math.floor(stepPhase / 0.18)
        // 시트가 있으면 걷기 여덟 칸을 0.09초씩(한 바퀴 0.72초 = 두 걸음), 없으면 두 장 바꾸기
        if (sheet && sheet.walk.length) setPipFrame(sheet.walk[Math.floor(stepPhase / 0.09) % sheet.walk.length])
        else setPip(step % 2 ? input.pip.walkB : input.pip.walkA)
        const pk = pkOf()
        pip.scale.set(pk * (Math.cos(p.angle) < 0 ? -1 : 1), pk)
        // 도착: 찌그러짐 → 서는 자세로 바꿈 → 튐
        if (walkT >= 1 && !reduced) { pipSquash.value = 0.86; pipSquash.kick(3) }
        pip.position.set((p.x / 100) * W, (p.y / 100) * H - Math.abs(Math.sin(stepPhase * Math.PI / 0.18)) * H * 0.008)
        pip.visible = true
        if (step !== Math.floor((stepPhase - dt) / 0.18)) spawn('dust', pip.x, pip.y, (rnd() - 0.5) * 40, -20, 0.5)
      } else if (input.walk.length) {
        const end = input.walk[input.walk.length - 1]
        // 깜박임: 눈 감은 그림을 120ms 끼운다. 움직임 줄이기에서는 늘 움직임 0 을 지키려고 끈다(측정 §6 — 깜박임도 늘 움직임으로 센다)
        const blinking = !reduced && !!input.pip.blink && now >= nextBlink && now < nextBlink + 0.12
        if (input.pip.blink && now >= nextBlink + 0.12) nextBlink = now + 2.5 + rnd() * 2.5
        if (arriveAt < 0) arriveAt = now
        const since = now - arriveAt
        const pointing = !!input.pip.point && (since < 1.8 || since % 6 > 4.5)
        const want = pointing && input.pip.point ? input.pip.point : blinking && input.pip.blink ? input.pip.blink : input.pip.idle
        // 자세 바꾸기(가리키기 ↔ 서기): 찌그러짐 → 바꿈 → 튐. 깜박임은 찌그러짐 없이.
        const wantPose = pointing ? 'point' : 'stand'
        if (standPose && wantPose !== standPose && !reduced) { pipSquash.value = 0.9; pipSquash.kick(2.5) }
        standPose = wantPose
        setPip(want)
        const breath = reduced ? 0 : Math.sin(now * (Math.PI * 2 / 3)) * 0.02 * amb
        const pk = pkOf()
        pip.scale.set(pk / Math.sqrt(Math.max(0.5, sq)), pk * (1 + breath) * sq)
        pip.position.set((end.x / 100) * W, (end.y / 100) * H)
        pip.visible = true
      }
      drawPip(now, amb)

      // 늘 움직임: 잎이 흩날림, 물가 반짝임, 나비
      if (!reduced) {
        if (rnd() < 0.6 * dt * 4 * amb) spawn(rnd() < 0.5 ? 'leaf' : 'leaf2', rnd() * W * 0.7, -10, 20 + rnd() * 30, 30 + rnd() * 25, 6)
        if (shore.length && rnd() < 3 * dt * amb) { const s = shore[Math.floor(rnd() * shore.length)]; spawn('sparkle', (s.x / 100) * W, (s.y / 100) * H, 0, 0, 0.9) }
        const fp = flyPath.at((now * 0.04 * (0.5 + 0.5 * amb)) % 1)
        fly.position.set((fp.x / 100) * W, (fp.y / 100) * H + Math.sin(now * 9) * 2)
        fly.scale.set(1, 0.6 + 0.4 * Math.abs(Math.sin(now * 14)))
        fly.visible = true
      } else fly.visible = false

      for (let i = live.length - 1; i >= 0; i--) {
        const l = live[i]
        l.life += dt
        l.p.x += l.vx * dt; l.p.y += l.vy * dt
        if (l.kind === 'bitA' || l.kind === 'bitB') l.vy += 420 * dt
        if (l.kind.startsWith('leaf')) l.p.x += Math.sin(now * 2 + i) * 0.4
        l.p.rotation += l.spin * dt
        l.p.alpha = l.kind === 'sparkle' ? Math.sin((l.life / l.max) * Math.PI) : 1 - Math.max(0, (l.life - l.max * 0.7) / (l.max * 0.3))
        if (l.life >= l.max) { particles.removeParticle(l.p); live.splice(i, 1) }
      }

      // 카메라
      const s = cam.s.step(dt), cx = cam.x.step(dt), cy = cam.y.step(dt)
      const px = clampCamera(W / 2 - (cx / 100) * W * s, s, W), py = clampCamera(H / 2 - (cy / 100) * H * s, s, H)
      camera.scale.set(s)
      camera.position.set(px, py)
      if (input.onCamera) {
        const fx = Math.round((px / W) * 1e4) / 1e4, fy = Math.round((py / H) * 1e4) / 1e4, fs = Math.round(s * 1e4) / 1e4
        if (fs !== lastCam[0] || fx !== lastCam[1] || fy !== lastCam[2]) { lastCam = [fs, fx, fy]; input.onCamera(fs, fx, fy) }
      }
    },
    destroy: () => { for (const t of Object.values(pieceTex)) t.destroy(true) },
  }
  return handle
}

export type { Container }
