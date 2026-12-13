# scripts/kids/letter-island/generate-letter-island-audio.ps1
# Prerecord every Letter Island (island 2) clip listed in media.json (exported from letterIslandAudioManifest()).
# Local SAPI only; existing valid files (>1000 bytes) are preserved; no DB writes; only .wav files are written.
# Voices: word/book = training voice (en), quiz = quiz voice (differs from training, like island one check-*.wav), guide = ko.
param([string]$ForceClip = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$repository = Split-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) -Parent
$manifest = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'media.json') | ConvertFrom-Json
$publicRoot = Join-Path $repository 'apps/web/public'
$mediaPrefix = '/kids/media/letter-island/'
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$generated = 0
$existing = 0
try {
  $speaker.Rate = $manifest.rate
  foreach ($clip in $manifest.clips) {
    if (-not $clip.path.StartsWith($mediaPrefix) -or -not $clip.path.EndsWith('.wav')) { throw ('Clip path outside letter-island wav media: ' + $clip.path) }
    if ($clip.path -notmatch '^/kids/media/letter-island/[a-z0-9][a-z0-9/-]*\.wav$') { throw ('Invalid audio asset path: ' + $clip.path) }
    if ([string]::IsNullOrWhiteSpace($clip.text)) { throw ('Empty transcript: ' + $clip.id) }
    $outputFile = Join-Path $publicRoot ($clip.path.TrimStart('/') -replace '/', '\')
    if ($clip.id -ne $ForceClip -and (Test-Path -LiteralPath $outputFile) -and (Get-Item -LiteralPath $outputFile).Length -gt 1000) {
      $existing++
      continue
    }
    New-Item -ItemType Directory -Force -Path (Split-Path $outputFile -Parent) | Out-Null
    $voiceKey = if ($clip.role -eq 'quiz') { 'quiz' } else { $clip.lang }
    $speaker.SelectVoice($manifest.voices.$voiceKey)
    $pendingFile = [IO.Path]::GetTempFileName()
    $speaker.SetOutputToWaveFile($pendingFile)
    $speaker.Speak($clip.text)
    $speaker.SetOutputToNull()
    if ((Get-Item -LiteralPath $pendingFile).Length -le 1000) { Remove-Item -LiteralPath $pendingFile; throw ('Empty audio: ' + $clip.id) }
    Move-Item -LiteralPath $pendingFile -Destination $outputFile -Force
    $generated++
    Write-Output ($clip.id + ': generated')
  }
} finally { $speaker.Dispose() }
Write-Output ('Letter Island audio complete: ' + $generated + ' generated, ' + $existing + ' existing, ' + @($manifest.clips).Count + ' total.')
