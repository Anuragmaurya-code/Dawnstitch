#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
tools="${ANDROID_HOME:?Set ANDROID_HOME}/build-tools/35.0.0"
jarpath="$ANDROID_HOME/platforms/android-35/android.jar"
src=app/src/main
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p out "$tmp"/{gen,classes,dex}
cp -R "$src/res" "$tmp/resources"
java -Djava.awt.headless=true tests/Previews.java "$tmp/resources"
"$tools/aapt2" compile --dir "$tmp/resources" -o "$tmp/res.zip"
"$tools/aapt2" link -I "$jarpath" --manifest "$src/AndroidManifest.xml" --java "$tmp/gen" -A "$src/assets" -o "$tmp/app.apk" "$tmp/res.zip"
find "$src/java" "$tmp/gen" -name '*.java' > "$tmp/files"
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$jarpath:$tools/core-lambda-stubs.jar" -d "$tmp/classes" @"$tmp/files"
jar cf "$tmp/classes.jar" -C "$tmp/classes" .
"$tools/d8" --min-api 28 --lib "$jarpath" --output "$tmp/dex" "$tmp/classes.jar"
(cd "$tmp/dex" && zip -q -0 ../app.apk classes.dex)
"$tools/zipalign" -P 16 -f 4 "$tmp/app.apk" "$tmp/aligned.apk"
if [[ -z "${SIGNING_STORE:-}" ]]; then
  SIGNING_STORE=out/preview.jks
  export STORE_PASSWORD=android
  if [[ ! -f "$SIGNING_STORE" ]]; then
    keytool -genkeypair -keystore "$SIGNING_STORE" -alias preview -storepass android -keypass android -keyalg RSA -keysize 3072 -validity 3650 -dname "CN=Dawnstitch Development"
  fi
fi
"$tools/apksigner" sign --ks "$SIGNING_STORE" --ks-pass env:STORE_PASSWORD --out out/Dawnstitch.apk "$tmp/aligned.apk"
"$tools/apksigner" verify --verbose out/Dawnstitch.apk
if [[ "${WITH_TESTS:-0}" == 1 ]]; then
  mkdir -p "$tmp"/{checks,testdex}
  "$tools/aapt2" link -I "$jarpath" --manifest tests/AndroidManifest.xml -o "$tmp/checks.apk"
  javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$jarpath:$tools/core-lambda-stubs.jar" -cp "$tmp/classes.jar" -d "$tmp/checks" tests/WidgetChecks.java
  jar cf "$tmp/checks.jar" -C "$tmp/checks" .
  "$tools/d8" --min-api 28 --lib "$jarpath" --classpath "$tmp/classes.jar" --output "$tmp/testdex" "$tmp/checks.jar"
  (cd "$tmp/testdex" && zip -q -0 ../checks.apk classes.dex)
  "$tools/zipalign" -P 16 -f 4 "$tmp/checks.apk" "$tmp/checked.apk"
  "$tools/apksigner" sign --ks "$SIGNING_STORE" --ks-pass env:STORE_PASSWORD --out out/Checks.apk "$tmp/checked.apk"
fi
