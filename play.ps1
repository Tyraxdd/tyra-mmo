# Serves the game's files to your own browser and opens it. Started by Play.bat; close the window to stop.
# It listens on this computer only (localhost): nobody else can reach it.
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$address = 'http://localhost:8766/'
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css'; '.json' = 'application/json'
  '.gltf' = 'model/gltf+json'; '.glb' = 'model/gltf-binary'; '.bin' = 'application/octet-stream'; '.fbx' = 'application/octet-stream'
  '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.svg' = 'image/svg+xml'; '.ogg' = 'audio/ogg'; '.mp3' = 'audio/mpeg'; '.wav' = 'audio/wav' }

$listener = New-Object Net.HttpListener
$listener.Prefixes.Add($address)
try { $listener.Start() } catch {
  Write-Host 'The game is already running, or another program is using port 8766. Opening the browser.'
  Start-Process ($address + '?online')
  Start-Sleep 5
  exit
}
Write-Host "Tyra MMO is running at $address"
Write-Host 'Leave this window open while you play.'
Start-Process ($address + '?online')

while ($listener.IsListening) {
  $context = $listener.GetContext()
  try {
    $wanted = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart('/')
    if (-not $wanted) { $wanted = 'index.html' }
    $file = [IO.Path]::GetFullPath((Join-Path $root $wanted))
    $type = $types[[IO.Path]::GetExtension($file).ToLower()]
    $response = $context.Response
    if ($type -and $file.StartsWith($root + '\') -and [IO.File]::Exists($file)) {
      $bytes = [IO.File]::ReadAllBytes($file)
      $response.ContentType = $type
      $response.Headers.Add('Cache-Control', 'no-cache')
      $response.ContentLength64 = $bytes.Length
      $response.OutputStream.Write($bytes, 0, $bytes.Length)
    } else { $response.StatusCode = 404 }
    $response.Close()
  } catch { try { $context.Response.Abort() } catch {} }
}
