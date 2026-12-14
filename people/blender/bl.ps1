param([string]$CodeFile)
$code = [IO.File]::ReadAllText($CodeFile)
$msg = @{ type = 'execute_code'; params = @{ code = $code } } | ConvertTo-Json -Compress -Depth 5
$c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 9876)
$s = $c.GetStream(); $s.ReadTimeout = 600000
$b = [Text.Encoding]::UTF8.GetBytes($msg); $s.Write($b, 0, $b.Length); $s.Flush()
$ms = New-Object IO.MemoryStream; $buf = New-Object byte[] 65536
while ($true) {
  $n = $s.Read($buf, 0, $buf.Length); if ($n -le 0) { break }
  $ms.Write($buf, 0, $n)
  $txt = [Text.Encoding]::UTF8.GetString($ms.ToArray())
  try { $null = $txt | ConvertFrom-Json; break } catch {}
}
$c.Close()
$r = [Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
if ($r.status -eq 'success') { $r.result.result } else { 'ERROR: ' + ($r | ConvertTo-Json -Depth 5) }
