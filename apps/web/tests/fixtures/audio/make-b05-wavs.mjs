// apps/web/tests/fixtures/audio/make-b05-wavs.mjs
//
// B05 가짜 녹음 입력(--use-file-for-fake-audio-capture) 파일을 만든다.
//   silence-3s.wav : 3 초 디지털 무음 · 16-bit PCM mono 48 kHz (커밋된 고정 파일 — 다시 만들어도 바이트가 같다)
//   --speech <out.wav> "<text>" : Windows SAPI(en-US Zira)로 영어 문장 녹음 파일을 만든다(커밋하지 않는 생성물).
// 사용: node tests/fixtures/audio/make-b05-wavs.mjs [--speech <out.wav> "<text>"]

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

export function silentWav(seconds = 3, sampleRate = 48_000) {
  const data = seconds * sampleRate * 2
  const b = Buffer.alloc(44 + data)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + data, 4)
  b.write('WAVE', 8)
  b.write('fmt ', 12)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20) // PCM
  b.writeUInt16LE(1, 22) // mono
  b.writeUInt32LE(sampleRate, 24)
  b.writeUInt32LE(sampleRate * 2, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(data, 40)
  return b
}

fs.writeFileSync(path.join(here, 'silence-3s.wav'), silentWav())

const i = process.argv.indexOf('--speech')
if (i >= 0) {
  const out = path.resolve(process.argv[i + 1])
  const text = process.argv[i + 2] ?? 'Chapter three.'
  fs.mkdirSync(path.dirname(out), { recursive: true })
  // 문장 · 경로는 환경 변수로 넘긴다(따옴표 주입 없음).
  const ps = [
    'Add-Type -AssemblyName System.Speech',
    '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
    "$s.SelectVoice('Microsoft Zira Desktop')",
    '$f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(48000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)',
    '$s.SetOutputToWaveFile($env:B05_WAV_OUT, $f)',
    '$s.Speak($env:B05_WAV_TEXT)',
    '$s.Dispose()',
  ].join('; ')
  execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { env: { ...process.env, B05_WAV_OUT: out, B05_WAV_TEXT: text }, stdio: 'inherit' })
  console.log(`speech ${out} ${fs.statSync(out).size} bytes`)
}
