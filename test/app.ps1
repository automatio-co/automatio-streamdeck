# Links the plugin into the real Stream Deck app and looks at what happens.
$ErrorActionPreference = "Continue"
New-Item -ItemType Directory -Force shots | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
function Save-Screen($name) {
    $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
    $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    [System.Drawing.Graphics]::FromImage($bmp).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
    $bmp.Save("$PWD\shots\$name.png")
}
npx streamdeck dev
npx streamdeck link ai.automatio.agent.sdPlugin
Start-Process "C:\Program Files\Elgato\StreamDeck\StreamDeck.exe"
foreach ($i in 1..6) { Start-Sleep 10; Save-Screen "start-$i" }
Get-Process | Where-Object { $_.ProcessName -match "StreamDeck|node" } | Format-Table Id, ProcessName, Path
npx streamdeck list
Get-ChildItem "$env:APPDATA\Elgato\StreamDeck" -Recurse -Depth 3 | Select-Object -First 80 FullName
Get-ChildItem ai.automatio.agent.sdPlugin/logs -ErrorAction SilentlyContinue | ForEach-Object { $_.Name; Get-Content $_ }
Get-ChildItem "$env:APPDATA\Elgato\StreamDeck\logs" -ErrorAction SilentlyContinue | ForEach-Object { "== $($_.Name)"; Get-Content $_ -Tail 60 }
