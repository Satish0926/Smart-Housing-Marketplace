param(
    [string]$BaseUrl = "http://127.0.0.1:5173",
    [int]$DebugPort = 9222
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$script:Results = New-Object System.Collections.Generic.List[object]
$script:CdpId = 0
$script:Socket = $null
$script:BrowserProc = $null

function Add-Result {
    param(
        [string]$Test,
        [string]$Status,
        [string]$Detail
    )

    $script:Results.Add([pscustomobject]@{
        Test = $Test
        Status = $Status
        Detail = $Detail
    }) | Out-Null
}

function To-JsString {
    param([string]$Value)
    return ($Value | ConvertTo-Json -Compress)
}

function Get-BrowserPath {
    $candidates = @(
        "C:\Program Files\Google\Chrome\Application\chrome.exe",
        "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
    )

    foreach ($candidate in $candidates) {
        if (Test-Path $candidate) {
            return $candidate
        }
    }

    throw "No supported browser found for UI smoke automation."
}

function Receive-CdpMessage {
    param([System.Net.WebSockets.ClientWebSocket]$Client)

    $buffer = New-Object byte[] 65536
    $segment = [System.ArraySegment[byte]]::new($buffer)
    $collector = New-Object System.Collections.Generic.List[byte]

    while ($true) {
        $result = $Client.ReceiveAsync($segment, [System.Threading.CancellationToken]::None).GetAwaiter().GetResult()
        if ($result.MessageType -eq [System.Net.WebSockets.WebSocketMessageType]::Close) {
            throw "CDP websocket closed unexpectedly."
        }

        for ($i = 0; $i -lt $result.Count; $i++) {
            $collector.Add($buffer[$i])
        }

        if ($result.EndOfMessage) {
            break
        }
    }

    return [System.Text.Encoding]::UTF8.GetString($collector.ToArray())
}

function Invoke-Cdp {
    param(
        [string]$Method,
        [hashtable]$Params = @{}
    )

    $script:CdpId += 1
    $messageId = $script:CdpId
    $payload = @{
        id = $messageId
        method = $Method
        params = $Params
    } | ConvertTo-Json -Compress -Depth 20

    $bytes = [System.Text.Encoding]::UTF8.GetBytes($payload)
    $segment = [System.ArraySegment[byte]]::new($bytes)
    $script:Socket.SendAsync($segment, [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [System.Threading.CancellationToken]::None).GetAwaiter().GetResult()

    while ($true) {
        $raw = Receive-CdpMessage -Client $script:Socket
        $message = $raw | ConvertFrom-Json
        $messageIdProp = $message.PSObject.Properties["id"]
        if ($null -ne $messageIdProp -and [int]$messageIdProp.Value -eq $messageId) {
            $errorProp = $message.PSObject.Properties["error"]
            if ($null -ne $errorProp -and $null -ne $errorProp.Value) {
                throw "$Method failed: $($errorProp.Value.message)"
            }
            return $message
        }
    }
}

function Invoke-Js {
    param([string]$Body)

    $response = Invoke-Cdp -Method "Runtime.evaluate" -Params @{
        expression = "(async () => { $Body })()"
        awaitPromise = $true
        returnByValue = $true
    }

    $responseResultProp = $response.PSObject.Properties["result"]
    if ($null -eq $responseResultProp -or $null -eq $responseResultProp.Value) {
        throw "JavaScript evaluation returned no result payload."
    }

    $responseResult = $responseResultProp.Value
    $exceptionProp = $responseResult.PSObject.Properties["exceptionDetails"]
    if ($null -ne $exceptionProp -and $null -ne $exceptionProp.Value) {
        $runtimeResultProp = $responseResult.PSObject.Properties["result"]
        $description = $runtimeResultProp.Value.description
        if (-not $description) {
            $description = "JavaScript evaluation failed."
        }
        throw $description
    }

    $resultProp = $responseResult.PSObject.Properties["result"]
    if ($null -eq $resultProp -or $null -eq $resultProp.Value) {
        return $null
    }

    $valueProp = $resultProp.Value.PSObject.Properties["value"]
    if ($null -eq $valueProp) {
        return $null
    }

    return $valueProp.Value
}

function Wait-Until {
    param(
        [string]$ConditionJs,
        [int]$TimeoutSeconds = 20,
        [int]$SleepMs = 250
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $ok = Invoke-Js -Body "return Boolean($ConditionJs);"
            if ($ok) {
                return $true
            }
        }
        catch {
            Start-Sleep -Milliseconds $SleepMs
        }

        Start-Sleep -Milliseconds $SleepMs
    }

    throw "Timed out waiting for condition: $ConditionJs"
}

function Navigate-AndWait {
    param(
        [string]$Url,
        [int]$TimeoutSeconds = 20
    )

    $urlJson = To-JsString $Url
    $null = Invoke-Js -Body "window.location.href = $urlJson; return true;"
    Start-Sleep -Milliseconds 2500
}

function Get-Path {
    return (Invoke-Js -Body "return location.pathname + location.search;")
}

function Get-BodyText {
    return (Invoke-Js -Body "return (document.body?.textContent || '').replace(/\s+/g, ' ').trim();")
}

function Set-InputValue {
    param(
        [string]$Selector,
        [string]$Value
    )

    $selectorJson = To-JsString $Selector
    $valueJson = To-JsString $Value
    $changed = Invoke-Js -Body @"
const el = document.querySelector($selectorJson);
if (!el) return false;
el.focus();
el.value = $valueJson;
el.dispatchEvent(new Event('input', { bubbles: true }));
el.dispatchEvent(new Event('change', { bubbles: true }));
return true;
"@

    if (-not $changed) {
        throw "Input not found for selector: $Selector"
    }
}

function Click-ElementByText {
    param(
        [string]$Text,
        [switch]$Contains
    )

    $textJson = To-JsString $Text
    $comparison = if ($Contains) { "text.includes(wanted)" } else { "text === wanted" }
    $clicked = Invoke-Js -Body @"
const wanted = $textJson;
const normalize = (value) => (value || '').replace(/\s+/g, ' ').trim();
const elements = Array.from(document.querySelectorAll('button, a'));
const found = elements.find((node) => {
  const text = normalize(node.textContent);
  return $comparison;
});
if (!found) return false;
found.click();
return true;
"@

    if (-not $clicked) {
        throw "Element not found for text: $Text"
    }
}

function Set-SelectValue {
    param(
        [string]$Selector,
        [string]$Value
    )

    $selectorJson = To-JsString $Selector
    $valueJson = To-JsString $Value
    $changed = Invoke-Js -Body @"
const el = document.querySelector($selectorJson);
if (!el) return false;
el.value = $valueJson;
el.dispatchEvent(new Event('input', { bubbles: true }));
el.dispatchEvent(new Event('change', { bubbles: true }));
return true;
"@

    if (-not $changed) {
        throw "Select not found for selector: $Selector"
    }
}

function Attach-SyntheticImage {
    $base64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO2pQ1sAAAAASUVORK5CYII="
    $fileCount = Invoke-Js -Body @"
const input = document.querySelector('input[type="file"]');
if (!input) return -1;
const bytes = Uint8Array.from(atob('$base64'), (char) => char.charCodeAt(0));
const dt = new DataTransfer();
dt.items.add(new File([bytes], 'ui-smoke.png', { type: 'image/png' }));
input.files = dt.files;
input.dispatchEvent(new Event('change', { bubbles: true }));
return input.files.length;
"@

    if ([int]$fileCount -lt 1) {
        throw "Could not attach synthetic image to the file input."
    }
}

function Assert-Step {
    param(
        [string]$Name,
        [scriptblock]$Action
    )

    try {
        $detail = & $Action
        Add-Result -Test $Name -Status "PASS" -Detail ([string]$detail)
    }
    catch {
        Add-Result -Test $Name -Status "FAIL" -Detail $_.Exception.Message
        throw
    }
}

function Wait-ForText {
    param(
        [string]$Text,
        [int]$TimeoutSeconds = 20
    )

    $textJson = To-JsString $Text
    Wait-Until -ConditionJs "(document.body?.textContent || '').includes($textJson)" -TimeoutSeconds $TimeoutSeconds | Out-Null
}

function Start-BrowserSession {
    $browserPath = Get-BrowserPath
    $runDir = Join-Path (Split-Path -Parent $PSScriptRoot) ".run"
    $profileDir = Join-Path $runDir "ui-smoke-browser"

    if (Test-Path $profileDir) {
        Remove-Item -Path $profileDir -Recurse -Force -ErrorAction SilentlyContinue
    }
    New-Item -ItemType Directory -Path $profileDir -Force | Out-Null

    $args = @(
        "--headless=new",
        "--disable-gpu",
        "--disable-extensions",
        "--no-first-run",
        "--no-default-browser-check",
        "--remote-debugging-port=$DebugPort",
        "--user-data-dir=`"$profileDir`""
    )

    $script:BrowserProc = Start-Process -FilePath $browserPath -ArgumentList $args -PassThru

    $pageTarget = $null
    $deadline = (Get-Date).AddSeconds(20)
    while ((Get-Date) -lt $deadline) {
        try {
            $targets = Invoke-RestMethod -Method Get -Uri "http://127.0.0.1:$DebugPort/json/list" -UseBasicParsing
            $pageTarget = @($targets | Where-Object { $_.type -eq "page" -and $_.webSocketDebuggerUrl })[0]
            if ($pageTarget -and $pageTarget.webSocketDebuggerUrl) {
                break
            }
        }
        catch {
            Start-Sleep -Milliseconds 300
        }
    }

    if (-not $pageTarget.webSocketDebuggerUrl) {
        throw "No page target was exposed by the browser."
    }

    $script:Socket = New-Object System.Net.WebSockets.ClientWebSocket
    $script:Socket.ConnectAsync([uri]$pageTarget.webSocketDebuggerUrl, [System.Threading.CancellationToken]::None).GetAwaiter().GetResult()

    $null = Invoke-Cdp -Method "Page.enable"
    $null = Invoke-Cdp -Method "Runtime.enable"
    $null = Invoke-Cdp -Method "Emulation.setDeviceMetricsOverride" -Params @{
        width = 1440
        height = 1200
        deviceScaleFactor = 1
        mobile = $false
    }
}

function Stop-BrowserSession {
    if ($script:Socket) {
        try {
            $script:Socket.Dispose()
        }
        catch {
        }
    }

    if ($script:BrowserProc) {
        try {
            Stop-Process -Id $script:BrowserProc.Id -Force -ErrorAction Stop
        }
        catch {
        }
    }
}

try {
    Start-BrowserSession

    $timestamp = Get-Date -Format "yyyyMMddHHmmss"
    $registeredEmail = "ui.smoke.$timestamp@example.com"
    $registeredPassword = "Demo@12345"

    Assert-Step "UI: Intro Page Loads" {
        Navigate-AndWait -Url $BaseUrl
        Wait-Until -ConditionJs "location.pathname === '/'" -TimeoutSeconds 20 | Out-Null
        return ("path=" + (Get-Path) + "; textLength=" + ((Get-BodyText).Length))
    }

    Assert-Step "UI: Bare /search Redirects To Index" {
        Navigate-AndWait -Url "$BaseUrl/search"
        Wait-Until -ConditionJs "location.pathname === '/'" -TimeoutSeconds 20 | Out-Null
        return (Get-Path)
    }

    Assert-Step "UI: Protected Search Redirects To Login" {
        Navigate-AndWait -Url "$BaseUrl/app/search"
        Wait-Until -ConditionJs "location.pathname === '/login'" -TimeoutSeconds 20 | Out-Null
        Wait-ForText -Text "Sign in to"
        return (Get-Path)
    }

    Assert-Step "UI: Registration Form Works" {
        Navigate-AndWait -Url "$BaseUrl/register"
        Set-InputValue -Selector "#name" -Value "UI Smoke User"
        Set-InputValue -Selector "#email" -Value $registeredEmail
        Set-InputValue -Selector "#phone" -Value "9876543210"
        Set-InputValue -Selector "#password" -Value $registeredPassword
        Click-ElementByText -Text "Create Account"
        Wait-Until -ConditionJs "location.pathname === '/login'" -TimeoutSeconds 20 | Out-Null
        return $registeredEmail
    }

    Assert-Step "UI: Login Works" {
        Navigate-AndWait -Url "$BaseUrl/login"
        Set-InputValue -Selector "#email" -Value "demo.buyer@smarthousing.com"
        Set-InputValue -Selector "#password" -Value "Demo@12345"
        Click-ElementByText -Text "Sign In"
        Wait-Until -ConditionJs "location.pathname.startsWith('/app')" -TimeoutSeconds 20 | Out-Null
        return (Get-Path)
    }

    Assert-Step "UI: Refresh Sends Protected Route Back To Login" {
        Navigate-AndWait -Url "$BaseUrl/app"
        Wait-Until -ConditionJs "location.pathname === '/app'" -TimeoutSeconds 20 | Out-Null
        $null = Invoke-Cdp -Method "Page.reload" -Params @{ ignoreCache = $true }
        Wait-Until -ConditionJs "location.pathname === '/login'" -TimeoutSeconds 20 | Out-Null
        return (Get-Path)
    }

    Assert-Step "UI: Login Works After Refresh" {
        Set-InputValue -Selector "#email" -Value "demo.buyer@smarthousing.com"
        Set-InputValue -Selector "#password" -Value "Demo@12345"
        Click-ElementByText -Text "Sign In"
        Wait-Until -ConditionJs "location.pathname.startsWith('/app')" -TimeoutSeconds 20 | Out-Null
        return (Get-Path)
    }

    Assert-Step "UI: Dashboard Loads" {
        Navigate-AndWait -Url "$BaseUrl/app"
        Wait-ForText -Text "See the market clearly and move faster on the right home"
        return (Get-Path)
    }

    Assert-Step "UI: Search Filter Interaction Works" {
        Navigate-AndWait -Url "$BaseUrl/app/search"
        Click-ElementByText -Text "Chennai"
        Wait-Until -ConditionJs "location.search.includes('city=Chennai')" -TimeoutSeconds 20 | Out-Null
        Wait-Until -ConditionJs "Array.from(document.querySelectorAll('button')).some((node) => (node.textContent || '').includes('City: Chennai'))" -TimeoutSeconds 20 | Out-Null
        return (Get-Path)
    }

    Assert-Step "UI: Property Details Open From Search" {
        Click-ElementByText -Text "View Details"
        Wait-Until -ConditionJs "location.pathname.startsWith('/app/property/')" -TimeoutSeconds 20 | Out-Null
        Wait-ForText -Text "AI buy signal"
        return (Get-Path)
    }

    Assert-Step "UI: Save Home Toggle Works" {
        Click-ElementByText -Text "Save Home"
        Wait-Until -ConditionJs "Array.from(document.querySelectorAll('button')).some((node) => (node.textContent || '').includes('Saved Home'))" -TimeoutSeconds 10 | Out-Null
        return "Saved Home visible"
    }

    Assert-Step "UI: Compare Home Toggle Works" {
        Click-ElementByText -Text "Compare Home"
        Wait-Until -ConditionJs "Array.from(document.querySelectorAll('button')).some((node) => (node.textContent || '').includes('In Compare'))" -TimeoutSeconds 10 | Out-Null
        return "In Compare visible"
    }

    Assert-Step "UI: Visit Planner Save Works" {
        Click-ElementByText -Text "Save visit plan"
        Wait-ForText -Text "Visit plan saved to your personal planner."
        return "Visit planner message shown"
    }

    Assert-Step "UI: Decision Notes Save Works" {
        $noteSet = Invoke-Js -Body @"
const areas = Array.from(document.querySelectorAll('textarea'));
if (areas.length < 2) return false;
areas[1].focus();
areas[1].value = 'UI smoke note: good light, layout, and location.';
areas[1].dispatchEvent(new Event('input', { bubbles: true }));
areas[1].dispatchEvent(new Event('change', { bubbles: true }));
return true;
"@
        if (-not $noteSet) {
            throw "Decision note textarea was not found."
        }
        Click-ElementByText -Text "Save note"
        Wait-ForText -Text "Private decision note saved."
        return "Decision note message shown"
    }

    Assert-Step "UI: EMI Payment Workspace Loads" {
        Click-ElementByText -Text "Buy Property"
        Wait-Until -ConditionJs "location.pathname.endsWith('/buy')" -TimeoutSeconds 20 | Out-Null
        Wait-ForText -Text "Choose how you want to pay"
        return (Get-Path)
    }

    Assert-Step "UI: EMI Application Flow Works" {
        Click-ElementByText -Text "EMI"
        Wait-ForText -Text "Plan the loan before you apply"
        Click-ElementByText -Text "Apply for EMI"
        Set-InputValue -Selector "input[name='fullName']" -Value "Demo Buyer"
        Set-InputValue -Selector "input[name='email']" -Value "demo.buyer@smarthousing.com"
        Set-InputValue -Selector "input[name='phone']" -Value "9876543210"
        Set-InputValue -Selector "input[name='monthlyIncome']" -Value "250000"
        Set-InputValue -Selector "input[name='companyName']" -Value "Smart Housing Labs"
        Set-SelectValue -Selector "select[name='employmentType']" -Value "Salaried"
        Click-ElementByText -Text "Apply for EMI"
        Wait-Until -ConditionJs "location.pathname.startsWith('/app/emi/processing')" -TimeoutSeconds 20 | Out-Null
        Wait-Until -ConditionJs "location.pathname.startsWith('/app/emi/success')" -TimeoutSeconds 20 | Out-Null
        Wait-ForText -Text "Loan Approved"
        return (Get-Path)
    }

    Assert-Step "UI: EMI Properties Visible In Profile" {
        Click-ElementByText -Text "View My Properties"
        Wait-Until -ConditionJs "location.pathname === '/app/profile'" -TimeoutSeconds 20 | Out-Null
        Wait-ForText -Text "My EMI properties"
        return (Get-Path)
    }

    Assert-Step "UI: Profile Update Works" {
        Wait-ForText -Text "Edit your account"
        Set-InputValue -Selector "input[placeholder='10-digit mobile number']" -Value "9876501234"
        Click-ElementByText -Text "Save profile"
        Wait-ForText -Text "Profile updated successfully."
        return "Profile saved"
    }

    Assert-Step "UI: Add Property Form Works" {
        Navigate-AndWait -Url "$BaseUrl/app/add-property"
        Wait-ForText -Text "Create a listing that feels ready for serious buyers"
        Click-ElementByText -Text "Hyderabad"
        Set-InputValue -Selector "input[name='title']" -Value "UI Smoke Test Listing"
        Set-InputValue -Selector "textarea[name='description']" -Value "UI smoke listing description with verified layout and clean access."
        Set-InputValue -Selector "input[name='area_name']" -Value "HITEC City"
        Set-InputValue -Selector "input[name='bhk']" -Value "2"
        Set-InputValue -Selector "input[name='bathrooms']" -Value "2"
        Set-InputValue -Selector "input[name='square_feet']" -Value "1180"
        Set-InputValue -Selector "input[name='price']" -Value "6200000"
        Set-InputValue -Selector "input[name='lifestyle_tags']" -Value "metro, family, ui-smoke"
        Attach-SyntheticImage
        Click-ElementByText -Text "Create Property"
        Wait-ForText -Text "Property created successfully." -TimeoutSeconds 30
        return "Add property success message shown"
    }

    Assert-Step "UI: Logout Works" {
        Click-ElementByText -Text "Demo Buyer" -Contains
        Wait-ForText -Text "Open profile"
        Click-ElementByText -Text "Logout"
        Wait-Until -ConditionJs "location.pathname === '/login'" -TimeoutSeconds 20 | Out-Null
        return (Get-Path)
    }
}
finally {
    Stop-BrowserSession
}

$script:Results | Format-Table -AutoSize
$passCount = ($script:Results | Where-Object { $_.Status -eq "PASS" }).Count
$failCount = ($script:Results | Where-Object { $_.Status -eq "FAIL" }).Count
Write-Host ""
Write-Host "Summary: PASS=$passCount FAIL=$failCount TOTAL=$($script:Results.Count)"

if ($failCount -gt 0) {
    exit 1
}
