param([string]$Root = (Split-Path -Parent $MyInvocation.MyCommand.Path), [int]$Limit = 0)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$null = [Windows.Globalization.Language,Windows.Globalization,ContentType=WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]
function Await-Operation($operation, $resultType) {
    $task = $asTask.MakeGenericMethod($resultType).Invoke($null, @($operation))
    $task.Wait()
    $task.Result
}
$english = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('en-US'))
$arabic = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('ar-SA'))
$dest = Join-Path $Root 'extracted-text'
$images = Import-Csv (Join-Path $Root 'inventory.csv') | Where-Object kind -eq 'exam image'
if ($Limit -gt 0) { $images = $images | Select-Object -First $Limit }
foreach ($image in $images) {
    try {
        $name = [IO.Path]::GetFileName($image.source)
        $id = ([int]$image.id).ToString('000')
        $bytes = [IO.File]::ReadAllBytes((Join-Path (Join-Path $Root '.work') "$id-$name"))
        $memory = [IO.MemoryStream]::new($bytes)
        $stream = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($memory)
        $decoder = Await-Operation ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
        $bitmap = Await-Operation ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
        $en = Await-Operation ($english.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
        $ar = Await-Operation ($arabic.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
        $lines = ($en.Lines | ForEach-Object Text) -join "`n"
        $arabicLines = ($ar.Lines | ForEach-Object Text) -join "`n"
        [IO.File]::WriteAllText((Join-Path $dest "$id.txt"), "EN OCR`n$lines`n`nAR OCR`n$arabicLines", [Text.Encoding]::UTF8)
        $bitmap.Dispose()
        $stream.Dispose()
        $memory.Dispose()
        "OK $id"
    } catch {
        "FAILED $($image.id): $($_.Exception.ToString())"
    }
}
