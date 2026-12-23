#!/usr/bin/env bash
# This script controls only the disposable Android emulator on GitHub Actions.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "${GITHUB_ACTIONS:-}" == true ]] || { echo "For Expo Go use bash .maestro/run.sh"; exit 1; }
serial=$(adb get-serialno)
[[ "$serial" == emulator-* ]] || { echo "Expected exactly one emulator"; exit 1; }
export ANDROID_SERIAL="$serial"
app=$(node -p "require('./app.json').expo.android.package")
mkdir -p results/flows results/screenshots
# Reuse the Expo Go scenarios with the standalone package ID.
for flow in discover pagination offline; do
  sed "s/^appId: host.exp.exponent$/appId: $app/" ".maestro/$flow.yaml" > "results/flows/$flow.yaml"
done
maestro check-syntax results/flows/*.yaml

diagnostics() {
  local status=$?
  set +e
  adb shell cmd connectivity airplane-mode disable
  adb shell svc wifi enable
  adb shell svc data enable
  if (( status != 0 )); then
    adb exec-out screencap -p > results/failure.png
    adb logcat -d -t 300 AndroidRuntime:E ReactNativeJS:E '*:S' > results/errors.txt
  fi
  exit "$status"
}
trap diagnostics EXIT

launch() {
  adb shell am start -W -n "$app/.MainActivity" | tee "results/start-$1.txt"
}
run_flow() {
  local flow=$1
  maestro --platform android test --format JUNIT --output "results/$flow.xml" \
    --test-output-dir "$PWD/results/$flow" "results/flows/$flow.yaml"
}

adb install -r delivery/tripare.apk
launch online
run_flow discover
adb shell dumpsys gfxinfo "$app" reset > /dev/null
run_flow pagination
adb shell dumpsys gfxinfo "$app" > results/frames.txt
adb shell dumpsys meminfo "$app" > results/memory.txt

# Prove the first two pages survive a process restart without Metro or internet.
adb shell am force-stop "$app"
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
adb shell svc data disable
launch offline
run_flow offline
sed 's/^name:.*/name: Recover the saved second page offline/' results/flows/pagination.yaml > results/flows/cached.yaml
run_flow cached
for name in breed-list filtered-list overview traits gallery offline; do
  file=$(find results -type f -path "*/takeScreenshot/$name.png" -print -quit)
  [[ -s "$file" ]] || { echo "Missing screenshot $name"; exit 1; }
  cp "$file" "results/screenshots/$name.png"
done
