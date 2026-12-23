#!/usr/bin/env bash
# Emülatörde: kur, aç, onay ver, Oyna'ya bas, birkaç atış yap, ekranları günlüğe yaz.
set -u
P=com.orbitpop.studio
shot(){ adb exec-out screencap -p > /tmp/$1.png; python3 -c "
from PIL import Image;i=Image.open('/tmp/$1.png').convert('RGB');i.thumbnail((900,900));i.save('/tmp/$1.jpg',quality=55)"; echo "GORSEL-$1-BAS"; base64 -w 180 /tmp/$1.jpg; echo "GORSEL-$1-SON"; }
python3 -c "import PIL" 2>/dev/null || pip install -q pillow --break-system-packages || pip install -q pillow
adb install -r "$(find android/app/build/outputs/apk/debug -name '*.apk' | head -1)"
adb logcat -c; adb shell am start -W -n $P/.MainActivity; sleep 25; shot and_acilis
read -r W H < <(adb shell wm size | tail -1 | sed 's/.*: //;s/x/ /' | tr -d '\r')
tap(){ adb shell input tap $((W*$1/100)) $((H*$2/100)); }
# WebView öğeleri uiautomator'da görünmüyor: konumlar ekran oranıyla (onay paneli açıkken)
tap 50 91; sleep 4; shot and_onay
tap 50 79; sleep 7; shot and_oyun
for x in 30 60 45 75 20; do tap $x 32; sleep 2; done; shot and_atis
adb shell pidof $P >/dev/null && echo "OK uygulama ayakta" || { echo "HATA uygulama kapandi"; adb logcat -d -b crash | tail -40; exit 1; }
adb logcat -d | grep -iE "FATAL|Uncaught|chromium.*(ERROR|SEVERE)" | tail -15 || true
adb shell dumpsys gfxinfo $P | grep -E "Total frames|Janky frames|percentile" | head -6
