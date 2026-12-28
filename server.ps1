param(
    [int]$Port = 8766,
    [string]$LogPath = '',
    [string]$ModsDir = ''
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Drawing

# Single-instance guard so login startup & launcher never spawn duplicate servers
$MutexName = "Global\BattleBrothersBuildAdvisorServer_$Port"
$MutexCreatedNew = $false
$ServerMutex = New-Object System.Threading.Mutex($true, $MutexName, [ref]$MutexCreatedNew)
if (-not $MutexCreatedNew) {
    Write-Host "Battle Brothers Build Advisor server is already running on port $Port." -ForegroundColor Yellow
    $ServerMutex.Dispose()
    exit 0
}

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataDir = Join-Path $RootDir 'data'
$StatePath = Join-Path $DataDir 'state.json'
$PushedDumpsPath = Join-Path $DataDir 'pushed-dumps.json'
$LastPcDumpPath = Join-Path $DataDir 'last-pc-dump.json'
$PinPath = Join-Path $DataDir 'pin.json'
$LocalConfigPath = Join-Path $DataDir 'local-config.json'
$PortraitCacheDir = Join-Path $DataDir 'portrait-cache'
$script:BrushIndex = $null
$script:BrushIndexSource = ''
$script:AtlasBitmaps = @{}
$script:AtlasZipPath = ''
$script:FailedPinAttempts = 0
$script:LockoutUntilUtc = [DateTime]::MinValue

if (-not (Test-Path -LiteralPath $DataDir)) {
    New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
}

function Load-LocalConfig {
    $cfg = @{
        tailscaleHttpsUrl = ''
        pcWifiIp          = ''
        homeDeckIp        = ''
        hotspotIp         = ''
        modsDir           = ''
    }
    if (Test-Path -LiteralPath $LocalConfigPath) {
        try {
            $raw = [System.IO.File]::ReadAllText($LocalConfigPath, [System.Text.Encoding]::UTF8)
            $obj = $raw | ConvertFrom-Json
            if ($obj.tailscaleHttpsUrl) { $cfg.tailscaleHttpsUrl = [string]$obj.tailscaleHttpsUrl }
            if ($obj.pcWifiIp)          { $cfg.pcWifiIp = [string]$obj.pcWifiIp }
            if ($obj.homeDeckIp)        { $cfg.homeDeckIp = [string]$obj.homeDeckIp }
            if ($obj.hotspotIp)         { $cfg.hotspotIp = [string]$obj.hotspotIp }
            if ($obj.modsDir)           { $cfg.modsDir = [string]$obj.modsDir }
        } catch { }
    }
    return $cfg
}

$LocalCfg = Load-LocalConfig
$TailscaleHttpsUrl = $LocalCfg.tailscaleHttpsUrl

if (-not $LogPath) {
    $docsDir = [Environment]::GetFolderPath('MyDocuments')
    $LogPath = Join-Path $docsDir 'Battle Brothers\log.html'
}

if (-not $ModsDir) {
    if ($LocalCfg.modsDir) {
        $ModsDir = $LocalCfg.modsDir
    } else {
        $candidates = @(
            'C:\Program Files (x86)\Steam\steamapps\common\Battle Brothers\data',
            'C:\SteamLibrary\steamapps\common\Battle Brothers\data',
            'D:\SteamLibrary\steamapps\common\Battle Brothers\data',
            'E:\SteamLibrary\steamapps\common\Battle Brothers\data'
        )
        foreach ($cand in $candidates) {
            if (Test-Path -LiteralPath $cand) {
                $ModsDir = $cand
                break
            }
        }
        if (-not $ModsDir) { $ModsDir = $candidates[0] }
    }
}

$MimeTypes = @{
    '.html'        = 'text/html; charset=utf-8'
    '.htm'         = 'text/html; charset=utf-8'
    '.css'         = 'text/css; charset=utf-8'
    '.js'          = 'application/javascript; charset=utf-8'
    '.json'        = 'application/json; charset=utf-8'
    '.webmanifest' = 'application/manifest+json; charset=utf-8'
    '.svg'         = 'image/svg+xml'
    '.png'         = 'image/png'
    '.ico'         = 'image/x-icon'
    '.txt'         = 'text/plain; charset=utf-8'
    '.sh'          = 'text/plain; charset=utf-8'
    '.py'          = 'text/plain; charset=utf-8'
    '.zip'         = 'application/zip'
}

function Get-LanUrls {
    param([int]$PortNum)
    $ips = New-Object System.Collections.ArrayList
    try {
        $nics = [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()
        foreach ($nic in $nics) {
            if ($nic.OperationalStatus -ne [System.Net.NetworkInformation.OperationalStatus]::Up) { continue }
            if ($nic.NetworkInterfaceType -eq [System.Net.NetworkInformation.NetworkInterfaceType]::Loopback) { continue }
            $props = $nic.GetIPProperties()
            foreach ($ua in $props.UnicastAddresses) {
                if ($ua.Address.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork) {
                    $ip = $ua.Address.IPAddressToString
                    if ($ip -notlike '127.*' -and $ip -notlike '169.254.*' -and -not $ips.Contains($ip)) {
                        [void]$ips.Add($ip)
                    }
                }
            }
        }
    } catch { }
    # Sort so 192.168.* / 10.* appear before Tailscale (100.*)
    $sorted = @($ips | Sort-Object {
        if ($_ -like '192.168.*') { "0_$_" }
        elseif ($_ -like '10.*') { "1_$_" }
        elseif ($_ -like '172.*') { "2_$_" }
        else { "3_$_" }
    })
    $urls = @($sorted | ForEach-Object { "http://${_}:$PortNum/" })
    return ,$urls
}

function Get-StatusText {
    param([int]$Code)
    switch ($Code) {
        200 { 'OK' }
        204 { 'No Content' }
        400 { 'Bad Request' }
        401 { 'Unauthorized' }
        403 { 'Forbidden' }
        404 { 'Not Found' }
        405 { 'Method Not Allowed' }
        429 { 'Too Many Requests' }
        default { 'Internal Server Error' }
    }
}

function Send-HttpBytes {
    param(
        [System.Net.Sockets.NetworkStream]$Stream,
        [byte[]]$Bytes,
        [string]$ContentType,
        [int]$StatusCode = 200
    )
    $reason = Get-StatusText -Code $StatusCode
    $headerText = "HTTP/1.1 $StatusCode $reason`r`n" +
                  "Content-Type: $ContentType`r`n" +
                  "Content-Length: $($Bytes.Length)`r`n" +
                  "Cache-Control: no-store`r`n" +
                  "Access-Control-Allow-Origin: *`r`n" +
                  "Access-Control-Allow-Methods: GET, POST, OPTIONS`r`n" +
                  "Access-Control-Allow-Headers: Content-Type, X-BB-Pin`r`n" +
                  "Connection: close`r`n`r`n"
    $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headerText)
    $Stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($Bytes.Length -gt 0) {
        $Stream.Write($Bytes, 0, $Bytes.Length)
    }
    $Stream.Flush()
}

function Send-HttpJson {
    param(
        [System.Net.Sockets.NetworkStream]$Stream,
        $Object,
        [int]$StatusCode = 200
    )
    $json = $Object | ConvertTo-Json -Depth 10 -Compress
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    Send-HttpBytes -Stream $Stream -Bytes $bytes -ContentType 'application/json; charset=utf-8' -StatusCode $StatusCode
}

function Find-HeaderEnd {
    param([byte[]]$Buffer, [int]$Length)
    for ($i = 0; $i -le ($Length - 4); $i++) {
        if ($Buffer[$i] -eq 13 -and $Buffer[$i + 1] -eq 10 -and $Buffer[$i + 2] -eq 13 -and $Buffer[$i + 3] -eq 10) {
            return $i
        }
    }
    return -1
}

function Read-HttpRequest {
    param([System.Net.Sockets.NetworkStream]$Stream)
    $ms = New-Object System.IO.MemoryStream
    $chunk = New-Object byte[] 8192
    $headerEnd = -1

    try {
        while ($headerEnd -lt 0 -and $ms.Length -lt 65536) {
            $n = $Stream.Read($chunk, 0, $chunk.Length)
            if ($n -le 0) { break }
            $ms.Write($chunk, 0, $n)
            $arr = $ms.ToArray()
            $headerEnd = Find-HeaderEnd -Buffer $arr -Length $arr.Length
        }
        if ($headerEnd -lt 0) { return $null }

        $allBytes = $ms.ToArray()
        $headerStr = [System.Text.Encoding]::ASCII.GetString($allBytes, 0, $headerEnd)
        $lines = $headerStr -split "`r`n"
        if ($lines.Count -eq 0) { return $null }

        $reqParts = $lines[0] -split ' '
        if ($reqParts.Count -lt 2) { return $null }
        $method = $reqParts[0].ToUpperInvariant()
        $rawTarget = $reqParts[1]

        $urlPath = $rawTarget
        $queryStr = ''
        $qIdx = $rawTarget.IndexOf('?')
        if ($qIdx -ge 0) {
            $urlPath = $rawTarget.Substring(0, $qIdx)
            $queryStr = $rawTarget.Substring($qIdx + 1)
        }
        $urlPath = [System.Uri]::UnescapeDataString($urlPath)

        $query = @{}
        if ($queryStr) {
            foreach ($pair in ($queryStr -split '&')) {
                if (-not $pair) { continue }
                $eq = $pair.IndexOf('=')
                if ($eq -ge 0) {
                    $k = [System.Uri]::UnescapeDataString($pair.Substring(0, $eq).Replace('+', ' '))
                    $v = [System.Uri]::UnescapeDataString($pair.Substring($eq + 1).Replace('+', ' '))
                    $query[$k] = $v
                } else {
                    $k = [System.Uri]::UnescapeDataString($pair.Replace('+', ' '))
                    $query[$k] = ''
                }
            }
        }

        $headers = @{}
        for ($i = 1; $i -lt $lines.Count; $i++) {
            $colon = $lines[$i].IndexOf(':')
            if ($colon -gt 0) {
                $hk = $lines[$i].Substring(0, $colon).Trim().ToLowerInvariant()
                $hv = $lines[$i].Substring($colon + 1).Trim()
                $headers[$hk] = $hv
            }
        }

        $contentLength = 0
        if ($headers.ContainsKey('content-length')) {
            [void][int]::TryParse($headers['content-length'], [ref]$contentLength)
        }

        $bodyStart = $headerEnd + 4
        $alreadyHave = $allBytes.Length - $bodyStart
        $bodyBytes = New-Object byte[] 0
        if ($contentLength -gt 0 -and $contentLength -le 524288) {
            $bodyMs = New-Object System.IO.MemoryStream
            if ($alreadyHave -gt 0) {
                $copyLen = [Math]::Min($alreadyHave, $contentLength)
                $bodyMs.Write($allBytes, $bodyStart, $copyLen)
            }
            while ($bodyMs.Length -lt $contentLength) {
                $need = [Math]::Min($chunk.Length, $contentLength - [int]$bodyMs.Length)
                $n = $Stream.Read($chunk, 0, $need)
                if ($n -le 0) { break }
                $bodyMs.Write($chunk, 0, $n)
            }
            $bodyBytes = $bodyMs.ToArray()
            $bodyMs.Dispose()
        }

        return @{
            Method        = $method
            Path          = $urlPath
            Query         = $query
            Headers       = $headers
            ContentLength = $contentLength
            Body          = [System.Text.Encoding]::UTF8.GetString($bodyBytes)
        }
    } finally {
        $ms.Dispose()
    }
}

function Read-SharedText {
    param([string]$Path)
    $fs = [System.IO.File]::Open($Path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
    try {
        $sr = New-Object System.IO.StreamReader($fs, [System.Text.Encoding]::UTF8, $true)
        try {
            return $sr.ReadToEnd()
        } finally {
            $sr.Dispose()
        }
    } finally {
        $fs.Dispose()
    }
}

function Extract-RosterDumps {
    param([string]$Html)
    $results = New-Object System.Collections.ArrayList
    $pattern = '=== ROSTER_DUMP_START\s*\(Day\s*(\d+),\s*Bros:\s*(\d+)\)\s*===([\s\S]*?)=== ROSTER_DUMP_END ==='
    $matches = [regex]::Matches($Html, $pattern, [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
    $timePattern = '<div class="time">([^<]+)</div>'

    foreach ($m in $matches) {
        $idx = $m.Index
        $start = [Math]::Max(0, $idx - 220)
        $before = $Html.Substring($start, $idx - $start)
        $timeMatches = [regex]::Matches($before, $timePattern, [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
        $ts = ''
        if ($timeMatches.Count -gt 0) {
            $ts = $timeMatches[$timeMatches.Count - 1].Groups[1].Value.Trim()
        }
        [void]$results.Add(@{
            day           = [int]$m.Groups[1].Value
            reportedCount = [int]$m.Groups[2].Value
            timestamp     = $ts
            source        = 'PC'
            rawText       = $m.Value
        })
    }
    return ,$results.ToArray()
}

function Load-PushedDumps {
    if (-not (Test-Path -LiteralPath $PushedDumpsPath)) {
        return ,@()
    }
    try {
        $raw = Read-SharedText -Path $PushedDumpsPath
        if (-not $raw) { return ,@() }
        $parsed = $raw | ConvertFrom-Json
        $arr = New-Object System.Collections.ArrayList
        foreach ($item in @($parsed)) {
            if ($item -and $item.rawText) {
                [void]$arr.Add(@{
                    day           = [int]$item.day
                    reportedCount = [int]$item.reportedCount
                    timestamp     = [string]$item.timestamp
                    source        = if ($item.source) { [string]$item.source } else { 'Steam Deck' }
                    pushedAtUtc   = [string]$item.pushedAtUtc
                    rawText       = [string]$item.rawText
                })
            }
        }
        return ,$arr.ToArray()
    } catch {
        return ,@()
    }
}

function Save-LastPcDumps {
    param([array]$Dumps)
    if (-not $Dumps -or $Dumps.Length -eq 0) { return }
    try {
        $tail = if ($Dumps.Length -gt 10) { $Dumps[($Dumps.Length - 10)..($Dumps.Length - 1)] } else { $Dumps }
        $payload = @{ savedAtUtc = [DateTime]::UtcNow.ToString('o'); dumps = @($tail) } | ConvertTo-Json -Depth 10 -Compress
        [System.IO.File]::WriteAllText($LastPcDumpPath, $payload, [System.Text.Encoding]::UTF8)
    } catch { }
}

function Load-LastPcDumps {
    if (-not (Test-Path -LiteralPath $LastPcDumpPath)) { return ,@() }
    try {
        $raw = Read-SharedText -Path $LastPcDumpPath
        if (-not $raw) { return ,@() }
        $obj = $raw | ConvertFrom-Json
        $arr = New-Object System.Collections.ArrayList
        foreach ($d in @($obj.dumps)) {
            if ($d -and $d.rawText) {
                [void]$arr.Add(@{
                    day           = [int]$d.day
                    reportedCount = [int]$d.reportedCount
                    timestamp     = [string]$d.timestamp
                    source        = 'PC'
                    rawText       = [string]$d.rawText
                })
            }
        }
        return ,$arr.ToArray()
    } catch { return ,@() }
}

function Get-DataArchivePath {
    if (-not $ModsDir) { return '' }
    $cand = Join-Path $ModsDir 'data_001.dat'
    if (Test-Path -LiteralPath $cand -PathType Leaf) { return $cand }
    return ''
}

function Read-BrushBytesIntoIndex {
    param(
        [byte[]]$Bytes,
        [hashtable]$Index,
        [string]$ArchivePath
    )
    if (-not $Bytes -or $Bytes.Length -lt 34) { return 0 }
    $ms = New-Object System.IO.MemoryStream(,$Bytes)
    $br = New-Object System.IO.BinaryReader($ms)
    $added = 0
    try {
        $magic = $br.ReadUInt32()
        if ($magic -ne [uint32]3131964077) { return 0 }
        $null = $br.ReadUInt16() # version (17)
        $sheetLen = $br.ReadUInt16()
        $sheetPath = [System.Text.Encoding]::ASCII.GetString($br.ReadBytes($sheetLen))
        $sheetW = $br.ReadUInt16()
        $sheetH = $br.ReadUInt16()
        $null = $br.ReadBytes(12)
        $count = $br.ReadUInt32()
        $null = $br.ReadBytes(6)
        for ($i = 0; $i -lt $count; $i++) {
            if (($ms.Position + 10) -gt $Bytes.Length) { break }
            $null = $br.ReadUInt64()
            $idLen = $br.ReadUInt16()
            if (($ms.Position + $idLen + 47) -gt $Bytes.Length) { break }
            $id = [System.Text.Encoding]::ASCII.GetString($br.ReadBytes($idLen))
            $null = $br.ReadUInt64()
            $null = $br.ReadInt32() # w
            $null = $br.ReadInt32() # h
            $offX = $br.ReadInt16()
            $offY = $br.ReadInt16()
            $null = $br.ReadBytes(33)
            $fc = $br.ReadUInt16()
            $u0 = 0.0; $u1 = 0.0; $v0 = 0.0; $v1 = 0.0; $l = 0.0; $b = 0.0
            for ($fi = 0; $fi -lt $fc; $fi++) {
                if (($ms.Position + 2) -gt $Bytes.Length) { break }
                $srcLen = $br.ReadUInt16()
                if (($ms.Position + $srcLen + 32) -gt $Bytes.Length) { break }
                $null = $br.ReadBytes($srcLen)
                $fu0 = $br.ReadSingle(); $fu1 = $br.ReadSingle()
                $fv0 = $br.ReadSingle(); $fv1 = $br.ReadSingle()
                $fl = $br.ReadSingle(); $null = $br.ReadSingle()
                $null = $br.ReadSingle(); $fb = $br.ReadSingle()
                if ($fi -eq 0) {
                    $u0 = $fu0; $u1 = $fu1; $v0 = $fv0; $v1 = $fv1; $l = $fl; $b = $fb
                }
            }
            if (($ms.Position + 3) -le $Bytes.Length) { $null = $br.ReadBytes(3) }
            $sx = [int][Math]::Round($u0 * $sheetW)
            $sy = [int][Math]::Round($v0 * $sheetH)
            $sw = [int][Math]::Round(($u1 - $u0) * $sheetW)
            $sh = [int][Math]::Round(($v1 - $v0) * $sheetH)
            if ($sw -gt 0 -and $sh -gt 0 -and $id) {
                $Index[$id] = @{
                    archive = $ArchivePath
                    sheet   = $sheetPath
                    sx      = $sx
                    sy      = $sy
                    sw      = $sw
                    sh      = $sh
                    l       = $l
                    b       = $b
                    offX    = $offX
                    offY    = $offY
                }
                $added++
            }
        }
    } catch { } finally {
        $br.Dispose()
        $ms.Dispose()
    }
    return $added
}

function Initialize-BrushIndex {
    $datPath = Get-DataArchivePath
    if (-not $datPath) { return $false }
    if ($null -ne $script:BrushIndex -and $script:BrushIndexSource -eq $datPath) { return $true }

    $idx = @{}
    $zip = $null
    try {
        $zip = [System.IO.Compression.ZipFile]::OpenRead($datPath)
        for ($bi = 0; $bi -le 7; $bi++) {
            $entry = $zip.GetEntry("brushes/entity_$bi.brush")
            if (-not $entry) { continue }
            $ms = New-Object System.IO.MemoryStream
            $s = $entry.Open()
            try { $s.CopyTo($ms) } finally { $s.Dispose() }
            $null = Read-BrushBytesIntoIndex -Bytes $ms.ToArray() -Index $idx -ArchivePath $datPath
            $ms.Dispose()
        }
    } catch {
        Write-Host "  [Portraits] Failed to read data_001.dat: $($_.Exception.Message)" -ForegroundColor Yellow
        return $false
    } finally {
        if ($zip) { $zip.Dispose() }
    }

    $script:BrushIndex = $idx
    $script:BrushIndexSource = $datPath
    Write-Host "  [Portraits] Indexed $($idx.Count) Battle Brothers bust sprites from data_001.dat" -ForegroundColor Green
    return ($idx.Count -gt 0)
}

function Get-AtlasBitmap {
    param(
        [string]$ArchivePath,
        [string]$SheetPath
    )
    $key = "$ArchivePath|$SheetPath"
    if ($script:AtlasBitmaps.ContainsKey($key)) {
        return $script:AtlasBitmaps[$key]
    }
    $zip = [System.IO.Compression.ZipFile]::OpenRead($ArchivePath)
    try {
        $entry = $zip.GetEntry($SheetPath)
        if (-not $entry) { return $null }
        $ms = New-Object System.IO.MemoryStream
        $s = $entry.Open()
        try { $s.CopyTo($ms) } finally { $s.Dispose() }
        $ms.Position = 0
        $bmp = [System.Drawing.Image]::FromStream($ms)
        # Keep $ms alive for the lifetime of GDI+ Image by cloning into a fresh Bitmap
        $copy = New-Object System.Drawing.Bitmap($bmp.Width, $bmp.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $cg = [System.Drawing.Graphics]::FromImage($copy)
        $cg.DrawImage($bmp, 0, 0, $bmp.Width, $bmp.Height)
        $cg.Dispose()
        $bmp.Dispose()
        $ms.Dispose()
        $script:AtlasBitmaps[$key] = $copy
        return $copy
    } finally {
        $zip.Dispose()
    }
}

function Render-PortraitPng {
    param([string[]]$LayerIds)
    $cleanIds = New-Object System.Collections.ArrayList
    foreach ($raw in $LayerIds) {
        $id = ([string]$raw).Trim()
        if (-not $id) { continue }
        if ($id -notmatch '^[a-zA-Z0-9_\-]+$') { continue }
        [void]$cleanIds.Add($id)
        if ($cleanIds.Count -ge 24) { break }
    }
    if ($cleanIds.Count -eq 0) { return $null }

    if (-not (Test-Path -LiteralPath $PortraitCacheDir)) {
        New-Item -ItemType Directory -Path $PortraitCacheDir -Force | Out-Null
    }
    $joined = ($cleanIds.ToArray() -join ',')
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $hashBytes = $sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes("v1:$joined"))
        $hashHex = ([System.BitConverter]::ToString($hashBytes)).Replace('-', '').ToLowerInvariant()
    } finally {
        $sha.Dispose()
    }
    $cachePath = Join-Path $PortraitCacheDir "$hashHex.png"
    if (Test-Path -LiteralPath $cachePath -PathType Leaf) {
        return [System.IO.File]::ReadAllBytes($cachePath)
    }

    if (-not (Initialize-BrushIndex)) { return $null }

    $outW = 140
    $outH = 164
    $cx = 70
    $cy = 114
    $outBmp = New-Object System.Drawing.Bitmap($outW, $outH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($outBmp)
    $g.Clear([System.Drawing.Color]::Transparent)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceOver
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half

    $drawn = 0
    try {
        foreach ($lid in $cleanIds) {
            if (-not $script:BrushIndex.ContainsKey($lid)) { continue }
            $sp = $script:BrushIndex[$lid]
            $atlas = Get-AtlasBitmap -ArchivePath $sp.archive -SheetPath $sp.sheet
            if ($null -eq $atlas) { continue }
            if ($sp.sw -le 0 -or $sp.sh -le 0) { continue }
            if ($sp.sx -lt 0 -or $sp.sy -lt 0 -or ($sp.sx + $sp.sw) -gt $atlas.Width -or ($sp.sy + $sp.sh) -gt $atlas.Height) { continue }

            $crop = New-Object System.Drawing.Bitmap($sp.sw, $sp.sh, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
            $cg = [System.Drawing.Graphics]::FromImage($crop)
            $cg.DrawImage($atlas, (New-Object System.Drawing.Rectangle(0, 0, $sp.sw, $sp.sh)), (New-Object System.Drawing.Rectangle($sp.sx, $sp.sy, $sp.sw, $sp.sh)), [System.Drawing.GraphicsUnit]::Pixel)
            $cg.Dispose()
            # Battle Brothers sprite atlases store slices vertically flipped
            $crop.RotateFlip([System.Drawing.RotateFlipType]::RotateNoneFlipY)

            $dx = [int][Math]::Round($cx + $sp.l + $sp.offX)
            $dy = [int][Math]::Round($cy - $sp.b - $sp.offY)
            $g.DrawImage($crop, $dx, $dy, $sp.sw, $sp.sh)
            $crop.Dispose()
            $drawn++
        }
    } finally {
        $g.Dispose()
    }

    if ($drawn -eq 0) {
        $outBmp.Dispose()
        return $null
    }

    $pngMs = New-Object System.IO.MemoryStream
    try {
        $outBmp.Save($pngMs, [System.Drawing.Imaging.ImageFormat]::Png)
        $pngBytes = $pngMs.ToArray()
    } finally {
        $pngMs.Dispose()
        $outBmp.Dispose()
    }

    try {
        [System.IO.File]::WriteAllBytes($cachePath, $pngBytes)
    } catch { }
    return $pngBytes
}

function Get-AccessPin {
    if (Test-Path -LiteralPath $PinPath) {
        try {
            $raw = Read-SharedText -Path $PinPath
            $obj = $raw | ConvertFrom-Json
            if ($obj -and $obj.pin) {
                return ([string]$obj.pin).Trim()
            }
        } catch { }
    }
    $newPin = [string](Get-Random -Minimum 1000 -Maximum 10000)
    $json = @{ pin = $newPin } | ConvertTo-Json
    [System.IO.File]::WriteAllText($PinPath, $json, [System.Text.Encoding]::UTF8)
    return $newPin
}

function Test-ValidPin {
    param($Req)
    $expected = Get-AccessPin
    if (-not $expected) { return $true }
    $supplied = ''
    if ($Req.Headers.ContainsKey('x-bb-pin')) {
        $supplied = ([string]$Req.Headers['x-bb-pin']).Trim()
    } elseif ($Req.Query.ContainsKey('pin')) {
        $supplied = ([string]$Req.Query['pin']).Trim()
    }
    if (-not $supplied) { return $false }
    return ($supplied -ceq $expected)
}

function Require-ValidPin {
    param(
        [System.Net.Sockets.NetworkStream]$Stream,
        $Req
    )
    if (Test-ValidPin -Req $Req) {
        $script:FailedPinAttempts = 0
        return $true
    }
    if ($script:LockoutUntilUtc -gt [DateTime]::UtcNow) {
        Send-HttpJson -Stream $Stream -Object @{ ok = $false; authRequired = $true; error = 'Too many failed attempts. Wait 30 seconds.' } -StatusCode 429
        return $false
    }
    Send-HttpJson -Stream $Stream -Object @{ ok = $false; authRequired = $true; error = 'PIN required' } -StatusCode 401
    return $false
}

$Listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $Port)
$Listener.Start()
$null = Get-AccessPin

$LanUrls = Get-LanUrls -PortNum $Port
Write-Host "Battle Brothers Build Advisor server listening on 0.0.0.0:$Port" -ForegroundColor Yellow
Write-Host "  Local PC:      http://127.0.0.1:$Port/" -ForegroundColor Green
foreach ($u in $LanUrls) {
    Write-Host "  Tablet / LAN:  $u" -ForegroundColor Cyan
}
Write-Host "  PIN Protection: ENABLED (stored in data\pin.json)" -ForegroundColor Yellow
Write-Host "Watching log.html: $LogPath" -ForegroundColor DarkCyan
Write-Host "If your tablet cannot connect, run allow-tablet-firewall.bat once (as Admin)." -ForegroundColor DarkGray
Write-Host "Press Ctrl+C to stop." -ForegroundColor DarkGray

try {
    while ($true) {
        $Client = $Listener.AcceptTcpClient()
        try {
            $Client.ReceiveTimeout = 5000
            $Client.SendTimeout = 5000
            $Stream = $Client.GetStream()
            $Req = Read-HttpRequest -Stream $Stream
            if ($null -eq $Req) { continue }

            $UrlPath = $Req.Path
            if ($Req.Method -eq 'OPTIONS') {
                Send-HttpBytes -Stream $Stream -Bytes ([byte[]]::new(0)) -ContentType 'text/plain' -StatusCode 204
                continue
            }

            if ($UrlPath -eq '/api/verify-pin') {
                if ($Req.Method -ne 'POST') {
                    Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes('Method Not Allowed')) -ContentType 'text/plain; charset=utf-8' -StatusCode 405
                    continue
                }
                if ($script:LockoutUntilUtc -gt [DateTime]::UtcNow) {
                    $waitSec = [Math]::Ceiling(($script:LockoutUntilUtc - [DateTime]::UtcNow).TotalSeconds)
                    Send-HttpJson -Stream $Stream -Object @{ ok = $false; error = "Too many attempts. Try again in ${waitSec}s." } -StatusCode 429
                    continue
                }
                $entered = ''
                try {
                    $obj = $Req.Body | ConvertFrom-Json
                    if ($obj -and $obj.pin) { $entered = ([string]$obj.pin).Trim() }
                } catch { }
                $expected = Get-AccessPin
                if ($entered -and ($entered -ceq $expected)) {
                    $script:FailedPinAttempts = 0
                    $script:LockoutUntilUtc = [DateTime]::MinValue
                    Send-HttpJson -Stream $Stream -Object @{ ok = $true }
                } else {
                    $script:FailedPinAttempts++
                    Start-Sleep -Milliseconds 1000
                    if ($script:FailedPinAttempts -ge 5) {
                        $script:LockoutUntilUtc = [DateTime]::UtcNow.AddSeconds(30)
                        $script:FailedPinAttempts = 0
                        Send-HttpJson -Stream $Stream -Object @{ ok = $false; error = 'Too many wrong attempts. Locked for 30s.' } -StatusCode 429
                    } else {
                        Send-HttpJson -Stream $Stream -Object @{ ok = $false; error = 'Incorrect 4-digit PIN.' } -StatusCode 401
                    }
                }
                continue
            }

            if ($UrlPath -eq '/api/health') {
                if (-not (Test-ValidPin -Req $Req)) {
                    Send-HttpJson -Stream $Stream -Object @{
                        ok            = $true
                        pinRequired   = $true
                        authenticated = $false
                        sourceName    = 'PC'
                    }
                    continue
                }
                $exists = Test-Path -LiteralPath $LogPath
                $ticks = ''
                $sig = ''
                $size = 0
                $lastWriteUtc = ''
                if ($exists) {
                    $fi = Get-Item -LiteralPath $LogPath
                    $ticks = [string]$fi.LastWriteTimeUtc.Ticks
                    $size = $fi.Length
                    $lastWriteUtc = $fi.LastWriteTimeUtc.ToString('o')
                }
                $pushedStamp = ''
                $pushedCount = 0
                $lastPushedAt = ''
                if (Test-Path -LiteralPath $PushedDumpsPath) {
                    $pfi = Get-Item -LiteralPath $PushedDumpsPath
                    $pushedStamp = "$($pfi.LastWriteTimeUtc.Ticks):$($pfi.Length)"
                    $pList = Load-PushedDumps
                    $pushedCount = $pList.Length
                    if ($pushedCount -gt 0) { $lastPushedAt = $pList[$pushedCount - 1].pushedAtUtc }
                }
                $modsCount = 0
                if (Test-Path -LiteralPath $ModsDir) {
                    $modsCount = @(Get-ChildItem -LiteralPath $ModsDir -Filter '*.zip' -File -ErrorAction SilentlyContinue).Count
                }
                $sig = "$ticks`:$size`:$pushedStamp"
                $currentLan = Get-LanUrls -PortNum $Port
                $tsActive = ($TailscaleHttpsUrl -and (($currentLan | Where-Object { $_ -like 'http://100.*' } | Measure-Object).Count -gt 0))
                $liveCfg = Load-LocalConfig
                $tsOut = if ($liveCfg.tailscaleHttpsUrl) { $liveCfg.tailscaleHttpsUrl } else { $TailscaleHttpsUrl }
                if (-not $tsActive -and $liveCfg.tailscaleHttpsUrl) {
                    $tsActive = (($currentLan | Where-Object { $_ -like 'http://100.*' } | Measure-Object).Count -gt 0)
                }
                Send-HttpJson -Stream $Stream -Object @{
                    ok                  = $true
                    pinRequired         = $true
                    authenticated       = $true
                    sourceName          = 'PC'
                    logPath             = 'log.html'
                    exists              = $exists
                    lastWriteTimeTicks  = $ticks
                    fileSignature       = $sig
                    lastWriteTimeUtc    = $lastWriteUtc
                    size                = $size
                    lanUrls             = @($currentLan)
                    tailscaleHttpsUrl   = if ($tsActive) { $tsOut } else { '' }
                    quickConnect        = @{
                        pcWifiIp   = $liveCfg.pcWifiIp
                        homeDeckIp = $liveCfg.homeDeckIp
                        hotspotIp  = $liveCfg.hotspotIp
                    }
                    hasPushedDeckDump   = ($pushedCount -gt 0)
                    lastPushedDeckAtUtc = $lastPushedAt
                    modsCount           = $modsCount
                    portraitsAvailable  = [bool](Get-DataArchivePath)
                    portraitMode        = if (Get-DataArchivePath) { 'pc' } else { 'none' }
                }
                continue
            }

            if ($UrlPath -eq '/api/portrait') {
                if (-not (Require-ValidPin -Stream $Stream -Req $Req)) { continue }
                $layersParam = if ($Req.Query.ContainsKey('layers')) { [string]$Req.Query['layers'] } else { '' }
                if (-not $layersParam) {
                    Send-HttpJson -Stream $Stream -Object @{ ok = $false; error = 'Missing layers parameter' } -StatusCode 400
                    continue
                }
                $ids = @($layersParam -split ',')
                $pngBytes = Render-PortraitPng -LayerIds $ids
                if ($null -eq $pngBytes -or $pngBytes.Length -eq 0) {
                    Send-HttpJson -Stream $Stream -Object @{ ok = $false; error = 'Portrait unavailable (check data_001.dat or sprite IDs)' } -StatusCode 404
                    continue
                }
                $headerText = "HTTP/1.1 200 OK`r`n" +
                              "Content-Type: image/png`r`n" +
                              "Content-Length: $($pngBytes.Length)`r`n" +
                              "Cache-Control: private, max-age=3600`r`n" +
                              "Access-Control-Allow-Origin: *`r`n" +
                              "Access-Control-Allow-Headers: Content-Type, X-BB-Pin`r`n" +
                              "Connection: close`r`n`r`n"
                $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headerText)
                $Stream.Write($headerBytes, 0, $headerBytes.Length)
                $Stream.Write($pngBytes, 0, $pngBytes.Length)
                $Stream.Flush()
                continue
            }

            if ($UrlPath -eq '/api/push-dump') {
                if ($Req.Method -ne 'POST') {
                    Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes('Method Not Allowed')) -ContentType 'text/plain; charset=utf-8' -StatusCode 405
                    continue
                }
                if (-not (Require-ValidPin -Stream $Stream -Req $Req)) { continue }
                if ($Req.ContentLength -gt 262144 -or -not $Req.Body) {
                    Send-HttpJson -Stream $Stream -Object @{ ok = $false; error = 'Payload empty or exceeds 256 KB limit' } -StatusCode 400
                    continue
                }
                $payload = $Req.Body | ConvertFrom-Json
                if (-not $payload -or -not $payload.rawText) {
                    Send-HttpJson -Stream $Stream -Object @{ ok = $false; error = 'Missing rawText' } -StatusCode 400
                    continue
                }
                $rawDump = [string]$payload.rawText
                if ($rawDump.IndexOf('=== ROSTER_DUMP_START') -lt 0 -or $rawDump.IndexOf('=== ROSTER_DUMP_END ===') -lt 0) {
                    Send-HttpJson -Stream $Stream -Object @{ ok = $false; error = 'Invalid roster dump format' } -StatusCode 400
                    continue
                }
                $existing = New-Object System.Collections.ArrayList
                foreach ($it in (Load-PushedDumps)) {
                    [void]$existing.Add($it)
                }
                $newEntry = @{
                    day           = if ($payload.day) { [int]$payload.day } else { 0 }
                    reportedCount = if ($payload.reportedCount) { [int]$payload.reportedCount } else { 0 }
                    timestamp     = if ($payload.timestamp) { [string]$payload.timestamp } else { '' }
                    source        = if ($payload.source) { [string]$payload.source } else { 'Steam Deck' }
                    pushedAtUtc   = if ($payload.pushedAtUtc) { [string]$payload.pushedAtUtc } else { [DateTime]::UtcNow.ToString('o') }
                    rawText       = [string]$payload.rawText
                }
                # Deduplicate identical rawText if pushed repeatedly
                if ($existing.Count -eq 0 -or $existing[$existing.Count - 1].rawText -ne $newEntry.rawText) {
                    [void]$existing.Add($newEntry)
                } else {
                    $existing[$existing.Count - 1] = $newEntry
                }
                while ($existing.Count -gt 10) {
                    $existing.RemoveAt(0)
                }
                $saveJson = @($existing.ToArray()) | ConvertTo-Json -Depth 10 -Compress
                [System.IO.File]::WriteAllText($PushedDumpsPath, $saveJson, [System.Text.Encoding]::UTF8)
                Write-Host "  [Relay] Received roster dump from $($newEntry.source) (Day $($newEntry.day), $($newEntry.reportedCount) bros)" -ForegroundColor Magenta
                Send-HttpJson -Stream $Stream -Object @{ ok = $true; savedCount = $existing.Count }
                continue
            }

            if ($UrlPath -eq '/api/log') {
                if (-not (Require-ValidPin -Stream $Stream -Req $Req)) { continue }
                $exists = Test-Path -LiteralPath $LogPath
                $ticks = ''
                $size = 0
                $lastWriteUtc = ''
                $pcWriteTime = [DateTime]::MinValue
                if ($exists) {
                    $fi = Get-Item -LiteralPath $LogPath
                    $ticks = [string]$fi.LastWriteTimeUtc.Ticks
                    $size = $fi.Length
                    $lastWriteUtc = $fi.LastWriteTimeUtc.ToString('o')
                    $pcWriteTime = $fi.LastWriteTimeUtc
                }
                $pushedStamp = ''
                $pushedWriteTime = [DateTime]::MinValue
                if (Test-Path -LiteralPath $PushedDumpsPath) {
                    $pfi = Get-Item -LiteralPath $PushedDumpsPath
                    $pushedStamp = "$($pfi.LastWriteTimeUtc.Ticks):$($pfi.Length)"
                    $pushedWriteTime = $pfi.LastWriteTimeUtc
                }
                $sig = "$ticks`:$size`:$pushedStamp"
                $since = if ($Req.Query.ContainsKey('since')) { $Req.Query['since'] } else { '' }
                if ($since -and $since -eq $sig) {
                    Send-HttpJson -Stream $Stream -Object @{
                        ok                 = $true
                        unchanged          = $true
                        logPath            = 'log.html'
                        lastWriteTimeTicks = $ticks
                        fileSignature      = $sig
                    }
                    continue
                }

                $pcDumps = if ($exists) { Extract-RosterDumps -Html (Read-SharedText -Path $LogPath) } else { @() }
                $isCached = $false
                if ($pcDumps.Length -gt 0) {
                    Save-LastPcDumps -Dumps $pcDumps
                }
                $deckDumps = Load-PushedDumps
                if ($pcDumps.Length -eq 0 -and $deckDumps.Length -eq 0) {
                    $cachedPc = Load-LastPcDumps
                    if ($cachedPc.Length -gt 0) {
                        $pcDumps = $cachedPc
                        $isCached = $true
                    }
                }

                if ($pcDumps.Length -eq 0 -and $deckDumps.Length -eq 0) {
                    Send-HttpJson -Stream $Stream -Object @{
                        ok      = $exists
                        cached  = $false
                        error   = if (-not $exists) { 'log.html not found' } else { '' }
                        logPath = 'log.html'
                        dumps   = @()
                        activeSource = 'PC'
                        fileSignature = $sig
                    }
                    continue
                }

                # Combine dumps so whichever source was updated most recently sits at the end (Latest)
                $combined = New-Object System.Collections.ArrayList
                $activeSource = 'PC'
                if ($deckDumps.Length -gt 0 -and ($isCached -or $pushedWriteTime -gt $pcWriteTime)) {
                    foreach ($d in $pcDumps) { [void]$combined.Add($d) }
                    foreach ($d in $deckDumps) { [void]$combined.Add($d) }
                    $activeSource = $deckDumps[$deckDumps.Length - 1].source
                    $isCached = $false
                } else {
                    foreach ($d in $deckDumps) { [void]$combined.Add($d) }
                    foreach ($d in $pcDumps) { [void]$combined.Add($d) }
                    $activeSource = if ($isCached) { 'PC (Cached)' } else { 'PC' }
                }

                Send-HttpJson -Stream $Stream -Object @{
                    ok                 = $true
                    unchanged          = $false
                    cached             = $isCached
                    directMode         = $false
                    sourceName         = 'PC'
                    activeSource       = $activeSource
                    logPath            = 'log.html'
                    lastWriteTimeTicks = $ticks
                    fileSignature      = $sig
                    lastWriteTimeUtc   = $lastWriteUtc
                    size               = $size
                    dumpCount          = $combined.Count
                    dumps              = @($combined.ToArray())
                }
                continue
            }

            if ($UrlPath -eq '/api/mods') {
                if (-not (Require-ValidPin -Stream $Stream -Req $Req)) { continue }
                if (-not (Test-Path -LiteralPath $ModsDir)) {
                    Send-HttpJson -Stream $Stream -Object @{ ok = $false; error = 'Mods directory not found on PC'; count = 0; mods = @() } -StatusCode 404
                    continue
                }
                $modFiles = @(Get-ChildItem -LiteralPath $ModsDir -Filter '*.zip' -File -ErrorAction SilentlyContinue | Sort-Object Name)
                $modList = New-Object System.Collections.ArrayList
                foreach ($mf in $modFiles) {
                    [void]$modList.Add(@{
                        name         = $mf.Name
                        size         = $mf.Length
                        lastWriteUtc = $mf.LastWriteTimeUtc.ToString('o')
                    })
                }
                Send-HttpJson -Stream $Stream -Object @{
                    ok    = $true
                    count = $modList.Count
                    mods  = @($modList.ToArray())
                }
                continue
            }

            if ($UrlPath.StartsWith('/api/mods/')) {
                if (-not (Require-ValidPin -Stream $Stream -Req $Req)) { continue }
                $reqFile = $UrlPath.Substring('/api/mods/'.Length)
                # Strict validation: no path separators, must end with .zip
                if (-not $reqFile -or $reqFile.Contains('/') -or $reqFile.Contains('\') -or $reqFile.Contains('..') -or -not $reqFile.ToLowerInvariant().EndsWith('.zip')) {
                    Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes('Forbidden')) -ContentType 'text/plain; charset=utf-8' -StatusCode 403
                    continue
                }
                $modsRoot = [System.IO.Path]::GetFullPath($ModsDir)
                $modFull = [System.IO.Path]::GetFullPath((Join-Path $modsRoot $reqFile))
                if (-not $modFull.StartsWith($modsRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
                    Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes('Forbidden')) -ContentType 'text/plain; charset=utf-8' -StatusCode 403
                    continue
                }
                if (-not (Test-Path -LiteralPath $modFull -PathType Leaf)) {
                    Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes('Not Found')) -ContentType 'text/plain; charset=utf-8' -StatusCode 404
                    continue
                }
                $zipBytes = [System.IO.File]::ReadAllBytes($modFull)
                Send-HttpBytes -Stream $Stream -Bytes $zipBytes -ContentType 'application/zip'
                continue
            }

            if ($UrlPath -eq '/deck-update.sh') {
                if (-not (Require-ValidPin -Stream $Stream -Req $Req)) { continue }
                $tmplPath = Join-Path $RootDir 'steamdeck\deck-update.sh'
                if (-not (Test-Path -LiteralPath $tmplPath)) {
                    Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes('echo Deck updater script missing')) -ContentType 'text/plain; charset=utf-8' -StatusCode 404
                    continue
                }
                $currentLan = Get-LanUrls -PortNum $Port
                $wifiUrl = if ($currentLan.Length -gt 0) { $currentLan[0].TrimEnd('/') } else { "http://127.0.0.1:$Port" }
                $tsUrl = $TailscaleHttpsUrl.TrimEnd('/')
                $pinVal = Get-AccessPin
                $script = Read-SharedText -Path $tmplPath
                $script = $script.Replace('__PC_WIFI_URL__', $wifiUrl).Replace('__PC_TAILSCALE_URL__', $tsUrl).Replace('__BB_PIN__', $pinVal).Replace("`r`n", "`n")
                Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes($script)) -ContentType 'text/plain; charset=utf-8'
                continue
            }

            if ($UrlPath -eq '/deck-sync-mods.sh') {
                if (-not (Require-ValidPin -Stream $Stream -Req $Req)) { continue }
                $tmplPath = Join-Path $RootDir 'steamdeck\deck-sync-mods.sh'
                if (-not (Test-Path -LiteralPath $tmplPath)) {
                    Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes('echo Mod sync script missing')) -ContentType 'text/plain; charset=utf-8' -StatusCode 404
                    continue
                }
                $currentLan = Get-LanUrls -PortNum $Port
                $wifiUrl = if ($currentLan.Length -gt 0) { $currentLan[0].TrimEnd('/') } else { "http://127.0.0.1:$Port" }
                $tsUrl = $TailscaleHttpsUrl.TrimEnd('/')
                $pinVal = Get-AccessPin
                $script = Read-SharedText -Path $tmplPath
                $script = $script.Replace('__PC_WIFI_URL__', $wifiUrl).Replace('__PC_TAILSCALE_URL__', $tsUrl).Replace('__BB_PIN__', $pinVal).Replace("`r`n", "`n")
                Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes($script)) -ContentType 'text/plain; charset=utf-8'
                continue
            }

            if ($UrlPath -eq '/deck-install.sh') {
                if (-not (Require-ValidPin -Stream $Stream -Req $Req)) { continue }
                $tmplPath = Join-Path $RootDir 'steamdeck\deck-install.sh'
                if (-not (Test-Path -LiteralPath $tmplPath)) {
                    Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes('echo Installer template missing')) -ContentType 'text/plain; charset=utf-8' -StatusCode 404
                    continue
                }
                $currentLan = Get-LanUrls -PortNum $Port
                $wifiUrl = if ($currentLan.Length -gt 0) { $currentLan[0].TrimEnd('/') } else { "http://127.0.0.1:$Port" }
                $tsUrl = $TailscaleHttpsUrl.TrimEnd('/')
                $pinVal = Get-AccessPin
                $script = Read-SharedText -Path $tmplPath
                $script = $script.Replace('__PC_WIFI_URL__', $wifiUrl).Replace('__PC_TAILSCALE_URL__', $tsUrl).Replace('__BB_PIN__', $pinVal).Replace("`r`n", "`n")
                Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes($script)) -ContentType 'text/plain; charset=utf-8'
                continue
            }

            if ($UrlPath -eq '/api/state') {
                if (-not (Require-ValidPin -Stream $Stream -Req $Req)) { continue }
                if ($Req.Method -eq 'GET') {
                    if (Test-Path -LiteralPath $StatePath) {
                        $raw = Read-SharedText -Path $StatePath
                        $bytes = [System.Text.Encoding]::UTF8.GetBytes($raw)
                        Send-HttpBytes -Stream $Stream -Bytes $bytes -ContentType 'application/json; charset=utf-8'
                    } else {
                        Send-HttpJson -Stream $Stream -Object @{ lockedBuilds = @{}; notes = @{}; manualBros = @() }
                    }
                    continue
                }
                if ($Req.Method -eq 'POST') {
                    if ($Req.ContentLength -gt 262144 -or -not $Req.Body) {
                        Send-HttpJson -Stream $Stream -Object @{ ok = $false; error = 'State payload empty or exceeds 256 KB limit' } -StatusCode 400
                        continue
                    }
                    $body = $Req.Body
                    $null = $body | ConvertFrom-Json
                    [System.IO.File]::WriteAllText($StatePath, $body, [System.Text.Encoding]::UTF8)
                    Send-HttpJson -Stream $Stream -Object @{ ok = $true }
                    continue
                }
                Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes('Method Not Allowed')) -ContentType 'text/plain; charset=utf-8' -StatusCode 405
                continue
            }

            # Static file serving (strict allowlist + path-traversal safe)
            $RelPath = if ($UrlPath -eq '/' -or $UrlPath -eq '') { 'index.html' } else { $UrlPath.TrimStart('/') }
            $RelPath = $RelPath -replace '/', '\'
            $RelLower = $RelPath.ToLowerInvariant()
            $ExactAllow = @('index.html', 'styles.css', 'manifest.webmanifest', 'sw.js', 'steamdeck\deck_server.py')
            $AllowedJs = $RelLower.StartsWith('js\') -and $RelLower.EndsWith('.js')
            $AllowedIcon = $RelLower.StartsWith('icons\') -and ($RelLower.EndsWith('.svg') -or $RelLower.EndsWith('.png') -or $RelLower.EndsWith('.ico'))
            if (-not ($ExactAllow -contains $RelLower -or $AllowedJs -or $AllowedIcon)) {
                Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes('Forbidden')) -ContentType 'text/plain; charset=utf-8' -StatusCode 403
                continue
            }

            $FullPath = [System.IO.Path]::GetFullPath((Join-Path $RootDir $RelPath))

            if (-not $FullPath.StartsWith($RootDir, [System.StringComparison]::OrdinalIgnoreCase)) {
                Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes('Forbidden')) -ContentType 'text/plain; charset=utf-8' -StatusCode 403
                continue
            }

            if (-not (Test-Path -LiteralPath $FullPath -PathType Leaf)) {
                Send-HttpBytes -Stream $Stream -Bytes ([System.Text.Encoding]::UTF8.GetBytes('Not Found')) -ContentType 'text/plain; charset=utf-8' -StatusCode 404
                continue
            }

            $ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
            $ctype = if ($MimeTypes.ContainsKey($ext)) { $MimeTypes[$ext] } else { 'application/octet-stream' }
            $fileBytes = [System.IO.File]::ReadAllBytes($FullPath)
            Send-HttpBytes -Stream $Stream -Bytes $fileBytes -ContentType $ctype
        } catch {
            try {
                if ($Stream) {
                    Send-HttpJson -Stream $Stream -Object @{ ok = $false; error = $_.Exception.Message } -StatusCode 500
                }
            } catch { }
        } finally {
            try { $Client.Close() } catch { }
            try { $Client.Dispose() } catch { }
        }
    }
} finally {
    if ($Listener) {
        try { $Listener.Stop() } catch { }
    }
    if ($ServerMutex) {
        try { $ServerMutex.ReleaseMutex() | Out-Null } catch { }
        try { $ServerMutex.Dispose() } catch { }
    }
}
