; Kịch bản đóng gói bộ cài đặt Windows NSIS-3 Unicode cho Koh Ecosystem (Koh OS.exe + 16 Koh *.exe)
Unicode True
!include "MUI2.nsh"

Name "Koh Ecosystem 1.1.0"
OutFile "Koh-Ecosystem-Setup-1.1.0.exe"
InstallDir "$LOCALAPPDATA\Koh Ecosystem"
RequestExecutionLevel user
SetCompressor /SOLID lzma

!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Vietnamese"

Section "Cài đặt Koh Ecosystem" SecMain
  SetOutPath "$INSTDIR"
  File /r "stage\*.*"
  WriteUninstaller "$INSTDIR\Go-cai-dat.exe"
  CreateDirectory "$SMPROGRAMS\Koh Ecosystem"
  CreateShortCut "$SMPROGRAMS\Koh Ecosystem\Koh Ecosystem.lnk" "$INSTDIR\Koh OS.exe"
  CreateShortCut "$SMPROGRAMS\Koh Ecosystem\Gỡ cài đặt.lnk" "$INSTDIR\Go-cai-dat.exe"
  CreateShortCut "$DESKTOP\Koh Ecosystem.lnk" "$INSTDIR\Koh OS.exe"
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\Koh Ecosystem.lnk"
  RMDir /r "$SMPROGRAMS\Koh Ecosystem"
  RMDir /r "$INSTDIR"
SectionEnd
