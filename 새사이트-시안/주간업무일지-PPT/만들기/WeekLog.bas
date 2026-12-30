Option Explicit
' 주간업무일지 자동 집계. 주차 장의 표·카드를 읽어 마지막 장(통계)의 숫자·표·차트를 채운다.
' 도형 이름으로 찾는다: WK1~WK5(주차 제목), 기간, 주_*(그 주 숫자), 합_*(월 숫자), 집계_주차표, 차트_*

Private Type Rec
  wk As Long
  cat As String
  task As String
  st As String
  pct As Double
  due As String
End Type

Private Hook As AppHook
Private Busy As Boolean
Private LastSig As String
Public Quiet As Boolean   ' 시험할 때 안내창을 띄우지 않는다

Public Sub RibbonLoad(ribbon As IRibbonUI)
  HookOn
  RefreshAll True
End Sub

Private Sub HookOn()
  If Hook Is Nothing Then
    Set Hook = New AppHook
    Set Hook.App = Application
  End If
End Sub

Public Sub BtnRefresh(control As IRibbonControl)
  HookOn
  LastSig = ""
  RefreshAll False
  Dim s As Slide
  Set s = StatSlide(ActivePresentation)
  If Not s Is Nothing Then ActiveWindow.View.GotoSlide s.SlideIndex
End Sub

Public Sub BtnField(control As IRibbonControl)
  Dim a
  HookOn
  a = Split(control.Tag, "|")
  SetPicked CStr(a(0)), CStr(a(1))
End Sub

Public Sub BtnCarry(control As IRibbonControl)
  HookOn
  CarryOver
End Sub

Public Sub BtnAddPage(control As IRibbonControl)
  HookOn
  AddPage
End Sub

Private Sub Say(ByVal msg As String)
  If Not Quiet Then MsgBox msg, vbInformation, "주간업무일지"
End Sub

Public Sub SetQuiet()
  Quiet = True
End Sub

' 지금 앞에 있는 문서가 이 일지일 때만 단추가 움직인다 (다른 PPT는 건드리지 않음)
Private Function Mine() As Boolean
  On Error Resume Next
  Mine = Not StatSlide(ActivePresentation) Is Nothing
End Function

Public Sub RefreshNow()
  LastSig = ""
  RefreshAll False
End Sub

' ---------------------------------------------------------------- 찾기
Private Function Sq(ByVal s As String) As String
  s = Replace(Replace(Replace(Replace(s, " ", ""), vbCr, ""), vbLf, ""), vbTab, "")
  Sq = Replace(Replace(s, Chr(11), ""), ChrW(160), "")
End Function

Private Function OurPres() As Presentation
  Dim p As Presentation
  On Error Resume Next
  Set p = ActivePresentation
  If Not p Is Nothing Then If Not StatSlide(p) Is Nothing Then Set OurPres = p: Exit Function
  For Each p In Presentations
    If Not StatSlide(p) Is Nothing Then Set OurPres = p: Exit Function
  Next
End Function

Private Function Sh(s As Slide, nm As String) As Shape
  Dim x As Shape
  For Each x In s.Shapes
    If x.Name = nm Then Set Sh = x: Exit Function
  Next
End Function

Private Function StatSlide(p As Presentation) As Slide
  Dim i As Long
  For i = p.Slides.Count To 1 Step -1
    If Not Sh(p.Slides(i), "집계_주차표") Is Nothing Then Set StatSlide = p.Slides(i): Exit Function
  Next
End Function

Private Function WeekOf(s As Slide) As Long
  Dim x As Shape
  For Each x In s.Shapes
    If x.Name Like "WK#" Then WeekOf = CLng(Mid(x.Name, 3)): Exit Function
  Next
End Function

Private Function CT(t As Table, r As Long, c As Long) As String
  CT = Trim(Replace(t.Cell(r, c).Shape.TextFrame.TextRange.Text, vbCr, " "))
End Function

Private Function IsCard(t As Table) As Boolean
  If t.Columns.Count = 2 Then IsCard = (Sq(CT(t, 1, 1)) = "구분")
End Function

Private Function ColOf(t As Table, label As String) As Long
  Dim c As Long
  For c = 1 To t.Columns.Count
    If Sq(CT(t, 1, c)) = Sq(label) Then ColOf = c: Exit Function
  Next
End Function

Private Function IsEntry(t As Table) As Boolean
  If IsCard(t) Then
    IsEntry = True
  Else
    IsEntry = (ColOf(t, "업무") > 0 And ColOf(t, "상태") > 0)
  End If
End Function

Private Function SlotCount(t As Table) As Long
  If IsCard(t) Then SlotCount = 1 Else SlotCount = t.Rows.Count - 1
End Function

Private Function Field(t As Table, ByVal slot As Long, label As String) As Cell
  Dim i As Long
  If IsCard(t) Then
    For i = 1 To t.Rows.Count
      If Sq(CT(t, i, 1)) = Sq(label) Then Set Field = t.Cell(i, 2): Exit Function
    Next
  Else
    i = ColOf(t, label)
    If i > 0 Then Set Field = t.Cell(slot + 1, i)
  End If
End Function

Private Function FT(t As Table, ByVal slot As Long, label As String) As String
  Dim c As Cell
  Set c = Field(t, slot, label)
  If Not c Is Nothing Then FT = Trim(Replace(c.Shape.TextFrame.TextRange.Text, vbCr, " "))
End Function

Private Sub PutCell(c As Cell, ByVal v As String)
  If c Is Nothing Then Exit Sub
  If c.Shape.TextFrame.TextRange.Text <> v Then c.Shape.TextFrame.TextRange.Text = v
End Sub

Private Sub PutText(s As Slide, nm As String, ByVal v As String)
  Dim x As Shape
  Set x = Sh(s, nm)
  If x Is Nothing Then Exit Sub
  If x.TextFrame.TextRange.Text <> v Then x.TextFrame.TextRange.Text = v
End Sub

' ---------------------------------------------------------------- 상태·진행률 읽기
Private Function NormSt(ByVal s As String, ByVal pct As Double) As String
  s = Sq(s)
  If InStr(s, "보류") > 0 Or InStr(s, "취소") > 0 Or InStr(s, "중단") > 0 Then
    NormSt = "보류"
  ElseIf InStr(s, "완료") > 0 And InStr(s, "미완료") = 0 Then
    NormSt = "완료"
  ElseIf s = "" And pct >= 100 Then
    NormSt = "완료"
  Else
    NormSt = "진행중"
  End If
End Function

Private Function PctOf(ByVal s As String) As Double
  PctOf = Val(Replace(Sq(s), "%", ""))
  If PctOf < 0 Then PctOf = 0
  If PctOf > 100 Then PctOf = 100
End Function

Private Function StColor(s As String) As Long
  Select Case s
    Case "완료": StColor = RGB(21, 128, 61)
    Case "보류": StColor = RGB(180, 83, 9)
    Case Else: StColor = RGB(37, 99, 235)
  End Select
End Function

' ---------------------------------------------------------------- 대상 월 → 주차 (목요일이 든 달 기준)
Private Function MonthStart(p As Presentation) As Date
  Dim x As Shape, s As String, i As Long, r As Long, a(1) As Long, k As Long, num As String, ch As String
  MonthStart = DateSerial(Year(Date), Month(Date), 1)
  Set x = Sh(p.Slides(1), "표지_정보")
  If x Is Nothing Then Exit Function
  For r = 1 To x.Table.Rows.Count
    If Sq(CT(x.Table, r, 1)) = "대상월" Then s = CT(x.Table, r, 2) & " "
  Next
  For i = 1 To Len(s)
    ch = Mid(s, i, 1)
    If ch >= "0" And ch <= "9" Then
      num = num & ch
    ElseIf num <> "" Then
      If k < 2 Then a(k) = CLng(Left(num, 4)): k = k + 1
      num = ""
    End If
  Next
  If k = 1 Then a(1) = a(0): a(0) = Year(Date)
  If a(0) < 100 Then a(0) = a(0) + 2000
  If k > 0 And a(1) >= 1 And a(1) <= 12 Then MonthStart = DateSerial(a(0), a(1), 1)
End Function

Private Function WeekMon(m As Date, ByVal n As Long) As Date
  Dim thu As Date
  thu = m + ((4 - Weekday(m, vbMonday) + 7) Mod 7)
  WeekMon = thu - 3 + 7 * (n - 1)
End Function

Private Function Span(d As Date) As String
  Span = Month(d) & "/" & Day(d) & " ~ " & Month(d + 4) & "/" & Day(d + 4)
End Function

' ---------------------------------------------------------------- 집계
Public Sub RefreshAll(ByVal onLoad As Boolean)
  Dim p As Presentation, was As Long
  If Busy Then Exit Sub
  Busy = True
  On Error GoTo done
  Set p = OurPres()
  If Not p Is Nothing Then
    was = p.Saved
    Work p
    If onLoad And was Then p.Saved = msoTrue
  End If
done:
  Busy = False
End Sub

Private Sub Work(p As Presentation)
  Dim rs() As Rec, n As Long, s As Slide, x As Shape, t As Table, w As Long, i As Long, k As Long, j As Long
  Dim r As Rec, sig As String, c As Cell, st As Slide, m As Date, hasW(1 To 9) As Boolean, nW As Long
  ReDim rs(1 To 1)
  m = MonthStart(p)
  sig = p.FullName & "|" & Format(m, "yyyymm") & "|" & p.Slides.Count
  For Each s In p.Slides
    w = WeekOf(s)
    If w > 0 Then
      For Each x In s.Shapes
        If x.HasTable Then
          Set t = x.Table
          If IsEntry(t) Then
            For i = 1 To SlotCount(t)
              r.task = FT(t, i, "업무")
              If r.task <> "" Then
                r.wk = w
                r.cat = FT(t, i, "구분")
                If r.cat = "" Then r.cat = "기타"
                r.pct = PctOf(FT(t, i, "진행률"))
                r.st = NormSt(FT(t, i, "상태"), r.pct)
                If r.st = "완료" Then r.pct = 100
                r.due = FT(t, i, "기한")
                Set c = Field(t, i, "상태")
                If c.Shape.TextFrame.TextRange.Font.Color.RGB <> StColor(r.st) Then c.Shape.TextFrame.TextRange.Font.Color.RGB = StColor(r.st)
                hasW(w) = True
                ' 같은 주에 같은 업무를 두 번 적으면 한 건 (나중 것)
                k = 0
                For j = 1 To n
                  If rs(j).wk = w And LCase(Sq(rs(j).task)) = LCase(Sq(r.task)) Then k = j
                Next
                If k = 0 Then n = n + 1: ReDim Preserve rs(1 To n): k = n
                rs(k) = r
                sig = sig & "|" & w & "/" & r.cat & "/" & r.task & "/" & r.st & "/" & r.pct
              End If
            Next
          End If
        End If
      Next
    End If
  Next
  If sig = LastSig Then Exit Sub

  nW = 4
  If Month(WeekMon(m, 5) + 3) = Month(m) Or hasW(5) Then nW = 5

  Dim cn(1 To 5, 1 To 3) As Long, ps(1 To 5) As Double, tot(1 To 5) As Long
  For i = 1 To n
    w = rs(i).wk
    If w <= 5 Then
      cn(w, StIdx(rs(i).st)) = cn(w, StIdx(rs(i).st)) + 1
      ps(w) = ps(w) + rs(i).pct
      tot(w) = tot(w) + 1
    End If
  Next

  ' 월 전체: 여러 주에 걸친 같은 업무는 한 건, 가장 뒤 주의 상태로
  Dim us() As Rec, nu As Long, uc(1 To 3) As Long, up As Double
  ReDim us(1 To 1)
  For i = 1 To n
    k = 0
    For j = 1 To nu
      If LCase(Sq(us(j).task)) = LCase(Sq(rs(i).task)) Then k = j
    Next
    If k = 0 Then
      nu = nu + 1: ReDim Preserve us(1 To nu): us(nu) = rs(i)
    ElseIf rs(i).wk >= us(k).wk Then
      us(k) = rs(i)
    End If
  Next
  For i = 1 To nu
    uc(StIdx(us(i).st)) = uc(StIdx(us(i).st)) + 1
    up = up + us(i).pct
  Next

  ' 주차 장
  For Each s In p.Slides
    w = WeekOf(s)
    If w >= 1 And w <= 5 Then
      If w <= nW Then
        PutText s, "기간", Span(WeekMon(m, w))
        PutText s, "다음기간", Span(WeekMon(m, w + 1))
      Else
        PutText s, "기간", "이 달은 4주까지입니다"
        PutText s, "다음기간", ""
      End If
      s.SlideShowTransition.Hidden = IIf(w <= nW, msoFalse, msoTrue)
      Kpi s, "주_", tot(w), cn(w, 1), cn(w, 2), cn(w, 3), ps(w)
    End If
  Next

  ' 통계 장
  Set st = StatSlide(p)
  Kpi st, "합_", nu, uc(1), uc(2), uc(3), up
  PutText st, "집계_월", Year(m) & "년 " & Month(m) & "월"
  Set t = Sh(st, "집계_주차표").Table
  For w = 1 To 5
    If w <= nW Then
      RowOut t, w + 1, w & "주차", Span(WeekMon(m, w)), tot(w), cn(w, 1), cn(w, 2), cn(w, 3), ps(w)
    Else
      For i = 1 To t.Columns.Count
        PutCell t.Cell(w + 1, i), "-"
      Next
    End If
  Next
  RowOut t, 7, "월 전체", "중복 제외", nu, uc(1), uc(2), uc(3), up

  Charts st, nW, cn, ps, tot, us, nu, uc
  PutText st, "집계_안내", "마지막 집계 " & Format(Now, "yyyy-mm-dd hh:nn") & "  ·  " & Who(p)
  LastSig = sig
End Sub

Private Function Who(p As Presentation) As String
  Dim x As Shape, r As Long, v As String
  Set x = Sh(p.Slides(1), "표지_정보")
  If x Is Nothing Then Exit Function
  For r = 1 To x.Table.Rows.Count
    If Sq(CT(x.Table, r, 1)) <> "대상월" Then
      v = CT(x.Table, r, 2)
      If v <> "" Then Who = Trim(Who & " " & v)
    End If
  Next
  If Who = "" Then Who = "표지에 부서·이름을 적어 주세요"
End Function

Private Function StIdx(s As String) As Long
  StIdx = IIf(s = "완료", 1, IIf(s = "보류", 3, 2))
End Function

Private Function Rate(ByVal a As Double, ByVal b As Double) As String
  If b = 0 Then Rate = "-" Else Rate = Int(a / b + 0.5) & "%"
End Function

Private Sub Kpi(s As Slide, pre As String, ByVal n As Long, ByVal a As Long, ByVal b As Long, ByVal c As Long, ByVal ps As Double)
  PutText s, pre & "전체", CStr(n)
  PutText s, pre & "완료", CStr(a)
  PutText s, pre & "진행중", CStr(b)
  PutText s, pre & "보류", CStr(c)
  PutText s, pre & "완료율", Rate(a * 100#, n)
  PutText s, pre & "평균", Rate(ps, n)
End Sub

Private Sub RowOut(t As Table, ByVal r As Long, a As String, b As String, ByVal n As Long, ByVal c1 As Long, ByVal c2 As Long, ByVal c3 As Long, ByVal ps As Double)
  PutCell t.Cell(r, 1), a
  PutCell t.Cell(r, 2), b
  PutCell t.Cell(r, 3), CStr(n)
  PutCell t.Cell(r, 4), CStr(c1)
  PutCell t.Cell(r, 5), CStr(c2)
  PutCell t.Cell(r, 6), CStr(c3)
  PutCell t.Cell(r, 7), Rate(c1 * 100#, n)
  PutCell t.Cell(r, 8), Rate(ps, n)
End Sub

' 축 이름은 Variant 배열로 넣어야 남는다 (String 배열이면 빈칸이 된다)
Private Function Vars(xs() As String) As Variant
  Dim v() As Variant, i As Long
  ReDim v(LBound(xs) To UBound(xs))
  For i = LBound(xs) To UBound(xs): v(i) = xs(i): Next
  Vars = v
End Function

Private Sub Charts(st As Slide, ByVal nW As Long, cn() As Long, ps() As Double, tot() As Long, us() As Rec, ByVal nu As Long, uc() As Long)
  Dim x As Shape, i As Long, k As Long, j As Long, xs() As String, v() As Double, ch As Object
  ReDim xs(0 To nW - 1)
  For i = 1 To nW: xs(i - 1) = i & "주차": Next

  Set x = Sh(st, "차트_주차")
  If Not x Is Nothing Then
    For k = 1 To 3
      ReDim v(0 To nW - 1)
      For i = 1 To nW: v(i - 1) = cn(i, k): Next
      x.Chart.SeriesCollection(k).Values = v
      x.Chart.SeriesCollection(k).XValues = Vars(xs)
    Next
  End If

  Set x = Sh(st, "차트_진행률")
  If Not x Is Nothing Then
    ReDim v(0 To nW - 1)
    For i = 1 To nW
      If tot(i) > 0 Then v(i - 1) = Int(ps(i) / tot(i) + 0.5)
    Next
    x.Chart.SeriesCollection(1).Values = v
    x.Chart.SeriesCollection(1).XValues = Vars(xs)
  End If

  Set x = Sh(st, "차트_상태")
  If Not x Is Nothing Then
    ReDim v(0 To 2)
    For i = 1 To 3: v(i - 1) = uc(i): Next
    x.Chart.SeriesCollection(1).Values = v
  End If

  ' 구분별: 많은 순 7개, 나머지는 '그 밖'
  Set x = Sh(st, "차트_구분")
  If x Is Nothing Then Exit Sub
  Dim cs() As String, cv() As Double, nc As Long, ts As String, tv As Double
  ReDim cs(0 To 0): ReDim cv(0 To 0)
  cs(0) = "업무 없음"
  For i = 1 To nu
    k = -1
    For j = 0 To nc - 1
      If Sq(cs(j)) = Sq(us(i).cat) Then k = j
    Next
    If k < 0 Then
      k = nc: nc = nc + 1
      ReDim Preserve cs(0 To nc - 1): ReDim Preserve cv(0 To nc - 1)
      cs(k) = us(i).cat
    End If
    cv(k) = cv(k) + 1
  Next
  For i = 0 To nc - 2
    For j = i + 1 To nc - 1
      If cv(j) > cv(i) Then ts = cs(i): cs(i) = cs(j): cs(j) = ts: tv = cv(i): cv(i) = cv(j): cv(j) = tv
    Next
  Next
  If nc > 8 Then
    For j = 8 To nc - 1: cv(7) = cv(7) + cv(j): Next
    cs(7) = "그 밖"
    ReDim Preserve cs(0 To 7): ReDim Preserve cv(0 To 7)
  End If
  x.Chart.SeriesCollection(1).Values = cv
  x.Chart.SeriesCollection(1).XValues = Vars(cs)
End Sub

' ---------------------------------------------------------------- 단추
Private Function PickedSlot(t As Table) As Long
  Dim r As Long, c As Long
  If IsCard(t) Then PickedSlot = 1: Exit Function
  For r = 2 To t.Rows.Count
    For c = 1 To t.Columns.Count
      If t.Cell(r, c).Selected Then PickedSlot = r - 1: Exit Function
    Next
  Next
End Function

Public Sub SetPicked(label As String, v As String)
  Dim t As Table, k As Long
  If Not Mine() Then Exit Sub
  On Error Resume Next
  Set t = ActiveWindow.Selection.ShapeRange(1).Table
  On Error GoTo 0
  If Not t Is Nothing Then If IsEntry(t) Then k = PickedSlot(t)
  If k = 0 Then Say "먼저 업무를 적은 칸을 눌러 주세요.": Exit Sub
  PutCell Field(t, k, label), v
  If label = "상태" Then
    Field(t, k, label).Shape.TextFrame.TextRange.Font.Color.RGB = StColor(v)
    If v = "완료" Then PutCell Field(t, k, "진행률"), "100%"
  End If
End Sub

Private Function CurSlide() As Slide
  On Error Resume Next
  Set CurSlide = ActiveWindow.View.Slide
End Function

Private Function HasTask(p As Presentation, ByVal w As Long, task As String) As Boolean
  Dim s As Slide, x As Shape, i As Long
  For Each s In p.Slides
    If WeekOf(s) = w Then
      For Each x In s.Shapes
        If x.HasTable Then
          If IsEntry(x.Table) Then
            For i = 1 To SlotCount(x.Table)
              If LCase(Sq(FT(x.Table, i, "업무"))) = LCase(Sq(task)) Then HasTask = True: Exit Function
            Next
          End If
        End If
      Next
    End If
  Next
End Function

Private Function PutEmpty(p As Presentation, ByVal w As Long, src As Table, ByVal si As Long) As Boolean
  Dim s As Slide, x As Shape, i As Long, f, c As Cell
  For Each s In p.Slides
    If WeekOf(s) = w Then
      For Each x In s.Shapes
        If x.HasTable Then
          If IsEntry(x.Table) Then
            For i = 1 To SlotCount(x.Table)
              If FT(x.Table, i, "업무") = "" Then
                For Each f In Array("구분", "업무", "상태", "진행률", "기한")
                  Set c = Field(x.Table, i, CStr(f))
                  PutCell c, FT(src, si, CStr(f))
                Next
                PutEmpty = True
                Exit Function
              End If
            Next
          End If
        End If
      Next
    End If
  Next
End Function

Public Sub CarryOver()
  Dim p As Presentation, cur As Slide, s As Slide, x As Shape, w As Long, i As Long, n As Long, miss As Long, task As String
  If Not Mine() Then Exit Sub
  Set p = ActivePresentation
  Set cur = CurSlide()
  If Not cur Is Nothing Then w = WeekOf(cur)
  If w < 2 Then Say "2주차부터 쓸 수 있습니다. 이어받을 주차 장을 먼저 눌러 주세요.": Exit Sub
  For Each s In p.Slides
    If WeekOf(s) = w - 1 Then
      For Each x In s.Shapes
        If x.HasTable Then
          If IsEntry(x.Table) Then
            For i = 1 To SlotCount(x.Table)
              task = FT(x.Table, i, "업무")
              If task <> "" Then
                If NormSt(FT(x.Table, i, "상태"), PctOf(FT(x.Table, i, "진행률"))) = "진행중" And Not HasTask(p, w, task) Then
                  If PutEmpty(p, w, x.Table, i) Then n = n + 1 Else miss = miss + 1
                End If
              End If
            Next
          End If
        End If
      Next
    End If
  Next
  RefreshAll False
  If miss > 0 Then Say miss & "건은 빈칸이 없어 못 넣었습니다. [장 추가] 후 다시 눌러 주세요."
End Sub

Public Sub AddPage()
  Dim cur As Slide, d As Slide, x As Shape, i As Long, r As Long, c As Long
  If Not Mine() Then Exit Sub
  Set cur = CurSlide()
  If Not cur Is Nothing Then i = WeekOf(cur)
  If i = 0 Then Say "장을 늘릴 주차를 먼저 눌러 주세요.": Exit Sub
  Set d = cur.Duplicate()(1)
  For Each x In d.Shapes
    If x.HasTable Then
      For r = 1 To x.Table.Rows.Count
        For c = 1 To x.Table.Columns.Count
          If IsCard(x.Table) Then
            If c = 2 Then PutCell x.Table.Cell(r, c), ""
          ElseIf r > 1 Then
            PutCell x.Table.Cell(r, c), ""
          End If
        Next
      Next
    End If
    If x.Name Like "적기_*" Then x.TextFrame.TextRange.Text = ""
  Next
  ActiveWindow.View.GotoSlide d.SlideIndex
End Sub
