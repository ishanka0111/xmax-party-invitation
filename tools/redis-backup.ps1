# A full copy of the Upstash Redis database (every key, with its type and time to live) into
# Documents\sihina-villa-backup\redis-backup.json, read-only. NOT in the project: tools/serve.ps1 shows the project to the whole office network.
# Made before the database is deleted. The file holds the PIN hashes and the cheat proof too: never commit or share it.
# Same two Windows user variables as redis-snapshot.ps1. Prints only counts. Ends with a check of the file against the database.
# "v" of each key: string = the text; list = its items; hash = field, value, field, value...; zset = member, score...; set = members.
# To put it back into a new database: SET / RPUSH / HSET / ZADD (score first) / SADD per key, then PEXPIRE when pttl > 0.
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$url = [Environment]::GetEnvironmentVariable('UPSTASH_REDIS_REST_URL', 'User')
$tok = [Environment]::GetEnvironmentVariable('UPSTASH_RO_TOKEN', 'User')
if(-not $url -or -not $tok){ Write-Host 'Set UPSTASH_REDIS_REST_URL and UPSTASH_RO_TOKEN (Windows user variables) first.'; exit 1 }
$url = $url.TrimEnd('/')
function Invoke-Redis([object[]]$cmds){   # raw bytes decoded as UTF-8 by hand: Windows PowerShell would read Sinhala text wrong
  $rows = foreach($c in $cmds){ '[' + (($c | ForEach-Object { ConvertTo-Json -InputObject ([string]$_) -Compress }) -join ',') + ']' }
  $wc = New-Object Net.WebClient; $wc.Headers['Authorization'] = "Bearer $tok"; $wc.Headers['Content-Type'] = 'application/json'
  $r = ConvertFrom-Json ([Text.Encoding]::UTF8.GetString($wc.UploadData("$url/pipeline", 'POST', [Text.Encoding]::UTF8.GetBytes('[' + ($rows -join ',') + ']'))))
  $out = New-Object System.Collections.ArrayList
  foreach($x in $r){ if($x.error){ throw "Redis: $($x.error)" }; [void]$out.Add($x.result) }
  return ,$out.ToArray()
}
$keys = New-Object System.Collections.Generic.HashSet[string]; $cur = '0'
do { $s = (Invoke-Redis @(,@('SCAN', $cur, 'COUNT', '500')))[0]; $cur = [string]$s[0]; foreach($k in $s[1]){ [void]$keys.Add([string]$k) } } while($cur -ne '0')
$keys = @($keys | Sort-Object)
$READ = @{ string = @('GET'); list = @('LRANGE','0','-1'); hash = @('HGETALL'); zset = @('ZRANGE','0','-1','WITHSCORES'); set = @('SMEMBERS') }
$SIZE = @{ string = 'STRLEN'; list = 'LLEN'; hash = 'HLEN'; zset = 'ZCARD'; set = 'SCARD' }
$all = New-Object System.Collections.ArrayList; $bad = 0; $gone = 0
for($i = 0; $i -lt $keys.Count; $i += 40){
  $part = @($keys[$i..([Math]::Min($i + 39, $keys.Count - 1))])
  $meta = Invoke-Redis @($part | ForEach-Object { ,@('TYPE', $_); ,@('PTTL', $_) })
  $live = @(); $cmds = @()
  for($k = 0; $k -lt $part.Count; $k++){
    $t = [string]$meta[2*$k]; if($t -eq 'none'){ $gone++; continue }   # ran out in the meantime (try:<name>)
    if(-not $READ.ContainsKey($t)){ throw "Unknown type $t" }
    $live += ,@($part[$k], $t, [long]$meta[2*$k + 1]); $r = $READ[$t]
    $cmds += ,@(@($r[0], $part[$k]) + @($r | Select-Object -Skip 1)); $cmds += ,@($SIZE[$t], $part[$k])
  }
  if(-not $live.Count){ continue }
  $val = Invoke-Redis $cmds
  for($k = 0; $k -lt $live.Count; $k++){
    $t = $live[$k][1]; $v = $val[2*$k]; $n = [int]$val[2*$k + 1]
    if($t -eq 'string'){ $have = [Text.Encoding]::UTF8.GetByteCount([string]$v) } else { $v = [object[]]@($v); $have = $v.Count; if($t -in 'hash','zset'){ $have = $have / 2 } }
    if($have -ne $n){ $bad++ }
    [void]$all.Add([ordered]@{ k = $live[$k][0]; t = $t; pttl = $live[$k][2]; n = $n; v = $v })
  }
}
$size = [int](Invoke-Redis @(,@('DBSIZE')))[0]
$dir = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'sihina-villa-backup'; [void](New-Item -ItemType Directory -Force $dir)
$file = Join-Path $dir 'redis-backup.json'
[IO.File]::WriteAllText($file, (ConvertTo-Json ([ordered]@{ at = (Get-Date).ToString('o'); dbsize = $size; keys = $all.ToArray() }) -Depth 6), (New-Object Text.UTF8Encoding $false))
$back = [IO.File]::ReadAllText($file) | ConvertFrom-Json
$all | Group-Object { $_.t } | ForEach-Object { Write-Host ("  {0}: {1} keys" -f $_.Name, $_.Count) }
Write-Host "Database: $size keys. File: $(@($back.keys).Count) keys. Wrong sizes: $bad. Ran out meanwhile: $gone."
if($bad -or @($back.keys).Count -ne $size){ Write-Host 'NOT COMPLETE: run it again, do not delete the database.'; exit 1 }
Write-Host "OK: complete -> $file"
