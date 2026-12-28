# ==============================================================================
#  Apexcord Phoenix Pack — 1-Click Installer for Discord Phoenix + Sunbird
#  Installs all custom Apexcord JS plugins, official Sunbird WASM + GPU Shader
#  plugins, and the Apexcord Cyber-Obsidian theme cleanly.
# ==============================================================================

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "  ==============================================" -ForegroundColor Cyan
Write-Host "     APEXCORD PHOENIX PACK — INSTALLER" -ForegroundColor Cyan
Write-Host "  ==============================================" -ForegroundColor Cyan
Write-Host ""

$PackDir    = Split-Path -Parent $MyInvocation.MyCommand.Path
$SunbirdExe = Join-Path $env:LOCALAPPDATA "Sunbird\sunbird.exe"
$SunbirdDir = Join-Path $env:LOCALAPPDATA "DiscordPhoenix\sunbird"
$PluginsDir = Join-Path $SunbirdDir "plugins"
$ThemesDir  = Join-Path $SunbirdDir "themes"

# 1. Check Sunbird installation
if (-not (Test-Path $SunbirdExe)) {
    Write-Host "  [!] Sunbird is not installed yet." -ForegroundColor Yellow
    Write-Host "      Download & run the latest Sunbird Windows installer first:" -ForegroundColor White
    Write-Host "      https://github.com/sunbird-tools/sunbird/releases/latest" -ForegroundColor Cyan
    Write-Host "      (Pick sunbird-windows-x86_64.exe, let it launch Phoenix once, then re-run this installer.)" -ForegroundColor Gray
    Write-Host ""
    exit 1
}

# 2. Close Discord Phoenix if running so files copy cleanly
Write-Host "  [1/4] Closing Discord Phoenix (if running)..." -ForegroundColor Yellow
Get-Process -Name "Discord*" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2

# 3. Copy plugins & theme
Write-Host "  [2/4] Installing plugins (WASM + GPU Shader + Custom JS)..." -ForegroundColor Yellow
New-Item -ItemType Directory -Force -Path $PluginsDir | Out-Null
New-Item -ItemType Directory -Force -Path $ThemesDir  | Out-Null

$srcPlugins = Join-Path $PackDir "plugins"
$srcThemes  = Join-Path $PackDir "themes"

Copy-Item -Path (Join-Path $srcPlugins "*") -Destination $PluginsDir -Force
Copy-Item -Path (Join-Path $srcThemes "*")  -Destination $ThemesDir  -Force

$wasmCount = (Get-ChildItem $PluginsDir -Filter "*.wasm").Count
$jsCount   = (Get-ChildItem $PluginsDir -Filter "*.js").Count
Write-Host "        Installed $wasmCount official WASM plugins + $jsCount custom Apexcord JS plugins." -ForegroundColor Green

# 4. Configure themes.json and plugins.json (UTF-8 without BOM)
Write-Host "  [3/4] Configuring Apexcord Cyber-Obsidian theme & plugin settings..." -ForegroundColor Yellow
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$themesJsonPath = Join-Path $SunbirdDir "themes.json"
$themesJson = '{"active":"Apexcord-Cyber-Obsidian.theme.css"}'
[System.IO.File]::WriteAllText($themesJsonPath, $themesJson, $utf8NoBom)

$pluginsJsonPath = Join-Path $SunbirdDir "plugins.json"
$cfg = @{
    disabled        = @()
    enabled         = @()
    settings        = @{
        "no-ads" = @{
            nitro  = $true
            shop   = $true
            quests = $false
            gift   = $true
        }
    }
    staff           = $false
    remote_shell    = $false
    expand_composer = $true
}
if (Test-Path $pluginsJsonPath) {
    try {
        $existing = Get-Content $pluginsJsonPath -Raw | ConvertFrom-Json
        if (-not $existing.settings) { $existing | Add-Member -NotePropertyName settings -NotePropertyValue ([PSCustomObject]@{}) -Force }
        $existing.settings | Add-Member -NotePropertyName "no-ads" -NotePropertyValue ([PSCustomObject]@{ nitro = $true; shop = $true; quests = $false; gift = $true }) -Force
        [System.IO.File]::WriteAllText($pluginsJsonPath, ($existing | ConvertTo-Json -Depth 10 -Compress), $utf8NoBom)
    } catch {
        [System.IO.File]::WriteAllText($pluginsJsonPath, ($cfg | ConvertTo-Json -Depth 10 -Compress), $utf8NoBom)
    }
} else {
    [System.IO.File]::WriteAllText($pluginsJsonPath, ($cfg | ConvertTo-Json -Depth 10 -Compress), $utf8NoBom)
}

# 5. Relaunch Discord Phoenix through Sunbird
Write-Host "  [4/4] Launching Discord Phoenix via Sunbird..." -ForegroundColor Yellow
Start-Process -FilePath $SunbirdExe

Write-Host ""
Write-Host "  ==============================================" -ForegroundColor Green
Write-Host "     DONE! Apexcord Phoenix Pack is active!" -ForegroundColor Green
Write-Host "     Always launch Discord via the Sunbird icon." -ForegroundColor Gray
Write-Host "  ==============================================" -ForegroundColor Green
Write-Host ""
