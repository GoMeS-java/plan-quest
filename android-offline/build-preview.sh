#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
SDK=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}
: "${SDK:?Android SDK is required}"
TOOLS="$SDK/build-tools/35.0.0"; PLATFORM="$SDK/platforms/android-35/android.jar"
for f in "$TOOLS/aapt2" "$TOOLS/d8" "$TOOLS/zipalign" "$TOOLS/apksigner" "$PLATFORM"; do test -e "$f" || { echo "Missing Android SDK component: $f"; exit 1; }; done
python tools/build_awakening_offline.py
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
mkdir -p "$work/res/drawable" "$work/assets/game" "$work/classes" "$work/dex" "$work/gen" android-offline/out
cp -R android-offline/app/src/main/res/. "$work/res/"
cp awakening-offline-preview/icon-192.png "$work/res/drawable/icon.png"
cp -R awakening-offline-preview/. "$work/assets/game/"
"$TOOLS/aapt2" compile --dir "$work/res" -o "$work/res.zip"
"$TOOLS/aapt2" link -I "$PLATFORM" --manifest android-offline/app/src/main/AndroidManifest.xml --java "$work/gen" -A "$work/assets" -o "$work/base.apk" "$work/res.zip"
javac -source 8 -target 8 -encoding UTF-8 -classpath "$PLATFORM" -d "$work/classes" $(find android-offline/app/src/main/java "$work/gen" -name '*.java')
jar cf "$work/classes.jar" -C "$work/classes" .
"$TOOLS/d8" --lib "$PLATFORM" --min-api 26 --output "$work/dex" "$work/classes.jar"
(cd "$work/dex" && zip -q "$work/base.apk" classes.dex)
"$TOOLS/zipalign" -f 4 "$work/base.apk" "$work/aligned.apk"
# Deliberately ephemeral preview signer; never use for real profile or production updates.
keytool -genkeypair -keystore "$work/preview.jks" -alias preview -keyalg RSA -keysize 2048 -validity 365 -storepass android -keypass android -dname 'CN=Vkach Offline Preview' >/dev/null 2>&1
"$TOOLS/apksigner" sign --ks "$work/preview.jks" --ks-pass pass:android --key-pass pass:android --out android-offline/out/vkach-awakening-offline-preview.apk "$work/aligned.apk"
"$TOOLS/apksigner" verify --verbose android-offline/out/vkach-awakening-offline-preview.apk
"$TOOLS/aapt2" dump badging android-offline/out/vkach-awakening-offline-preview.apk > "$work/badging.txt"
head -15 "$work/badging.txt"
(cd android-offline/out && sha256sum vkach-awakening-offline-preview.apk > SHA256SUMS.txt)
