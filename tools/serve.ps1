param([string]$Root = (Split-Path $PSScriptRoot -Parent), [int]$Port = 8765)
# Tiny static file server on all interfaces (LAN access, no admin / URL ACL needed).
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
  '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.glb'='model/gltf-binary'; '.json'='application/json';
  '.svg'='image/svg+xml'; '.ico'='image/x-icon'; '.webp'='image/webp'; '.ics'='text/calendar'; '.txt'='text/plain; charset=utf-8';
  '.wasm'='application/wasm'; '.mp3'='audio/mpeg'; '.webmanifest'='application/manifest+json' }
$rootFull = [IO.Path]::GetFullPath($Root)
$l = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Any, $Port)
try { $l.Start() } catch { Write-Host "Port $Port is already in use: $($_.Exception.InnerException.Message)"; exit 1 }
$ips = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254*' }).IPAddress
Write-Host "serving $rootFull"
Write-Host "  local:   http://localhost:$Port/"
foreach ($ip in $ips) { Write-Host "  network: http://${ip}:$Port/" }
while ($true) {
  $client = $l.AcceptTcpClient()
  try {
    $client.ReceiveTimeout = 5000
    $s = $client.GetStream(); $buf = New-Object byte[] 8192; $req = ''
    while ($req -notmatch "`r`n`r`n") { $n = $s.Read($buf, 0, $buf.Length); if ($n -le 0) { break }; $req += [Text.Encoding]::ASCII.GetString($buf, 0, $n) }
    $parts = ($req -split "`r`n")[0] -split ' '
    $method = $parts[0]; $path = if ($parts.Length -gt 1) { $parts[1] } else { '/' }
    $path = [Uri]::UnescapeDataString(($path -split '[?#]')[0].TrimStart('/'))
    if (-not $path -or $path.EndsWith('/')) { $path += 'index.html' }
    $f = [IO.Path]::GetFullPath((Join-Path $rootFull $path))
    if ($f.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $f -PathType Leaf)) {
      $body = [IO.File]::ReadAllBytes($f); $ct = $types[[IO.Path]::GetExtension($f).ToLower()]; if (-not $ct) { $ct = 'application/octet-stream' }
      $status = '200 OK'
    } else { $body = [Text.Encoding]::UTF8.GetBytes('Not found'); $ct = 'text/plain'; $status = '404 Not Found' }
    $head = "HTTP/1.1 $status`r`nContent-Type: $ct`r`nContent-Length: $($body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
    $hb = [Text.Encoding]::ASCII.GetBytes($head); $s.Write($hb, 0, $hb.Length)
    if ($method -ne 'HEAD') { $s.Write($body, 0, $body.Length) }
    $s.Flush()
    Write-Host "$((Get-Date).ToString('HH:mm:ss')) $($client.Client.RemoteEndPoint) $method /$path $($status.Split(' ')[0])"
  } catch { } finally { $client.Close() }
}
