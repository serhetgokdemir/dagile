@echo off
setlocal
if "%~1"=="" (
    echo dagile.cmd install ^| install-local ^| update ^| refresh-launcher ^| uninstall
    exit /b 1
)
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -STA -ExecutionPolicy RemoteSigned -File "%~dp0scripts\windows\desktop.ps1" "%~1"
exit /b %ERRORLEVEL%
