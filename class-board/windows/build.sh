#!/bin/sh
# 윈도우 프로그램 만들기: sh build.sh <.NET Framework 4.8 참조 폴더> <만들 파일>
set -e
cd "$(dirname "$0")"
R="$1"; OUT="${2:-우리반알림판.exe}"
mcs -nologo -nostdlib -noconfig -langversion:7 -target:winexe -optimize+ -codepage:utf8 -out:"$OUT" -win32icon:app.ico \
  -r:"$R/mscorlib.dll" -r:"$R/System.dll" -r:"$R/System.Core.dll" -r:"$R/System.Drawing.dll" -r:"$R/System.Windows.Forms.dll" -r:"$R/System.Web.Extensions.dll" -r:QRCoder.dll \
  -resource:Jua.ttf,Jua.ttf -resource:QRCoder.dll,QRCoder.dll -resource:app.ico,app.ico *.cs
