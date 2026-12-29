Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$bundleText = Get-Content -Raw (Join-Path $root 'data/bundle.js')
$data = ($bundleText -replace '^window.STUDY_DATA = ', '' -replace ';\s*$', '') | ConvertFrom-Json
$used = @{}
foreach ($q in $data.questions) { if ($q.origin -eq 'past') { foreach ($id in $q.src) { $used[[string]$id] = $true } } }
$remaining = @($data.sources.PSObject.Properties | ForEach-Object { $_.Value } | Where-Object { $_.image -and -not $used.ContainsKey([string]$_.id) } | Sort-Object id)
$out = Join-Path $root 'analysis/embedded-review'
New-Item -ItemType Directory -Force $out | Out-Null
for ($start = 0; $start -lt $remaining.Count; $start += 4) {
  $bitmap = New-Object System.Drawing.Bitmap 1600, 1200
  $g = [System.Drawing.Graphics]::FromImage($bitmap)
  $g.Clear([System.Drawing.Color]::White)
  $font = New-Object System.Drawing.Font 'Arial', 18
  for ($j = 0; $j -lt 4 -and ($start + $j) -lt $remaining.Count; $j++) {
    $entry = $remaining[$start + $j]
    $img = [System.Drawing.Image]::FromFile((Join-Path $root $entry.image))
    $x = ($j % 2) * 800
    $y = [math]::Floor($j / 2) * 600
    $g.DrawString([string]$entry.id, $font, [System.Drawing.Brushes]::Black, $x + 8, $y + 3)
    $scale = [math]::Min(780 / $img.Width, 565 / $img.Height)
    $g.DrawImage($img, [int]$x, [int]($y + 30), [int]($img.Width * $scale), [int]($img.Height * $scale))
    $img.Dispose()
  }
  $bitmap.Save((Join-Path $out ('sheet-' + [int]($start / 4) + '.png')), [System.Drawing.Imaging.ImageFormat]::Png)
  $font.Dispose(); $g.Dispose(); $bitmap.Dispose()
}
