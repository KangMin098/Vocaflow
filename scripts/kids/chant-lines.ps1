# scripts/kids/chant-lines.ps1
# Play E bundle — bake word-chant voices with the installed Zira voice (rate -2, same as curriculum audio)
# and record each spoken word's audio position (SpeakProgress) from the very same synthesis pass.
# Input JSON:  { clips: [{ file: "C:/.../public/kids/media/chants/sun-moon.mp3", text: "..." }] }
# Output JSON: { voice, clips: [{ file, sha256, words: [{ text, at }] }] }  (at = seconds)
# Writes only the listed MP3 files (synthesized WAV → ffmpeg libmp3lame mono 48k, metadata stripped).
param([Parameter(Mandatory=$true)][string]$RequestFile, [Parameter(Mandatory=$true)][string]$OutputFile)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$request = Get-Content -LiteralPath $RequestFile -Raw -Encoding UTF8 | ConvertFrom-Json
if (-not $request.clips -or $request.clips.Count -lt 1) { throw 'Clips required.' }
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$result = [ordered]@{ voice = 'Microsoft Zira Desktop'; clips = @() }
$script:words = New-Object System.Collections.ArrayList
$handler = [EventHandler[System.Speech.Synthesis.SpeakProgressEventArgs]]{ param($s, $e) [void]$script:words.Add([ordered]@{ text = $e.Text; at = [Math]::Round($e.AudioPosition.TotalSeconds, 3) }) }
$speaker.add_SpeakProgress($handler)
try {
  $speaker.SelectVoice('Microsoft Zira Desktop')
  $speaker.Rate = -2
  foreach ($clip in $request.clips) {
    $target = [IO.Path]::GetFullPath([string]$clip.file)
    [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target)) | Out-Null
    $pending = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString() + '.wav')
    $script:words.Clear()
    try {
      $speaker.SetOutputToWaveFile($pending)
      $speaker.Speak([string]$clip.text)
      $speaker.SetOutputToNull()
      # Mono MP3, no metadata (deterministic bytes for the same input).
      & ffmpeg -nostdin -loglevel error -y -i $pending -map_metadata -1 -fflags +bitexact -flags:a +bitexact -ac 1 -ar 22050 -c:a libmp3lame -b:a 48k $target
      if ($LASTEXITCODE -ne 0) { throw ('ffmpeg failed: ' + $clip.file) }
    } finally { if (Test-Path -LiteralPath $pending) { Remove-Item -LiteralPath $pending } }
    $hash = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLower()
    $result.clips += [ordered]@{ file = [string]$clip.file; sha256 = $hash; words = @($script:words.ToArray()) }
  }
} finally { $speaker.Dispose() }
$result | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $OutputFile -Encoding UTF8
Write-Output ('Baked ' + $result.clips.Count + ' chant voices.')
