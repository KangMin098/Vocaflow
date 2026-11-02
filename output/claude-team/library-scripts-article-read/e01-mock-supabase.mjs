// Synthetic Supabase boundary for T-0418 E01 — no real Auth/DB. Controlled via /__ctl.
import http from 'node:http'
const state = { mode: 'error', articleReads: [] }
const ROW = { id: 'a0000000-0000-4000-8000-000000000418', title: 'Synthetic Recovered Article', author: 'Test Author', content: 'First paragraph of the recovered article body.\n\nSecond paragraph.', source: 'synthetic', source_url: 'https://example.org/a', feed_label: 'Synthetic Feed', published_at: '2026-10-30T00:00:00Z', word_count: 12, reading_minutes: 1, cefr_level: 'B1', article_v_level: 5, license_class: 'public_domain' }
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x')
  if (u.pathname === '/__ctl') {
    if (u.searchParams.get('mode')) state.mode = u.searchParams.get('mode')
    if (u.searchParams.get('reset')) state.articleReads = []
    res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(state))
  }
  if (u.pathname.startsWith('/auth/')) { res.writeHead(401, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ code: 401, error_code: 'session_not_found', msg: 'no session' })) }
  const isArticle = u.pathname === '/rest/v1/library_articles' && (u.searchParams.get('select') ?? '').includes('license_class')
  if (isArticle) {
    state.articleReads.push({ at: Date.now(), mode: state.mode, id: u.searchParams.get('id') })
    if (state.mode === 'error') { res.writeHead(500, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ code: 'XX000', message: 'synthetic read failure', details: null, hint: null })) }
    const obj = (req.headers.accept ?? '').includes('vnd.pgrst.object')
    res.writeHead(200, { 'content-type': 'application/json', 'content-range': '0-0/1' }); return res.end(JSON.stringify(obj ? ROW : [ROW]))
  }
  res.writeHead(200, { 'content-type': 'application/json', 'content-range': '*/0' }); res.end(JSON.stringify([]))
}).listen(54418, () => console.log('mock on 54418'))
