// 그림 도구: 점 목록 → 매끈한 선, 또렷한 테두리 + 단계 음영
export const LINE = '#35203a'
export function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c }
// pts: [x,y] 또는 [x,y,1](모서리). closed 면 닫힌 곡선
export function sp(pts, closed = true, k = 0.36) {
  const p = new Path2D(), n = pts.length, g = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]
  const tan = (i) => { const a = g(i - 1), b = g(i + 1); return [b[0] - a[0], b[1] - a[1]] }
  p.moveTo(pts[0][0], pts[0][1])
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = g(i), b = g(i + 1), d = Math.hypot(b[0] - a[0], b[1] - a[1])
    const h = (q, j, s) => { if (q[2]) return [q[0], q[1]]; const t = tan(j), l = Math.hypot(t[0], t[1]) || 1; return [q[0] + s * t[0] / l * d * k, q[1] + s * t[1] / l * d * k] }
    const u = h(a, i, 1), v = h(b, i + 1, -1)
    p.bezierCurveTo(u[0], u[1], v[0], v[1], b[0], b[1])
  }
  if (closed) p.closePath()
  return p
}
export const mir = (pts) => pts.map(([x, y, c]) => [-x, y, c]).reverse()
export const ell = (x, y, a, b, r = 0) => { const p = new Path2D(); p.ellipse(x, y, a, b, r, 0, 7); return p }
export const cap = (x, y, X, Y, r, R = r) => { // 끝이 둥근 굵은 토막
  const a = Math.atan2(Y - y, X - x), p = new Path2D(); p.arc(x, y, r, a + Math.PI / 2, a - Math.PI / 2); p.arc(X, Y, R, a - Math.PI / 2, a + Math.PI / 2); p.closePath(); return p }
export const lg = (c, x, y, X, Y, ...s) => { const g = c.createLinearGradient(x, y, X, Y); s.forEach((v, i) => Array.isArray(v) ? g.addColorStop(v[0], v[1]) : g.addColorStop(i / (s.length - 1), v)); return g }
export const rg = (c, x, y, r, ...s) => { const g = c.createRadialGradient(x, y, 0, x, y, r); s.forEach((v, i) => Array.isArray(v) ? g.addColorStop(v[0], v[1]) : g.addColorStop(i / (s.length - 1), v)); return g }
// 테두리(오른쪽 아래가 굵다) → 바탕 → 안쪽 그림(잘라서)
export function part(c, path, fill, { lw = 3.4, line = LINE, inside, edge } = {}) {
  const ps = Array.isArray(path) ? path : [path]
  c.lineJoin = c.lineCap = 'round'
  if (lw) { c.strokeStyle = line; c.fillStyle = line; for (const [dx, dy, k] of [[0, 0, 1], [0.35 * lw, 0.5 * lw, 1]]) { c.save(); c.translate(dx, dy); c.lineWidth = lw * k * 1.5; for (const p of ps) { c.stroke(p); c.fill(p) } c.restore() } }
  for (const p of ps) { c.fillStyle = fill; c.fill(p) }
  if (inside) { c.save(); const u = new Path2D(); for (const p of ps) u.addPath(p); c.clip(u); inside(c); c.restore() }
  if (edge) { c.save(); const u = new Path2D(); for (const p of ps) u.addPath(p); c.clip(u); c.strokeStyle = edge[0]; c.lineWidth = edge[1]; c.translate(edge[2], edge[3]); for (const p of ps) c.stroke(p); c.restore() }
}
export const F = (c, p, col, a = 1) => { c.save(); c.globalAlpha = a; c.fillStyle = col; c.fill(p); c.restore() }
export const L = (c, p, col, w, a = 1) => { c.save(); c.globalAlpha = a; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.lineWidth = w; c.stroke(p); c.restore() }
// 끝이 가늘어지는 붓 선
export function brush(c, pts, w, col) {
  const q = []; const n = 24, P = (t) => { const m = pts.length - 1, i = Math.min(m - 1, Math.floor(t * m)), u = t * m - i, a = pts[Math.max(0, i - 1)], b = pts[i], d = pts[i + 1], e = pts[Math.min(m, i + 2)]; const f = (k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * u * u + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * u * u * u); return [f(0), f(1)] }
  for (let i = 0; i <= n; i++) q.push(P(i / n))
  const l = [], r = []
  q.forEach((p, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(n, i + 1)], h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = w * (typeof col[1] === 'function' ? 1 : 1) * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * i / n)), 0.7) / 2; const nx = -(b[1] - a[1]) / h * k, ny = (b[0] - a[0]) / h * k; l.push([p[0] + nx, p[1] + ny]); r.unshift([p[0] - nx, p[1] - ny]) })
  const p = new Path2D();[...l, ...r].forEach((v, i) => i ? p.lineTo(v[0], v[1]) : p.moveTo(v[0], v[1])); p.closePath(); c.fillStyle = col; c.fill(p)
}
