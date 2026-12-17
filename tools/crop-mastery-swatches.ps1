# Usage (PowerShell): .\tools\crop-mastery-swatches.ps1 -Src "cod-pics\<MASTERY menu screenshot>.png" -OutDir camo-swatches
# The tile positions below fit a 518 x 578 crop of the MASTERY menu (16 Dec 2026); measure again for a new screenshot.
param([string]$Src, [string]$OutDir)
# Crops the 9 Mastery camo tiles (128x128) out of the in-game MASTERY menu screenshot,
# covers the lock icon in each tile's top-left corner with a mirrored patch, and saves
# <id>.png (the tile) for the tracker's MASTERY cards.
Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile($Src)
$cols = 50, 194, 338
$rows = 61, 241, 421
$ids = @(
    @('mercurial-drift', 'polyatomic-reforged', 'orion-reforged'),
    @('chiral', 'ripple-tide', 'helio'),
    @('parallax', 'damascus-reforged', 'empyros')
)
$inset = 2; $size = 128 - 2 * $inset
$lockW = 28; $lockH = 32   # the lock icon area, tile-relative, after the inset
New-Item -ItemType Directory -Force $OutDir | Out-Null
for ($r = 0; $r -lt 3; $r++) {
    for ($c = 0; $c -lt 3; $c++) {
        $t = New-Object System.Drawing.Bitmap $size, $size
        for ($y = 0; $y -lt $size; $y++) {
            for ($x = 0; $x -lt $size; $x++) {
                $sx = $x; $sy = $y
                if ($x -lt $lockW -and $y -lt $lockH) { $sx = 2 * $lockW - 1 - $x }   # mirror the strip to the right of the lock
                $t.SetPixel($x, $y, $b.GetPixel($cols[$c] + $inset + $sx, $rows[$r] + $inset + $sy))
            }
        }
        $path = Join-Path $OutDir ($ids[$r][$c] + '.png')
        $t.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
        $t.Dispose()
        Write-Output "$path"
    }
}
$b.Dispose()
