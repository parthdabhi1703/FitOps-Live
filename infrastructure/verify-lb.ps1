param(
  [string]$BaseUrl = "http://localhost:8080",
  [int]$Requests = 20
)

$counts = @{}
Write-Host "Sending $Requests requests to $BaseUrl/api/instance ..." -ForegroundColor Cyan

for ($i = 1; $i -le $Requests; $i++) {
  try {
    $res = Invoke-RestMethod -Uri "$BaseUrl/api/instance" -TimeoutSec 5
    $id = $res.data.instanceId
    if (-not $counts.ContainsKey($id)) { $counts[$id] = 0 }
    $counts[$id]++
    Write-Host ("[{0:D2}] {1} (host={2}, pid={3})" -f $i, $id, $res.data.hostname, $res.data.pid)
  } catch {
    Write-Host ("[{0:D2}] ERROR: {1}" -f $i, $_.Exception.Message) -ForegroundColor Red
  }
}

Write-Host "`nDistribution summary:" -ForegroundColor Green
$counts.GetEnumerator() | Sort-Object Name | ForEach-Object {
  Write-Host ("  {0}: {1} requests" -f $_.Name, $_.Value)
}
