#!/bin/sh

case "$0" in */*) CDPATH='' cd "${0%/*}/" || exit 1 ;; esac
exec /bin/bash ./mac-local.sh start
