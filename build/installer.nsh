!macro customHeader
  !define MUI_LANGDLL_DEFAULT "SimpChinese"
!macroend

!macro customInstall
  FileOpen $0 "$INSTDIR\language.txt" w
  StrCmp $LANGUAGE "2052" lang_zh lang_en
lang_zh:
  FileWrite $0 "zh-CN"
  Goto lang_done
lang_en:
  FileWrite $0 "en-US"
lang_done:
  FileClose $0
!macroend

!macro customUnInstall
  StrCmp $LANGUAGE "2052" uninst_lang_zh uninst_lang_en
uninst_lang_zh:
  DetailPrint "正在移除媒体文件关联..."
  Goto uninst_lang_done
uninst_lang_en:
  DetailPrint "Removing media file association..."
uninst_lang_done:
  ExecWait '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\unregister-media.ps1"'
!macroend
