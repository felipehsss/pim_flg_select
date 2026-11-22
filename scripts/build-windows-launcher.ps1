$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'
$source = Join-Path $PSScriptRoot 'windows-launcher.cs'
$executable = Join-Path $projectRoot 'FLG Select.exe'

if (-not (Test-Path -LiteralPath $compiler -PathType Leaf)) {
    throw 'O compilador do .NET Framework 4.x nao foi encontrado.'
}

& $compiler /nologo /target:exe /optimize+ /codepage:65001 "/out:$executable" $source
if ($LASTEXITCODE -ne 0) {
    throw "Falha na compilacao do executavel. Codigo $LASTEXITCODE."
}

Write-Output "Executavel gerado em $executable"
