# SLOT LAB release gates (stdlib / existing module only — no installs).
# Run from repo root: powershell -File scripts/release-gates.ps1

$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..\backend")

Write-Host "== gate: go test ./internal/... -short =="
go test ./internal/... -short -count=1
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "== gate: go test simulation resume =="
go test ./internal/app/simulation -run TestFileJobStoreResumesFromCheckpoint -count=1
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "== gate: go test http hardening =="
go test ./internal/adapt/http -run "TestHealth|TestGateToken" -count=1
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if ($env:DATABASE_URL) {
  Write-Host "== gate: postgres integration =="
  go test ./internal/adapt/postgres -count=1
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} else {
  Write-Host "== gate: postgres integration SKIPPED (set DATABASE_URL) =="
}

Write-Host "== gate: go build ./cmd/slotlab =="
go build -o slotlab.exe ./cmd/slotlab
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (Get-Command npm -ErrorAction SilentlyContinue) {
  Write-Host "== gate: frontend build =="
  Push-Location (Join-Path $PSScriptRoot "..\frontend")
  npm run build
  $code = $LASTEXITCODE
  Pop-Location
  if ($code -ne 0) { exit $code }
} else {
  Write-Host "== gate: frontend build SKIPPED (npm missing) =="
}

Write-Host "release gates: PASS"
