# Rebuild everyone the people studio marked (people/studio.html -> looks.json), one person per Blender run.
# Needs Blender open with the crew scene and the MCP add-on (port 9876).   powershell -File people\blender\looks.ps1 [Name ...]
param([string[]]$Names)
$here = $PSScriptRoot; $src = [IO.File]::ReadAllText((Join-Path $here 'looks.py'))
$tmp = Join-Path $env:TEMP 'looks_run.py'
if (-not $Names) {
  [IO.File]::WriteAllText($tmp, $src); $list = & (Join-Path $here 'bl.ps1') $tmp | Select-String '^to rebuild:' | Select-Object -Last 1
  if (-not $list) { Write-Host 'Could not read the list (is Blender open with the MCP add-on?)'; exit 1 }
  $Names = ($list.Line -replace '^to rebuild:\s*', '') -split '\s+' | Where-Object { $_ -and $_ -ne 'nobody' }
}
foreach ($n in $Names) {
  [IO.File]::WriteAllText($tmp, ($src -replace "(?m)^NAME = ''.*$", "NAME = '$n'"))
  $out = & (Join-Path $here 'bl.ps1') $tmp | Where-Object { $_ -and $_ -notmatch 'INFO|^Info:' }
  Write-Host ($out | Select-Object -Last 1)
}
