@echo off
setlocal
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0register-media.ps1"
set "RESULT=%ERRORLEVEL%"
echo.
if "%RESULT%"=="0" (
  echo File association was added successfully.
) else (
  echo File association failed. Error code: %RESULT%
)
echo.
echo You can close this window now.
pause
exit /b %RESULT%
