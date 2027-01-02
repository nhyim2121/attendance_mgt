Option Explicit
Public WithEvents App As PowerPoint.Application

Private Sub App_SlideSelectionChanged(ByVal SldRange As SlideRange)
  RefreshAll False
End Sub
Private Sub App_SlideShowBegin(ByVal Wn As SlideShowWindow)
  RefreshAll False
End Sub
Private Sub App_PresentationBeforeSave(ByVal Pres As Presentation, Cancel As Boolean)
  RefreshAll False
End Sub
Private Sub App_PresentationPrint(ByVal Pres As Presentation)
  RefreshAll False
End Sub
