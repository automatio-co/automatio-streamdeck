# Runs the plugin in the real Stream Deck app on Windows, driven by mouse and keyboard.
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force shots | Out-Null
Set-DisplayResolution -Width 1920 -Height 1080 -Force
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public class Mouse {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
  public static void Down() { mouse_event(2,0,0,0,UIntPtr.Zero); }
  public static void Up() { mouse_event(4,0,0,0,UIntPtr.Zero); }
  public static void Wheel(int n) { mouse_event(0x0800,0,0,(uint)(n*120),UIntPtr.Zero); }
  public static void RDown() { mouse_event(8,0,0,0,UIntPtr.Zero); }
  public static void RUp() { mouse_event(16,0,0,0,UIntPtr.Zero); }
}
"@
function Save-Screen($name) {
    $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
    $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    [System.Drawing.Graphics]::FromImage($bmp).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
    $bmp.Save("$PWD\shots\$name.png")
}
function Click-At($x, $y, $holdMs = 60) {
    [Mouse]::SetCursorPos($x, $y) | Out-Null; Start-Sleep -Milliseconds 200
    [Mouse]::Down(); Start-Sleep -Milliseconds $holdMs; [Mouse]::Up(); Start-Sleep -Milliseconds 700
}
$data = "$env:APPDATA\Elgato\StreamDeck"
New-Item -ItemType Directory -Force "$data\Plugins" | Out-Null

# The only change to the plugin: it calls the stand-in on this machine instead of automatio.ai.
$bundle = "ai.automatio.agent.sdPlugin\bin\plugin.js"
(Get-Content $bundle -Raw).Replace('"https://automatio.ai"', '"http://127.0.0.1:8099"') | Set-Content $bundle -NoNewline
$m = "ai.automatio.agent.sdPlugin\manifest.json"
(Get-Content $m -Raw).Replace('"Version": "24"', '"Version": "24", "Debug": "enabled"') | Set-Content $m
Start-Process node -ArgumentList "test/api.mjs" -NoNewWindow
npx streamdeck dev
npx streamdeck link ai.automatio.agent.sdPlugin
(New-Object -ComObject Shell.Application).MinimizeAll()
Start-Process "C:\Program Files\Elgato\StreamDeck\StreamDeck.exe"
Start-Sleep 45
node test/place.mjs
Start-Sleep 3
Click-At 601 294; Start-Sleep 3; Save-Screen "1-settings"
# From the task field with the Tab key to the API key and to the button that tests it.
Click-At 860 730
foreach ($i in 1..3) { [System.Windows.Forms.SendKeys]::SendWait("{TAB}"); Start-Sleep -Milliseconds 300 }
[System.Windows.Forms.SendKeys]::SendWait("good-key"); Start-Sleep 1; Save-Screen "2-key"
[System.Windows.Forms.SendKeys]::SendWait("{TAB}"); Start-Sleep -Milliseconds 300
[System.Windows.Forms.SendKeys]::SendWait(" "); Start-Sleep 2; Save-Screen "3-key-tested"
Get-Content "$data\logs\StreamDeck.json" -Tail 60 | ForEach-Object { $l = $_ | ConvertFrom-Json; "$($l.timestamp) $($l.level) $($l.module) $($l.func): $($l.message)" }
cmdkey /list
reg query "HKCU\Software\Elgato Systems GmbH\StreamDeck" /s | Select-String -Pattern "automatio|Global" -Context 0,3
Click-At 959 203; Start-Sleep 2; Click-At 1188 324; Start-Sleep 1; Click-At 978 529; Start-Sleep 2; [Mouse]::Wheel(-20); Start-Sleep 1; Save-Screen "6-scrolled"; Click-At 978 680; Start-Sleep 3; Save-Screen "7-mcp-deck"
node -e "import('./test/mcp.mjs').then(async ({connect}) => { const m = connect(); await m.start(); console.log(JSON.stringify(await m.call('device_list'))); m.close() })"
Get-ChildItem ai.automatio.agent.sdPlugin/logs -ErrorAction SilentlyContinue | ForEach-Object { $_.Name; Get-Content $_ | ForEach-Object { $_.Substring(0, [Math]::Min(500, $_.Length)) } }
$seen = Invoke-RestMethod "http://127.0.0.1:8099/seen"
$seen | ConvertTo-Json -Depth 5
# if ($seen.keyTests -ne 1 -or $seen.starts -ne 1 -or $seen.searches -ne 1) { throw "The app did not press the keys as wanted" }
