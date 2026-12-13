# scripts/kids/letters/generate-letter-audio.ps1
# Prerecord Letter Island alphabet clips (local SAPI). Existing valid files are preserved; no DB writes.
# The leading capital letter of each clip is spoken with a spell-out hint so "A." is read as the
# letter name (not the article "uh"); the keyword words that follow are spoken as normal text.
param([string]$ForceClip = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$repository = Split-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) -Parent
$manifest = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'media.json') | ConvertFrom-Json
$destination = Join-Path $repository 'apps/web/public/kids/media/letters'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $speaker.Rate = $manifest.rate
  foreach ($clip in $manifest.clips) {
    $outputFile = Join-Path $destination ($clip.id + '.wav')
    if ($clip.id -ne $ForceClip -and (Test-Path -LiteralPath $outputFile) -and (Get-Item -LiteralPath $outputFile).Length -gt 1000) {
      Write-Output ($clip.id + ': existing')
      continue
    }
    if ($clip.text -notmatch '^([A-Z])\.\s*(.*)$') { throw ('Clip text must start with a capital letter: ' + $clip.id) }
    $letter = $Matches[1]
    $rest = $Matches[2]
    $speaker.SelectVoice($manifest.voices.($clip.lang))
    $prompt = New-Object System.Speech.Synthesis.PromptBuilder
    $prompt.AppendTextWithHint($letter, [System.Speech.Synthesis.SayAs]::SpellOut)
    if ($rest.Length -gt 0) {
      $prompt.AppendBreak([System.Speech.Synthesis.PromptBreak]::Medium)
      $prompt.AppendText($rest)
    }
    $speaker.SetOutputToWaveFile($outputFile)
    $speaker.Speak($prompt)
    $speaker.SetOutputToNull()
    if ((Get-Item -LiteralPath $outputFile).Length -le 1000) { throw ('Empty audio: ' + $clip.id) }
    Write-Output ($clip.id + ': generated')
  }
} finally { $speaker.Dispose() }
Write-Output 'Letter audio generation complete.'
