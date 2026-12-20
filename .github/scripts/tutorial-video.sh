#!/usr/bin/env bash
# Tutorial video «how to create a game in a community and how to pay» from the isolated
# tutorial demo build (fictitious data only, nothing is sent to any server).
set -uo pipefail
adb shell wm size 1080x1920
adb shell wm density 420
adb shell settings put global hide_error_dialogs 1 || true
adb shell settings put global anr_show_background 0 || true
# Light keyboard noise off: no suggestions bar covering the form.
adb shell settings put secure show_ime_with_hard_keyboard 1 || true
sleep 45
APK="${TUTORIAL_APK:-android/app/build/outputs/apk/release/app-release.apk}"
adb install -r "$APK"
OUT=tutorial-out
mkdir -p "$OUT"
adb shell monkey -p com.jynlo.app 1 >/dev/null
sleep 25

dump() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true; adb pull /sdcard/ui.xml /tmp/ui.xml >/dev/null 2>&1 || true; }
# Taps the first node whose text or content-desc matches the Python regex (case-insensitive).
tap_re() {
  for attempt in 1 2 3 4; do
    dump
    xy=$(python3 - "$1" <<'PY'
import re,sys
x=open('/tmp/ui.xml',encoding='utf-8').read()
pat=re.compile(sys.argv[1],re.I)
for n in re.findall(r'<node[^>]*>',x):
    t=re.search(r' text="([^"]*)"',n); d=re.search(r'content-desc="([^"]*)"',n)
    vals=[v.group(1) for v in (t,d) if v]
    if any(pat.fullmatch(v) for v in vals):
        b=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n)
        if b and int(b[4])>int(b[2]):
            print('%d %d'%((int(b[1])+int(b[3]))//2,(int(b[2])+int(b[4]))//2)); break
PY
)
    if [ -n "$xy" ]; then adb shell input tap $xy; echo "tap '$1' at $xy"; return 0; fi
    sleep 2
  done
  echo "::warning::Not found: '$1'"; return 1
}
# Scrolls down until the regex is on screen (then taps it).
scroll_tap() {
  for i in 1 2 3 4 5 6 7 8; do
    dump
    if python3 - "$1" <<'PY'
import re,sys
x=open('/tmp/ui.xml',encoding='utf-8').read();pat=re.compile(sys.argv[1],re.I)
ok=False
for n in re.findall(r'<node[^>]*>',x):
    for v in re.findall(r'(?: text|content-desc)="([^"]*)"',n):
        if pat.fullmatch(v):
            b=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n)
            if b and 150<int(b[2]) and int(b[4])<1700: ok=True
sys.exit(0 if ok else 1)
PY
    then tap_re "$1"; return $?; fi
    adb shell input swipe 540 1350 540 750 700; sleep 1.5
  done
  echo "::warning::Not found after scrolling: '$1'"; return 1
}
texts() { dump; echo "----- screen: $1"; grep -o -E '(text|content-desc)="[^"]+"' /tmp/ui.xml | sed -E 's/^(text|content-desc)=//' | head -60 | tr '\n' ' '; echo; }
shot() { sleep "${2:-2}"; adb exec-out screencap -p > "$OUT/$1.png"; texts "$1"; }
open_link() { adb shell am start -W -a android.intent.action.VIEW -d "$1" -p com.jynlo.app >/dev/null; }
type_text() { adb shell input text "$1"; sleep 1; }
hide_kb() { adb shell input keyevent 111; sleep 1; }   # ESC closes the keyboard without going back
rec_start() { adb shell "screenrecord --size 720x1280 --bit-rate 5000000 --time-limit 175 /sdcard/$1.mp4" & REC_PID=$!; sleep 2; }
rec_stop() { sleep 2; adb shell pkill -INT screenrecord || true; wait $REC_PID 2>/dev/null || true; sleep 3; adb pull "/sdcard/$1.mp4" "$OUT/$1.mp4" || true; }

# ---------- Part 1: create the game in the community ----------
open_link 'jynlo://communities/77'; sleep 8
rec_start part1
shot 01-community 2
scroll_tap 'Criar jogo nesta comunidade' ; sleep 6
shot 02-step1 1
tap_re 'Continuar'; sleep 4
shot 03-step2 1
tap_re 'Amanhã'; sleep 2
tap_re '21:00'; sleep 2
shot 04-step2-filled 1
adb shell input swipe 540 1350 540 650 800; sleep 2
shot 05-step2-place 1
tap_re 'Mais opções'; sleep 4
shot 06-step3 1
tap_re 'Preço por participante \(€\)'; sleep 1
adb shell input keyevent 67; type_text '3'; hide_kb
tap_re 'MB WAY \(fora da app\)'; sleep 2
tap_re 'Número MB WAY'; sleep 1
type_text '900000000'; hide_kb
shot 07-step3-price 1
scroll_tap 'Continuar'; sleep 4
shot 08-step4 1
scroll_tap 'Confirmar e criar jogo'; sleep 3
shot 09-confirm 1
tap_re 'Criar jogo'; sleep 7
shot 10-game 1
adb shell input swipe 540 1350 540 650 800; sleep 2
shot 11-game-scroll 1
scroll_tap 'Registar pagamentos \(opcional\)|Ver pagamentos'; sleep 3
adb shell input swipe 540 1350 540 750 800; sleep 2
shot 12-game-payments 2
rec_stop part1

# ---------- Part 2: how a player pays ----------
open_link 'jynlo://sessions/900077'; sleep 8
rec_start part2
shot 20-player-game 2
for i in 1 2 3 4 5 6; do dump; grep -q 'Já paguei' /tmp/ui.xml && break; adb shell input swipe 540 1350 540 800 900; sleep 2; done
shot 21-player-payments 3
tap_re 'Já paguei'; sleep 4
shot 22-player-claimed 3
rec_stop part2

echo '=====LOGCAT====='
adb logcat -d | grep -E 'FATAL|AndroidRuntime|ReactNativeJS' | tail -60 || true
echo '=====END LOGCAT====='

# Small copies to print in the log (artifact downloads are not reachable from every review environment).
for f in "$OUT"/*.png; do ffmpeg -loglevel error -y -i "$f" -vf scale=360:-2 -q:v 5 "${f%.png}.jpg"; done
for p in part1 part2; do
  [ -s "$OUT/$p.mp4" ] && ffmpeg -loglevel error -y -i "$OUT/$p.mp4" -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p -an "$OUT/$p-small.mp4"
done
ls -la "$OUT"
for f in "$OUT"/*.jpg "$OUT"/*-small.mp4; do
  [ -s "$f" ] || continue
  echo "=====BEGIN $(basename "$f")====="; base64 -w 76 "$f"; echo "=====END $(basename "$f")====="
done
exit 0
