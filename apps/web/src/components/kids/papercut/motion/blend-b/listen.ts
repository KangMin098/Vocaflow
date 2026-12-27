// apps/web/src/components/kids/papercut/motion/blend-b/listen.ts
import type { Lesson } from './session'

// Play the exact reviewed bytes once. A failed request cannot fall back to a different recording.
export async function listen(file: Lesson['audio']['ring'], signal: AbortSignal) {
  const response = await fetch(file.src, { signal, redirect: 'error', credentials: 'same-origin' })
  if (!response.ok || signal.aborted) return false
  const bytes = await response.arrayBuffer()
  const sum = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (v) =>
    v.toString(16).padStart(2, '0')
  ).join('')
  if (sum !== file.sha256 || signal.aborted || document.hidden) return false
  const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
  try {
    return await new Promise<boolean>((resolve) => {
      const player = new Audio(url)
      let started = false
      const fail = () => finish(false)
      function finish(ok: boolean) {
        signal.removeEventListener('abort', fail)
        player.onended =
          player.onerror =
          player.onplaying =
          player.onvolumechange =
          player.onseeking =
          player.onpause =
            null
        player.pause()
        resolve(ok)
      }
      const audible = () => !signal.aborted && !document.hidden && !player.muted && player.volume > 0
      player.onplaying = () => {
        if (audible()) started = true
        else fail()
      }
      player.onvolumechange = () => {
        if (!audible()) fail()
      }
      player.onpause = () => {
        if (!player.ended) fail()
      }
      player.onseeking = player.onerror = fail
      player.onended = () =>
        finish(
          started &&
            audible() &&
            player.ended &&
            Number.isFinite(player.duration) &&
            player.duration > 0 &&
            player.currentTime >= player.duration - 0.02 &&
            player.played.length === 1 &&
            player.played.start(0) < 0.02 &&
            player.played.end(0) >= player.duration - 0.02
        )
      signal.addEventListener('abort', fail, { once: true })
      void player.play().catch(fail)
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}
