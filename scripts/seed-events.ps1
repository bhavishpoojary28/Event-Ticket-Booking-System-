$ErrorActionPreference = 'Stop'
Write-Host 'Paste ONLY the one-line MONGODB_URI value starting with mongodb+srv://. Do not paste event titles or example output.'
$uri = Read-Host 'Atlas URI (hidden)' -AsSecureString
try {
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($uri)
    try {
        $OutputEncoding = [Text.UTF8Encoding]::new($false)
        [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) | node (Join-Path $PSScriptRoot 'seed-events.cjs')
        if ($LASTEXITCODE -ne 0) { return }
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    }
} finally {
    $uri.Dispose()
}
