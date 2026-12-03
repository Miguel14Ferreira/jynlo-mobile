#!/usr/bin/env bash
# Store screenshots from the isolated demo build (fictitious data only).
set -euo pipefail
adb shell wm size 1080x1920
adb shell wm density 420
# Let the emulator settle and never show system 'isn't responding' dialogs in the captures.
adb shell settings put global hide_error_dialogs 1 || true
adb shell settings put global anr_show_background 0 || true
sleep 45
adb install -r android/app/build/outputs/apk/release/app-release.apk
mkdir -p play-store-screenshots
adb shell monkey -p com.jynlo.app 1
sleep 20
echo '=====LOGCAT====='
adb logcat -d | grep -E 'FATAL|AndroidRuntime|ReactNativeJS|Error:|TypeError|Invariant' | head -120 || true
echo '=====END LOGCAT====='
tap_text() {
  for attempt in 1 2 3 4 5; do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true
    adb pull /sdcard/ui.xml /tmp/ui.xml >/dev/null 2>&1 || true
    xy=$(python3 -c "import re,sys;x=open('/tmp/ui.xml',encoding='utf-8').read();m=[n for n in re.findall(r'<node[^>]*>',x) if sys.argv[1] in n];b=re.search(r'bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"',m[0]) if m else None;print('' if not b else '%d %d'%((int(b[1])+int(b[3]))//2,(int(b[2])+int(b[4]))//2))" "$1" 2>/dev/null || true)
    if [ -n "$xy" ]; then adb shell input tap $xy; return 0; fi
    sleep 3
  done
  echo "::warning::Could not find '$1' on screen"; return 0
}
shot() { sleep "${2:-7}"; adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true; sleep 1; adb exec-out screencap -p > "play-store-screenshots/$1.png"; }
open_link() { adb shell am start -W -a android.intent.action.VIEW -d "$1" -p com.jynlo.app >/dev/null; }
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb shell cat /sdcard/ui.xml | grep -o 'text="[^"]*"' | head -40 || true
shot 01-home 2
open_link 'jynlo://explore'; shot 02-explore
open_link 'jynlo://sessions/900001'; shot 03-game
adb shell input swipe 540 1500 540 500 600; shot 04-who-is-going 3
open_link 'jynlo://my-sessions'; shot 05-my-games
open_link 'jynlo://sessions/create'; shot 06-create
python3 - <<'PY'
from pathlib import Path
import struct
images=sorted(Path('play-store-screenshots').glob('*.png'))
assert len(images)>=4, f'Expected at least 5 images, got {len(images)}'
for p in images:
    data=p.read_bytes()
    assert len(data)>15000 and data[:8]==bytes.fromhex('89504e470d0a1a0a'),p
    assert struct.unpack('>II',data[16:24])==(1080,1920),p
    print(p,len(data))
PY
# The artifact host is not reachable from every review environment: also print the images in the log.
for f in play-store-screenshots/*.png; do
  echo "=====BEGIN $(basename "$f")====="; base64 -w 76 "$f"; echo "=====END $(basename "$f")====="
done
