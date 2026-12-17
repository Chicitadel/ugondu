$ErrorActionPreference = 'Stop'
$toolsDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
$packageArgs = @{
  packageName    = $env:ChocolateyPackageName
  unzipLocation  = $toolsDir
  url64bit       = $env:UGONDU_CHOCO_URL_X64
  checksum64     = $env:UGONDU_CHOCO_SHA256_X64
  checksumType64 = 'sha256'
}
if (-not $packageArgs.url64bit -or -not $packageArgs.checksum64) {
  throw 'UGONDU_CHOCO_URL_X64 and UGONDU_CHOCO_SHA256_X64 must be set by the release pipeline.'
}
Install-ChocolateyZipPackage @packageArgs
