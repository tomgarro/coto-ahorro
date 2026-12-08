@echo off
chcp 65001 >nul
title Coto Ahorro - instalar
echo.
echo   Coto Ahorro
echo   ------------
echo   1. Se abre Chrome en la pagina de extensiones.
echo   2. Activa "Modo de desarrollador" (arriba a la derecha).
echo   3. Toca "Cargar descomprimida" y elegi esta carpeta:
echo      %~dp0
echo.
echo   (La ruta ya quedo copiada: pegala con Ctrl+V en la ventana de carpetas.)
echo.
echo|set /p="%~dp0"| clip
start "" chrome "chrome://extensions/"
if errorlevel 1 start "" "chrome://extensions/"
explorer "%~dp0"
pause
