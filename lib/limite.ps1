# Windows side of `linha()` in limite.js: keeps what the CLI tells its status line, then runs the person's own status line.
$ErrorActionPreference = 'SilentlyContinue'
$utf = New-Object Text.UTF8Encoding $false
$e = (New-Object IO.StreamReader([Console]::OpenStandardInput(), $utf)).ReadToEnd()
if ($env:CRAUDE_LIMITE) {
  [IO.File]::WriteAllText("$env:CRAUDE_LIMITE.tmp", $e, $utf)
  Move-Item -Force "$env:CRAUDE_LIMITE.tmp" $env:CRAUDE_LIMITE
}
if ($env:CRAUDE_STATUS) { $OutputEncoding = $utf; $e | cmd /d /c $env:CRAUDE_STATUS }
exit 0
