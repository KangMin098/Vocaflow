# scripts/kids/curriculum/generate-audio.ps1
# Local prerecorded SAPI assets. Existing valid files are preserved; no DB writes.
param([string]$ForceClip = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$repository = Split-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) -Parent
$manifest = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'media.json') | ConvertFrom-Json
$destination = Join-Path $repository 'apps/web/public/kids/media/curriculum'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $speaker.Rate = -2
  foreach ($clip in $manifest.clips) {
    $clipDirectory = if ($clip.lang -eq 'quiz') { Join-Path $repository 'output/kids/curriculum/audio-source' } else { $destination }
    New-Item -ItemType Directory -Force -Path $clipDirectory | Out-Null
    $outputFile = Join-Path $clipDirectory ($clip.id + '.wav')
    if ($clip.id -ne $ForceClip -and (Test-Path -LiteralPath $outputFile) -and (Get-Item -LiteralPath $outputFile).Length -gt 1000) { continue }
    $speaker.SelectVoice($manifest.voices.($clip.lang))
    $speaker.SetOutputToWaveFile($outputFile)
    $speaker.Speak($clip.text)
    $speaker.SetOutputToNull()
    if ((Get-Item -LiteralPath $outputFile).Length -le 1000) { throw ('Empty audio: ' + $clip.id) }
  }
} finally { $speaker.Dispose() }
Write-Output 'Local SAPI audio generation complete.'
