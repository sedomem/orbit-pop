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
adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb shell cat /sdcard/u.xml > /tmp/u.xml
python3 - "$W" "$H" <<'P' > /tmp/dugme
import re,sys
t=open('/tmp/u.xml').read()
def m(p):
    for a in re.findall(r'<node [^>]*>',t):
        s=(re.search(r'text="([^"]*)"',a) or [0,''])[1]+' '+(re.search(r'content-desc="([^"]*)"',a) or [0,''])[1]
        if re.search(p,s):
            b=list(map(int,re.findall(r'\d+',re.search(r'bounds="([^"]*)"',a)[1])));return (b[0]+b[2])//2,(b[1]+b[3])//2
for p in (r'Essential|Gerekli',r'^\s*(Play|Oyna)'):
    r=m(p); print(*(r or (0,0)))
P
cat /tmp/dugme; { read -r a b; read -r c d; } < /tmp/dugme
[ "$a" != 0 ] && adb shell input tap $a $b && sleep 2
[ "$c" != 0 ] && { adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb shell input tap $c $d; }
sleep 7; shot and_oyun
for x in 30 60 45 75 20; do tap $x 32; sleep 2; done; shot and_atis
adb shell pidof $P >/dev/null && echo "OK uygulama ayakta" || { echo "HATA uygulama kapandi"; adb logcat -d -b crash | tail -40; exit 1; }
adb logcat -d | grep -iE "FATAL|Uncaught|chromium.*(ERROR|SEVERE)" | tail -15 || true
adb shell dumpsys gfxinfo $P | grep -E "Total frames|Janky frames|percentile" | head -6
