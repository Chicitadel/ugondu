$ErrorActionPreference = 'Stop'
$toolsDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
$exePath = Join-Path $toolsDir 'ugondu.exe'
if (Test-Path $exePath) {
  Remove-Item -Force $exePath
}
