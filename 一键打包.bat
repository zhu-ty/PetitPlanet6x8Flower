@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0pack.ps1"
if errorlevel 1 (
  echo.
  echo [!] 打包失败，请把上面的报错发给我。
)
echo.
echo 按任意键关闭窗口……
pause >nul

endlocal
