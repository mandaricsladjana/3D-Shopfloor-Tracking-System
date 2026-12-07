<#
  SM Analytics - Shopfloor Quality - end-to-end data preparation pipeline

  01_source_extracts  ->  raw  ->  stg  ->  dw  ->  dq checks  ->  rpt views  ->  03_model_ready/*.csv  ->  Power BI

  Usage (PowerShell, from this folder):
    .\run_pipeline.ps1                                  # local SQL Server Express, Windows auth
    .\run_pipeline.ps1 -Server "localhost" -Database "SMShopfloorQuality_Demo"

  Requirements: SQL Server 2022+ (GENERATE_SERIES, UTF-8 collation) and sqlcmd.
#>
param(
    [string]$Server   = '.\SQLEXPRESS',
    [string]$Database = 'SMShopfloorQuality_Demo'
)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot

# sqlcmd: PATH first, then the default ODBC tools location
$sqlcmd = (Get-Command sqlcmd -ErrorAction SilentlyContinue).Source
if (-not $sqlcmd) { $sqlcmd = Get-ChildItem 'C:\Program Files\Microsoft SQL Server\Client SDK\ODBC' -Recurse -Filter SQLCMD.EXE -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName }
if (-not $sqlcmd) { throw 'sqlcmd not found. Install the SQL Server command-line tools.' }

# BULK INSERT reads files as the SQL Server service account, which normally cannot
# see a user profile folder; stage the extracts in a folder everyone can read.
$sourceDir = Join-Path $env:PUBLIC 'SMShopfloorQuality\source'
New-Item -ItemType Directory -Force $sourceDir | Out-Null
Copy-Item (Join-Path $root '01_source_extracts\*') $sourceDir -Force

# sqlcmd resolves $(DbName) / $(SourceDir) from environment variables (avoids -v quoting issues with paths)
$env:DbName = $Database
$env:SourceDir = $sourceDir
$steps = '00_setup.sql', '01_raw_load.sql', '02_staging.sql', '03_warehouse.sql', '04_data_quality.sql', '05_semantic_views.sql', '06_kpi_layer.sql'
foreach ($s in $steps) {
    $sw = [Diagnostics.Stopwatch]::StartNew()
    & $sqlcmd -S $Server -E -C -b -I -f 65001 -i (Join-Path $root "02_sql\$s") | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "Step $s failed (sqlcmd exit $LASTEXITCODE)" }
    '{0,-24} done in {1,5:n1}s' -f $s, $sw.Elapsed.TotalSeconds
}

# ---------- helpers ----------
$cn = New-Object System.Data.SqlClient.SqlConnection "Server=$Server;Database=$Database;Integrated Security=true;TrustServerCertificate=true"
$cn.Open()
function Invoke-Query([string]$sql) {
    $cmd = $cn.CreateCommand(); $cmd.CommandText = $sql; $cmd.CommandTimeout = 300
    $t = New-Object System.Data.DataTable; $t.Load($cmd.ExecuteReader()); return ,$t
}

# ---------- quality gate ----------
$dq = Invoke-Query 'SELECT layer, check_name, expected, actual, status FROM dq.check_result ORDER BY check_id'
$dq | Format-Table -AutoSize | Out-Host
$dq | Export-Csv (Join-Path $root '04_validation\dq_check_results.csv') -NoTypeInformation -Encoding UTF8
$failed = @($dq | Where-Object status -eq 'FAIL')
if ($failed.Count) { $cn.Close(); throw "$($failed.Count) data-quality check(s) failed - model-ready files were not exported." }

# ---------- export the semantic layer ----------
$inv = [Globalization.CultureInfo]::InvariantCulture
$outDir = Join-Path $root '03_model_ready'
New-Item -ItemType Directory -Force $outDir | Out-Null
$utf8 = New-Object Text.UTF8Encoding $false
function Format-Cell($v) {
    if ($v -is [DBNull] -or $null -eq $v) { return '' }
    if ($v -is [datetime]) { return $v.ToString('yyyy-MM-dd') }
    if ($v -is [decimal] -or $v -is [double]) {
        $s = ([decimal]$v).ToString('0.#####', $inv); return $s
    }
    $s = [string]$v
    if ($s -match '[",\r\n]') { return '"' + $s.Replace('"', '""') + '"' }
    return $s
}
$views = 'Line', 'Issue', 'Category', 'Shift', 'Production', 'DefectDetail', 'Complaints', 'CorrectiveActions', 'EightD'
$order = @{ Line = 'LineID'; Issue = 'IssueCode'; Category = 'SortOrder'; Shift = 'SortOrder'; Production = 'LineID, [Date], ShiftID'
            DefectDetail = '[Date], ShiftID, IssueCode'; Complaints = '[Date], ComplaintID'; CorrectiveActions = 'Opened, CAID'; EightD = 'EightDID' }
foreach ($v in $views) {
    $t = Invoke-Query "SELECT * FROM rpt.[$v] ORDER BY $($order[$v])"
    $sb = New-Object Text.StringBuilder
    [void]$sb.AppendLine((($t.Columns | ForEach-Object ColumnName) -join ','))
    foreach ($r in $t.Rows) { [void]$sb.AppendLine((($r.ItemArray | ForEach-Object { Format-Cell $_ }) -join ',')) }
    [IO.File]::WriteAllText((Join-Path $outDir "$v.csv"), $sb.ToString(), $utf8)
    '{0,-20} {1,6} rows -> 03_model_ready\{0}.csv' -f $v, $t.Rows.Count
}
$cn.Close()

# ---------- reconcile against the files the Power BI model loads ----------
$pbiData = Join-Path $root '..\data'
if (Test-Path $pbiData) {
    $rec = foreach ($v in $views) {
        $a = Import-Csv (Join-Path $outDir "$v.csv"); $b = Import-Csv (Join-Path $pbiData "$v.csv")
        $cols = $b[0].PSObject.Properties.Name
        $mismatch = 0
        $key = { param($row) ($cols | ForEach-Object { $x = $row.$_; $d = 0.0; if ([double]::TryParse($x, [Globalization.NumberStyles]::Float, $inv, [ref]$d)) { [math]::Round($d, 4).ToString($inv) } else { $x } }) -join '|' }
        $setA = @{}; foreach ($r in $a) { $setA[(& $key $r)] = 1 }
        foreach ($r in $b) { if (-not $setA.ContainsKey((& $key $r))) { $mismatch++ } }
        [pscustomobject]@{ Table = $v; SqlRows = $a.Count; PowerBiRows = $b.Count; RowsNotMatched = $mismatch; Status = if ($a.Count -eq $b.Count -and $mismatch -eq 0) { 'IDENTICAL' } else { 'DIFFERENT' } }
    }
    $rec | Format-Table -AutoSize | Out-Host
    $rec | Export-Csv (Join-Path $root '04_validation\reconciliation_sql_vs_powerbi.csv') -NoTypeInformation -Encoding UTF8
}
"Pipeline finished. Database [$Database] on $Server - model-ready files in $outDir"
