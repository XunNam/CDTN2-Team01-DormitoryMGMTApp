$ErrorActionPreference = "Stop"

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Push-Location $repoRoot
try {
    $buildIdPath = Join-Path $repoRoot "frontend\.next\BUILD_ID"
    if (-not (Test-Path $buildIdPath)) {
        Write-Host "frontend/.next/BUILD_ID not found. Building frontend first..."
        npm --prefix frontend run build
        if ($LASTEXITCODE -ne 0) {
            exit $LASTEXITCODE
        }
    }

    $env:PLAYWRIGHT_CHANNEL = "msedge"
    npm --prefix frontend run test:e2e -- --headed
    exit $LASTEXITCODE
}
finally {
    Pop-Location
}
