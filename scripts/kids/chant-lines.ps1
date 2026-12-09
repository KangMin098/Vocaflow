# scripts/kids/chant-lines.ps1
# Play E bundle — bake word-chant voices with the installed Zira voice (rate -2, same as curriculum audio)
# and record each spoken word's audio position (SpeakProgress) from the very same synthesis pass.
# Input JSON:  { clips: [{ file: "C:/.../public/kids/media/chants/sun-moon.wav", text: "..." }] }
# Output JSON: { voice, clips: [{ file, sha256, words: [{ text, at }] }] }  (at = seconds)
# Writes only the listed WAV files. Existing files are overwritten with the same deterministic bytes.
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
    $script:words.Clear()
    $speaker.SetOutputToWaveFile($target)
    $speaker.Speak([string]$clip.text)
    $speaker.SetOutputToNull()
    $hash = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLower()
    $result.clips += [ordered]@{ file = [string]$clip.file; sha256 = $hash; words = @($script:words.ToArray()) }
  }
} finally { $speaker.Dispose() }
$result | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $OutputFile -Encoding UTF8
Write-Output ('Baked ' + $result.clips.Count + ' chant voices.')
