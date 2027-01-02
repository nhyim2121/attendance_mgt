# 빈양식을 복사해 직원처럼 적어 보고, 단추·월 바꾸기·저장 후 다시 열기를 확인한다.
param([string]$Tmp, [string]$Only = '*')
if (Get-Process POWERPNT -ErrorAction SilentlyContinue) { "PowerPoint가 열려 있어 그만둡니다. 쓰던 문서를 저장하고 닫은 뒤 다시 돌리세요."; exit 9 }
$root = Split-Path $PSScriptRoot; $a = New-Object -ComObject PowerPoint.Application; $had = $a.Presentations.Count; $bad = 0
function Ok($n, $c, $v) { if ($c) { "  OK $n" } else { "  실패 $n -> $v"; $script:bad++ } }
function Mac($p, $m, $x) { [void]$a.GetType().InvokeMember("Run", "InvokeMethod", $null, $a, (@("$($p.Name)!$m") + $x)) }
function Slot($s, $i) { # 넣을 칸: 카드면 i번째 카드, 표면 i번째 줄
  foreach ($x in $s.Shapes) { if ($x.Name -eq "카드_$i") { return @{ s = $x; t = $x.Table; card = $true } } }
  foreach ($x in $s.Shapes) { if ($x.Name -in '표_한일', '표_업무', '표_요일') { return @{ s = $x; t = $x.Table; r = $i + 1 } } } }
function Fld($q, $l) { if ($q.card) { for ($r = 1; $r -le $q.t.Rows.Count; $r++) { if ($q.t.Cell($r, 1).Shape.TextFrame.TextRange.Text -eq $l) { return $q.t.Cell($r, 2) } } }
  else { for ($c = 1; $c -le $q.t.Columns.Count; $c++) { if ($q.t.Cell(1, $c).Shape.TextFrame.TextRange.Text -eq $l) { return $q.t.Cell($q.r, $c) } } } }
function Put($s, $i, $h) { $q = Slot $s $i; foreach ($k in $h.Keys) { (Fld $q $k).Shape.TextFrame.TextRange.Text = $h[$k] } }
function Go($p, $n) { $p.Windows(1).View.GotoSlide($n); Start-Sleep -Milliseconds 250 }
function Row($p, $r) { $t = $p.Slides($p.Slides.Count).Shapes.Item('집계_주차표').Table; (1..8 | % { $t.Cell($r, $_).Shape.TextFrame.TextRange.Text }) -join ',' }
foreach ($f in Get-ChildItem "$root\빈양식\*_$($Only)_*.pptm") {
  $k = $f.BaseName.Split('_')[1]; "[$k]"; $c = "$Tmp\test_$k.pptm"; Copy-Item $f.FullName $c -Force
  $p = $a.Presentations.Open($c, 0, 0, -1); Start-Sleep -Milliseconds 800; Mac $p 'SetQuiet' @()
  Ok "빈 집계" ((Row $p 7) -eq '월 전체,중복 제외,0,0,0,0,-,-') (Row $p 7)
  Ok "연 직후 저장 묻지 않음" ($p.Saved -eq -1) $p.Saved
  Go $p 2
  Put $p.Slides(2) 1 @{ 구분 = '생산'; 업무 = '설비 점검'; 상태 = '진행중'; 진행률 = '40' }
  Put $p.Slides(2) 2 @{ 구분 = '품질'; 업무 = '검사 기준'; 상태 = '완료' }
  Put $p.Slides(2) 3 @{ 업무 = '교육 준비'; 상태 = '보류'; 진행률 = '10%' }
  $x = (Fld (Slot $p.Slides(2) 1) '업무').Shape.TextFrame.TextRange.Font
  Ok "빈칸 서식 유지" ($x.Size -le 12 -and $x.Bold -eq -1) "$($x.Size)/$($x.Bold)"
  Go $p 3; Mac $p 'CarryOver' @()
  $q = Slot $p.Slides(3) 1
  Ok "이어받기" ((Fld $q '업무').Shape.TextFrame.TextRange.Text -eq '설비 점검') ''
  if ($q.card) { $q.s.Select() } else { (Fld $q '업무').Select() }
  Mac $p 'SetPicked' @('상태', '완료'); Mac $p 'SetPicked' @('구분', '생산·기술')
  Ok "단추" (((Fld $q '진행률').Shape.TextFrame.TextRange.Text -eq '100%') -and ((Fld $q '구분').Shape.TextFrame.TextRange.Text -eq '생산·기술')) ''
  Mac $p 'AddPage' @(); Start-Sleep -Milliseconds 300
  Ok "장 추가" ($p.Slides.Count -eq 8 -and (Fld (Slot $p.Slides(4) 1) '업무').Shape.TextFrame.TextRange.Text -eq '') $p.Slides.Count
  Put $p.Slides(4) 1 @{ 구분 = '품질'; 업무 = '새 업무'; 상태 = '진행중'; 진행률 = '20' }
  $p.Slides(1).Shapes.Item('표지_정보').Table.Cell(3, 2).Shape.TextFrame.TextRange.Text = '2027.4'
  Go $p 8
  Ok "1주" ((Row $p 2) -eq '1주차,3/29 ~ 4/2,3,1,1,1,33%,50%') (Row $p 2)
  Ok "2주(추가 장 포함)" ((Row $p 3) -eq '2주차,4/5 ~ 4/9,2,1,1,0,50%,60%') (Row $p 3)
  Ok "5주차 달" ((Row $p 6) -like '5주차,4/26 ~ 4/30,0*') (Row $p 6)
  Ok "월 전체" ((Row $p 7) -eq '월 전체,중복 제외,4,2,1,1,50%,58%') (Row $p 7)
  $p.Save(); $p.Close(); $p = $a.Presentations.Open($c, -1, 0, 0)
  $s = $p.Slides(8).Shapes.Item('차트_주차').Chart; $g = $p.Slides(8).Shapes.Item('차트_구분').Chart.SeriesCollection(1)
  Ok "차트(다시 연 뒤)" ((($s.SeriesCollection(1).Values -join ',') -eq '1,1,0,0,0') -and (($s.SeriesCollection(1).XValues -join ',') -eq '1주차,2주차,3주차,4주차,5주차')) ($s.SeriesCollection(1).Values -join ',')
  Ok "구분 차트" (($g.Values | Measure-Object -Sum).Sum -eq 4) "$($g.XValues -join ',') $($g.Values -join ',')"
  $p.Slides(8).Export("$Tmp\t-$k.png", "PNG", 1169, 827); $p.Saved = -1; $p.Close()
}
if ($had -eq 0) { $a.Quit() }
"실패 $bad 건"; exit $bad
