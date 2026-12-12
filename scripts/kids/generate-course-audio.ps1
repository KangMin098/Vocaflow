# scripts/kids/generate-course-audio.ps1
# Prerecord local voice assets. Existing files are preserved; no DB writes.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$repository = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$manifest = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'sun-moon/media.json') | ConvertFrom-Json
$destination = Join-Path $repository 'apps/web/public/kids/media/sun-moon'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $speaker.Rate = -2
  foreach ($clip in $manifest.clips) {
    $outputFile = Join-Path $destination ($clip.id + '.wav')
    if ((Test-Path -LiteralPath $outputFile) -and (Get-Item -LiteralPath $outputFile).Length -gt 1000) {
      Write-Output ($clip.id + ': existing')
      continue
    }
    $speaker.SelectVoice($manifest.voices.($clip.lang))
    $speaker.SetOutputToWaveFile($outputFile)
    $speaker.Speak($clip.text)
    $speaker.SetOutputToNull()
    if ((Get-Item -LiteralPath $outputFile).Length -le 1000) { throw ('Empty audio: ' + $clip.id) }
    Write-Output ($clip.id + ': generated')
  }
} finally { $speaker.Dispose() }
