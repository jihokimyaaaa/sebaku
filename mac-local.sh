#!/bin/bash

PATH="${PATH:-/usr/bin:/bin}:/opt/homebrew/bin:/usr/local/bin"
export PATH
case "$0" in */*) CDPATH='' cd "${0%/*}/" || exit 1 ;; esac

if ! command -v node >/dev/null 2>&1 ||
   ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)'; then
  printf '%s\n' 'Node.js 20 이상을 설치한 뒤 다시 실행해 주세요.' 'https://nodejs.org/en/download' >&2
  exit 1
fi

case "${1:-start}" in
  stop) exec node ./launch-local.js stop ;;
  start) ;;
  *) printf '%s\n' '콩네상점 실행 파일이나 종료 파일을 열어 주세요.' >&2; exit 1 ;;
esac

printf '%s' '사이트 열기 [Enter] · 주문 메일 설정 [Y]: '
IFS= read -r choice || exit 1

case "$choice" in
  [yY])
    if ! node --input-type=module -e "await import('nodemailer')" >/dev/null 2>&1; then
      if ! command -v npm >/dev/null 2>&1; then
        printf '%s\n' '메일 설정에 npm이 필요합니다. 공식 Node.js 설치 파일로 설치한 뒤 다시 시도해 주세요.' >&2
        exit 1
      fi
      npm install --ignore-scripts --no-fund || exit 1
    fi
    printf '%s' '발신 Gmail 주소: '
    IFS= read -r ORDER_SMTP_USER || exit 1
    printf '%s' 'Gmail 앱 비밀번호 (화면에 숨김): '
    IFS= read -rs ORDER_SMTP_PASSWORD || exit 1
    printf '\n'
    export ORDER_SMTP_USER ORDER_SMTP_PASSWORD
    node ./launch-local.js start-with-mail || exit $?
    ;;
  ''|[nN])
    node ./launch-local.js start || exit $?
    ;;
  *)
    printf '%s\n' 'Enter 또는 Y를 입력해 주세요.' >&2
    exit 1
    ;;
esac

unset ORDER_SMTP_USER ORDER_SMTP_PASSWORD BOOTSTRAP_ADMIN_ID BOOTSTRAP_ADMIN_PASSWORD
exec /usr/bin/open 'http://127.0.0.1:4173/'
