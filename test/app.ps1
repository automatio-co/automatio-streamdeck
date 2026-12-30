# Links the plugin into the real Stream Deck app and looks at what happens.
$ErrorActionPreference = "Continue"
New-Item -ItemType Directory -Force shots | Out-Null
Set-DisplayResolution -Width 1920 -Height 1080 -Force -ErrorAction SilentlyContinue
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
function Save-Screen($name) {
    $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
    $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    [System.Drawing.Graphics]::FromImage($bmp).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
    $bmp.Save("$PWD\shots\$name.png")
}
$data = "$env:APPDATA\Elgato\StreamDeck"
New-Item -ItemType Directory -Force "$data\Plugins" | Out-Null
npx streamdeck dev
npx streamdeck link ai.automatio.agent.sdPlugin
Start-Process "C:\Program Files\Elgato\StreamDeck\StreamDeck.exe"
Start-Sleep 45
Save-Screen "start"
Get-Process | Where-Object { $_.ProcessName -match "StreamDeck|node" } | Format-Table Id, ProcessName, Path
npx streamdeck list
Get-ChildItem ai.automatio.agent.sdPlugin/logs -ErrorAction SilentlyContinue | ForEach-Object { $_.Name; Get-Content $_ }
Get-ChildItem "$data\ProfilesV3" -Recurse -File | ForEach-Object { "== $($_.FullName)"; if ($_.Extension -eq ".json") { Get-Content $_ -Raw } }
Select-String -Path "$data\logs\StreamDeck.json" -Pattern "automatio" | Select-Object -First 30 | ForEach-Object { $_.Line.Substring(0, [Math]::Min(500, $_.Line.Length)) }
"--- MCP"
node test/mcp-tools.mjs "C:\Program Files\Elgato\StreamDeck\streamdeck-mcp.exe"
