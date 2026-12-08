# scripts/kids/expansion/generate-audio.ps1
# Encode reviewed transcripts with installed voices; rerunning preserves valid clips.
param([string]$ForceClip = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$repository = Split-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) -Parent
$manifest = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'media.json') | ConvertFrom-Json
$registered = @{}
$registryFile = Join-Path $PSScriptRoot 'audio-hashes.json'
if (Test-Path -LiteralPath $registryFile) {
  foreach ($record in (Get-Content -Raw -Encoding UTF8 $registryFile | ConvertFrom-Json).clips) { $registered[$record.asset] = $record.sha256 }
}
$destination = Join-Path $repository 'apps/web/public/kids/media/expansion'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $speaker.Rate = -2
  foreach ($clip in $manifest.clips) {
    if ($clip.id -notmatch '^[a-z0-9][a-z0-9-]*$') { throw 'Invalid audio asset identifier' }
    $outputFile = Join-Path $destination ($clip.id + '.wav')
    $assetPath = '/kids/media/expansion/' + $clip.id + '.wav'
    $expectedHash = $registered[$assetPath]
    if ((Test-Path -LiteralPath $outputFile) -and $expectedHash) {
      if ((Get-FileHash -LiteralPath $outputFile -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expectedHash) { throw ('Registered audio differs: ' + $clip.id + '. Restore the registered bytes; use a new path for a new revision.') }
      if ($clip.id -eq $ForceClip) { throw ('Registered audio is immutable: ' + $clip.id + '. Use a new revision asset path.') }
    }
    if ($clip.id -ne $ForceClip -and (Test-Path -LiteralPath $outputFile) -and (Get-Item -LiteralPath $outputFile).Length -gt 1000) { continue }
    $pendingFile = [IO.Path]::GetTempFileName()
    $speaker.SelectVoice($manifest.voices.($clip.lang))
    $speaker.SetOutputToWaveFile($pendingFile)
    $speaker.Speak($clip.text)
    $speaker.SetOutputToNull()
    if ((Get-Item -LiteralPath $pendingFile).Length -le 1000) { throw ('Empty audio: ' + $clip.id) }
    if ($expectedHash -and (Get-FileHash -LiteralPath $pendingFile -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expectedHash) { throw ('Regenerated audio differs: ' + $clip.id + '. Original target was preserved.') }
    Move-Item -LiteralPath $pendingFile -Destination $outputFile -Force
  }
} finally { $speaker.Dispose() }
$hashes = Get-ChildItem -LiteralPath $destination -Filter '*.wav' | ForEach-Object { @{ asset = ('/kids/media/expansion/' + $_.Name); bytes = $_.Length; sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant() } }
$registryJson = @{ process = $manifest.process; clips = @($hashes) } | ConvertTo-Json -Depth 5
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'audio-hashes.json'), $registryJson + [Environment]::NewLine, (New-Object Text.UTF8Encoding($false)))
Write-Output ('Encoded and hashed ' + @($hashes).Count + ' prerecorded clips.')
