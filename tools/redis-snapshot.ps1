# A copy of the quiz data from Upstash Redis, read-only, into tools/redis-snapshot.json (gitignored: people's scores, never commit it).
# Used to write each person's own lines by hand. Needs two Windows user variables (set them yourself, never paste them in a chat):
#   UPSTASH_REDIS_REST_URL  = https://<your-db>.upstash.io
#   UPSTASH_RO_TOKEN        = the read-only REST token
# Reads only the quiz keys: lb, names, last, owner, flags, flashn, flashwin:*, goldwin:*, ans:<player>.
# Never the PINs (acct) or the cheat proof (flaglog:*). Prints only counts.
$ErrorActionPreference = 'Stop'
$url = [Environment]::GetEnvironmentVariable('UPSTASH_REDIS_REST_URL', 'User')
$tok = [Environment]::GetEnvironmentVariable('UPSTASH_RO_TOKEN', 'User')
if(-not $url -or -not $tok){ Write-Host 'Set UPSTASH_REDIS_REST_URL and UPSTASH_RO_TOKEN (Windows user variables) first.'; exit 1 }
$url = $url.TrimEnd('/')
function Invoke-Redis($cmds){
  $body = ConvertTo-Json -InputObject @($cmds | ForEach-Object { ,@($_) }) -Depth 5 -Compress
  $r = Invoke-RestMethod -Method Post -Uri "$url/pipeline" -Headers @{ Authorization = "Bearer $tok" } -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body))
  $out = New-Object System.Collections.ArrayList
  foreach($x in $r){ if($x.error){ throw "Redis: $($x.error)" }; [void]$out.Add($x.result) }   # keep each result whole (a pipe would unroll the lists)
  return ,$out.ToArray()
}
function ConvertTo-Map($flat){ $o = [ordered]@{}; for($i = 0; $i -lt $flat.Count; $i += 2){ $o[[string]$flat[$i]] = $flat[$i + 1] }; return $o }

$base = Invoke-Redis @(@('ZREVRANGE','lb','0','-1','WITHSCORES'), @('HGETALL','names'), @('HGETALL','last'), @('HGETALL','owner'), @('HGETALL','flags'), @('HGETALL','flashn'))
$lb = ConvertTo-Map $base[0]
$ids = @($lb.Keys)
$lists = Invoke-Redis (@('f1','f2','f3','f4','f5' | ForEach-Object { ,@('LRANGE', "flashwin:$_", '0', '-1') }) + @('g1','g2','g3' | ForEach-Object { ,@('LRANGE', "goldwin:$_", '0', '-1') }))
$ans = [ordered]@{}
for($i = 0; $i -lt $ids.Count; $i += 50){
  $part = $ids[$i..([Math]::Min($i + 49, $ids.Count - 1))]
  $res = Invoke-Redis @($part | ForEach-Object { ,@('HGETALL', "ans:$_") })
  for($k = 0; $k -lt $part.Count; $k++){ $ans[$part[$k]] = ConvertTo-Map $res[$k] }
}
$out = [ordered]@{
  at = (Get-Date).ToString('o'); lb = $lb; names = ConvertTo-Map $base[1]; last = ConvertTo-Map $base[2]; owner = ConvertTo-Map $base[3]
  flags = ConvertTo-Map $base[4]; flashn = ConvertTo-Map $base[5]
  flashwin = [ordered]@{ f1 = $lists[0]; f2 = $lists[1]; f3 = $lists[2]; f4 = $lists[3]; f5 = $lists[4] }
  goldwin = [ordered]@{ g1 = $lists[5]; g2 = $lists[6]; g3 = $lists[7] }
  ans = $ans
}
$file = Join-Path $PSScriptRoot 'redis-snapshot.json'
[IO.File]::WriteAllText($file, (ConvertTo-Json $out -Depth 6), (New-Object Text.UTF8Encoding $false))
Write-Host "Saved $($ids.Count) players, $(($ans.Values | ForEach-Object { $_.Count } | Measure-Object -Sum).Sum) answers -> tools/redis-snapshot.json"
