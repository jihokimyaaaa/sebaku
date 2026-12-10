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

node.exe "launch-local.js"
if errorlevel 1 goto failed
set "ORDER_SMTP_USER="
set "ORDER_SMTP_PASSWORD="
set "BOOTSTRAP_ADMIN_ID="
set "BOOTSTRAP_ADMIN_PASSWORD="
start "" "http://127.0.0.1:4173/"
if errorlevel 1 (
  echo 브라우저 주소창에 http://127.0.0.1:4173/ 을 입력해 주세요.
  goto failed
)
popd
exit /b 0

:failed
pause
popd
exit /b 1
