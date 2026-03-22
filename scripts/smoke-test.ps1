param(
    [string]$BackendBaseUrl = "http://127.0.0.1:8000",
    [string]$FrontendBaseUrl = "http://127.0.0.1:5173"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$apiBase = "$BackendBaseUrl/api/v1"
$results = New-Object System.Collections.Generic.List[object]

function Add-Result {
    param(
        [string]$Test,
        [bool]$Passed,
        [string]$Detail
    )

    $results.Add([pscustomobject]@{
        Test = $Test
        Status = $(if ($Passed) { "PASS" } else { "FAIL" })
        Detail = $Detail
    }) | Out-Null
}

try {
    $health = Invoke-RestMethod -Uri "$BackendBaseUrl/health" -Method GET
    Add-Result -Test "Backend health" -Passed ($health.status -eq "ok") -Detail ("status=" + $health.status)
}
catch {
    Add-Result -Test "Backend health" -Passed $false -Detail $_.Exception.Message
}

try {
    $front = Invoke-WebRequest -Uri $FrontendBaseUrl -UseBasicParsing
    Add-Result -Test "Frontend reachable" -Passed ($front.StatusCode -eq 200) -Detail ("status=" + $front.StatusCode)
}
catch {
    $fallbackUrl = $null
    if ($FrontendBaseUrl -match "127\\.0\\.0\\.1:5173") {
        $fallbackUrl = "http://[::1]:5173"
    }

    if ($null -ne $fallbackUrl) {
        try {
            $frontFallback = Invoke-WebRequest -Uri $fallbackUrl -UseBasicParsing
            Add-Result -Test "Frontend reachable" -Passed ($frontFallback.StatusCode -eq 200) -Detail ("status=" + $frontFallback.StatusCode + " via " + $fallbackUrl)
        }
        catch {
            Add-Result -Test "Frontend reachable" -Passed $false -Detail $_.Exception.Message
        }
    }
    else {
        Add-Result -Test "Frontend reachable" -Passed $false -Detail $_.Exception.Message
    }
}

$list = $null
try {
    $list = Invoke-RestMethod -Uri "$apiBase/properties?page=1&limit=8" -Method GET
    $valid = ($null -ne $list.items) -and ($null -ne $list.total) -and ($null -ne $list.total_pages)
    $count = if ($null -ne $list.items) { $list.items.Count } else { 0 }
    Add-Result -Test "Properties list contract" -Passed $valid -Detail ("items=$count,total=$($list.total),pages=$($list.total_pages)")
}
catch {
    Add-Result -Test "Properties list contract" -Passed $false -Detail $_.Exception.Message
}

if ($null -ne $list -and $null -ne $list.items -and $list.items.Count -gt 0) {
    $sample = $list.items[0]

    try {
        $cityParam = [Uri]::EscapeDataString([string]$sample.city)
        $cityResp = Invoke-RestMethod -Uri "$apiBase/properties?city=$cityParam&limit=20" -Method GET
        $ok = $true
        foreach ($item in $cityResp.items) {
            if ([string]$item.city -notmatch [regex]::Escape([string]$sample.city)) {
                $ok = $false
                break
            }
        }
        Add-Result -Test "City filter behavior" -Passed $ok -Detail ("city=$($sample.city),returned=$($cityResp.items.Count)")
    }
    catch {
        Add-Result -Test "City filter behavior" -Passed $false -Detail $_.Exception.Message
    }

    try {
        $maxPrice = [math]::Round([double]$sample.price)
        $priceResp = Invoke-RestMethod -Uri "$apiBase/properties?max_price=$maxPrice&limit=20" -Method GET
        $ok = $true
        foreach ($item in $priceResp.items) {
            if ([double]$item.price -gt [double]$maxPrice) {
                $ok = $false
                break
            }
        }
        Add-Result -Test "Max price filter behavior" -Passed $ok -Detail ("max=$maxPrice,returned=$($priceResp.items.Count)")
    }
    catch {
        Add-Result -Test "Max price filter behavior" -Passed $false -Detail $_.Exception.Message
    }

    try {
        $sortResp = Invoke-RestMethod -Uri "$apiBase/properties?sort_by=price_low_high&limit=20" -Method GET
        $ok = $true
        for ($i = 1; $i -lt $sortResp.items.Count; $i++) {
            if ([double]$sortResp.items[$i].price -lt [double]$sortResp.items[$i - 1].price) {
                $ok = $false
                break
            }
        }
        Add-Result -Test "Sort low to high" -Passed $ok -Detail ("checked=$($sortResp.items.Count)")
    }
    catch {
        Add-Result -Test "Sort low to high" -Passed $false -Detail $_.Exception.Message
    }
}
else {
    Add-Result -Test "City filter behavior" -Passed $true -Detail "SKIPPED(no properties)"
    Add-Result -Test "Max price filter behavior" -Passed $true -Detail "SKIPPED(no properties)"
    Add-Result -Test "Sort low to high" -Passed $true -Detail "SKIPPED(no properties)"
}

try {
    $null = Invoke-WebRequest -Uri "$apiBase/properties/user/recently-viewed" -UseBasicParsing -Method GET
    Add-Result -Test "Auth guard" -Passed $false -Detail "Expected auth failure but endpoint succeeded"
}
catch {
    $code = $null
    try { $code = [int]$_.Exception.Response.StatusCode } catch {}
    $ok = ($code -eq 401) -or ($code -eq 403)
    Add-Result -Test "Auth guard" -Passed $ok -Detail ("status=$code")
}

$results | Format-Table -AutoSize
$failed = ($results | Where-Object { $_.Status -eq "FAIL" } | Measure-Object).Count
$passed = ($results | Where-Object { $_.Status -eq "PASS" } | Measure-Object).Count
Write-Host "Summary: PASS=$passed FAIL=$failed TOTAL=$($results.Count)"

if ($failed -gt 0) {
    exit 1
}
