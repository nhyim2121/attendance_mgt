# 작성예시를 PowerPoint로 열어 매크로 집계를 돌리고 저장 + 그림 뽑기. 같은 자리에서 빈양식도 열어 확인한다.
param([switch]$Blank)
if (Get-Process POWERPNT -ErrorAction SilentlyContinue) { "PowerPoint가 열려 있어 그만둡니다. 쓰던 문서를 저장하고 닫은 뒤 다시 돌리세요."; exit 9 }
$root = Split-Path $PSScriptRoot
$a = New-Object -ComObject PowerPoint.Application
$had = $a.Presentations.Count
$img = "$root\미리보기"; New-Item -ItemType Directory -Force $img | Out-Null
$dir = if ($Blank) { "빈양식" } else { "작성예시" }
foreach ($f in Get-ChildItem "$root\$dir\*.pptm") {
  $k = $f.BaseName.Split('_')[1]
  $p = $a.Presentations.Open($f.FullName, 0, 0, 0)
  [void]$a.GetType().InvokeMember('Run', 'InvokeMethod', $null, $a, @("$($p.Name)!RefreshNow"))
  $st = $p.Slides(7).Shapes
  "$k | $($st.Item('집계_안내').TextFrame.TextRange.Text) | " + ((2..7 | % { $r = $_; (1..8 | % { $st.Item('집계_주차표').Table.Cell($r, $_).Shape.TextFrame.TextRange.Text }) -join ',' }) -join ' / ')
  if (-not $Blank) {
    foreach ($n in 1, 2, 7) { $p.Slides($n).Export("$img\$k-$n.png", "PNG", 1754, 1240) }
    $p.Save()
  } else { $p.Slides(2).Export("$img\$k-빈.png", "PNG", 1754, 1240) }
  $p.Saved = -1; $p.Close()
}
if ($had -eq 0) { $a.Quit() }
