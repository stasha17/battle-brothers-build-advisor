param(
    [int]$Port = 8766
)

$ErrorActionPreference = 'SilentlyContinue'
$AppDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ServerScript = Join-Path $AppDir 'server.ps1'

# Ensure only one instance of this watcher runs
$MutexName = 'Global\BattleBrothersAdvisorAutoWatcher'
$CreatedNew = $false
$Mutex = New-Object System.Threading.Mutex($true, $MutexName, [ref]$CreatedNew)
if (-not $CreatedNew) {
    exit 0
}

function Test-ServerListening {
    param([int]$PortNum)
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $iar = $client.BeginConnect('127.0.0.1', $PortNum, $null, $null)
        if ($iar.AsyncWaitHandle.WaitOne(400, $false) -and $client.Connected) {
            $client.EndConnect($iar)
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Close()
        $client.Dispose()
    }
}

try {
    $wasGameRunning = $false
    while ($true) {
        $proc = Get-Process -Name 'BattleBrothers' -ErrorAction SilentlyContinue
        $isGameRunning = ($null -ne $proc)

        if ($isGameRunning -and -not $wasGameRunning) {
            if (-not (Test-ServerListening -PortNum $Port)) {
                Start-Process powershell -WindowStyle Hidden -ArgumentList @(
                    '-NoProfile',
                    '-ExecutionPolicy', 'Bypass',
                    '-File', "`"$ServerScript`"",
                    '-Port', "$Port"
                )
            }
        }
        $wasGameRunning = $isGameRunning
        Start-Sleep -Seconds 5
    }
} finally {
    if ($Mutex) {
        $Mutex.ReleaseMutex() | Out-Null
        $Mutex.Dispose()
    }
}
