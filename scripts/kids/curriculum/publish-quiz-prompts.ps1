# scripts/kids/curriculum/publish-quiz-prompts.ps1
# Opaque prompt filenames keep the authored answer out of the child payload.
$ErrorActionPreference = 'Stop'
$repository = Split-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) -Parent
$destination = Join-Path $repository 'apps/web/public/kids/media/curriculum'
$prompts = Get-Content (Join-Path $PSScriptRoot 'quiz-prompts.json') -Encoding UTF8 -Raw | ConvertFrom-Json
foreach ($unit in $prompts.PSObject.Properties) {
  for ($index = 0; $index -lt $unit.Value.Count; $index++) {
    Copy-Item -LiteralPath (Join-Path $repository ('output/kids/curriculum/audio-source/quiz-'+$unit.Value[$index]+'.wav')) -Destination (Join-Path $destination ('quiz-'+$unit.Name+'-check-'+($index+1)+'.wav'))
  }
}
Write-Output 'Published 20 opaque quiz prompts.'
