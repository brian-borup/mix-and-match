# Draws the app icons: a vinyl record over 70s sunset stripes, with an
# ampersand on its label. Everything is drawn on a 512-unit canvas and scaled
# to each size the app needs.
# Run from anywhere on Windows:  pwsh mix-and-match/tools/make-icons.ps1
Add-Type -AssemblyName System.Drawing

$out = Join-Path $PSScriptRoot '..\icons'
function Color($hex) { [System.Drawing.ColorTranslator]::FromHtml($hex) }

function Art($g) {
  # Walnut background
  $g.FillRectangle((New-Object System.Drawing.SolidBrush (Color '#1c1410')), 0, 0, 512, 512)

  # Four stripes sweeping across behind the record
  $stripes = @('#d7263d', '#f26b1d', '#f5b700', '#2a9d8f')
  for ($i = 0; $i -lt 4; $i++) {
    $pen = New-Object System.Drawing.Pen (Color $stripes[$i]), 34
    $y = 300 + $i * 34
    $g.DrawLine($pen, -20, $y, 532, $y)
  }

  # The record, with grooves
  $g.FillEllipse((New-Object System.Drawing.SolidBrush (Color '#121212')), 76, 76, 360, 360)
  $groove = New-Object System.Drawing.Pen (Color '#2c2c2c'), 2
  foreach ($r in @(165, 150, 135, 120, 105)) {
    $g.DrawEllipse($groove, 256 - $r, 256 - $r, $r * 2, $r * 2)
  }
  # A shine across the grooves
  $shine = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(70, 255, 255, 255)), 6
  $g.DrawArc($shine, 106, 106, 300, 300, 200, 50)

  # Cream label with an orange ampersand
  $g.FillEllipse((New-Object System.Drawing.SolidBrush (Color '#fbefd9')), 176, 176, 160, 160)
  $text = New-Object System.Drawing.Drawing2D.GraphicsPath
  $format = New-Object System.Drawing.StringFormat
  $format.Alignment = 'Center'
  $format.LineAlignment = 'Center'
  $family = try { New-Object System.Drawing.FontFamily 'Cooper Black' } catch { New-Object System.Drawing.FontFamily 'Georgia' }
  $text.AddString('&', $family, [int][System.Drawing.FontStyle]::Bold, 140, (New-Object System.Drawing.RectangleF 176, 182, 160, 160), $format)
  $g.FillPath((New-Object System.Drawing.SolidBrush (Color '#f26b1d')), $text)
}

# Draws the art $scale times the icon size, centered on the background colour.
# Maskable icons get a smaller picture so circle crops keep the record whole.
function Icon($px, $name, $scale) {
  $bmp = New-Object System.Drawing.Bitmap $px, $px
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.PixelOffsetMode = 'HighQuality'
  $g.TextRenderingHint = 'AntiAlias'
  $g.Clear((Color '#1c1410'))
  $k = $px * $scale / 512
  $g.TranslateTransform($px * (1 - $scale) / 2, $px * (1 - $scale) / 2)
  $g.ScaleTransform($k, $k)
  Art $g
  $bmp.Save((Join-Path $out $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

Icon 512 'icon-512.png' 1
Icon 192 'icon-192.png' 1
Icon 180 'apple-touch-icon.png' 1
Icon 512 'icon-maskable-512.png' 0.8
