#!/usr/bin/env bash
# Emülatörde geçiş reklamı kanıtı: robot 2 bölüm bitirir, AdActivity açılmalı, geri tuşuyla oyuna dönülmeli.
set -u
P=com.orbitpop.studio
shot(){ adb exec-out screencap -p > /tmp/$1.png; python3 -c "
from PIL import Image;i=Image.open('/tmp/$1.png').convert('RGB');i.thumbnail((900,900));i.save('/tmp/$1.jpg',quality=55)"; echo "GORSEL-$1-BAS"; base64 -w 180 /tmp/$1.jpg; echo "GORSEL-$1-SON"; }
ad(){ adb shell dumpsys activity activities | grep -E "ResumedActivity" | grep -q "AdActivity"; }
bak(){ adb logcat -d | grep -E "ROBOT|Ads *:" | cut -c1-220 | tail -40; }
adb install -r "$(find android/app/build/outputs/apk/debug -name '*.apk' | head -1)"
adb shell settings put secure immersive_mode_confirmations confirmed; adb shell pm clear $P; adb logcat -G 8M; adb logcat -c; adb shell am start -W -n $P/.MainActivity
for i in $(seq 1 150); do ad && break; sleep 2; done
if ! ad; then echo "HATA geçiş reklamı çıkmadı"; bak; shot rek_yok; exit 1; fi
B=$(adb logcat -d | grep -c "ROBOT dugme"); echo "OK geçiş reklamı açıldı, basılan düğme: $B"
[ "$B" = 2 ] || { echo "HATA reklam 2. bölümden sonra çıkmalıydı"; bak; exit 1; }
sleep 6; shot rek_acik
anr(){ adb logcat -d -b all | grep -E "ANR in|am_anr|Reason:|CPU usage from|Load:|TOTAL|^.*[0-9.]+% [0-9]+/(com.orbitpop|system_server|surfaceflinger|com.google)" | cut -c1-240 | head -40; }
if adb logcat -d -b events | grep -q "am_anr.*$P"; then echo "UYARI ANR kaydı var"; anr; fi
echo "Sistem yükü: $(adb shell cat /proc/loadavg) çekirdek: $(adb shell nproc)"
for i in $(seq 1 12); do ad || break; adb shell dumpsys window | grep -q "Application Not Responding" && { echo "UYARI yanıt vermiyor penceresi"; anr; adb shell input keyevent 61; adb shell input keyevent 61; adb shell input keyevent 66; sleep 5; }; adb shell input keyevent 4; sleep 4; done
ad && { echo "HATA reklam kapanmadı"; shot rek_takildi; exit 1; }
sleep 4; shot rek_sonra; bak
adb logcat -d | grep "ROBOT durum" | tail -1 | grep -q "durum=playing" && echo "OK reklamdan sonra oyun devam ediyor" || { echo "HATA oyun devam etmedi"; exit 1; }
