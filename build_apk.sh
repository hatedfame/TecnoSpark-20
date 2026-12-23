#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

python3 build.py

if [ -d /usr/lib/jvm/java-17-openjdk-amd64 ]; then
  export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-17-openjdk-amd64}"
fi
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"

cd src/android-loader
./gradlew assembleDebug
cp app/build/outputs/apk/debug/app-debug.apk ../../build/puui-loader.apk

echo "Готово: build/puui-loader.apk"
