# Builds TyraMMO-Setup.exe with the C# compiler that comes with Windows. Optional argument: where to put it.
param([string]$Out = (Join-Path $PSScriptRoot 'TyraMMO-Setup.exe'))
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $csc /nologo /target:winexe /optimize+ "/out:$Out" /r:System.Windows.Forms.dll /r:System.Drawing.dll `
  /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:System.Web.Extensions.dll `
  (Join-Path $PSScriptRoot 'TyraLauncher.cs') (Join-Path $PSScriptRoot 'SignIn.cs')
if ($LASTEXITCODE) { throw 'The launcher did not build.' }
