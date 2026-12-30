#!/usr/bin/env bash
# Compile IS-OSINT en APK signée SANS Gradle ni Android Studio.
# Outils nécessaires (indiquer leurs chemins ci-dessous ou en variables d'environnement) :
#   aapt2, android.jar (API 34), d8.jar, apksigner.jar, un JDK (java, keytool), python3
#   et de préférence ecj.jar (compilateur Eclipse) via ECJ_JAR, sinon javac est utilisé
set -euo pipefail

RACINE="$(cd "$(dirname "$0")/.." && pwd)"
AAPT2="${AAPT2:-aapt2}"
ANDROID_JAR="${ANDROID_JAR:?indiquez le chemin de android.jar}"
D8_JAR="${D8_JAR:?indiquez le chemin de d8.jar}"
APKSIGNER_JAR="${APKSIGNER_JAR:?indiquez le chemin de apksigner.jar}"
PAQUET="be.isosint.app"
VERSION_CODE="${VERSION_CODE:-4}"
VERSION_NAME="${VERSION_NAME:-1.3}"
KS="$RACINE/signature/is-osint.jks"
# Mot de passe : variable KS_PASS, sinon signature/signature.properties, sinon demande au clavier
KS_PASS="${KS_PASS:-}"
if [ -z "$KS_PASS" ] && [ -f "$RACINE/signature/signature.properties" ]; then
  KS_PASS="$(sed -n 's/^motDePasse=//p' "$RACINE/signature/signature.properties" | tr -d '\r')"
fi
[ -n "$KS_PASS" ] || { read -rsp "Mot de passe de la cle is-osint.jks : " KS_PASS; echo; }

SRC="$RACINE/app/src/main"
B="$RACINE/build"
rm -rf "$B" && mkdir -p "$B/gen" "$B/classes" "$B/dex"

echo "1/6 Ressources…"
"$AAPT2" compile --dir "$SRC/res" -o "$B/res.zip"
sed "s#<manifest #<manifest package=\"$PAQUET\" #" "$SRC/AndroidManifest.xml" > "$B/AndroidManifest.xml"
"$AAPT2" link -o "$B/base.apk" -I "$ANDROID_JAR" --manifest "$B/AndroidManifest.xml" \
  --min-sdk-version 24 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  -A "$SRC/assets" --java "$B/gen" --auto-add-overlay "$B/res.zip"

echo "2/6 Compilation Java…"
find "$SRC/java" "$B/gen" -name '*.java' > "$B/sources.txt"
if [ -n "${ECJ_JAR:-}" ]; then
  # compilateur Eclipse (recommandé avec les versions autonomes de d8)
  java -jar "$ECJ_JAR" -source 8 -target 8 -encoding UTF-8 -nowarn \
    -bootclasspath "$ANDROID_JAR" -classpath "$ANDROID_JAR" -d "$B/classes" @"$B/sources.txt"
else
  javac -nowarn --release 8 -encoding UTF-8 \
    -cp "$ANDROID_JAR" -d "$B/classes" @"$B/sources.txt"
fi

echo "3/6 Conversion DEX…"
java -cp "$D8_JAR" com.android.tools.r8.D8 --release --min-api 24 \
  --lib "$ANDROID_JAR" --output "$B/dex" $(find "$B/classes" -name '*.class')

echo "4/6 Assemblage…"
cp "$B/base.apk" "$B/non-aligne.apk"
(cd "$B/dex" && zip -q -X "$B/non-aligne.apk" classes.dex)
python3 "$RACINE/outils/zipalign.py" "$B/non-aligne.apk" "$B/aligne.apk"

echo "5/6 Signature…"
if [ ! -f "$KS" ]; then
  mkdir -p "$(dirname "$KS")"
  keytool -genkeypair -keystore "$KS" -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -alias is-osint -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=IS-OSINT, O=IS-OSINT, C=BE" >/dev/null 2>&1
fi
java -jar "$APKSIGNER_JAR" sign --ks "$KS" --ks-pass "pass:$KS_PASS" --ks-key-alias is-osint \
  --key-pass "pass:$KS_PASS" --v1-signing-enabled true --v2-signing-enabled true \
  --v3-signing-enabled true --out "$RACINE/IS-OSINT.apk" "$B/aligne.apk"

echo "6/6 Vérification…"
java -jar "$APKSIGNER_JAR" verify --verbose "$RACINE/IS-OSINT.apk" | head -5
python3 "$RACINE/outils/zipalign.py" --check "$RACINE/IS-OSINT.apk"
echo "APK prête : $RACINE/IS-OSINT.apk"
