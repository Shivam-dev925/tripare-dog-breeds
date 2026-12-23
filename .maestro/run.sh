#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.maestro/bin:$PATH"
case "${1:-online}" in
  online) flows=(discover pagination) ;;
  offline) flows=(offline) ;;
  *) echo "Usage: bash .maestro/run.sh [online|offline]" >&2; exit 2 ;;
esac
command -v maestro >/dev/null || { echo "Install the Maestro mobile CLI first." >&2; exit 1; }
command -v adb >/dev/null || { echo "Add Android SDK platform-tools to PATH." >&2; exit 1; }
adb get-state | grep -qx device || { echo "Connect one authorized Android device." >&2; exit 1; }
adb shell pm path host.exp.exponent | grep -q '^package:' || { echo "Install Expo Go on Android." >&2; exit 1; }
out=$(mktemp -d "${TMPDIR:-/tmp}/tripare-maestro.XXXXXXXX")
echo "Test artifacts: $out"
root=$PWD
for flow in "${flows[@]}"; do
  mkdir -p "$out/$flow"
  (cd "$out/$flow" && maestro --platform android test --test-output-dir="$PWD" "$root/.maestro/$flow.yaml")
done
find "$out" -name '*.png' -print
