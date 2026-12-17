<#  Makes the characters' voices (Gemini text to speech) from people/voice-lines.md.

    tools\voices.ps1 -Only boss,suraj,navoda     a few people first, to listen
    tools\voices.ps1                             everybody's own lines
    tools\voices.ps1 -Shared                     + the shared lines (dancing, bye, the mic...) in each one's voice
    tools\voices.ps1 -List                       only shows what would be made (no key needed)
    tools\voices.ps1 -Model gemini-3.8-flash-tts     only this model (free tier: ~10 lines a day for each model; normally all four in turn)

  Writes assets/voice/<name>/<line>.m4a and assets/voice/index.json (the 3D map plays from it). Lines already made are
  skipped unless their text, style or voice changed, so it can be stopped and started again at any time.
  The API key: $env:GEMINI_API_KEY, or typed in when asked. It is never saved and never goes to the website.
  ASCII only in this file (Windows PowerShell reads it without a BOM). #>
param([string[]]$Only, [switch]$Shared, [switch]$List, [string[]]$Model, [int]$PauseSeconds = 20)
$ErrorActionPreference = 'Stop'
$allModels = @('gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts')   # best first
$Model = @(if ($Model) { $Model | ForEach-Object { $_ -split "," } } else { $allModels })
foreach ($m in $Model) { if ($allModels -notcontains $m) { throw "Unknown model $m. Known: $($allModels -join ", ")" } }
$root = Split-Path $PSScriptRoot -Parent; $utf8 = New-Object Text.UTF8Encoding $false
$outDir = Join-Path $root 'assets\voice'; $indexFile = Join-Path $outDir 'index.json'
$Only = @($Only | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim().ToLower() } | Where-Object { $_ })

# name = voice | who is talking (goes into the style). Change a voice here and run again.
$cast = @{
  boss='Charon|m|50'; thilina='Schedar|m|40'; thusitha='Algenib|m|30'; chamod='Fenrir|m|20'; varuna='Sadachbia|m|20'
  sanjula='Puck|m|20'; prasan='Orus|m|20'; suraj='Zubenelgenubi|m|20'; dineth='Iapetus|m|20'; anurudda='Achird|m|20'
  gihan='Umbriel|m|20'; duka='Rasalgethi|m|30'; gayan='Algieba|m|30'; deshika='Enceladus|m|20'; kalana='Orus|m|30'
  shamendra='Sadaltager|m|20'; eranga='Alnilam|m|30'; lakshan='Puck|m|20'; lawan='Achird|m|20'; janith='Fenrir|m|20'
  janak='Umbriel|m|30'; ishanka='Iapetus|m|20'; manjula='Algenib|m|30'; thisanga='Zubenelgenubi|m|20'
  thiwanka='Enceladus|m|20'; prabash='Algieba|m|20'; nomina='Sadachbia|m|20'
  avantha='Orus|m|20'; chamith='Puck|m|20'; gayanc='Alnilam|m|20'; haritha='Fenrir|m|20'; harshana='Achird|m|20'; pulasthi='Umbriel|m|20'
  sampath='Rasalgethi|m|20'; thilanka='Algieba|m|20'; thisara='Iapetus|m|20'; chamodh='Sadaltager|m|20'
  binuri='Zephyr|f|20'; harshani='Kore|f|20'; hashini='Despina|f|20'; maleesha='Callirrhoe|f|20'; sasvi='Autonoe|f|20'; wasana='Erinome|f|20'
  navoda='Leda|f|20'; imandi='Aoede|f|20'; bonani='Laomedeia|f|20'; sanduni='Vindemiatrix|f|20'
  shanada='Enceladus|m|20'; chanaka='Sadachbia|m|20'; aunty='Gacrux|f|50'
  painting='Schedar|m|60'   # the river painting in the resting area: a monk
  meetm='Fenrir|m|20'; meetf='Kore|f|20'   # "your double" in the 3D map (the man's / the woman's voice), section 1c of voice-lines.md
}

# the lines: one row per line, columns by the table's heading
$rows = @(); $head = @()
foreach ($l in [IO.File]::ReadAllLines((Join-Path $root 'people\voice-lines.md'), $utf8)) {
  $c = @($l.Trim().Trim('|').Split('|') | ForEach-Object { ($_ -replace '\s+', ' ').Trim() })
  if ($l -match '^\| ID \|') { $head = $c }
  elseif ($l -match '^\| ([a-z]+)-\d+ \|') {
    $key = $Matches[1]; $row = @{}; for ($i = 0; $i -lt $head.Count; $i++) { $row[$head[$i]] = $c[$i] }
    $rows += [pscustomobject]@{ Key=$key; Id=$row['ID']; Screen=$row['Screen']; Voice=$row['Voice']; Style=$row['Style']; Person=($head -contains 'Character') }
  }
}
$jobs = @()
foreach ($who in ($cast.Keys | Sort-Object)) {
  if ($Only.Count -and $Only -notcontains $who) { continue }
  $singer = @('dineth', 'eranga') -contains $who
  foreach ($r in $rows) {
    if (-not $r.Voice -or -not $r.Screen) { continue }
    $mine = $r.Person -and $r.Key -eq $who
    $common = $Shared -and -not $r.Person -and ($singer -or @('mic', 'sing') -notcontains $r.Key)
    if (-not $mine -and -not $common) { continue }
    $voice, $sex, $age = $cast[$who] -split '\|'
    $style = "Colloquial Sri Lankan Sinhala, natural and funny, a $(if ($sex -eq 'f') { 'woman' } else { 'man' }) in the ${age}s at an office party. $($r.Style)".Trim()
    if ($who -eq 'painting') { $style = $r.Style }   # no party mood here
    $hashes = $allModels | ForEach-Object { $s = [Security.Cryptography.SHA1]::Create().ComputeHash($utf8.GetBytes("$_|$voice|$style|$($r.Voice)")); -join ($s[0..4] | ForEach-Object { $_.ToString('x2') }) }   # made with any of the models = up to date
    $jobs += [pscustomobject]@{ Who=$who; Id=$r.Id; Screen=$r.Screen; Text=$r.Voice; Voice=$voice; Style=$style; Hash=$hashes[0]; Hashes=$hashes }
  }
}
foreach ($o in $Only) { if (-not $cast.ContainsKey($o)) { Write-Host "No voice for '$o' (not in the map, or nobody can talk to them)" -ForegroundColor Yellow } }

# index.json: { name: { "text on the screen": { f: file, h: hash } } }
$index = @{}
if (Test-Path $indexFile) {
  $old = [IO.File]::ReadAllText($indexFile, $utf8) | ConvertFrom-Json
  foreach ($p in $old.PSObject.Properties) { $index[$p.Name] = @{}; foreach ($q in $p.Value.PSObject.Properties) { $index[$p.Name][$q.Name] = @{ f=$q.Value.f; h=$q.Value.h } } }
}
function Save-Index { [IO.File]::WriteAllText($indexFile, ($index | ConvertTo-Json -Depth 5 -Compress), $utf8) }
$todo = @($jobs | Where-Object { $e = if ($index[$_.Who]) { $index[$_.Who][$_.Screen] }; -not ($e -and $_.Hashes -contains $e.h -and (Test-Path (Join-Path $outDir $e.f))) })
Write-Host "$($jobs.Count) lines, $($todo.Count) to make"
if ($List) { $todo | Format-Table Who, Id, Voice, Style -AutoSize | Out-String -Width 220 | Write-Host; return }
if (-not $todo.Count) { return }

# WAV -> M4A (AAC) with the encoder built into Windows, so the files are about 1/6 of the size
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType=WindowsRuntime]
$null = [Windows.Storage.StorageFolder, Windows.Storage, ContentType=WindowsRuntime]
$null = [Windows.Media.Transcoding.MediaTranscoder, Windows.Media, ContentType=WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media, ContentType=WindowsRuntime]
$ext = [WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$asOp = $ext | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$asProgress = $ext | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' } | Select-Object -First 1
function Wait-Op($op, $type) { $t = $asOp.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
function Convert-Wav([string]$wav, [string]$m4a) {
  $in = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($wav)) ([Windows.Storage.StorageFile])
  $dir = Wait-Op ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync((Split-Path $m4a))) ([Windows.Storage.StorageFolder])
  $out = Wait-Op ($dir.CreateFileAsync((Split-Path $m4a -Leaf), [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
  $prof = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateM4a([Windows.Media.MediaProperties.AudioEncodingQuality]::Medium)
  $prof.Audio = [Windows.Media.MediaProperties.AudioEncodingProperties]::CreateAac(44100, 1, 96000)
  $tc = New-Object Windows.Media.Transcoding.MediaTranscoder
  $prep = Wait-Op ($tc.PrepareFileTranscodeAsync($in, $out, $prof)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $prep.CanTranscode) { throw "Windows cannot convert the audio: $($prep.FailureReason)" }
  $asProgress.MakeGenericMethod([double]).Invoke($null, @($prep.TranscodeAsync())).Wait()
}

$key = $env:GEMINI_API_KEY
if (-not $key) { $sec = Read-Host 'Gemini API key' -AsSecureString; $key = [Net.NetworkCredential]::new('', $sec).Password }
if (-not $key) { throw 'No API key' }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# The free tier has a small daily limit for each model, so when one is used up the next one goes on.
$script:models = [Collections.ArrayList]@($Model)
# one line -> WAV bytes; waits and tries again when Google says "too many requests" or is busy
function Get-Speech($job) {
  for ($try = 1; ; $try++) {
    $m = $script:models[0]
    try {
      if ($m -match '^gemini-3\.8') {
        $url = 'https://generativelanguage.googleapis.com/v1beta/interactions'
        $body = @{ model=$m
          input=@(@{ type='user_input'; content=@(@{ type='text'; text=$job.Text; annotations=@(@{ type='speech_metadata'; style=$job.Style }) }) })
          response_format=@{ type='audio' }; generation_config=@{ speech_config=@(@{ voice=$job.Voice }) } }
      } else {   # the older models: the style goes in front of the text, tags are [laugh]
        $url = "https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent"
        $body = @{ contents=@(@{ parts=@(@{ text="Read this aloud. Style: $($job.Style)`n`n$($job.Text -replace '<([a-z ]+)>', '[$1]')" }) })
          generationConfig=@{ responseModalities=@('AUDIO'); speechConfig=@{ voiceConfig=@{ prebuiltVoiceConfig=@{ voiceName=$job.Voice } } } } }
      }
      $r = Invoke-RestMethod -Method Post -Uri $url -TimeoutSec 120 -Headers @{ 'x-goog-api-key'=$key } -ContentType 'application/json' `
        -Body $utf8.GetBytes(($body | ConvertTo-Json -Depth 10 -Compress))
      $data = if ($m -match '^gemini-3\.8') { @($r.steps | Where-Object { $_.type -eq 'model_output' } | ForEach-Object { $_.content } | Where-Object { $_.type -eq 'audio' } | ForEach-Object { $_.data })[-1] }
        else { @($r.candidates[0].content.parts | Where-Object { $_.inlineData } | ForEach-Object { $_.inlineData.data })[0] }
      if (-not $data) { throw 'No audio in the answer' }
      $job.Hash = $job.Hashes[[array]::IndexOf($allModels, $m)]
      return ,(Add-WavHeader ([Convert]::FromBase64String($data)))
    } catch {
      $code = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 0 }
      $why = $_.ErrorDetails.Message
      if (-not $why -and $_.Exception.Response) { try { $sr = New-Object IO.StreamReader $_.Exception.Response.GetResponseStream(); $sr.BaseStream.Position = 0; $why = $sr.ReadToEnd() } catch { } }
      if ($why -match 'API_KEY_INVALID' -or $code -eq 401) { throw 'Google says this API key is not valid.' }
      $usedUp = $why -match 'per ?day'
      if (-not $usedUp -and ($code -eq 429 -or $code -ge 500 -or $code -eq 0) -and $try -lt 4) { Write-Host "  busy ($code), waiting $(30*$try) s..."; Start-Sleep -Seconds (30*$try); continue }
      $note = if ($usedUp) { "today's free limit is used up" } else { "$($_.Exception.Message) $why" }
      if ($script:models.Count -lt 2) { throw "${m}: $note" }
      $script:models.RemoveAt(0); $try = 0
      Write-Host "  ${m}: $note. Going on with $($script:models[0])" -ForegroundColor Yellow
    }
  }
}
# the older models send bare sound (24 kHz, mono, 16 bit): put a WAV header in front
function Add-WavHeader([byte[]]$b) {
  if ($b.Length -gt 4 -and [Text.Encoding]::ASCII.GetString($b, 0, 4) -eq 'RIFF') { return ,$b }
  $ms = New-Object IO.MemoryStream; $w = New-Object IO.BinaryWriter $ms; $a = [Text.Encoding]::ASCII
  $w.Write($a.GetBytes('RIFF')); $w.Write([int](36 + $b.Length)); $w.Write($a.GetBytes('WAVEfmt ')); $w.Write([int]16); $w.Write([int16]1); $w.Write([int16]1)
  $w.Write([int]24000); $w.Write([int]48000); $w.Write([int16]2); $w.Write([int16]16); $w.Write($a.GetBytes('data')); $w.Write([int]$b.Length); $w.Write($b); $w.Flush()
  return ,$ms.ToArray()
}

New-Item -ItemType Directory -Force $outDir | Out-Null
$tmp = Join-Path ([IO.Path]::GetTempPath()) "voice-$PID.wav"; $n = 0
try {
  foreach ($j in $todo) {
    $n++; Write-Host "[$n/$($todo.Count)] $($j.Who) / $($j.Id) ($($j.Voice))"
    [IO.File]::WriteAllBytes($tmp, (Get-Speech $j))
    New-Item -ItemType Directory -Force (Join-Path $outDir $j.Who) | Out-Null
    Convert-Wav $tmp (Join-Path $outDir "$($j.Who)\$($j.Id).m4a")
    if (-not $index[$j.Who]) { $index[$j.Who] = @{} }
    $index[$j.Who][$j.Screen] = @{ f="$($j.Who)/$($j.Id).m4a"; h=$j.Hash }; Save-Index
    if ($n -lt $todo.Count) { Start-Sleep -Seconds $PauseSeconds }
  }
  Write-Host 'Done. Listen: open the map and talk to them.' -ForegroundColor Green
} catch {
  Write-Host "Stopped at $($j.Who) / $($j.Id): $($_.Exception.Message)" -ForegroundColor Red
  Write-Host 'What is already made is kept: run the same command again to go on.'; exit 1
} finally { if (Test-Path $tmp) { Remove-Item $tmp } }
