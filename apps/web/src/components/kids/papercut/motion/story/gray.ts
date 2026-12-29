// apps/web/src/components/kids/papercut/motion/story/gray.ts
// 잿빛과 돌아오는 색 — 한 점에서 번지는 물감 가장자리. 배경 겹에만 씌우고, 다 돌아오면 떼어 낸다(그리는 값이 없다).
import type { SceneContext } from '../PixiStage'
const VERT = `in vec2 aPosition; out vec2 vTextureCoord; out vec2 vAt; uniform vec4 uInputSize; uniform vec4 uOutputFrame; uniform vec4 uOutputTexture;
void main(void){ vec2 p = aPosition * uOutputFrame.zw + uOutputFrame.xy; vAt = p; p.x = p.x * (2.0 / uOutputTexture.x) - 1.0; p.y = p.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z; gl_Position = vec4(p, 0.0, 1.0); vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw); }`
const FRAG = `in vec2 vTextureCoord; in vec2 vAt; out vec4 finalColor; uniform sampler2D uTexture; uniform vec3 uSpread; uniform float uKeep; uniform float uSoft;
void main(void){ vec4 c = texture(uTexture, vTextureCoord); vec2 d = vAt - uSpread.xy; float a = atan(d.y, d.x), r = length(d) + min(uSoft, uSpread.z * 0.16) * (0.55 * sin(a * 5.0 + uSpread.z * 0.01) + 0.35 * sin(a * 11.0 - uSpread.z * 0.02)); float inside = uSpread.z <= 0.0 ? 0.0 : 1.0 - smoothstep(uSpread.z - min(uSoft, uSpread.z * 0.5), uSpread.z, r); float rim = inside * (1.0 - inside) * 4.0;
float g = dot(c.rgb, vec3(0.3, 0.56, 0.14)); vec3 grey = vec3(g * 0.9 + 0.045 * c.a) * vec3(0.97, 0.99, 1.05); vec3 q = mix(grey, c.rgb, clamp(max(uKeep, inside), 0.0, 1.0)); finalColor = vec4(q + rim * vec3(0.26, 0.2, 0.08) * c.a, c.a); }`
export type Gray = { filter: import('pixi.js').Filter; /** 번지는 곳(화면) · 반지름 · 이미 남은 색 */ set: (x: number, y: number, r: number, keep: number, soft: number) => void }
export function grayFilter(PIXI: SceneContext['PIXI']): Gray {
  const u = new PIXI.UniformGroup({ uSpread: { value: new Float32Array([0, 0, 0]), type: 'vec3<f32>' }, uKeep: { value: 0, type: 'f32' }, uSoft: { value: 60, type: 'f32' } })
  const filter = new PIXI.Filter({ glProgram: PIXI.GlProgram.from({ vertex: VERT, fragment: FRAG, name: 'grey-to-colour' }), resources: { tone: u } }); return { filter, set(x, y, r, keep, soft) { const v = u.uniforms.uSpread as Float32Array; v[0] = x; v[1] = y; v[2] = r; u.uniforms.uKeep = keep; u.uniforms.uSoft = soft; u.update() } }
}
