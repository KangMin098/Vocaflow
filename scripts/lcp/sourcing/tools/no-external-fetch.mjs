// scripts/lcp/sourcing/tools/no-external-fetch.mjs
//
// 수용 기준 ① 실측용 preload — Supabase 호스트 말고는 fetch 를 막고 시도 횟수를 센다.
//   node --import ./scripts/lcp/sourcing/tools/no-external-fetch.mjs … (tsx 는 NODE_OPTIONS="--import …")
// 끝날 때 「외부 호출 시도 N」을 stderr 로 찍는다. 시도가 있으면 그 호출은 실패한다.
const orig = globalThis.fetch
let blocked = 0
globalThis.fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (/\.supabase\.co\//.test(url)) return orig(input, init)
  blocked++
  process.stderr.write(`[no-external-fetch] 차단 ${url}\n`)
  return Promise.reject(new Error(`외부 호출 차단: ${url}`))
}
process.on('exit', () => process.stderr.write(`[no-external-fetch] 외부 호출 시도 ${blocked}\n`))
