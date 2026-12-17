<#  Locks the secret part of the quiz (round 2 questions + answers, golden notes), because the GitHub repo is public.

    tools\secret.ps1           tools/quiz-secret.json  ->  api/_secret.js (locked; this one is committed)
    tools\secret.ps1 -Copy     the key to the clipboard again (for Vercel)
    tools\secret.ps1 -Open     api/_secret.js  ->  tools/quiz-secret.json (if that file got lost)

  tools/quiz-secret.json stays on this computer (.gitignore). The key is made the first time and kept in the Windows user
  variable QUIZ_SECRET_KEY; it is never shown. The server needs the same key: Vercel > Settings > Environment Variables >
  QUIZ_SECRET_KEY, then a new deploy. AES-256-CBC + HMAC-SHA256 (opened again in api/_lib.js).
  ASCII only in this file (Windows PowerShell reads it without a BOM). #>
param([switch]$Copy, [switch]$Open)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent; $utf8 = New-Object Text.UTF8Encoding $false
$plain = Join-Path $PSScriptRoot 'quiz-secret.json'; $locked = Join-Path $root 'api\_secret.js'
$key = $env:QUIZ_SECRET_KEY; if (-not $key) { $key = [Environment]::GetEnvironmentVariable('QUIZ_SECRET_KEY', 'User') }
$new = -not $key
if ($new) {
  if ($Open) { throw 'No key on this computer: it cannot be opened here.' }
  $b = New-Object byte[] 32; $r = [Security.Cryptography.RandomNumberGenerator]::Create(); $r.GetBytes($b); $key = [Convert]::ToBase64String($b)
  [Environment]::SetEnvironmentVariable('QUIZ_SECRET_KEY', $key, 'User')
}
$sha = [Security.Cryptography.SHA256]::Create()
$encKey = $sha.ComputeHash($utf8.GetBytes($key + '|enc')); $macKey = $sha.ComputeHash($utf8.GetBytes($key + '|mac'))
$aes = [Security.Cryptography.Aes]::Create(); $aes.KeySize = 256; $aes.Key = $encKey
$mac = New-Object Security.Cryptography.HMACSHA256 (,$macKey)

if ($Open) {
  $all = [Convert]::FromBase64String([regex]::Match([IO.File]::ReadAllText($locked), "'([A-Za-z0-9+/=]+)'").Groups[1].Value)
  $iv = [byte[]]$all[0..15]; $tag = [byte[]]$all[16..47]; $ct = [byte[]]$all[48..($all.Length - 1)]
  if ([Convert]::ToBase64String($mac.ComputeHash([byte[]]($iv + $ct))) -ne [Convert]::ToBase64String($tag)) { throw 'Wrong key, or the file was changed.' }
  $aes.IV = $iv; [IO.File]::WriteAllBytes($plain, $aes.CreateDecryptor().TransformFinalBlock($ct, 0, $ct.Length)); Write-Host 'Opened: tools\quiz-secret.json' -ForegroundColor Green
} elseif (-not $Copy) {
  $text = [IO.File]::ReadAllText($plain, $utf8); $null = $text | ConvertFrom-Json   # stops here if it is not good JSON
  $data = $utf8.GetBytes($text); $aes.GenerateIV(); $ct = $aes.CreateEncryptor().TransformFinalBlock($data, 0, $data.Length)
  $all = [byte[]]($aes.IV + $mac.ComputeHash([byte[]]($aes.IV + $ct)) + $ct)
  [IO.File]::WriteAllText($locked, "// Made by tools/secret.ps1 from tools/quiz-secret.json (not in the repo). Do not edit.`nmodule.exports = '" + [Convert]::ToBase64String($all) + "';`n", $utf8)
  Write-Host 'Locked: api\_secret.js' -ForegroundColor Green
}
if ($new -or $Copy) {
  Set-Clipboard $key
  Write-Host 'The key is in the clipboard. Paste it in Vercel: Settings > Environment Variables, name QUIZ_SECRET_KEY.' -ForegroundColor Yellow
}
