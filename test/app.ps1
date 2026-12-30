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

node test/press-in-app.mjs
$m = "ai.automatio.agent.sdPlugin\manifest.json"
(Get-Content $m -Raw).Replace('"Version": "24"', '"Version": "24", "Debug": "enabled"') | Set-Content $m
# What the service really answered to this task and this search on 30 December 2026.
$env:ANSWER = "OK"; $env:TITLE = "10-Day Weather Forecast for Tallinn, Harju, Estonia"
Start-Process node -ArgumentList "test/api.mjs" -NoNewWindow
npx streamdeck dev
npx streamdeck link ai.automatio.agent.sdPlugin
(New-Object -ComObject Shell.Application).MinimizeAll()
Start-Process "C:\Program Files\Elgato\StreamDeck\StreamDeck.exe"
Start-Sleep 45
# A film of the app window, five pictures a second.
New-Item -ItemType Directory -Force film | Out-Null
$film = Start-ThreadJob -ArgumentList "$PWD\film" -ScriptBlock {
    param($folder)
    Add-Type -AssemblyName System.Drawing
    $bmp = New-Object System.Drawing.Bitmap 932, 756
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    foreach ($i in 1..300) {
        $g.CopyFromScreen(494, 131, 0, 0, $bmp.Size)
        $bmp.Save(("{0}\{1:d3}.png" -f $folder, $i))
        Start-Sleep -Milliseconds 170
    }
}
Start-Sleep 2
node test/place.mjs
Start-Sleep 2; Click-At 601 294; Start-Sleep 2; Save-Screen "1-settings"
Start-Sleep 5; Save-Screen "2-pressed"
Start-Sleep 8; Save-Screen "3-answers"
# From the task field with the Tab key to the API key and to the button that tests it.
Click-At 860 730
foreach ($i in 1..4) { [System.Windows.Forms.SendKeys]::SendWait("{TAB}"); Start-Sleep -Milliseconds 300 }
[System.Windows.Forms.SendKeys]::SendWait(" "); Start-Sleep 2; Save-Screen "4-key-tested"
Click-At 690 294; Start-Sleep 3; Save-Screen "5-search-settings"
Wait-Job $film -Timeout 90 | Out-Null
$seen = Invoke-RestMethod "http://127.0.0.1:8099/seen"
$seen | ConvertTo-Json -Depth 5
if ($seen.keyTests -ne 1 -or $seen.starts -ne 1 -or $seen.searches -ne 1) { throw "The plugin did not do its two jobs and the key test in the app" }
