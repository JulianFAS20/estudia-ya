@echo off
rem ============================================================
rem  Estudia Ya - inicia la app con Docker Compose.
rem  Al cerrar esta ventana, presionar Q o Ctrl+C se detiene la
rem  app y se eliminan sus contenedores e imagenes.
rem  El progreso de estudio (volumen de datos) se conserva.
rem ============================================================
chcp 65001 >nul
title Estudia Ya
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-local.ps1"
set EXITCODE=%ERRORLEVEL%
if not "%EXITCODE%"=="0" (
  echo.
  echo La aplicacion termino con errores. Revisa los mensajes de arriba.
  pause
)
exit /b %EXITCODE%
