# Installe le statut Discord de Hextech (a lancer une seule fois) :
#   1. demande l'Application ID Discord
#   2. connecte ton compte Cloudflare et deploie le serveur d'images (gratuit)
#   3. ecrit %APPDATA%\Hextech\discord.json (Hextech le lit tout seul, sans redemarrer)
$ErrorActionPreference = 'Stop'
# Windows PowerShell 5.1 n'active pas TLS 1.2 par defaut (exige par Cloudflare)
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Set-Location $PSScriptRoot

Write-Host ''
Write-Host '=== Statut Discord de Hextech ===' -ForegroundColor Yellow
Write-Host 'Etape 1 : cree une application sur https://discord.com/developers/applications'
Write-Host '          (nomme-la "Hextech"), puis copie son Application ID.'
$clientId = (Read-Host 'Application ID Discord').Trim()
if ($clientId -notmatch '^\d{15,22}$') { throw 'Application ID invalide : ce doit etre une suite de chiffres.' }

if (-not (Test-Path node_modules)) { npm install --no-audit --no-fund }

Write-Host ''
Write-Host 'Etape 2 : connexion a Cloudflare. Ton navigateur va s''ouvrir : verifie que le code affiche ici est le meme, puis accepte.' -ForegroundColor Yellow
npx wrangler whoami 2>&1 | Out-Null
if ($LASTEXITCODE) {
  npx wrangler login --device
  if ($LASTEXITCODE) { throw 'Connexion Cloudflare echouee.' }
} else { Write-Host 'Deja connecte a Cloudflare.' }

Write-Host ''
Write-Host 'Etape 3 : deploiement du serveur d''images.' -ForegroundColor Yellow
Write-Host '(Si on te demande de choisir un sous-domaine workers.dev, accepte et choisis un nom.)'
npx wrangler deploy
if ($LASTEXITCODE) { throw 'Deploiement echoue.' }
$out = npx wrangler deploy 2>&1 | Out-String
$m = [regex]::Match($out, 'https://[\w.-]+\.workers\.dev')
if (-not $m.Success) { Write-Host $out; throw 'Adresse du serveur introuvable dans la sortie de wrangler.' }
$url = $m.Value

$token = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$token | npx wrangler secret put TOKEN
if ($LASTEXITCODE) { throw 'Enregistrement du jeton echoue.' }

# Verification : le serveur accepte une image avec le jeton.
# Une adresse workers.dev toute neuve peut mettre quelques minutes a etre active : on patiente jusqu'a 10 min.
Write-Host 'Verification du serveur (peut prendre quelques minutes la premiere fois)...'
$ok = $false
for ($i = 0; $i -lt 60 -and -not $ok; $i++) {
  Start-Sleep -Seconds 10
  try {
    Invoke-WebRequest -UseBasicParsing -Method Put -Uri "$url/setup-test.jpg" -Headers @{ Authorization = "Bearer $token" } -Body ([byte[]](0xFF, 0xD8)) | Out-Null
    $ok = $true
  } catch { Write-Host '.' -NoNewline }
}
Write-Host ''
if (-not $ok) { throw "Le serveur $url ne repond toujours pas. Relance ce script dans quelques minutes." }

$dir = Join-Path $env:APPDATA 'Hextech'
New-Item -ItemType Directory -Force $dir | Out-Null
$json = @{ clientId = $clientId; imageHost = $url; imageToken = $token } | ConvertTo-Json
[IO.File]::WriteAllText((Join-Path $dir 'discord.json'), $json, (New-Object Text.UTF8Encoding $false))

Write-Host ''
Write-Host "Termine ! Serveur : $url" -ForegroundColor Green
Write-Host 'Hextech affichera ton statut Discord dans les 10 secondes (League doit etre ouvert).'
Write-Host 'Astuce : Discord > Parametres > Jeux enregistres, desactive League of Legends pour garder uniquement le statut Hextech.'
