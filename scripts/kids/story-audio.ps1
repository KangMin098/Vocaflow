# scripts/kids/story-audio.ps1
# Canonical request is validated by story-production.mts before this installed-voice step.
param([Parameter(Mandatory=$true)][string]$RequestFile, [Parameter(Mandatory=$true)][string]$OutputDirectory)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$request = Get-Content -LiteralPath $RequestFile -Raw -Encoding UTF8 | ConvertFrom-Json
if ($request.kind -ne 'play_picture_story_request' -or $request.state -ne 'requested' -or $request.scenes.Count -ne 4) { throw 'Four-scene production request required.' }
$storyOutput = [IO.Path]::GetFullPath($OutputDirectory)
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice = 'Microsoft Zira Desktop'
try {
  $speaker.SelectVoice($voice)
  $speaker.Rate = -2
  for ($index = 0; $index -lt 4; $index++) {
    $file = Join-Path $storyOutput ('scene-' + ($index + 1) + '.wav')
    $transcript = $request.scenes[$index].audioTranscript
    if ($transcript -notmatch '^[A-Za-z. ]+$') { throw 'Reviewed English word transcript required.' }
    $pending = Join-Path $storyOutput ([Guid]::NewGuid().ToString() + '.wav')
    try {
      $speaker.SetOutputToWaveFile($pending)
      $speaker.Speak($transcript)
      $speaker.SetOutputToNull()
      if ((Get-Item -LiteralPath $pending).Length -le 1000) { throw 'Empty voice output.' }
      if (Test-Path -LiteralPath $file) {
        if ((Get-FileHash -LiteralPath $pending -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash) { throw 'Existing voice differs; use a new revision/work directory.' }
      } else { [IO.File]::Move($pending, $file) }
    } finally { if (Test-Path -LiteralPath $pending) { Remove-Item -LiteralPath $pending } }
  }
} finally { $speaker.Dispose() }
$clips = @(for ($index = 0; $index -lt 4; $index++) { @{ file = ('scene-' + ($index + 1) + '.wav'); sceneId = $request.scenes[$index].id; transcript = $request.scenes[$index].audioTranscript; sha256 = (Get-FileHash -LiteralPath (Join-Path $storyOutput ('scene-' + ($index + 1) + '.wav')) -Algorithm SHA256).Hash.ToLowerInvariant() } })
$record = @{ pipeline = 'installed_voice'; voice = $voice; request_sha256 = $request.brief_sha256; transcripts = @($request.scenes | ForEach-Object { $_.audioTranscript }); clips = $clips; pronunciation_review = 'pending' } | ConvertTo-Json -Depth 5
$recordFile = Join-Path $storyOutput 'audio-production.json'
if (Test-Path -LiteralPath $recordFile) {
  if ((Get-Content -LiteralPath $recordFile -Raw -Encoding UTF8).Trim() -ne $record.Trim()) { throw 'Existing voice production metadata differs.' }
} else { [IO.File]::WriteAllText($recordFile, $record + [Environment]::NewLine, (New-Object Text.UTF8Encoding($false))) }
Write-Output 'Generated four installed-voice clips; pronunciation/content review is pending.'
