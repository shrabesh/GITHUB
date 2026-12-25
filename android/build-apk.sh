#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
SDK="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="$SDK/build-tools/35.0.0"
PLATFORM="$SDK/platforms/android-35/android.jar"

BUILD_DIR="$SCRIPT_DIR/build"
OUT_DIR="$REPO_DIR/releases"
KEYSTORE="$SCRIPT_DIR/pocketledger-release.jks"
APK_UNSIGNED="$BUILD_DIR/pocketledger-unsigned.apk"
APK_ALIGNED="$BUILD_DIR/pocketledger-aligned.apk"
APK_FINAL="$OUT_DIR/PocketLedger-v1.0.apk"

rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/compiled_res" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex" "$BUILD_DIR/assets/www/icons" "$OUT_DIR"

# Copy latest web app into APK assets
cp "$REPO_DIR/index.html" "$REPO_DIR/styles.css" "$REPO_DIR/app.js" "$REPO_DIR/manifest.json" "$BUILD_DIR/assets/www/"
cp "$REPO_DIR/icons/"* "$BUILD_DIR/assets/www/icons/"

# 1. Compile Android resources
"$BUILD_TOOLS/aapt2" compile --dir "$SCRIPT_DIR/res" -o "$BUILD_DIR/compiled_res.zip"

# 2. Link resources + manifest + assets and generate R.java
"$BUILD_TOOLS/aapt2" link \
  -o "$APK_UNSIGNED" \
  -I "$PLATFORM" \
  --manifest "$SCRIPT_DIR/AndroidManifest.xml" \
  --java "$BUILD_DIR/gen" \
  -A "$BUILD_DIR/assets" \
  --auto-add-overlay \
  "$BUILD_DIR/compiled_res.zip"

# 3. Compile Java sources targeting Java 8 bytecode (compatible with Android & d8)
javac -source 8 -target 8 -bootclasspath "$PLATFORM" -classpath "$PLATFORM" \
  -d "$BUILD_DIR/classes" \
  "$BUILD_DIR/gen/com/pocketledger/app/R.java" \
  "$SCRIPT_DIR/src/com/pocketledger/app/MainActivity.java"

# 4. Convert bytecode to Dalvik DEX
"$BUILD_TOOLS/d8" --lib "$PLATFORM" --min-api 24 --output "$BUILD_DIR/dex" \
  $(find "$BUILD_DIR/classes" -name '*.class')

# 5. Add classes.dex to APK (at archive root)
zip -j -q -u "$APK_UNSIGNED" "$BUILD_DIR/dex/classes.dex"

# 6. Align APK for optimal memory mapping
"$BUILD_TOOLS/zipalign" -f -p 4 "$APK_UNSIGNED" "$APK_ALIGNED"

# 7. Generate signing keystore once (kept local to sign updates consistently)
if [[ ! -f "$KEYSTORE" ]]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass pocketledger123 \
    -keypass pocketledger123 \
    -alias pocketledger \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=PocketLedger,O=PocketLedger,L=Kathmandu,C=NP"
fi

# 8. Sign APK (v1 + v2 + v3 schemes for all Android versions)
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-pass pass:pocketledger123 \
  --key-pass pass:pocketledger123 \
  --ks-key-alias pocketledger \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "$APK_FINAL" \
  "$APK_ALIGNED"

# 9. Verify signature
"$BUILD_TOOLS/apksigner" verify --verbose "$APK_FINAL"
ls -lh "$APK_FINAL"
