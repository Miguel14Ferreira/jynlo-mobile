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
hits=[]
for n in re.findall(r'<node[^>]*>',x):
    t=re.search(r' text="([^"]*)"',n); d=re.search(r'content-desc="([^"]*)"',n)
    vals=[v.group(1) for v in (t,d) if v]
    if any(pat.fullmatch(v) for v in vals):
        b=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n)
        if b and int(b[4])>int(b[2]): hits.append((n,b))
# A text field wins over its label with the same words.
hits.sort(key=lambda h:0 if 'EditText' in h[0] else 1)
if hits:
    b=hits[0][1]; print('%d %d'%((int(b[1])+int(b[3]))//2,(int(b[2])+int(b[4]))//2))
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
# Closes the keyboard only if it is open (BACK would otherwise leave the screen).
hide_kb() { sleep 1; if adb shell dumpsys input_method | grep -q -E 'mInputShown=true|isInputViewShown=true'; then adb shell input keyevent 4; sleep 1.5; fi; }
rec_start() { adb shell "screenrecord --size 720x1280 --bit-rate 5000000 --time-limit 175 /sdcard/$1.mp4" & REC_PID=$!; sleep 2; }
rec_stop() { sleep 2; adb shell pkill -INT screenrecord || true; wait $REC_PID 2>/dev/null || true; sleep 3; adb pull "/sdcard/$1.mp4" "$OUT/$1.mp4" || true; }

# Taps an Android dialog button (never the screen title with the same words).
tap_btn() {
  dump
  xy=$(python3 - "$1" <<'PY'
import re,sys
x=open('/tmp/ui.xml',encoding='utf-8').read();pat=re.compile(sys.argv[1],re.I)
for n in re.findall(r'<node[^>]*>',x):
    t=re.search(r' text="([^"]*)"',n)
    if 'android.widget.Button' in n and t and pat.fullmatch(t.group(1)):
        b=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n);print('%d %d'%((int(b[1])+int(b[3]))//2,(int(b[2])+int(b[4]))//2));break
PY
)
  if [ -n "$xy" ]; then adb shell input tap $xy; echo "tap button '$1' at $xy"; else echo "::warning::No dialog button '$1'"; fi
}
scroll_top() { for i in 1 2 3 4 5; do adb shell input swipe 540 500 540 1500 250; done; sleep 1.5; }
# Closes any error dialog left open so the next part starts clean.
clear_dialog() { dump; if grep -q 'android:id/button1' /tmp/ui.xml; then echo '::warning::Dialog open:'; grep -o 'text="[^"]*"' /tmp/ui.xml | head -5; tap_btn 'OK|Ok'; sleep 2; fi; }
scroll_to() { for i in 1 2 3 4 5 6 7 8; do dump; grep -q -E "$1" /tmp/ui.xml && return 0; adb shell input swipe 540 1350 540 800 900; sleep 1.5; done; echo "::warning::Not seen: $1"; }

PARTS="${TUTORIAL_PARTS:-1 2 3 4 5}"
want() { case " $PARTS " in *" $1 "*) return 0;; *) return 1;; esac; }
# ---------- Part 1: the organiser creates the game in the community ----------
if want 1; then
open_link 'jynlo://communities/77'; sleep 8
rec_start part1
shot 01-community 3
scroll_tap 'Criar jogo nesta comunidade'; sleep 5
shot 02-step1 2
scroll_tap 'Continuar'; sleep 4
scroll_top
shot 03-step2 2
tap_re 'Amanhã'; sleep 2
scroll_tap 'Hora local'; sleep 1; adb shell input keyevent 123; type_text '2100'; hide_kb; sleep 1
shot 04-step2-filled 2
scroll_to 'Pavilhão do Colégio Pio'; sleep 1
shot 05-step2-place 2
scroll_tap 'Mais opções'; sleep 4
clear_dialog; scroll_top
shot 06-step3 2
scroll_tap 'Preço por participante \(€\)'; sleep 1
adb shell input keyevent 123; adb shell input keyevent 67 67 67 67; type_text '3'; hide_kb
scroll_tap 'Na app \(MB WAY ou cartão\)'; sleep 2
adb shell input swipe 540 1300 540 900 800; sleep 2
shot 07-step3-online 3
rec_stop part1
# screenrecord stops at 3 minutes: the rest of the creation is a second clip.
rec_start part1b
scroll_tap 'Continuar'; sleep 4
clear_dialog; scroll_top
shot 08-step4 3
scroll_tap 'Confirmar e criar jogo'; sleep 3
shot 09-confirm 3
tap_btn 'Criar jogo'; sleep 7
shot 10-game 3
adb shell input swipe 540 1350 540 750 900; sleep 2
shot 11-game-scroll 3
rec_stop part1b
fi

# ---------- Part 2: player with an account, before the game ----------
if want 2; then
clear_dialog; open_link 'jynlo://sessions/900077'; sleep 8
rec_start part2
shot 20-before 3
scroll_to 'aparece quando o jogo começar'; adb shell input swipe 540 1300 540 800 900; sleep 2
shot 21-before-pay 4
rec_stop part2
fi

# ---------- Part 3: during the game the pay button appears ----------
if want 3; then
clear_dialog; open_link 'jynlo://sessions/900078'; sleep 8
rec_start part3
shot 30-during 3
scroll_to 'na app ↗'; adb shell input swipe 540 1300 540 750 900; sleep 2
shot 31-during-pay 3
tap_re 'Pagar .* na app ↗'; sleep 4
shot 32-paid 4
rec_stop part3
fi

# ---------- Part 4: after the game, the organiser sees who paid ----------
if want 4; then
clear_dialog; open_link 'jynlo://sessions/900079'; sleep 8
rec_start part4
shot 40-after 3
scroll_tap 'Ver pagamentos|Registar pagamentos \(opcional\)'; sleep 3
scroll_tap 'Mostrar ▾'; sleep 2
shot 41-after-list 3
adb shell input swipe 540 1350 540 750 900; sleep 2
shot 42-after-list2 3
scroll_tap 'Lembrar quem falta \(1\)'; sleep 3
shot 43-reminded 4
rec_stop part4
fi

# ---------- Part 5: before the game, the organiser makes balanced teams ----------
if want 5; then
clear_dialog; open_link 'jynlo://sessions/900080'; sleep 8
rec_start part5
shot 50-teams-game 3
scroll_tap 'Fazer equipas'; sleep 4
shot 51-teams-editor 3
scroll_tap 'Equilibrar equipas'; sleep 2
scroll_tap 'Pré-visualizar equipas'; sleep 4
shot 52-teams-preview 3
adb shell input swipe 540 1300 540 800 900; sleep 3
shot 53-teams-preview2 3
scroll_tap 'Confirmar distribuição de equipas'; sleep 3
shot 53b-teams-dialog 2
tap_btn 'Confirmar equipas'; sleep 5
scroll_top; sleep 1
scroll_to 'EQUIPAS CONFIRMADAS|Partilhar equipas'; adb shell input swipe 540 1200 540 900 700; sleep 2
shot 54-teams-confirmed 4
rec_stop part5
fi

echo '=====LOGCAT====='
adb logcat -d | grep -E 'FATAL|AndroidRuntime|ReactNativeJS' | tail -60 || true
echo '=====END LOGCAT====='

# Small copies to print in the log (artifact downloads are not reachable from every review environment).
for f in "$OUT"/*.png; do ffmpeg -loglevel error -y -i "$f" -vf scale=360:-2 -q:v 5 "${f%.png}.jpg"; done
for p in part1 part1b part2 part3 part4 part5; do
  [ -s "$OUT/$p.mp4" ] && ffmpeg -loglevel error -y -i "$OUT/$p.mp4" -c:v libx264 -preset veryfast -crf 26 -pix_fmt yuv420p -an "$OUT/$p-small.mp4"
done
ls -la "$OUT"
for f in "$OUT"/*.jpg "$OUT"/*-small.mp4; do
  [ -s "$f" ] || continue
  echo "=====BEGIN $(basename "$f")====="; base64 -w 76 "$f"; echo "=====END $(basename "$f")====="
done
exit 0
