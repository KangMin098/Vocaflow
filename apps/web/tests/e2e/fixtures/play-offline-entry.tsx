// apps/web/tests/e2e/fixtures/play-offline-entry.tsx
// Real UI/storage/worker, synthetic authenticated API boundary in the loopback test server.
import { createRoot } from 'react-dom/client'
import { PlayOfflineClient, PlayOfflinePreparationPanel } from '../../../src/components/kids/PlayOffline'
const childId = '11111111-1111-4111-8111-111111111111'
const played: string[] = [], errors: string[] = []
const media: HTMLMediaElement[] = []
const Constructor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
if (Constructor) {
  const probe = new Constructor(), prototype = Object.getPrototypeOf(probe.createBufferSource()) as AudioBufferSourceNode
  const nativeStart = prototype.start
  prototype.start = function (...args) { nativeStart.apply(this, args); if (this.context.state === 'running' && this.buffer && this.buffer.getChannelData(0).some(sample => Math.abs(sample) > 0.001)) played.push('decoded-offline-audio') }
  void probe.close()
}
const native = HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play = function () { media.push(this); const src = this.src; const result = native.call(this); void result.then(() => played.push(src), error => errors.push(String(error))); return result }
Object.assign(window, { offlineFixture: { played, errors, get media() { return media.map(item => ({ src: item.src, state: item.networkState, ready: item.readyState, paused: item.paused, error: item.error?.message })) } } })
createRoot(document.getElementById('root')!).render(location.pathname.endsWith('/offline') ? <PlayOfflineClient /> : <div className="kids-root"><PlayOfflinePreparationPanel childId={childId} /></div>)
