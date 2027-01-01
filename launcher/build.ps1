# Builds TyraMMO-Setup.exe with the C# compiler that comes with Windows. Optional argument: where to put it.
param([string]$Out = (Join-Path $PSScriptRoot 'TyraMMO-Setup.exe'))
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
# the same options and files the launcher uses when it rebuilds itself
Push-Location $PSScriptRoot
& $csc '@build.rsp' "/out:$Out" *.cs
Pop-Location
if ($LASTEXITCODE) { throw 'The launcher did not build.' }
