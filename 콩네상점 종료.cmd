@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1

if not exist "launch-local.js" (
  echo ZIP 파일을 모두 풀고 이 파일을 다시 실행해 주세요.
  goto failed
)
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js 20 이상을 설치한 뒤 다시 실행해 주세요.
  echo https://nodejs.org/en/download
  goto failed
)

node.exe "launch-local.js" stop
set "shutdownStatus=%errorlevel%"
pause
popd
exit /b %shutdownStatus%

:failed
pause
popd
exit /b 1
