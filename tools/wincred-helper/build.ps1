# Compile le helper Win32 (Gestionnaire d'identification Windows + UI Automation du Riot Client)
# embarqué dans Hextech : src-tauri\resources\wincred-helper-v7.exe
# Utilise le compilateur C# fourni avec Windows (.NET Framework 4).
$net = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$out = Join-Path $PSScriptRoot '..\..\src-tauri\resources\wincred-helper-v7.exe'
& "$net\csc.exe" /nologo /optimize+ /target:exe "/out:$out" /r:System.Web.Extensions.dll `
  "/r:$net\WPF\UIAutomationClient.dll" "/r:$net\WPF\UIAutomationTypes.dll" "/r:$net\WPF\WindowsBase.dll" `
  (Join-Path $PSScriptRoot 'wincred-helper.cs')
