# scripts/kids/book-audio.ps1
# Original picture-book page voice: reads the original page text with the installed voice (Zira). Called by book-adapter.mts build.
# Input JSON: { slug, clips: [{ file: "page-01.wav", transcript: "..." }] }. An existing file passes only if bytes match (never overwritten).
param([Parameter(Mandatory=$true)][string]$RequestFile, [Parameter(Mandatory=$true)][string]$OutputDirectory)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$request = Get-Content -LiteralPath $RequestFile -Raw -Encoding UTF8 | ConvertFrom-Json
if (-not $request.clips -or $request.clips.Count -lt 1) { throw 'Clips required.' }
$out = [IO.Path]::GetFullPath($OutputDirectory)
New-Item -ItemType Directory -Force -Path $out | Out-Null
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $speaker.SelectVoice('Microsoft Zira Desktop')
  $speaker.Rate = -2
  foreach ($clip in $request.clips) {
    if ($clip.file -notmatch '^page-\d{2}\.wav$') { throw 'Invalid clip file name.' }
    $text = [string]$clip.transcript
    if ($text.Length -lt 1 -or $text.Length -gt 600 -or $text -notmatch '^[A-Za-z0-9 .,!?"''\-:;()\u2018\u2019\u201C\u201D\u2014\u2026]+$') { throw ('Unsupported transcript: ' + $clip.file) }
    $file = Join-Path $out $clip.file
    $pending = Join-Path $out ([Guid]::NewGuid().ToString() + '.wav')
    try {
      $speaker.SetOutputToWaveFile($pending)
      $speaker.Speak($text)
      $speaker.SetOutputToNull()
      if ((Get-Item -LiteralPath $pending).Length -le 1000) { throw 'Empty voice output.' }
      if (Test-Path -LiteralPath $file) {
        if ((Get-FileHash -LiteralPath $pending -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash) { throw ('Existing voice differs: ' + $clip.file) }
      } else { [IO.File]::Move($pending, $file) }
    } finally { if (Test-Path -LiteralPath $pending) { Remove-Item -LiteralPath $pending } }
  }
} finally { $speaker.Dispose() }
Write-Output ('Generated ' + $request.clips.Count + ' page clips with Microsoft Zira Desktop; pronunciation review pending.')
