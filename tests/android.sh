#!/usr/bin/env bash
set -eu
mkdir -p screens
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
image="system-images;android-35;google_apis;x86_64"
sdkmanager "$image" "emulator" "platform-tools"
export ANDROID_AVD_HOME="$HOME/.android/avd"
mkdir -p "$ANDROID_AVD_HOME"
echo no | avdmanager create avd --force -n test -p "$ANDROID_AVD_HOME/test.avd" -k "$image" -d pixel_6
test -s "$ANDROID_AVD_HOME/test.avd/config.ini"
printf 'avd.ini.encoding=UTF-8\npath=%s/test.avd\ntarget=android-35\n' "$ANDROID_AVD_HOME" > "$ANDROID_AVD_HOME/test.ini"
emulator -list-avds
sudo chown "$(id -u)" /dev/kvm
emulator -avd test -no-window -no-audio -no-snapshot -gpu swiftshader -no-boot-anim -accel on > /tmp/emulator.log 2>&1 &
pid=$!
trap 'tail -35 /tmp/emulator.log; timeout 8 adb logcat -d -s AndroidRuntime:E chromium:E || true; kill "$pid" || true' EXIT
adb start-server
for i in {1..100}; do
  kill -0 "$pid" || exit 1
  if [[ $(timeout 5 adb shell getprop sys.boot_completed | tr -d '\r') == 1 ]]; then break; fi
  sleep 2
done
test "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1
adb shell input keyevent 82
sleep 12
adb install Dawnstitch.apk
adb shell pm grant org.dawnstitch android.permission.POST_NOTIFICATIONS
adb install Checks.apk
adb shell am instrument -w org.dawnstitch.test/org.dawnstitch.WidgetChecks | tee /tmp/checks.log
adb pull /sdcard/Android/data/org.dawnstitch/files/. screens/ || true
grep -q WIDGET_CHECKS_PASSED /tmp/checks.log
adb shell am start -W org.dawnstitch/.Main
python tests/device.py
