@echo off
setlocal

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop-stack.ps1" %*
exit /b %ERRORLEVEL%
