# scripts/kids/audio-todo/generate-guides.ps1
# Island 3-6 Korean guide clips (kind guide in docs/vocaflow-2.0/PLAY_AUDIO_TODO_ISLAND3-6.json), recorded the same way as islands 1-2 guides:
# local SAPI voice from scripts/kids/letter-island/media.json (ko = Heami, rate -2). Existing valid files (>1000 bytes) are kept. No DB writes.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$repository = Split-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) -Parent
$todo = Get-Content -Raw -Encoding UTF8 (Join-Path $repository 'docs/vocaflow-2.0/PLAY_AUDIO_TODO_ISLAND3-6.json') | ConvertFrom-Json
$voices = Get-Content -Raw -Encoding UTF8 (Join-Path $repository 'scripts/kids/letter-island/media.json') | ConvertFrom-Json
$publicRoot = Join-Path $repository 'apps/web/public'
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$generated = 0
$existing = 0
try {
  $speaker.Rate = $voices.rate
  $speaker.SelectVoice($voices.voices.ko)
  foreach ($item in @($todo.items | Where-Object { $_.kind -eq 'guide' })) {
    if ($item.lang -ne 'ko' -or [string]::IsNullOrWhiteSpace($item.text)) { throw ('Unexpected guide row: ' + $item.order) }
    foreach ($path in $item.paths) {
      if ($path -notmatch '^/kids/media/[a-z0-9-]+/guide-[a-z0-9-]+\.wav$') { throw ('Invalid guide path: ' + $path) }
      $outputFile = Join-Path $publicRoot ($path.TrimStart('/') -replace '/', '\')
      if ((Test-Path -LiteralPath $outputFile) -and (Get-Item -LiteralPath $outputFile).Length -gt 1000) { $existing++; continue }
      New-Item -ItemType Directory -Force -Path (Split-Path $outputFile -Parent) | Out-Null
      $pendingFile = [IO.Path]::GetTempFileName()
      $speaker.SetOutputToWaveFile($pendingFile)
      $speaker.Speak($item.text)
      $speaker.SetOutputToNull()
      if ((Get-Item -LiteralPath $pendingFile).Length -le 1000) { Remove-Item -LiteralPath $pendingFile; throw ('Empty audio: ' + $path) }
      Move-Item -LiteralPath $pendingFile -Destination $outputFile -Force
      $generated++
      Write-Output ($path + ': generated')
    }
  }
} finally { $speaker.Dispose() }
Write-Output ('Island 3-6 guides: ' + $generated + ' generated, ' + $existing + ' existing.')
