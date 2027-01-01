#!/usr/bin/env bash
# Crea juegos/juegos-en-familia.apk. Necesita JDK 17+ y el SDK de Android (platforms;android-34, build-tools;35.0.1).
# La clave de firma se crea la primera vez en android/clave.jks y no se sube al repositorio:
# guárdala, porque sin ella una versión nueva no se instala encima de la anterior.
set -euo pipefail
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-/opt/android}"; BT="$SDK/build-tools/35.0.1"; JAR="$SDK/platforms/android-34/android.jar"
CLAVE="${CLAVE:-clave.jks}"; PASE="${PASE:-juegosfamilia}"; SALIDA=../juegos-en-familia.apk
OBRA="$(mktemp -d)"; mkdir -p "$OBRA/clases"
"$BT/aapt2" compile --dir res -o "$OBRA/res.zip"
"$BT/aapt2" link -o "$OBRA/base.apk" -I "$JAR" --manifest AndroidManifest.xml -A ../app "$OBRA/res.zip"
javac -encoding UTF-8 --release 11 -cp "$JAR" -d "$OBRA/clases" $(find src -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$OBRA" $(find "$OBRA/clases" -name '*.class')
(cd "$OBRA" && zip -qj base.apk classes.dex)
"$BT/zipalign" -f 4 "$OBRA/base.apk" "$OBRA/alineada.apk"
[ -f "$CLAVE" ] || keytool -genkeypair -keystore "$CLAVE" -storepass "$PASE" -alias juegos -keyalg RSA -keysize 2048 -validity 20000 -dname "CN=Juegos en familia"
"$BT/apksigner" sign --v4-signing-enabled false --ks "$CLAVE" --ks-pass "pass:$PASE" --out "$SALIDA" "$OBRA/alineada.apk"
"$BT/apksigner" verify --verbose "$SALIDA"; ls -l "$SALIDA"
