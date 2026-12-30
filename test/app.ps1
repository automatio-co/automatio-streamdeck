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
Start-Process node -ArgumentList "test/api.mjs" -NoNewWindow
npx streamdeck dev
npx streamdeck link ai.automatio.agent.sdPlugin
Start-Process "C:\Program Files\Elgato\StreamDeck\StreamDeck.exe"
Start-Sleep 45
node test/place.mjs
Start-Sleep 3
Save-Screen "1-placed"
Click-At 601 294; Start-Sleep 4; Save-Screen "2-settings"
Click-At 610 204; Start-Sleep 1; Save-Screen "3-device-menu"
[System.Windows.Forms.SendKeys]::SendWait("{ESC}"); Start-Sleep 1
Click-At 959 203; Start-Sleep 3; Save-Screen "4-preferences"
Get-ChildItem ai.automatio.agent.sdPlugin/logs -ErrorAction SilentlyContinue | ForEach-Object { $_.Name; Get-Content $_ }
