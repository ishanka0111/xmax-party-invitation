param([string]$Root = (Split-Path $PSScriptRoot -Parent), [int]$Port = 8765)
# Tiny static file server on all interfaces (LAN access, no admin / URL ACL needed).
# Also takes POST from this computer only, for the files in $saveable (people/studio.html saves looks.json, people/voice.html saves voice-lines.md).
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
  '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.glb'='model/gltf-binary'; '.json'='application/json';
  '.svg'='image/svg+xml'; '.ico'='image/x-icon'; '.webp'='image/webp'; '.ics'='text/calendar'; '.txt'='text/plain; charset=utf-8';
  '.wasm'='application/wasm'; '.m4a'='audio/mp4'; '.mp3'='audio/mpeg'; '.webmanifest'='application/manifest+json' }
$saveable = @('people/blender/looks.json', 'people/voice-lines.md')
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
    $s = $client.GetStream(); $buf = New-Object byte[] 65536; $ms = New-Object IO.MemoryStream; $hend = -1
    while ($hend -lt 0) {
      $n = $s.Read($buf, 0, $buf.Length); if ($n -le 0) { break }; $ms.Write($buf, 0, $n)
      $hend = [Text.Encoding]::ASCII.GetString($ms.ToArray()).IndexOf("`r`n`r`n")
    }
    $raw = $ms.ToArray(); $req = [Text.Encoding]::ASCII.GetString($raw, 0, [Math]::Max($hend, 0))
    $parts = ($req -split "`r`n")[0] -split ' '
    $method = $parts[0]; $path = if ($parts.Length -gt 1) { $parts[1] } else { '/' }
    $path = [Uri]::UnescapeDataString(($path -split '[?#]')[0].TrimStart('/'))
    if (-not $path -or $path.EndsWith('/')) { $path += 'index.html' }
    $f = [IO.Path]::GetFullPath((Join-Path $rootFull $path))
    if ($method -eq 'POST') {
      $local = [Net.IPAddress]::IsLoopback($client.Client.RemoteEndPoint.Address)
      $len = 0; if ($req -match '(?im)^Content-Length:\s*(\d+)') { $len = [int]$Matches[1] }
      if ($local -and $saveable -contains $path -and $len -gt 0 -and $len -lt 2MB) {
        $have = $raw.Length - ($hend + 4)
        while ($have -lt $len) { $n = $s.Read($buf, 0, $buf.Length); if ($n -le 0) { break }; $ms.Write($buf, 0, $n); $have += $n }
        $data = New-Object byte[] $len; [Array]::Copy($ms.ToArray(), $hend + 4, $data, 0, $len)
        [IO.File]::WriteAllBytes($f, $data)
        $body = [Text.Encoding]::UTF8.GetBytes('saved'); $ct = 'text/plain'; $status = '200 OK'
      } else { $body = [Text.Encoding]::UTF8.GetBytes('Not allowed'); $ct = 'text/plain'; $status = '403 Forbidden' }
    } elseif ($f.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $f -PathType Leaf)) {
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
