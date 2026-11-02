// scripts/qa/r0-trial-link-b-stage/fixtures.mjs
//
// T-0426 offline fixtures: a virtual clock (injected time) and a synthetic page adapter.
// The adapter never touches a browser, network or Auth — every substage resolves/rejects/hangs per a scripted plan.
// A network/Auth trap counts any attempt to reach fetch / http(s).request / net.connect during a run.

import http from 'node:http'
import https from 'node:https'
import net from 'node:net'

/** Deterministic virtual clock. `sleep` registers a timer; `drive(promise)` advances time until the promise settles. */
export function createVirtualClock(start = 1_000_000) {
  let now = start
  let seq = 0
  const timers = []
  const flush = () => new Promise((r) => setImmediate(r))
  return {
    now: () => now,
    sleep(ms) {
      return new Promise((resolve) => { timers.push({ at: now + ms, seq: seq++, resolve }) })
    },
    async drive(promise) {
      let done = false
      let value, error
      promise.then((v) => { done = true; value = v }, (e) => { done = true; error = e })
      for (let guard = 0; guard < 10_000; guard++) {
        await flush()
        if (done) break
        if (timers.length === 0) throw new Error('virtual clock: deadlock (no timers, promise pending)')
        timers.sort((a, b) => a.at - b.at || a.seq - b.seq)
        const t = timers.shift()
        now = Math.max(now, t.at)
        t.resolve()
      }
      if (!done) throw new Error('virtual clock: guard exceeded')
      if (error) throw error
      return value
    },
  }
}

/** Error carrying only a closed diagnosticKind — plus deliberately secret-laden fields the classifier must ignore. */
export function adapterError(diagnosticKind, secretNoise = '') {
  const e = new Error(`synthetic failure ${secretNoise}`)
  e.diagnosticKind = diagnosticKind
  e.url = secretNoise
  e.selector = secretNoise
  return e
}

const METHODS = ['createContext', 'createPage', 'navigateToLogin', 'fillEmail', 'fillPassword', 'submit', 'waitForGrant']

/**
 * Synthetic page adapter.
 * plan[method] = { kind: 'ok' | 'reject' | 'hang' | 'late' | 'late-reject' | 'throw-sync', delayMs?, diagnosticKind?, noise? }
 * default: { kind: 'ok', delayMs: 10 }.
 */
export function createSyntheticAdapter(clock, plan = {}) {
  const calls = []
  const adapter = {}
  for (const m of METHODS) {
    adapter[m] = (arg) => {
      calls.push({ method: m, gotArg: arg !== undefined })
      const p = { kind: 'ok', delayMs: 10, ...(plan[m] ?? {}) }
      if (p.kind === 'throw-sync') throw adapterError(p.diagnosticKind, p.noise)
      if (p.kind === 'hang') return new Promise(() => {})
      const fail = p.kind === 'reject' || p.kind === 'late-reject'
      return clock.sleep(p.delayMs).then(() => {
        if (fail) throw adapterError(p.diagnosticKind, p.noise)
        // return a value full of secrets — the runner must not record adapter return values
        return { token: p.noise, cookie: p.noise, url: p.noise }
      })
    }
  }
  return { adapter, calls }
}

/** Trap every network/Auth path for the duration of `fn`; returns { result, networkCalls }. */
export async function withNetworkTrap(fn) {
  let networkCalls = 0
  const saved = {
    fetch: globalThis.fetch,
    httpRequest: http.request, httpGet: http.get,
    httpsRequest: https.request, httpsGet: https.get,
    netConnect: net.connect, netCreateConnection: net.createConnection,
  }
  const trap = () => { networkCalls += 1; throw new Error('network trapped (offline fixture)') }
  globalThis.fetch = async () => trap()
  http.request = trap; http.get = trap; https.request = trap; https.get = trap
  net.connect = trap; net.createConnection = trap
  try {
    const result = await fn()
    return { result, networkCalls }
  } finally {
    globalThis.fetch = saved.fetch
    http.request = saved.httpRequest; http.get = saved.httpGet
    https.request = saved.httpsRequest; https.get = saved.httpsGet
    net.connect = saved.netConnect; net.createConnection = saved.netCreateConnection
  }
}
