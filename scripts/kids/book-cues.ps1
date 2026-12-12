# scripts/kids/book-cues.ps1
# Read-along cues for original picture-book page voices (Play D bundle).
# Re-speaks each page transcript with the same installed voice and settings as book-audio.ps1,
# records the audio position of every spoken word (SpeakProgress), and accepts the cues only if the
# re-spoken WAV is byte-identical to the published page WAV. No file under public/ is written or changed.
# Input JSON: { clips: [{ file: "C:/.../page-01.wav", transcript: "..." }] }
# Output JSON: { voice, pages: [{ file, sha256, words: [{ text, at }] }] }  (at = seconds)
param([Parameter(Mandatory=$true)][string]$RequestFile, [Parameter(Mandatory=$true)][string]$OutputFile)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$request = Get-Content -LiteralPath $RequestFile -Raw -Encoding UTF8 | ConvertFrom-Json
if (-not $request.clips -or $request.clips.Count -lt 1) { throw 'Clips required.' }
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$result = [ordered]@{ voice = 'Microsoft Zira Desktop'; pages = @() }
$script:words = New-Object System.Collections.ArrayList
$handler = [EventHandler[System.Speech.Synthesis.SpeakProgressEventArgs]]{ param($s, $e) [void]$script:words.Add([ordered]@{ text = $e.Text; at = [Math]::Round($e.AudioPosition.TotalSeconds, 3) }) }
$speaker.add_SpeakProgress($handler)
try {
  $speaker.SelectVoice('Microsoft Zira Desktop')
  $speaker.Rate = -2
  foreach ($clip in $request.clips) {
    $published = [IO.Path]::GetFullPath([string]$clip.file)
    if (-not (Test-Path -LiteralPath $published)) { throw ('Missing page voice: ' + $clip.file) }
    $text = [string]$clip.transcript
    $pending = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString() + '.wav')
    try {
      $script:words.Clear()
      $speaker.SetOutputToWaveFile($pending)
      $speaker.Speak($text)
      $speaker.SetOutputToNull()
      $hash = (Get-FileHash -LiteralPath $pending -Algorithm SHA256).Hash.ToLower()
      $expected = (Get-FileHash -LiteralPath $published -Algorithm SHA256).Hash.ToLower()
      if ($hash -ne $expected) { throw ('Re-spoken voice differs from published file, cues rejected: ' + $clip.file) }
      $result.pages += [ordered]@{ file = [string]$clip.file; sha256 = $hash; words = @($script:words.ToArray()) }
    } finally { if (Test-Path -LiteralPath $pending) { Remove-Item -LiteralPath $pending } }
  }
} finally { $speaker.Dispose() }
$result | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $OutputFile -Encoding UTF8
Write-Output ('Cues for ' + $result.pages.Count + ' pages; every re-spoken voice matched the published bytes.')
